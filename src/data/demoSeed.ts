import {
  Habit,
  HabitLog,
  MockTestRecord,
  ScLedgerEntry,
  ShopCatalogItem,
  ShopPass,
  SubjectId,
  SyllabusPriority,
  SyllabusStatus,
  SyllabusTopic,
  UserProfile,
  VocabWord,
} from '../types/game';

export const SRS_STAGES = [0, 1, 3, 7, 14, 30] as const;

export const RANK_TIERS = [
  { title: 'Prelims Rookie', minXp: 0 },
  { title: 'Speed Math Contender', minXp: 500 },
  { title: 'Mains Strategist', minXp: 1500 },
  { title: 'Interview Finalist', minXp: 3500 },
  { title: 'PO / RBI Grade B Select', minXp: 7500 },
] as const;

export function getRankForXp(totalXp: number): {
  title: string;
  currentMin: number;
  nextMin: number | null;
  progressPct: number;
} {
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (totalXp >= RANK_TIERS[i].minXp) idx = i;
  }
  const current = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] ?? null;
  if (!next) {
    return { title: current.title, currentMin: current.minXp, nextMin: null, progressPct: 100 };
  }
  const span = next.minXp - current.minXp;
  const pct = Math.min(100, Math.max(0, Math.round(((totalXp - current.minXp) / span) * 100)));
  return { title: current.title, currentMin: current.minXp, nextMin: next.minXp, progressPct: pct };
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return getTodayKey(dt);
}

export const SHOP_CATALOG: ShopCatalogItem[] = [
  {
    id: 'reels-10',
    category: 'REELS',
    tierName: 'Micro-Break Tier',
    label: '10m Instagram / YT Reels',
    durationMinutes: 10,
    scCost: 30,
    description: 'Quick 10-minute short-form feed pass.',
  },
  {
    id: 'reels-20',
    category: 'REELS',
    tierName: 'Standard Tier',
    label: '20m Instagram / YT Reels',
    durationMinutes: 20,
    scCost: 55,
    description: 'Standard 20-minute reels break after mock review.',
  },
  {
    id: 'reels-30',
    category: 'REELS',
    tierName: 'Deep Leisure Tier',
    label: '30m Instagram / YT Reels',
    durationMinutes: 30,
    scCost: 80,
    description: 'Extended 30-minute reels pass.',
  },
  {
    id: 'gaming-20',
    category: 'GAMING',
    tierName: 'Micro-Break Tier',
    label: '20m Gaming Session',
    durationMinutes: 20,
    scCost: 60,
    description: 'Fast 20-minute match or arcade run.',
  },
  {
    id: 'gaming-45',
    category: 'GAMING',
    tierName: 'Standard Tier',
    label: '45m Gaming Session',
    durationMinutes: 45,
    scCost: 120,
    description: 'Full 45-minute competitive gaming window.',
  },
  {
    id: 'gaming-90',
    category: 'GAMING',
    tierName: 'Deep Leisure Tier',
    label: '90m Gaming Session',
    durationMinutes: 90,
    scCost: 220,
    description: 'Deep 90-minute campaign session.',
  },
  {
    id: 'movie-45',
    category: 'MOVIE',
    tierName: 'Micro-Break Tier',
    label: '1 Episode (45m)',
    durationMinutes: 45,
    scCost: 110,
    description: 'Guilt-free single web-series episode.',
  },
  {
    id: 'movie-150',
    category: 'MOVIE',
    tierName: 'Standard Tier',
    label: 'Full Movie (2.5h)',
    durationMinutes: 150,
    scCost: 300,
    description: 'Complete feature film pass.',
  },
  {
    id: 'movie-360',
    category: 'MOVIE',
    tierName: 'Deep Leisure Tier',
    label: 'Weekend Binge Pass',
    durationMinutes: 360,
    scCost: 500,
    description: '6-hour weekend cinema pass.',
  },
  {
    id: 'break-30',
    category: 'BREAK',
    tierName: 'Micro-Break Tier',
    label: '30m Power Nap',
    durationMinutes: 30,
    scCost: 40,
    description: 'Recharge memory consolidation with a 30m nap.',
  },
  {
    id: 'break-180',
    category: 'BREAK',
    tierName: 'Standard Tier',
    label: 'Evening Outing',
    durationMinutes: 180,
    scCost: 180,
    description: '3-hour guilt-free coffee or outing.',
  },
  {
    id: 'break-360',
    category: 'BREAK',
    tierName: 'Deep Leisure Tier',
    label: 'Half-Day Rest Pass',
    durationMinutes: 360,
    scCost: 400,
    description: 'Half-day complete mental recovery.',
  },
  {
    id: 'streak-shield',
    category: 'SHIELD',
    tierName: 'RPG Armor',
    label: 'Streak Freeze Shield',
    durationMinutes: 0,
    scCost: 120,
    description: 'Automatically protects your active study streak if you miss a day.',
  },
];

