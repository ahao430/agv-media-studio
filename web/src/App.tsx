import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Moon,
  Palette,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  AccountMode,
  ActiveArticlePayload,
  Article,
  BootstrapPayload,
  CharacterCard,
  ClientAccount,
  ContentType,
  CreationTemplate,
  PlatformType,
  UiThemeMode,
} from './types';
import { OnboardingModal } from './components/OnboardingModal';
import { GuideModal, type UpdateCheckResult } from './components/GuideModal';
import { WeChatConnectWizard } from './components/WeChatConnectWizard';
import { exportComicCompositePng } from './comicExport';

type TabKey = 'studio' | 'articles' | 'templates' | 'channels';
type ComposerSubTab = 'create' | 'editor' | 'media';

const CONTENT_TYPES: Array<{ id: ContentType; label: string; sub: string }> = [
  { id: 'article_illustrated', label: '图文配插画', sub: '公众号 / 科普' },
  { id: 'comic', label: '多格漫画', sub: '角色连载分镜' },
  { id: 'novel', label: '小说创作', sub: '章节 + 续写' },
  { id: 'xiaohongshu', label: '小红书笔记', sub: '3:4 爆款图文' },
  { id: 'video_script', label: '短视频脚本', sub: '分镜 + 关键帧' },
  { id: 'article', label: '纯文字长文', sub: '深度专栏文章' },
];

const PLATFORM_LABELS: Record<PlatformType, string> = {
  wechat: '微信公众号',
  xiaohongshu: '小红书',
  douyin: '抖音 / 视频号',
  bilibili: 'B站专栏/视频',
  zhihu: '知乎',
  generic: '通用媒体',
};

const MODE_LABELS: Record<AccountMode, string> = {
  manual: '免配置（一键复制）',
  direct_api: 'API 直连（全自动）',
  browser_bridge: '浏览器桥接',
  third_party: '开放平台扫码（预留）',
};

const STATUS_LABELS: Record<Article['status'], string> = {
  draft: '草稿',
  generating: 'AI 生成中',
  ready: '待发布',
  synced: '已同步草稿',
  published: '已发布',
  failed: '失败',
};

const WECHAT_LINKS = {
  mpPortal: 'https://mp.weixin.qq.com/',
  devPlatform: 'https://developers.weixin.qq.com/platform/',
  tokenDoc: 'https://developers.weixin.qq.com/doc/offiaccount/Basic_Information/Get_access_token.html',
  privilegesDoc:
    'https://developers.weixin.qq.com/doc/offiaccount/Getting_Started/Explanation_of_interface_privileges.html',
  xhsCreator: 'https://creator.xiaohongshu.com/publish/publish',
};

function HelpTip({ text }: { text: string }) {
  return (
    <span className="ws-tip" tabIndex={0} aria-label={text}>
      ?
      <span className="ws-tip-bubble">{text}</span>
    </span>
  );
}

async function copyRichHtml(html: string, plainText: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ]);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const holder = document.createElement('div');
    holder.contentEditable = 'true';
    holder.style.position = 'fixed';
    holder.style.left = '-9999px';
    holder.innerHTML = html;
    document.body.appendChild(holder);
    const range = document.createRange();
    range.selectNodeContents(holder);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    const ok = document.execCommand('copy');
    sel?.removeAllRanges();
    document.body.removeChild(holder);
    return ok;
  } catch {
    return false;
  }
}

