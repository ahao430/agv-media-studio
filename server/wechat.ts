import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Article, WeChatAccount } from './types.js';
import type { StudioStorage } from './storage.js';
import { compileWeChatHtml } from './formatter.js';

const OFFICIAL_WECHAT_API_BASE = 'https://api.weixin.qq.com';

function resolveWeChatProxy(account?: WeChatAccount): { apiBase: string; proxyToken: string } {
  let apiBase = (account?.apiProxyUrl || '').trim();
  let proxyToken = (account?.apiProxyToken || '').trim();

  if (!apiBase) {
    apiBase = (process.env.WECHAT_API_BASE || '').trim();
    if (!proxyToken) {
      proxyToken = (process.env.WECHAT_PROXY_TOKEN || '').trim();
    }
  }

  if (!apiBase) {
    try {
      const cfgPath = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'wechat-studio', 'proxy.json');
      if (fs.existsSync(cfgPath)) {
        const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
          apiBase?: string;
          proxyToken?: string;
        };
        if (typeof cfg.apiBase === 'string') apiBase = cfg.apiBase.trim();
        if (!proxyToken && typeof cfg.proxyToken === 'string') proxyToken = cfg.proxyToken.trim();
      }
    } catch {
      // ignore malformed proxy.json and fall back to official endpoint
    }
  }

  return {
    apiBase: (apiBase || OFFICIAL_WECHAT_API_BASE).replace(/\/+$/, ''),
    proxyToken,
  };
}

function wechatFetch(account: WeChatAccount | undefined, pathAndQuery: string, init: RequestInit = {}): Promise<Response> {
  const { apiBase, proxyToken } = resolveWeChatProxy(account);
  const headers = new Headers(init.headers || {});
  if (proxyToken && apiBase !== OFFICIAL_WECHAT_API_BASE) {
    headers.set('X-Proxy-Token', proxyToken);
  }
  return fetch(`${apiBase}${pathAndQuery}`, { ...init, headers });
}

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedToken>();
const tokenInFlight = new Map<string, Promise<string>>();

function parseWeChatError(data: { errcode?: number; errmsg?: string }, fallback: string): string {
  const code = data.errcode;
  const msg = data.errmsg || fallback;
  if (code === 40164) {
    const ipMatch = /invalid ip\s+([0-9a-fA-F.:]+)/i.exec(msg);
    const ipHint = ipMatch ? `（当前出口 IP：${ipMatch[1]}）` : '';
    return `微信 IP 白名单拦截 [40164]${ipHint}：请前往微信开发者平台（developers.weixin.qq.com/platform/）→「基础信息 → 开发密钥 → API IP 白名单」添加此 IP 后重试（家庭动态 IP 可在账号配置中选填自建固定 IP 中转代理）。`;
  }
  if (code === 40013) {
    return `AppID 无效 [40013]：请检查公众号 AppID 是否填写正确。`;
  }
  if (code === 40125) {
    return `AppSecret 无效 [40125]：请检查公众号 AppSecret 是否正确或已重置。`;
  }
  if (code === 48001) {
    return `接口未授权 [48001]：当前账号无此 API 权限（如个人未认证号支持 API 写草稿箱，但不支持 API 直接群发，请在公众号后台手动点发表，或改用一键复制/浏览器桥接）。`;
  }
  return code ? `微信接口错误 [${code}]：${msg}` : msg;
}

export async function getAccessToken(account: WeChatAccount, forceRefresh = false): Promise<string> {
  if (!account.appId || !account.appSecret) {
    throw new Error('请先在「账号与发布」中填写该公众号的 AppID 和 AppSecret。');
  }
  const cacheKey = `${account.appId}`;
  const now = Date.now();
  if (!forceRefresh) {
    const cached = tokenCache.get(cacheKey);
    if (cached && cached.expiresAt > now + 5 * 60 * 1000) {
      return cached.accessToken;
    }
  }

  const inflight = tokenInFlight.get(cacheKey);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const params = new URLSearchParams({
        grant_type: 'client_credential',
        appid: account.appId!.trim(),
        secret: account.appSecret!.trim(),
      });

      const res = await wechatFetch(account, `/cgi-bin/token?${params.toString()}`, { method: 'GET' });
      const data = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
        errcode?: number;
        errmsg?: string;
      };
      if (!data.access_token) {
        throw new Error(parseWeChatError(data, '获取 access_token 失败'));
      }
      const ttlMs = (data.expires_in ?? 7200) * 1000;
      tokenCache.set(cacheKey, {
        accessToken: data.access_token,
        expiresAt: Date.now() + ttlMs,
      });
      return data.access_token;
    } finally {
      tokenInFlight.delete(cacheKey);
    }
  })();

  tokenInFlight.set(cacheKey, task);
  return task;
}

