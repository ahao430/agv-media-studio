import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { StudioStorage, WECHAT_THEMES } from './storage.js';
import { compileWeChatHtml } from './formatter.js';
import {
  detectPublicIp,
  pushArticleToWeChatDraft,
  publishWeChatDraft,
  testWeChatConnection,
} from './wechat.js';
import type { Article, ArticleImageSlot, CharacterCard, CreationTemplate, UiThemeMode, WeChatAccount } from './types.js';

const APP_URI = 'ui://wechat-studio/app.html';
const REPO_URL = 'https://github.com/ahao430/agv-media-studio';
const REMOTE_PLUGIN_JSON_URL =
  'https://raw.githubusercontent.com/ahao430/agv-media-studio/main/plugin/plugin.json';
const UPDATE_COMMAND = 'git pull && npm install && npm run build && npm run install:plugin';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePluginVersion(): string {
  const candidates = [
    path.resolve(__dirname, '../../plugin.json'),
    path.resolve(__dirname, '../plugin.json'),
    path.resolve(__dirname, '../../plugin/plugin.json'),
    path.resolve(__dirname, '../../package.json'),
  ];
  for (const p of candidates) {
    try {
      if (!fs.existsSync(p)) continue;
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as { version?: string };
      if (typeof parsed.version === 'string' && /^\d+\.\d+\.\d+$/.test(parsed.version.trim())) {
        return parsed.version.trim();
      }
    } catch {
      // ignore malformed candidate
    }
  }
  return '0.3.0';
}

const PLUGIN_VERSION = resolvePluginVersion();

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function parseDataDir(): string {
  const arg = process.argv.find((a) => a.startsWith('--data-dir='));
  if (arg) return arg.slice('--data-dir='.length);
  const idx = process.argv.indexOf('--data-dir');
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  if (process.env.WECHAT_STUDIO_DATA_DIR) return process.env.WECHAT_STUDIO_DATA_DIR;
  return path.resolve(__dirname, '../../data');
}

function loadAppHtml(): string {
  const override = process.env.WECHAT_STUDIO_APP_HTML;
  const candidates = [
    override,
    path.resolve(__dirname, '../ui/index.html'),
    path.resolve(__dirname, '../../dist/ui/index.html'),
  ].filter(Boolean) as string[];

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return fs.readFileSync(p, 'utf-8');
    }
  }
  return `<!doctype html><html><body style="font-family:sans-serif;padding:24px;"><h2>WeChat Studio UI not built</h2><p>Run <code>npm run build</code> in agv-wechat-studio.</p></body></html>`;
}

const storage = new StudioStorage(parseDataDir());

function sanitizeAccountForClient(acc: WeChatAccount) {
  return {
    ...acc,
    appSecret: undefined,
    apiProxyToken: undefined,
    hasSecret: Boolean(acc.appSecret),
    appSecretMasked: acc.appSecret
      ? `${acc.appSecret.slice(0, 4)}••••${acc.appSecret.slice(-4)}`
      : '',
    hasProxyToken: Boolean(acc.apiProxyToken),
    apiProxyTokenMasked: acc.apiProxyToken
      ? `${acc.apiProxyToken.slice(0, 4)}••••${acc.apiProxyToken.slice(-4)}`
      : '',
  };
}

function enrichArticleForClient(article: Article) {
  const theme = storage.getTheme(article.themeId);
  const imagePreviews: Record<number, string> = {};
  for (const slot of article.images) {
    const dataUrl = storage.readImageAsDataUrl(slot.localFile);
    if (dataUrl) imagePreviews[slot.slotIndex] = dataUrl;
  }
  const previewHtml = compileWeChatHtml(article, {
    theme,
    resolveImageSrc: (slot) => imagePreviews[slot.slotIndex] || slot.wechatUrl,
    showPlaceholders: true,
  });
  return {
    article,
    previewHtml,
    imagePreviews,
    coverPreview: imagePreviews[0] || Object.values(imagePreviews)[0] || null,
  };
}

function enrichTemplateForClient(tpl: CreationTemplate) {
  const refPreview =
    (tpl.referenceImageFile && storage.readImageAsDataUrl(tpl.referenceImageFile)) ||
    tpl.referenceImageData ||
    null;
  return {
    ...tpl,
    referencePreview: refPreview,
  };
}

function enrichCharacterForClient(char: CharacterCard) {
  const refPreview =
    (char.referenceImageFile && storage.readImageAsDataUrl(char.referenceImageFile)) ||
    char.referenceImageData ||
    null;
  return {
    ...char,
    referencePreview: refPreview,
  };
}

