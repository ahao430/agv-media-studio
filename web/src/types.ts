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

export interface ClientAccount {
  id: string;
  name: string;
  platform: PlatformType;
  mode: AccountMode;
  appId?: string;
  hasSecret?: boolean;
  appSecretMasked?: string;
  apiProxyUrl?: string;
  hasProxyToken?: boolean;
  apiProxyTokenMasked?: string;
  authorDefault?: string;
  defaultThemeId?: string;
  defaultStyleId?: string;
  defaultCharacterId?: string;
  verified?: boolean;
  notes?: string;
  lastTestedAt?: string;
  lastTestOk?: boolean;
  lastTestMessage?: string;
  updatedAt: string;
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
  referencePreview: string | null;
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
}

export interface CharacterCard {
  id: string;
  name: string;
  role: string;
  appearanceAnchor: string;
  personality: string;
  referencePreview: string | null;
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
  headingStyle: string;
}

export interface ArticleImageSlot {
  slotIndex: number;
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
  status: 'draft' | 'generating' | 'ready' | 'synced' | 'published' | 'failed';
  images: ArticleImageSlot[];
  wechatDraftMediaId?: string;
  wechatPublishId?: string;
  lastSyncMessage?: string;
  lastSyncedAt?: string;
  updatedAt: string;
}

export interface ArticleSummary {
  id: string;
  title: string;
  author: string;
  digest: string;
  contentType: ContentType;
  templateId?: string;
  platform: PlatformType;
  tags?: string[];
  novelMeta?: NovelMeta;
  status: Article['status'];
  themeId: string;
  accountId?: string;
  styleId?: string;
  characterId?: string;
  imageCount: number;
  readyImageCount: number;
  wechatDraftMediaId?: string;
  lastSyncMessage?: string;
  updatedAt: string;
}

export interface ActiveArticlePayload {
  article: Article;
  previewHtml: string;
  imagePreviews: Record<number, string>;
  coverPreview: string | null;
}

export interface OnboardingState {
  completed: boolean;
  completedAt?: string;
  preferredMode?: AccountMode;
}

export interface UserPreferences {
  uiTheme: UiThemeMode;
}

export interface BootstrapPayload {
  version?: string;
  dataDir: string;
  serverCanCreateConversation?: boolean;
  onboarding?: OnboardingState;
  preferences?: UserPreferences;
  themes: WeChatTheme[];
  accounts: ClientAccount[];
  templates: CreationTemplate[];
  stylePresets: StylePreset[];
  characterCards: CharacterCard[];
  articles: ArticleSummary[];
  active: ActiveArticlePayload | null;
}