export function createFreshUserData(
  uid = 'fresh-aspirant',
  overrides?: Partial<UserProfile>
) {
  const profile: UserProfile = {
    uid,
    displayName: overrides?.displayName || 'Banking Aspirant',
    email: overrides?.email || '',
    mobileNumber: overrides?.mobileNumber || '',
    photoUrl: overrides?.photoUrl || '',
    targetExam: overrides?.targetExam || 'IBPS PO & SBI PO 2026',
    scBalance: 0,
    lifetimeScEarned: 0,
    lifetimeScSpent: 0,
    totalXp: 0,
    rankTitle: 'Prelims Rookie',
    streakDays: 0,
    streakShields: 0,
    comboCount: 0,
    lastComboAt: 0,
    completedHabitIdsToday: [],
    dailyAllClearDate: '',
    alarmEnabled: overrides?.alarmEnabled ?? true,
    themePreset: overrides?.themePreset || 'midnight-aurora',
    themeSubMode: overrides?.themeSubMode || 'original',
  };

  return {
    profile,
    habits: [] as Habit[],
    habitLogs: [] as HabitLog[],
    vocab: [] as VocabWord[],
    syllabus: [] as SyllabusTopic[],
    tests: [] as MockTestRecord[],
    scLedger: [] as ScLedgerEntry[],
    shopPasses: [] as ShopPass[],
  };
}