function buildBootstrapPayload(preferredArticleId?: string) {
  const db = storage.readDb();
  const activeArticle =
    (preferredArticleId && db.articles.find((a) => a.id === preferredArticleId)) ||
    db.articles[0] ||
    null;

  return {
    version: PLUGIN_VERSION,
    dataDir: storage.dataDir,
    serverCanCreateConversation: Boolean(
      process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN,
    ),
    onboarding: db.onboarding ?? { completed: false },
    preferences: db.preferences ?? { uiTheme: 'auto' },
    themes: WECHAT_THEMES,
    accounts: db.accounts.map(sanitizeAccountForClient),
    templates: db.templates.map(enrichTemplateForClient),
    stylePresets: db.stylePresets,
    characterCards: db.characterCards.map(enrichCharacterForClient),
    articles: db.articles.map((a) => ({
      id: a.id,
      title: a.title,
      author: a.author,
      digest: a.digest,
      contentType: a.contentType || 'article_illustrated',
      templateId: a.templateId,
      platform: a.platform || 'wechat',
      tags: a.tags || [],
      novelMeta: a.novelMeta,
      status: a.status,
      themeId: a.themeId,
      accountId: a.accountId,
      styleId: a.styleId,
      characterId: a.characterId,
      imageCount: a.images.length,
      readyImageCount: a.images.filter((i) => Boolean(i.localFile)).length,
      wechatDraftMediaId: a.wechatDraftMediaId,
      lastSyncMessage: a.lastSyncMessage,
      updatedAt: a.updatedAt,
    })),
    active: activeArticle ? enrichArticleForClient(activeArticle) : null,
  };
}

const server = new Server(
  {
    name: 'wechat-studio',
    version: PLUGIN_VERSION,
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  },
);

server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: APP_URI,
        name: 'WeChat Studio Workbench',
        description: 'Interactive WeChat Official Account AI article & anime illustration studio',
        mimeType: 'text/html;profile=mcp-app',
        _meta: {
          ui: {
            prefersBorder: false,
          },
        },
      },
    ],
  };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  if (request.params.uri !== APP_URI) {
    throw new Error(`Unknown resource: ${request.params.uri}`);
  }
  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: 'text/html;profile=mcp-app',
        text: loadAppHtml(),
        _meta: {
          ui: {
            prefersBorder: false,
          },
        },
      },
    ],
  };
});

const MODEL_TOOLS = [
  {
    name: 'open_wechat_studio',
    title: 'Media Studio',
    description:
      'Open or refresh the Media Studio multi-platform workbench UI (WeChat, Xiaohongshu, Novel, Comic, Video Script). All arguments are optional.',
    inputSchema: {
      type: 'object',
      properties: {
        articleId: { type: 'string', description: 'Optional work/article ID to focus in the workbench' },
      },
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Media Studio', hideFloatingComposer: true },
          { type: 'global', title: 'Media Studio' },
        ],
      },
    },
  },
  {
    name: 'get_studio_context',
    title: 'Get Media Studio Context',
    description:
      'Fetch selected template (writing & visual prompts + reference image path), style preset, character card, target channel, and article/novel draft.',
    inputSchema: {
      type: 'object',
      properties: {
        articleId: { type: 'string' },
        templateId: { type: 'string' },
        styleId: { type: 'string' },
        characterId: { type: 'string' },
        includeExportHtml: { type: 'boolean' },
      },
    },
  },
  {
    name: 'save_generated_article',
    title: 'Save Generated Work',
    description:
      'Save an AI-generated article, comic, novel chapter, Xiaohongshu note, or video script (with optional [[IMAGE_N: caption]] slots) to Media Studio.',
    inputSchema: {
      type: 'object',
      required: ['title', 'markdown'],
      properties: {
        articleId: { type: 'string', description: 'Optional existing work ID to update' },
        title: { type: 'string' },
        author: { type: 'string' },
        digest: { type: 'string' },
        topic: { type: 'string' },
        contentType: {
          type: 'string',
          enum: ['article_illustrated', 'comic', 'novel', 'article', 'xiaohongshu', 'video_script'],
        },
        templateId: { type: 'string' },
        platform: {
          type: 'string',
          enum: ['wechat', 'xiaohongshu', 'douyin', 'bilibili', 'zhihu', 'generic'],
        },
        tags: { type: 'array', items: { type: 'string' } },
        novelMeta: {
          type: 'object',
          properties: {
            seriesTitle: { type: 'string' },
            chapterNumber: { type: 'number' },
            chapterTitle: { type: 'string' },
            worldBible: { type: 'string' },
            previousSummary: { type: 'string' },
          },
        },
        markdown: { type: 'string' },
        themeId: { type: 'string' },
        styleId: { type: 'string' },
        characterId: { type: 'string' },
        accountId: { type: 'string' },
        status: {
          type: 'string',
          enum: ['draft', 'generating', 'ready'],
        },
        imageSlots: {
          type: 'array',
          description: 'Slot 0 is cover; slots 1..N match [[IMAGE_N]] markers in markdown',
          items: {
            type: 'object',
            required: ['slotIndex', 'prompt'],
            properties: {
              slotIndex: { type: 'number' },
              label: { type: 'string' },
              caption: { type: 'string' },
              prompt: { type: 'string' },
            },
          },
        },
      },
    },
  },
  {
    name: 'attach_article_image',
    title: 'Attach Generated Image to Article',
    description:
      'Copy a locally generated anime image file into WeChat Studio media storage and bind it to an article slot (0 = cover, 1..N = inline).',
    inputSchema: {
      type: 'object',
      required: ['articleId', 'slotIndex', 'sourcePath'],
      properties: {
        articleId: { type: 'string' },
        slotIndex: { type: 'number' },
        sourcePath: { type: 'string', description: 'Absolute path to the generated image file' },
        caption: { type: 'string' },
        prompt: { type: 'string' },
      },
    },
  },
  {
    name: 'attach_character_image',
    title: 'Attach Portrait Image to Character Card',
    description:
      'Copy a locally generated character portrait image into Media Studio storage and bind it to a character card.',
    inputSchema: {
      type: 'object',
      required: ['characterId', 'sourcePath'],
      properties: {
        characterId: { type: 'string' },
        sourcePath: { type: 'string', description: 'Absolute path to the generated character portrait image' },
      },
    },
  },
  {
    name: 'configure_channel_account',
    title: 'Configure Media Channel Account',
    description:
      'Save or update a WeChat/Xiaohongshu channel account discovered via QR-scan browser setup (name, platform, mode, appId, verified status, notes).',
    inputSchema: {
      type: 'object',
      required: ['name', 'platform', 'mode'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        platform: {
          type: 'string',
          enum: ['wechat', 'xiaohongshu', 'douyin', 'bilibili', 'zhihu', 'generic'],
        },
        mode: {
          type: 'string',
          enum: ['manual', 'direct_api', 'browser_bridge'],
        },
        appId: { type: 'string' },
        appSecret: { type: 'string' },
        apiProxyUrl: { type: 'string' },
        apiProxyToken: { type: 'string' },
        authorDefault: { type: 'string' },
        verified: { type: 'boolean' },
        notes: { type: 'string' },
      },
    },
  },
];

