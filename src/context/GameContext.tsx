import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlarmAlert,
  ArenaTab,
  BossQuestState,
  GamePhase,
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
  ThemePresetId,
  ThemeSubMode,
  UserProfile,
  VocabWord,
} from '../types/game';
import {
  addDaysToKey,
  createDemoSeedData,
  createFreshUserData,
  getRankForXp,
  getTodayKey,
  SRS_STAGES,
} from '../data/demoSeed';
import {
  connectGoogleSheetsOAuth,
  db,
  disconnectGoogleSheets,
  getSheetsEmail,
  getSheetsToken,
  handleFirestoreError,
  OperationType,
  registerWithEmail,
  resendVerificationEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
} from '../services/firebase';
import { soundFx } from '../utils/sound';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'earn' | 'spend' | 'info' | 'warn';
}

interface StoredSessionSnapshot {
  profile: UserProfile;
  habits: Habit[];
  habitLogs: HabitLog[];
  vocab: VocabWord[];
  syllabus: SyllabusTopic[];
  tests: MockTestRecord[];
  scLedger: ScLedgerEntry[];
  shopPasses: ShopPass[];
  todayVocabReviewedCount: number;
  bossQuestClaimedDate: string;
  lastActiveDateKey: string;
}

const DEMO_STORAGE_KEY = 'h4s_demo_session';
function getUserStorageKey(uid: string): string {
  return `h4s_user_${uid}`;
}

function readStoredSnapshot(key: string): StoredSessionSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSessionSnapshot;
    if (!parsed || !parsed.profile || !parsed.profile.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSnapshot(key: string, data: StoredSessionSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode errors cleanly
  }
}

