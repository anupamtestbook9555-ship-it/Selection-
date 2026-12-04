export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY';

export type ArenaTab = 'hub' | 'focus' | 'vocab' | 'raids' | 'stats' | 'shop' | 'vault';

export type ThemePresetId =
  | 'liquid-frost'
  | 'warm-daylight'
  | 'midnight-aurora'
  | 'deep-focus'
  | 'pitch-black'
  | 'emerald-canopy'
  | 'monsoon-mist'
  | 'cosmic-nebula'
  | 'zen-terracotta';

export type ThemeSubMode = 'original' | 'light' | 'dark';

export interface AlarmAlert {
  id: string;
  kind: 'FOCUS_TIMER' | 'LEISURE_PASS';
  title: string;
  subtitle: string;
  triggeredAtMs: number;
}

export type SubjectId = 'quant' | 'vocab' | 'grammar' | 'english' | 'ga' | 'reasoning';

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  shortName: string;
  color: string;
  glow: string;
  softBg: string;
  examples: string;
}

export const SUBJECTS: Record<SubjectId, SubjectMeta> = {
  quant: {
    id: 'quant',
    name: 'Quantitative Aptitude',
    shortName: 'Quant',
    color: '#2563EB',
    glow: 'rgba(37, 99, 235, 0.35)',
    softBg: 'rgba(37, 99, 235, 0.14)',
    examples: 'Simplification, DI, Number Series, Arithmetic',
  },
  vocab: {
    id: 'vocab',
    name: 'Vocabulary',
    shortName: 'Vocab',
    color: '#7C3AED',
    glow: 'rgba(124, 58, 237, 0.35)',
    softBg: 'rgba(124, 58, 237, 0.14)',
    examples: 'Hindu Editorial words, Roots, Phrasal Verbs, Day 0-30 SRS',
  },
  grammar: {
    id: 'grammar',
    name: 'Grammar',
    shortName: 'Grammar',
    color: '#10B981',
    glow: 'rgba(16, 185, 129, 0.35)',
    softBg: 'rgba(16, 185, 129, 0.14)',
    examples: 'Subject-Verb Agreement, Conditionals, Error Spotting',
  },
  english: {
    id: 'english',
    name: 'English (RC & Verbal)',
    shortName: 'English RC',
    color: '#06B6D4',
    glow: 'rgba(6, 182, 212, 0.35)',
    softBg: 'rgba(6, 182, 212, 0.14)',
    examples: 'Editorial Reading, RC Passages, Para Jumbles, Cloze',
  },
  ga: {
    id: 'ga',
    name: 'General Awareness (GA)',
    shortName: 'GA & Banking',
    color: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.35)',
    softBg: 'rgba(245, 158, 11, 0.14)',
    examples: 'Current Affairs, RBI Circulars, Static GK, Capsules',
  },
  reasoning: {
    id: 'reasoning',
    name: 'Reasoning & Computer',
    shortName: 'Reasoning',
    color: '#F43F5E',
    glow: 'rgba(244, 63, 94, 0.35)',
    softBg: 'rgba(244, 63, 94, 0.14)',
    examples: 'Floor Puzzles, Seating, Syllogisms, Computer Aptitude',
  },
};

