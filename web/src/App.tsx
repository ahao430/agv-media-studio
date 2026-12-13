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
  FilePlus2,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Palette,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { OnboardingModal } from './components/OnboardingModal';
import { GuideModal } from './components/GuideModal';
import type {
  AccountMode,
  ActiveArticlePayload,
  Article,
  BootstrapPayload,
  CharacterCard,
  ClientAccount,
  StylePreset,
} from './types';

type TabKey = 'studio' | 'articles' | 'assets' | 'accounts';

const STATUS_LABELS: Record<Article['status'], string> = {
  draft: '草稿',
  generating: 'AI 生成中',
  ready: '待发布',
  synced: '已同步草稿箱',
  published: '已发布',
  failed: '失败',
};

const MODE_LABELS: Record<AccountMode, string> = {
  manual: '免配置（一键复制）',
  direct_api: 'API 直连（全自动）',
  browser_bridge: '浏览器桥接（免认证）',
  third_party: '开放平台扫码（预留）',
};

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
    holder.style.top = '0';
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

export function AppWorkbench() {
  const appRef = useRef<App | null>(null);
  const [connected, setConnected] = useState(false);
  const [canMessage, setCanMessage] = useState(false);
  const [tab, setTab] = useState<TabKey>('studio');
  const [studioPane, setStudioPane] = useState<'left' | 'center' | 'right'>('center');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [boot, setBoot] = useState<BootstrapPayload | null>(null);
  const [active, setActive] = useState<ActiveArticlePayload | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // AI generation form state
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('年轻科技与效率爱好者，轻松易读、有干货');
  const [imageCount, setImageCount] = useState(3);
  const [useBgSession, setUseBgSession] = useState(true);

  // Article list filter
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Account editor form
  const [editingAccount, setEditingAccount] = useState<{
    id?: string;
    name: string;
    mode: AccountMode;
    appId: string;
    appSecret: string;
    authorDefault: string;
    notes: string;
  } | null>(null);

  // Asset editor forms
  const [editingStyle, setEditingStyle] = useState<Partial<StylePreset> | null>(null);
  const [editingChar, setEditingChar] = useState<Partial<CharacterCard> | null>(null);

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
      if (data.onboarding && !data.onboarding.completed) {
        setShowOnboarding(true);
      }
    },
    [callTool],
  );

  useEffect(() => {
    const app = new App({ name: 'WeChat Studio', version: '0.1.0' }, {});
    appRef.current = app;

    app.onhostcontextchanged = (ctx) => {
      if (ctx.theme) applyDocumentTheme(ctx.theme);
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
        if (ctx?.theme) applyDocumentTheme(ctx.theme);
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

  const currentArticle = active?.article ?? null;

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

  const activeAccount = useMemo(() => {
    if (!boot) return null;
    return boot.accounts.find((a) => a.id === currentArticle?.accountId) ?? boot.accounts[0] ?? null;
  }, [boot, currentArticle]);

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
        if (!silent) showToast('已保存并刷新预览');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存失败', true);
      }
    },
    [callTool, currentArticle, showToast],
  );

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
            {
              ...options.quickAccount,
              authorDefault: options.quickAccount.name,
            },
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
          setStudioPane('left');
          showToast('已填入示例选题！点击左侧「一键 AI 生成文章 + 动漫插画」即可体验。');
        } else {
          showToast('已完成新手引导，随时可点击右上角「使用教程」查看手册。');
        }
        setShowOnboarding(false);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '保存引导状态失败', true);
      }
    },
    [callTool, currentArticle, saveArticlePatch, showToast],
  );

  const handleAddImageSlot = useCallback(async () => {
    if (!currentArticle) return;
    const maxIndex = currentArticle.images.reduce((m, s) => Math.max(m, s.slotIndex), 0);
    const nextIdx = maxIndex + 1;
    const nextImages = [
      ...currentArticle.images,
      {
        slotIndex: nextIdx,
        label: `插图 ${nextIdx}`,
        caption: `第 ${nextIdx} 张动漫配图`,
        prompt: '',
      },
    ];
    const nextMarkdown = `${currentArticle.markdown.trimEnd()}\n\n[[IMAGE_${nextIdx}: 第 ${nextIdx} 张动漫配图]]\n`;
    await saveArticlePatch({ images: nextImages, markdown: nextMarkdown }, false);
  }, [currentArticle, saveArticlePatch]);

  // Debounced auto-save for markdown & metadata edits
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

  const dispatchToAntigravity = useCallback(
    async (promptText: string, successNotice: string) => {
      const app = appRef.current;
      if (!app || !canMessage) {
        showToast('当前为全局视图，不支持直接唤起模型。请从右侧面板「+ → WeChat Studio」打开以使用 AI 生成。', true);
        return;
      }
      try {
        setBusy('正在派发给 Antigravity...');
        const payload: Record<string, unknown> = {
          role: 'user',
          content: [{ type: 'text', text: promptText }],
        };
        if (useBgSession) {
          payload._meta = { 'com.google.antigravity/message': { target: 'new' } };
        }
        await app.sendMessage(payload as Parameters<App['sendMessage']>[0]);
        showToast(successNotice);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '派发任务失败', true);
      } finally {
        setBusy(null);
      }
    },
    [canMessage, showToast, useBgSession],
  );

  const handleAiGenerateFull = async () => {
    const finalTopic = topic.trim() || currentArticle?.topic || currentArticle?.title;
    if (!finalTopic) {
      showToast('请先输入选题或主题', true);
      return;
    }
    const style = boot?.stylePresets.find((s) => s.id === currentArticle?.styleId) ?? boot?.stylePresets[0];
    const character =
      boot?.characterCards.find((c) => c.id === currentArticle?.characterId) ?? boot?.characterCards[0];

    const prompt = [
      `请使用 wechat-studio 技能为我创作一篇微信公众号图文并生成配套动漫插画：`,
      `- 选题：${finalTopic}`,
      `- 目标读者与调性：${audience}`,
      `- 动漫风格模板：${style?.name || '日系治愈动漫'} (styleId=${style?.id || ''})`,
      `- 主角设定卡：${character?.name || '无固定角色'} (characterId=${character?.id || ''})`,
      `- 配图数量：1 张 2.35:1 封面图（slotIndex=0）+ ${imageCount} 张正文插图（slotIndex=1..${imageCount}）`,
      `- 归属账号：${activeAccount?.id || ''}，主题皮肤：${currentArticle?.themeId || 'anime-coral'}`,
      `请先调用 get_studio_context 获取完整风格与角色锚点，写出带 [[IMAGE_1: 图注]] 槽位的 Markdown 正文后调用 save_generated_article，再用 image-generator 并行生成全部插图并通过 attach_article_image 回填，最后调用 open_wechat_studio 刷新预览。`,
    ].join('\n');

    await dispatchToAntigravity(
      prompt,
      useBgSession
        ? '已启动独立后台会话生成文章与动漫插画，完成后可点右上角刷新或自动回填！'
        : '已发送到当前对话，Antigravity 正在创作文章与动漫插画！',
    );
  };

  const handleRegenerateSlot = async (slotIndex: number) => {
    if (!currentArticle) return;
    const slot = currentArticle.images.find((i) => i.slotIndex === slotIndex);
    const prompt = [
      `请为 WeChat Studio 文章 articleId="${currentArticle.id}" 单独重绘第 ${slotIndex} 号图片（${slot?.label || (slotIndex === 0 ? '封面图' : `插图 ${slotIndex}`)}）：`,
      `1. 先调用 get_studio_context(articleId="${currentArticle.id}") 获取画风模板与角色设定锚点；`,
      `2. 结合原画面描述「${slot?.caption || slot?.prompt || currentArticle.title}」用 image-generator 重新生成一张更精致的动漫图（${slotIndex === 0 ? '宽幅 21:9 封面构图' : '16:9 正文插图'}）；`,
      `3. 调用 attach_article_image(articleId="${currentArticle.id}", slotIndex=${slotIndex}, sourcePath=...) 替换该槽位，并调用 open_wechat_studio(articleId="${currentArticle.id}") 刷新。`,
    ].join('\n');

    await dispatchToAntigravity(prompt, `已派发重绘「${slot?.label || `插图 ${slotIndex}`}」`);
  };

  const handleBrowserBridgePublish = async () => {
    if (!currentArticle) return;
    const prompt = [
      `请使用浏览器桥接模式将 WeChat Studio 文章 articleId="${currentArticle.id}"（标题：「${currentArticle.title}」）自动填入微信公众号后台草稿箱：`,
      `1. 先调用 get_studio_context(articleId="${currentArticle.id}", includeExportHtml=true) 获取标题、作者、摘要、微信内联 HTML 和本地封面/插图路径；`,
      `2. 调用 browser 子智能体打开 https://mp.weixin.qq.com/（如未登录请暂停等我扫码），新建图文消息并填入标题、作者、摘要、正文与封面，最后「保存为草稿」（不要直接群发）。`,
    ].join('\n');

    await dispatchToAntigravity(prompt, '已派发浏览器桥接任务，请在浏览器窗格中配合扫码登录公众号后台。');
  };

  const handleCopyWeChatHtml = async () => {
    if (!currentArticle) return;
    try {
      setBusy('正在编译微信内联 HTML...');
      const res = await callTool<{ copyHtml: string; exportFolder: string }>('app_export_article', {
        articleId: currentArticle.id,
      });
      const ok = await copyRichHtml(res.copyHtml, currentArticle.markdown);
      if (ok) {
        showToast('已复制微信合规富文本！去公众号后台直接 Cmd+V / Ctrl+V 粘贴即可保留样式。');
      } else {
        showToast(`已导出到本地目录：${res.exportFolder}（可打开 article.html 复制）`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '复制失败', true);
    } finally {
      setBusy(null);
    }
  };

  const handlePushWeChatDraft = async () => {
    if (!currentArticle) return;
    try {
      setBusy('正在上传素材并推送微信草稿箱...');
      const res = await callTool<
        ActiveArticlePayload & { mediaId: string; uploadedCount: number; bootstrap: BootstrapPayload }
      >('app_push_wechat_draft', {
        articleId: currentArticle.id,
        accountId: activeAccount?.id,
      });
      setActive({
        article: res.article,
        previewHtml: res.previewHtml,
        imagePreviews: res.imagePreviews,
        coverPreview: res.coverPreview,
      });
      if (res.bootstrap) setBoot(res.bootstrap);
      showToast(`已同步至微信草稿箱（上传素材 ${res.uploadedCount} 个）！`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '推送失败', true);
    } finally {
      setBusy(null);
    }
  };

  const handlePublishWeChat = async () => {
    if (!currentArticle) return;
    try {
      setBusy('正在提交微信发布...');
      const res = await callTool<ActiveArticlePayload & { bootstrap: BootstrapPayload }>(
        'app_publish_wechat_draft',
        {
          articleId: currentArticle.id,
          accountId: activeAccount?.id,
        },
      );
      setActive({
        article: res.article,
        previewHtml: res.previewHtml,
        imagePreviews: res.imagePreviews,
        coverPreview: res.coverPreview,
      });
      if (res.bootstrap) setBoot(res.bootstrap);
      showToast('已提交微信发布任务！');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '发布失败', true);
    } finally {
      setBusy(null);
    }
  };

  const handleCreateBlankArticle = async () => {
    try {
      const res = await callTool<ActiveArticlePayload & { bootstrap: BootstrapPayload }>(
        'app_save_article',
        {
          title: '新公众号图文草稿',
          author: activeAccount?.authorDefault || 'WeChat Studio',
          digest: '',
          markdown: '在这里输入你的 Markdown 正文，或使用左侧「一键 AI 生成」。\n\n[[IMAGE_1: 第一张动漫插图说明]]\n',
          accountId: activeAccount?.id,
          themeId: activeAccount?.defaultThemeId || 'anime-coral',
          styleId: activeAccount?.defaultStyleId || boot?.stylePresets[0]?.id,
          characterId: activeAccount?.defaultCharacterId || boot?.characterCards[0]?.id,
          includeAiBadge: true,
          images: [
            { slotIndex: 0, label: '封面图 (2.35:1)', caption: '封面插画', prompt: '' },
            { slotIndex: 1, label: '插图 1', caption: '第一张动漫插图说明', prompt: '' },
          ],
        },
      );
      setActive({
        article: res.article,
        previewHtml: res.previewHtml,
        imagePreviews: res.imagePreviews,
        coverPreview: res.coverPreview,
      });
      if (res.bootstrap) setBoot(res.bootstrap);
      setTab('studio');
      showToast('已新建文章草稿');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '新建失败', true);
    }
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
          {
            articleId: currentArticle.id,
            slotIndex,
            dataUrl: reader.result,
          },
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

  const handleSelectArticle = async (articleId: string) => {
    try {
      const res = await callTool<ActiveArticlePayload>('app_get_article', { articleId });
      setActive(res);
      setTab('studio');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载文章失败', true);
    }
  };

  const filteredArticles = useMemo(() => {
    if (!boot) return [];
    return boot.articles.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          (a.digest || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [boot, searchText, statusFilter]);

  if (!connected || !boot) {
    return (
      <div className="ws-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="ws-muted">正在连接 WeChat Studio 本地 MCP 服务...</div>
      </div>
    );
  }

  return (
    <div className="ws-shell">
      {/* Top Bar */}
      <header className="ws-header">
        <div className="ws-brand">
          <span className="ws-brand-dot">W</span>
          <span>WeChat Studio</span>
          <span className={`ws-pill ${canMessage ? 'ok' : 'warn'}`}>
            {canMessage ? 'AI 直连就绪' : '管理视图（侧边面板可唤起 AI）'}
          </span>
        </div>

        <nav className="ws-tabs">
          <button className={`ws-tab ${tab === 'studio' ? 'active' : ''}`} onClick={() => setTab('studio')}>
            <Sparkles size={13} /> 创作台
          </button>
          <button className={`ws-tab ${tab === 'articles' ? 'active' : ''}`} onClick={() => setTab('articles')}>
            <BookOpen size={13} /> 文章 ({boot.articles.length})
          </button>
          <button className={`ws-tab ${tab === 'assets' ? 'active' : ''}`} onClick={() => setTab('assets')}>
            <Palette size={13} /> 动漫资产
          </button>
          <button className={`ws-tab ${tab === 'accounts' ? 'active' : ''}`} onClick={() => setTab('accounts')}>
            <Settings size={13} /> 账号与发布
          </button>
        </nav>

        <div className="ws-header-right">
          <button
            className="ws-btn ws-btn-sm"
            onClick={() => setShowGuide(true)}
            title="打开使用教程、公众号配置与避坑指南"
          >
            <HelpCircle size={12} /> 使用教程
          </button>
          <button
            className="ws-btn ws-btn-sm"
            onClick={() => void refreshBootstrap(currentArticle?.id)}
            title="从本地存储刷新最新生成结果"
          >
            <RefreshCw size={12} /> 刷新
          </button>
          <button className="ws-btn ws-btn-primary ws-btn-sm" onClick={handleCreateBlankArticle}>
            <FilePlus2 size={12} /> 新建
          </button>
        </div>
      </header>

      {currentArticle?.status === 'generating' && tab === 'studio' && (
        <div className="ws-gen-banner">
          <div className="ws-row">
            <span className="ws-pulse-dot" />
            <span>
              <strong>AI 正在后台创作与绘制动漫插画</strong>（已完成插图 {articleStats.readyImgs}/
              {articleStats.totalImgs} 张）
            </span>
          </div>
          <button
            className="ws-btn ws-btn-sm"
            onClick={() => void refreshBootstrap(currentArticle.id)}
          >
            <RefreshCw size={11} /> 刷新进度
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="ws-main">
        {tab === 'studio' && currentArticle && (
          <>
            <div className="ws-pane-switcher">
              <button
                className={`ws-tab ${studioPane === 'left' ? 'active' : ''}`}
                onClick={() => setStudioPane('left')}
              >
                <Wand2 size={12} /> AI 创作与配置
              </button>
              <button
                className={`ws-tab ${studioPane === 'center' ? 'active' : ''}`}
                onClick={() => setStudioPane('center')}
              >
                <Smartphone size={12} /> 手机预览 ({articleStats.chars}字)
              </button>
              <button
                className={`ws-tab ${studioPane === 'right' ? 'active' : ''}`}
                onClick={() => setStudioPane('right')}
              >
                <ImageIcon size={12} /> 正文与插图 ({articleStats.readyImgs}/{articleStats.totalImgs})
              </button>
            </div>
            <div className="ws-studio-grid" data-pane={studioPane}>
              {/* Left Column: AI Generation Controls */}
              <aside className="ws-col ws-col-left">
              <div className="ws-card">
                <div className="ws-card-title">
                  <span>✨ AI 一键创作（直调 Antigravity）</span>
                </div>

                <div className="ws-field">
                  <label>选题 / 主题描述</label>
                  <textarea
                    className="ws-textarea"
                    placeholder="例如：用轻松动漫故事讲清楚 MCP Apps 为什么能让 AI 工作台零 Token 浪费"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  />
                </div>

                <div className="ws-field">
                  <label>读者画像与文风</label>
                  <input
                    className="ws-input"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                  />
                </div>

                <div className="ws-field">
                  <label>动漫 / 插画风格模板</label>
                  <select
                    className="ws-select"
                    value={currentArticle.styleId || ''}
                    onChange={(e) => void saveArticlePatch({ styleId: e.target.value }, true)}
                  >
                    {boot.stylePresets.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ws-field">
                  <label>主角设定卡（保持画风一致）</label>
                  <select
                    className="ws-select"
                    value={currentArticle.characterId || ''}
                    onChange={(e) => void saveArticlePatch({ characterId: e.target.value }, true)}
                  >
                    <option value="">不限定固定角色</option>
                    {boot.characterCards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.role}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ws-between">
                  <label className="ws-muted">正文动漫配图数</label>
                  <select
                    className="ws-select"
                    style={{ width: 96 }}
                    value={imageCount}
                    onChange={(e) => setImageCount(Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} 张 + 封面
                      </option>
                    ))}
                  </select>
                </div>

                <label className="ws-checkbox">
                  <input
                    type="checkbox"
                    checked={useBgSession}
                    onChange={(e) => setUseBgSession(e.target.checked)}
                  />
                  <span>使用独立后台会话生成（不污染主对话）</span>
                </label>

                <button
                  className="ws-btn ws-btn-ai"
                  disabled={Boolean(busy)}
                  onClick={handleAiGenerateFull}
                >
                  <Wand2 size={14} /> 一键 AI 生成文章 + 动漫插画
                </button>
              </div>

              {/* Article Metadata Card */}
              <div className="ws-card">
                <div className="ws-card-title">
                  <span>发布信息与归属账号</span>
                  <span className="ws-pill">{STATUS_LABELS[currentArticle.status]}</span>
                </div>

                <div className="ws-field">
                  <label>归属公众号</label>
                  <select
                    className="ws-select"
                    value={currentArticle.accountId || ''}
                    onChange={(e) => void saveArticlePatch({ accountId: e.target.value }, true)}
                  >
                    {boot.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} · {MODE_LABELS[a.mode]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ws-field">
                  <label>文章标题</label>
                  <input
                    className="ws-input"
                    value={currentArticle.title}
                    onChange={(e) => updateArticleLocalAndSave({ title: e.target.value })}
                  />
                </div>

                <div className="ws-field">
                  <label>作者</label>
                  <input
                    className="ws-input"
                    value={currentArticle.author}
                    onChange={(e) => updateArticleLocalAndSave({ author: e.target.value })}
                  />
                </div>

                <div className="ws-field">
                  <label>摘要</label>
                  <textarea
                    className="ws-textarea"
                    style={{ minHeight: 54 }}
                    value={currentArticle.digest}
                    onChange={(e) => updateArticleLocalAndSave({ digest: e.target.value })}
                  />
                </div>

                <label className="ws-checkbox">
                  <input
                    type="checkbox"
                    checked={currentArticle.includeAiBadge}
                    onChange={(e) => void saveArticlePatch({ includeAiBadge: e.target.checked }, true)}
                  />
                  <span>文末附加「AI 辅助创作」合规提示</span>
                </label>

                {currentArticle.lastSyncMessage && (
                  <div className="ws-muted" style={{ wordBreak: 'break-word' }}>
                    最近同步：{currentArticle.lastSyncMessage}
                  </div>
                )}
              </div>
            </aside>

            {/* Center Column: Mobile WeChat Previewer */}
            <section className="ws-col ws-col-center">
              <div className="ws-theme-bar">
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

              <div className="ws-phone">
                <div className="ws-phone-status">
                  <span>9:41</span>
                  <span>微信公众号预览</span>
                  <span>5G 100%</span>
                </div>
                <div className="ws-phone-body">
                  {active?.coverPreview && (
                    <img className="ws-phone-cover" src={active.coverPreview} alt="封面图" />
                  )}
                  <h1 className="ws-phone-title">{currentArticle.title || '未命名文章'}</h1>
                  <div className="ws-phone-meta">
                    <strong>{activeAccount?.name || 'WeChat Studio'}</strong>
                    <span>{currentArticle.author}</span>
                    <span>刚刚</span>
                  </div>
                  <div dangerouslySetInnerHTML={{ __html: active?.previewHtml || '' }} />
                </div>
              </div>

              <div className="ws-stats-bar">
                <span>约 {articleStats.chars} 字</span>
                <span>·</span>
                <span>预计阅读 {articleStats.readMinutes} 分钟</span>
                <span>·</span>
                <span>
                  动漫插图 {articleStats.readyImgs}/{articleStats.totalImgs} 就绪
                </span>
              </div>

              <div className="ws-action-dock">
                <button className="ws-btn" disabled={Boolean(busy)} onClick={handleCopyWeChatHtml}>
                  <Copy size={13} /> 复制微信富文本
                </button>
                <button
                  className="ws-btn ws-btn-primary"
                  disabled={Boolean(busy)}
                  onClick={handlePushWeChatDraft}
                  title="仅 API 直连模式可用"
                >
                  <Send size={13} /> 推送微信草稿箱
                </button>
                <button
                  className="ws-btn"
                  disabled={Boolean(busy)}
                  onClick={handleBrowserBridgePublish}
                  title="个人未认证号免配置，直接唤起浏览器填入公众号后台"
                >
                  <Globe size={13} /> 浏览器桥接填入
                </button>
                {currentArticle.wechatDraftMediaId && (
                  <button
                    className="ws-btn ws-btn-primary"
                    disabled={Boolean(busy)}
                    onClick={handlePublishWeChat}
                  >
                    <CheckCircle2 size={13} /> 提交发布
                  </button>
                )}
              </div>
            </section>

            {/* Right Column: Markdown Editor & Anime Image Slots */}
            <aside className="ws-col ws-col-right">
              <div className="ws-card">
                <div className="ws-card-title">
                  <span>Markdown 正文（实时内联编译）</span>
                </div>
                <textarea
                  className="ws-textarea mono"
                  value={currentArticle.markdown}
                  onChange={(e) => updateArticleLocalAndSave({ markdown: e.target.value })}
                  placeholder="使用 [[IMAGE_1: 图注]] 标记插图位置..."
                />
              </div>

              <div className="ws-card">
                <div className="ws-card-title">
                  <span>
                    <ImageIcon size={13} style={{ verticalAlign: -2, marginRight: 4 }} />
                    动漫封面与插图槽位 ({currentArticle.images.length})
                  </span>
                  <button className="ws-btn ws-btn-sm" onClick={handleAddImageSlot}>
                    <Plus size={11} /> 加插图位
                  </button>
                </div>

                {currentArticle.images.length === 0 && (
                  <div className="ws-muted">暂无插图槽位，点击左侧「一键 AI 生成」会自动创建。</div>
                )}

                {currentArticle.images.map((slot) => {
                  const preview = active?.imagePreviews[slot.slotIndex];
                  return (
                    <div key={slot.slotIndex} className="ws-slot-card">
                      <div className="ws-between">
                        <strong>{slot.label || (slot.slotIndex === 0 ? '封面图' : `插图 ${slot.slotIndex}`)}</strong>
                        {slot.wechatUrl && <span className="ws-pill ok">已上传微信</span>}
                      </div>

                      {preview ? (
                        <img className="ws-slot-thumb" src={preview} alt={slot.caption} />
                      ) : (
                        <div className="ws-muted" style={{ padding: '12px 6px', textAlign: 'center' }}>
                          尚未生成图片
                        </div>
                      )}

                      {slot.caption && <div className="ws-muted">图注：{slot.caption}</div>}

                      <div className="ws-row">
                        <button
                          className="ws-btn ws-btn-ai ws-btn-sm"
                          disabled={Boolean(busy)}
                          onClick={() => handleRegenerateSlot(slot.slotIndex)}
                        >
                          <Sparkles size={11} /> AI 重绘此图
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
              </div>
            </aside>
          </div>
          </>
        )}

        {/* Articles Management Tab */}
        {tab === 'articles' && (
          <div className="ws-page">
            <div className="ws-between">
              <div className="ws-row">
                <input
                  className="ws-input"
                  style={{ width: 260 }}
                  placeholder="搜索标题或摘要..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
                <select
                  className="ws-select"
                  style={{ width: 150 }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">全部状态</option>
                  <option value="draft">草稿</option>
                  <option value="generating">AI 生成中</option>
                  <option value="ready">待发布</option>
                  <option value="synced">已同步草稿箱</option>
                  <option value="published">已发布</option>
                </select>
              </div>
              <button className="ws-btn ws-btn-primary" onClick={handleCreateBlankArticle}>
                <FilePlus2 size={13} /> 新建文章
              </button>
            </div>

            <div className="ws-grid-2">
              {filteredArticles.map((art) => (
                <div key={art.id} className="ws-card">
                  <div className="ws-between">
                    <strong>{art.title}</strong>
                    <span className={`ws-pill ${art.status === 'synced' || art.status === 'published' ? 'ok' : ''}`}>
                      {STATUS_LABELS[art.status]}
                    </span>
                  </div>
                  <div className="ws-muted">{art.digest || '暂无摘要'}</div>
                  <div className="ws-between">
                    <span className="ws-muted">
                      配图 {art.readyImageCount}/{art.imageCount} · 更新于 {art.updatedAt.slice(0, 16).replace('T', ' ')}
                    </span>
                    <div className="ws-row">
                      <button className="ws-btn ws-btn-sm" onClick={() => void handleSelectArticle(art.id)}>
                        打开编辑
                      </button>
                      <button
                        className="ws-btn ws-btn-danger ws-btn-sm"
                        onClick={async () => {
                          const next = await callTool<BootstrapPayload>('app_delete_article', {
                            articleId: art.id,
                          });
                          setBoot(next);
                          setActive(next.active);
                          showToast('已删除文章');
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

        {/* Assets Tab: Anime Style Presets & Character Cards */}
        {tab === 'assets' && (
          <div className="ws-page">
            <div className="ws-between">
              <h3 style={{ margin: 0 }}>动漫 / 插画风格模板</h3>
              <button
                className="ws-btn ws-btn-primary ws-btn-sm"
                onClick={() =>
                  setEditingStyle({
                    name: '',
                    category: '动漫插画',
                    description: '',
                    positivePrompt: '',
                    negativePrompt: 'text, watermark, blurry, lowres',
                    aspectRatio: '16:9',
                    coverAspectRatio: '21:9',
                  })
                }
              >
                + 新增风格模板
              </button>
            </div>

            {editingStyle && (
              <div className="ws-card">
                <div className="ws-row">
                  <input
                    className="ws-input"
                    style={{ flex: 1 }}
                    placeholder="风格名称（如：新海诚星空漫）"
                    value={editingStyle.name || ''}
                    onChange={(e) => setEditingStyle({ ...editingStyle, name: e.target.value })}
                  />
                  <input
                    className="ws-input"
                    style={{ width: 140 }}
                    placeholder="分类"
                    value={editingStyle.category || ''}
                    onChange={(e) => setEditingStyle({ ...editingStyle, category: e.target.value })}
                  />
                </div>
                <input
                  className="ws-input"
                  placeholder="简短说明"
                  value={editingStyle.description || ''}
                  onChange={(e) => setEditingStyle({ ...editingStyle, description: e.target.value })}
                />
                <textarea
                  className="ws-textarea"
                  placeholder="正向风格提示词 (Positive Prompt)"
                  value={editingStyle.positivePrompt || ''}
                  onChange={(e) => setEditingStyle({ ...editingStyle, positivePrompt: e.target.value })}
                />
                <div className="ws-row">
                  <button
                    className="ws-btn ws-btn-primary ws-btn-sm"
                    onClick={async () => {
                      if (!editingStyle.name?.trim()) return showToast('请填写风格名称', true);
                      const res = await callTool<{ bootstrap: BootstrapPayload }>('app_save_style', editingStyle);
                      setBoot(res.bootstrap);
                      setEditingStyle(null);
                      showToast('已保存风格模板');
                    }}
                  >
                    保存风格
                  </button>
                  <button className="ws-btn ws-btn-sm" onClick={() => setEditingStyle(null)}>
                    取消
                  </button>
                </div>
              </div>
            )}

            <div className="ws-grid-2">
              {boot.stylePresets.map((s) => (
                <div key={s.id} className="ws-card">
                  <div className="ws-between">
                    <strong>{s.name}</strong>
                    <span className="ws-pill">{s.category}</span>
                  </div>
                  <div className="ws-muted">{s.description}</div>
                  <div className="ws-muted" style={{ fontSize: 11 }}>
                    Prompt: {s.positivePrompt.slice(0, 110)}...
                  </div>
                  <div className="ws-row">
                    <button className="ws-btn ws-btn-sm" onClick={() => setEditingStyle(s)}>
                      编辑
                    </button>
                    <button
                      className="ws-btn ws-btn-danger ws-btn-sm"
                      onClick={async () => {
                        const next = await callTool<BootstrapPayload>('app_delete_style', { styleId: s.id });
                        setBoot(next);
                        showToast('已删除风格模板');
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="ws-between" style={{ marginTop: 10 }}>
              <h3 style={{ margin: 0 }}>角色设定卡（多图画风一致性锚点）</h3>
              <button
                className="ws-btn ws-btn-primary ws-btn-sm"
                onClick={() =>
                  setEditingChar({ name: '', role: '主角', appearanceAnchor: '', personality: '' })
                }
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
                <textarea
                  className="ws-textarea"
                  placeholder="固定外貌特征锚点（发色、瞳色、服装、标志配饰，推荐英文以获得最高生图一致性）"
                  value={editingChar.appearanceAnchor || ''}
                  onChange={(e) => setEditingChar({ ...editingChar, appearanceAnchor: e.target.value })}
                />
                <div className="ws-row">
                  <button
                    className="ws-btn ws-btn-primary ws-btn-sm"
                    onClick={async () => {
                      if (!editingChar.name?.trim()) return showToast('请填写角色名', true);
                      const res = await callTool<{ bootstrap: BootstrapPayload }>(
                        'app_save_character',
                        editingChar,
                      );
                      setBoot(res.bootstrap);
                      setEditingChar(null);
                      showToast('已保存角色设定卡');
                    }}
                  >
                    保存角色
                  </button>
                  <button className="ws-btn ws-btn-sm" onClick={() => setEditingChar(null)}>
                    取消
                  </button>
                </div>
              </div>
            )}

            <div className="ws-grid-2">
              {boot.characterCards.map((c) => (
                <div key={c.id} className="ws-card">
                  <div className="ws-between">
                    <strong>{c.name}</strong>
                    <span className="ws-pill">{c.role}</span>
                  </div>
                  <div className="ws-muted">{c.personality}</div>
                  <div className="ws-muted" style={{ fontSize: 11 }}>
                    外观锚点：{c.appearanceAnchor}
                  </div>
                  <div className="ws-row">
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

        {/* Accounts & Onboarding Tab */}
        {tab === 'accounts' && (
          <div className="ws-page">
            <div className="ws-between">
              <div>
                <h3 style={{ margin: 0 }}>微信公众号接入管理</h3>
                <div className="ws-muted">
                  凭证仅加密/本地保存于 {boot.dataDir}，不上传任何第三方服务器。
                </div>
              </div>
              <button
                className="ws-btn ws-btn-primary ws-btn-sm"
                onClick={() =>
                  setEditingAccount({
                    name: '',
                    mode: 'direct_api',
                    appId: '',
                    appSecret: '',
                    authorDefault: '',
                    notes: '',
                  })
                }
              >
                + 添加公众号
              </button>
            </div>

            {editingAccount && (
              <div className="ws-card">
                <div className="ws-card-title">
                  <span>{editingAccount.id ? '编辑公众号配置' : '快速接入新公众号'}</span>
                </div>
                <div className="ws-row">
                  <div className="ws-field" style={{ flex: 1 }}>
                    <label>公众号名称</label>
                    <input
                      className="ws-input"
                      placeholder="例如：我的 AI 动漫日记"
                      value={editingAccount.name}
                      onChange={(e) => setEditingAccount({ ...editingAccount, name: e.target.value })}
                    />
                  </div>
                  <div className="ws-field" style={{ width: 220 }}>
                    <label>接入方式</label>
                    <select
                      className="ws-select"
                      value={editingAccount.mode}
                      onChange={(e) =>
                        setEditingAccount({ ...editingAccount, mode: e.target.value as AccountMode })
                      }
                    >
                      <option value="direct_api">API 直连（已认证号全自动）</option>
                      <option value="browser_bridge">浏览器桥接（个人未认证号）</option>
                      <option value="manual">免配置（一键复制粘贴）</option>
                    </select>
                  </div>
                </div>

                {editingAccount.mode === 'direct_api' && (
                  <div className="ws-row">
                    <div className="ws-field" style={{ flex: 1 }}>
                      <label>AppID（公众平台 → 设置与开发 → 基本配置）</label>
                      <input
                        className="ws-input"
                        placeholder="wx..."
                        value={editingAccount.appId}
                        onChange={(e) => setEditingAccount({ ...editingAccount, appId: e.target.value })}
                      />
                    </div>
                    <div className="ws-field" style={{ flex: 1 }}>
                      <label>AppSecret（编辑时留空则保持原密钥不变）</label>
                      <input
                        className="ws-input"
                        type="password"
                        placeholder="输入 AppSecret"
                        value={editingAccount.appSecret}
                        onChange={(e) =>
                          setEditingAccount({ ...editingAccount, appSecret: e.target.value })
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="ws-row">
                  <div className="ws-field" style={{ flex: 1 }}>
                    <label>默认署名作者</label>
                    <input
                      className="ws-input"
                      value={editingAccount.authorDefault}
                      onChange={(e) =>
                        setEditingAccount({ ...editingAccount, authorDefault: e.target.value })
                      }
                    />
                  </div>
                  <div className="ws-field" style={{ flex: 1 }}>
                    <label>备注</label>
                    <input
                      className="ws-input"
                      value={editingAccount.notes}
                      onChange={(e) => setEditingAccount({ ...editingAccount, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="ws-row">
                  <button
                    className="ws-btn ws-btn-primary ws-btn-sm"
                    onClick={async () => {
                      if (!editingAccount.name.trim()) return showToast('请填写公众号名称', true);
                      const res = await callTool<{ bootstrap: BootstrapPayload }>(
                        'app_save_account',
                        editingAccount,
                      );
                      setBoot(res.bootstrap);
                      setEditingAccount(null);
                      showToast('公众号配置已保存');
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
              {boot.accounts.map((acc: ClientAccount) => (
                <div key={acc.id} className="ws-card">
                  <div className="ws-between">
                    <strong>{acc.name}</strong>
                    <span className={`ws-pill ${acc.lastTestOk ? 'ok' : ''}`}>{MODE_LABELS[acc.mode]}</span>
                  </div>
                  {acc.appId && <div className="ws-muted">AppID: {acc.appId}</div>}
                  {acc.hasSecret && <div className="ws-muted">Secret: {acc.appSecretMasked}</div>}
                  {acc.notes && <div className="ws-muted">{acc.notes}</div>}
                  {acc.lastTestMessage && (
                    <div
                      className="ws-muted"
                      style={{ color: acc.lastTestOk ? 'var(--ws-brand)' : 'var(--ws-danger)' }}
                    >
                      测试结果：{acc.lastTestMessage}
                    </div>
                  )}
                  <div className="ws-row">
                    {acc.mode === 'direct_api' && (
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
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : '测试失败', true);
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
                          mode: acc.mode,
                          appId: acc.appId || '',
                          appSecret: '',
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
                          showToast('已删除账号');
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
          dataDir={boot.dataDir}
          onClose={() => setShowGuide(false)}
          onRestartOnboarding={() => setShowOnboarding(true)}
        />
      )}

      {(busy || toast) && (
        <div className={`ws-toast ${toast?.isError ? 'error' : ''}`}>{busy || toast?.text}</div>
      )}
    </div>
  );
}
