export type PlatformType = 'wechat' | 'xiaohongshu' | 'douyin' | 'bilibili' | 'zhihu' | 'generic';

export type AccountMode = 'manual' | 'direct_api' | 'browser_bridge' | 'third_party';

export type ContentType =
  | 'article_illustrated'
  | 'comic'
  | 'novel'
  | 'article'
  | 'xiaohongshu'
  | 'video_script';

export type UiThemeMode = 'auto' | 'light' | 'dark';

export interface WeChatAccount {
  id: string;
  name: string;
  platform: PlatformType;
  mode: AccountMode;
  appId?: string;
  appSecret?: string;
  apiProxyUrl?: string;
  apiProxyToken?: string;
  authorDefault?: string;
  defaultThemeId?: string;
  defaultStyleId?: string;
  defaultCharacterId?: string;
  verified?: boolean;
  notes?: string;
  lastTestedAt?: string;
  lastTestOk?: boolean;
  lastTestMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StylePreset {
  id: string;
  name: string;
  category: string;
  description: string;
  positivePrompt: string;
  negativePrompt: string;
  aspectRatio: string;
  coverAspectRatio: string;
  createdAt: string;
}

export interface CreationTemplate {
  id: string;
  name: string;
  contentType: ContentType;
  badge: string;
  description: string;
  writingPrompt: string;
  visualPrompt: string;
  negativePrompt: string;
  aspectRatio: string;
  coverAspectRatio: string;
  defaultThemeId: string;
  defaultPlatform: PlatformType;
  recommendedImageCount: number;
  /** Built-in SVG data URL or filename stored in <dataDir>/media/ */
  referenceImageData?: string;
  referenceImageFile?: string;
  createdAt: string;
}

export interface CharacterCard {
  id: string;
  name: string;
  role: string;
  appearanceAnchor: string;
  personality: string;
  /** Built-in SVG portrait data URL or custom reference image filename in <dataDir>/media/ */
  referenceImageData?: string;
  referenceImageFile?: string;
  createdAt: string;
}

export interface ArticleImageSlot {
  slotIndex: number; // 0 = cover, 1..N = inline / comic panel / storyboard keyframe
  label: string;
  caption: string;
  prompt: string;
  localFile?: string;
  wechatUrl?: string;
  wechatMediaId?: string;
  updatedAt?: string;
}

export interface NovelMeta {
  seriesTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  worldBible?: string;
  previousSummary?: string;
}

export type ArticleStatus =
  | 'draft'
  | 'generating'
  | 'ready'
  | 'synced'
  | 'published'
  | 'failed';

export interface Article {
  id: string;
  title: string;
  author: string;
  digest: string;
  markdown: string;
  topic?: string;
  contentType: ContentType;
  templateId?: string;
  platform: PlatformType;
  tags?: string[];
  novelMeta?: NovelMeta;
  accountId?: string;
  themeId: string;
  styleId?: string;
  characterId?: string;
  includeAiBadge: boolean;
  status: ArticleStatus;
  images: ArticleImageSlot[];
  wechatDraftMediaId?: string;
  wechatPublishId?: string;
  lastSyncMessage?: string;
  lastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeChatTheme {
  id: string;
  name: string;
  description: string;
  accent: string;
  accentSoft: string;
  textColor: string;
  mutedColor: string;
  bgColor: string;
  quoteBg: string;
  codeBg: string;
  codeColor: string;
  borderColor: string;
  headingStyle: 'bar' | 'underline' | 'pill' | 'minimal';
}

export interface OnboardingState {
  completed: boolean;
  completedAt?: string;
  preferredMode?: AccountMode;
}

export interface UserPreferences {
  uiTheme: UiThemeMode;
}

export interface StudioDatabase {
  version: number;
  onboarding?: OnboardingState;
  preferences?: UserPreferences;
  accounts: WeChatAccount[];
  templates: CreationTemplate[];
  stylePresets: StylePreset[];
  characterCards: CharacterCard[];
  articles: Article[];
}
