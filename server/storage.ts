import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Article,
  ArticleImageSlot,
  CharacterCard,
  StudioDatabase,
  StylePreset,
  WeChatAccount,
  WeChatTheme,
} from './types.js';

export const WECHAT_THEMES: WeChatTheme[] = [
  {
    id: 'anime-coral',
    name: '动漫珊瑚粉',
    description: '温暖明快，适合二次元、轻科普与故事图文',
    accent: '#FF6B6B',
    accentSoft: '#FFF1F0',
    textColor: '#2B2D42',
    mutedColor: '#6C757D',
    bgColor: '#FFFFFF',
    quoteBg: '#FFF7F6',
    codeBg: '#2B2D42',
    codeColor: '#F8F9FA',
    borderColor: '#FFD6D6',
    headingStyle: 'pill',
  },
  {
    id: 'wechat-classic',
    name: '微信翡翠绿',
    description: '原生微信公众号阅读质感，耐看百搭',
    accent: '#07C160',
    accentSoft: '#ECFDF3',
    textColor: '#222222',
    mutedColor: '#767676',
    bgColor: '#FFFFFF',
    quoteBg: '#F6FBF8',
    codeBg: '#1E293B',
    codeColor: '#E2E8F0',
    borderColor: '#C6F0D8',
    headingStyle: 'bar',
  },
  {
    id: 'tech-cobalt',
    name: '极客科技蓝',
    description: '清晰利落，适合 AI、技术解析与产品评测',
    accent: '#2563EB',
    accentSoft: '#EFF6FF',
    textColor: '#1E293B',
    mutedColor: '#64748B',
    bgColor: '#FFFFFF',
    quoteBg: '#F4F8FF',
    codeBg: '#0F172A',
    codeColor: '#E2E8F0',
    borderColor: '#BFDBFE',
    headingStyle: 'bar',
  },
  {
    id: 'warm-paper',
    name: '暖纸书卷',
    description: '柔和低对比度，适合深度长文与随笔连载',
    accent: '#B45309',
    accentSoft: '#FEF3C7',
    textColor: '#3B2F2F',
    mutedColor: '#78685B',
    bgColor: '#FFFDF9',
    quoteBg: '#FDF6E9',
    codeBg: '#292524',
    codeColor: '#F5F5F4',
    borderColor: '#FDE68A',
    headingStyle: 'underline',
  },
  {
    id: 'minimal-ink',
    name: '极简墨韵',
    description: '高对比极简排版，突出动漫画面与留白',
    accent: '#111827',
    accentSoft: '#F3F4F6',
    textColor: '#1F2937',
    mutedColor: '#6B7280',
    bgColor: '#FFFFFF',
    quoteBg: '#F9FAFB',
    codeBg: '#111827',
    codeColor: '#F9FAFB',
    borderColor: '#E5E7EB',
    headingStyle: 'minimal',
  },
];

