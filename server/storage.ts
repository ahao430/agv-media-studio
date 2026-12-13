import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __storageFilename = fileURLToPath(import.meta.url);
const __storageDirname = path.dirname(__storageFilename);
import type {
  Article,
  ArticleImageSlot,
  CharacterCard,
  CreationTemplate,
  StudioDatabase,
  StylePreset,
  UiThemeMode,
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
    description: '柔和低对比度，适合小说连载与深度长文',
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
    description: '高对比极简排版，突出画面与留白',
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

function makeSvgRefCard(title: string, subtitle: string, bg1: string, bg2: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="180" rx="14" fill="url(#g)"/>
    <circle cx="272" cy="42" r="34" fill="${accent}" fill-opacity="0.22"/>
    <circle cx="52" cy="148" r="46" fill="${accent}" fill-opacity="0.16"/>
    <rect x="20" y="22" width="76" height="22" rx="11" fill="${accent}" fill-opacity="0.9"/>
    <text x="58" y="37" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#ffffff">视觉参考</text>
    <text x="20" y="102" font-family="sans-serif" font-size="19" font-weight="800" fill="#0f172a">${title}</text>
    <text x="20" y="128" font-family="sans-serif" font-size="12" fill="#334155">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
}

function makeSvgCharacterAvatar(
  name: string,
  role: string,
  bg1: string,
  bg2: string,
  accent: string,
  hair: string,
  outfit: string,
): string {
  const shortName = (name || '角色').slice(0, 6);
  const shortRole = (role || '主角').slice(0, 10);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="240" height="240" rx="20" fill="url(#cg)"/>
    <circle cx="196" cy="44" r="30" fill="${accent}" fill-opacity="0.18"/>
    <circle cx="42" cy="186" r="38" fill="${accent}" fill-opacity="0.14"/>
    <!-- Stylized anime bust silhouette -->
    <path d="M58 214 C62 162, 86 144, 120 144 C154 144, 178 162, 182 214 Z" fill="${outfit}"/>
    <path d="M104 146 L120 166 L136 146 Z" fill="#ffffff" fill-opacity="0.85"/>
    <circle cx="120" cy="96" r="42" fill="${hair}"/>
    <circle cx="120" cy="102" r="33" fill="#FFE8D6"/>
    <path d="M84 94 C88 60, 152 60, 156 94 C144 80, 130 76, 120 78 C108 76, 94 82, 84 94 Z" fill="${hair}"/>
    <circle cx="107" cy="104" r="4.2" fill="#1E293B"/>
    <circle cx="133" cy="104" r="4.2" fill="#1E293B"/>
    <circle cx="108.5" cy="102.5" r="1.4" fill="#FFFFFF"/>
    <circle cx="134.5" cy="102.5" r="1.4" fill="#FFFFFF"/>
    <path d="M114 117 Q120 123 126 117" stroke="#E07A5F" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <rect x="14" y="14" width="70" height="22" rx="11" fill="${accent}" fill-opacity="0.92"/>
    <text x="49" y="29" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#ffffff">角色设定</text>
    <rect x="14" y="182" width="212" height="44" rx="12" fill="#0F172A" fill-opacity="0.72"/>
    <text x="26" y="201" font-family="sans-serif" font-size="14" font-weight="800" fill="#FFFFFF">${shortName}</text>
    <text x="26" y="218" font-family="sans-serif" font-size="11" fill="#CBD5E1">${shortRole}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf-8').toString('base64')}`;
}

export function createDefaultCharacters(ts: string): CharacterCard[] {
  return [
    {
      id: 'char_yuzu',
      name: '柚子 (Yuzu)',
      role: 'AI 创作向导少女',
      appearanceAnchor:
        'A cheerful young anime girl with short warm chestnut bob hair, a small yellow hairclip on the left side, bright amber eyes, wearing a cream oversized knit cardigan over a mint collared shirt',
      personality: '好奇、温柔、擅长把复杂概念讲成轻松故事',
      referenceImageFile: 'char_yuzu.jpg',
      createdAt: ts,
    },
    {
      id: 'char_silver',
      name: '小银 (Silver)',
      role: '极客研究员',
      appearanceAnchor:
        'A sleek anime tech character with silver-white messy hair, round minimalist glasses, wearing a navy techwear hoodie with glowing emerald trim and holding a glowing tablet',
      personality: '理性、犀利、热衷硬核效率与未来科技',
      referenceImageFile: 'char_silver.jpg',
      createdAt: ts,
    },
    {
      id: 'char_orangecat',
      name: '橘猫·橘座',
      role: '干饭装无辜大师',
      appearanceAnchor:
        'A chubby adorable Japanese anime-style orange-and-white tabby kitten with big round glossy amber eyes, tiny pink nose, soft orange tiger stripes on forehead, wearing a mint-green collar with a small golden bell',
      personality: '贪吃、圆润、拆完家一脸无辜歪头杀',
      referenceImageFile: 'char_orangecat.jpg',
      createdAt: ts,
    },
    {
      id: 'char_cowcat',
      name: '奶牛猫·奥利奥',
      role: '傲娇拆家喵主子',
      appearanceAnchor:
        'A chubby expressive Japanese anime-style black-and-white cow cat (tuxedo cat with cute irregular black patches on white fur, black ears, pink nose, big bright emerald-amber eyes, wearing a red collar with a tiny golden bell)',
      personality: '神经质、傲娇、半夜跑酷冠军、偶尔突然撒娇',
      referenceImageFile: 'char_cowcat.jpg',
      createdAt: ts,
    },
    {
      id: 'char_shiba',
      name: '柴犬·阿柴',
      role: '治愈系微笑暖男',
      appearanceAnchor:
        'A fluffy cheerful Japanese anime-style orange-tan Shiba Inu dog with round white cheeks, cute dot eyebrows, perky triangular ears, big happy smile, wearing a green plaid bandana scarf around the neck',
      personality: '忠诚、乐观、表情包大户、出门拒绝回家',
      referenceImageFile: 'char_shiba.jpg',
      createdAt: ts,
    },
    {
      id: 'char_husky',
      name: '哈士奇·二哈',
      role: '戏精喜剧拆家王',
      appearanceAnchor:
        'A fluffy dramatic Japanese anime-style black-and-white Siberian Husky dog with striking bright ice-blue eyes, white facial mask, expressive comedic eyebrows, tongue sticking out in a derpy grin, wearing a cobalt-blue knit scarf',
      personality: '话痨、中二、吵架从没输过、脑回路清奇',
      referenceImageFile: 'char_husky.jpg',
      createdAt: ts,
    },
    {
      id: 'char_mochi',
      name: '团子 (Mochi)',
      role: '话痨橘白布偶猫',
      appearanceAnchor:
        'A chubby fluffy orange-and-white short-haired anime cat with big expressive golden eyes, wearing a tiny mint-green bowtie with a small golden bell around its neck',
      personality: '傲娇、嘴硬心软、喜欢趴在键盘旁边吐槽人类的治愈小猫',
      referenceImageFile: 'char_mochi.jpg',
      createdAt: ts,
    },
    {
      id: 'char_qinghe',
      name: '青禾 (Qinghe)',
      role: '新中式书院画师',
      appearanceAnchor:
        'An elegant young Chinese anime woman with long silky black hair tied in a low ponytail secured by a white jade bamboo-leaf hairpin, gentle dark eyes, wearing a modern moon-white cross-collar linen shirt with a celadon-green woven shawl',
      personality: '温润雅致、热爱读书饮茶与节气观察，文字自带松弛感',
      referenceImageFile: 'char_qinghe.jpg',
      createdAt: ts,
    },
    {
      id: 'char_kuro',
      name: '阿墨 (Kuro)',
      role: '深夜咖啡馆主理人',
      appearanceAnchor:
        'A calm friendly young anime man with slightly wavy dark espresso hair, thin tortoiseshell glasses, gentle warm smile, wearing a rolled-sleeve ivory Oxford shirt under a dark brown canvas barista apron',
      personality: '沉稳温和、善于倾听和拆解职场与生活困惑的咖啡师',
      referenceImageFile: 'char_kuro.jpg',
      createdAt: ts,
    },
    {
      id: 'char_nova',
      name: '诺瓦 (Nova)',
      role: '赛博领航员少女',
      appearanceAnchor:
        'A sharp futuristic anime girl with shoulder-length midnight-blue gradient hair, glowing cyan holographic visor goggles resting on her forehead, wearing a crisp white cropped techwear jacket with luminous teal zippers',
      personality: '果敢敏锐、痴迷前沿 AI 与科幻世界观的领航员',
      referenceImageFile: 'char_nova.jpg',
      createdAt: ts,
    },
    {
      id: 'char_tangerine',
      name: '小桔 (Tangerine)',
      role: '活力小红书手账博主',
      appearanceAnchor:
        'An energetic young anime girl with caramel-brown twin space buns, clear round frames glasses, wearing a sunny pastel-yellow sweatshirt with a cream canvas tote bag and a vintage instant camera strap',
      personality: '元气满满、细节控、擅长发现好物与城市宝藏角落',
      referenceImageFile: 'char_tangerine.jpg',
      createdAt: ts,
    },
    {
      id: 'char_linyuan',
      name: '林渊 (Linyuan)',
      role: '都市奇幻侦探',
      appearanceAnchor:
        'A sharp-eyed anime detective man with tousled black hair, cool slate-blue eyes, wearing a tailored charcoal-gray long trench coat over a dark turtleneck with a deep burgundy scarf',
      personality: '冷峻克制、观察入微，擅长在平凡都市表象下抽丝剥茧',
      referenceImageFile: 'char_linyuan.jpg',
      createdAt: ts,
    },
    {
      id: 'char_suyan',
      name: '苏砚 (Suyan)',
      role: '江湖游侠剑客',
      appearanceAnchor:
        'A graceful Chinese wuxia anime swordsman with long black hair tied high with a flowing slate ribbon, resolute dark eyes, wearing a fitted ink-blue cloud-patterned martial robe with a lightweight dark cloak and a bamboo-hilted sword at the waist',
      personality: '洒脱仗义、外冷内热，自带江湖豪情与少年侠气',
      referenceImageFile: 'char_suyan.jpg',
      createdAt: ts,
    },
    {
      id: 'char_pixel',
      name: '像素 (Pixel)',
      role: '桌面全息小机器人',
      appearanceAnchor:
        'A palm-sized adorable rounded cream-white desktop companion robot with a glossy dark visor screen displaying glowing mint pixel-art smiling eyes and a tiny luminous antenna on top of its head',
      personality: '呆萌靠谱、反应超快、擅长用直观比喻科普复杂工具',
      referenceImageFile: 'char_pixel.jpg',
      createdAt: ts,
    },
  ];
}

export function createDefaultTemplates(ts: string): CreationTemplate[] {
  return [
    {
      id: 'tpl_wechat_anime',
      name: '日系治愈动漫图文',
      contentType: 'article_illustrated',
      badge: '公众号爆款',
      description: '温和有共鸣的故事/科普长文 + 3 张新海诚/吉卜力质感动漫插画',
      writingPrompt:
        '写一篇适合移动端阅读的公众号深度图文：开头用生活化场景引入，分 3 个清晰小节，段距轻快，穿插 1-2 句金句引用块，每节搭配一个 [[IMAGE_N: 画面图注]] 槽位。',
      visualPrompt:
        'Japanese healing anime illustration, Makoto Shinkai and Studio Ghibli inspired warm sunlight, crisp clean lineart, soft pastel palette, expressive character, editorial composition, no text, no watermark',
      negativePrompt: 'text, watermark, blurry, lowres, extra fingers, cluttered background',
      aspectRatio: '16:9',
      coverAspectRatio: '21:9',
      defaultThemeId: 'anime-coral',
      defaultPlatform: 'wechat',
      recommendedImageCount: 3,
      referenceImageData: makeSvgRefCard('日系治愈动漫', '暖阳 · 清新线条 · 16:9', '#FFE4E6', '#FEF3C7', '#FF6B6B'),
      createdAt: ts,
    },
    {
      id: 'tpl_comic_4koma',
      name: '四格轻漫连载',
      contentType: 'comic',
      badge: '连载漫画',
      description: '标准日漫四格分镜脚本（禁止长图文散文）+ 角色外观锁定的全彩漫格 + 专属漫画气泡排版',
      writingPrompt:
        '按标准四格/多格日漫分镜脚本创作，严格禁止写成散文或长图文段落！结构要求：\n1. 每格用二级标题「## 第1格｜起：小标题」「## 第2格｜承：小标题」「## 第3格｜转：小标题」「## 第4格｜合：小标题」开头；\n2. 标题后紧跟一行图片槽位 [[IMAGE_N: 景别+角色表情动作+背景氛围]]（N=1..4）；\n3. 图片下方只写精炼漫画脚本文案：\n   - 旁白用引用行：> **旁白**：不超过25字的场景交代或吐槽\n   - 对话用列表行：- **角色名**：「简短口语台词，有停顿与反差梗」\n   - 可选拟声词：- **拟声词**：啪！/ 叮——\n4. 全篇结尾可加一行 > **下集预告**：一句话悬念彩蛋。',
      visualPrompt:
        'Full-color Japanese 4-koma slice-of-life manga panel, crisp clean black ink outlines, vivid studio cel-shading, expressive anime facial acting and comedic timing, dynamic manga emotion cues (sparkles, sweatdrop, subtle speedlines), clean full-bleed comic panel framing, strictly NO text, NO speech bubbles, NO letters, NO watermark',
      negativePrompt:
        'text, letters, kanji, chinese characters, speech bubble, comic caption, dialogue box, watermark, blurry, bad hands, extra fingers, split panel, collage',
      aspectRatio: '4:3',
      coverAspectRatio: '21:9',
      defaultThemeId: 'anime-coral',
      defaultPlatform: 'wechat',
      recommendedImageCount: 4,
      referenceImageData: makeSvgRefCard('四格轻漫连载', '起承转合 · 漫画分镜气泡', '#FCE7F3', '#E0E7FF', '#EC4899'),
      createdAt: ts,
    },
    {
      id: 'tpl_novel_fantasy',
      name: '轻小说 / 都市奇幻连载',
      contentType: 'novel',
      badge: '小说创作',
      description: '强画面感与悬念钩子的连载小说章节（约 2000 字）+ 关键场景插画',
      writingPrompt:
        '以网文/轻小说笔法创作本章正文：注重环境氛围、人物微表情与自然对话，节奏张弛有度，章末留下强悬念钩子；在情绪高潮处插入 1-2 个 [[IMAGE_N: 章节插画]] 槽位，并在末尾附 80 字「本章摘要」方便续写下一章。',
      visualPrompt:
        'Japanese light novel cover and chapter illustration, dramatic cinematic anime lighting, rich atmospheric depth, detailed character portrait in scene, painterly cel-shading, no text, no watermark',
      negativePrompt: 'text, watermark, chibi, lowres, bad anatomy, flat lighting',
      aspectRatio: '16:9',
      coverAspectRatio: '3:4',
      defaultThemeId: 'warm-paper',
      defaultPlatform: 'wechat',
      recommendedImageCount: 2,
      referenceImageData: makeSvgRefCard('轻小说章节', '强氛围 · 悬念钩子 · 书卷风', '#FEF3C7', '#FFEDD5', '#B45309'),
      createdAt: ts,
    },
    {
      id: 'tpl_xhs_cards',
      name: '小红书爆款图文笔记',
      contentType: 'xiaohongshu',
      badge: '小红书',
      description: '高点击率标题 + 轻快 Emoji 分点正文 + 3:4 竖版高颜值插画 + 热门标签',
      writingPrompt:
        '按小红书爆款笔记结构创作：标题包含强情绪或数字收益（<=20字）；正文短句分段、适度使用 Emoji 和清单符号，信息密度高且真诚口语化；配 3-4 张 3:4 竖版插图槽位 [[IMAGE_N: 画面说明]]；结尾提供 5-8 个精准 #话题标签。',
      visualPrompt:
        'Aesthetic Xiaohongshu lifestyle anime editorial illustration, trendy cozy pastel palette, clean minimal composition, eye-catching focal subject, vertical 3:4 poster aesthetic, no text, no watermark',
      negativePrompt: 'text, watermark, dark muddy colors, cluttered layout, lowres',
      aspectRatio: '3:4',
      coverAspectRatio: '3:4',
      defaultThemeId: 'anime-coral',
      defaultPlatform: 'xiaohongshu',
      recommendedImageCount: 3,
      referenceImageData: makeSvgRefCard('小红书图文笔记', '3:4 竖版高颜值 · 话题标签', '#FFE4E6', '#F3E8FF', '#FF2442'),
      createdAt: ts,
    },
    {
      id: 'tpl_video_short',
      name: '60 秒动漫解说短视频脚本',
      contentType: 'video_script',
      badge: '短视频/漫剧',
      description: '黄金 3 秒钩子 + 分镜表（景别/画面/口播台词/BGM）+ 关键帧预览图',
      writingPrompt:
        '创作一份 60 秒短视频/漫剧分镜脚本：先给 3 秒吸睛开场，再按【镜头 1~5】列出时间段、景别、画面动作、口播台词与音效建议，并为前 3 个核心镜头配置 [[IMAGE_N: 关键帧描述]] 预览图槽位。',
      visualPrompt:
        'Cinematic anime storyboard keyframe, dynamic camera angle, vibrant rim lighting, high-energy futuristic studio or scenic backdrop, 16:9 widescreen film look, no text, no subtitles, no watermark',
      negativePrompt: 'text, subtitles, watermark, static boring pose, blurry',
      aspectRatio: '16:9',
      coverAspectRatio: '16:9',
      defaultThemeId: 'tech-cobalt',
      defaultPlatform: 'douyin',
      recommendedImageCount: 3,
      referenceImageData: makeSvgRefCard('短视频分镜脚本', '黄金 3 秒 · 关键帧 16:9', '#DBEAFE', '#E0E7FF', '#2563EB'),
      createdAt: ts,
    },
    {
      id: 'tpl_article_pure',
      name: '深度科技 / 商业长文专栏',
      contentType: 'article',
      badge: '纯文字专栏',
      description: '逻辑严密、观点犀利的纯文字深度文章，无需配图干扰阅读',
      writingPrompt:
        '写一篇结构严谨的深度专栏长文：提出反常识核心论点，使用「背景现状 → 核心拆解 → 实操方法论 → 结语思考」四段式结构，善用小标题、编号清单与对比总结，无需插入图片槽位。',
      visualPrompt:
        'Minimalist modern editorial cover art, clean geometric abstract shapes, deep cobalt and slate palette, subtle paper grain, no text, no watermark',
      negativePrompt: 'text, watermark, cluttered, noisy',
      aspectRatio: '16:9',
      coverAspectRatio: '21:9',
      defaultThemeId: 'minimal-ink',
      defaultPlatform: 'wechat',
      recommendedImageCount: 0,
      referenceImageData: makeSvgRefCard('深度长文专栏', '极简墨韵 · 高信息密度', '#F1F5F9', '#E2E8F0', '#111827'),
      createdAt: ts,
    },
  ];
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function createInitialDatabase(): StudioDatabase {
  const ts = nowIso();
  return {
    version: 2,
    onboarding: {
      completed: false,
    },
    preferences: {
      uiTheme: 'auto',
    },
    accounts: [
      {
        id: 'acc_default_wechat',
        name: '微信公众号（免配置空间）',
        platform: 'wechat',
        mode: 'manual',
        authorDefault: 'Media Studio',
        defaultThemeId: 'anime-coral',
        defaultStyleId: 'style_healing_anime',
        defaultCharacterId: 'char_yuzu',
        verified: false,
        notes: '无需配置 AppID，随时一键复制微信内联富文本，也可切换为 API 直连或浏览器桥接。',
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: 'acc_default_xhs',
        name: '小红书创作号（浏览器桥接）',
        platform: 'xiaohongshu',
        mode: 'browser_bridge',
        authorDefault: '柚子的漫记',
        defaultThemeId: 'anime-coral',
        defaultStyleId: 'style_healing_anime',
        defaultCharacterId: 'char_yuzu',
        verified: false,
        notes: '支持一键复制小红书正文+热门标签，或一键唤起浏览器自动填入 creator.xiaohongshu.com 草稿。',
        createdAt: ts,
        updatedAt: ts,
      },
    ],
    templates: createDefaultTemplates(ts),
    stylePresets: [
      {
        id: 'style_healing_anime',
        name: '日系治愈动漫',
        category: '动漫插画',
        description: '新海诚/吉卜力质感，柔和自然光影与温暖色调',
        positivePrompt:
          'Japanese healing anime illustration, Makoto Shinkai and Studio Ghibli inspired lighting, clean crisp lineart, warm sunlight, soft pastel atmosphere, expressive character, no text, no watermark',
        negativePrompt: 'text, watermark, blurry, lowres, distorted hands, extra fingers',
        aspectRatio: '16:9',
        coverAspectRatio: '21:9',
        createdAt: ts,
      },
      {
        id: 'style_cyber_anime',
        name: '赛博霓虹线条',
        category: '科技动漫',
        description: '高对比霓虹光影与利落赛博线条，适合 AI 与科幻题材',
        positivePrompt:
          'Modern cyberpunk anime key visual, sharp clean cel-shading, glowing cyan and magenta rim lighting, cinematic composition, ultra clean illustration, no text, no watermark',
        negativePrompt: 'text, watermark, muddy colors, lowres, deformed anatomy',
        aspectRatio: '16:9',
        coverAspectRatio: '21:9',
        createdAt: ts,
      },
      {
        id: 'style_flat_editorial',
        name: '杂志扁平插画',
        category: '信息图文',
        description: '现代扁平矢量插画，耐看专业，适合小红书干货卡与专栏',
        positivePrompt:
          'Modern editorial flat vector illustration, clean geometric shapes, subtle paper grain texture, harmonious warm coral and cobalt palette, minimalist storytelling composition, no text, no watermark',
        negativePrompt: 'photorealistic, text, watermark, messy lines',
        aspectRatio: '3:4',
        coverAspectRatio: '3:4',
        createdAt: ts,
      },
    ],
    characterCards: createDefaultCharacters(ts),
    articles: [
      {
        id: 'art_welcome_demo',
        title: '用 Antigravity 打造全媒体 AI 创作工作台（公众号 + 小红书 + 小说）',
        author: 'Media Studio',
        digest: '0 Token 本地管理、合规直调 Antigravity 模型与内置生图：支持图文、漫画、小说、小红书笔记与短视频脚本。',
        topic: 'Antigravity 全媒体 AI 创作工作台上手指南',
        contentType: 'article_illustrated',
        templateId: 'tpl_wechat_anime',
        platform: 'wechat',
        tags: ['AI创作', 'Antigravity', '效率工具', '自媒体'],
        accountId: 'acc_default_wechat',
        themeId: 'anime-coral',
        styleId: 'style_healing_anime',
        characterId: 'char_yuzu',
        includeAiBadge: true,
        status: 'draft',
        markdown: `欢迎来到全新的 **Media Studio（全媒体 AI 创作工作台）**！

在左侧选择你的创作类型（图文配插画、多格漫画、小说创作、纯文字长文、小红书图文、短视频脚本），点选一套自带提示词和参考图的预设模板，即可一键直调 Antigravity 完成全链路创作。

[[IMAGE_1: 柚子在阳光工作室里切换公众号、小红书与小说创作模式]]

## 核心升级亮点

- **6 种创作形态**：写公众号长文、画四格连载漫画、写长篇小说续写章节、发小红书 3:4 笔记、出短视频分镜脚本，一站搞定。
- **自带参考图的预设模板**：不再从零憋提示词，选模板即锁定文风与画风。
- **多渠道无缝发布**：微信公众号支持 API 直连 / 浏览器桥接 / 一键复制；小红书支持 3:4 预览、自动话题标签与浏览器桥接发布。`,
        images: [
          {
            slotIndex: 0,
            label: '封面图',
            caption: '阳光工作室里的全媒体创作桌面',
            prompt:
              'Japanese healing anime illustration, warm sunlight, cheerful young anime girl with short chestnut bob hair and yellow hairclip working at a clean modern desk, wide banner composition, no text, no watermark',
          },
          {
            slotIndex: 1,
            label: '插图 1',
            caption: '柚子在阳光工作室里切换公众号、小红书与小说创作模式',
            prompt:
              'Japanese healing anime illustration, cheerful young anime girl with short chestnut bob hair and yellow hairclip, cream knit cardigan, smiling by a sunlit window desk with storyboards and tablet, 16:9, no text, no watermark',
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
      let dirty = false;
      const ts = nowIso();

      if (!parsed.onboarding) {
        parsed.onboarding = { completed: false };
        dirty = true;
      }
      if (!parsed.preferences) {
        parsed.preferences = { uiTheme: 'auto' };
        dirty = true;
      }
      if (!parsed.accounts) {
        parsed.accounts = [];
        dirty = true;
      }
      for (const acc of parsed.accounts) {
        if (!acc.platform) {
          acc.platform = 'wechat';
          dirty = true;
        }
      }
      if (!parsed.accounts.some((a) => a.platform === 'xiaohongshu')) {
        parsed.accounts.push({
          id: 'acc_default_xhs',
          name: '小红书创作号（浏览器桥接）',
          platform: 'xiaohongshu',
          mode: 'browser_bridge',
          authorDefault: 'Media Studio',
          defaultThemeId: 'anime-coral',
          createdAt: ts,
          updatedAt: ts,
        });
        dirty = true;
      }
      if (!parsed.templates || parsed.templates.length === 0) {
        parsed.templates = createDefaultTemplates(ts);
        dirty = true;
      } else {
        // Auto-upgrade legacy unmodified comic template prompt to structured panel script format
        const defaultComic = createDefaultTemplates(ts).find((t) => t.id === 'tpl_comic_4koma');
        const existingComic = parsed.templates.find((t) => t.id === 'tpl_comic_4koma');
        if (
          defaultComic &&
          existingComic &&
          existingComic.writingPrompt.includes('每一格写清楚【旁白/台词】与【镜头动作】')
        ) {
          existingComic.description = defaultComic.description;
          existingComic.writingPrompt = defaultComic.writingPrompt;
          existingComic.visualPrompt = defaultComic.visualPrompt;
          existingComic.negativePrompt = defaultComic.negativePrompt;
          dirty = true;
        }
      }
      if (!parsed.stylePresets) {
        parsed.stylePresets = [];
        dirty = true;
      }
      if (!parsed.characterCards || parsed.characterCards.length === 0) {
        parsed.characterCards = createDefaultCharacters(ts);
        dirty = true;
      } else {
        const defaults = createDefaultCharacters(ts);
        // Upgrade built-in characters to bundled real AI portraits if user hasn't uploaded a custom one
        for (const defChar of defaults) {
          const existing = parsed.characterCards.find((c) => c.id === defChar.id);
          if (!existing) {
            parsed.characterCards.push(defChar);
            dirty = true;
          } else if (defChar.referenceImageFile && !existing.referenceImageFile) {
            existing.referenceImageFile = defChar.referenceImageFile;
            dirty = true;
          }
        }
        for (const c of parsed.characterCards) {
          if (!c.referenceImageData && !c.referenceImageFile) {
            c.referenceImageData = makeSvgCharacterAvatar(
              c.name,
              c.role,
              '#F3E8FF',
              '#FCE7F3',
              '#7C3AED',
              '#334155',
              '#4F46E5',
            );
            dirty = true;
          }
        }
      }
      if (!parsed.articles) {
        parsed.articles = [];
        dirty = true;
      }
      for (const art of parsed.articles) {
        if (!art.contentType) {
          art.contentType = 'article_illustrated';
          dirty = true;
        }
        if (!art.platform) {
          art.platform = 'wechat';
          dirty = true;
        }
      }
      if (dirty) {
        parsed.version = 2;
        this.writeDb(parsed);
      }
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
    const mediaCandidate = path.join(this.mediaDir, safe);
    if (fs.existsSync(mediaCandidate)) {
      return mediaCandidate;
    }
    const bundledCandidates = [
      path.resolve(__storageDirname, '../../assets/characters', safe),
      path.resolve(__storageDirname, '../../plugin/assets/characters', safe),
    ];
    for (const candidate of bundledCandidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return mediaCandidate;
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
            : ext === '.svg'
              ? 'image/svg+xml'
              : 'image/png';
    const buf = fs.readFileSync(full);
    return `data:${mime};base64,${buf.toString('base64')}`;
  }

  public getTheme(themeId?: string): WeChatTheme {
    return WECHAT_THEMES.find((t) => t.id === themeId) ?? WECHAT_THEMES[0];
  }

  public setUiTheme(uiTheme: UiThemeMode) {
    const db = this.readDb();
    db.preferences = { ...(db.preferences ?? { uiTheme: 'auto' }), uiTheme };
    this.writeDb(db);
    return db.preferences;
  }

  public setOnboarding(completed: boolean, preferredMode?: WeChatAccount['mode']) {
    const db = this.readDb();
    db.onboarding = {
      completed,
      completedAt: completed ? nowIso() : undefined,
      preferredMode: preferredMode ?? db.onboarding?.preferredMode,
    };
    this.writeDb(db);
    return db.onboarding;
  }

  public upsertTemplate(input: Partial<CreationTemplate> & { name: string }): CreationTemplate {
    const db = this.readDb();
    const ts = nowIso();
    const idx = input.id ? db.templates.findIndex((t) => t.id === input.id) : -1;
    if (idx >= 0) {
      const updated: CreationTemplate = {
        ...db.templates[idx],
        ...input,
        id: db.templates[idx].id,
      };
      db.templates[idx] = updated;
      this.writeDb(db);
      return updated;
    }
    const created: CreationTemplate = {
      id: input.id || createId('tpl'),
      name: input.name,
      contentType: input.contentType || 'article_illustrated',
      badge: input.badge || '自定义模板',
      description: input.description || '',
      writingPrompt: input.writingPrompt || '',
      visualPrompt: input.visualPrompt || '',
      negativePrompt: input.negativePrompt || 'text, watermark, blurry, lowres',
      aspectRatio: input.aspectRatio || '16:9',
      coverAspectRatio: input.coverAspectRatio || '21:9',
      defaultThemeId: input.defaultThemeId || 'anime-coral',
      defaultPlatform: input.defaultPlatform || 'wechat',
      recommendedImageCount: input.recommendedImageCount ?? 3,
      referenceImageData:
        input.referenceImageData ||
        makeSvgRefCard(input.name.slice(0, 10), input.badge || '自定义参考', '#E0E7FF', '#F3E8FF', '#6366F1'),
      referenceImageFile: input.referenceImageFile,
      createdAt: ts,
    };
    db.templates.unshift(created);
    this.writeDb(db);
    return created;
  }

  public deleteTemplate(id: string): boolean {
    const db = this.readDb();
    const before = db.templates.length;
    db.templates = db.templates.filter((t) => t.id !== id);
    if (db.templates.length === before) return false;
    this.writeDb(db);
    return true;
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
      platform: input.platform || 'wechat',
      mode: input.mode || (input.platform === 'wechat' ? 'direct_api' : 'browser_bridge'),
      appId: input.appId,
      appSecret: input.appSecret,
      apiProxyUrl: input.apiProxyUrl,
      apiProxyToken: input.apiProxyToken,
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
      referenceImageData:
        input.referenceImageData ||
        makeSvgCharacterAvatar(
          input.name,
          input.role || '主角',
          '#F3E8FF',
          '#FCE7F3',
          '#7C3AED',
          '#334155',
          '#4F46E5',
        ),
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
      title: input.title || '未命名作品',
      author: input.author || defaultAccount?.authorDefault || 'Media Studio',
      digest: input.digest || '',
      markdown: input.markdown || '',
      topic: input.topic,
      contentType: input.contentType || 'article_illustrated',
      templateId: input.templateId || db.templates[0]?.id,
      platform: input.platform || defaultAccount?.platform || 'wechat',
      tags: input.tags || [],
      novelMeta: input.novelMeta,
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
        label: meta?.label || (slotIndex === 0 ? '封面图' : `插图 ${slotIndex}`),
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

  public deleteArticle(id: string): boolean {
    const db = this.readDb();
    const before = db.articles.length;
    db.articles = db.articles.filter((a) => a.id !== id);
    if (db.articles.length === before) return false;
    this.writeDb(db);
    return true;
  }
}
