export type AccountMode = 'manual' | 'direct_api' | 'browser_bridge' | 'third_party';

export interface WeChatAccount {
  id: string;
  name: string;
  mode: AccountMode;
  appId?: string;
  appSecret?: string;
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

export interface CharacterCard {
  id: string;
  name: string;
  role: string;
  appearanceAnchor: string;
  personality: string;
  referenceImageFile?: string;
  createdAt: string;
}

export interface ArticleImageSlot {
  slotIndex: number; // 0 = cover, 1..N = inline images
  label: string;
  caption: string;
  prompt: string;
  localFile?: string; // filename stored under <dataDir>/media/
  wechatUrl?: string; // mmbiz.qpic.cn URL after uploadimg
  wechatMediaId?: string; // permanent thumb media_id for slot 0
  updatedAt?: string;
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

export interface StudioDatabase {
  version: number;
  onboarding?: OnboardingState;
  accounts: WeChatAccount[];
  stylePresets: StylePreset[];
  characterCards: CharacterCard[];
  articles: Article[];
}