async function copyPlainText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function AppWorkbench() {
  const appRef = useRef<App | null>(null);
  const [connected, setConnected] = useState(false);
  const [canMessage, setCanMessage] = useState(false);
  const [hostTheme, setHostTheme] = useState<'light' | 'dark'>('light');
  const [uiTheme, setUiTheme] = useState<UiThemeMode>('auto');

  const [tab, setTab] = useState<TabKey>('studio');
  const [composerTab, setComposerTab] = useState<ComposerSubTab>('create');
  const [mobilePane, setMobilePane] = useState<'composer' | 'preview'>('composer');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showWeChatWizard, setShowWeChatWizard] = useState(false);
  const [bypassGlobalGuide, setBypassGlobalGuide] = useState(false);

  const [boot, setBoot] = useState<BootstrapPayload | null>(null);
  const [active, setActive] = useState<ActiveArticlePayload | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Composer state
  const [topic, setTopic] = useState('');
  const [imageCount, setImageCount] = useState(3);
  const [useBgSession, setUseBgSession] = useState(false);
  const [comicLayout, setComicLayout] = useState<'strip' | 'grid'>('strip');

  // Works list filters
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Editors for Channels, Templates, Characters
  const [editingAccount, setEditingAccount] = useState<{
    id?: string;
    name: string;
    platform: PlatformType;
    mode: AccountMode;
    appId: string;
    appSecret: string;
    apiProxyUrl: string;
    apiProxyToken: string;
    authorDefault: string;
    notes: string;
  } | null>(null);

  const [editingTemplate, setEditingTemplate] = useState<
    (Partial<CreationTemplate> & { referenceImageDataUrl?: string }) | null
  >(null);

  const [editingChar, setEditingChar] = useState<
    (Partial<CharacterCard> & { referenceImageDataUrl?: string }) | null
  >(null);
  const [accountPicker, setAccountPicker] = useState<{
    title: string;
    subtitle: string;
    platform: PlatformType;
    accounts: ClientAccount[];
    selectedId: string;
    onConfirm: (account: ClientAccount) => Promise<void>;
  } | null>(null);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const callTool = useCallback(
    async <T = Record<string, unknown>>(name: string, args: Record<string, unknown> = {}): Promise<T> => {
      const app = appRef.current;
      if (!app) throw new Error('MCP App 尚未连接');
      const res = await app.callServerTool({ name, arguments: args });
      if (res.isError) {
        const msg =
          res.content?.find((c): c is { type: 'text'; text: string } => c.type === 'text')?.text ||
          `工具 ${name} 执行失败`;
        throw new Error(msg);
      }
      return (res.structuredContent ?? {}) as T;
    },
    [],
  );

  const refreshBootstrap = useCallback(
    async (preferredArticleId?: string) => {
      const data = await callTool<BootstrapPayload>(
        'app_bootstrap',
        preferredArticleId ? { articleId: preferredArticleId } : {},
      );
      setBoot(data);
      setActive(data.active);
      if (data.preferences?.uiTheme) {
        setUiTheme(data.preferences.uiTheme);
      }
      if (data.onboarding && !data.onboarding.completed) {
        setShowOnboarding(true);
      }
    },
    [callTool],
  );

  useEffect(() => {
    const app = new App({ name: 'Media Studio', version: '0.3.0' }, {});
    appRef.current = app;

    app.onhostcontextchanged = (ctx) => {
      if (ctx.theme) {
        setHostTheme(ctx.theme === 'dark' ? 'dark' : 'light');
        applyDocumentTheme(ctx.theme);
      }
      if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    };

    app.ontoolresult = (result) => {
      const sc = result.structuredContent as { activeArticleId?: string } | undefined;
      void refreshBootstrap(sc?.activeArticleId ?? undefined);
    };

    let cancelled = false;
    (async () => {
      try {
        await app.connect();
        if (cancelled) return;
        const ctx = app.getHostContext();
        if (ctx?.theme) {
          setHostTheme(ctx.theme === 'dark' ? 'dark' : 'light');
          applyDocumentTheme(ctx.theme);
        }
        if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
        const caps = app.getHostCapabilities() as Record<string, unknown> | undefined;
        setCanMessage(Boolean(caps?.message));
        setConnected(true);
        await refreshBootstrap();
      } catch (err) {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : '连接 Antigravity 宿主失败', true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshBootstrap, showToast]);

  const effectiveTheme: 'light' | 'dark' = uiTheme === 'auto' ? hostTheme : uiTheme;

  const handleToggleTheme = async () => {
    const next: UiThemeMode = effectiveTheme === 'dark' ? 'light' : 'dark';
    setUiTheme(next);
    try {
      await callTool('app_set_preferences', { uiTheme: next });
    } catch {
      // ignore
    }
  };

  const currentArticle = active?.article ?? null;

  const activeAccount = useMemo(() => {
    if (!boot) return null;
    return boot.accounts.find((a) => a.id === currentArticle?.accountId) ?? boot.accounts[0] ?? null;
  }, [boot, currentArticle]);

  const activeTemplate = useMemo(() => {
    if (!boot || !currentArticle) return null;
    return (
      boot.templates.find((t) => t.id === currentArticle.templateId) ??
      boot.templates.find((t) => t.contentType === currentArticle.contentType) ??
      boot.templates[0] ??
      null
    );
  }, [boot, currentArticle]);

  const matchingTemplates = useMemo(() => {
    if (!boot || !currentArticle) return [];
    const exact = boot.templates.filter((t) => t.contentType === currentArticle.contentType);
    return exact.length > 0 ? exact : boot.templates;
  }, [boot, currentArticle]);

  const selectedCharacter = useMemo(() => {
    if (!boot || !currentArticle?.characterId) return null;
    return boot.characterCards.find((c) => c.id === currentArticle.characterId) ?? null;
  }, [boot, currentArticle?.characterId]);

  const articleStats = useMemo(() => {
    const md = currentArticle?.markdown || '';
    const plain = md
      .replace(/\[\[IMAGE_\d+[^\]]*\]\]/g, '')
      .replace(/[#>*`\-_\[\]()!]/g, '')
      .replace(/\s+/g, '');
    const chars = plain.length;
    const readMinutes = Math.max(1, Math.ceil(chars / 380));
    const readyImgs = (currentArticle?.images || []).filter((i) => Boolean(i.localFile)).length;
    const totalImgs = (currentArticle?.images || []).length;
    return { chars, readMinutes, readyImgs, totalImgs };
  }, [currentArticle]);

  const saveArticlePatch = useCallback(
    async (patch: Partial<Article>, silent = false) => {
      if (!currentArticle) return;
      try {
        const res = await callTool<ActiveArticlePayload & { bootstrap: BootstrapPayload }>(
          'app_save_article',
          { ...currentArticle, ...patch },
        );
        setActive({
          article: res.article,
          previewHtml: res.previewHtml,
          imagePreviews: res.imagePreviews,
          coverPreview: res.coverPreview,
        });
        if (res.bootstrap) setBoot(res.bootstrap);
        if (!silent) showToast('已保存并更新预览');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存失败', true);
      }
    },
    [callTool, currentArticle, showToast],
  );

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const updateArticleLocalAndSave = useCallback(
    (patch: Partial<Article>) => {
      if (!active) return;
      const merged: Article = { ...active.article, ...patch };
      setActive({ ...active, article: merged });
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void callTool<ActiveArticlePayload & { bootstrap: BootstrapPayload }>(
          'app_save_article',
          merged as unknown as Record<string, unknown>,
        )
          .then((res) => {
            setActive({
              article: res.article,
              previewHtml: res.previewHtml,
              imagePreviews: res.imagePreviews,
              coverPreview: res.coverPreview,
            });
            if (res.bootstrap) setBoot(res.bootstrap);
          })
          .catch(() => {});
      }, 450);
    },
    [active, callTool],
  );

  const handleSelectContentType = async (nextType: ContentType) => {
    if (!currentArticle || !boot) return;
    const firstTpl = boot.templates.find((t) => t.contentType === nextType);
    const matchedAcc =
      (firstTpl && boot.accounts.find((a) => a.platform === firstTpl.defaultPlatform)) || activeAccount;
    if (firstTpl) {
      setImageCount(firstTpl.recommendedImageCount);
    }
    const patch: Partial<Article> = {
      contentType: nextType,
      templateId: firstTpl?.id ?? currentArticle.templateId,
      platform: firstTpl?.defaultPlatform ?? currentArticle.platform,
      themeId: firstTpl?.defaultThemeId ?? currentArticle.themeId,
      accountId: matchedAcc?.id ?? currentArticle.accountId,
    };
    if (nextType === 'novel' && !currentArticle.novelMeta) {
      patch.novelMeta = {
        seriesTitle: '未命名连载小说',
        chapterNumber: 1,
        chapterTitle: '第一章 初遇',
        worldBible: '',
        previousSummary: '',
      };
    }
    await saveArticlePatch(patch, true);
  };

  const handleSelectTemplate = async (tpl: CreationTemplate) => {
    if (!currentArticle || !boot) return;
    setImageCount(tpl.recommendedImageCount);
    const matchedAcc = boot.accounts.find((a) => a.platform === tpl.defaultPlatform);
    await saveArticlePatch(
      {
        templateId: tpl.id,
        contentType: tpl.contentType,
        themeId: tpl.defaultThemeId,
        platform: tpl.defaultPlatform,
        accountId: matchedAcc?.id ?? currentArticle.accountId,
      },
      true,
    );
    showToast(`已套用模板「${tpl.name}」`);
  };

  const dispatchToAntigravity = useCallback(
    async (promptText: string, successNotice: string, taskTitle = 'Media Studio 任务') => {
      const app = appRef.current;
      try {
        setBusy('正在派发给 Antigravity...');
        if (app && canMessage) {
          const payload: Record<string, unknown> = {
            role: 'user',
            content: [{ type: 'text', text: promptText }],
          };
          if (useBgSession) {
            payload._meta = { 'com.google.antigravity/message': { target: 'new' } };
          }
          await app.sendMessage(payload as Parameters<App['sendMessage']>[0]);
          showToast(successNotice);
          return;
        }

        // Global view fallback: try local ConversationService via MCP server
        if (boot?.serverCanCreateConversation) {
          const res = await callTool<{ dispatched: boolean; conversationId?: string; reason?: string }>(
            'app_dispatch_ai_task',
            { title: taskTitle, prompt: promptText },
          );
          if (res.dispatched) {
            showToast(`${successNotice}（已在后台新建对话执行）`);
            return;
          }
        }

        // Graceful clipboard fallback so the user is never blocked
        const copied = await copyPlainText(promptText);
        if (copied) {
          showToast(
            '当前为左侧全局视图：已自动复制完整 AI 指令到剪贴板！直接粘贴到右侧对话发送即可（或从右侧面板「+ → Media Studio」打开即可免粘贴一键直连）。',
          );
        } else {
          showToast('当前为左侧全局视图，请从右侧面板「+ → Media Studio」打开以直接唤起 AI。', true);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : '派发任务失败', true);
      } finally {
        setBusy(null);
      }
    },
    [boot?.serverCanCreateConversation, callTool, canMessage, showToast, useBgSession],
  );

  const handleAiGenerateFull = async () => {
    if (!currentArticle) return;
    const finalTopic = topic.trim() || currentArticle.topic || currentArticle.title;
    if (!finalTopic) {
      showToast('请先输入创作主题或剧情梗概', true);
      return;
    }
    const typeInfo = CONTENT_TYPES.find((c) => c.id === currentArticle.contentType);
    const character = boot?.characterCards.find((c) => c.id === currentArticle.characterId);

    const lines = [
      `请使用 wechat-studio 技能在 Media Studio 中完成以下全媒体创作：`,
      `- 创作类型：${typeInfo?.label || currentArticle.contentType} (contentType="${currentArticle.contentType}")`,
      `- 目标平台：${PLATFORM_LABELS[currentArticle.platform]} (platform="${currentArticle.platform}")`,
      `- 选用模板：${activeTemplate?.name || '默认'} (templateId="${activeTemplate?.id || ''}")`,
      `- 主题/剧情：${finalTopic}`,
      character ? `- 主角设定卡：${character.name} (characterId="${character.id}")` : `- 主角设定卡：按题材自由发挥`,
      `- 配图规划：${imageCount > 0 ? `1 张封面图（slotIndex=0）+ ${imageCount} 张正文/分镜配图（slotIndex=1..${imageCount}）` : '纯文字模式，无需正文配图（可仅生成 1 张封面或 0 张）'}`,
    ];

    if (currentArticle.contentType === 'novel' && currentArticle.novelMeta) {
      lines.push(
        `- 小说信息：书名《${currentArticle.novelMeta.seriesTitle}》第 ${currentArticle.novelMeta.chapterNumber} 章「${currentArticle.novelMeta.chapterTitle}」`,
      );
      if (currentArticle.novelMeta.worldBible) {
        lines.push(`- 世界观与设定：${currentArticle.novelMeta.worldBible}`);
      }
      if (currentArticle.novelMeta.previousSummary) {
        lines.push(`- 前情提要：${currentArticle.novelMeta.previousSummary}`);
      }
    }

    lines.push(
      `请先调用 get_studio_context(templateId="${activeTemplate?.id || ''}", characterId="${character?.id || ''}", articleId="${currentArticle.id}") 获取完整模板写作提示词、画风提示词与参考图路径；创作完成后调用 save_generated_article（附带 contentType、platform、tags/novelMeta 与 imageSlots），再调用 image-generator 出图（若返回了 characterCard.referenceImagePath 请务必作为参考图传入以锁定人设一致；多图时请每批最多 2 张分批错峰调用，避免并发过多触发 429 限流）并通过 attach_article_image 回填，最后调用 open_wechat_studio 刷新预览。`,
    );

    await dispatchToAntigravity(
      lines.join('\n'),
      useBgSession ? '已启动独立后台会话创作，完成后会自动刷新预览！' : '已发送至当前对话，Antigravity 正在创作中！',
    );
  };

  const handleContinueNovelChapter = async () => {
    if (!currentArticle) return;
    const prevMeta = currentArticle.novelMeta || {
      seriesTitle: currentArticle.title,
      chapterNumber: 1,
      chapterTitle: '第一章',
      worldBible: '',
      previousSummary: '',
    };
    const nextChapter = (prevMeta.chapterNumber || 1) + 1;

    const created = await callTool<ActiveArticlePayload & { bootstrap: BootstrapPayload }>('app_save_article', {
      title: `《${prevMeta.seriesTitle}》第 ${nextChapter} 章`,
      author: currentArticle.author,
      digest: `续写自第 ${prevMeta.chapterNumber} 章`,
      contentType: 'novel',
      templateId: currentArticle.templateId,
      platform: currentArticle.platform,
      accountId: currentArticle.accountId,
      themeId: currentArticle.themeId || 'warm-paper',
      characterId: currentArticle.characterId,
      includeAiBadge: false,
      status: 'generating',
      novelMeta: {
        seriesTitle: prevMeta.seriesTitle,
        chapterNumber: nextChapter,
        chapterTitle: `第 ${nextChapter} 章`,
        worldBible: prevMeta.worldBible || '',
        previousSummary: prevMeta.previousSummary || currentArticle.digest || '',
      },
      markdown: `正在续写《${prevMeta.seriesTitle}》第 ${nextChapter} 章...`,
      images: [],
    });
    setActive({
      article: created.article,
      previewHtml: created.previewHtml,
      imagePreviews: created.imagePreviews,
      coverPreview: created.coverPreview,
    });
    if (created.bootstrap) setBoot(created.bootstrap);

    const prompt = [
      `请为小说《${prevMeta.seriesTitle}》续写第 ${nextChapter} 章（目标 articleId="${created.article.id}"，上一章 articleId="${currentArticle.id}"）：`,
      `1. 先调用 get_studio_context(articleId="${currentArticle.id}") 读取上一章结尾、世界观与角色锚点；`,
      `2. 顺畅承接剧情，创作约 2000 字的第 ${nextChapter} 章正文（含 1-2 个章节关键插画槽位 [[IMAGE_1: ...]]，并在末尾更新 novelMeta.previousSummary）；`,
      `3. 调用 save_generated_article(articleId="${created.article.id}", contentType="novel", ...) 保存章节，生成插画并 attach_article_image，最后调用 open_wechat_studio(articleId="${created.article.id}") 刷新。`,
    ].join('\n');

    await dispatchToAntigravity(prompt, `已新建第 ${nextChapter} 章并派发 AI 续写！`);
  };

  const handleRegenerateSlot = async (slotIndex: number) => {
    if (!currentArticle) return;
    const slot = currentArticle.images.find((i) => i.slotIndex === slotIndex);
    const prompt = [
      `请为 Media Studio 作品 articleId="${currentArticle.id}" 单独重绘第 ${slotIndex} 号图片（${slot?.label || `图 ${slotIndex}`}）：`,
      `1. 先调用 get_studio_context(articleId="${currentArticle.id}") 获取模板画风、参考图与角色锚点；`,
      `2. 结合画面描述「${slot?.caption || slot?.prompt || currentArticle.title}」使用 image-generator 重新绘制（比例参考模板 ${activeTemplate?.aspectRatio || '16:9'}；若返回了 characterCard.referenceImagePath 请将其作为参考图传入以保证人物/宠物外貌一致）；`,
      `3. 调用 attach_article_image(articleId="${currentArticle.id}", slotIndex=${slotIndex}, sourcePath=...) 替换并刷新 open_wechat_studio。`,
    ].join('\n');
    await dispatchToAntigravity(prompt, `已派发重绘「${slot?.label || `图 ${slotIndex}`}」`);
  };

  const handleExportComicComposite = async () => {
    if (!currentArticle || !active) return;
    try {
      setBusy('正在合成高清漫画大图...');
      await exportComicCompositePng({
        title: currentArticle.title,
        author: currentArticle.author,
        markdown: currentArticle.markdown,
        slots: currentArticle.images,
        imagePreviews: active.imagePreviews,
        layout: comicLayout,
      });
      showToast(
        `已合成导出「${comicLayout === 'grid' ? '四格网格' : '条漫长图'}」PNG，可直接用于公众号或小红书发布！`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '合成导出失败', true);
    } finally {
      setBusy(null);
    }
  };

  const handleGenerateCharacterPortrait = async (char: CharacterCard) => {
    const prompt = [
      `请为 Media Studio 角色卡「${char.name}」(characterId="${char.id}"，定位：${char.role}) 生成一张 1:1 真实日系动漫角色立绘参考图：`,
      `1. 严格遵循角色外貌锚点：${char.appearanceAnchor || char.name}`,
      `2. 性格气质：${char.personality || '生动有表现力'}；构图要求：居中半身/头像立绘、干净线条、柔和粉彩背景、严格无文字无水印；`,
      `3. 使用 image-generator 生成图片后，调用 attach_character_image(characterId="${char.id}", sourcePath=...) 绑定到该角色卡，最后调用 open_wechat_studio 刷新预览。`,
    ].join('\n');
    await dispatchToAntigravity(prompt, `已派发为「${char.name}」生成 AI 角色立绘！`);
  };

  const openExternalUrl = useCallback(
    async (url: string, label?: string) => {
      const app = appRef.current;
      try {
        if (app) {
          await app.openLink({ url });
          return;
        }
      } catch {
        // Fallback below
      }
      const ok = await copyPlainText(url);
      showToast(ok ? `已复制「${label || '官方链接'}」，请在浏览器粘贴打开：${url}` : url);
    },
    [showToast],
  );

  const handleWeChatQrScanSetup = async () => {
    const prompt = [
      `请帮我执行 Media Studio 的「一键微信扫码配置」流程：`,
      `1. 调用 browser 子智能体打开 https://mp.weixin.qq.com/ ，暂停等我用微信扫码登录公众号后台；`,
      `2. 登录成功后，读取账号设置中的公众号名称、主体/认证状态以及开发者ID (AppID)；如需查看 AppSecret 与 API IP 白名单，引导我去微信开发者平台 https://developers.weixin.qq.com/platform/（2025-12-01 起开发接口管理已迁移至此）；`,
      `3. 若已具备草稿箱 API 权限（已认证号或已实名个人号），调用 configure_channel_account(platform="wechat", mode="direct_api", ...) 写入账号并引导补填 AppSecret / 白名单 IP（或固定 IP 中转）；若暂不想配白名单则设为 mode="browser_bridge"；`,
      `4. 最后调用 open_wechat_studio 刷新工作台。`,
    ].join('\n');
    await dispatchToAntigravity(
      prompt,
      '已启动「一键微信扫码配置」，请在浏览器窗格中用管理员微信扫码登录！',
    );
  };

  const handleBrowserBridgePublish = async (platform: PlatformType, targetAccount?: ClientAccount) => {
    if (!currentArticle) return;
    const targetUrl =
      platform === 'xiaohongshu'
        ? 'https://creator.xiaohongshu.com/publish/publish'
        : 'https://mp.weixin.qq.com/';
    const platformName = PLATFORM_LABELS[platform];
    const accLabel = targetAccount ? `（指定账号：「${targetAccount.name}」）` : '';

    if (targetAccount && targetAccount.id !== currentArticle.accountId) {
      await saveArticlePatch({ accountId: targetAccount.id, platform: targetAccount.platform }, true);
    }

    const prompt = [
      `请使用浏览器桥接模式将 Media Studio 作品 articleId="${currentArticle.id}"（标题：「${currentArticle.title}」）自动填入【${platformName}】${accLabel}创作者后台草稿箱：`,
      `1. 先调用 get_studio_context(articleId="${currentArticle.id}", includeExportHtml=true) 获取标题、正文、标签与本地封面/配图绝对路径；`,
      `2. 调用 browser 子智能体打开 ${targetUrl}（如未登录或当前登录账号不是「${targetAccount?.name || platformName}」请暂停等我扫码切换），新建图文/笔记并填入标题、正文、标签与配图，最后「存草稿」（不要直接发布）。`,
    ].join('\n');
    await dispatchToAntigravity(
      prompt,
      `已派发【${platformName}${accLabel}】浏览器桥接任务，请在浏览器中配合扫码登录。`,
      `${platformName}浏览器桥接发布`,
    );
  };

  const handleCopyWeChatHtml = async () => {
    if (!currentArticle) return;
    try {
      setBusy('正在编译微信内联 HTML...');
      const res = await callTool<{ copyHtml: string; exportFolder: string }>('app_export_article', {
        articleId: currentArticle.id,
      });
      const ok = await copyRichHtml(res.copyHtml, currentArticle.markdown);
      showToast(
        ok
          ? '已复制微信合规富文本！去公众号后台 Cmd+V 即可保留全部排版样式。'
          : `已导出本地图文包：${res.exportFolder}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '复制失败', true);
    } finally {
      setBusy(null);
    }
  };

  const handleCopyXhsNote = async () => {
    if (!currentArticle) return;
    try {
      setBusy('正在整理小红书笔记与标签...');
      const res = await callTool<{ xhsText: string; exportFolder: string }>('app_export_article', {
        articleId: currentArticle.id,
      });
      const ok = await copyPlainText(res.xhsText);
      showToast(
        ok
          ? `已复制小红书正文+标签！配图已同步导出至 ${res.exportFolder}`
          : `已导出本地目录：${res.exportFolder}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '复制失败', true);
    } finally {
      setBusy(null);
    }
  };

  const handlePushWeChatDraft = async (targetAccount?: ClientAccount) => {
    if (!currentArticle) return;
    const acc = targetAccount ?? activeAccount;
    try {
      setBusy(`正在推送至「${acc?.name || '微信公众号'}」草稿箱...`);
      const res = await callTool<
        ActiveArticlePayload & { uploadedCount: number; bootstrap: BootstrapPayload }
      >('app_push_wechat_draft', {
        articleId: currentArticle.id,
        accountId: acc?.id,
      });
      setActive({
        article: res.article,
        previewHtml: res.previewHtml,
        imagePreviews: res.imagePreviews,
        coverPreview: res.coverPreview,
      });
      if (res.bootstrap) setBoot(res.bootstrap);
      showToast(`已同步至「${acc?.name || '微信'}」草稿箱（上传素材 ${res.uploadedCount} 个）！`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '推送失败', true);
    } finally {
      setBusy(null);
    }
  };

  const handlePublishWeChat = async (targetAccount?: ClientAccount) => {
    if (!currentArticle) return;
    const acc = targetAccount ?? activeAccount;
    const accLabel = acc ? `（指定账号：「${acc.name}」）` : '';
    const prompt = [
      `请使用浏览器打开微信公众号后台，引导我将已同步到草稿箱的作品 articleId="${currentArticle.id}"（标题：「${currentArticle.title}」）从草稿箱正式发布${accLabel}：`,
      `1. 调用 browser 子智能体打开 https://mp.weixin.qq.com/（如未登录或当前账号不是「${acc?.name || '目标公众号'}」，请立即暂停等我扫码登录/切换）；`,
      `2. 登录成功后，在左侧菜单进入「内容管理 → 草稿箱」，找到标题包含「${currentArticle.title.slice(0, 24)}」的草稿并打开编辑/预览页；`,
      `3. 帮我核对标题、封面与正文排版无误后，定位到「发表」按钮（不要擅自替我完成最终群发确认），暂停引导我点击「发表」并用手机微信扫码完成发布。`,
    ].join('\n');
    await dispatchToAntigravity(
      prompt,
      `已打开浏览器引导从「${acc?.name || '微信公众号'}」草稿箱发布，请在浏览器窗格配合扫码！`,
      '公众号草稿箱引导发布',
    );
  };

  const runWithPlatformAccount = useCallback(
    async (
      platform: PlatformType,
      actionTitle: string,
      actionSubtitle: string,
      runner: (acc: ClientAccount) => Promise<void>,
      filterFn?: (acc: ClientAccount) => boolean,
    ) => {
      if (!boot) return;
      const allForPlatform = boot.accounts.filter((a) => a.platform === platform);
      const candidates = filterFn ? allForPlatform.filter(filterFn) : allForPlatform;
      const list = candidates.length > 0 ? candidates : allForPlatform;

      if (list.length === 0) {
        showToast(`尚未配置「${PLATFORM_LABELS[platform]}」账号，请先在「发布渠道」中添加。`, true);
        setTab('channels');
        return;
      }
      if (list.length === 1) {
        await runner(list[0]);
        return;
      }
      const preferred =
        list.find((a) => a.id === currentArticle?.accountId)?.id ?? list[0].id;
      setAccountPicker({
        title: actionTitle,
        subtitle: actionSubtitle,
        platform,
        accounts: list,
        selectedId: preferred,
        onConfirm: runner,
      });
    },
    [boot, currentArticle?.accountId, showToast],
  );

  const handleCreateNewWork = async (contentType: ContentType = 'article_illustrated') => {
    try {
      const tpl = boot?.templates.find((t) => t.contentType === contentType) ?? boot?.templates[0];
      const acc =
        (tpl && boot?.accounts.find((a) => a.platform === tpl.defaultPlatform)) ?? activeAccount;
      const res = await callTool<ActiveArticlePayload & { bootstrap: BootstrapPayload }>('app_save_article', {
        title: contentType === 'novel' ? '《新连载小说》第 1 章' : '未命名新作品',
        author: acc?.authorDefault || 'Media Studio',
        digest: '',
        contentType,
        templateId: tpl?.id,
        platform: tpl?.defaultPlatform || 'wechat',
        accountId: acc?.id,
        themeId: tpl?.defaultThemeId || 'anime-coral',
        characterId: boot?.characterCards[0]?.id,
        tags: contentType === 'xiaohongshu' ? ['AI创作', '灵感分享'] : [],
        novelMeta:
          contentType === 'novel'
            ? {
                seriesTitle: '新连载小说',
                chapterNumber: 1,
                chapterTitle: '第一章 序幕',
                worldBible: '',
                previousSummary: '',
              }
            : undefined,
        includeAiBadge: contentType !== 'novel',
        markdown: '在这里输入你的正文，或在左侧「AI 创作」输入主题一键生成。\n',
        images:
          (tpl?.recommendedImageCount ?? 1) > 0
            ? [
                { slotIndex: 0, label: '封面图', caption: '封面画面', prompt: '' },
                { slotIndex: 1, label: '插图 1', caption: '第一张配图', prompt: '' },
              ]
            : [],
      });
      setActive({
        article: res.article,
        previewHtml: res.previewHtml,
        imagePreviews: res.imagePreviews,
        coverPreview: res.coverPreview,
      });
      if (res.bootstrap) setBoot(res.bootstrap);
      setTab('studio');
      setComposerTab('create');
      showToast('已新建空白作品');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '新建失败', true);
    }
  };

  const handleAddImageSlot = async () => {
    if (!currentArticle) return;
    const maxIndex = currentArticle.images.reduce((m, s) => Math.max(m, s.slotIndex), 0);
    const nextIdx = maxIndex + 1;
    const nextImages = [
      ...currentArticle.images,
      { slotIndex: nextIdx, label: `插图 ${nextIdx}`, caption: `第 ${nextIdx} 张配图`, prompt: '' },
    ];
    const nextMarkdown = `${currentArticle.markdown.trimEnd()}\n\n[[IMAGE_${nextIdx}: 第 ${nextIdx} 张配图]]\n`;
    await saveArticlePatch({ images: nextImages, markdown: nextMarkdown }, false);
  };

  const handleLocalImageUpload = (slotIndex: number, file: File) => {
    if (!currentArticle) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        setBusy('正在保存本地图片...');
        const res = await callTool<ActiveArticlePayload & { bootstrap: BootstrapPayload }>(
          'app_upload_image_data',
          { articleId: currentArticle.id, slotIndex, dataUrl: reader.result },
        );
        setActive({
          article: res.article,
          previewHtml: res.previewHtml,
          imagePreviews: res.imagePreviews,
          coverPreview: res.coverPreview,
        });
        if (res.bootstrap) setBoot(res.bootstrap);
        showToast(`已替换槽位 #${slotIndex} 图片`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '图片上传失败', true);
      } finally {
        setBusy(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCompleteOnboarding = useCallback(
    async (options: {
      preferredMode: AccountMode;
      quickAccount?: { name: string; mode: AccountMode; appId?: string; appSecret?: string };
      starterTopic?: string;
    }) => {
      try {
        if (options.quickAccount) {
          const accRes = await callTool<{ account: ClientAccount; bootstrap: BootstrapPayload }>(
            'app_save_account',
            { ...options.quickAccount, platform: 'wechat', authorDefault: options.quickAccount.name },
          );
          setBoot(accRes.bootstrap);
          if (currentArticle) {
            await saveArticlePatch({ accountId: accRes.account.id }, true);
          }
        }
        const res = await callTool<{ bootstrap: BootstrapPayload }>('app_complete_onboarding', {
          completed: true,
          preferredMode: options.preferredMode,
        });
        if (res.bootstrap) setBoot(res.bootstrap);
        if (options.starterTopic) {
          setTopic(options.starterTopic);
          setComposerTab('create');
          showToast('已填入示例选题，点击「一键 AI 生成」即可开始创作！');
        }
        setShowOnboarding(false);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存引导状态失败', true);
      }
    },
    [callTool, currentArticle, saveArticlePatch, showToast],
  );

  const filteredArticles = useMemo(() => {
    if (!boot) return [];
    return boot.articles.filter((a) => {
      if (typeFilter !== 'all' && a.contentType !== typeFilter) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        return a.title.toLowerCase().includes(q) || (a.digest || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [boot, searchText, typeFilter]);

  if (!connected || !boot) {
    return (
      <div className="ws-shell" data-theme={effectiveTheme} style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="ws-muted">正在连接 Media Studio 本地工作台...</div>
      </div>
    );
  }

  // 左侧全局视图无对话上下文，默认展示引导提示图，引导用户从右侧面板「+ → Media Studio」打开
  if (!canMessage && !boot.serverCanCreateConversation && !bypassGlobalGuide) {
    return (
      <div
        className="ws-shell"
        data-theme={effectiveTheme}
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          padding: '28px 20px',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 640,
            background: 'var(--ws-surface)',
            border: '1px solid var(--ws-border)',
            borderRadius: 18,
            padding: '28px 28px 24px',
            boxShadow: 'var(--ws-shadow)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 18,
            textAlign: 'center',
          }}
        >
          <div className="ws-row" style={{ justifyContent: 'center', gap: 10 }}>
            <span className="ws-brand-dot" style={{ width: 32, height: 32, fontSize: 15 }}>
              M
            </span>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
              请在右侧辅助面板打开 Media Studio
            </h2>
          </div>

          <p className="ws-muted" style={{ margin: 0, maxWidth: 500, fontSize: 13, lineHeight: 1.65 }}>
            当前为左侧全局视图（未绑定对话，无法一键直连 AI 生成与生图）。回到任意对话窗口，从右侧辅助面板的{' '}
            <strong style={{ color: 'var(--ws-text)' }}>「+」</strong> 菜单打开{' '}
            <strong style={{ color: 'var(--ws-brand)' }}>Media Studio</strong>，即可开启完整 AI 直连工作台（支持右上角最大化全屏）。
          </p>

          {/* Visual Guide Illustration */}
          <div
            style={{
              width: '100%',
              background: 'var(--ws-bg)',
              border: '1px solid var(--ws-border)',
              borderRadius: 14,
              padding: 14,
            }}
          >
            <svg
              viewBox="0 0 600 260"
              width="100%"
              style={{ display: 'block', borderRadius: 10 }}
              role="img"
              aria-label="在右侧辅助面板点击加号打开 Media Studio 示意图"
            >
              {/* Outer App Frame */}
              <rect x="4" y="4" width="592" height="252" rx="12" fill="#0f172a" stroke="#334155" strokeWidth="2" />
              {/* Traffic lights */}
              <circle cx="24" cy="20" r="4.5" fill="#ef4444" />
              <circle cx="38" cy="20" r="4.5" fill="#f59e0b" />
              <circle cx="52" cy="20" r="4.5" fill="#22c55e" />
              <text x="72" y="24" fill="#94a3b8" fontSize="11" fontFamily="-apple-system, sans-serif">
                Antigravity 工作区
              </text>

              {/* Left Sidebar (dimmed) */}
              <rect x="14" y="36" width="56" height="208" rx="8" fill="#1e293b" opacity="0.65" />
              <rect x="24" y="50" width="36" height="8" rx="4" fill="#475569" />
              <rect x="24" y="68" width="36" height="8" rx="4" fill="#334155" />
              <rect x="24" y="86" width="36" height="8" rx="4" fill="#334155" />
              <text x="42" y="232" textAnchor="middle" fill="#64748b" fontSize="9.5" fontFamily="-apple-system, sans-serif">
                左侧栏
              </text>

              {/* Middle Chat Pane */}
              <rect x="80" y="36" width="215" height="208" rx="8" fill="#1e293b" />
              <text x="94" y="56" fill="#cbd5e1" fontSize="11" fontWeight="600" fontFamily="-apple-system, sans-serif">
                ① 任意对话窗口
              </text>
              <rect x="94" y="68" width="150" height="22" rx="6" fill="#334155" />
              <rect x="120" y="100" width="160" height="28" rx="6" fill="#312e81" opacity="0.85" />
              <rect x="94" y="138" width="136" height="20" rx="6" fill="#334155" />
              <rect x="94" y="206" width="186" height="26" rx="7" fill="#0f172a" stroke="#475569" strokeWidth="1" />
              <text x="104" y="223" fill="#64748b" fontSize="10" fontFamily="-apple-system, sans-serif">
                输入「打开 Media Studio」也可唤起
              </text>

              {/* Right Aux Pane (Highlighted) */}
              <rect x="305" y="36" width="281" height="208" rx="8" fill="#172033" stroke="#07c160" strokeWidth="2" />
              {/* Top Tab Bar of Right Pane */}
              <rect x="307" y="38" width="277" height="32" rx="6" fill="#1e293b" />
              <rect x="315" y="45" width="76" height="19" rx="5" fill="#0f172a" />
              <text x="353" y="58" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="-apple-system, sans-serif">
                预览 / 终端
              </text>

              {/* Highlighted "+" Button */}
              <circle cx="412" cy="54" r="14" fill="#07c160" opacity="0.22" />
              <rect x="401" y="43" width="22" height="22" rx="6" fill="#07c160" />
              <text x="412" y="59" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="700" fontFamily="-apple-system, sans-serif">
                +
              </text>

              {/* Callout Badge pointing to "+" */}
              <rect x="435" y="42" width="140" height="24" rx="12" fill="#07c160" />
              <text x="505" y="58" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700" fontFamily="-apple-system, sans-serif">
                ② 点击这里添加面板
              </text>

              {/* Dropdown Menu Card */}
              <rect x="352" y="78" width="212" height="122" rx="10" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
              <text x="366" y="98" fill="#94a3b8" fontSize="10" fontFamily="-apple-system, sans-serif">
                选择要打开的辅助面板
              </text>
              {/* Selected Menu Item: Media Studio */}
              <rect x="362" y="106" width="192" height="40" rx="8" fill="#07c160" fillOpacity="0.18" stroke="#07c160" strokeWidth="1.5" />
              <rect x="372" y="115" width="22" height="22" rx="6" fill="url(#msGrad)" />
              <text x="383" y="130" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800" fontFamily="-apple-system, sans-serif">
                M
              </text>
              <text x="402" y="124" fill="#f8fafc" fontSize="11.5" fontWeight="700" fontFamily="-apple-system, sans-serif">
                Media Studio
              </text>
              <text x="402" y="139" fill="#86efac" fontSize="9.5" fontFamily="-apple-system, sans-serif">
                AI 一键直连 · 自动生图 · 推草稿箱
              </text>

              {/* Other dummy menu items */}
              <rect x="362" y="154" width="192" height="16" rx="4" fill="#1e293b" />
              <rect x="362" y="176" width="140" height="14" rx="4" fill="#1e293b" />

              {/* Bottom caption inside right pane */}
              <text x="445" y="226" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="-apple-system, sans-serif">
                打开后点击右上角最大化即可全屏操作
              </text>

              <defs>
                <linearGradient id="msGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#07c160" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          <div className="ws-row" style={{ justifyContent: 'center', gap: 10 }}>
            <button
              className="ws-btn ws-btn-primary"
              onClick={async () => {
                const ok = await copyPlainText('打开 Media Studio 媒体工作台');
                showToast(
                  ok
                    ? '已复制「打开 Media Studio 媒体工作台」，粘贴到任意对话发送即可在右侧面板打开！'
                    : '请在任意对话输入「打开 Media Studio 媒体工作台」',
                );
              }}
            >
              <Copy size={13} /> 复制唤起口令（粘贴到对话即打开）
            </button>
            <button className="ws-btn" onClick={() => setBypassGlobalGuide(true)}>
              仅查看作品 / 渠道（只读模式）
            </button>
          </div>

          {toast && (
            <div
              className="ws-pill ok"
              style={{ marginTop: 2, padding: '6px 12px', fontSize: 12, whiteSpace: 'normal' }}
            >
              {toast.text}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="ws-shell" data-theme={effectiveTheme}>
      {/* Clean Slim Header */}
      <header className="ws-header">
        <div className="ws-brand">
          <span className="ws-brand-dot">M</span>
          <span>Media Studio</span>
          <button
            type="button"
            className="ws-pill"
            style={{ cursor: 'pointer' }}
            onClick={() => setShowGuide(true)}
            title="查看使用教程与检查新版本"
          >
            v{boot.version || '0.3.0'}
          </button>
          <span
            className={`ws-pill ${canMessage || boot.serverCanCreateConversation ? 'ok' : 'warn'}`}
            title={
              canMessage
                ? '右侧面板模式：支持一键直连当前或后台会话'
                : boot.serverCanCreateConversation
                  ? '全局视图模式：支持自动新建后台会话执行 AI 任务'
                  : '全局视图模式：点 AI 按钮会自动复制指令；从右侧面板「+ → Media Studio」打开可免粘贴直连'
            }
          >
            {canMessage
              ? 'AI 直连'
              : boot.serverCanCreateConversation
                ? 'AI 后台就绪'
                : '全局视图 · 点 AI 复制指令'}
          </span>
        </div>

        <nav className="ws-tabs">
          <button className={`ws-tab ${tab === 'studio' ? 'active' : ''}`} onClick={() => setTab('studio')}>
            <Sparkles size={13} /> 创作台
          </button>
          <button className={`ws-tab ${tab === 'articles' ? 'active' : ''}`} onClick={() => setTab('articles')}>
            <BookOpen size={13} /> 作品库 ({boot.articles.length})
          </button>
          <button className={`ws-tab ${tab === 'templates' ? 'active' : ''}`} onClick={() => setTab('templates')}>
            <Layers size={13} /> 模板与资产
          </button>
          <button className={`ws-tab ${tab === 'channels' ? 'active' : ''}`} onClick={() => setTab('channels')}>
            <Settings size={13} /> 发布渠道
          </button>
        </nav>

        <div className="ws-header-right">
          <button
            className="ws-icon-btn"
            onClick={handleToggleTheme}
            title={effectiveTheme === 'dark' ? '切换为亮色模式 (Light)' : '切换为暗色模式 (Dark)'}
          >
            {effectiveTheme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button className="ws-icon-btn" onClick={() => setShowGuide(true)} title="使用教程与配置指南">
            <HelpCircle size={14} />
          </button>
          <button
            className="ws-icon-btn"
            onClick={() => void refreshBootstrap(currentArticle?.id)}
            title="刷新最新生成内容"
          >
            <RefreshCw size={13} />
          </button>
          <button className="ws-btn ws-btn-primary ws-btn-sm" onClick={() => void handleCreateNewWork()}>
            <FilePlus2 size={12} /> 新建
          </button>
        </div>
      </header>

      {currentArticle?.status === 'generating' && tab === 'studio' && (
        <div className="ws-gen-banner">
          <div className="ws-row">
            <span className="ws-pulse-dot" />
            <span>
              <strong>Antigravity 正在后台创作中</strong> · 已完成配图 {articleStats.readyImgs}/{articleStats.totalImgs}
            </span>
          </div>
          <button className="ws-btn ws-btn-sm" onClick={() => void refreshBootstrap(currentArticle.id)}>
            <RefreshCw size={11} /> 刷新进度
          </button>
        </div>
      )}

      <main className="ws-main">
        {/* TAB 1: CALM 2-PANE STUDIO */}
        {tab === 'studio' && currentArticle && (
          <>
            <div className="ws-narrow-bar">
              <button
                className={`ws-tab ${mobilePane === 'composer' ? 'active' : ''}`}
                onClick={() => setMobilePane('composer')}
              >
                <Wand2 size={12} /> 创作与编辑
              </button>
              <button
                className={`ws-tab ${mobilePane === 'preview' ? 'active' : ''}`}
                onClick={() => setMobilePane('preview')}
              >
                <Smartphone size={12} /> 预览与发布
              </button>
            </div>

            <div className="ws-split" data-mobile={mobilePane}>
              {/* LEFT PANE: Focused 3-subtab Composer */}
              <aside className="ws-composer">
                <div className="ws-subtabs">
                  <button
                    className={`ws-subtab ${composerTab === 'create' ? 'active' : ''}`}
                    onClick={() => setComposerTab('create')}
                  >
                    <Sparkles size={12} /> AI 创作
                  </button>
                  <button
                    className={`ws-subtab ${composerTab === 'editor' ? 'active' : ''}`}
                    onClick={() => setComposerTab('editor')}
                  >
                    <FileText size={12} /> 正文与设定
                  </button>
                  <button
                    className={`ws-subtab ${composerTab === 'media' ? 'active' : ''}`}
                    onClick={() => setComposerTab('media')}
                  >
                    <ImageIcon size={12} /> 配图 ({articleStats.readyImgs}/{articleStats.totalImgs})
                  </button>
                </div>

                <div className="ws-composer-body">
                  {composerTab === 'create' && (
                    <>
                      {/* 1. Content Type */}
                      <div>
                        <div className="ws-section-label">
                          <span>1. 选择创作类型</span>
                          <span className="ws-pill ai">
                            {CONTENT_TYPES.find((c) => c.id === currentArticle.contentType)?.label}
                          </span>
                        </div>
                        <div className="ws-type-grid">
                          {CONTENT_TYPES.map((ct) => (
                            <button
                              key={ct.id}
                              className={`ws-type-chip ${currentArticle.contentType === ct.id ? 'active' : ''}`}
                              onClick={() => void handleSelectContentType(ct.id)}
                            >
                              <strong>{ct.label}</strong>
                              <span>{ct.sub}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 2. Preset Templates with Reference Image */}
                      <div>
                        <div className="ws-section-label">
                          <span>2. 预设模板（自带提示词与参考图）</span>
                          <button
                            className="ws-btn ws-btn-sm"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={() => setTab('templates')}
                          >
                            管理模板
                          </button>
                        </div>
                        <div className="ws-tpl-list">
                          {matchingTemplates.map((tpl) => (
                            <button
                              key={tpl.id}
                              className={`ws-tpl-card ${activeTemplate?.id === tpl.id ? 'active' : ''}`}
                              onClick={() => void handleSelectTemplate(tpl)}
                            >
                              {tpl.referencePreview && (
                                <img className="ws-tpl-thumb" src={tpl.referencePreview} alt={tpl.name} />
                              )}
                              <div className="ws-tpl-title">{tpl.name}</div>
                              <div className="ws-muted" style={{ fontSize: 11, lineHeight: 1.35 }}>
                                {tpl.badge} · 推荐 {tpl.recommendedImageCount} 图
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 3. Topic / Novel prompt */}
                      <div className="ws-field">
                        <label>
                          {currentArticle.contentType === 'novel'
                            ? '3. 本章剧情梗概 / 冲突设定'
                            : '3. 创作主题 / 核心想法'}
                        </label>
                        <textarea
                          className="ws-textarea"
                          placeholder={
                            currentArticle.contentType === 'novel'
                              ? '例如：主角在雨夜便利店意外捡到一枚能回溯 5 分钟的怀表，却发现店员早已认识自己...'
                              : currentArticle.contentType === 'xiaohongshu'
                                ? '例如：打工人私藏的 5 个 AI 效率神技，每天提前 1 小时下班'
                                : '输入你的选题、要点或故事灵感...'
                          }
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                        />
                      </div>

                      {/* 4. Visual Character Card Selector + Live Preview */}
                      <div>
                        <div className="ws-section-label">
                          <span>4. 主角设定卡（锁定漫画/插画人物外观）</span>
                          <button
                            className="ws-btn ws-btn-sm"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={() => setTab('templates')}
                          >
                            管理角色
                          </button>
                        </div>
                        <div className="ws-char-grid">
                          <button
                            type="button"
                            className={`ws-char-option ${!currentArticle.characterId ? 'active' : ''}`}
                            onClick={() => void saveArticlePatch({ characterId: '' }, true)}
                          >
                            <div className="ws-char-avatar-empty">自由发挥</div>
                            <strong>不限定主角</strong>
                            <span>按题材生成</span>
                          </button>
                          {boot.characterCards.map((c) => (
                            <button
                              type="button"
                              key={c.id}
                              className={`ws-char-option ${currentArticle.characterId === c.id ? 'active' : ''}`}
                              onClick={() => void saveArticlePatch({ characterId: c.id }, true)}
                            >
                              {c.referencePreview ? (
                                <img className="ws-char-avatar" src={c.referencePreview} alt={c.name} />
                              ) : (
                                <div className="ws-char-avatar-empty">{c.name.slice(0, 2)}</div>
                              )}
                              <strong>{c.name}</strong>
                              <span>{c.role}</span>
                            </button>
                          ))}
                        </div>

                        {selectedCharacter && (
                          <div className="ws-char-preview">
                            {selectedCharacter.referencePreview && (
                              <img
                                className="ws-char-preview-img"
                                src={selectedCharacter.referencePreview}
                                alt={selectedCharacter.name}
                              />
                            )}
                            <div className="ws-char-preview-meta">
                              <div className="ws-between" style={{ gap: 6 }}>
                                <div className="ws-row" style={{ gap: 6 }}>
                                  <strong style={{ fontSize: 12 }}>{selectedCharacter.name}</strong>
                                  <span className="ws-pill ai">{selectedCharacter.role}</span>
                                </div>
                                <button
                                  type="button"
                                  className="ws-btn ws-btn-ai ws-btn-sm"
                                  style={{ padding: '2px 7px', fontSize: 10.5 }}
                                  disabled={Boolean(busy)}
                                  onClick={() => void handleGenerateCharacterPortrait(selectedCharacter)}
                                >
                                  <Sparkles size={10} /> AI 重绘立绘
                                </button>
                              </div>
                              {selectedCharacter.personality && (
                                <div style={{ fontSize: 11.5, color: 'var(--ws-text)' }}>
                                  性格：{selectedCharacter.personality}
                                </div>
                              )}
                              <div className="ws-char-preview-anchor" title={selectedCharacter.appearanceAnchor}>
                                外貌锚点：{selectedCharacter.appearanceAnchor || '未填写'}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Compact inline options */}
                      <div className="ws-row">
                        <div className="ws-field" style={{ width: 122 }}>
                          <label>配图 / 漫格数</label>
                          <select
                            className="ws-select"
                            value={imageCount}
                            onChange={(e) => setImageCount(Number(e.target.value))}
                          >
                            <option value={0}>纯文字 (0 图)</option>
                            {[1, 2, 3, 4, 5, 6].map((n) => (
                              <option key={n} value={n}>
                                {currentArticle.contentType === 'comic' ? `${n} 格 + 封面` : `${n} 张 + 封面`}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="ws-field" style={{ flex: 1 }}>
                          <label>目标发布渠道</label>
                          <select
                            className="ws-select"
                            value={currentArticle.accountId || ''}
                            onChange={(e) => {
                              const acc = boot.accounts.find((a) => a.id === e.target.value);
                              void saveArticlePatch(
                                { accountId: e.target.value, platform: acc?.platform ?? currentArticle.platform },
                                true,
                              );
                            }}
                          >
                            {boot.accounts.map((a) => (
                              <option key={a.id} value={a.id}>
                                [{PLATFORM_LABELS[a.platform]}] {a.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <label className="ws-checkbox">
                        <input
                          type="checkbox"
                          checked={useBgSession}
                          onChange={(e) => setUseBgSession(e.target.checked)}
                        />
                        <span>
                          改为独立后台新会话生成（默认直接使用左侧当前会话）
                        </span>
                      </label>

                      <button
                        className="ws-btn ws-btn-ai"
                        disabled={Boolean(busy)}
                        onClick={handleAiGenerateFull}
                      >
                        <Wand2 size={15} /> 一键 AI 生成
                        {currentArticle.contentType === 'novel' ? '小说章节' : '完整作品'}
                      </button>

                      {currentArticle.contentType === 'novel' && (
                        <button
                          className="ws-btn"
                          disabled={Boolean(busy)}
                          onClick={handleContinueNovelChapter}
                        >
                          <Sparkles size={13} /> 基于本章「AI 续写下一章」
                        </button>
                      )}
                    </>
                  )}

                  {composerTab === 'editor' && (
                    <>
                      <div className="ws-field">
                        <label>作品标题</label>
                        <input
                          className="ws-input"
                          value={currentArticle.title}
                          onChange={(e) => updateArticleLocalAndSave({ title: e.target.value })}
                        />
                      </div>

                      <div className="ws-row">
                        <div className="ws-field" style={{ flex: 1 }}>
                          <label>作者 / 笔名</label>
                          <input
                            className="ws-input"
                            value={currentArticle.author}
                            onChange={(e) => updateArticleLocalAndSave({ author: e.target.value })}
                          />
                        </div>
                        <div className="ws-field" style={{ flex: 1 }}>
                          <label>摘要</label>
                          <input
                            className="ws-input"
                            value={currentArticle.digest}
                            onChange={(e) => updateArticleLocalAndSave({ digest: e.target.value })}
                          />
                        </div>
                      </div>

                      {currentArticle.contentType === 'novel' && (
                        <div className="ws-card" style={{ padding: 11 }}>
                          <div className="ws-card-title">
                            <span>📖 小说连载设定</span>
                            <span className="ws-pill">
                              第 {currentArticle.novelMeta?.chapterNumber ?? 1} 章
                            </span>
                          </div>
                          <div className="ws-row">
                            <input
                              className="ws-input"
                              style={{ flex: 1 }}
                              placeholder="书名"
                              value={currentArticle.novelMeta?.seriesTitle || ''}
                              onChange={(e) =>
                                updateArticleLocalAndSave({
                                  novelMeta: {
                                    seriesTitle: e.target.value,
                                    chapterNumber: currentArticle.novelMeta?.chapterNumber ?? 1,
                                    chapterTitle: currentArticle.novelMeta?.chapterTitle ?? '',
                                    worldBible: currentArticle.novelMeta?.worldBible ?? '',
                                    previousSummary: currentArticle.novelMeta?.previousSummary ?? '',
                                  },
                                })
                              }
                            />
                            <input
                              className="ws-input"
                              style={{ width: 76 }}
                              type="number"
                              min={1}
                              value={currentArticle.novelMeta?.chapterNumber ?? 1}
                              onChange={(e) =>
                                updateArticleLocalAndSave({
                                  novelMeta: {
                                    seriesTitle: currentArticle.novelMeta?.seriesTitle ?? '',
                                    chapterNumber: Number(e.target.value) || 1,
                                    chapterTitle: currentArticle.novelMeta?.chapterTitle ?? '',
                                    worldBible: currentArticle.novelMeta?.worldBible ?? '',
                                    previousSummary: currentArticle.novelMeta?.previousSummary ?? '',
                                  },
                                })
                              }
                            />
                          </div>
                          <textarea
                            className="ws-textarea"
                            style={{ minHeight: 54 }}
                            placeholder="世界观 / 人物关系设定（续写时自动继承）"
                            value={currentArticle.novelMeta?.worldBible || ''}
                            onChange={(e) =>
                              updateArticleLocalAndSave({
                                novelMeta: {
                                  seriesTitle: currentArticle.novelMeta?.seriesTitle ?? '',
                                  chapterNumber: currentArticle.novelMeta?.chapterNumber ?? 1,
                                  chapterTitle: currentArticle.novelMeta?.chapterTitle ?? '',
                                  worldBible: e.target.value,
                                  previousSummary: currentArticle.novelMeta?.previousSummary ?? '',
                                },
                              })
                            }
                          />
                        </div>
                      )}

                      {(currentArticle.contentType === 'xiaohongshu' ||
                        currentArticle.platform === 'xiaohongshu' ||
                        currentArticle.contentType === 'video_script') && (
                        <div className="ws-field">
                          <label>话题标签（用空格或逗号分隔）</label>
                          <input
                            className="ws-input"
                            placeholder="例如：AI创作 动漫插画 效率工具"
                            value={(currentArticle.tags || []).join(' ')}
                            onChange={(e) =>
                              updateArticleLocalAndSave({
                                tags: e.target.value
                                  .split(/[\s,，#]+/)
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                          />
                        </div>
                      )}

                      <div className="ws-field">
                        <label>Markdown 正文 / 脚本内容（自动保存）</label>
                        <textarea
                          className="ws-textarea mono"
                          value={currentArticle.markdown}
                          onChange={(e) => updateArticleLocalAndSave({ markdown: e.target.value })}
                        />
                      </div>

                      <label className="ws-checkbox">
                        <input
                          type="checkbox"
                          checked={currentArticle.includeAiBadge}
                          onChange={(e) => void saveArticlePatch({ includeAiBadge: e.target.checked }, true)}
                        />
                        <span>文末附加「AI 辅助创作」合规声明</span>
                      </label>
                    </>
                  )}

                  {composerTab === 'media' && (
                    <>
                      {activeTemplate?.referencePreview && (
                        <div className="ws-slot-card">
                          <div className="ws-between">
                            <strong>当前模板参考图：{activeTemplate.name}</strong>
                            <span className="ws-pill">{activeTemplate.aspectRatio}</span>
                          </div>
                          <img
                            className="ws-slot-thumb"
                            src={activeTemplate.referencePreview}
                            alt={activeTemplate.name}
                          />
                          <div className="ws-muted" style={{ fontSize: 11 }}>
                            画风词：{activeTemplate.visualPrompt.slice(0, 95)}...
                          </div>
                        </div>
                      )}

                      <div className="ws-between">
                        <strong>作品封面与配图槽位 ({currentArticle.images.length})</strong>
                        <button className="ws-btn ws-btn-sm" onClick={handleAddImageSlot}>
                          <Plus size={12} /> 加配图位
                        </button>
                      </div>

                      {currentArticle.images.length === 0 && (
                        <div className="ws-muted">当前作品暂无图片槽位，点上方「+ 加配图位」或使用 AI 自动生成。</div>
                      )}

                      {currentArticle.images.map((slot) => {
                        const preview = active?.imagePreviews[slot.slotIndex];
                        return (
                          <div key={slot.slotIndex} className="ws-slot-card">
                            <div className="ws-between">
                              <strong>{slot.label || (slot.slotIndex === 0 ? '封面图' : `插图 ${slot.slotIndex}`)}</strong>
                              {slot.wechatUrl && <span className="ws-pill ok">已传微信</span>}
                            </div>
                            {preview ? (
                              <img className="ws-slot-thumb" src={preview} alt={slot.caption} />
                            ) : (
                              <div className="ws-muted" style={{ textAlign: 'center', padding: '14px 0' }}>
                                待生成图片
                              </div>
                            )}
                            {slot.caption && <div className="ws-muted">{slot.caption}</div>}
                            <div className="ws-row">
                              <button
                                className="ws-btn ws-btn-ai ws-btn-sm"
                                style={{ padding: '4px 9px', fontSize: 11.5 }}
                                disabled={Boolean(busy)}
                                onClick={() => handleRegenerateSlot(slot.slotIndex)}
                              >
                                <Sparkles size={11} /> AI 重绘
                              </button>
                              <label className="ws-btn ws-btn-sm" style={{ cursor: 'pointer' }}>
                                <Upload size={11} /> 本地替换
                                <input
                                  type="file"
                                  accept="image/*"
                                  style={{ display: 'none' }}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleLocalImageUpload(slot.slotIndex, file);
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </aside>

              {/* RIGHT PANE: Calm Preview & Publish Stage */}
              <section className="ws-stage">
                <div className="ws-stage-toolbar">
                  <div className="ws-row" style={{ gap: 5 }}>
                    {boot.themes.map((t) => (
                      <button
                        key={t.id}
                        className={`ws-theme-chip ${currentArticle.themeId === t.id ? 'active' : ''}`}
                        onClick={() => void saveArticlePatch({ themeId: t.id }, true)}
                        title={t.description}
                      >
                        <span className="ws-theme-swatch" style={{ background: t.accent }} />
                        {t.name}
                      </button>
                    ))}
                  </div>
                  <div className="ws-muted" style={{ fontSize: 11.5 }}>
                    {articleStats.chars} 字 · 约 {articleStats.readMinutes} 分钟
                  </div>
                </div>

                <div className="ws-stage-canvas">
                  {currentArticle.contentType === 'comic' ? (
                    /* Dedicated Comic / 4-Koma Manga Reader Preview */
                    <article className="ws-comic-reader" data-layout={comicLayout}>
                      <div className="ws-comic-masthead">
                        <div className="ws-row" style={{ gap: 7 }}>
                          <span
                            style={{
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: '#ec4899',
                              color: '#fff',
                              fontSize: 10.5,
                              fontWeight: 800,
                              letterSpacing: 0.5,
                            }}
                          >
                            COMIC
                          </span>
                          <strong style={{ fontSize: 12.5 }}>漫画分镜专属预览</strong>
                          {selectedCharacter && (
                            <span style={{ fontSize: 11, color: '#94a3b8' }}>· 主角：{selectedCharacter.name}</span>
                          )}
                        </div>
                        <div className="ws-row" style={{ gap: 6 }}>
                          <div className="ws-comic-layout-switch">
                            <button
                              type="button"
                              className={`ws-comic-layout-btn ${comicLayout === 'strip' ? 'active' : ''}`}
                              onClick={() => setComicLayout('strip')}
                            >
                              条漫竖读
                            </button>
                            <button
                              type="button"
                              className={`ws-comic-layout-btn ${comicLayout === 'grid' ? 'active' : ''}`}
                              onClick={() => setComicLayout('grid')}
                            >
                              四格网格
                            </button>
                          </div>
                          <button
                            type="button"
                            className="ws-comic-export-btn"
                            disabled={Boolean(busy)}
                            onClick={() => void handleExportComicComposite()}
                            title="按当前排版合成为一张高清 PNG 大图下载"
                          >
                            <Download size={12} /> 导出合图
                          </button>
                        </div>
                      </div>
                      <div className="ws-comic-body">
                        {active?.coverPreview && (
                          <img
                            className="ws-phone-cover"
                            src={active.coverPreview}
                            alt="漫画封面"
                            style={{ border: '2px solid #1e293b', borderRadius: 10, marginBottom: 12 }}
                          />
                        )}
                        <div className="ws-comic-title-bar">
                          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>
                            {activeAccount?.name || 'Media Studio'} · {currentArticle.author}
                          </div>
                          <h1>{currentArticle.title}</h1>
                          {currentArticle.images.some((s) => s.slotIndex > 0) && (
                            <div className="ws-comic-quick-slots">
                              <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>快捷重绘：</span>
                              {currentArticle.images
                                .filter((s) => s.slotIndex > 0)
                                .sort((a, b) => a.slotIndex - b.slotIndex)
                                .map((slot) => {
                                  const ready = Boolean(active?.imagePreviews[slot.slotIndex]);
                                  return (
                                    <button
                                      key={slot.slotIndex}
                                      type="button"
                                      className={`ws-comic-slot-pill ${ready ? 'ready' : ''}`}
                                      disabled={Boolean(busy)}
                                      onClick={() => void handleRegenerateSlot(slot.slotIndex)}
                                      title={`单独重绘第 ${slot.slotIndex} 格`}
                                    >
                                      <RefreshCw size={10} /> 第{slot.slotIndex}格
                                    </button>
                                  );
                                })}
                            </div>
                          )}
                        </div>
                        <div dangerouslySetInnerHTML={{ __html: active?.previewHtml || '' }} />
                      </div>
                    </article>
                  ) : currentArticle.contentType === 'novel' ? (
                    /* Novel Reader Preview */
                    <article className="ws-novel-reader">
                      <div style={{ fontSize: 12, color: '#8b7355', marginBottom: 6 }}>
                        《{currentArticle.novelMeta?.seriesTitle || '连载小说'}》 · 第{' '}
                        {currentArticle.novelMeta?.chapterNumber ?? 1} 章
                      </div>
                      <h1 style={{ margin: '0 0 18px', fontSize: 22, color: '#2c1e12' }}>
                        {currentArticle.title}
                      </h1>
                      <div dangerouslySetInnerHTML={{ __html: active?.previewHtml || '' }} />
                    </article>
                  ) : currentArticle.contentType === 'xiaohongshu' ||
                    currentArticle.platform === 'xiaohongshu' ? (
                    /* Xiaohongshu 3:4 Note Preview */
                    <div className="ws-phone">
                      <div className="ws-phone-status">
                        <span>9:41</span>
                        <span style={{ color: '#ff2442' }}>小红书笔记预览</span>
                        <span>5G</span>
                      </div>
                      <div className="ws-phone-body">
                        {active?.coverPreview ? (
                          <img className="ws-xhs-cover" src={active.coverPreview} alt="小红书封面" />
                        ) : (
                          <div
                            className="ws-xhs-cover"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#9f1239',
                              fontWeight: 700,
                              fontSize: 13,
                            }}
                          >
                            3:4 小红书封面图（待生成）
                          </div>
                        )}
                        <h1 className="ws-phone-title">{currentArticle.title}</h1>
                        <div className="ws-phone-meta">
                          <strong style={{ color: '#ff2442' }}>{activeAccount?.name || '小红书创作者'}</strong>
                          <span>刚刚</span>
                        </div>
                        <div dangerouslySetInnerHTML={{ __html: active?.previewHtml || '' }} />
                        {(currentArticle.tags || []).length > 0 && (
                          <div className="ws-xhs-tags">
                            {(currentArticle.tags || []).map((tag) => (
                              <span key={tag} className="ws-xhs-tag">
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* WeChat / Generic Phone Preview */
                    <div className="ws-phone">
                      <div className="ws-phone-status">
                        <span>9:41</span>
                        <span>{PLATFORM_LABELS[currentArticle.platform]}预览</span>
                        <span>5G</span>
                      </div>
                      <div className="ws-phone-body">
                        {active?.coverPreview && (
                          <img className="ws-phone-cover" src={active.coverPreview} alt="封面图" />
                        )}
                        <h1 className="ws-phone-title">{currentArticle.title}</h1>
                        <div className="ws-phone-meta">
                          <strong>{activeAccount?.name || 'Media Studio'}</strong>
                          <span>{currentArticle.author}</span>
                          <span>刚刚</span>
                        </div>
                        <div dangerouslySetInnerHTML={{ __html: active?.previewHtml || '' }} />
                      </div>
                    </div>
                  )}
                </div>

                {/* Clean Channel-aware Publish Footer */}
                <div className="ws-stage-footer">
                  <div className="ws-row">
                    <span className={`ws-pill ${currentArticle.platform === 'xiaohongshu' ? 'xhs' : 'ok'}`}>
                      {PLATFORM_LABELS[currentArticle.platform]}
                    </span>
                    <span className="ws-pill">{STATUS_LABELS[currentArticle.status]}</span>
                  </div>

                  <div className="ws-row">
                    {currentArticle.platform === 'xiaohongshu' ? (
                      <>
                        <button className="ws-btn" disabled={Boolean(busy)} onClick={handleCopyXhsNote}>
                          <Copy size={13} /> 复制小红书正文+标签
                        </button>
                        <button
                          className="ws-btn ws-btn-xhs"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            void runWithPlatformAccount(
                              'xiaohongshu',
                              '选择要发布的小红书账号',
                              '你配置了多个小红书账号，请选择本次要写入草稿箱的目标账号：',
                              (acc) => handleBrowserBridgePublish('xiaohongshu', acc),
                            )
                          }
                        >
                          <Globe size={13} /> 浏览器桥接发布小红书
                        </button>
                      </>
                    ) : (
                      <>
                        <button className="ws-btn" disabled={Boolean(busy)} onClick={handleCopyWeChatHtml}>
                          <Copy size={13} /> 复制微信富文本
                        </button>
                        <button
                          className="ws-btn ws-btn-primary"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            void runWithPlatformAccount(
                              'wechat',
                              '选择要推送草稿箱的公众号',
                              '你配置了多个微信公众号，请选择本次要推送草稿箱的目标账号：',
                              (acc) => handlePushWeChatDraft(acc),
                              (acc) => acc.mode === 'direct_api',
                            )
                          }
                        >
                          <Send size={13} /> 推送微信草稿箱
                        </button>
                        <button
                          className="ws-btn"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            void runWithPlatformAccount(
                              currentArticle.platform,
                              `选择要发布的${PLATFORM_LABELS[currentArticle.platform]}账号`,
                              '你配置了多个账号，请选择本次通过浏览器桥接写入的目标账号：',
                              (acc) => handleBrowserBridgePublish(currentArticle.platform, acc),
                            )
                          }
                        >
                          <Globe size={13} /> 浏览器桥接
                        </button>
                        {boot.accounts.some((a) => a.platform === 'xiaohongshu') && (
                          <button
                            className="ws-btn ws-btn-xhs"
                            disabled={Boolean(busy)}
                            onClick={() =>
                              void runWithPlatformAccount(
                                'xiaohongshu',
                                '选择要同步草稿箱的小红书账号',
                                '将把当前作品自动填入所选小红书账号的创作者后台草稿箱：',
                                (acc) => handleBrowserBridgePublish('xiaohongshu', acc),
                              )
                            }
                          >
                            <Globe size={13} /> 发小红书草稿
                          </button>
                        )}
                        {currentArticle.wechatDraftMediaId && (
                          <button
                            className="ws-btn ws-btn-primary"
                            disabled={Boolean(busy)}
                            onClick={() =>
                              void runWithPlatformAccount(
                                'wechat',
                                '选择要前往草稿箱发布的公众号',
                                '请选择已推送草稿的公众号，将打开浏览器进入草稿箱引导你完成发表：',
                                (acc) => handlePublishWeChat(acc),
                                (acc) => acc.mode === 'direct_api',
                              )
                            }
                          >
                            <CheckCircle2 size={13} /> 打开草稿箱发布
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </>
        )}

        {/* TAB 2: WORKS LIBRARY */}
        {tab === 'articles' && (
          <div className="ws-page">
            <div className="ws-between">
              <div className="ws-row">
                <input
                  className="ws-input"
                  style={{ width: 250 }}
                  placeholder="搜索作品标题或摘要..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
                <select
                  className="ws-select"
                  style={{ width: 150 }}
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="all">全部创作类型</option>
                  {CONTENT_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ws-row">
                <button className="ws-btn" onClick={() => void handleCreateNewWork('novel')}>
                  + 新建小说章节
                </button>
                <button className="ws-btn ws-btn-xhs" onClick={() => void handleCreateNewWork('xiaohongshu')}>
                  + 新建小红书笔记
                </button>
                <button className="ws-btn ws-btn-primary" onClick={() => void handleCreateNewWork('article_illustrated')}>
                  + 新建图文
                </button>
              </div>
            </div>

            <div className="ws-grid-2">
              {filteredArticles.map((art) => (
                <div key={art.id} className="ws-card">
                  <div className="ws-between">
                    <span className="ws-pill ai">
                      {CONTENT_TYPES.find((c) => c.id === art.contentType)?.label || '图文'}
                    </span>
                    <span className={`ws-pill ${art.platform === 'xiaohongshu' ? 'xhs' : 'ok'}`}>
                      {PLATFORM_LABELS[art.platform]}
                    </span>
                  </div>
                  <strong style={{ fontSize: 13.5 }}>{art.title}</strong>
                  <div className="ws-muted">{art.digest || '暂无摘要'}</div>
                  <div className="ws-between">
                    <span className="ws-muted">
                      {STATUS_LABELS[art.status]} · 配图 {art.readyImageCount}/{art.imageCount}
                    </span>
                    <div className="ws-row">
                      <button
                        className="ws-btn ws-btn-sm"
                        onClick={async () => {
                          const res = await callTool<ActiveArticlePayload>('app_get_article', {
                            articleId: art.id,
                          });
                          setActive(res);
                          setTab('studio');
                        }}
                      >
                        打开
                      </button>
                      <button
                        className="ws-btn ws-btn-danger ws-btn-sm"
                        onClick={async () => {
                          const next = await callTool<BootstrapPayload>('app_delete_article', {
                            articleId: art.id,
                          });
                          setBoot(next);
                          setActive(next.active);
                          showToast('已删除作品');
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: TEMPLATES & CHARACTER ASSETS */}
        {tab === 'templates' && (
          <div className="ws-page">
            <div className="ws-between">
              <div>
                <h3 style={{ margin: 0 }}>预设创作模板（自带提示词与参考图）</h3>
                <div className="ws-muted">每个模板绑定专属写作提示词、画风提示词和参考图，一键套用。</div>
              </div>
              <button
                className="ws-btn ws-btn-primary ws-btn-sm"
                onClick={() =>
                  setEditingTemplate({
                    name: '',
                    contentType: 'article_illustrated',
                    badge: '自定义',
                    description: '',
                    writingPrompt: '',
                    visualPrompt: '',
                    aspectRatio: '16:9',
                    defaultThemeId: 'anime-coral',
                    defaultPlatform: 'wechat',
                    recommendedImageCount: 3,
                  })
                }
              >
                + 新增预设模板
              </button>
            </div>

            {editingTemplate && (
              <div className="ws-card">
                <div className="ws-row">
                  <input
                    className="ws-input"
                    style={{ flex: 1 }}
                    placeholder="模板名称"
                    value={editingTemplate.name || ''}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                  />
                  <select
                    className="ws-select"
                    style={{ width: 150 }}
                    value={editingTemplate.contentType || 'article_illustrated'}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        contentType: e.target.value as ContentType,
                      })
                    }
                  >
                    {CONTENT_TYPES.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="ws-select"
                    style={{ width: 140 }}
                    value={editingTemplate.defaultPlatform || 'wechat'}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        defaultPlatform: e.target.value as PlatformType,
                      })
                    }
                  >
                    {Object.entries(PLATFORM_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  className="ws-textarea"
                  placeholder="写作提示词（结构、语气、分镜要求）"
                  value={editingTemplate.writingPrompt || ''}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, writingPrompt: e.target.value })}
                />
                <textarea
                  className="ws-textarea"
                  placeholder="视觉/画风提示词 (Visual Prompt)"
                  value={editingTemplate.visualPrompt || ''}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, visualPrompt: e.target.value })}
                />
                <div className="ws-between">
                  <label className="ws-btn ws-btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={12} /> 上传本地参考图
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setEditingTemplate((prev) =>
                              prev ? { ...prev, referenceImageDataUrl: reader.result as string } : prev,
                            );
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  <div className="ws-row">
                    <button
                      className="ws-btn ws-btn-primary ws-btn-sm"
                      onClick={async () => {
                        if (!editingTemplate.name?.trim()) return showToast('请填写模板名称', true);
                        const res = await callTool<{ bootstrap: BootstrapPayload }>(
                          'app_save_template',
                          editingTemplate as Record<string, unknown>,
                        );
                        setBoot(res.bootstrap);
                        setEditingTemplate(null);
                        showToast('预设模板已保存');
                      }}
                    >
                      保存模板
                    </button>
                    <button className="ws-btn ws-btn-sm" onClick={() => setEditingTemplate(null)}>
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="ws-grid-2">
              {boot.templates.map((tpl) => (
                <div key={tpl.id} className="ws-card">
                  {tpl.referencePreview && (
                    <img className="ws-tpl-thumb" src={tpl.referencePreview} alt={tpl.name} />
                  )}
                  <div className="ws-between">
                    <strong>{tpl.name}</strong>
                    <span className="ws-pill ai">{tpl.badge}</span>
                  </div>
                  <div className="ws-muted">{tpl.description}</div>
                  <div className="ws-row">
                    <button
                      className="ws-btn ws-btn-primary ws-btn-sm"
                      onClick={() => {
                        void handleSelectTemplate(tpl);
                        setTab('studio');
                      }}
                    >
                      套用此模板
                    </button>
                    <button className="ws-btn ws-btn-sm" onClick={() => setEditingTemplate(tpl)}>
                      编辑
                    </button>
                    <button
                      className="ws-btn ws-btn-danger ws-btn-sm"
                      onClick={async () => {
                        const next = await callTool<BootstrapPayload>('app_delete_template', {
                          templateId: tpl.id,
                        });
                        setBoot(next);
                        showToast('已删除模板');
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Character Cards */}
            <div className="ws-between" style={{ marginTop: 10 }}>
              <h3 style={{ margin: 0 }}>
                <Palette size={15} style={{ verticalAlign: -2, marginRight: 6 }} />
                角色设定卡（漫画/小说人物一致性锚点）
              </h3>
              <button
                className="ws-btn ws-btn-sm"
                onClick={() => setEditingChar({ name: '', role: '主角', appearanceAnchor: '', personality: '' })}
              >
                + 新增角色卡
              </button>
            </div>

            {editingChar && (
              <div className="ws-card">
                <div className="ws-row">
                  <input
                    className="ws-input"
                    style={{ flex: 1 }}
                    placeholder="角色名"
                    value={editingChar.name || ''}
                    onChange={(e) => setEditingChar({ ...editingChar, name: e.target.value })}
                  />
                  <input
                    className="ws-input"
                    style={{ width: 160 }}
                    placeholder="角色定位"
                    value={editingChar.role || ''}
                    onChange={(e) => setEditingChar({ ...editingChar, role: e.target.value })}
                  />
                </div>
                <input
                  className="ws-input"
                  placeholder="性格与说话风格简介（例如：好奇、温柔、擅长把复杂概念讲成轻松故事）"
                  value={editingChar.personality || ''}
                  onChange={(e) => setEditingChar({ ...editingChar, personality: e.target.value })}
                />
                <textarea
                  className="ws-textarea"
                  placeholder="固定外貌特征锚点（发色、瞳色、服装、标志配饰）"
                  value={editingChar.appearanceAnchor || ''}
                  onChange={(e) => setEditingChar({ ...editingChar, appearanceAnchor: e.target.value })}
                />
                {(editingChar.referenceImageDataUrl || editingChar.referencePreview) && (
                  <img
                    className="ws-char-preview-img"
                    style={{ width: 84, height: 84 }}
                    src={editingChar.referenceImageDataUrl || editingChar.referencePreview || ''}
                    alt="角色参考图预览"
                  />
                )}
                <div className="ws-between">
                  <label className="ws-btn ws-btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={12} /> 上传角色参考图
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setEditingChar((prev) =>
                              prev ? { ...prev, referenceImageDataUrl: reader.result as string } : prev,
                            );
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  <div className="ws-row">
                    <button
                      className="ws-btn ws-btn-primary ws-btn-sm"
                      onClick={async () => {
                        if (!editingChar.name?.trim()) return showToast('请填写角色名', true);
                        const res = await callTool<{ bootstrap: BootstrapPayload }>(
                          'app_save_character',
                          editingChar as Record<string, unknown>,
                        );
                        setBoot(res.bootstrap);
                        setEditingChar(null);
                        showToast('角色卡已保存');
                      }}
                    >
                      保存角色
                    </button>
                    <button className="ws-btn ws-btn-sm" onClick={() => setEditingChar(null)}>
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="ws-grid-2">
              {boot.characterCards.map((c) => (
                <div key={c.id} className="ws-card">
                  <div className="ws-row" style={{ alignItems: 'flex-start', gap: 10 }}>
                    {c.referencePreview && (
                      <img className="ws-char-preview-img" src={c.referencePreview} alt={c.name} />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="ws-between">
                        <strong>{c.name}</strong>
                        <span className="ws-pill">{c.role}</span>
                      </div>
                      {c.personality && (
                        <div style={{ fontSize: 11.5, marginTop: 4, color: 'var(--ws-text)' }}>
                          性格：{c.personality}
                        </div>
                      )}
                      <div className="ws-muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                        {c.appearanceAnchor}
                      </div>
                    </div>
                  </div>
                  <div className="ws-row">
                    <button
                      className="ws-btn ws-btn-ai ws-btn-sm"
                      style={{ padding: '4px 9px', fontSize: 11.5 }}
                      disabled={Boolean(busy)}
                      onClick={() => void handleGenerateCharacterPortrait(c)}
                    >
                      <Sparkles size={11} /> AI 生成立绘
                    </button>
                    <button className="ws-btn ws-btn-sm" onClick={() => setEditingChar(c)}>
                      编辑
                    </button>
                    <button
                      className="ws-btn ws-btn-danger ws-btn-sm"
                      onClick={async () => {
                        const next = await callTool<BootstrapPayload>('app_delete_character', {
                          characterId: c.id,
                        });
                        setBoot(next);
                        showToast('已删除角色卡');
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: MULTI-PLATFORM CHANNELS */}
        {tab === 'channels' && (
          <div className="ws-page">
            {/* One-Click WeChat Onboarding Banner */}
            <div className="ws-quick-banner">
              <div className="ws-between">
                <div>
                  <div className="ws-row">
                    <strong style={{ fontSize: 14 }}>微信公众号快速接入中心</strong>
                    <HelpTip text="支持三种接入方式：1) 一键微信扫码配置（自动读取公众号名称与 AppID）；2) API 直连（已认证号与已实名个人号均支持自动写草稿箱，支持自建固定 IP 中转防 40164）；3) 浏览器桥接或一键复制（免密钥与白名单）。" />
                  </div>
                  <div className="ws-muted" style={{ marginTop: 2 }}>
                    不知道自己账号有没有 API 权限？直接点「一键微信扫码配置」，由内置浏览器自动识别并配好。
                  </div>
                </div>
                <div className="ws-row">
                  <button
                    className="ws-btn ws-btn-ai"
                    style={{ padding: '7px 12px', fontSize: 12 }}
                    onClick={() => setShowWeChatWizard(true)}
                  >
                    <Sparkles size={13} /> 极简接入向导（推荐）
                  </button>
                  <button
                    className="ws-btn ws-btn-primary"
                    disabled={Boolean(busy)}
                    onClick={handleWeChatQrScanSetup}
                  >
                    <QrCode size={14} /> 一键微信扫码配置
                  </button>
                  <button
                    className="ws-btn"
                    onClick={() =>
                      setEditingAccount({
                        name: '',
                        platform: 'wechat',
                        mode: 'direct_api',
                        appId: '',
                        appSecret: '',
                        apiProxyUrl: '',
                        apiProxyToken: '',
                        authorDefault: '',
                        notes: '',
                      })
                    }
                  >
                    手动填 API 直连
                  </button>
                </div>
              </div>

              <div className="ws-steps-inline">
                <div className="ws-step-mini">
                  <strong>① 获取 AppID / AppSecret</strong>
                  在公众平台「账号设置」看 AppID；在微信开发者平台「基础信息 → 开发密钥」启用 AppSecret。
                  <div style={{ marginTop: 4 }}>
                    <button
                      className="ws-link-btn"
                      onClick={() => void openExternalUrl(WECHAT_LINKS.devPlatform, '微信开发者平台')}
                    >
                      去微信开发者平台 <ExternalLink size={11} />
                    </button>
                  </div>
                </div>
                <div className="ws-step-mini">
                  <strong>② 配置 IP 白名单（或固定 IP 中转）</strong>
                  保存后点「测试连通」会自动提取出口 IP，填进开发者平台白名单；家庭动态 IP 可填自建中转代理。
                  <div style={{ marginTop: 4 }}>
                    <button
                      className="ws-link-btn"
                      onClick={() => void openExternalUrl(WECHAT_LINKS.tokenDoc, 'Access Token 与白名单文档')}
                    >
                      查看官方白名单文档 <ExternalLink size={11} />
                    </button>
                  </div>
                </div>
                <div className="ws-step-mini">
                  <strong>③ 个人未认证号能用 API 吗？</strong>
                  已实名个人号也拥有草稿箱与素材 API 权限（仅发布需手动点）；若不想配白名单可选浏览器桥接。
                  <div style={{ marginTop: 4 }}>
                    <button
                      className="ws-link-btn"
                      onClick={() => void openExternalUrl(WECHAT_LINKS.privilegesDoc, '微信接口权限说明')}
                    >
                      查看接口权限对照表 <ExternalLink size={11} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="ws-between">
              <div>
                <h3 style={{ margin: 0 }}>
                  已接入渠道账号（公众号 {boot.accounts.filter((a) => a.platform === 'wechat').length} 个 · 小红书{' '}
                  {boot.accounts.filter((a) => a.platform === 'xiaohongshu').length} 个）
                </h3>
                <div className="ws-muted">
                  支持多账号配置：单账号发布时直接执行，多账号发布时自动弹出账号选择框。凭证仅保存在本机 {boot.dataDir}。
                </div>
              </div>
              <div className="ws-row">
                <button
                  className="ws-btn ws-btn-xhs ws-btn-sm"
                  onClick={() =>
                    setEditingAccount({
                      name: '',
                      platform: 'xiaohongshu',
                      mode: 'browser_bridge',
                      appId: '',
                      appSecret: '',
                      apiProxyUrl: '',
                      apiProxyToken: '',
                      authorDefault: '',
                      notes: '',
                    })
                  }
                >
                  + 添加小红书号
                </button>
                <button
                  className="ws-btn ws-btn-primary ws-btn-sm"
                  onClick={() =>
                    setEditingAccount({
                      name: '',
                      platform: 'wechat',
                      mode: 'direct_api',
                      appId: '',
                      appSecret: '',
                      apiProxyUrl: '',
                      apiProxyToken: '',
                      authorDefault: '',
                      notes: '',
                    })
                  }
                >
                  + 添加公众号
                </button>
              </div>
            </div>

            {editingAccount && (
              <div className="ws-card">
                <div className="ws-card-title">
                  <span>{editingAccount.id ? '编辑渠道账号' : '配置新渠道账号'}</span>
                  {editingAccount.platform === 'wechat' && (
                    <button
                      className="ws-link-btn"
                      onClick={() => void openExternalUrl(WECHAT_LINKS.mpPortal, '微信公众平台')}
                    >
                      打开微信公众平台后台 <ExternalLink size={11} />
                    </button>
                  )}
                </div>
                <div className="ws-row">
                  <div className="ws-field" style={{ width: 150 }}>
                    <label>平台类型</label>
                    <select
                      className="ws-select"
                      value={editingAccount.platform}
                      onChange={(e) => {
                        const p = e.target.value as PlatformType;
                        setEditingAccount({
                          ...editingAccount,
                          platform: p,
                          mode: p === 'wechat' ? 'direct_api' : 'browser_bridge',
                        });
                      }}
                    >
                      {Object.entries(PLATFORM_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="ws-field" style={{ flex: 1 }}>
                    <label>账号名称</label>
                    <input
                      className="ws-input"
                      placeholder="例如：柚子的小红书 / 科技漫记公众号"
                      value={editingAccount.name}
                      onChange={(e) => setEditingAccount({ ...editingAccount, name: e.target.value })}
                    />
                  </div>
                  <div className="ws-field" style={{ width: 195 }}>
                    <div className="ws-field-head">
                      <label>接入方式</label>
                      <HelpTip text="API 直连：已认证号与已实名个人号均可全自动传图写草稿箱；浏览器桥接：免配密钥和白名单（亦支持小红书）；免配置：一键复制富文本粘贴。" />
                    </div>
                    <select
                      className="ws-select"
                      value={editingAccount.mode}
                      onChange={(e) =>
                        setEditingAccount({ ...editingAccount, mode: e.target.value as AccountMode })
                      }
                    >
                      {editingAccount.platform === 'wechat' && (
                        <option value="direct_api">API 直连（全自动写草稿箱）</option>
                      )}
                      <option value="browser_bridge">浏览器桥接（免配置扫码）</option>
                      <option value="manual">免配置（一键复制）</option>
                    </select>
                  </div>
                </div>

                {editingAccount.platform === 'wechat' && editingAccount.mode === 'direct_api' && (
                  <>
                    <div className="ws-row">
                      <div className="ws-field" style={{ flex: 1 }}>
                        <div className="ws-field-head">
                          <div className="ws-row" style={{ gap: 5 }}>
                            <label>开发者 ID (AppID)</label>
                            <HelpTip text="打开 mp.weixin.qq.com「账号设置」或微信开发者平台（developers.weixin.qq.com/platform/）「基础信息」顶部即可复制以 wx 开头的 AppID。" />
                          </div>
                          <button
                            className="ws-link-btn"
                            onClick={() => void openExternalUrl(WECHAT_LINKS.devPlatform, '微信开发者平台')}
                          >
                            去获取 <ExternalLink size={11} />
                          </button>
                        </div>
                        <input
                          className="ws-input"
                          placeholder="例如：wx1234567890abcdef"
                          value={editingAccount.appId}
                          onChange={(e) => setEditingAccount({ ...editingAccount, appId: e.target.value })}
                        />
                      </div>
                      <div className="ws-field" style={{ flex: 1 }}>
                        <div className="ws-field-head">
                          <div className="ws-row" style={{ gap: 5 }}>
                            <label>开发者密码 (AppSecret)</label>
                            <HelpTip text="前往微信开发者平台「基础信息 → 开发密钥」点击启用/重置，管理员微信扫码后即可复制（只展示一次，编辑留空则保持原密钥不变）。" />
                          </div>
                          <button
                            className="ws-link-btn"
                            onClick={() => void openExternalUrl(WECHAT_LINKS.devPlatform, '微信开发者平台')}
                          >
                            去启用 <ExternalLink size={11} />
                          </button>
                        </div>
                        <input
                          className="ws-input"
                          type="password"
                          placeholder="32 位开发者密码（编辑留空不变）"
                          value={editingAccount.appSecret}
                          onChange={(e) =>
                            setEditingAccount({ ...editingAccount, appSecret: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="ws-row">
                      <div className="ws-field" style={{ flex: 1 }}>
                        <div className="ws-field-head">
                          <div className="ws-row" style={{ gap: 5 }}>
                            <label>固定 IP 中转代理地址（选填）</label>
                            <HelpTip text="家庭宽带 IP 经常变动导致 40164 时，可填个人自建的 HTTPS 反代地址（如 https://wxapi.example.com），将服务器固定 IP 加入微信白名单即可永久免改；留空则按 proxy.json 或直连官方。" />
                          </div>
                        </div>
                        <input
                          className="ws-input"
                          placeholder="选填，如 https://wxapi.example.com（留空默认直连）"
                          value={editingAccount.apiProxyUrl}
                          onChange={(e) =>
                            setEditingAccount({ ...editingAccount, apiProxyUrl: e.target.value })
                          }
                        />
                      </div>
                      <div className="ws-field" style={{ flex: 1 }}>
                        <div className="ws-field-head">
                          <div className="ws-row" style={{ gap: 5 }}>
                            <label>中转鉴权密钥 X-Proxy-Token（选填）</label>
                            <HelpTip text="配合自建 Nginx/Node 中转服务的 X-Proxy-Token 请求头校验，防止中转接口被公开滥用（编辑留空保持原密钥不变）。" />
                          </div>
                        </div>
                        <input
                          className="ws-input"
                          type="password"
                          placeholder="选填，填写中转地址时配套校验（编辑留空不变）"
                          value={editingAccount.apiProxyToken}
                          onChange={(e) =>
                            setEditingAccount({ ...editingAccount, apiProxyToken: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="ws-callout">
                      <div style={{ flex: 1 }}>
                        <strong>IP 白名单小贴士：</strong>保存账号后点下方「测试连通 / 查白名单 IP」。若返回 <code>40164</code>，复制提示里的 IP 填进 <strong>微信开发者平台 → 基础信息 → 开发密钥 → API IP 白名单</strong>（或配置上方自建固定 IP 中转）。
                      </div>
                      <button
                        className="ws-link-btn"
                        style={{ flexShrink: 0 }}
                        onClick={() => void openExternalUrl(WECHAT_LINKS.devPlatform, '微信开发者平台')}
                      >
                        去配白名单 <ExternalLink size={11} />
                      </button>
                    </div>
                  </>
                )}

                <div className="ws-row">
                  <button
                    className="ws-btn ws-btn-primary ws-btn-sm"
                    onClick={async () => {
                      if (!editingAccount.name.trim()) return showToast('请填写账号名称', true);
                      const res = await callTool<{ bootstrap: BootstrapPayload }>(
                        'app_save_account',
                        editingAccount,
                      );
                      setBoot(res.bootstrap);
                      setEditingAccount(null);
                      showToast('渠道账号已保存');
                    }}
                  >
                    保存账号
                  </button>
                  <button className="ws-btn ws-btn-sm" onClick={() => setEditingAccount(null)}>
                    取消
                  </button>
                </div>
              </div>
            )}

            <div className="ws-grid-2">
              {boot.accounts.map((acc) => (
                <div key={acc.id} className="ws-card">
                  <div className="ws-between">
                    <strong>{acc.name}</strong>
                    <span className={`ws-pill ${acc.platform === 'xiaohongshu' ? 'xhs' : 'ok'}`}>
                      {PLATFORM_LABELS[acc.platform]}
                    </span>
                  </div>
                  <div className="ws-muted">模式：{MODE_LABELS[acc.mode]}</div>
                  {acc.appId && <div className="ws-muted">AppID: {acc.appId}</div>}
                  {acc.lastTestMessage && (
                    <div
                      className="ws-muted"
                      style={{ color: acc.lastTestOk ? 'var(--ws-brand)' : 'var(--ws-danger)' }}
                    >
                      {acc.lastTestMessage}
                    </div>
                  )}
                  <div className="ws-row">
                    {acc.platform === 'wechat' && acc.mode === 'direct_api' && (
                      <button
                        className="ws-btn ws-btn-primary ws-btn-sm"
                        disabled={Boolean(busy)}
                        onClick={async () => {
                          try {
                            setBusy('正在测试微信连通性...');
                            const res = await callTool<{
                              ok: boolean;
                              message: string;
                              bootstrap: BootstrapPayload;
                            }>('app_test_account', { accountId: acc.id });
                            setBoot(res.bootstrap);
                            showToast(res.message, !res.ok);
                          } finally {
                            setBusy(null);
                          }
                        }}
                      >
                        测试连通 / 查白名单 IP
                      </button>
                    )}
                    <button
                      className="ws-btn ws-btn-sm"
                      onClick={() =>
                        setEditingAccount({
                          id: acc.id,
                          name: acc.name,
                          platform: acc.platform,
                          mode: acc.mode,
                          appId: acc.appId || '',
                          appSecret: '',
                          apiProxyUrl: acc.apiProxyUrl || '',
                          apiProxyToken: '',
                          authorDefault: acc.authorDefault || '',
                          notes: acc.notes || '',
                        })
                      }
                    >
                      编辑
                    </button>
                    {boot.accounts.length > 1 && (
                      <button
                        className="ws-btn ws-btn-danger ws-btn-sm"
                        onClick={async () => {
                          const next = await callTool<BootstrapPayload>('app_delete_account', {
                            accountId: acc.id,
                          });
                          setBoot(next);
                          showToast('已删除渠道账号');
                        }}
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {accountPicker && (
        <div className="ws-modal-backdrop" role="dialog" aria-modal="true">
          <div className="ws-modal" style={{ maxWidth: 480 }}>
            <div className="ws-modal-header">
              <div>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>{accountPicker.title}</div>
                <div className="ws-muted" style={{ fontSize: 11.5 }}>
                  {accountPicker.subtitle}
                </div>
              </div>
              <button className="ws-icon-btn" onClick={() => setAccountPicker(null)}>
                ✕
              </button>
            </div>
            <div className="ws-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {accountPicker.accounts.map((acc) => (
                <button
                  key={acc.id}
                  className={`ws-topic-option ${accountPicker.selectedId === acc.id ? 'active' : ''}`}
                  style={{ width: '100%' }}
                  onClick={() => setAccountPicker({ ...accountPicker, selectedId: acc.id })}
                >
                  <div className="ws-between" style={{ width: '100%' }}>
                    <strong>{acc.name}</strong>
                    <span className={`ws-pill ${acc.platform === 'xiaohongshu' ? 'xhs' : 'ok'}`}>
                      {MODE_LABELS[acc.mode]}
                    </span>
                  </div>
                  <div className="ws-muted" style={{ fontSize: 11.5 }}>
                    {acc.appId ? `AppID: ${acc.appId}` : acc.notes || PLATFORM_LABELS[acc.platform]}
                  </div>
                </button>
              ))}
            </div>
            <div className="ws-modal-footer">
              <button className="ws-btn" onClick={() => setAccountPicker(null)}>
                取消
              </button>
              <button
                className={`ws-btn ${accountPicker.platform === 'xiaohongshu' ? 'ws-btn-xhs' : 'ws-btn-primary'}`}
                onClick={async () => {
                  const chosen = accountPicker.accounts.find((a) => a.id === accountPicker.selectedId);
                  const fn = accountPicker.onConfirm;
                  setAccountPicker(null);
                  if (chosen) await fn(chosen);
                }}
              >
                确认使用该账号发布
              </button>
            </div>
          </div>
        </div>
      )}

      {showWeChatWizard && (
        <WeChatConnectWizard
          callTool={callTool}
          openExternalUrl={openExternalUrl}
          onCopyText={async (text, notice) => {
            const ok = await copyPlainText(text);
            showToast(ok ? notice : text);
          }}
          onDispatchAi={dispatchToAntigravity}
          onBootstrapUpdate={(nextBoot) => {
            setBoot(nextBoot);
            if (nextBoot.active) setActive(nextBoot.active);
          }}
          onToast={showToast}
          onClose={() => setShowWeChatWizard(false)}
        />
      )}

      {showOnboarding && (
        <OnboardingModal
          canMessage={canMessage}
          onClose={() => {
            setShowOnboarding(false);
            void callTool('app_complete_onboarding', { completed: true }).catch(() => {});
          }}
          onComplete={handleCompleteOnboarding}
        />
      )}

      {showGuide && (
        <GuideModal
          version={boot.version || '0.3.0'}
          dataDir={boot.dataDir}
          onClose={() => setShowGuide(false)}
          onRestartOnboarding={() => setShowOnboarding(true)}
          onCheckUpdate={() => callTool<UpdateCheckResult>('app_check_update')}
          onCopyText={async (text, notice) => {
            const ok = await copyPlainText(text);
            showToast(ok ? notice : text);
          }}
        />
      )}

      {(busy || toast) && (
        <div className={`ws-toast ${toast?.isError ? 'error' : ''}`}>{busy || toast?.text}</div>
      )}
    </div>
  );
}
