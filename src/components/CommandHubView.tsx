import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Plus,
  Trash2,
  Swords,
  Clock,
  BookOpen,
  ShoppingBag,
  Sparkles,
  Trophy,
  RotateCcw,
  BarChart3,
  BookCheck,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { SUBJECTS, SUBJECT_LIST, SubjectId, ThemePresetId } from '../types/game';
import { getTodayKey } from '../data/demoSeed';

const ALL_CLEAR_RING_STYLES: Record<
  ThemePresetId,
  { start: string; end: string; fill: string; track: string; glow: string; badgeText: string }
> = {
  'emerald-canopy': {
    start: '#10B981',
    end: '#84CC16',
    fill: 'rgba(16, 185, 129, 0.34)',
    track: 'rgba(16, 185, 129, 0.16)',
    glow: '0 0 22px rgba(132, 204, 22, 0.48)',
    badgeText: '#10B981',
  },
  'monsoon-mist': {
    start: '#22D3EE',
    end: '#2563EB',
    fill: 'rgba(34, 211, 238, 0.32)',
    track: 'rgba(56, 189, 248, 0.16)',
    glow: '0 0 22px rgba(34, 211, 238, 0.45)',
    badgeText: '#06B6D4',
  },
  'cosmic-nebula': {
    start: '#8B5CF6',
    end: '#EC4899',
    fill: 'rgba(236, 72, 153, 0.3)',
    track: 'rgba(167, 139, 250, 0.18)',
    glow: '0 0 24px rgba(236, 72, 153, 0.45)',
    badgeText: '#EC4899',
  },
  'zen-terracotta': {
    start: '#EA580C',
    end: '#F59E0B',
    fill: 'rgba(245, 158, 11, 0.32)',
    track: 'rgba(217, 119, 6, 0.18)',
    glow: '0 0 20px rgba(245, 158, 11, 0.42)',
    badgeText: '#F59E0B',
  },
  'pitch-black': {
    start: '#F59E0B',
    end: '#3B82F6',
    fill: 'rgba(245, 158, 11, 0.25)',
    track: 'rgba(255, 255, 255, 0.14)',
    glow: '0 0 22px rgba(245, 158, 11, 0.45)',
    badgeText: '#FBBF24',
  },
  'midnight-aurora': {
    start: '#10B981',
    end: '#8B5CF6',
    fill: 'rgba(6, 182, 212, 0.3)',
    track: 'rgba(148, 163, 184, 0.18)',
    glow: '0 0 22px rgba(16, 185, 129, 0.42)',
    badgeText: '#10B981',
  },
  'liquid-frost': {
    start: '#2563EB',
    end: '#06B6D4',
    fill: 'rgba(37, 99, 235, 0.28)',
    track: 'rgba(37, 99, 235, 0.14)',
    glow: '0 0 20px rgba(37, 99, 235, 0.32)',
    badgeText: '#2563EB',
  },
  'warm-daylight': {
    start: '#D97706',
    end: '#F59E0B',
    fill: 'rgba(245, 158, 11, 0.28)',
    track: 'rgba(217, 119, 6, 0.15)',
    glow: '0 0 20px rgba(245, 158, 11, 0.35)',
    badgeText: '#D97706',
  },
  'deep-focus': {
    start: '#3B82F6',
    end: '#60A5FA',
    fill: 'rgba(59, 130, 246, 0.3)',
    track: 'rgba(148, 163, 184, 0.18)',
    glow: '0 0 20px rgba(59, 130, 246, 0.38)',
    badgeText: '#3B82F6',
  },
};