export function createDemoSeedData(uid = 'demo-aspirant') {
  const today = getTodayKey();
  const yesterday = addDaysToKey(today, -1);

  const profile: UserProfile = {
    uid,
    displayName: 'Aarav Sharma',
    email: 'demo.aspirant@horney4selection.app',
    mobileNumber: '+91 98765 43210',
    photoUrl: '',
    targetExam: 'IBPS PO & SBI PO 2026',
    scBalance: 340,
    lifetimeScEarned: 726,
    lifetimeScSpent: 95,
    totalXp: 1680,
    rankTitle: 'Mains Strategist',
    streakDays: 9,
    streakShields: 1,
    comboCount: 1,
    lastComboAt: Date.now() - 1000 * 60 * 15,
    completedHabitIdsToday: ['h-vocab-hindu'],
    dailyAllClearDate: '',
    alarmEnabled: true,
    themePreset: 'midnight-aurora',
    themeSubMode: 'original',
  };

  const habits: Habit[] = [
    {
      id: 'h-quant-di',
      uid,
      title: '2 Mains Data Interpretation (DI) Sets',
      subjectId: 'quant',
      topic: 'Caselet & Missing DI',
      scReward: 25,
      frequency: 'daily',
      isDeleted: false,
      deletedAt: 0,
    },
    {
      id: 'h-vocab-hindu',
      uid,
      title: 'The Hindu Editorial 15 Vocab Words',
      subjectId: 'vocab',
      topic: 'Editorial & Roots',
      scReward: 15,
      frequency: 'daily',
      isDeleted: false,
      deletedAt: 0,
    },
    {
      id: 'h-grammar-err',
      uid,
      title: '30 Error Spotting & Conditional Drills',
      subjectId: 'grammar',
      topic: 'Subject-Verb & Tense',
      scReward: 15,
      frequency: 'daily',
      isDeleted: false,
      deletedAt: 0,
    },
    {
      id: 'h-english-rc',
      uid,
      title: '2 Economy Reading Comprehensions',
      subjectId: 'english',
      topic: 'Inference & Tone RC',
      scReward: 20,
      frequency: 'daily',
      isDeleted: false,
      deletedAt: 0,
    },
    {
      id: 'h-ga-rbi',
      uid,
      title: 'Daily Current Affairs & RBI Circulars',
      subjectId: 'ga',
      topic: 'Monetary Policy & Banking',
      scReward: 15,
      frequency: 'daily',
      isDeleted: false,
      deletedAt: 0,
    },
    {
      id: 'h-reason-puz',
      uid,
      title: '4 Floor/Box & Circular Seating Puzzles',
      subjectId: 'reasoning',
      topic: 'High-Level Mains Puzzles',
      scReward: 25,
      frequency: 'daily',
      isDeleted: false,
      deletedAt: 0,
    },
  ];

  const dayMinus1 = addDaysToKey(today, -1);
  const dayMinus2 = addDaysToKey(today, -2);
  const dayMinus3 = addDaysToKey(today, -3);
  const dayMinus4 = addDaysToKey(today, -4);
  const dayMinus5 = addDaysToKey(today, -5);
  const dayMinus6 = addDaysToKey(today, -6);

  const habitLogs: HabitLog[] = [
    {
      id: `${dayMinus6}_h-quant-di`,
      uid,
      habitId: 'h-quant-di',
      dateKey: dayMinus6,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 6,
    },
    {
      id: `${dayMinus6}_h-vocab-hindu`,
      uid,
      habitId: 'h-vocab-hindu',
      dateKey: dayMinus6,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 6,
    },
    {
      id: `${dayMinus6}_h-reason-puz`,
      uid,
      habitId: 'h-reason-puz',
      dateKey: dayMinus6,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 6,
    },
    {
      id: `${dayMinus5}_h-quant-di`,
      uid,
      habitId: 'h-quant-di',
      dateKey: dayMinus5,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 5,
    },
    {
      id: `${dayMinus5}_h-vocab-hindu`,
      uid,
      habitId: 'h-vocab-hindu',
      dateKey: dayMinus5,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 5,
    },
    {
      id: `${dayMinus5}_h-grammar-err`,
      uid,
      habitId: 'h-grammar-err',
      dateKey: dayMinus5,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 5,
    },
    {
      id: `${dayMinus5}_h-english-rc`,
      uid,
      habitId: 'h-english-rc',
      dateKey: dayMinus5,
      scAwarded: 20,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 5,
    },
    {
      id: `${dayMinus4}_h-quant-di`,
      uid,
      habitId: 'h-quant-di',
      dateKey: dayMinus4,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 4,
    },
    {
      id: `${dayMinus4}_h-vocab-hindu`,
      uid,
      habitId: 'h-vocab-hindu',
      dateKey: dayMinus4,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 4,
    },
    {
      id: `${dayMinus4}_h-ga-rbi`,
      uid,
      habitId: 'h-ga-rbi',
      dateKey: dayMinus4,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 4,
    },
    {
      id: `${dayMinus3}_h-quant-di`,
      uid,
      habitId: 'h-quant-di',
      dateKey: dayMinus3,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 3,
    },
    {
      id: `${dayMinus3}_h-vocab-hindu`,
      uid,
      habitId: 'h-vocab-hindu',
      dateKey: dayMinus3,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 3,
    },
    {
      id: `${dayMinus3}_h-grammar-err`,
      uid,
      habitId: 'h-grammar-err',
      dateKey: dayMinus3,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 3,
    },
    {
      id: `${dayMinus3}_h-english-rc`,
      uid,
      habitId: 'h-english-rc',
      dateKey: dayMinus3,
      scAwarded: 20,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 3,
    },
    {
      id: `${dayMinus3}_h-ga-rbi`,
      uid,
      habitId: 'h-ga-rbi',
      dateKey: dayMinus3,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 3,
    },
    {
      id: `${dayMinus3}_h-reason-puz`,
      uid,
      habitId: 'h-reason-puz',
      dateKey: dayMinus3,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 3,
    },
    {
      id: `${dayMinus2}_h-quant-di`,
      uid,
      habitId: 'h-quant-di',
      dateKey: dayMinus2,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 2,
    },
    {
      id: `${dayMinus2}_h-reason-puz`,
      uid,
      habitId: 'h-reason-puz',
      dateKey: dayMinus2,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 2,
    },
    {
      id: `${dayMinus2}_h-ga-rbi`,
      uid,
      habitId: 'h-ga-rbi',
      dateKey: dayMinus2,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 2,
    },
    {
      id: `${dayMinus2}_h-english-rc`,
      uid,
      habitId: 'h-english-rc',
      dateKey: dayMinus2,
      scAwarded: 20,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24 * 2,
    },
    {
      id: `${dayMinus1}_h-quant-di`,
      uid,
      habitId: 'h-quant-di',
      dateKey: dayMinus1,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: `${dayMinus1}_h-vocab-hindu`,
      uid,
      habitId: 'h-vocab-hindu',
      dateKey: dayMinus1,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: `${dayMinus1}_h-grammar-err`,
      uid,
      habitId: 'h-grammar-err',
      dateKey: dayMinus1,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: `${dayMinus1}_h-ga-rbi`,
      uid,
      habitId: 'h-ga-rbi',
      dateKey: dayMinus1,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: `${dayMinus1}_h-reason-puz`,
      uid,
      habitId: 'h-reason-puz',
      dateKey: dayMinus1,
      scAwarded: 25,
      completedAtMs: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: `${today}_h-vocab-hindu`,
      uid,
      habitId: 'h-vocab-hindu',
      dateKey: today,
      scAwarded: 15,
      completedAtMs: Date.now() - 1000 * 60 * 30,
    },
  ];

  const rawWords: Array<Omit<VocabWord, 'id' | 'uid' | 'isDeleted' | 'deletedAt'>> = [
    {
      word: 'Ephemeral',
      phonetic: '/ɪˈfem.ər.əl/',
      hindi: 'क्षणिक / अल्पकालिक',
      english: 'Lasting for a very short period of time.',
      example: 'The post-policy rally in mid-cap banking stocks proved ephemeral.',
      pos: 'Adjective',
      synonyms: 'Transient, Fleeting, Evanescent',
      antonyms: 'Permanent, Eternal, Perpetual',
      mnemonic: 'E-funeral lasts only a short time.',
      examTag: 'The Hindu Editorial',
      stage: 0,
      nextReview: today,
      lastRewardCycle: '',
    },
    {
      word: 'Pragmatic',
      phonetic: '/præɡˈmæt.ɪk/',
      hindi: 'व्यावहारिक / यथार्थवादी',
      english: 'Dealing with things sensibly and realistically rather than theoretically.',
      example: 'The RBI adopted a pragmatic stance on liquidity calibration.',
      pos: 'Adjective',
      synonyms: 'Practical, Sensible, Realistic',
      antonyms: 'Idealistic, Impractical, Quixotic',
      mnemonic: 'Practical + Magic = getting real things done.',
      examTag: 'SBI PO Prelims',
      stage: 0,
      nextReview: today,
      lastRewardCycle: '',
    },
    {
      word: 'Mitigate',
      phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
      hindi: 'कम करना / शांत करना',
      english: 'To make something less severe, harmful, or painful.',
      example: 'Diversified credit portfolios help banks mitigate default risk.',
      pos: 'Verb',
      synonyms: 'Alleviate, Assuage, Lessen',
      antonyms: 'Aggravate, Intensify, Exacerbate',
      mnemonic: 'Mitti (mud) at the gate softens the impact.',
      examTag: 'IBPS PO Mains',
      stage: 1,
      nextReview: today,
      lastRewardCycle: yesterday,
    },
    {
      word: 'Ubiquitous',
      phonetic: '/juːˈbɪk.wɪ.təs/',
      hindi: 'सर्वव्यापी',
      english: 'Present, appearing, or found everywhere.',
      example: 'UPI QR codes have become ubiquitous across Tier-3 towns.',
      pos: 'Adjective',
      synonyms: 'Omnipresent, Pervasive, Universal',
      antonyms: 'Rare, Scarce, Sporadic',
      mnemonic: 'U-be-quit-us — you are everywhere we go.',
      examTag: 'RBI Grade B',
      stage: 3,
      nextReview: today,
      lastRewardCycle: yesterday,
    },
    {
      word: 'Exacerbate',
      phonetic: '/ɪɡˈzæs.ə.beɪt/',
      hindi: 'और बिगाड़ना / तीव्र करना',
      english: 'To make a problem, bad situation, or negative feeling worse.',
      example: 'Unchecked food inflation may exacerbate rural household stress.',
      pos: 'Verb',
      synonyms: 'Worsen, Aggravate, Compound',
      antonyms: 'Ameliorate, Mitigate, Soothe',
      mnemonic: 'Ex-anger-bait makes the fight even worse.',
      examTag: 'The Hindu Editorial',
      stage: 0,
      nextReview: today,
      lastRewardCycle: '',
    },
    {
      word: 'Sanguine',
      phonetic: '/ˈsæŋ.ɡwɪn/',
      hindi: 'आशावादी',
      english: 'Optimistic or positive, especially in an apparently difficult situation.',
      example: 'Analysts remain sanguine about FY27 credit growth.',
      pos: 'Adjective',
      synonyms: 'Optimistic, Buoyant, Confident',
      antonyms: 'Pessimistic, Gloomy, Despondent',
      mnemonic: 'Sang-win: singing before winning because you are hopeful.',
      examTag: 'SBI PO Mains',
      stage: 1,
      nextReview: today,
      lastRewardCycle: yesterday,
    },
    {
      word: 'Recalcitrant',
      phonetic: '/rɪˈkæl.sɪ.trənt/',
      hindi: 'अड़ियल / आज्ञा न मानने वाला',
      english: 'Having an obstinately uncooperative attitude toward authority.',
      example: 'Regulators imposed strict penalties on recalcitrant NBFCs.',
      pos: 'Adjective',
      synonyms: 'Defiant, Obstinate, Unruly',
      antonyms: 'Compliant, Amenable, Docile',
      mnemonic: 'Re-cancel-rant: stubbornly refusing to agree.',
      examTag: 'IBPS PO Mains',
      stage: 0,
      nextReview: today,
      lastRewardCycle: '',
    },
    {
      word: 'Disparate',
      phonetic: '/ˈdɪs.pər.ət/',
      hindi: 'असमान / भिन्न',
      english: 'Essentially different in kind; not able to be compared.',
      example: 'The committee reconciled disparate regulatory frameworks.',
      pos: 'Adjective',
      synonyms: 'Divergent, Distinct, Contrasting',
      antonyms: 'Homogeneous, Similar, Akin',
      mnemonic: 'Dis-separate: completely separated and different.',
      examTag: 'IBPS Clerk Mains',
      stage: 3,
      nextReview: today,
      lastRewardCycle: yesterday,
    },
    {
      word: 'Ameliorate',
      phonetic: '/əˈmiː.li.ə.reɪt/',
      hindi: 'सुधारना',
      english: 'To make something bad or unsatisfactory better.',
      example: 'Targeted MSME subsidies helped ameliorate working capital strain.',
      pos: 'Verb',
      synonyms: 'Improve, Enhance, Rectify',
      antonyms: 'Deteriorate, Aggravate',
      mnemonic: 'A-meal-or-rate better than starvation improves the mood.',
      examTag: 'The Hindu Editorial',
      stage: 7,
      nextReview: today,
      lastRewardCycle: yesterday,
    },
    {
      word: 'Equivocal',
      phonetic: '/ɪˈkwɪv.ə.kəl/',
      hindi: 'संदिग्ध / गोलमोल',
      english: 'Open to more than one interpretation; deliberately ambiguous.',
      example: 'The board issued an equivocal statement on the merger timeline.',
      pos: 'Adjective',
      synonyms: 'Ambiguous, Vague, Cryptic',
      antonyms: 'Unambiguous, Explicit, Lucid',
      mnemonic: 'Equal-vocal: speaking both sides equally so nobody knows.',
      examTag: 'SBI PO Prelims',
      stage: 0,
      nextReview: today,
      lastRewardCycle: '',
    },
    {
      word: 'Proliferate',
      phonetic: '/prəˈlɪf.ər.eɪt/',
      hindi: 'तेज़ी से बढ़ना / फैलना',
      english: 'To increase rapidly in numbers; multiply.',
      example: 'Digital lending apps proliferated rapidly after 2022.',
      pos: 'Verb',
      synonyms: 'Multiply, Mushroom, Escalate',
      antonyms: 'Dwindle, Shrink, Contract',
      mnemonic: 'Pro-life-rate: multiplying life fast.',
      examTag: 'RBI Grade B',
      stage: 1,
      nextReview: today,
      lastRewardCycle: yesterday,
    },
    {
      word: 'Tenacious',
      phonetic: '/təˈneɪ.ʃəs/',
      hindi: 'दृढ़ / अडिग',
      english: 'Tending to keep a firm hold of something; persistent.',
      example: 'Tenacious aspirants clear Mains by mastering error logs.',
      pos: 'Adjective',
      synonyms: 'Persistent, Resolute, Dogged',
      antonyms: 'Irresolute, Yielding, Vacillating',
      mnemonic: 'Ten-aces in hand — never letting go.',
      examTag: 'IBPS PO Prelims',
      stage: 14,
      nextReview: addDaysToKey(today, 3),
      lastRewardCycle: yesterday,
    },
    {
      word: 'Vindicate',
      phonetic: '/ˈvɪn.dɪ.keɪt/',
      hindi: 'निर्दोष सिद्ध करना / सही ठहराना',
      english: 'Clear someone of blame or suspicion; show to be right.',
      example: 'Quarterly NPAs fell sharply, vindicating the strict provisioning norm.',
      pos: 'Verb',
      synonyms: 'Exonerate, Justify, Absolve',
      antonyms: 'Incriminate, Condemn, Blame',
      mnemonic: 'Win-the-case = prove yourself right.',
      examTag: 'The Hindu Editorial',
      stage: 30,
      nextReview: addDaysToKey(today, 12),
      lastRewardCycle: yesterday,
    },
    {
      word: 'Bolster',
      phonetic: '/ˈbəʊl.stər/',
      hindi: 'मज़बूत करना / सहारा देना',
      english: 'Support or strengthen; prop up.',
      example: 'Forex reserves swelled to bolster external sector resilience.',
      pos: 'Verb',
      synonyms: 'Reinforce, Fortify, Buttress',
      antonyms: 'Undermine, Weaken, Sabotage',
      mnemonic: 'Pillow bolster supports your back.',
      examTag: 'SBI PO Prelims',
      stage: 3,
      nextReview: addDaysToKey(today, 2),
      lastRewardCycle: yesterday,
    },
    {
      word: 'Eschew',
      phonetic: '/ɪsˈtʃuː/',
      hindi: 'त्याग करना / दूर रहना',
      english: 'Deliberately avoid using; abstain from.',
      example: 'Focused candidates eschew mindless social feeds before Prelims.',
      pos: 'Verb',
      synonyms: 'Abstain, Shun, Forsake',
      antonyms: 'Embrace, Indulge, Pursue',
      mnemonic: 'Achoo! Avoid someone sneezing.',
      examTag: 'IBPS PO Mains',
      stage: 0,
      nextReview: today,
      lastRewardCycle: '',
    },
    {
      word: 'Cognizant',
      phonetic: '/ˈkɒɡ.nɪ.zənt/',
      hindi: 'अवगत / परिचित',
      english: 'Having knowledge or being aware of.',
      example: 'Banks must remain cognizant of emerging cyber-fraud vectors.',
      pos: 'Adjective',
      synonyms: 'Aware, Mindful, Conscious',
      antonyms: 'Oblivious, Ignorant, Unaware',
      mnemonic: 'Cognition = brain awareness.',
      examTag: 'RBI Grade B',
      stage: 7,
      nextReview: addDaysToKey(today, 4),
      lastRewardCycle: yesterday,
    },
    {
      word: 'Laconic',
      phonetic: '/ləˈkɒn.ɪk/',
      hindi: 'संक्षिप्त / मितभाषी',
      english: 'Using very few words.',
      example: 'The governor gave a laconic yet decisive reply on repo rates.',
      pos: 'Adjective',
      synonyms: 'Concise, Terse, Succinct',
      antonyms: 'Verbose, Garrulous, Loquacious',
      mnemonic: 'Lack-of-words = brief.',
      examTag: 'SBI PO Mains',
      stage: 0,
      nextReview: today,
      lastRewardCycle: '',
    },
    {
      word: 'Onerous',
      phonetic: '/ˈəʊ.nər.əs/',
      hindi: 'कष्टदायक / भारी बोझ वाला',
      english: 'Involving a great deal of effort, trouble, or difficulty.',
      example: 'Compliance filings became less onerous after digitization.',
      pos: 'Adjective',
      synonyms: 'Burdensome, Arduous, Taxing',
      antonyms: 'Effortless, Facile, Light',
      mnemonic: 'Owner-of-us puts heavy burden on us.',
      examTag: 'The Hindu Editorial',
      stage: 1,
      nextReview: today,
      lastRewardCycle: yesterday,
    },
  ];

  const vocab: VocabWord[] = rawWords.map((w, idx) => ({
    ...w,
    id: `v-demo-${idx + 1}`,
    uid,
    isDeleted: false,
    deletedAt: 0,
  }));

  const rawSyllabus: Array<{
    subjectId: SubjectId;
    chapter: string;
    status: SyllabusStatus;
    priority: SyllabusPriority;
    targetDate: string;
  }> = [
    { subjectId: 'quant', chapter: 'Data Interpretation - Caselet & Missing DI', status: 'In Progress', priority: 'High', targetDate: '2026-12-15' },
    { subjectId: 'quant', chapter: 'Quadratic Equations & Number Series Speed', status: 'Revised', priority: 'High', targetDate: '2026-12-03' },
    { subjectId: 'quant', chapter: 'Time, Work, Pipes & Cisterns', status: 'Practiced', priority: 'Medium', targetDate: '2026-12-12' },
    { subjectId: 'quant', chapter: 'Probability, Permutation & Mixture', status: 'Not Started', priority: 'Medium', targetDate: '2026-12-24' },
    { subjectId: 'reasoning', chapter: 'Floor & Flat Based Puzzles', status: 'Practiced', priority: 'High', targetDate: '2026-12-10' },
    { subjectId: 'reasoning', chapter: 'Reverse Syllogism & Coded Inequalities', status: 'Revised', priority: 'High', targetDate: '2026-12-04' },
    { subjectId: 'reasoning', chapter: 'Input-Output & Critical Reasoning', status: 'In Progress', priority: 'High', targetDate: '2026-12-18' },
    { subjectId: 'english', chapter: 'Economy & Monetary Policy RC Passages', status: 'Practiced', priority: 'High', targetDate: '2026-12-08' },
    { subjectId: 'english', chapter: 'Para Jumbles & Connector Fillers', status: 'In Progress', priority: 'Medium', targetDate: '2026-12-14' },
    { subjectId: 'grammar', chapter: '120 Rules of Subject-Verb & Conditionals', status: 'Revised', priority: 'High', targetDate: '2026-12-06' },
    { subjectId: 'vocab', chapter: 'Day 0-30 Editorial Phrasal Verbs & Idioms', status: 'In Progress', priority: 'High', targetDate: '2026-12-20' },
    { subjectId: 'ga', chapter: 'RBI Monetary Policy & Banking Awareness', status: 'Revised', priority: 'High', targetDate: '2026-12-05' },
    { subjectId: 'ga', chapter: 'Union Budget, Economic Survey & Schemes', status: 'In Progress', priority: 'High', targetDate: '2026-12-16' },
  ];

  const syllabus: SyllabusTopic[] = rawSyllabus.map((s, idx) => ({
    ...s,
    id: `s-demo-${idx + 1}`,
    uid,
    isDeleted: false,
    deletedAt: 0,
  }));

  const tests: MockTestRecord[] = [
    {
      id: 'm-demo-1',
      uid,
      testType: 'FULL_MOCK',
      mockTier: 'PRELIMS',
      examTitle: 'IBPS PO Prelims Full Mock #14',
      examCategory: 'IBPS PO',
      topicTag: 'Full Prelims Mix',
      subjectId: 'all',
      score: 74.5,
      maxScore: 100,
      accuracy: 91,
      percentile: 94.2,
      scEarned: 200,
      takenAtMs: Date.now() - 1000 * 60 * 60 * 72,
    },
    {
      id: 'm-demo-2',
      uid,
      testType: 'SECTIONAL',
      mockTier: 'SECTIONAL',
      examTitle: 'Quant Speed Sectional #09',
      examCategory: 'IBPS PO',
      topicTag: 'DI & Arithmetic',
      subjectId: 'quant',
      score: 28,
      maxScore: 35,
      accuracy: 88,
      percentile: 90,
      scEarned: 100,
      takenAtMs: Date.now() - 1000 * 60 * 60 * 48,
    },
    {
      id: 'm-demo-3',
      uid,
      testType: 'SECTIONAL',
      mockTier: 'SECTIONAL',
      examTitle: 'Mains Puzzle Booster #05',
      examCategory: 'RBI Grade B',
      topicTag: 'Floor & Seating Puzzles',
      subjectId: 'reasoning',
      score: 32,
      maxScore: 45,
      accuracy: 79,
      percentile: 83,
      scEarned: 80,
      takenAtMs: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: 'm-demo-4',
      uid,
      testType: 'FULL_MOCK',
      mockTier: 'PRELIMS',
      examTitle: 'SBI PO Prelims Full Mock #11',
      examCategory: 'SBI PO',
      topicTag: 'Full Prelims Mix',
      subjectId: 'all',
      score: 79.25,
      maxScore: 100,
      accuracy: 93,
      percentile: 96.4,
      scEarned: 200,
      takenAtMs: Date.now() - 1000 * 60 * 60 * 6,
    },
  ];

  const scLedger: ScLedgerEntry[] = [
    {
      id: 'tx-demo-f1',
      uid,
      type: 'EARN',
      source: 'FOCUS_CLOAK',
      amount: 25,
      refId: 'quant',
      note: '50m Quantitative Aptitude',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 110,
    },
    {
      id: 'tx-demo-f2',
      uid,
      type: 'EARN',
      source: 'FOCUS_CLOAK',
      amount: 22,
      refId: 'reasoning',
      note: '45m Reasoning & Computer',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 92,
    },
    {
      id: 'tx-demo-1',
      uid,
      type: 'EARN',
      source: 'FULL_MOCK',
      amount: 200,
      refId: 'm-demo-1',
      note: 'IBPS PO Prelims Full Mock #14 (+50 SC 90+ %ile)',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 72,
    },
    {
      id: 'tx-demo-f3',
      uid,
      type: 'EARN',
      source: 'FOCUS_CLOAK',
      amount: 15,
      refId: 'english',
      note: '30m English (RC & Verbal)',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 60,
    },
    {
      id: 'tx-demo-2',
      uid,
      type: 'EARN',
      source: 'SECTIONAL',
      amount: 100,
      refId: 'm-demo-2',
      note: 'Quant Speed Sectional #09 (+20 SC >=85% accuracy)',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 48,
    },
    {
      id: 'tx-demo-f4',
      uid,
      type: 'EARN',
      source: 'FOCUS_CLOAK',
      amount: 12,
      refId: 'vocab',
      note: '25m Editorial Vocab Drill',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 36,
    },
    {
      id: 'tx-demo-3',
      uid,
      type: 'SPEND',
      source: 'LEISURE_SHOP',
      amount: 55,
      refId: 'p-demo-1',
      note: 'Purchased 20m Instagram / YT Reels pass',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 28,
    },
    {
      id: 'tx-demo-4',
      uid,
      type: 'EARN',
      source: 'SECTIONAL',
      amount: 80,
      refId: 'm-demo-3',
      note: 'Mains Puzzle Booster #05',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: 'tx-demo-f5',
      uid,
      type: 'EARN',
      source: 'FOCUS_CLOAK',
      amount: 15,
      refId: 'grammar',
      note: '30m Grammar Rules Drill',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 18,
    },
    {
      id: 'tx-demo-f6',
      uid,
      type: 'EARN',
      source: 'FOCUS_CLOAK',
      amount: 12,
      refId: 'ga',
      note: '25m RBI Circulars & GA',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 14,
    },
    {
      id: 'tx-demo-s2',
      uid,
      type: 'SPEND',
      source: 'LEISURE_SHOP',
      amount: 40,
      refId: 'p-demo-1',
      note: 'Purchased 30m Power Nap',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 12,
    },
    {
      id: 'tx-demo-m4',
      uid,
      type: 'EARN',
      source: 'FULL_MOCK',
      amount: 200,
      refId: 'm-demo-4',
      note: 'SBI PO Prelims Full Mock #11 (+50 SC 90+ %ile)',
      createdAtMs: Date.now() - 1000 * 60 * 60 * 6,
    },
    {
      id: 'tx-demo-5',
      uid,
      type: 'EARN',
      source: 'HABIT',
      amount: 15,
      refId: 'h-vocab-hindu',
      note: 'Completed The Hindu Editorial 15 Vocab Words',
      createdAtMs: Date.now() - 1000 * 60 * 30,
    },
  ];

  const shopPasses: ShopPass[] = [
    {
      id: 'p-demo-1',
      uid,
      category: 'BREAK',
      label: '30m Power Nap',
      durationMinutes: 30,
      scCost: 40,
      status: 'INVENTORY',
      activatedAt: 0,
      expiresAt: 0,
      purchasedAtMs: Date.now() - 1000 * 60 * 60 * 12,
    },
  ];

  return {
    profile,
    habits,
    habitLogs,
    vocab,
    syllabus,
    tests,
    scLedger,
    shopPasses,
  };
}

// RFC-4180 CSV parser & serializer
export function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvRfc4180(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

export const VOCAB_DEMO_CSV = `Word,Phonetic,Hindi_Meaning,English_Meaning,Part_of_Speech,Synonyms,Antonyms,Mnemonic_Notes,Exam_Tag
Ephemeral,/ɪˈfem.ər.əl/,क्षणिक / अल्पकालिक,Lasting for a very short time,Adjective,"Transient, Fleeting","Permanent, Eternal",E-funeral lasts a short time,The Hindu Editorial
Pragmatic,/præɡˈmæt.ɪk/,व्यावहारिक,Dealing with things sensibly and realistically,Adjective,"Practical, Sensible","Idealistic, Impractical",Practical + Magic,SBI PO Prelims
`;

export const SYLLABUS_DEMO_CSV = `Subject,Chapter_Topic,Status,Priority,Target_Date
Quantitative Aptitude,Data Interpretation - Caselet & Missing DI,In Progress,High,2026-12-15
Reasoning,Floor & Flat Based Puzzles,Practiced,High,2026-12-10
General Knowledge,RBI Monetary Policy & Banking Awareness,Revised,High,2026-12-05
`;