export const SUBJECT_LIST: SubjectMeta[] = [
  SUBJECTS.quant,
  SUBJECTS.vocab,
  SUBJECTS.grammar,
  SUBJECTS.english,
  SUBJECTS.ga,
  SUBJECTS.reasoning,
];

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  mode: 'Light' | 'Dark' | 'True Black';
  description: string;
  previewBg: string;
  previewAccent: string;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'liquid-frost',
    name: 'Liquid Frost',
    mode: 'Light',
    description: 'Porcelain mist canvas & crisp frosted white glass',
    previewBg: '#F4F7FB',
    previewAccent: '#2563EB',
  },
  {
    id: 'warm-daylight',
    name: 'Warm Study Daylight',
    mode: 'Light',
    description: 'Soft ivory parchment & reduced blue-light glare',
    previewBg: '#FAF6F0',
    previewAccent: '#D97706',
  },
  {
    id: 'midnight-aurora',
    name: 'Midnight Aurora',
    mode: 'Dark',
    description: 'Deep obsidian navy with emerald & violet aurora',
    previewBg: '#070B19',
    previewAccent: '#10B981',
  },
  {
    id: 'deep-focus',
    name: 'Deep Focus Slate',
    mode: 'Dark',
    description: 'Neutral charcoal slate for timed speed drills',
    previewBg: '#111318',
    previewAccent: '#60A5FA',
  },
  {
    id: 'pitch-black',
    name: 'Pitch Black OLED',
    mode: 'True Black',
    description: 'Pure #000000 zero-emission OLED & crisp specular rims',
    previewBg: '#000000',
    previewAccent: '#F59E0B',
  },
  {
    id: 'emerald-canopy',
    name: 'Emerald Canopy',
    mode: 'Dark',
    description: 'Deep rainforest moss, leaf-tinted glass & glowing fireflies',
    previewBg: '#06140E',
    previewAccent: '#10B981',
  },
  {
    id: 'monsoon-mist',
    name: 'Monsoon Mist',
    mode: 'Dark',
    description: 'Slate-indigo rain glass & luminous cyan rim highlights',
    previewBg: '#090D16',
    previewAccent: '#06B6D4',
  },
  {
    id: 'cosmic-nebula',
    name: 'Cosmic Nebula',
    mode: 'Dark',
    description: 'Deep space obsidian with ultraviolet & supernova rose glow',
    previewBg: '#030308',
    previewAccent: '#EC4899',
  },
  {
    id: 'zen-terracotta',
    name: 'Zen Terracotta',
    mode: 'Dark',
    description: 'Warm dusk canvas with smoked-amber glass & copper borders',
    previewBg: '#18110C',
    previewAccent: '#D97706',
  },
];

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  mobileNumber?: string;
  photoUrl?: string;
  targetExam: string;
  scBalance: number;
  lifetimeScEarned?: number;
  lifetimeScSpent?: number;
  totalXp: number;
  rankTitle: string;
  streakDays: number;
  streakShields: number;
  comboCount: number;
  lastComboAt: number;
  completedHabitIdsToday?: string[];
  dailyAllClearDate: string;
  alarmEnabled?: boolean;
  themePreset: ThemePresetId;
  themeSubMode?: ThemeSubMode;
}

export interface Habit {
  id: string;
  uid: string;
  title: string;
  subjectId: SubjectId;
  topic: string;
  scReward: number;
  frequency: 'daily' | 'weekly';
  isDeleted: boolean;
  deletedAt: number;
}

export interface HabitLog {
  id: string;
  uid: string;
  habitId: string;
  dateKey: string;
  scAwarded: number;
  completedAtMs: number;
}

export interface ScLedgerEntry {
  id: string;
  uid: string;
  type: 'EARN' | 'SPEND' | 'REVOKE';
  source: string;
  amount: number;
  refId: string;
  note: string;
  createdAtMs: number;
}

export interface VocabWord {
  id: string;
  uid: string;
  word: string;
  phonetic: string;
  hindi: string;
  english: string;
  example: string;
  pos: string;
  synonyms: string;
  antonyms: string;
  mnemonic: string;
  examTag: string;
  stage: number; // 0, 1, 3, 7, 14, 30
  nextReview: string; // YYYY-MM-DD
  lastRewardCycle: string; // YYYY-MM-DD
  isDeleted: boolean;
  deletedAt: number;
}

export type SyllabusStatus = 'Not Started' | 'In Progress' | 'Practiced' | 'Revised';
export type SyllabusPriority = 'High' | 'Medium' | 'Low';

export interface SyllabusTopic {
  id: string;
  uid: string;
  subjectId: SubjectId;
  chapter: string;
  status: SyllabusStatus;
  priority: SyllabusPriority;
  targetDate: string;
  isDeleted: boolean;
  deletedAt: number;
}

export interface MockTestRecord {
  id: string;
  uid: string;
  testType: 'SECTIONAL' | 'FULL_MOCK';
  mockTier: 'SECTIONAL' | 'PRELIMS' | 'MAINS';
  examTitle: string;
  examCategory?: string;
  topicTag?: string;
  subjectId: string;
  score: number;
  maxScore: number;
  accuracy: number;
  percentile: number;
  scEarned: number;
  takenAtMs: number;
}

export type ShopCategory = 'REELS' | 'GAMING' | 'MOVIE' | 'BREAK' | 'SHIELD';

export interface ShopCatalogItem {
  id: string;
  category: ShopCategory;
  tierName: string;
  label: string;
  durationMinutes: number;
  scCost: number;
  description: string;
}

export interface ShopPass {
  id: string;
  uid: string;
  category: ShopCategory;
  label: string;
  durationMinutes: number;
  scCost: number;
  status: 'INVENTORY' | 'ACTIVE' | 'CONSUMED';
  activatedAt: number;
  expiresAt: number;
  purchasedAtMs: number;
}

export interface BossQuestState {
  id: string;
  title: string;
  description: string;
  vocabTarget: number;
  habitTarget: number;
  bonusSc: number;
  claimedDate: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}