function nowIso(): string {
  return new Date().toISOString();
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function createInitialDatabase(): StudioDatabase {
  const ts = nowIso();
  return {
    version: 1,
    onboarding: {
      completed: false,
    },
    accounts: [
      {
        id: 'acc_default_manual',
        name: '默认创作空间（免配置）',
        mode: 'manual',
        authorDefault: 'WeChat Studio',
        defaultThemeId: 'anime-coral',
        defaultStyleId: 'style_healing_anime',
        defaultCharacterId: 'char_yuzu',
        verified: false,
        notes: '无需配置 AppID，随时一键复制微信内联富文本或导出图文包，也支持切换为浏览器桥接或 API 直连。',
        createdAt: ts,
        updatedAt: ts,
      },
    ],
    stylePresets: [
      {
        id: 'style_healing_anime',
        name: '日系治愈动漫',
        category: '动漫插画',
        description: '新海诚/吉卜力质感，柔和自然光影与温暖色调，非常适合公众号故事与科普配图',
        positivePrompt:
          'Japanese healing anime illustration, Makoto Shinkai and Studio Ghibli inspired lighting, clean crisp lineart, warm sunlight, soft pastel atmosphere, expressive character, high detail editorial illustration, no text, no watermark',
        negativePrompt: 'text, watermark, blurry, lowres, distorted hands, extra fingers, cluttered background, logo',
        aspectRatio: '16:9',
        coverAspectRatio: '21:9',
        createdAt: ts,
      },
      {
        id: 'style_cyber_anime',
        name: '赛博霓虹线条',
        category: '科技动漫',
        description: '高对比霓虹光影与利落赛博线条，适合 AI 前沿、极客工具与未来趋势文章',
        positivePrompt:
          'Modern cyberpunk anime key visual, sharp clean cel-shading, glowing cyan and magenta rim lighting, futuristic studio desk with holographic displays, cinematic composition, ultra clean illustration, no text, no watermark',
        negativePrompt: 'text, watermark, muddy colors, lowres, deformed anatomy, noisy artifacts',
        aspectRatio: '16:9',
        coverAspectRatio: '21:9',
        createdAt: ts,
      },
      {
        id: 'style_flat_editorial',
        name: '杂志扁平插画',
        category: '信息图文',
        description: 'Notion/纽约客风格现代扁平矢量插画，信息密度友好、耐看专业',
        positivePrompt:
          'Modern editorial flat vector illustration, clean geometric shapes, subtle paper grain texture, harmonious warm coral and cobalt palette, minimalist storytelling composition, no text, no watermark',
        negativePrompt: 'photorealistic, text, watermark, messy lines, dark muddy shadows',
        aspectRatio: '16:9',
        coverAspectRatio: '21:9',
        createdAt: ts,
      },
      {
        id: 'style_4koma_comic',
        name: '轻漫分镜四格',
        category: '连载漫画',
        description: '明快日漫轻喜剧风格，适合职场趣事、产品吐槽与角色对话',
        positivePrompt:
          'Clean Japanese slice-of-life manga illustration in full color, expressive chibi-leaning anime proportions, clear clean ink lines, bright cheerful studio colors, clean white margin framing, no speech bubble text, no watermark',
        negativePrompt: 'text, letters, kanji, speech bubbles with text, watermark, blurry, bad hands',
        aspectRatio: '4:3',
        coverAspectRatio: '21:9',
        createdAt: ts,
      },
    ],
    characterCards: [
      {
        id: 'char_yuzu',
        name: '柚子 (Yuzu)',
        role: 'AI 创作向导少女',
        appearanceAnchor:
          'A cheerful young anime girl with short warm chestnut bob hair, a small yellow hairclip on the left side, bright amber eyes, wearing a cream oversized knit cardigan over a mint collared shirt',
        personality: '好奇、温柔、擅长把复杂概念讲成轻松故事',
        createdAt: ts,
      },
      {
        id: 'char_silver',
        name: '小银 (Silver)',
        role: '极客猫耳研究员',
        appearanceAnchor:
          'A sleek anime tech mascot character with silver-white messy hair, round minimalist glasses, wearing a navy techwear hoodie with glowing emerald trim and holding a glowing tablet',
        personality: '理性、犀利、热衷硬核效率与 AI 工具拆解',
        createdAt: ts,
      },
    ],
    articles: [
      {
        id: 'art_welcome_demo',
        title: '用 Antigravity 打造你的全自动微信公众号动漫工作台',
        author: 'WeChat Studio',
        digest: '零反代风险、0 Token 本地管理：一键生成动漫图文、实时手机端排版预览、无缝同步微信草稿箱。',
        topic: 'Antigravity 微信公众号动漫工作台上手指南',
        accountId: 'acc_default_manual',
        themeId: 'anime-coral',
        styleId: 'style_healing_anime',
        characterId: 'char_yuzu',
        includeAiBadge: true,
        status: 'draft',
        markdown: `你是不是也经历过这样的公众号日更焦虑：选题想半天、配图到处找还怕侵权、排版调格式耗掉一小时？

今天我们把整个创作流搬进了 **Antigravity 原生插件工作台**——管理与预览完全在本地运行（0 Token 消耗），只有真正需要创作时才一键唤醒 Antigravity 模型与内置生图能力。

[[IMAGE_1: 柚子在阳光洒满的桌前，打开笔记本一键生成动漫插画与公众号排版]]

## 一、为什么选择原生工作台？

1. **合规直连模型**：直接通过 Antigravity 官方 MCP App 能力派发任务，不需要任何外部反代或中转。
2. **角色与画风锚定**：内置「风格模板」与「角色设定卡」，保证同一篇甚至整个连载系列的动漫主角画风稳定。
3. **微信内联 CSS 实时预览**：右侧改完 Markdown，中间的手机模拟器即时渲染微信合规样式，所见即所得。

> 提示：点击左侧「一键 AI 生成文章 + 动漫插画」，可以立刻体验从选题到配图的全自动闭环！

## 二、三种接入方式，怎么顺手怎么来

- **免配置立即可用**：点一下「复制微信富文本」，去公众号后台 \`Cmd+V\` 粘贴即可保留全部样式。
- **API 直连全自动**：已认证号填入 AppID/AppSecret，自动转存图片至微信素材库并推送草稿箱。
- **浏览器桥接**：个人未认证号一键唤起 Antigravity 浏览器，自动填入公众号后台草稿。`,
        images: [
          {
            slotIndex: 0,
            label: '封面图 (2.35:1)',
            caption: '阳光工作室里的动漫创作桌面',
            prompt:
              'Japanese healing anime illustration, Makoto Shinkai inspired warm sunlight, A cheerful young anime girl with short warm chestnut bob hair, small yellow hairclip, cream knit cardigan, working happily at a tidy desk with floating anime storyboards and glowing green chat bubbles, wide 21:9 banner composition, no text, no watermark',
          },
          {
            slotIndex: 1,
            label: '插图 1',
            caption: '柚子在阳光洒满的桌前，打开笔记本一键生成动漫插画与公众号排版',
            prompt:
              'Japanese healing anime illustration, A cheerful young anime girl with short warm chestnut bob hair, small yellow hairclip, cream knit cardigan over mint collared shirt, sitting by a sunlit window desk with a laptop showing colorful comic panels, warm cozy atmosphere, 16:9 composition, no text, no watermark',
          },
        ],
        createdAt: ts,
        updatedAt: ts,
      },
    ],
  };
}

export class StudioStorage {
  public readonly dataDir: string;
  public readonly dbPath: string;
  public readonly mediaDir: string;
  public readonly exportsDir: string;

  constructor(dataDir: string) {
    this.dataDir = path.resolve(dataDir);
    this.dbPath = path.join(this.dataDir, 'studio-db.json');
    this.mediaDir = path.join(this.dataDir, 'media');
    this.exportsDir = path.join(this.dataDir, 'exports');
    fs.mkdirSync(this.mediaDir, { recursive: true });
    fs.mkdirSync(this.exportsDir, { recursive: true });
    if (!fs.existsSync(this.dbPath)) {
      this.writeDb(createInitialDatabase());
    }
  }

  public readDb(): StudioDatabase {
    try {
      const raw = fs.readFileSync(this.dbPath, 'utf-8');
      const parsed = JSON.parse(raw) as StudioDatabase;
      if (!parsed.onboarding) parsed.onboarding = { completed: false };
      if (!parsed.accounts) parsed.accounts = [];
      if (!parsed.stylePresets) parsed.stylePresets = [];
      if (!parsed.characterCards) parsed.characterCards = [];
      if (!parsed.articles) parsed.articles = [];
      return parsed;
    } catch {
      const fresh = createInitialDatabase();
      this.writeDb(fresh);
      return fresh;
    }
  }

  public writeDb(db: StudioDatabase): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmp = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmp, this.dbPath);
  }

  public getMediaPath(filename: string): string {
    const safe = path.basename(filename);
    return path.join(this.mediaDir, safe);
  }

  public saveImageFromFile(sourcePath: string, hintPrefix: string): string {
    const resolved = path.resolve(sourcePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Image file not found: ${resolved}`);
    }
    const ext = path.extname(resolved).toLowerCase() || '.png';
    const filename = `${hintPrefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}${ext}`;
    const target = this.getMediaPath(filename);
    fs.copyFileSync(resolved, target);
    return filename;
  }

  public saveImageFromDataUrl(dataUrl: string, hintPrefix: string): string {
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) {
      throw new Error('Invalid image data URL');
    }
    const mime = match[1];
    const ext =
      mime === 'image/jpeg' || mime === 'image/jpg'
        ? '.jpg'
        : mime === 'image/webp'
          ? '.webp'
          : mime === 'image/gif'
            ? '.gif'
            : '.png';
    const filename = `${hintPrefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}${ext}`;
    const target = this.getMediaPath(filename);
    fs.writeFileSync(target, Buffer.from(match[2], 'base64'));
    return filename;
  }

  public readImageAsDataUrl(filename?: string): string | undefined {
    if (!filename) return undefined;
    const full = this.getMediaPath(filename);
    if (!fs.existsSync(full)) return undefined;
    const ext = path.extname(full).toLowerCase();
    const mime =
      ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : 'image/png';
    const buf = fs.readFileSync(full);
    return `data:${mime};base64,${buf.toString('base64')}`;
  }

  public getTheme(themeId?: string): WeChatTheme {
    return WECHAT_THEMES.find((t) => t.id === themeId) ?? WECHAT_THEMES[0];
  }

  public upsertAccount(input: Partial<WeChatAccount> & { name: string }): WeChatAccount {
    const db = this.readDb();
    const ts = nowIso();
    const idx = input.id ? db.accounts.findIndex((a) => a.id === input.id) : -1;
    if (idx >= 0) {
      const updated: WeChatAccount = {
        ...db.accounts[idx],
        ...input,
        id: db.accounts[idx].id,
        updatedAt: ts,
      };
      db.accounts[idx] = updated;
      this.writeDb(db);
      return updated;
    }
    const created: WeChatAccount = {
      id: input.id || createId('acc'),
      name: input.name,
      mode: input.mode || 'direct_api',
      appId: input.appId,
      appSecret: input.appSecret,
      authorDefault: input.authorDefault || input.name,
      defaultThemeId: input.defaultThemeId || 'anime-coral',
      defaultStyleId: input.defaultStyleId || db.stylePresets[0]?.id,
      defaultCharacterId: input.defaultCharacterId || db.characterCards[0]?.id,
      verified: input.verified ?? false,
      notes: input.notes,
      createdAt: ts,
      updatedAt: ts,
    };
    db.accounts.unshift(created);
    this.writeDb(db);
    return created;
  }

  public deleteAccount(id: string): boolean {
    const db = this.readDb();
    const before = db.accounts.length;
    db.accounts = db.accounts.filter((a) => a.id !== id);
    if (db.accounts.length === before) return false;
    this.writeDb(db);
    return true;
  }

  public upsertStylePreset(input: Partial<StylePreset> & { name: string }): StylePreset {
    const db = this.readDb();
    const ts = nowIso();
    const idx = input.id ? db.stylePresets.findIndex((s) => s.id === input.id) : -1;
    if (idx >= 0) {
      const updated: StylePreset = { ...db.stylePresets[idx], ...input, id: db.stylePresets[idx].id };
      db.stylePresets[idx] = updated;
      this.writeDb(db);
      return updated;
    }
    const created: StylePreset = {
      id: input.id || createId('style'),
      name: input.name,
      category: input.category || '动漫插画',
      description: input.description || '',
      positivePrompt: input.positivePrompt || '',
      negativePrompt: input.negativePrompt || 'text, watermark, blurry, lowres',
      aspectRatio: input.aspectRatio || '16:9',
      coverAspectRatio: input.coverAspectRatio || '21:9',
      createdAt: ts,
    };
    db.stylePresets.unshift(created);
    this.writeDb(db);
    return created;
  }

  public deleteStylePreset(id: string): boolean {
    const db = this.readDb();
    const before = db.stylePresets.length;
    db.stylePresets = db.stylePresets.filter((s) => s.id !== id);
    if (db.stylePresets.length === before) return false;
    this.writeDb(db);
    return true;
  }

  public upsertCharacterCard(input: Partial<CharacterCard> & { name: string }): CharacterCard {
    const db = this.readDb();
    const ts = nowIso();
    const idx = input.id ? db.characterCards.findIndex((c) => c.id === input.id) : -1;
    if (idx >= 0) {
      const updated: CharacterCard = {
        ...db.characterCards[idx],
        ...input,
        id: db.characterCards[idx].id,
      };
      db.characterCards[idx] = updated;
      this.writeDb(db);
      return updated;
    }
    const created: CharacterCard = {
      id: input.id || createId('char'),
      name: input.name,
      role: input.role || '主角',
      appearanceAnchor: input.appearanceAnchor || '',
      personality: input.personality || '',
      referenceImageFile: input.referenceImageFile,
      createdAt: ts,
    };
    db.characterCards.unshift(created);
    this.writeDb(db);
    return created;
  }

  public deleteCharacterCard(id: string): boolean {
    const db = this.readDb();
    const before = db.characterCards.length;
    db.characterCards = db.characterCards.filter((c) => c.id !== id);
    if (db.characterCards.length === before) return false;
    this.writeDb(db);
    return true;
  }

  public upsertArticle(input: Partial<Article>): Article {
    const db = this.readDb();
    const ts = nowIso();
    const idx = input.id ? db.articles.findIndex((a) => a.id === input.id) : -1;
    if (idx >= 0) {
      const existing = db.articles[idx];
      const updated: Article = {
        ...existing,
        ...input,
        id: existing.id,
        images: input.images ?? existing.images,
        updatedAt: ts,
      };
      db.articles[idx] = updated;
      this.writeDb(db);
      return updated;
    }
    const defaultAccount = db.accounts[0];
    const created: Article = {
      id: input.id || createId('art'),
      title: input.title || '未命名公众号文章',
      author: input.author || defaultAccount?.authorDefault || 'WeChat Studio',
      digest: input.digest || '',
      markdown: input.markdown || '',
      topic: input.topic,
      accountId: input.accountId || defaultAccount?.id,
      themeId: input.themeId || defaultAccount?.defaultThemeId || 'anime-coral',
      styleId: input.styleId || defaultAccount?.defaultStyleId || db.stylePresets[0]?.id,
      characterId: input.characterId || defaultAccount?.defaultCharacterId || db.characterCards[0]?.id,
      includeAiBadge: input.includeAiBadge ?? true,
      status: input.status || 'draft',
      images: input.images || [],
      createdAt: ts,
      updatedAt: ts,
    };
    db.articles.unshift(created);
    this.writeDb(db);
    return created;
  }

  public attachImageToArticle(
    articleId: string,
    slotIndex: number,
    localFile: string,
    meta?: { caption?: string; prompt?: string; label?: string },
  ): Article {
    const db = this.readDb();
    const idx = db.articles.findIndex((a) => a.id === articleId);
    if (idx < 0) {
      throw new Error(`Article not found: ${articleId}`);
    }
    const article = db.articles[idx];
    const ts = nowIso();
    const slotIdx = article.images.findIndex((s) => s.slotIndex === slotIndex);
    if (slotIdx >= 0) {
      const prev = article.images[slotIdx];
      article.images[slotIdx] = {
        ...prev,
        localFile,
        caption: meta?.caption ?? prev.caption,
        prompt: meta?.prompt ?? prev.prompt,
        label: meta?.label ?? prev.label,
        wechatUrl: undefined,
        wechatMediaId: undefined,
        updatedAt: ts,
      };
    } else {
      const newSlot: ArticleImageSlot = {
        slotIndex,
        label: meta?.label || (slotIndex === 0 ? '封面图 (2.35:1)' : `插图 ${slotIndex}`),
        caption: meta?.caption || '',
        prompt: meta?.prompt || '',
        localFile,
        updatedAt: ts,
      };
      article.images.push(newSlot);
      article.images.sort((a, b) => a.slotIndex - b.slotIndex);
    }
    if (article.status === 'generating') {
      const allReady = article.images.every((img) => Boolean(img.localFile));
      if (allReady) article.status = 'ready';
    }
    article.updatedAt = ts;
    db.articles[idx] = article;
    this.writeDb(db);
    return article;
  }

  public setOnboarding(completed: boolean, preferredMode?: WeChatAccount['mode']): StudioDatabase['onboarding'] {
    const db = this.readDb();
    db.onboarding = {
      completed,
      completedAt: completed ? nowIso() : undefined,
      preferredMode: preferredMode ?? db.onboarding?.preferredMode,
    };
    this.writeDb(db);
    return db.onboarding;
  }

  public deleteArticle(id: string): boolean {
    const db = this.readDb();
    const before = db.articles.length;
    db.articles = db.articles.filter((a) => a.id !== id);
    if (db.articles.length === before) return false;
    this.writeDb(db);
    return true;
  }
}