export function CommandHubView() {
  const {
    profile,
    habits,
    habitLogs,
    syllabus,
    tests,
    bossQuest,
    todayVocabReviewedCount,
    todayQuantDoneCount,
    isFlowStateActive,
    toggleHabitToday,
    createHabit,
    softDeleteItem,
    claimBossQuest,
    replayAllClearCelebration,
    setActiveTab,
    setRaidsSubTab,
  } = useGame();

  const [showAddHabit, setShowAddHabit] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState<SubjectId>('quant');
  const [newTopic, setNewTopic] = useState('');
  const [newReward, setNewReward] = useState(15);

  const today = getTodayKey();
  const activeHabits = useMemo(() => habits.filter((h) => !h.isDeleted), [habits]);
  const completedIds = useMemo(
    () => new Set(habitLogs.filter((l) => l.dateKey === today).map((l) => l.habitId)),
    [habitLogs, today]
  );

  const completedCount = activeHabits.filter((h) => completedIds.has(h.id)).length;
  const readinessPct = activeHabits.length > 0 ? Math.round((completedCount / activeHabits.length) * 100) : 0;

  const bossVocabReady = todayVocabReviewedCount >= bossQuest.vocabTarget;
  const bossQuantReady = todayQuantDoneCount >= bossQuest.habitTarget;
  const bossClaimed = bossQuest.claimedDate === today;
  const bossCanClaim = bossVocabReady && bossQuantReady && !bossClaimed;

  // Subject Effort Balance calculation
  const subjectBalance = useMemo(() => {
    return SUBJECT_LIST.map((sub) => {
      const subHabits = activeHabits.filter((h) => h.subjectId === sub.id);
      const subDone = subHabits.filter((h) => completedIds.has(h.id)).length;
      const subSyllabus = syllabus.filter((s) => !s.isDeleted && s.subjectId === sub.id);
      const subRevised = subSyllabus.filter((s) => s.status === 'Practiced' || s.status === 'Revised').length;
      const subTests = tests.filter((t) => t.subjectId === sub.id).length;

      const score = Math.min(
        100,
        Math.round(
          (subHabits.length > 0 ? (subDone / subHabits.length) * 45 : 10) +
            (subSyllabus.length > 0 ? (subRevised / subSyllabus.length) * 40 : 10) +
            Math.min(15, subTests * 8)
        )
      );
      return { ...sub, score, done: subDone, totalHabits: subHabits.length };
    });
  }, [activeHabits, completedIds, syllabus, tests]);

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createHabit({
      title: newTitle.trim(),
      subjectId: newSubject,
      topic: newTopic.trim() || 'Daily Drill',
      scReward: newReward,
    });
    setNewTitle('');
    setNewTopic('');
    setShowAddHabit(false);
  };

  return (
    <div className="space-y-6 pb-4">
      {/* Top Hero Row: Readiness Wave Ring + Daily Boss Quest + Quick-Launch Action Dock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Theme-Adaptive Daily All-Clear Quest Ring */}
        {(() => {
          const ringTheme = ALL_CLEAR_RING_STYLES[profile.themePreset] ?? ALL_CLEAR_RING_STYLES['liquid-frost'];
          const isAllClear = readinessPct === 100 && activeHabits.length > 0;
          return (
            <div className="lg:col-span-4 liquid-glass rounded-3xl p-5 flex items-center gap-5">
              <div
                className="relative w-28 h-28 shrink-0 flex items-center justify-center rounded-full transition-shadow duration-300"
                style={{ boxShadow: isAllClear ? ringTheme.glow : 'none' }}
              >
                <svg viewBox="0 0 120 120" className="w-full h-full">
                  <defs>
                    <linearGradient id="hubAllClearGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={ringTheme.start} />
                      <stop offset="100%" stopColor={ringTheme.end} />
                    </linearGradient>
                    <clipPath id="hubWaveClip">
                      <circle cx="60" cy="60" r="45" />
                    </clipPath>
                  </defs>

                  <circle cx="60" cy="60" r="52" fill="none" stroke={ringTheme.track} strokeWidth="7" />

                  {/* Theme-specific micro accents on ring */}
                  {profile.themePreset === 'cosmic-nebula' &&
                    [0, 90, 180, 270].map((deg) => {
                      const rad = ((deg - 90) * Math.PI) / 180;
                      return (
                        <circle
                          key={deg}
                          cx={60 + 52 * Math.cos(rad)}
                          cy={60 + 52 * Math.sin(rad)}
                          r="2.4"
                          fill="#FDE047"
                          opacity={isAllClear ? 1 : 0.45}
                        />
                      );
                    })}

                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="url(#hubAllClearGrad)"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 52}
                    strokeDashoffset={2 * Math.PI * 52 * (1 - readinessPct / 100)}
                    transform="rotate(-90 60 60)"
                    style={{ transition: 'stroke-dashoffset 280ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />
                  <g clipPath="url(#hubWaveClip)">
                    <rect
                      x="10"
                      y={106 - readinessPct * 0.92}
                      width="100"
                      height="100"
                      fill={ringTheme.fill}
                      style={{ transition: 'y 280ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                    />
                  </g>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold font-mono tabular-nums">{readinessPct}%</span>
                  <span className="text-[10px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {isAllClear ? 'All-Clear' : 'Readiness'}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <h2 className="text-base font-bold truncate">Daily All-Clear Quest</h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {completedCount} of {activeHabits.length} habits complete. Clear all for{' '}
                  <strong className="text-amber-500 tabular-nums">+50 SC Bonus</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="text-xs font-mono tabular-nums font-semibold"
                    style={{ color: ringTheme.badgeText }}
                  >
                    {profile.dailyAllClearDate === today
                      ? 'All-Clear Bonus Claimed'
                      : `Combo: ${profile.comboCount}/3 ${isFlowStateActive ? '· 1.25x Active' : ''}`}
                  </div>
                  {profile.dailyAllClearDate === today && (
                    <button
                      type="button"
                      onClick={replayAllClearCelebration}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-500 text-[11px] font-semibold cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      Replay Bloom
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Daily Boss Quest Card */}
        <div className="lg:col-span-5 liquid-glass rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-500 mb-1">
                <Swords className="w-3.5 h-3.5" />
                Daily Boss Quest
              </div>
              <h3 className="text-base font-bold">{bossQuest.title}</h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {bossQuest.description}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500 font-mono text-xs font-bold tabular-nums shrink-0">
              +{bossQuest.bonusSc} SC
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
              <span className={bossVocabReady ? 'text-emerald-500 font-bold' : ''}>
                Vocab: {Math.min(todayVocabReviewedCount, bossQuest.vocabTarget)}/{bossQuest.vocabTarget}
              </span>
              <span className={bossQuantReady ? 'text-emerald-500 font-bold' : ''}>
                Quant Habit: {Math.min(todayQuantDoneCount, bossQuest.habitTarget)}/{bossQuest.habitTarget}
              </span>
            </div>

            <button
              type="button"
              onClick={claimBossQuest}
              disabled={!bossCanClaim}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                bossClaimed
                  ? 'bg-emerald-500/20 text-emerald-500 cursor-default'
                  : bossCanClaim
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                    : 'bg-black/10 dark:bg-white/10 opacity-50 cursor-not-allowed'
              }`}
            >
              {bossClaimed ? 'Quest Claimed' : bossCanClaim ? 'Claim +75 SC' : 'In Progress'}
            </button>
          </div>
        </div>

        {/* Quick-Launch Action Dock */}
        <div className="lg:col-span-3 liquid-glass rounded-3xl p-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('focus')}
            className="flex flex-col items-start justify-between p-2.5 rounded-2xl bg-blue-600/12 hover:bg-blue-600/20 border border-blue-500/20 transition-colors cursor-pointer text-left"
          >
            <Clock className="w-4 h-4 text-blue-500" />
            <span className="text-xs font-bold mt-1.5">Focus Cloak</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vocab')}
            className="flex flex-col items-start justify-between p-2.5 rounded-2xl bg-violet-600/12 hover:bg-violet-600/20 border border-violet-500/20 transition-colors cursor-pointer text-left"
          >
            <BookOpen className="w-4 h-4 text-violet-500" />
            <span className="text-xs font-bold mt-1.5">Vocab Drill</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRaidsSubTab('mocks');
              setActiveTab('raids');
            }}
            className="flex flex-col items-start justify-between p-2.5 rounded-2xl bg-rose-600/12 hover:bg-rose-600/20 border border-rose-500/20 transition-colors cursor-pointer text-left"
          >
            <Trophy className="w-4 h-4 text-rose-500" />
            <span className="text-xs font-bold mt-1.5">Log Mock</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className="flex flex-col items-start justify-between p-2.5 rounded-2xl bg-cyan-500/12 hover:bg-cyan-500/20 border border-cyan-500/20 transition-colors cursor-pointer text-left"
          >
            <BarChart3 className="w-4 h-4 text-cyan-500" />
            <span className="text-xs font-bold mt-1.5">Stats</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="flex flex-col items-start justify-between p-2.5 rounded-2xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/20 transition-colors cursor-pointer text-left"
          >
            <ShoppingBag className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-bold mt-1.5">Leisure Shop</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRaidsSubTab('syllabus');
              setActiveTab('raids');
            }}
            className="flex flex-col items-start justify-between p-2.5 rounded-2xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors cursor-pointer text-left"
          >
            <BookCheck className="w-4 h-4 text-emerald-500" />
            <span className="text-xs font-bold mt-1.5">Syllabus</span>
          </button>
        </div>
      </div>

      {/* Main Split: Daily Habit Quests + 6-Subject Effort Balance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Habit Quests */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">Daily Habit Quests</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Click to complete and earn SC · Click again to undo safely
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddHabit((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Habit
            </button>
          </div>

          {showAddHabit && (
            <form
              onSubmit={handleCreateHabit}
              className="liquid-glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3"
            >
              <input
                type="text"
                required
                maxLength={120}
                placeholder="e.g. 20 Simplification & Number Series Drills"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="sm:col-span-6 px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
              />
              <select
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value as SubjectId)}
                className="sm:col-span-3 px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
              >
                {SUBJECT_LIST.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortName}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={5}
                max={100}
                value={newReward}
                onChange={(e) => setNewReward(Number(e.target.value))}
                className="sm:col-span-1 px-2 py-2 rounded-xl text-xs font-mono tabular-nums bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
                title="SC Reward"
              />
              <button
                type="submit"
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {activeHabits.length === 0 ? (
              <div className="liquid-glass rounded-2xl p-6 text-center space-y-2.5">
                <p className="text-sm font-semibold">No daily study habits added yet.</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Create your first Quant, Reasoning, English, or GA quest to start earning SC and building combos.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddHabit(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add First Habit
                </button>
              </div>
            ) : (
              activeHabits.map((habit) => {
                const done = completedIds.has(habit.id);
                const sub = SUBJECTS[habit.subjectId];
                return (
                  <div
                    key={habit.id}
                    className="liquid-glass rounded-2xl p-3.5 flex items-center justify-between gap-3 group transition-transform duration-100 active:scale-[0.988]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHabitToday(habit)}
                      className="flex items-center gap-3.5 flex-1 min-w-0 text-left cursor-pointer select-none"
                    >
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150 border ${
                          done ? 'scale-100 shadow-sm' : 'scale-100 group-hover:scale-105'
                        }`}
                        style={{
                          backgroundColor: done ? sub.color : 'transparent',
                          borderColor: done ? sub.color : 'var(--glass-border)',
                        }}
                      >
                        {done ? <Check className="w-4 h-4 text-white stroke-[2.6]" /> : null}
                      </div>
                      <div className="min-w-0">
                        <div className={`text-sm font-semibold truncate transition-opacity duration-150 ${done ? 'line-through opacity-60' : ''}`}>
                          {habit.title}
                        </div>
                        <div className="flex items-center gap-2 text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          <span className="font-semibold" style={{ color: sub.color }}>
                            {sub.shortName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{habit.topic}</span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-mono font-bold tabular-nums px-2.5 py-1 rounded-full transition-colors duration-150 ${
                          done ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                        }`}
                      >
                        {done ? (
                          <span className="inline-flex items-center gap-1">
                            <RotateCcw className="w-3 h-3" /> Undo
                          </span>
                        ) : (
                          `+${habit.scReward} SC`
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => softDeleteItem('habits', habit.id)}
                        className="p-1.5 rounded-lg opacity-40 hover:opacity-100 hover:text-rose-500 transition-opacity cursor-pointer"
                        title="Move to Recycle Bin"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Subject Effort Balance Bars */}
        <div className="lg:col-span-5 liquid-glass rounded-3xl p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">Subject Effort Balance</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Immutable 6-subject color tracking across habits, syllabus & mocks
              </p>
            </div>
            <Sparkles className="w-4 h-4 text-blue-500" />
          </div>

          <div className="space-y-3.5">
            {subjectBalance.map((sub) => (
              <div key={sub.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{sub.name}</span>
                  <span className="font-mono tabular-nums font-bold" style={{ color: sub.color }}>
                    {sub.score}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${sub.score}%`, backgroundColor: sub.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