const APP_ONLY_META = { ui: { visibility: ['app'] } };

const APP_ONLY_TOOLS = [
  {
    name: 'app_bootstrap',
    description: 'Load studio state for the UI',
    inputSchema: {
      type: 'object',
      properties: { articleId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_get_article',
    description: 'Load full article details and rendered mobile preview HTML',
    inputSchema: {
      type: 'object',
      required: ['articleId'],
      properties: { articleId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_save_article',
    description: 'Create or update an article from the UI',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        author: { type: 'string' },
        digest: { type: 'string' },
        topic: { type: 'string' },
        markdown: { type: 'string' },
        themeId: { type: 'string' },
        styleId: { type: 'string' },
        characterId: { type: 'string' },
        accountId: { type: 'string' },
        includeAiBadge: { type: 'boolean' },
        status: { type: 'string' },
        images: { type: 'array' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_delete_article',
    description: 'Delete an article',
    inputSchema: {
      type: 'object',
      required: ['articleId'],
      properties: { articleId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_upload_image_data',
    description: 'Upload a local image as data URL to an article slot',
    inputSchema: {
      type: 'object',
      required: ['articleId', 'slotIndex', 'dataUrl'],
      properties: {
        articleId: { type: 'string' },
        slotIndex: { type: 'number' },
        dataUrl: { type: 'string' },
        caption: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_export_article',
    description: 'Compile copy-ready WeChat inline HTML and export a local bundle',
    inputSchema: {
      type: 'object',
      required: ['articleId'],
      properties: { articleId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_save_account',
    description: 'Create or update a WeChat account',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        mode: { type: 'string' },
        appId: { type: 'string' },
        appSecret: { type: 'string' },
        apiProxyUrl: { type: 'string' },
        apiProxyToken: { type: 'string' },
        authorDefault: { type: 'string' },
        defaultThemeId: { type: 'string' },
        defaultStyleId: { type: 'string' },
        defaultCharacterId: { type: 'string' },
        verified: { type: 'boolean' },
        notes: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_delete_account',
    description: 'Delete a WeChat account',
    inputSchema: {
      type: 'object',
      required: ['accountId'],
      properties: { accountId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_get_public_ip',
    description: 'Detect current outbound public IP for WeChat IP whitelist configuration',
    inputSchema: { type: 'object', properties: {} },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_test_account',
    description: 'Test WeChat API connectivity and IP whitelist',
    inputSchema: {
      type: 'object',
      required: ['accountId'],
      properties: { accountId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_push_wechat_draft',
    description: 'Upload images to WeChat and push article to draft box',
    inputSchema: {
      type: 'object',
      required: ['articleId'],
      properties: {
        articleId: { type: 'string' },
        accountId: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_publish_wechat_draft',
    description: 'Submit synced WeChat draft for freepublish',
    inputSchema: {
      type: 'object',
      required: ['articleId'],
      properties: {
        articleId: { type: 'string' },
        accountId: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_save_style',
    description: 'Create or update an anime/illustration style preset',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        category: { type: 'string' },
        description: { type: 'string' },
        positivePrompt: { type: 'string' },
        negativePrompt: { type: 'string' },
        aspectRatio: { type: 'string' },
        coverAspectRatio: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_delete_style',
    description: 'Delete a style preset',
    inputSchema: {
      type: 'object',
      required: ['styleId'],
      properties: { styleId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_save_character',
    description: 'Create or update a character consistency card',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        role: { type: 'string' },
        appearanceAnchor: { type: 'string' },
        personality: { type: 'string' },
        referenceImageDataUrl: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_dispatch_ai_task',
    description:
      'Fallback for global sidebar view: start a new Antigravity conversation via local ConversationService',
    inputSchema: {
      type: 'object',
      required: ['prompt'],
      properties: {
        title: { type: 'string' },
        prompt: { type: 'string' },
        model: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_set_preferences',
    description: 'Save UI preferences such as light/dark theme mode',
    inputSchema: {
      type: 'object',
      properties: {
        uiTheme: { type: 'string', enum: ['auto', 'light', 'dark'] },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_save_template',
    description: 'Create or update a creation template with prompts and reference image',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        contentType: { type: 'string' },
        badge: { type: 'string' },
        description: { type: 'string' },
        writingPrompt: { type: 'string' },
        visualPrompt: { type: 'string' },
        negativePrompt: { type: 'string' },
        aspectRatio: { type: 'string' },
        coverAspectRatio: { type: 'string' },
        defaultThemeId: { type: 'string' },
        defaultPlatform: { type: 'string' },
        recommendedImageCount: { type: 'number' },
        referenceImageDataUrl: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_delete_template',
    description: 'Delete a creation template',
    inputSchema: {
      type: 'object',
      required: ['templateId'],
      properties: { templateId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_complete_onboarding',
    description: 'Mark interactive onboarding completed or reset it',
    inputSchema: {
      type: 'object',
      properties: {
        completed: { type: 'boolean' },
        preferredMode: { type: 'string' },
      },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_delete_character',
    description: 'Delete a character card',
    inputSchema: {
      type: 'object',
      required: ['characterId'],
      properties: { characterId: { type: 'string' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'app_check_update',
    description: 'Check latest plugin version from GitHub repository',
    inputSchema: { type: 'object', properties: {} },
    _meta: APP_ONLY_META,
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [...MODEL_TOOLS, ...APP_ONLY_TOOLS],
  };
});

function okResult(text: string, structuredContent?: Record<string, unknown>) {
  return {
    content: [{ type: 'text' as const, text }],
    ...(structuredContent ? { structuredContent } : {}),
  };
}

function errResult(message: string) {
  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  };
}

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: rawArgs } = request.params;
  const args = (rawArgs ?? {}) as Record<string, unknown>;

  try {
    switch (name) {
      case 'open_wechat_studio': {
        const articleId = typeof args.articleId === 'string' ? args.articleId : undefined;
        const db = storage.readDb();
        // Keep payload under 1 MiB trajectory cap by sending lightweight bootstrap summary;
        // UI calls app_bootstrap / app_get_article for full image data URIs.
        const focused =
          (articleId && db.articles.find((a) => a.id === articleId)) || db.articles[0] || null;
        return okResult(
          focused
            ? `WeChat Studio opened (active article: "${focused.title}", id=${focused.id}).`
            : 'WeChat Studio opened.',
          {
            activeArticleId: focused?.id ?? null,
            articleCount: db.articles.length,
            accountCount: db.accounts.length,
          },
        );
      }

      case 'get_studio_context': {
        const db = storage.readDb();
        const articleId = typeof args.articleId === 'string' ? args.articleId : undefined;
        const templateId = typeof args.templateId === 'string' ? args.templateId : undefined;
        const styleId = typeof args.styleId === 'string' ? args.styleId : undefined;
        const characterId = typeof args.characterId === 'string' ? args.characterId : undefined;
        const includeExportHtml = Boolean(args.includeExportHtml);

        const article = articleId ? db.articles.find((a) => a.id === articleId) : db.articles[0];
        const template =
          (templateId && db.templates.find((t) => t.id === templateId)) ||
          (article?.templateId && db.templates.find((t) => t.id === article.templateId)) ||
          db.templates[0];
        const style =
          (styleId && db.stylePresets.find((s) => s.id === styleId)) ||
          (article?.styleId && db.stylePresets.find((s) => s.id === article.styleId)) ||
          db.stylePresets[0];
        const character =
          (characterId && db.characterCards.find((c) => c.id === characterId)) ||
          (article?.characterId && db.characterCards.find((c) => c.id === article.characterId)) ||
          db.characterCards[0];
        const account =
          (article?.accountId && db.accounts.find((a) => a.id === article.accountId)) ||
          db.accounts[0];

        const payload: Record<string, unknown> = {
          template: template
            ? {
                id: template.id,
                name: template.name,
                contentType: template.contentType,
                writingPrompt: template.writingPrompt,
                visualPrompt: template.visualPrompt,
                negativePrompt: template.negativePrompt,
                aspectRatio: template.aspectRatio,
                coverAspectRatio: template.coverAspectRatio,
                recommendedImageCount: template.recommendedImageCount,
                referenceImagePath: template.referenceImageFile
                  ? storage.getMediaPath(template.referenceImageFile)
                  : undefined,
              }
            : null,
          stylePreset: style ?? null,
          characterCard: character
            ? {
                ...character,
                referenceImageData: undefined,
                referenceImagePath: character.referenceImageFile
                  ? storage.getMediaPath(character.referenceImageFile)
                  : undefined,
              }
            : null,
          account: account
            ? {
                id: account.id,
                name: account.name,
                platform: account.platform,
                mode: account.mode,
                authorDefault: account.authorDefault,
              }
            : null,
          article: article
            ? {
                id: article.id,
                title: article.title,
                author: article.author,
                digest: article.digest,
                contentType: article.contentType,
                platform: article.platform,
                tags: article.tags,
                novelMeta: article.novelMeta,
                status: article.status,
                themeId: article.themeId,
                markdown: article.markdown,
                images: article.images.map((img) => ({
                  ...img,
                  absolutePath: img.localFile ? storage.getMediaPath(img.localFile) : undefined,
                })),
              }
            : null,
        };

        if (includeExportHtml && article) {
          const theme = storage.getTheme(article.themeId);
          payload.exportHtml = compileWeChatHtml(article, {
            theme,
            resolveImageSrc: (slot) =>
              slot.wechatUrl || (slot.localFile ? storage.getMediaPath(slot.localFile) : undefined),
            showPlaceholders: false,
          });
        }

        return okResult(JSON.stringify(payload, null, 2), payload);
      }

      case 'save_generated_article': {
        const title = String(args.title || '未命名作品');
        const markdown = String(args.markdown || '');
        const rawSlots = Array.isArray(args.imageSlots)
          ? (args.imageSlots as Array<Record<string, unknown>>)
          : [];

        const existingDb = storage.readDb();
        const existing =
          typeof args.articleId === 'string'
            ? existingDb.articles.find((a) => a.id === args.articleId)
            : undefined;

        const mergedSlots: ArticleImageSlot[] = rawSlots.map((s) => {
          const slotIndex = Number(s.slotIndex ?? 0);
          const prev = existing?.images.find((p) => p.slotIndex === slotIndex);
          return {
            slotIndex,
            label: String(s.label || (slotIndex === 0 ? '封面图' : `插图 ${slotIndex}`)),
            caption: String(s.caption || ''),
            prompt: String(s.prompt || ''),
            localFile: prev?.localFile,
            wechatUrl: prev?.wechatUrl,
            wechatMediaId: prev?.wechatMediaId,
          };
        });

        const saved = storage.upsertArticle({
          id: typeof args.articleId === 'string' ? args.articleId : undefined,
          title,
          author: typeof args.author === 'string' ? args.author : existing?.author,
          digest: typeof args.digest === 'string' ? args.digest : existing?.digest,
          topic: typeof args.topic === 'string' ? args.topic : existing?.topic,
          contentType:
            typeof args.contentType === 'string'
              ? (args.contentType as Article['contentType'])
              : existing?.contentType,
          templateId: typeof args.templateId === 'string' ? args.templateId : existing?.templateId,
          platform:
            typeof args.platform === 'string'
              ? (args.platform as Article['platform'])
              : existing?.platform,
          tags: Array.isArray(args.tags) ? (args.tags as string[]) : existing?.tags,
          novelMeta:
            args.novelMeta && typeof args.novelMeta === 'object'
              ? (args.novelMeta as Article['novelMeta'])
              : existing?.novelMeta,
          markdown,
          themeId: typeof args.themeId === 'string' ? args.themeId : existing?.themeId,
          styleId: typeof args.styleId === 'string' ? args.styleId : existing?.styleId,
          characterId: typeof args.characterId === 'string' ? args.characterId : existing?.characterId,
          accountId: typeof args.accountId === 'string' ? args.accountId : existing?.accountId,
          status:
            args.status === 'draft' || args.status === 'generating' || args.status === 'ready'
              ? args.status
              : mergedSlots.length > 0
                ? 'generating'
                : 'ready',
          images: mergedSlots.length > 0 ? mergedSlots : existing?.images ?? [],
        });

        return okResult(
          `Saved work "${saved.title}" (articleId=${saved.id}, type=${saved.contentType}) with ${saved.images.length} image slot(s).`,
          {
            articleId: saved.id,
            title: saved.title,
            imageSlots: saved.images,
          },
        );
      }

      case 'attach_article_image': {
        const articleId = String(args.articleId || '');
        const slotIndex = Number(args.slotIndex ?? 0);
        const sourcePath = String(args.sourcePath || '');
        const storedFile = storage.saveImageFromFile(sourcePath, `${articleId}_slot${slotIndex}`);
        const updated = storage.attachImageToArticle(articleId, slotIndex, storedFile, {
          caption: typeof args.caption === 'string' ? args.caption : undefined,
          prompt: typeof args.prompt === 'string' ? args.prompt : undefined,
        });
        return okResult(
          `Attached image to article ${updated.id} slot ${slotIndex} (${storedFile}). Ready images: ${updated.images.filter((i) => i.localFile).length}/${updated.images.length}.`,
          {
            articleId: updated.id,
            slotIndex,
            storedFile,
            status: updated.status,
          },
        );
      }

      case 'attach_character_image': {
        const characterId = String(args.characterId || '');
        const sourcePath = String(args.sourcePath || '');
        const db = storage.readDb();
        const existing = db.characterCards.find((c) => c.id === characterId);
        if (!existing) return errResult(`角色卡不存在：${characterId}`);
        const storedFile = storage.saveImageFromFile(sourcePath, `char_${characterId}`);
        const saved = storage.upsertCharacterCard({
          id: existing.id,
          name: existing.name,
          referenceImageFile: storedFile,
        });
        return okResult(
          `Attached portrait image to character "${saved.name}" (id=${saved.id}, file=${storedFile}).`,
          { character: enrichCharacterForClient(saved) },
        );
      }

      case 'configure_channel_account': {
        const saved = storage.upsertAccount({
          id: typeof args.id === 'string' ? args.id : undefined,
          name: String(args.name || '我的公众号'),
          platform: (typeof args.platform === 'string' ? args.platform : 'wechat') as WeChatAccount['platform'],
          mode: (typeof args.mode === 'string' ? args.mode : 'browser_bridge') as WeChatAccount['mode'],
          appId: typeof args.appId === 'string' ? args.appId.trim() : undefined,
          appSecret: typeof args.appSecret === 'string' && args.appSecret.trim() ? args.appSecret.trim() : undefined,
          apiProxyUrl: typeof args.apiProxyUrl === 'string' && args.apiProxyUrl.trim() ? args.apiProxyUrl.trim() : undefined,
          apiProxyToken:
            typeof args.apiProxyToken === 'string' && args.apiProxyToken.trim()
              ? args.apiProxyToken.trim()
              : undefined,
          authorDefault: typeof args.authorDefault === 'string' ? args.authorDefault : String(args.name || ''),
          verified: typeof args.verified === 'boolean' ? args.verified : undefined,
          notes: typeof args.notes === 'string' ? args.notes : undefined,
        });
        return okResult(
          `Configured ${saved.platform} channel "${saved.name}" (id=${saved.id}, mode=${saved.mode}${saved.appId ? `, appId=${saved.appId}` : ''}).`,
          { account: sanitizeAccountForClient(saved) },
        );
      }

      // ===== APP-ONLY TOOLS (0 Token cost to model) =====

      case 'app_bootstrap': {
        const articleId = typeof args.articleId === 'string' ? args.articleId : undefined;
        const payload = buildBootstrapPayload(articleId);
        return okResult('bootstrapped', payload as unknown as Record<string, unknown>);
      }

      case 'app_get_article': {
        const articleId = String(args.articleId || '');
        const db = storage.readDb();
        const article = db.articles.find((a) => a.id === articleId);
        if (!article) return errResult(`文章不存在：${articleId}`);
        return okResult('loaded', enrichArticleForClient(article) as unknown as Record<string, unknown>);
      }

      case 'app_save_article': {
        const saved = storage.upsertArticle(args as Partial<Article>);
        return okResult('saved', {
          ...enrichArticleForClient(saved),
          bootstrap: buildBootstrapPayload(saved.id),
        });
      }

      case 'app_delete_article': {
        const articleId = String(args.articleId || '');
        storage.deleteArticle(articleId);
        return okResult('deleted', buildBootstrapPayload() as unknown as Record<string, unknown>);
      }

      case 'app_upload_image_data': {
        const articleId = String(args.articleId || '');
        const slotIndex = Number(args.slotIndex ?? 0);
        const dataUrl = String(args.dataUrl || '');
        const storedFile = storage.saveImageFromDataUrl(dataUrl, `${articleId}_slot${slotIndex}`);
        const updated = storage.attachImageToArticle(articleId, slotIndex, storedFile, {
          caption: typeof args.caption === 'string' ? args.caption : undefined,
        });
        return okResult('uploaded', {
          ...enrichArticleForClient(updated),
          bootstrap: buildBootstrapPayload(updated.id),
        });
      }

      case 'app_export_article': {
        const articleId = String(args.articleId || '');
        const db = storage.readDb();
        const article = db.articles.find((a) => a.id === articleId);
        if (!article) return errResult(`文章不存在：${articleId}`);

        const theme = storage.getTheme(article.themeId);
        const exportFolder = path.join(storage.exportsDir, `${article.id}`);
        const imgDir = path.join(exportFolder, 'images');
        fs.mkdirSync(imgDir, { recursive: true });

        const imageDataUrls: Record<number, string> = {};
        for (const slot of article.images) {
          if (slot.localFile) {
            const srcPath = storage.getMediaPath(slot.localFile);
            if (fs.existsSync(srcPath)) {
              fs.copyFileSync(srcPath, path.join(imgDir, slot.localFile));
            }
            const dataUrl = storage.readImageAsDataUrl(slot.localFile);
            if (dataUrl) imageDataUrls[slot.slotIndex] = dataUrl;
          }
        }

        const copyHtml = compileWeChatHtml(article, {
          theme,
          resolveImageSrc: (slot) => slot.wechatUrl || imageDataUrls[slot.slotIndex],
          showPlaceholders: false,
        });

        const fileHtml = compileWeChatHtml(article, {
          theme,
          resolveImageSrc: (slot) => (slot.localFile ? `./images/${slot.localFile}` : slot.wechatUrl),
          showPlaceholders: false,
        });

        fs.writeFileSync(path.join(exportFolder, 'article.md'), article.markdown, 'utf-8');
        fs.writeFileSync(
          path.join(exportFolder, 'article.html'),
          `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><title>${article.title}</title></head><body style="max-width:680px;margin:24px auto;padding:0 16px;">${fileHtml}</body></html>`,
          'utf-8',
        );

        const plainNoteBody = (article.markdown || '')
          .replace(/\[\[IMAGE_\d+[^\]]*\]\]/g, '')
          .replace(/^#{1,3}\s+/gm, '✨ ')
          .replace(/\*\*([^*]+)\*\*/g, '$1')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        const tagsLine = (article.tags || [])
          .filter(Boolean)
          .map((t) => (t.startsWith('#') ? t : `#${t}`))
          .join(' ');
        const xhsText = `${article.title}\n\n${plainNoteBody}${tagsLine ? `\n\n${tagsLine}` : ''}`;

        return okResult('exported', {
          copyHtml,
          xhsText,
          exportFolder,
          htmlFilePath: path.join(exportFolder, 'article.html'),
        });
      }

      case 'app_save_account': {
        const db = storage.readDb();
        const existing =
          typeof args.id === 'string' ? db.accounts.find((a) => a.id === args.id) : undefined;
        // Preserve existing appSecret / apiProxyToken if UI sent empty string while editing
        const nextSecret =
          typeof args.appSecret === 'string' && args.appSecret.trim() !== ''
            ? args.appSecret.trim()
            : existing?.appSecret;
        const nextProxyUrl =
          typeof args.apiProxyUrl === 'string'
            ? args.apiProxyUrl.trim() || undefined
            : existing?.apiProxyUrl;
        const nextProxyToken =
          typeof args.apiProxyToken === 'string' && args.apiProxyToken.trim() !== ''
            ? args.apiProxyToken.trim()
            : nextProxyUrl
              ? existing?.apiProxyToken
              : undefined;
        const saved = storage.upsertAccount({
          ...(args as Partial<WeChatAccount> & { name: string }),
          appSecret: nextSecret,
          apiProxyUrl: nextProxyUrl,
          apiProxyToken: nextProxyToken,
        });
        return okResult('account saved', {
          account: sanitizeAccountForClient(saved),
          bootstrap: buildBootstrapPayload(),
        });
      }

      case 'app_delete_account': {
        storage.deleteAccount(String(args.accountId || ''));
        return okResult('account deleted', buildBootstrapPayload() as unknown as Record<string, unknown>);
      }

      case 'app_get_public_ip': {
        const ipInfo = await detectPublicIp();
        return okResult(ipInfo.ip || ipInfo.error || 'unknown', ipInfo as Record<string, unknown>);
      }

      case 'app_test_account': {
        const accountId = String(args.accountId || '');
        const db = storage.readDb();
        const account = db.accounts.find((a) => a.id === accountId);
        if (!account) return errResult(`账号不存在：${accountId}`);
        const result = await testWeChatConnection(account);
        storage.upsertAccount({
          id: account.id,
          name: account.name,
          lastTestedAt: new Date().toISOString(),
          lastTestOk: result.ok,
          lastTestMessage: result.message,
        });
        return okResult(result.message, {
          ...result,
          bootstrap: buildBootstrapPayload(),
        });
      }

      case 'app_push_wechat_draft': {
        const articleId = String(args.articleId || '');
        const db = storage.readDb();
        const article = db.articles.find((a) => a.id === articleId);
        if (!article) return errResult(`文章不存在：${articleId}`);
        const targetAccId = typeof args.accountId === 'string' ? args.accountId : article.accountId;
        const account = db.accounts.find((a) => a.id === targetAccId);
        if (!account) return errResult('请先选择一个已配置的公众号账号。');

        const pushed = await pushArticleToWeChatDraft(storage, account, article);
        return okResult(`推送成功！media_id=${pushed.mediaId}`, {
          mediaId: pushed.mediaId,
          uploadedCount: pushed.uploadedCount,
          ...enrichArticleForClient(pushed.updatedArticle),
          bootstrap: buildBootstrapPayload(pushed.updatedArticle.id),
        });
      }

      case 'app_publish_wechat_draft': {
        const articleId = String(args.articleId || '');
        const db = storage.readDb();
        const article = db.articles.find((a) => a.id === articleId);
        if (!article) return errResult(`文章不存在：${articleId}`);
        const targetAccId = typeof args.accountId === 'string' ? args.accountId : article.accountId;
        const account = db.accounts.find((a) => a.id === targetAccId);
        if (!account) return errResult('请先选择一个公众号账号。');

        const published = await publishWeChatDraft(storage, account, article);
        return okResult(`已提交发布！publish_id=${published.publishId}`, {
          publishId: published.publishId,
          ...enrichArticleForClient(published.updatedArticle),
          bootstrap: buildBootstrapPayload(published.updatedArticle.id),
        });
      }

      case 'app_save_style': {
        const saved = storage.upsertStylePreset(args as { name: string });
        return okResult('style saved', {
          style: saved,
          bootstrap: buildBootstrapPayload(),
        });
      }

      case 'app_delete_style': {
        storage.deleteStylePreset(String(args.styleId || ''));
        return okResult('style deleted', buildBootstrapPayload() as unknown as Record<string, unknown>);
      }

      case 'app_save_character': {
        let referenceImageFile: string | undefined;
        if (typeof args.referenceImageDataUrl === 'string' && args.referenceImageDataUrl.startsWith('data:image/')) {
          referenceImageFile = storage.saveImageFromDataUrl(args.referenceImageDataUrl, 'char_ref');
        }
        const saved = storage.upsertCharacterCard({
          ...(args as Partial<CharacterCard> & { name: string }),
          ...(referenceImageFile ? { referenceImageFile } : {}),
        });
        return okResult('character saved', {
          character: enrichCharacterForClient(saved),
          bootstrap: buildBootstrapPayload(),
        });
      }

      case 'app_dispatch_ai_task': {
        const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
        const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
        const promptText = String(args.prompt || '').trim();
        const title = String(args.title || 'Media Studio AI 任务');
        if (!lsAddr || !csrf) {
          return okResult('unavailable', { dispatched: false, reason: 'no_ls_env' });
        }
        const body: Record<string, unknown> = {
          title,
          tags: ['media-studio'],
          prompt: [{ text: promptText }],
        };
        if (process.env.ANTIGRAVITY_PROJECT_ID) {
          body.projectId = process.env.ANTIGRAVITY_PROJECT_ID;
        }
        if (typeof args.model === 'string' && args.model) {
          body.model = args.model;
        }
        const res = await fetch(
          `http://${lsAddr}/product.v1.ConversationService/CreateConversation`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Connect-Protocol-Version': '1',
              'x-antigravity-csrf-token': csrf,
            },
            body: JSON.stringify(body),
          },
        );
        if (!res.ok) {
          const detail = await res.text();
          return okResult('dispatch failed', {
            dispatched: false,
            reason: `HTTP ${res.status}: ${detail.slice(0, 160)}`,
          });
        }
        const data = (await res.json()) as { conversation?: { id?: string } };
        return okResult('dispatched', {
          dispatched: true,
          conversationId: data.conversation?.id ?? null,
        });
      }

      case 'app_set_preferences': {
        const uiTheme =
          args.uiTheme === 'light' || args.uiTheme === 'dark' || args.uiTheme === 'auto'
            ? (args.uiTheme as UiThemeMode)
            : 'auto';
        const preferences = storage.setUiTheme(uiTheme);
        return okResult('preferences saved', {
          preferences,
          bootstrap: buildBootstrapPayload(),
        });
      }

      case 'app_save_template': {
        let referenceImageFile: string | undefined;
        if (typeof args.referenceImageDataUrl === 'string' && args.referenceImageDataUrl.startsWith('data:image/')) {
          referenceImageFile = storage.saveImageFromDataUrl(args.referenceImageDataUrl, 'tpl_ref');
        }
        const saved = storage.upsertTemplate({
          ...(args as Partial<CreationTemplate> & { name: string }),
          ...(referenceImageFile ? { referenceImageFile } : {}),
        });
        return okResult('template saved', {
          template: enrichTemplateForClient(saved),
          bootstrap: buildBootstrapPayload(),
        });
      }

      case 'app_delete_template': {
        storage.deleteTemplate(String(args.templateId || ''));
        return okResult('template deleted', buildBootstrapPayload() as unknown as Record<string, unknown>);
      }

      case 'app_complete_onboarding': {
        const completed = args.completed !== false;
        const preferredMode =
          typeof args.preferredMode === 'string'
            ? (args.preferredMode as WeChatAccount['mode'])
            : undefined;
        const onboarding = storage.setOnboarding(completed, preferredMode);
        return okResult('onboarding updated', {
          onboarding,
          bootstrap: buildBootstrapPayload(),
        });
      }

      case 'app_delete_character': {
        storage.deleteCharacterCard(String(args.characterId || ''));
        return okResult('character deleted', buildBootstrapPayload() as unknown as Record<string, unknown>);
      }

      case 'app_check_update': {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          const res = await fetch(`${REMOTE_PLUGIN_JSON_URL}?t=${Date.now()}`, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          clearTimeout(timer);
          if (!res.ok) {
            return okResult('check failed', {
              currentVersion: PLUGIN_VERSION,
              latestVersion: null,
              hasUpdate: false,
              repoUrl: REPO_URL,
              updateCommand: UPDATE_COMMAND,
              message: `暂无法获取远端版本（HTTP ${res.status}），可前往 GitHub 仓库查看。`,
            });
          }
          const remote = (await res.json()) as { version?: string };
          const latestVersion =
            typeof remote.version === 'string' ? remote.version.trim() : PLUGIN_VERSION;
          const hasUpdate = compareSemver(latestVersion, PLUGIN_VERSION) > 0;
          return okResult('checked', {
            currentVersion: PLUGIN_VERSION,
            latestVersion,
            hasUpdate,
            repoUrl: REPO_URL,
            updateCommand: UPDATE_COMMAND,
            message: hasUpdate
              ? `发现新版本 v${latestVersion}（当前 v${PLUGIN_VERSION}），可在源码目录运行更新命令升级。`
              : `当前已是最新版本 v${PLUGIN_VERSION}！`,
          });
        } catch (err) {
          return okResult('check failed', {
            currentVersion: PLUGIN_VERSION,
            latestVersion: null,
            hasUpdate: false,
            repoUrl: REPO_URL,
            updateCommand: UPDATE_COMMAND,
            message: `检查更新超时或网络不可达（${err instanceof Error ? err.message : String(err)}），可稍后重试或手动 git pull。`,
          });
        }
      }

      default:
        return errResult(`Unknown tool: ${name}`);
    }
  } catch (err) {
    return errResult(err instanceof Error ? err.message : String(err));
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('WeChat Studio MCP server fatal error:', err);
  process.exit(1);
});