export async function detectPublicIp(): Promise<{ ip?: string; source?: string; error?: string }> {
  const endpoints = [
    { url: 'https://api.ipify.org?format=json', parse: async (r: Response) => ((await r.json()) as { ip?: string }).ip },
    { url: 'https://ifconfig.me/ip', parse: async (r: Response) => (await r.text()).trim() },
    { url: 'https://ipinfo.io/ip', parse: async (r: Response) => (await r.text()).trim() },
  ];
  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(ep.url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const ip = (await ep.parse(res))?.trim();
      if (ip && /^[0-9a-fA-F.:]+$/.test(ip)) {
        return { ip, source: ep.url };
      }
    } catch {
      // try next
    }
  }
  return { error: '暂未能自动获取公网 IP，点击「测试连接并绑定」若遇 40164 也会自动提取 IP。' };
}

export async function testWeChatConnection(
  account: WeChatAccount,
): Promise<{ ok: boolean; errcode?: number; detectedIp?: string; message: string; expiresInSec?: number }> {
  try {
    const token = await getAccessToken(account, true);
    // Lightweight draft/batchget check to verify actual draft-box API permission (catches 48001 on unverified accounts)
    const draftRes = await wechatFetch(
      account,
      `/cgi-bin/draft/batchget?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offset: 0, count: 1, no_content: 1 }),
      },
    );
    const draftData = (await draftRes.json()) as {
      total_count?: number;
      errcode?: number;
      errmsg?: string;
    };
    if (draftData.errcode && draftData.errcode !== 0) {
      return {
        ok: false,
        errcode: draftData.errcode,
        message: parseWeChatError(draftData, '草稿箱权限校验失败'),
      };
    }
    const countText =
      typeof draftData.total_count === 'number' ? `（当前草稿箱共 ${draftData.total_count} 篇）` : '';
    return {
      ok: true,
      message: `连接成功！已通过 access_token 与草稿箱权限校验${countText}，可全自动传图与同步草稿。`,
      expiresInSec: 7200,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const codeMatch = /\[(\d+)\]/.exec(rawMsg);
    const ipMatch = /当前出口 IP：([0-9a-fA-F.:]+)/.exec(rawMsg);
    return {
      ok: false,
      errcode: codeMatch ? Number(codeMatch[1]) : undefined,
      detectedIp: ipMatch ? ipMatch[1] : undefined,
      message: rawMsg,
    };
  }
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  return 'image/png';
}

export async function uploadArticleInlineImage(
  accessToken: string,
  filePath: string,
  account?: WeChatAccount,
): Promise<string> {
  const stat = fs.statSync(filePath);
  if (stat.size > 10 * 1024 * 1024) {
    throw new Error(`正文图片体积超过 10MB 限制：${path.basename(filePath)}`);
  }
  const bytes = fs.readFileSync(filePath);
  const form = new FormData();
  const blob = new Blob([bytes], { type: getMimeType(filePath) });
  form.append('media', blob, path.basename(filePath));

  const res = await wechatFetch(
    account,
    `/cgi-bin/media/uploadimg?access_token=${encodeURIComponent(accessToken)}`,
    { method: 'POST', body: form },
  );
  const data = (await res.json()) as { url?: string; errcode?: number; errmsg?: string };
  if (!data.url) {
    throw new Error(parseWeChatError(data, '上传正文图片失败'));
  }
  return data.url;
}

export async function uploadPermanentThumbImage(
  accessToken: string,
  filePath: string,
  account?: WeChatAccount,
): Promise<{ mediaId: string; url?: string }> {
  const bytes = fs.readFileSync(filePath);
  const form = new FormData();
  const blob = new Blob([bytes], { type: getMimeType(filePath) });
  form.append('media', blob, path.basename(filePath));

  const res = await wechatFetch(
    account,
    `/cgi-bin/material/add_material?access_token=${encodeURIComponent(accessToken)}&type=image`,
    { method: 'POST', body: form },
  );
  const data = (await res.json()) as {
    media_id?: string;
    url?: string;
    errcode?: number;
    errmsg?: string;
  };
  if (!data.media_id) {
    throw new Error(parseWeChatError(data, '上传封面永久素材失败'));
  }
  return { mediaId: data.media_id, url: data.url };
}

export async function pushArticleToWeChatDraft(
  storage: StudioStorage,
  account: WeChatAccount,
  article: Article,
): Promise<{ mediaId: string; updatedArticle: Article; uploadedCount: number }> {
  if (account.mode !== 'direct_api') {
    throw new Error(
      `当前账号「${account.name}」为 ${account.mode} 模式。请切换为「API 直连」账号，或使用「复制微信富文本 / 浏览器桥接」功能。`,
    );
  }

  const accessToken = await getAccessToken(account);
  let uploadedCount = 0;

  // 1. Ensure cover image (slot 0, fallback to first available image)
  const coverSlot =
    article.images.find((s) => s.slotIndex === 0 && s.localFile) ||
    article.images.find((s) => Boolean(s.localFile));
  if (!coverSlot || !coverSlot.localFile) {
    throw new Error('微信草稿箱要求至少有一张封面图，请先生成或上传封面图（插图 0）。');
  }

  let thumbMediaId = coverSlot.wechatMediaId;
  if (!thumbMediaId) {
    const coverPath = storage.getMediaPath(coverSlot.localFile);
    const uploaded = await uploadPermanentThumbImage(accessToken, coverPath, account);
    thumbMediaId = uploaded.mediaId;
    coverSlot.wechatMediaId = uploaded.mediaId;
    if (uploaded.url) coverSlot.wechatUrl = uploaded.url;
    uploadedCount++;
  }

  // 2. Upload all inline images (slotIndex > 0) to mmbiz.qpic.cn
  for (const slot of article.images) {
    if (slot.slotIndex > 0 && slot.localFile && !slot.wechatUrl) {
      const filePath = storage.getMediaPath(slot.localFile);
      if (fs.existsSync(filePath)) {
        slot.wechatUrl = await uploadArticleInlineImage(accessToken, filePath, account);
        uploadedCount++;
      }
    }
  }

  // 3. Compile WeChat-compliant inline CSS HTML using mmbiz.qpic.cn URLs
  const theme = storage.getTheme(article.themeId);
  const contentHtml = compileWeChatHtml(article, {
    theme,
    resolveImageSrc: (slot) => slot.wechatUrl,
    showPlaceholders: false,
  });

  // 4. Push to WeChat draft/add (or draft/update if already synced)
  const articlePayload = {
    title: article.title.slice(0, 64),
    author: (article.author || account.authorDefault || '').slice(0, 16),
    digest: (article.digest || '').slice(0, 120),
    content: contentHtml,
    thumb_media_id: thumbMediaId,
    need_open_comment: 1,
    only_fans_can_comment: 0,
  };

  let mediaId = article.wechatDraftMediaId;
  if (mediaId) {
    const res = await wechatFetch(
      account,
      `/cgi-bin/draft/update?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_id: mediaId,
          index: 0,
          articles: articlePayload,
        }),
      },
    );
    const data = (await res.json()) as { errcode?: number; errmsg?: string };
    if (data.errcode && data.errcode !== 0) {
      // If draft was deleted on WeChat side, fall back to creating a new draft
      mediaId = undefined;
    }
  }

  if (!mediaId) {
    const res = await wechatFetch(
      account,
      `/cgi-bin/draft/add?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articles: [articlePayload] }),
      },
    );
    const data = (await res.json()) as { media_id?: string; errcode?: number; errmsg?: string };
    if (!data.media_id) {
      throw new Error(parseWeChatError(data, '推送微信草稿箱失败'));
    }
    mediaId = data.media_id;
  }

  const updatedArticle = storage.upsertArticle({
    id: article.id,
    images: article.images,
    wechatDraftMediaId: mediaId,
    status: 'synced',
    lastSyncedAt: new Date().toISOString(),
    lastSyncMessage: `已同步至「${account.name}」草稿箱（media_id: ${mediaId.slice(0, 14)}...）`,
  });

  return { mediaId, updatedArticle, uploadedCount };
}

export async function publishWeChatDraft(
  storage: StudioStorage,
  account: WeChatAccount,
  article: Article,
): Promise<{ publishId: string; updatedArticle: Article }> {
  if (!article.wechatDraftMediaId) {
    throw new Error('请先将文章同步到微信草稿箱，再执行发布。');
  }
  const accessToken = await getAccessToken(account);
  const res = await wechatFetch(
    account,
    `/cgi-bin/freepublish/submit?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ media_id: article.wechatDraftMediaId }),
    },
  );
  const data = (await res.json()) as {
    publish_id?: string;
    errcode?: number;
    errmsg?: string;
  };
  if (data.errcode && data.errcode !== 0) {
    throw new Error(parseWeChatError(data, '提交发布失败'));
  }
  const publishId = String(data.publish_id ?? '');
  const updatedArticle = storage.upsertArticle({
    id: article.id,
    status: 'published',
    wechatPublishId: publishId,
    lastSyncedAt: new Date().toISOString(),
    lastSyncMessage: `已提交微信发布任务（publish_id: ${publishId}）`,
  });
  return { publishId, updatedArticle };
}