interface GameContextValue {
  gamePhase: GamePhase;
  setGamePhase: (phase: GamePhase) => void;
  activeTab: ArenaTab;
  setActiveTab: (tab: ArenaTab) => void;
  raidsSubTab: 'mocks' | 'syllabus';
  setRaidsSubTab: (sub: 'mocks' | 'syllabus') => void;
  isDemoMode: boolean;
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile;
  habits: Habit[];
  habitLogs: HabitLog[];
  vocab: VocabWord[];
  syllabus: SyllabusTopic[];
  tests: MockTestRecord[];
  scLedger: ScLedgerEntry[];
  shopPasses: ShopPass[];
  activePass: ShopPass | null;
  bossQuest: BossQuestState;
  todayVocabReviewedCount: number;
  todayQuantDoneCount: number;
  isFlowStateActive: boolean;
  isMuted: boolean;
  toggleMute: () => void;
  alarmEnabled: boolean;
  toggleAlarm: () => Promise<void>;
  activeAlarm: AlarmAlert | null;
  triggerAlarm: (kind: AlarmAlert['kind'], title: string, subtitle: string) => void;
  dismissAlarm: () => void;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  enterDemoArena: (resetSandbox?: boolean) => void;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  loginWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; needsVerification?: boolean }>;
  registerAccountWithEmail: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ ok: boolean; error?: string; needsVerification?: boolean }>;
  resendVerification: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logoutSession: () => Promise<void>;
  setThemePreset: (preset: ThemePresetId) => Promise<void>;
  setThemeSubMode: (subMode: ThemeSubMode) => Promise<void>;
  updateProfileMeta: (input: {
    displayName: string;
    mobileNumber?: string;
    targetExam: string;
  }) => Promise<void>;
  resetAllData: () => Promise<void>;
  toggleHabitToday: (habit: Habit) => Promise<void>;
  createHabit: (input: { title: string; subjectId: SubjectId; topic: string; scReward: number }) => Promise<void>;
  softDeleteItem: (kind: 'habits' | 'vocab' | 'syllabus', id: string) => Promise<void>;
  restoreItem: (kind: 'habits' | 'vocab' | 'syllabus', id: string) => Promise<void>;
  permanentDeleteItem: (kind: 'habits' | 'vocab' | 'syllabus', id: string) => Promise<void>;
  reviewVocabWord: (word: VocabWord, grade: 'forgot' | 'hard' | 'good' | 'easy') => Promise<number>;
  awardVocabQuizResult: (
    correctCount: number,
    totalCount: number,
    missedWordIds: string[]
  ) => Promise<{ scGain: number; flaggedCount: number }>;
  allClearCelebrationNonce: number;
  replayAllClearCelebration: () => void;
  addVocabBatch: (
    items: Array<
      Omit<VocabWord, 'id' | 'uid' | 'isDeleted' | 'deletedAt' | 'stage' | 'nextReview' | 'lastRewardCycle'>
    >
  ) => Promise<number>;
  updateVocabMnemonic: (wordId: string, mnemonic: string, example?: string) => Promise<void>;
  awardFocusSession: (minutes: number, subjectId: SubjectId, label: string) => Promise<number>;
  logMockTest: (input: {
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
  }) => Promise<number>;
  updateSyllabusStatus: (topicId: string, status: SyllabusStatus) => Promise<void>;
  addSyllabusBatch: (
    items: Array<{
      subjectId: SubjectId;
      chapter: string;
      status: SyllabusStatus;
      priority: SyllabusPriority;
      targetDate: string;
    }>
  ) => Promise<number>;
  purchaseShopItem: (item: ShopCatalogItem) => Promise<boolean>;
  activateShopPass: (pass: ShopPass) => Promise<void>;
  endActivePassEarly: (passId: string) => Promise<void>;
  claimBossQuest: () => Promise<void>;
  // Google Sheets OAuth state
  sheetsToken: string | null;
  sheetsEmail: string | null;
  linkedSpreadsheetId: string;
  setLinkedSpreadsheetId: (id: string) => void;
  connectSheets: () => Promise<void>;
  disconnectSheets: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clampStr(val: string, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

export function GameProvider({ children }: { children: React.ReactNode }) {
  // Always initialize from a neutral zero-state so demo data can NEVER leak into real user accounts
  const initialFresh = useMemo(() => createFreshUserData('guest'), []);

  const [gamePhase, setGamePhase] = useState<GamePhase>('TITLE_MENU');
  const [activeTab, setActiveTab] = useState<ArenaTab>('hub');
  const [raidsSubTab, setRaidsSubTab] = useState<'mocks' | 'syllabus'>('mocks');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const [profile, setProfile] = useState<UserProfile>(initialFresh.profile);
  const [habits, setHabits] = useState<Habit[]>(initialFresh.habits);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>(initialFresh.habitLogs);
  const [vocab, setVocab] = useState<VocabWord[]>(initialFresh.vocab);
  const [syllabus, setSyllabus] = useState<SyllabusTopic[]>(initialFresh.syllabus);
  const [tests, setTests] = useState<MockTestRecord[]>(initialFresh.tests);
  const [scLedger, setScLedger] = useState<ScLedgerEntry[]>(initialFresh.scLedger);
  const [shopPasses, setShopPasses] = useState<ShopPass[]>(initialFresh.shopPasses);

  const [todayVocabReviewedCount, setTodayVocabReviewedCount] = useState(0);
  const [bossQuestClaimedDate, setBossQuestClaimedDate] = useState('');
  const [allClearCelebrationNonce, setAllClearCelebrationNonce] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState<AlarmAlert | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [sheetsToken, setSheetsToken] = useState<string | null>(() => getSheetsToken());
  const [sheetsEmail, setSheetsEmail] = useState<string | null>(() => getSheetsEmail());
  const [linkedSpreadsheetId, setLinkedSpreadsheetId] = useState<string>('');

  const passFinishNotifiedRef = useRef<Set<string>>(new Set());
  const activeCloudUidRef = useRef<string | null>(null);

  const alarmEnabled = profile.alarmEnabled ?? true;

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Sync audio alarm preference
  useEffect(() => {
    soundFx.setAlarmEnabled(alarmEnabled);
  }, [alarmEnabled]);

  const triggerAlarm = useCallback(
    (kind: AlarmAlert['kind'], title: string, subtitle: string) => {
      soundFx.playAlarmChime();
      setActiveAlarm({
        id: makeId('alarm'),
        kind,
        title,
        subtitle,
        triggeredAtMs: Date.now(),
      });
    },
    []
  );

  const dismissAlarm = useCallback(() => {
    setActiveAlarm(null);
  }, []);

  // Apply theme preset + sub-mode (original | light | dark) to document root
  useEffect(() => {
    const root = document.documentElement;
    const subMode: ThemeSubMode = profile.themeSubMode || 'original';
    root.setAttribute('data-theme', profile.themePreset);
    root.setAttribute('data-submode', subMode);

    const isOriginalLight =
      profile.themePreset === 'liquid-frost' || profile.themePreset === 'warm-daylight';
    const isDark =
      subMode === 'dark' ? true : subMode === 'light' ? false : !isOriginalLight;

    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile.themePreset, profile.themeSubMode]);

  // Persist strictly isolated local storage snapshots (h4s_demo_session vs h4s_user_<uid>)
  useEffect(() => {
    const today = getTodayKey();
    if (isDemoMode) {
      writeStoredSnapshot(DEMO_STORAGE_KEY, {
        profile,
        habits,
        habitLogs,
        vocab,
        syllabus,
        tests,
        scLedger,
        shopPasses,
        todayVocabReviewedCount,
        bossQuestClaimedDate,
        lastActiveDateKey: today,
      });
      return;
    }

    if (firebaseUser && firebaseUser.emailVerified && profile.uid === firebaseUser.uid) {
      writeStoredSnapshot(getUserStorageKey(firebaseUser.uid), {
        profile,
        habits,
        habitLogs,
        vocab,
        syllabus,
        tests,
        scLedger,
        shopPasses,
        todayVocabReviewedCount,
        bossQuestClaimedDate,
        lastActiveDateKey: today,
      });
    }
  }, [
    isDemoMode,
    firebaseUser,
    profile,
    habits,
    habitLogs,
    vocab,
    syllabus,
    tests,
    scLedger,
    shopPasses,
    todayVocabReviewedCount,
    bossQuestClaimedDate,
  ]);

  // Helper to hydrate clean user state immediately upon sign-in (from UID-scoped cache or zero-state)
  const applyCleanAccountHydration = useCallback((user: User) => {
    const cached = readStoredSnapshot(getUserStorageKey(user.uid));
    const today = getTodayKey();
    if (cached && cached.profile.uid === user.uid) {
      const sameDay = cached.lastActiveDateKey === today;
      setProfile({
        ...cached.profile,
        email: user.email || cached.profile.email || '',
        photoUrl: user.photoURL || cached.profile.photoUrl || '',
        completedHabitIdsToday: sameDay ? cached.profile.completedHabitIdsToday ?? [] : [],
      });
      setHabits(cached.habits || []);
      setHabitLogs(cached.habitLogs || []);
      setVocab(cached.vocab || []);
      setSyllabus(cached.syllabus || []);
      setTests(cached.tests || []);
      setScLedger(cached.scLedger || []);
      setShopPasses(cached.shopPasses || []);
      setTodayVocabReviewedCount(sameDay ? cached.todayVocabReviewedCount || 0 : 0);
      setBossQuestClaimedDate(cached.bossQuestClaimedDate || '');
    } else {
      const fresh = createFreshUserData(user.uid, {
        displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Banking Aspirant', 100),
        email: clampStr(user.email || '', 160),
        photoUrl: clampStr(user.photoURL || '', 500),
      });
      setProfile(fresh.profile);
      setHabits(fresh.habits);
      setHabitLogs(fresh.habitLogs);
      setVocab(fresh.vocab);
      setSyllabus(fresh.syllabus);
      setTests(fresh.tests);
      setScLedger(fresh.scLedger);
      setShopPasses(fresh.shopPasses);
      setTodayVocabReviewedCount(0);
      setBossQuestClaimedDate('');
    }
    setActiveAlarm(null);
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        setIsDemoMode(false);
        if (activeCloudUidRef.current !== user.uid) {
          activeCloudUidRef.current = user.uid;
          applyCleanAccountHydration(user);
        }
      } else if (!user) {
        activeCloudUidRef.current = null;
        setSheetsToken(null);
        setSheetsEmail(null);
      }
    });
    return () => unsub();
  }, [applyCleanAccountHydration]);

  // Bootstrap new cloud user document with 100% FRESH zero-state (no demo/starter leak)
  const bootstrapCloudUser = useCallback(async (user: User) => {
    const uid = user.uid;
    const userRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) return;

      const cleanProfile = {
        uid,
        displayName:
          clampStr(user.displayName || user.email?.split('@')[0] || 'Banking Aspirant', 100) ||
          'Banking Aspirant',
        email: clampStr(user.email || '', 160),
        mobileNumber: '',
        photoUrl: clampStr(user.photoURL || '', 500),
        targetExam: 'IBPS PO & SBI PO 2026',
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
        alarmEnabled: true,
        themePreset: 'midnight-aurora' as ThemePresetId,
        themeSubMode: 'original' as ThemeSubMode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, cleanProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }, []);

  // Attach real-time Firestore listeners only when verified user is signed in and NOT in demo mode
  useEffect(() => {
    if (isDemoMode || !firebaseUser || !firebaseUser.emailVerified) return;
    const uid = firebaseUser.uid;
    let cancelled = false;
    const unsubs: Array<() => void> = [];

    bootstrapCloudUser(firebaseUser).then(() => {
      if (cancelled) return;

      unsubs.push(
        onSnapshot(
          doc(db, 'users', uid),
          (snap) => {
            if (!snap.exists()) return;
            const d = snap.data();
            setProfile({
              uid: d.uid,
              displayName: d.displayName,
              email: d.email ?? firebaseUser.email ?? '',
              mobileNumber: d.mobileNumber ?? '',
              photoUrl: d.photoUrl ?? firebaseUser.photoURL ?? '',
              targetExam: d.targetExam,
              scBalance: Number(d.scBalance ?? 0),
              lifetimeScEarned:
                d.lifetimeScEarned !== undefined ? Number(d.lifetimeScEarned) : undefined,
              lifetimeScSpent:
                d.lifetimeScSpent !== undefined ? Number(d.lifetimeScSpent) : undefined,
              totalXp: Number(d.totalXp ?? 0),
              rankTitle: d.rankTitle || getRankForXp(Number(d.totalXp ?? 0)).title,
              streakDays: Number(d.streakDays ?? 0),
              streakShields: Number(d.streakShields ?? 0),
              comboCount: Number(d.comboCount ?? 0),
              lastComboAt: Number(d.lastComboAt ?? 0),
              completedHabitIdsToday: Array.isArray(d.completedHabitIdsToday)
                ? d.completedHabitIdsToday
                : undefined,
              dailyAllClearDate: d.dailyAllClearDate || '',
              alarmEnabled: d.alarmEnabled !== undefined ? Boolean(d.alarmEnabled) : true,
              themePreset: d.themePreset || 'midnight-aurora',
              themeSubMode: d.themeSubMode || 'original',
            });
          },
          (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users', uid, 'habits'), where('uid', '==', uid)),
          (snap) => {
            setHabits(
              snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: docSnap.id,
                  uid: d.uid,
                  title: d.title,
                  subjectId: d.subjectId,
                  topic: d.topic,
                  scReward: Number(d.scReward ?? 10),
                  frequency: d.frequency || 'daily',
                  isDeleted: Boolean(d.isDeleted),
                  deletedAt: Number(d.deletedAt ?? 0),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/habits`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users', uid, 'habitLogs'), where('uid', '==', uid)),
          (snap) => {
            setHabitLogs(
              snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: docSnap.id,
                  uid: d.uid,
                  habitId: d.habitId,
                  dateKey: d.dateKey,
                  scAwarded: Number(d.scAwarded ?? 0),
                  completedAtMs: d.completedAt?.toMillis?.() ?? Date.now(),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/habitLogs`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users', uid, 'vocab'), where('uid', '==', uid)),
          (snap) => {
            setVocab(
              snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: docSnap.id,
                  uid: d.uid,
                  word: d.word,
                  phonetic: d.phonetic || '',
                  hindi: d.hindi || '',
                  english: d.english || '',
                  example: d.example || '',
                  pos: d.pos || 'Noun',
                  synonyms: d.synonyms || '',
                  antonyms: d.antonyms || '',
                  mnemonic: d.mnemonic || '',
                  examTag: d.examTag || 'Banking',
                  stage: Number(d.stage ?? 0),
                  nextReview: d.nextReview || getTodayKey(),
                  lastRewardCycle: d.lastRewardCycle || '',
                  isDeleted: Boolean(d.isDeleted),
                  deletedAt: Number(d.deletedAt ?? 0),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/vocab`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users', uid, 'syllabus'), where('uid', '==', uid)),
          (snap) => {
            setSyllabus(
              snap.docs.map((docSnap) => {
                const d = docSnap.data();
                return {
                  id: docSnap.id,
                  uid: d.uid,
                  subjectId: d.subjectId,
                  chapter: d.chapter,
                  status: d.status,
                  priority: d.priority,
                  targetDate: d.targetDate || '',
                  isDeleted: Boolean(d.isDeleted),
                  deletedAt: Number(d.deletedAt ?? 0),
                };
              })
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/syllabus`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users', uid, 'tests'), where('uid', '==', uid)),
          (snap) => {
            setTests(
              snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  return {
                    id: docSnap.id,
                    uid: d.uid,
                    testType: d.testType,
                    mockTier: d.mockTier,
                    examTitle: d.examTitle,
                    examCategory: d.examCategory || undefined,
                    topicTag: d.topicTag || undefined,
                    subjectId: d.subjectId,
                    score: Number(d.score ?? 0),
                    maxScore: Number(d.maxScore ?? 100),
                    accuracy: Number(d.accuracy ?? 0),
                    percentile: Number(d.percentile ?? 0),
                    scEarned: Number(d.scEarned ?? 0),
                    takenAtMs: d.takenAt?.toMillis?.() ?? Date.now(),
                  };
                })
                .sort((a, b) => b.takenAtMs - a.takenAtMs)
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/tests`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users', uid, 'scLedger'), where('uid', '==', uid)),
          (snap) => {
            setScLedger(
              snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  return {
                    id: docSnap.id,
                    uid: d.uid,
                    type: d.type,
                    source: d.source,
                    amount: Number(d.amount ?? 0),
                    refId: d.refId || '',
                    note: d.note || '',
                    createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
                  };
                })
                .sort((a, b) => b.createdAtMs - a.createdAtMs)
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/scLedger`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users', uid, 'shopPasses'), where('uid', '==', uid)),
          (snap) => {
            setShopPasses(
              snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  return {
                    id: docSnap.id,
                    uid: d.uid,
                    category: d.category,
                    label: d.label,
                    durationMinutes: Number(d.durationMinutes ?? 0),
                    scCost: Number(d.scCost ?? 0),
                    status: d.status,
                    activatedAt: Number(d.activatedAt ?? 0),
                    expiresAt: Number(d.expiresAt ?? 0),
                    purchasedAtMs: d.purchasedAt?.toMillis?.() ?? Date.now(),
                  };
                })
                .sort((a, b) => b.purchasedAtMs - a.purchasedAtMs)
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/shopPasses`)
        )
      );
    });

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [isDemoMode, firebaseUser, bootstrapCloudUser]);

  // Active Pass Countdown Watcher -> triggers Alarm Chime + Dismissible Alert Modal at 00:00
  const activePass = useMemo(
    () => shopPasses.find((p) => p.status === 'ACTIVE' && p.expiresAt > Date.now()) ?? null,
    [shopPasses]
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      const expired = shopPasses.filter((p) => p.status === 'ACTIVE' && p.expiresAt > 0 && p.expiresAt <= now);
      if (expired.length === 0) return;

      for (const pass of expired) {
        if (!passFinishNotifiedRef.current.has(pass.id)) {
          passFinishNotifiedRef.current.add(pass.id);
          triggerAlarm(
            'LEISURE_PASS',
            'Leisure Pass Finished!',
            `Your "${pass.label}" (${pass.durationMinutes}m) countdown hit 00:00. Time to lock back into study mode!`
          );
          pushToast(`Leisure pass "${pass.label}" finished — back to study mode!`, 'warn');
        }
        if (isDemoMode || !firebaseUser) {
          setShopPasses((prev) => prev.map((p) => (p.id === pass.id ? { ...p, status: 'CONSUMED' } : p)));
        } else {
          updateDoc(doc(db, 'users', firebaseUser.uid, 'shopPasses', pass.id), {
            status: 'CONSUMED',
          }).catch((err) =>
            handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}/shopPasses/${pass.id}`)
          );
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [shopPasses, isDemoMode, firebaseUser, pushToast, triggerAlarm]);

  const isFlowStateActive = useMemo(() => {
    const withinWindow = Date.now() - profile.lastComboAt < 90 * 60 * 1000;
    return profile.comboCount >= 3 && withinWindow;
  }, [profile.comboCount, profile.lastComboAt]);

  const todayKey = getTodayKey();
  const todayQuantDoneCount = useMemo(() => {
    const quantIds = new Set(habits.filter((h) => !h.isDeleted && h.subjectId === 'quant').map((h) => h.id));
    return habitLogs.filter((l) => l.dateKey === todayKey && quantIds.has(l.habitId)).length;
  }, [habits, habitLogs, todayKey]);

  const bossQuest: BossQuestState = useMemo(
    () => ({
      id: `boss_${todayKey}`,
      title: 'Daily Boss Quest: Prelims Precision Raid',
      description: 'Review 5 due Vocab cards + complete 1 Quantitative Aptitude habit today.',
      vocabTarget: 5,
      habitTarget: 1,
      bonusSc: 75,
      claimedDate: bossQuestClaimedDate,
    }),
    [todayKey, bossQuestClaimedDate]
  );

  const toggleMute = useCallback(() => {
    const next = !isMuted;
    soundFx.setMuted(next);
    setIsMuted(next);
  }, [isMuted]);

  const toggleAlarm = useCallback(async () => {
    const nextAlarm = !(profile.alarmEnabled ?? true);
    soundFx.setAlarmEnabled(nextAlarm);
    setProfile((prev) => ({ ...prev, alarmEnabled: nextAlarm }));
    if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          alarmEnabled: nextAlarm,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }
    pushToast(`Alarm Sound ${nextAlarm ? 'ON' : 'OFF'}`, 'info');
  }, [profile.alarmEnabled, isDemoMode, firebaseUser, pushToast]);

  const enterDemoArena = useCallback(
    (resetSandbox = false) => {
      const savedDemo = !resetSandbox ? readStoredSnapshot(DEMO_STORAGE_KEY) : null;
      const seed = createDemoSeedData('demo-aspirant');
      const today = getTodayKey();

      setIsDemoMode(true);
      if (savedDemo && savedDemo.profile.uid === 'demo-aspirant') {
        const sameDay = savedDemo.lastActiveDateKey === today;
        setProfile({
          ...savedDemo.profile,
          completedHabitIdsToday: sameDay ? savedDemo.profile.completedHabitIdsToday ?? [] : [],
        });
        setHabits(savedDemo.habits);
        setHabitLogs(savedDemo.habitLogs);
        setVocab(savedDemo.vocab);
        setSyllabus(savedDemo.syllabus);
        setTests(savedDemo.tests);
        setScLedger(savedDemo.scLedger);
        setShopPasses(savedDemo.shopPasses);
        setTodayVocabReviewedCount(sameDay ? savedDemo.todayVocabReviewedCount : 0);
        setBossQuestClaimedDate(savedDemo.bossQuestClaimedDate || '');
      } else {
        setProfile(seed.profile);
        setHabits(seed.habits);
        setHabitLogs(seed.habitLogs);
        setVocab(seed.vocab);
        setSyllabus(seed.syllabus);
        setTests(seed.tests);
        setScLedger(seed.scLedger);
        setShopPasses(seed.shopPasses);
        setTodayVocabReviewedCount(2);
        setBossQuestClaimedDate('');
      }
      setActiveAlarm(null);
      setGamePhase('PLAYING');
      setActiveTab('hub');
      soundFx.playEarn(false);
      pushToast(
        resetSandbox ? 'Demo Sandbox reset · 340 SC ready!' : 'Demo Sandbox loaded · 340 SC ready!',
        'info'
      );
    },
    [pushToast]
  );

  const loginWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const user = await signInWithGoogle();
      setIsDemoMode(false);
      activeCloudUidRef.current = user.uid;
      applyCleanAccountHydration(user);
      setGamePhase('PLAYING');
      setActiveTab('hub');
      soundFx.playEarn(true);
      pushToast(`Welcome, ${user.displayName || user.email || 'Aspirant'}!`, 'earn');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed';
      pushToast('Google Sign-In unavailable — check domain or use Email/Demo below.', 'warn');
      return { ok: false, error: msg };
    }
  }, [applyCleanAccountHydration, pushToast]);

  const loginWithEmail = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; needsVerification?: boolean }> => {
      try {
        const user = await signInWithEmail(email, password);
        if (!user.emailVerified) {
          pushToast('Please verify your email to enable Cloud Firestore sync (or explore Demo mode).', 'warn');
          return {
            ok: false,
            needsVerification: true,
            error:
              'Email address is not verified yet. Check your inbox or click Resend Verification.',
          };
        }
        setIsDemoMode(false);
        activeCloudUidRef.current = user.uid;
        applyCleanAccountHydration(user);
        setGamePhase('PLAYING');
        setActiveTab('hub');
        soundFx.playEarn(true);
        pushToast(`Welcome back, ${user.displayName || user.email || 'Aspirant'}!`, 'earn');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Email sign-in failed';
        return { ok: false, error: msg };
      }
    },
    [applyCleanAccountHydration, pushToast]
  );

  const registerAccountWithEmail = useCallback(
    async (
      email: string,
      password: string,
      displayName?: string
    ): Promise<{ ok: boolean; error?: string; needsVerification?: boolean }> => {
      try {
        const user = await registerWithEmail(email, password, displayName);
        pushToast('Account created! Verification link sent to your email.', 'info');
        if (!user.emailVerified) {
          return {
            ok: false,
            needsVerification: true,
            error:
              'Account created! Please verify your email via the link sent to your inbox, then click Refresh & Enter.',
          };
        }
        setIsDemoMode(false);
        activeCloudUidRef.current = user.uid;
        applyCleanAccountHydration(user);
        setGamePhase('PLAYING');
        setActiveTab('hub');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Account creation failed';
        return { ok: false, error: msg };
      }
    },
    [applyCleanAccountHydration, pushToast]
  );

  const resendVerification = useCallback(async () => {
    try {
      await resendVerificationEmail();
      pushToast('Verification email resent! Check your inbox.', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not resend email yet.', 'warn');
    }
  }, [pushToast]);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!firebaseUser) return false;
    await firebaseUser.reload();
    if (firebaseUser.emailVerified) {
      setIsDemoMode(false);
      activeCloudUidRef.current = firebaseUser.uid;
      applyCleanAccountHydration(firebaseUser);
      setGamePhase('PLAYING');
      setActiveTab('hub');
      soundFx.playEarn(true);
      pushToast('Email verified! Cloud Firestore sync active.', 'earn');
      return true;
    }
    pushToast('Email still unverified. Please click the link in your inbox first.', 'warn');
    return false;
  }, [firebaseUser, applyCleanAccountHydration, pushToast]);

  const logoutSession = useCallback(async () => {
    await signOutGoogle();
    activeCloudUidRef.current = null;
    setSheetsToken(null);
    setSheetsEmail(null);
    setIsDemoMode(false);
    const fresh = createFreshUserData('guest');
    setProfile(fresh.profile);
    setHabits(fresh.habits);
    setHabitLogs(fresh.habitLogs);
    setVocab(fresh.vocab);
    setSyllabus(fresh.syllabus);
    setTests(fresh.tests);
    setScLedger(fresh.scLedger);
    setShopPasses(fresh.shopPasses);
    setTodayVocabReviewedCount(0);
    setBossQuestClaimedDate('');
    setActiveAlarm(null);
    setGamePhase('TITLE_MENU');
    pushToast('Signed out cleanly.', 'info');
  }, [pushToast]);

  const setThemePreset = useCallback(
    async (preset: ThemePresetId) => {
      setProfile((prev) => ({ ...prev, themePreset: preset }));
      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            themePreset: preset,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
    },
    [isDemoMode, firebaseUser]
  );

  const setThemeSubMode = useCallback(
    async (subMode: ThemeSubMode) => {
      setProfile((prev) => ({ ...prev, themeSubMode: subMode }));
      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            themeSubMode: subMode,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
    },
    [isDemoMode, firebaseUser]
  );

  const updateProfileMeta = useCallback(
    async (input: { displayName: string; mobileNumber?: string; targetExam: string }) => {
      const safeName = clampStr(input.displayName, 100) || profile.displayName;
      const safeMobile =
        input.mobileNumber !== undefined
          ? clampStr(input.mobileNumber, 24)
          : profile.mobileNumber || '';
      const safeExam = clampStr(input.targetExam, 60) || profile.targetExam;
      setProfile((prev) => ({
        ...prev,
        displayName: safeName,
        mobileNumber: safeMobile,
        targetExam: safeExam,
      }));
      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            displayName: safeName,
            mobileNumber: safeMobile,
            targetExam: safeExam,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
      pushToast('Aspirant profile updated.', 'info');
    },
    [isDemoMode, firebaseUser, profile.displayName, profile.mobileNumber, profile.targetExam, pushToast]
  );

  const resetAllData = useCallback(async () => {
    const fresh = createFreshUserData(profile.uid, {
      displayName: profile.displayName,
      email: profile.email,
      mobileNumber: profile.mobileNumber,
      photoUrl: profile.photoUrl,
      targetExam: profile.targetExam,
      alarmEnabled: profile.alarmEnabled ?? true,
      themePreset: profile.themePreset,
      themeSubMode: profile.themeSubMode || 'original',
    });

    // Optimistically wipe state immediately
    setProfile(fresh.profile);
    setHabits([]);
    setHabitLogs([]);
    setVocab([]);
    setSyllabus([]);
    setTests([]);
    setScLedger([]);
    setShopPasses([]);
    setTodayVocabReviewedCount(0);
    setBossQuestClaimedDate('');
    setActiveAlarm(null);

    if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
      const uid = firebaseUser.uid;
      try {
        const subcollections = [
          'habits',
          'habitLogs',
          'vocab',
          'syllabus',
          'tests',
          'shopPasses',
          'scLedger',
        ] as const;

        const allRefs: Array<ReturnType<typeof doc>> = [];
        for (const sub of subcollections) {
          const snap = await getDocs(query(collection(db, 'users', uid, sub), where('uid', '==', uid)));
          snap.docs.forEach((d) => allRefs.push(d.ref));
        }

        // Delete subcollection documents in safe chunks of 400
        for (let i = 0; i < allRefs.length; i += 400) {
          const batch = writeBatch(db);
          allRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
          await batch.commit();
        }

        // Reset master user profile counters back to zero
        await updateDoc(doc(db, 'users', uid), {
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
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }
    }

    soundFx.playRevoke();
    pushToast('All study data wiped — fresh 0 SC slate ready!', 'info');
  }, [isDemoMode, firebaseUser, profile, pushToast]);

  // Optimistic (<16ms) Habit Earn & Undo Transaction with Set-based Combo Anti-Cheat
  const toggleHabitToday = useCallback(
    async (habit: Habit) => {
      const today = getTodayKey();
      const logId = `${today}_${habit.id}`;
      const existingLog = habitLogs.find((l) => l.id === logId);

      // Snapshot previous state for atomic rollback if Firestore fails
      const prevProfile = profile;
      const prevLogs = habitLogs;
      const prevLedger = scLedger;

      const baseCompletedSet = new Set<string>([
        ...(profile.completedHabitIdsToday ?? []),
        ...habitLogs.filter((l) => l.dateKey === today).map((l) => l.habitId),
      ]);

      const currentLifetimeEarned =
        profile.lifetimeScEarned ??
        scLedger
          .filter((tx) => tx.type === 'EARN' || tx.type === 'REVOKE')
          .reduce((sum, tx) => sum + (tx.type === 'EARN' ? tx.amount : -tx.amount), 0);

      if (existingLog) {
        // UNDO COMPLETION: remove habit from today's Set and decrement combo safely
        const revokeAmount = existingLog.scAwarded;
        const nextBalance = Math.max(0, profile.scBalance - revokeAmount);
        const nextLifetimeEarned = Math.max(0, currentLifetimeEarned - revokeAmount);
        const wasInSet = baseCompletedSet.has(habit.id);
        baseCompletedSet.delete(habit.id);
        const nextCompletedIds = Array.from(baseCompletedSet).slice(0, 100);
        const nextCombo = wasInSet ? Math.max(0, profile.comboCount - 1) : profile.comboCount;

        // Instantaneous (<16ms) optimistic UI update before Firestore sync
        soundFx.playRevoke();
        setHabitLogs((prev) => prev.filter((l) => l.id !== logId));
        setProfile((prev) => ({
          ...prev,
          scBalance: nextBalance,
          lifetimeScEarned: nextLifetimeEarned,
          comboCount: nextCombo,
          completedHabitIdsToday: nextCompletedIds,
        }));
        setScLedger((prev) => [
          {
            id: makeId('tx'),
            uid: profile.uid,
            type: 'REVOKE',
            source: 'HABIT_UNDO',
            amount: revokeAmount,
            refId: habit.id,
            note: `Unchecked "${habit.title}"`,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        pushToast(`Revoked -${revokeAmount} SC (habit unchecked)`, 'warn');

        if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
          const uid = firebaseUser.uid;
          try {
            const batch = writeBatch(db);
            batch.delete(doc(db, 'users', uid, 'habitLogs', logId));
            batch.update(doc(db, 'users', uid), {
              scBalance: nextBalance,
              lifetimeScEarned: nextLifetimeEarned,
              comboCount: nextCombo,
              completedHabitIdsToday: nextCompletedIds,
              updatedAt: serverTimestamp(),
            });
            batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
              uid,
              type: 'REVOKE',
              source: 'HABIT_UNDO',
              amount: revokeAmount,
              refId: habit.id,
              note: clampStr(`Unchecked "${habit.title}"`, 240),
              createdAt: serverTimestamp(),
            });
            await batch.commit();
          } catch (err) {
            setProfile(prevProfile);
            setHabitLogs(prevLogs);
            setScLedger(prevLedger);
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}/habitLogs/${logId}`);
          }
        }
        return;
      }

      // MARK COMPLETE: Set-based unique habit tracking prevents combo re-toggle inflation
      const nowMs = Date.now();
      const withinWindow = nowMs - profile.lastComboAt < 90 * 60 * 1000;
      const alreadyCountedToday = baseCompletedSet.has(habit.id);
      baseCompletedSet.add(habit.id);
      const nextCompletedIds = Array.from(baseCompletedSet).slice(0, 100);

      const nextCombo = alreadyCountedToday
        ? profile.comboCount
        : withinWindow
          ? profile.comboCount + 1
          : 1;
      const multiplier = nextCombo >= 3 ? 1.25 : 1;
      const earnedSc = Math.round(habit.scReward * multiplier);
      const earnedXp = earnedSc;

      const activeHabits = habits.filter((h) => !h.isDeleted);
      const completedAfterThis =
        activeHabits.filter(
          (h) => h.id === habit.id || habitLogs.some((l) => l.dateKey === today && l.habitId === h.id)
        ).length === activeHabits.length && activeHabits.length > 0;
      const grantAllClear = completedAfterThis && profile.dailyAllClearDate !== today;
      const allClearBonus = grantAllClear ? 50 : 0;

      const totalScGain = earnedSc + allClearBonus;
      const nextBalance = profile.scBalance + totalScGain;
      const nextLifetimeEarned = currentLifetimeEarned + totalScGain;
      const nextXp = profile.totalXp + earnedXp + allClearBonus;
      const nextRank = getRankForXp(nextXp).title;
      const nextStreak =
        profile.streakDays === 0 ? 1 : profile.streakDays;

      const newLog: HabitLog = {
        id: logId,
        uid: profile.uid,
        habitId: habit.id,
        dateKey: today,
        scAwarded: earnedSc,
        completedAtMs: nowMs,
      };
      const entries: ScLedgerEntry[] = [
        {
          id: makeId('tx'),
          uid: profile.uid,
          type: 'EARN',
          source: 'HABIT',
          amount: earnedSc,
          refId: habit.id,
          note: clampStr(`${habit.title}${multiplier > 1 ? ' (1.25x Flow)' : ''}`, 240),
          createdAtMs: nowMs,
        },
      ];
      if (grantAllClear) {
        entries.unshift({
          id: makeId('tx'),
          uid: profile.uid,
          type: 'EARN',
          source: 'DAILY_ALL_CLEAR',
          amount: 50,
          refId: today,
          note: '100% Daily All-Clear Bonus!',
          createdAtMs: nowMs + 1,
        });
      }

      // Instantaneous (<16ms) optimistic UI update before syncing to Firestore
      soundFx.playEarn(nextCombo >= 3);
      setHabitLogs((prev) => [...prev, newLog]);
      setProfile((prev) => ({
        ...prev,
        scBalance: nextBalance,
        lifetimeScEarned: nextLifetimeEarned,
        totalXp: nextXp,
        rankTitle: nextRank,
        streakDays: nextStreak,
        comboCount: nextCombo,
        lastComboAt: nowMs,
        completedHabitIdsToday: nextCompletedIds,
        dailyAllClearDate: grantAllClear ? today : prev.dailyAllClearDate,
      }));
      setScLedger((prev) => [...entries, ...prev]);

      if (grantAllClear) {
        setAllClearCelebrationNonce((n) => n + 1);
        pushToast(`+${earnedSc} SC + 50 SC Daily All-Clear Bonus!`, 'earn');
      } else if (nextCombo >= 3) {
        pushToast(`+${earnedSc} SC (1.25x Flow-State Combo!)`, 'earn');
      } else {
        pushToast(`+${earnedSc} SC earned`, 'earn');
      }

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'users', uid, 'habitLogs', logId), {
            uid,
            habitId: habit.id,
            dateKey: today,
            scAwarded: earnedSc,
            completedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'users', uid), {
            scBalance: nextBalance,
            lifetimeScEarned: nextLifetimeEarned,
            totalXp: nextXp,
            rankTitle: nextRank,
            streakDays: nextStreak,
            comboCount: nextCombo,
            lastComboAt: nowMs,
            completedHabitIdsToday: nextCompletedIds,
            dailyAllClearDate: grantAllClear ? today : profile.dailyAllClearDate,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
            uid,
            type: 'EARN',
            source: 'HABIT',
            amount: earnedSc,
            refId: habit.id,
            note: clampStr(`${habit.title}${multiplier > 1 ? ' (1.25x Flow)' : ''}`, 240),
            createdAt: serverTimestamp(),
          });
          if (grantAllClear) {
            batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
              uid,
              type: 'EARN',
              source: 'DAILY_ALL_CLEAR',
              amount: 50,
              refId: today,
              note: '100% Daily All-Clear Bonus!',
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          setProfile(prevProfile);
          setHabitLogs(prevLogs);
          setScLedger(prevLedger);
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/habitLogs/${logId}`);
        }
      }
    },
    [habitLogs, habits, scLedger, isDemoMode, firebaseUser, profile, pushToast]
  );

  const replayAllClearCelebration = useCallback(() => {
    soundFx.playEarn(true);
    setAllClearCelebrationNonce((n) => n + 1);
  }, []);

  const createHabit = useCallback(
    async (input: { title: string; subjectId: SubjectId; topic: string; scReward: number }) => {
      const id = makeId('hab');
      const reward = Math.min(100, Math.max(5, Math.round(input.scReward)));
      const title = clampStr(input.title, 120);
      const topic = clampStr(input.topic, 120);
      if (!title) return;

      setHabits((prev) => [
        {
          id,
          uid: profile.uid,
          title,
          subjectId: input.subjectId,
          topic,
          scReward: reward,
          frequency: 'daily',
          isDeleted: false,
          deletedAt: 0,
        },
        ...prev,
      ]);

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          await setDoc(doc(db, 'users', uid, 'habits', id), {
            uid,
            title,
            subjectId: input.subjectId,
            topic,
            scReward: reward,
            frequency: 'daily',
            isDeleted: false,
            deletedAt: 0,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/habits/${id}`);
        }
      }
      pushToast(`Added habit "${title}" (+${reward} SC)`, 'info');
    },
    [isDemoMode, firebaseUser, profile.uid, pushToast]
  );

  const softDeleteItem = useCallback(
    async (kind: 'habits' | 'vocab' | 'syllabus', id: string) => {
      const nowMs = Date.now();
      if (kind === 'habits')
        setHabits((p) => p.map((x) => (x.id === id ? { ...x, isDeleted: true, deletedAt: nowMs } : x)));
      if (kind === 'vocab')
        setVocab((p) => p.map((x) => (x.id === id ? { ...x, isDeleted: true, deletedAt: nowMs } : x)));
      if (kind === 'syllabus')
        setSyllabus((p) => p.map((x) => (x.id === id ? { ...x, isDeleted: true, deletedAt: nowMs } : x)));

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          await updateDoc(doc(db, 'users', uid, kind, id), { isDeleted: true, deletedAt: nowMs });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/${kind}/${id}`);
        }
      }
      pushToast('Moved to 30-Day Recycle Bin', 'info');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const restoreItem = useCallback(
    async (kind: 'habits' | 'vocab' | 'syllabus', id: string) => {
      if (kind === 'habits')
        setHabits((p) => p.map((x) => (x.id === id ? { ...x, isDeleted: false, deletedAt: 0 } : x)));
      if (kind === 'vocab')
        setVocab((p) => p.map((x) => (x.id === id ? { ...x, isDeleted: false, deletedAt: 0 } : x)));
      if (kind === 'syllabus')
        setSyllabus((p) => p.map((x) => (x.id === id ? { ...x, isDeleted: false, deletedAt: 0 } : x)));

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          await updateDoc(doc(db, 'users', uid, kind, id), { isDeleted: false, deletedAt: 0 });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/${kind}/${id}`);
        }
      }
      soundFx.playEarn(false);
      pushToast('Restored from Recycle Bin', 'earn');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const permanentDeleteItem = useCallback(
    async (kind: 'habits' | 'vocab' | 'syllabus', id: string) => {
      if (kind === 'habits') setHabits((p) => p.filter((x) => x.id !== id));
      if (kind === 'vocab') setVocab((p) => p.filter((x) => x.id !== id));
      if (kind === 'syllabus') setSyllabus((p) => p.filter((x) => x.id !== id));

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          await deleteDoc(doc(db, 'users', uid, kind, id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/${kind}/${id}`);
        }
      }
      pushToast('Permanently deleted', 'warn');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  // Day 0, 1, 3, 7, 14, 30 Spaced Repetition grading
  const reviewVocabWord = useCallback(
    async (word: VocabWord, grade: 'forgot' | 'hard' | 'good' | 'easy'): Promise<number> => {
      const today = getTodayKey();
      const currIdx = Math.max(0, SRS_STAGES.indexOf(word.stage as (typeof SRS_STAGES)[number]));
      let nextIdx = currIdx;
      let baseReward = 0;

      if (grade === 'forgot') {
        nextIdx = 0;
        baseReward = 0;
      } else if (grade === 'hard') {
        nextIdx = Math.min(SRS_STAGES.length - 1, currIdx + 1);
        baseReward = 1;
      } else if (grade === 'good') {
        nextIdx = Math.min(SRS_STAGES.length - 1, currIdx + 1);
        baseReward = 2;
      } else {
        nextIdx = Math.min(SRS_STAGES.length - 1, currIdx + 2);
        baseReward = 2;
      }

      const nextStage = SRS_STAGES[nextIdx];
      const nextReview = grade === 'forgot' ? today : addDaysToKey(today, Math.max(1, nextStage));
      const alreadyRewardedToday = word.lastRewardCycle === today;
      const scGain = alreadyRewardedToday ? 0 : baseReward;

      setTodayVocabReviewedCount((c) => c + 1);
      if (scGain > 0) soundFx.playEarn(false);
      else soundFx.playFlip();

      const nextBalance = profile.scBalance + scGain;
      const nextLifetimeEarned = (profile.lifetimeScEarned ?? 0) + scGain;
      const nextXp = profile.totalXp + (scGain > 0 ? scGain : 1);
      const nextRank = getRankForXp(nextXp).title;

      setVocab((prev) =>
        prev.map((w) =>
          w.id === word.id
            ? {
                ...w,
                stage: nextStage,
                nextReview,
                lastRewardCycle: scGain > 0 ? today : w.lastRewardCycle,
              }
            : w
        )
      );
      setProfile((prev) => ({
        ...prev,
        scBalance: nextBalance,
        lifetimeScEarned: nextLifetimeEarned,
        totalXp: nextXp,
        rankTitle: nextRank,
      }));
      if (scGain > 0) {
        setScLedger((prev) => [
          {
            id: makeId('tx'),
            uid: profile.uid,
            type: 'EARN',
            source: 'VOCAB_SRS',
            amount: scGain,
            refId: word.id,
            note: `SRS "${word.word}" -> Day ${nextStage}`,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
      }

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', uid, 'vocab', word.id), {
            stage: nextStage,
            nextReview,
            lastRewardCycle: scGain > 0 ? today : word.lastRewardCycle,
          });
          batch.update(doc(db, 'users', uid), {
            scBalance: nextBalance,
            lifetimeScEarned: nextLifetimeEarned,
            totalXp: nextXp,
            rankTitle: nextRank,
            updatedAt: serverTimestamp(),
          });
          if (scGain > 0) {
            batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
              uid,
              type: 'EARN',
              source: 'VOCAB_SRS',
              amount: scGain,
              refId: word.id,
              note: clampStr(`SRS "${word.word}" -> Day ${nextStage}`, 240),
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vocab/${word.id}`);
        }
      }
      return scGain;
    },
    [isDemoMode, firebaseUser, profile]
  );

  const awardVocabQuizResult = useCallback(
    async (
      correctCount: number,
      totalCount: number,
      missedWordIds: string[]
    ): Promise<{ scGain: number; flaggedCount: number }> => {
      const today = getTodayKey();
      const perfect = totalCount > 0 && correctCount === totalCount;
      const scGain = Math.max(0, correctCount * 3 + (perfect ? 15 : 0));
      const uniqueMissed = Array.from(new Set(missedWordIds));
      const missedSet = new Set(uniqueMissed);
      const activeVocabMap = new Map(vocab.filter((w) => !w.isDeleted).map((w) => [w.id, w]));
      const validMissed = uniqueMissed.filter((id) => activeVocabMap.has(id));

      setTodayVocabReviewedCount((c) => c + Math.max(0, totalCount));
      if (scGain > 0) soundFx.playEarn(perfect);
      else soundFx.playFlip();

      const nextBalance = profile.scBalance + scGain;
      const nextLifetimeEarned = (profile.lifetimeScEarned ?? 0) + scGain;
      const nextXp = profile.totalXp + Math.max(1, scGain);
      const nextRank = getRankForXp(nextXp).title;

      if (validMissed.length > 0) {
        setVocab((prev) =>
          prev.map((w) =>
            missedSet.has(w.id) ? { ...w, stage: Math.min(w.stage, 1), nextReview: today } : w
          )
        );
      }
      setProfile((prev) => ({
        ...prev,
        scBalance: nextBalance,
        lifetimeScEarned: nextLifetimeEarned,
        totalXp: nextXp,
        rankTitle: nextRank,
      }));
      if (scGain > 0) {
        setScLedger((prev) => [
          {
            id: makeId('tx'),
            uid: profile.uid,
            type: 'EARN',
            source: 'VOCAB_QUIZ',
            amount: scGain,
            refId: `quiz_${today}_${totalCount}`,
            note: clampStr(
              `Vocab Quiz ${correctCount}/${totalCount}${perfect ? ' (+15 SC 100% Bonus)' : ''}`,
              240
            ),
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
      }

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', uid), {
            scBalance: nextBalance,
            lifetimeScEarned: nextLifetimeEarned,
            totalXp: nextXp,
            rankTitle: nextRank,
            updatedAt: serverTimestamp(),
          });
          if (scGain > 0) {
            batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
              uid,
              type: 'EARN',
              source: 'VOCAB_QUIZ',
              amount: scGain,
              refId: `quiz_${today}_${totalCount}`,
              note: clampStr(
                `Vocab Quiz ${correctCount}/${totalCount}${perfect ? ' (+15 SC 100% Bonus)' : ''}`,
                240
              ),
              createdAt: serverTimestamp(),
            });
          }
          for (const wordId of validMissed) {
            const w = activeVocabMap.get(wordId);
            if (!w) continue;
            batch.update(doc(db, 'users', uid, 'vocab', wordId), {
              stage: Math.min(Math.max(0, w.stage), 1),
              nextReview: today,
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vocab`);
        }
      }

      if (scGain > 0) {
        pushToast(
          perfect
            ? `Perfect ${correctCount}/${totalCount} Quiz! +${scGain} SC (incl. +15 SC Bonus)`
            : `Vocab Quiz complete: +${scGain} SC (${correctCount}/${totalCount})`,
          'earn'
        );
      } else {
        pushToast(
          `Quiz finished · ${validMissed.length} missed words flagged Hard for today's SRS queue`,
          'info'
        );
      }

      return { scGain, flaggedCount: validMissed.length };
    },
    [vocab, isDemoMode, firebaseUser, profile, pushToast]
  );

  const addVocabBatch = useCallback(
    async (
      items: Array<
        Omit<VocabWord, 'id' | 'uid' | 'isDeleted' | 'deletedAt' | 'stage' | 'nextReview' | 'lastRewardCycle'>
      >
    ): Promise<number> => {
      if (items.length === 0) return 0;
      const today = getTodayKey();
      const targetItems = items.slice(0, 200);

      if (isDemoMode || !firebaseUser) {
        const created: VocabWord[] = targetItems.map((item) => ({
          id: makeId('voc'),
          uid: profile.uid,
          word: clampStr(item.word, 80),
          phonetic: clampStr(item.phonetic, 80),
          hindi: clampStr(item.hindi, 160),
          english: clampStr(item.english, 300) || 'Definition pending',
          example: clampStr(item.example, 400),
          pos: clampStr(item.pos, 40) || 'Noun',
          synonyms: clampStr(item.synonyms, 200),
          antonyms: clampStr(item.antonyms, 200),
          mnemonic: clampStr(item.mnemonic, 300),
          examTag: clampStr(item.examTag, 80) || 'Banking',
          stage: 0,
          nextReview: today,
          lastRewardCycle: '',
          isDeleted: false,
          deletedAt: 0,
        }));
        setVocab((prev) => [...created, ...prev]);
      } else {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          for (const item of targetItems) {
            const id = makeId('voc');
            batch.set(doc(db, 'users', uid, 'vocab', id), {
              uid,
              word: clampStr(item.word, 80),
              phonetic: clampStr(item.phonetic, 80),
              hindi: clampStr(item.hindi, 160),
              english: clampStr(item.english, 300) || 'Definition pending',
              example: clampStr(item.example, 400),
              pos: clampStr(item.pos, 40) || 'Noun',
              synonyms: clampStr(item.synonyms, 200),
              antonyms: clampStr(item.antonyms, 200),
              mnemonic: clampStr(item.mnemonic, 300),
              examTag: clampStr(item.examTag, 80) || 'Banking',
              stage: 0,
              nextReview: today,
              lastRewardCycle: '',
              isDeleted: false,
              deletedAt: 0,
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vocab`);
        }
      }
      soundFx.playEarn(false);
      pushToast(`Imported ${targetItems.length} vocabulary words`, 'earn');
      return targetItems.length;
    },
    [isDemoMode, firebaseUser, profile.uid, pushToast]
  );

  const updateVocabMnemonic = useCallback(
    async (wordId: string, mnemonic: string, example?: string) => {
      const safeMnemonic = clampStr(mnemonic, 300);
      const safeExample = example !== undefined ? clampStr(example, 400) : undefined;
      setVocab((prev) =>
        prev.map((w) =>
          w.id === wordId
            ? { ...w, mnemonic: safeMnemonic, example: safeExample ?? w.example }
            : w
        )
      );
      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        const payload: Record<string, string> = { mnemonic: safeMnemonic };
        if (safeExample !== undefined) payload.example = safeExample;
        try {
          await updateDoc(doc(db, 'users', uid, 'vocab', wordId), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/vocab/${wordId}`);
        }
      }
    },
    [isDemoMode, firebaseUser]
  );

  // Focus Cloak Session reward (+1 SC / 2 mins, requires >= 15 mins verified focus)
  const awardFocusSession = useCallback(
    async (minutes: number, subjectId: SubjectId, label: string): Promise<number> => {
      if (minutes < 15) {
        pushToast('Focus sessions need at least 15 minutes to earn SC.', 'warn');
        return 0;
      }
      const nowMs = Date.now();
      const withinWindow = nowMs - profile.lastComboAt < 90 * 60 * 1000;
      const nextCombo = withinWindow ? profile.comboCount + 1 : 1;
      const multiplier = nextCombo >= 3 ? 1.25 : 1;
      const baseSc = Math.floor(minutes / 2);
      const scGain = Math.round(baseSc * multiplier);

      const nextBalance = profile.scBalance + scGain;
      const nextLifetimeEarned = (profile.lifetimeScEarned ?? 0) + scGain;
      const nextXp = profile.totalXp + scGain;
      const nextRank = getRankForXp(nextXp).title;

      soundFx.playTimerComplete();
      setProfile((prev) => ({
        ...prev,
        scBalance: nextBalance,
        lifetimeScEarned: nextLifetimeEarned,
        totalXp: nextXp,
        rankTitle: nextRank,
        comboCount: nextCombo,
        lastComboAt: nowMs,
      }));
      setScLedger((prev) => [
        {
          id: makeId('tx'),
          uid: profile.uid,
          type: 'EARN',
          source: 'FOCUS_CLOAK',
          amount: scGain,
          refId: subjectId,
          note: clampStr(`${minutes}m ${label}${multiplier > 1 ? ' (1.25x Flow)' : ''}`, 240),
          createdAtMs: nowMs,
        },
        ...prev,
      ]);

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', uid), {
            scBalance: nextBalance,
            lifetimeScEarned: nextLifetimeEarned,
            totalXp: nextXp,
            rankTitle: nextRank,
            comboCount: nextCombo,
            lastComboAt: nowMs,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
            uid,
            type: 'EARN',
            source: 'FOCUS_CLOAK',
            amount: scGain,
            refId: subjectId,
            note: clampStr(`${minutes}m ${label}${multiplier > 1 ? ' (1.25x Flow)' : ''}`, 240),
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/scLedger`);
        }
      }
      pushToast(`Focus complete! +${scGain} SC awarded`, 'earn');
      return scGain;
    },
    [isDemoMode, firebaseUser, profile, pushToast]
  );

  // Mock Test Boss Raid Logger
  const logMockTest = useCallback(
    async (input: {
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
    }): Promise<number> => {
      let baseSc = 80;
      let bonusNote = '';
      if (input.testType === 'SECTIONAL') {
        baseSc = 80;
        if (input.accuracy >= 85) {
          baseSc += 20;
          bonusNote = ' (+20 SC >=85% accuracy)';
        }
      } else if (input.mockTier === 'MAINS') {
        baseSc = 250;
        if (input.percentile >= 90) {
          baseSc += 50;
          bonusNote = ' (+50 SC 90+ %ile)';
        }
      } else {
        baseSc = 150;
        if (input.percentile >= 90) {
          baseSc += 50;
          bonusNote = ' (+50 SC 90+ %ile)';
        }
      }

      const id = makeId('mock');
      const nextBalance = profile.scBalance + baseSc;
      const nextLifetimeEarned = (profile.lifetimeScEarned ?? 0) + baseSc;
      const nextXp = profile.totalXp + baseSc;
      const nextRank = getRankForXp(nextXp).title;
      soundFx.playEarn(true);

      const rec: MockTestRecord = {
        id,
        uid: profile.uid,
        testType: input.testType,
        mockTier: input.mockTier,
        examTitle: clampStr(input.examTitle, 120),
        examCategory: clampStr(input.examCategory || '', 40) || undefined,
        topicTag: clampStr(input.topicTag || '', 80) || undefined,
        subjectId: clampStr(input.subjectId, 32),
        score: Number(input.score),
        maxScore: Number(input.maxScore),
        accuracy: Number(input.accuracy),
        percentile: Number(input.percentile),
        scEarned: baseSc,
        takenAtMs: Date.now(),
      };
      setTests((prev) => [rec, ...prev]);
      setProfile((prev) => ({
        ...prev,
        scBalance: nextBalance,
        lifetimeScEarned: nextLifetimeEarned,
        totalXp: nextXp,
        rankTitle: nextRank,
      }));
      setScLedger((prev) => [
        {
          id: makeId('tx'),
          uid: profile.uid,
          type: 'EARN',
          source: input.testType,
          amount: baseSc,
          refId: id,
          note: clampStr(`${input.examTitle}${bonusNote}`, 240),
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          const payload: Record<string, unknown> = {
            uid,
            testType: input.testType,
            mockTier: input.mockTier,
            examTitle: clampStr(input.examTitle, 120),
            subjectId: clampStr(input.subjectId, 32),
            score: Number(input.score),
            maxScore: Number(input.maxScore),
            accuracy: Number(input.accuracy),
            percentile: Number(input.percentile),
            scEarned: baseSc,
            takenAt: serverTimestamp(),
          };
          if (rec.examCategory) payload.examCategory = rec.examCategory;
          if (rec.topicTag) payload.topicTag = rec.topicTag;

          batch.set(doc(db, 'users', uid, 'tests', id), payload);
          batch.update(doc(db, 'users', uid), {
            scBalance: nextBalance,
            lifetimeScEarned: nextLifetimeEarned,
            totalXp: nextXp,
            rankTitle: nextRank,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
            uid,
            type: 'EARN',
            source: input.testType,
            amount: baseSc,
            refId: id,
            note: clampStr(`${input.examTitle}${bonusNote}`, 240),
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tests/${id}`);
        }
      }

      pushToast(`Boss Raid logged! +${baseSc} SC${bonusNote}`, 'earn');
      return baseSc;
    },
    [isDemoMode, firebaseUser, profile, pushToast]
  );

  const updateSyllabusStatus = useCallback(
    async (topicId: string, status: SyllabusStatus) => {
      soundFx.playFlip();
      setSyllabus((prev) => prev.map((t) => (t.id === topicId ? { ...t, status } : t)));
      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          await updateDoc(doc(db, 'users', uid, 'syllabus', topicId), { status });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/syllabus/${topicId}`);
        }
      }
    },
    [isDemoMode, firebaseUser]
  );

  const addSyllabusBatch = useCallback(
    async (
      items: Array<{
        subjectId: SubjectId;
        chapter: string;
        status: SyllabusStatus;
        priority: SyllabusPriority;
        targetDate: string;
      }>
    ): Promise<number> => {
      if (items.length === 0) return 0;
      const targetItems = items.slice(0, 200);
      if (isDemoMode || !firebaseUser) {
        const created: SyllabusTopic[] = targetItems.map((item) => ({
          id: makeId('syl'),
          uid: profile.uid,
          subjectId: item.subjectId,
          chapter: clampStr(item.chapter, 160),
          status: item.status,
          priority: item.priority,
          targetDate: clampStr(item.targetDate, 20),
          isDeleted: false,
          deletedAt: 0,
        }));
        setSyllabus((prev) => [...created, ...prev]);
      } else {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          for (const item of targetItems) {
            const id = makeId('syl');
            batch.set(doc(db, 'users', uid, 'syllabus', id), {
              uid,
              subjectId: item.subjectId,
              chapter: clampStr(item.chapter, 160),
              status: item.status,
              priority: item.priority,
              targetDate: clampStr(item.targetDate, 20),
              isDeleted: false,
              deletedAt: 0,
              createdAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/syllabus`);
        }
      }
      soundFx.playEarn(false);
      pushToast(`Imported ${targetItems.length} syllabus chapters`, 'earn');
      return targetItems.length;
    },
    [isDemoMode, firebaseUser, profile.uid, pushToast]
  );

  const purchaseShopItem = useCallback(
    async (item: ShopCatalogItem): Promise<boolean> => {
      if (profile.scBalance < item.scCost) {
        soundFx.playLocked();
        pushToast(`Need ${item.scCost - profile.scBalance} more SC to unlock ${item.label}`, 'warn');
        return false;
      }

      const nextBalance = profile.scBalance - item.scCost;
      const nextLifetimeSpent = (profile.lifetimeScSpent ?? 0) + item.scCost;
      const nextShields = item.category === 'SHIELD' ? profile.streakShields + 1 : profile.streakShields;
      const passId = makeId('pass');
      soundFx.playSpend();

      setProfile((prev) => ({
        ...prev,
        scBalance: nextBalance,
        lifetimeScSpent: nextLifetimeSpent,
        streakShields: nextShields,
      }));
      setScLedger((prev) => [
        {
          id: makeId('tx'),
          uid: profile.uid,
          type: 'SPEND',
          source: 'LEISURE_SHOP',
          amount: item.scCost,
          refId: passId,
          note: `Purchased ${item.label}`,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
      if (item.category !== 'SHIELD') {
        setShopPasses((prev) => [
          {
            id: passId,
            uid: profile.uid,
            category: item.category,
            label: item.label,
            durationMinutes: item.durationMinutes,
            scCost: item.scCost,
            status: 'INVENTORY',
            activatedAt: 0,
            expiresAt: 0,
            purchasedAtMs: Date.now(),
          },
          ...prev,
        ]);
      }

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', uid), {
            scBalance: nextBalance,
            lifetimeScSpent: nextLifetimeSpent,
            streakShields: nextShields,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
            uid,
            type: 'SPEND',
            source: 'LEISURE_SHOP',
            amount: item.scCost,
            refId: passId,
            note: clampStr(`Purchased ${item.label}`, 240),
            createdAt: serverTimestamp(),
          });
          if (item.category !== 'SHIELD') {
            batch.set(doc(db, 'users', uid, 'shopPasses', passId), {
              uid,
              category: item.category,
              label: clampStr(item.label, 100),
              durationMinutes: item.durationMinutes,
              scCost: item.scCost,
              status: 'INVENTORY',
              activatedAt: 0,
              expiresAt: 0,
              purchasedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/shopPasses/${passId}`);
        }
      }

      pushToast(
        item.category === 'SHIELD'
          ? 'Streak Freeze Shield equipped!'
          : `Unlocked "${item.label}" — activate anytime from Inventory!`,
        'spend'
      );
      return true;
    },
    [isDemoMode, firebaseUser, profile, pushToast]
  );

  const activateShopPass = useCallback(
    async (pass: ShopPass) => {
      if (pass.status !== 'INVENTORY') return;
      const nowMs = Date.now();
      const expiresAt = nowMs + pass.durationMinutes * 60 * 1000;
      soundFx.playSpend();

      setShopPasses((prev) =>
        prev.map((p) => (p.id === pass.id ? { ...p, status: 'ACTIVE', activatedAt: nowMs, expiresAt } : p))
      );

      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          await updateDoc(doc(db, 'users', uid, 'shopPasses', pass.id), {
            status: 'ACTIVE',
            activatedAt: nowMs,
            expiresAt,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/shopPasses/${pass.id}`);
        }
      }
      pushToast(`Activated "${pass.label}" countdown HUD!`, 'spend');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const endActivePassEarly = useCallback(
    async (passId: string) => {
      soundFx.playRevoke();
      setShopPasses((prev) => prev.map((p) => (p.id === passId ? { ...p, status: 'CONSUMED' } : p)));
      if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
        const uid = firebaseUser.uid;
        try {
          await updateDoc(doc(db, 'users', uid, 'shopPasses', passId), {
            status: 'CONSUMED',
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/shopPasses/${passId}`);
        }
      }
      pushToast('Leisure pass ended early — back to study mode!', 'info');
    },
    [isDemoMode, firebaseUser, pushToast]
  );

  const claimBossQuest = useCallback(async () => {
    const today = getTodayKey();
    if (bossQuestClaimedDate === today) return;
    if (todayVocabReviewedCount < bossQuest.vocabTarget || todayQuantDoneCount < bossQuest.habitTarget) {
      soundFx.playLocked();
      pushToast('Complete the Daily Boss Quest objectives first!', 'warn');
      return;
    }

    const bonus = bossQuest.bonusSc;
    const nextBalance = profile.scBalance + bonus;
    const nextLifetimeEarned = (profile.lifetimeScEarned ?? 0) + bonus;
    const nextXp = profile.totalXp + bonus;
    const nextRank = getRankForXp(nextXp).title;
    setBossQuestClaimedDate(today);
    soundFx.playEarn(true);

    setProfile((prev) => ({
      ...prev,
      scBalance: nextBalance,
      lifetimeScEarned: nextLifetimeEarned,
      totalXp: nextXp,
      rankTitle: nextRank,
    }));
    setScLedger((prev) => [
      {
        id: makeId('tx'),
        uid: profile.uid,
        type: 'EARN',
        source: 'DAILY_BOSS_QUEST',
        amount: bonus,
        refId: bossQuest.id,
        note: 'Claimed Daily Boss Quest reward!',
        createdAtMs: Date.now(),
      },
      ...prev,
    ]);

    if (!isDemoMode && firebaseUser && firebaseUser.emailVerified) {
      const uid = firebaseUser.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid), {
          scBalance: nextBalance,
          lifetimeScEarned: nextLifetimeEarned,
          totalXp: nextXp,
          rankTitle: nextRank,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', uid, 'scLedger', makeId('tx')), {
          uid,
          type: 'EARN',
          source: 'DAILY_BOSS_QUEST',
          amount: bonus,
          refId: bossQuest.id,
          note: 'Claimed Daily Boss Quest reward!',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/scLedger`);
      }
    }
    pushToast(`Boss Quest Victory! +${bonus} Bonus SC`, 'earn');
  }, [
    bossQuestClaimedDate,
    todayVocabReviewedCount,
    todayQuantDoneCount,
    bossQuest,
    profile,
    isDemoMode,
    firebaseUser,
    pushToast,
  ]);

  const connectSheets = useCallback(async () => {
    try {
      const { accessToken, email } = await connectGoogleSheetsOAuth();
      setSheetsToken(accessToken);
      setSheetsEmail(email);
      soundFx.playEarn(false);
      pushToast('Google Sheets connected!', 'earn');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sheets authorization failed';
      pushToast(msg, 'warn');
    }
  }, [pushToast]);

  const disconnectSheets = useCallback(() => {
    disconnectGoogleSheets();
    setSheetsToken(null);
    setSheetsEmail(null);
    pushToast('Google Sheets disconnected.', 'info');
  }, [pushToast]);

  const value: GameContextValue = {
    gamePhase,
    setGamePhase,
    activeTab,
    setActiveTab,
    raidsSubTab,
    setRaidsSubTab,
    isDemoMode,
    authReady,
    firebaseUser,
    profile,
    habits,
    habitLogs,
    vocab,
    syllabus,
    tests,
    scLedger,
    shopPasses,
    activePass,
    bossQuest,
    todayVocabReviewedCount,
    todayQuantDoneCount,
    isFlowStateActive,
    isMuted,
    toggleMute,
    alarmEnabled,
    toggleAlarm,
    activeAlarm,
    triggerAlarm,
    dismissAlarm,
    toasts,
    pushToast,
    enterDemoArena,
    loginWithGoogle,
    loginWithEmail,
    registerAccountWithEmail,
    resendVerification,
    refreshAuthUser,
    logoutSession,
    setThemePreset,
    setThemeSubMode,
    updateProfileMeta,
    resetAllData,
    toggleHabitToday,
    createHabit,
    softDeleteItem,
    restoreItem,
    permanentDeleteItem,
    reviewVocabWord,
    awardVocabQuizResult,
    allClearCelebrationNonce,
    replayAllClearCelebration,
    addVocabBatch,
    updateVocabMnemonic,
    awardFocusSession,
    logMockTest,
    updateSyllabusStatus,
    addSyllabusBatch,
    purchaseShopItem,
    activateShopPass,
    endActivePassEarly,
    claimBossQuest,
    sheetsToken,
    sheetsEmail,
    linkedSpreadsheetId,
    setLinkedSpreadsheetId,
    connectSheets,
    disconnectSheets,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
