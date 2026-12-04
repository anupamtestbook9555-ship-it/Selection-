import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  BookOpen,
  Trophy,
  Coins,
  Flame,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Radar,
  BookCheck,
  AlertCircle,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { MockTestRecord, SUBJECTS, SUBJECT_LIST, SubjectId } from '../types/game';
import { addDaysToKey, getTodayKey, SRS_STAGES } from '../data/demoSeed';

type TimeRange = 'daily' | 'weekly' | 'monthly' | 'yearly';
type HabitChartMode = 'bar' | 'radar';
type MockFilterMode = 'all' | 'exam' | 'sectional' | 'topic';

const RANGE_OPTIONS: Array<{ id: TimeRange; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

const EXAM_FILTER_CHIPS = ['All', 'IBPS PO', 'SBI PO', 'RBI Grade B', 'Clerk', 'Other'] as const;

function getRangeCutoffMs(range: TimeRange): number {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  if (range === 'daily') return now - 7 * dayMs;
  if (range === 'weekly') return now - 28 * dayMs;
  if (range === 'monthly') return now - 180 * dayMs;
  return now - 365 * dayMs;
}

function getRangeDayCount(range: TimeRange): number {
  if (range === 'daily') return 1;
  if (range === 'weekly') return 7;
  if (range === 'monthly') return 30;
  return 365;
}

function parseFocusMinutes(note: string, scAmount: number): number {
  const m = note.match(/(\d+)\s*m\b/i);
  if (m && Number(m[1]) > 0) return Number(m[1]);
  return Math.max(15, scAmount * 2);
}

function resolveFocusSubject(refId: string, note: string): SubjectId {
  if (refId in SUBJECTS) return refId as SubjectId;
  const lower = note.toLowerCase();
  if (lower.includes('quant') || lower.includes('math') || lower.includes('di')) return 'quant';
  if (lower.includes('vocab')) return 'vocab';
  if (lower.includes('grammar')) return 'grammar';
  if (lower.includes('english') || lower.includes('rc')) return 'english';
  if (lower.includes('ga') || lower.includes('rbi') || lower.includes('general')) return 'ga';
  return 'reasoning';
}

function inferExamCategory(mock: MockTestRecord): string {
  if (mock.examCategory && mock.examCategory.trim()) return mock.examCategory;
  const title = mock.examTitle.toLowerCase();
  if (title.includes('sbi')) return 'SBI PO';
  if (title.includes('rbi')) return 'RBI Grade B';
  if (title.includes('clerk') || title.includes('assistant')) return 'Clerk';
  if (title.includes('ibps')) return 'IBPS PO';
  return 'Other';
}

function inferTopicLabel(mock: MockTestRecord): string {
  if (mock.topicTag && mock.topicTag.trim()) return mock.topicTag.trim();
  if (mock.subjectId in SUBJECTS) return SUBJECTS[mock.subjectId as SubjectId].shortName;
  return mock.mockTier;
}

export function StatsView() {
  const { profile, habits, habitLogs, vocab, syllabus, tests, scLedger, todayVocabReviewedCount } = useGame();
  const [range, setRange] = useState<TimeRange>('daily');
  const [habitChartMode, setHabitChartMode] = useState<HabitChartMode>('bar');
  const [mockFilterMode, setMockFilterMode] = useState<MockFilterMode>('all');
  const [selectedExamFilter, setSelectedExamFilter] = useState<string>('All');
  const [selectedSectionalSub, setSelectedSectionalSub] = useState<string>('all');
  const [selectedTopicFilter, setSelectedTopicFilter] = useState<string>('All');

  const today = getTodayKey();
  const activeHabits = useMemo(() => habits.filter((h) => !h.isDeleted), [habits]);
  const activeVocab = useMemo(() => vocab.filter((v) => !v.isDeleted), [vocab]);
  const activeSyllabus = useMemo(() => syllabus.filter((s) => !s.isDeleted), [syllabus]);
  const cutoffMs = useMemo(() => getRangeCutoffMs(range), [range]);

  // 1. Habit Completion Consistency Graph buckets
  const habitBuckets = useMemo(() => {
    const habitCount = Math.max(1, activeHabits.length);

    if (range === 'daily') {
      return Array.from({ length: 7 }, (_, i) => {
        const key = addDaysToKey(today, -(6 - i));
        const done = habitLogs.filter((l) => l.dateKey === key).length;
        const pct = activeHabits.length > 0 ? Math.min(100, Math.round((done / habitCount) * 100)) : 0;
        const label = key.slice(5);
        return { label, done, pct, allClear: activeHabits.length > 0 && done >= habitCount };
      });
    }

    if (range === 'weekly') {
      return Array.from({ length: 4 }, (_, wIdx) => {
        const startOffset = -(3 - wIdx) * 7 - 6;
        let done = 0;
        for (let d = 0; d < 7; d++) {
          const key = addDaysToKey(today, startOffset + d);
          done += habitLogs.filter((l) => l.dateKey === key).length;
        }
        const pct = activeHabits.length > 0 ? Math.min(100, Math.round((done / (habitCount * 7)) * 100)) : 0;
        return { label: `Wk ${wIdx + 1}`, done, pct, allClear: pct >= 80 };
      });
    }

    if (range === 'monthly') {
      const now = new Date();
      return Array.from({ length: 6 }, (_, mIdx) => {
        const dt = new Date(now.getFullYear(), now.getMonth() - (5 - mIdx), 1);
        const prefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const logsInMonth = habitLogs.filter((l) => l.dateKey.startsWith(prefix));
        const activeDays = new Set(logsInMonth.map((l) => l.dateKey)).size;
        const pct =
          logsInMonth.length > 0 && activeHabits.length > 0
            ? Math.min(100, Math.round((logsInMonth.length / Math.max(1, activeDays * habitCount)) * 100))
            : 0;
        const label = dt.toLocaleDateString('en-US', { month: 'short' });
        return { label, done: logsInMonth.length, pct, allClear: pct >= 80 };
      });
    }

    const yearNow = new Date().getFullYear();
    return [yearNow - 2, yearNow - 1, yearNow].map((yr) => {
      const prefix = `${yr}-`;
      const logsInYear = habitLogs.filter((l) => l.dateKey.startsWith(prefix));
      const activeDays = new Set(logsInYear.map((l) => l.dateKey)).size;
      const pct =
        logsInYear.length > 0 && activeHabits.length > 0
          ? Math.min(100, Math.round((logsInYear.length / Math.max(1, activeDays * habitCount)) * 100))
          : 0;
      return { label: String(yr), done: logsInYear.length, pct, allClear: pct >= 80 };
    });
  }, [range, activeHabits.length, habitLogs, today]);

  const allClearRate = useMemo(() => {
    const nonZero = habitBuckets.filter((b) => b.done > 0);
    if (nonZero.length === 0) return 0;
    return Math.round(nonZero.reduce((sum, b) => sum + b.pct, 0) / nonZero.length);
  }, [habitBuckets]);

  // 1B. Subject-Wise Daily Habit Quests Breakdown (Bar + 6-Axis Radar)
  const subjectHabitStats = useMemo(() => {
    const habitSubjectMap = new Map<string, SubjectId>();
    for (const h of habits) {
      habitSubjectMap.set(h.id, h.subjectId);
    }

    const daysWindow = getRangeDayCount(range);
    const earliestDateKey = addDaysToKey(today, -(daysWindow - 1));
    const maxLogSc = Math.max(
      1,
      ...SUBJECT_LIST.map((sub) =>
        habitLogs
          .filter((l) => habitSubjectMap.get(l.habitId) === sub.id && l.dateKey >= earliestDateKey)
          .reduce((s, l) => s + l.scAwarded, 0)
      )
    );

    return SUBJECT_LIST.map((sub) => {
      const subHabits = activeHabits.filter((h) => h.subjectId === sub.id);
      const todayDone = habitLogs.filter(
        (l) => habitSubjectMap.get(l.habitId) === sub.id && l.dateKey === today
      ).length;
      const logsInRange = habitLogs.filter(
        (l) => habitSubjectMap.get(l.habitId) === sub.id && l.dateKey >= earliestDateKey
      );
      const activeDaysInRange = new Set(logsInRange.map((l) => l.dateKey)).size;
      const denom = Math.max(1, subHabits.length * (range === 'daily' ? 1 : Math.max(1, activeDaysInRange)));
      const completionPct =
        subHabits.length > 0
          ? Math.min(100, Math.round(((range === 'daily' ? todayDone : logsInRange.length) / denom) * 100))
          : 0;
      const scEarned = logsInRange.reduce((sum, l) => sum + l.scAwarded, 0);
      const scIntensityPct = Math.round((scEarned / maxLogSc) * 100);
      return {
        ...sub,
        totalHabits: subHabits.length,
        todayDone,
        rangeLogs: logsInRange.length,
        completionPct,
        scEarned,
        scIntensityPct,
      };
    });
  }, [habits, activeHabits, habitLogs, range, today]);

  // 2. Focus Study Time Breakdown by 6 Subject Signature Colors
  const focusBreakdown = useMemo(() => {
    const minsMap: Record<SubjectId, number> = {
      quant: 0,
      vocab: 0,
      grammar: 0,
      english: 0,
      ga: 0,
      reasoning: 0,
    };

    const focusEntries = scLedger.filter(
      (tx) => tx.source === 'FOCUS_CLOAK' && tx.type === 'EARN' && tx.createdAtMs >= cutoffMs
    );

    for (const tx of focusEntries) {
      const subId = resolveFocusSubject(tx.refId, tx.note);
      minsMap[subId] += parseFocusMinutes(tx.note, tx.amount);
    }

    const totalMins = Object.values(minsMap).reduce((a, b) => a + b, 0);
    const items = SUBJECT_LIST.map((sub) => ({
      ...sub,
      minutes: minsMap[sub.id],
      pct: totalMins > 0 ? Math.round((minsMap[sub.id] / totalMins) * 100) : 0,
    }));

    return { items, totalMins, sessionCount: focusEntries.length };
  }, [scLedger, cutoffMs]);

  // 2B. Subject-by-Subject Syllabus Progress Stacked Bar Data
  const syllabusSubjectProgress = useMemo(() => {
    return SUBJECT_LIST.map((sub) => {
      const items = activeSyllabus.filter((s) => s.subjectId === sub.id);
      const total = items.length;
      const revised = items.filter((s) => s.status === 'Revised').length;
      const practiced = items.filter((s) => s.status === 'Practiced').length;
      const inProgress = items.filter((s) => s.status === 'In Progress').length;
      const notStarted = items.filter((s) => s.status === 'Not Started').length;
      const masteredPct = total > 0 ? Math.round(((revised + practiced) / total) * 100) : 0;
      return {
        ...sub,
        total,
        revised,
        practiced,
        inProgress,
        notStarted,
        masteredPct,
        revisedPct: total > 0 ? (revised / total) * 100 : 0,
        practicedPct: total > 0 ? (practiced / total) * 100 : 0,
        inProgressPct: total > 0 ? (inProgress / total) * 100 : 0,
        notStartedPct: total > 0 ? (notStarted / total) * 100 : 0,
      };
    });
  }, [activeSyllabus]);

  // 3. Vocabulary Retention & Mastery Chart (Day 0, 1, 3, 7, 14, 30)
  const vocabSrsStats = useMemo(() => {
    const stageCounts = SRS_STAGES.map((stage) => {
      const count = activeVocab.filter((w) => w.stage === stage).length;
      return { stage, label: `Day ${stage}`, count };
    });
    const maxCount = Math.max(1, ...stageCounts.map((s) => s.count));
    const maturedCount = activeVocab.filter((w) => w.stage >= 3).length;
    const masteryPct = activeVocab.length > 0 ? Math.round((maturedCount / activeVocab.length) * 100) : 0;
    const reviewedRatio =
      activeVocab.length > 0
        ? Math.min(
            100,
            Math.round(((activeVocab.filter((w) => w.stage > 0).length + todayVocabReviewedCount) / activeVocab.length) * 100)
          )
        : 0;
    return { stageCounts, maxCount, maturedCount, masteryPct, reviewedRatio, total: activeVocab.length };
  }, [activeVocab, todayVocabReviewedCount]);

  // 4. Advanced Mock Test Analytics + Exam/Sectional/Topic Filters
  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    tests.forEach((t) => set.add(inferTopicLabel(t)));
    return ['All', ...Array.from(set)];
  }, [tests]);

  const mocksInRange = useMemo(
    () =>
      tests
        .filter((t) => t.takenAtMs >= cutoffMs)
        .slice()
        .sort((a, b) => a.takenAtMs - b.takenAtMs),
    [tests, cutoffMs]
  );

  const filteredMocks = useMemo(() => {
    return mocksInRange.filter((t) => {
      if (mockFilterMode === 'exam' && selectedExamFilter !== 'All') {
        return inferExamCategory(t) === selectedExamFilter;
      }
      if (mockFilterMode === 'sectional') {
        if (t.testType !== 'SECTIONAL') return false;
        if (selectedSectionalSub !== 'all') return t.subjectId === selectedSectionalSub;
        return true;
      }
      if (mockFilterMode === 'topic' && selectedTopicFilter !== 'All') {
        return inferTopicLabel(t) === selectedTopicFilter;
      }
      return true;
    });
  }, [mocksInRange, mockFilterMode, selectedExamFilter, selectedSectionalSub, selectedTopicFilter]);

  const mockSummary = useMemo(() => {
    if (filteredMocks.length === 0) return { avgPct: 0, avgAccuracy: 0, avgPercentile: 0, bestPercentile: 0 };
    const avgPct = Math.round(
      filteredMocks.reduce((s, m) => s + (m.maxScore > 0 ? (m.score / m.maxScore) * 100 : 0), 0) / filteredMocks.length
    );
    const avgAccuracy = Math.round(filteredMocks.reduce((s, m) => s + m.accuracy, 0) / filteredMocks.length);
    const avgPercentile = Number((filteredMocks.reduce((s, m) => s + m.percentile, 0) / filteredMocks.length).toFixed(1));
    const bestPercentile = Math.max(...filteredMocks.map((m) => m.percentile));
    return { avgPct, avgAccuracy, avgPercentile, bestPercentile };
  }, [filteredMocks]);

  const weakAreaBreakdown = useMemo(() => {
    return SUBJECT_LIST.map((sub) => {
      const subMocks = filteredMocks.filter((m) => m.subjectId === sub.id);
      if (subMocks.length === 0) {
        return { ...sub, count: 0, avgScore: 0, avgAcc: 0, needsDrill: false };
      }
      const avgScore = Math.round(
        subMocks.reduce((s, m) => s + (m.maxScore > 0 ? (m.score / m.maxScore) * 100 : 0), 0) / subMocks.length
      );
      const avgAcc = Math.round(subMocks.reduce((s, m) => s + m.accuracy, 0) / subMocks.length);
      return { ...sub, count: subMocks.length, avgScore, avgAcc, needsDrill: avgAcc < 75 || avgScore < 65 };
    }).filter((item) => item.count > 0);
  }, [filteredMocks]);

  // Build SVG polyline points for Score %, Accuracy % & Percentile Trajectory
  const mockChart = useMemo(() => {
    const width = 520;
    const height = 160;
    const padX = 24;
    const padY = 18;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const points = filteredMocks.map((m, idx) => {
      const x =
        filteredMocks.length === 1 ? width / 2 : padX + (idx / Math.max(1, filteredMocks.length - 1)) * usableW;
      const scorePct = m.maxScore > 0 ? Math.min(100, (m.score / m.maxScore) * 100) : 0;
      const yScore = padY + usableH * (1 - scorePct / 100);
      const yAccuracy = padY + usableH * (1 - Math.min(100, m.accuracy) / 100);
      const yPercentile = padY + usableH * (1 - Math.min(100, m.percentile) / 100);
      return {
        id: m.id,
        title: m.examTitle,
        tier: m.mockTier,
        examCategory: inferExamCategory(m),
        topicLabel: inferTopicLabel(m),
        x,
        yScore,
        yAccuracy,
        yPercentile,
        scorePct: Math.round(scorePct),
        accuracy: m.accuracy,
        percentile: m.percentile,
      };
    });

    return {
      width,
      height,
      points,
      scoreLine: points.map((p) => `${p.x},${p.yScore}`).join(' '),
      accuracyLine: points.map((p) => `${p.x},${p.yAccuracy}`).join(' '),
      percentileLine: points.map((p) => `${p.x},${p.yPercentile}`).join(' '),
    };
  }, [filteredMocks]);

  // 5. SC Economy Ledger Summary
  const ledgerSummary = useMemo(() => {
    const inRange = scLedger.filter((tx) => tx.createdAtMs >= cutoffMs);
    const earned = inRange.filter((tx) => tx.type === 'EARN').reduce((s, tx) => s + tx.amount, 0);
    const spent = inRange.filter((tx) => tx.type === 'SPEND').reduce((s, tx) => s + tx.amount, 0);
    const revoked = inRange.filter((tx) => tx.type === 'REVOKE').reduce((s, tx) => s + tx.amount, 0);
    const net = earned - spent - revoked;
    const saveRate = earned > 0 ? Math.max(0, Math.round(((earned - spent) / earned) * 100)) : 0;
    return { earned, spent, revoked, net, saveRate, txCount: inRange.length };
  }, [scLedger, cutoffMs]);

  // 6-Axis Radar Polygon Geometry helper
  const radarGeometry = useMemo(() => {
    const cx = 130;
    const cy = 115;
    const maxR = 76;
    const axes = subjectHabitStats.map((item, idx) => {
      const angle = ((idx * 60 - 90) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const rComp = (item.completionPct / 100) * maxR;
      const rSc = (item.scIntensityPct / 100) * maxR;
      return {
        ...item,
        outerX: cx + maxR * cos,
        outerY: cy + maxR * sin,
        labelX: cx + (maxR + 22) * cos,
        labelY: cy + (maxR + 18) * sin,
        compX: cx + rComp * cos,
        compY: cy + rComp * sin,
        scX: cx + rSc * cos,
        scY: cy + rSc * sin,
      };
    });

    const rings = [25, 50, 75, 100].map((pct) => {
      const r = (pct / 100) * maxR;
      return axes
        .map((_, idx) => {
          const a = ((idx * 60 - 90) * Math.PI) / 180;
          return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
        })
        .join(' ');
    });

    return {
      cx,
      cy,
      axes,
      rings,
      compPoly: axes.map((a) => `${a.compX},${a.compY}`).join(' '),
      scPoly: axes.map((a) => `${a.scX},${a.scY}`).join(' '),
    };
  }, [subjectHabitStats]);

  const totalFocusHours = (focusBreakdown.totalMins / 60).toFixed(1);

  return (
    <div className="space-y-6 pb-4">
      {/* Header + Time-Range Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-blue-500">
            <BarChart3 className="w-4 h-4" />
            Aspirant Performance Telemetry
          </div>
          <h2 className="text-xl font-extrabold mt-0.5">Preparation Analytics</h2>
        </div>

        <div className="liquid-glass rounded-full p-1 inline-flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                range === opt.id ? 'bg-blue-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="liquid-glass rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Habit Consistency</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">{allClearRate}%</div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Active streak: <strong className="tabular-nums">{profile.streakDays} days</strong>
          </div>
        </div>

        <div className="liquid-glass rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Focus Study Time</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">
            {focusBreakdown.totalMins >= 60 ? `${totalFocusHours}h` : `${focusBreakdown.totalMins}m`}
          </div>
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {focusBreakdown.totalMins} mins · {focusBreakdown.sessionCount} sessions
          </div>
        </div>

        <div className="liquid-glass rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Vocab Retention</span>
            <BookOpen className="w-4 h-4 text-violet-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">{vocabSrsStats.masteryPct}%</div>
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {vocabSrsStats.maturedCount}/{vocabSrsStats.total} words at Day 3+
          </div>
        </div>

        <div className="liquid-glass rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Best Mock %ile</span>
            <Trophy className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">{mockSummary.bestPercentile}%</div>
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            Avg score {mockSummary.avgPct}% · {filteredMocks.length} mocks
          </div>
        </div>
      </div>

      {/* Row 1: Daily Consistency + Subject-Wise Daily Habit Quests (Bar / Radar Toggle) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Habit Completion Consistency Graph */}
        <div className="lg:col-span-5 liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold">Habit Consistency</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Completion % across {range} intervals
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500 font-mono text-xs font-bold tabular-nums">
              {profile.streakDays}d Streak
            </span>
          </div>

          <div className="h-48 flex items-end justify-between gap-2 pt-4 px-1">
            {habitBuckets.map((b, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
                <span className="text-[10px] font-mono tabular-nums font-bold" style={{ color: 'var(--text-secondary)' }}>
                  {b.pct}%
                </span>
                <div className="w-full max-w-[38px] flex-1 rounded-xl bg-black/10 dark:bg-white/10 flex items-end overflow-hidden p-0.5">
                  <div
                    className="w-full rounded-lg transition-all duration-300"
                    style={{
                      height: `${Math.max(b.pct > 0 ? 8 : 2, b.pct)}%`,
                      background: b.allClear
                        ? 'linear-gradient(180deg, #F59E0B, #10B981)'
                        : 'linear-gradient(180deg, #3B82F6, #2563EB)',
                    }}
                  />
                </div>
                <span className="text-[10px] font-mono truncate max-w-full" style={{ color: 'var(--text-muted)' }}>
                  {b.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Subject-Wise Daily Habit Quests Graph with Switchable Bar / Radar Toggle */}
        <div className="lg:col-span-7 liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold">Subject-Wise Daily Habit Quests</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Completion rate % &amp; SC earned across all 6 banking subjects
              </p>
            </div>

            <div className="liquid-glass rounded-full p-0.5 inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setHabitChartMode('bar')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                  habitChartMode === 'bar' ? 'bg-blue-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <BarChart3 className="w-3 h-3" />
                Bar Chart
              </button>
              <button
                type="button"
                onClick={() => setHabitChartMode('radar')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                  habitChartMode === 'radar' ? 'bg-violet-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Radar className="w-3 h-3" />
                Radar Chart
              </button>
            </div>
          </div>

          {habitChartMode === 'bar' ? (
            <div className="space-y-3 pt-1">
              {subjectHabitStats.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] shrink-0">
                      <strong style={{ color: item.color }}>{item.completionPct}%</strong> ·{' '}
                      <span style={{ color: 'var(--text-muted)' }}>
                        {range === 'daily' ? `${item.todayDone}/${item.totalHabits} done` : `${item.rangeLogs} logs`} ·{' '}
                        +{item.scEarned} SC
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.completionPct > 0 ? Math.max(4, item.completionPct) : 0}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 flex justify-center">
                <svg viewBox="0 0 260 230" className="w-full max-w-[270px] h-52 overflow-visible">
                  {radarGeometry.rings.map((pts, idx) => (
                    <polygon
                      key={idx}
                      points={pts}
                      fill="none"
                      stroke="rgba(148, 163, 184, 0.22)"
                      strokeWidth="1"
                    />
                  ))}
                  {radarGeometry.axes.map((ax) => (
                    <g key={ax.id}>
                      <line
                        x1={radarGeometry.cx}
                        y1={radarGeometry.cy}
                        x2={ax.outerX}
                        y2={ax.outerY}
                        stroke="rgba(148, 163, 184, 0.22)"
                        strokeWidth="1"
                      />
                      <text
                        x={ax.labelX}
                        y={ax.labelY}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill={ax.color}
                      >
                        {ax.shortName}
                      </text>
                    </g>
                  ))}

                  {/* Secondary SC Intensity Web */}
                  <polygon
                    points={radarGeometry.scPoly}
                    fill="rgba(245, 158, 11, 0.14)"
                    stroke="#F59E0B"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />

                  {/* Primary Habit Completion % Polygon */}
                  <polygon
                    points={radarGeometry.compPoly}
                    fill="rgba(59, 130, 246, 0.24)"
                    stroke="#3B82F6"
                    strokeWidth="2.2"
                  />

                  {radarGeometry.axes.map((ax) => (
                    <circle
                      key={`pt_${ax.id}`}
                      cx={ax.compX}
                      cy={ax.compY}
                      r="3.8"
                      fill={ax.color}
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                    />
                  ))}
                </svg>
              </div>

              <div className="sm:col-span-5 space-y-2 text-xs">
                <div className="flex items-center gap-3 pb-1.5 border-b border-black/10 dark:border-white/10 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-blue-500">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    Completion %
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-500">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    SC Weight
                  </span>
                </div>
                {subjectHabitStats.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold" style={{ color: item.color }}>
                      {item.shortName}
                    </span>
                    <span className="font-mono tabular-nums">
                      {item.completionPct}% · +{item.scEarned} SC
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Focus Study Time Breakdown + Subject-by-Subject Syllabus Progress Stacked Bar Graph */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Focus Study Time Breakdown */}
        <div className="lg:col-span-6 liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold">Focus Study Time Breakdown</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Subject-color split across Focus Cloak sessions
              </p>
            </div>
            <span className="font-mono text-xs font-bold tabular-nums text-blue-500">
              {focusBreakdown.totalMins} mins total
            </span>
          </div>

          <div className="h-3.5 rounded-full overflow-hidden bg-black/10 dark:bg-white/10 flex">
            {focusBreakdown.items.map((item) =>
              item.minutes > 0 ? (
                <div
                  key={item.id}
                  style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                  title={`${item.name}: ${item.minutes}m (${item.pct}%)`}
                />
              ) : null
            )}
          </div>

          <div className="space-y-2.5">
            {focusBreakdown.items.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="font-mono tabular-nums font-bold" style={{ color: item.color }}>
                    {item.minutes}m ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Syllabus Progress 100% Stacked Bar Graph */}
        <div className="lg:col-span-6 liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold flex items-center gap-1.5">
                <BookCheck className="w-4 h-4 text-emerald-500" />
                Syllabus Progress by Subject
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                100% stacked chapter mastery ({activeSyllabus.length} topics tracked)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-500">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Revised
              </span>
              <span className="inline-flex items-center gap-1 text-blue-500">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Practiced
              </span>
              <span className="inline-flex items-center gap-1 text-amber-500">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                In Progress
              </span>
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                <span className="w-2 h-2 rounded-full bg-slate-500/40" />
                Not Started
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {syllabusSubjectProgress.map((sub) => (
              <div key={sub.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold" style={{ color: sub.color }}>
                    {sub.name}
                  </span>
                  <span className="font-mono tabular-nums text-[11px]">
                    <strong>{sub.masteredPct}%</strong> mastered ·{' '}
                    <span style={{ color: 'var(--text-muted)' }}>
                      {sub.revised + sub.practiced}/{sub.total} topics
                    </span>
                  </span>
                </div>
                <div className="h-3 rounded-full overflow-hidden bg-black/10 dark:bg-white/10 flex">
                  {sub.total === 0 ? (
                    <div className="w-full h-full bg-slate-500/20" title="No chapters added yet" />
                  ) : (
                    <>
                      {sub.revised > 0 && (
                        <div
                          style={{ width: `${sub.revisedPct}%`, backgroundColor: '#10B981' }}
                          title={`Revised: ${sub.revised}`}
                        />
                      )}
                      {sub.practiced > 0 && (
                        <div
                          style={{ width: `${sub.practicedPct}%`, backgroundColor: '#3B82F6' }}
                          title={`Practiced: ${sub.practiced}`}
                        />
                      )}
                      {sub.inProgress > 0 && (
                        <div
                          style={{ width: `${sub.inProgressPct}%`, backgroundColor: '#F59E0B' }}
                          title={`In Progress: ${sub.inProgress}`}
                        />
                      )}
                      {sub.notStarted > 0 && (
                        <div
                          style={{ width: `${sub.notStartedPct}%`, backgroundColor: 'rgba(100,116,139,0.38)' }}
                          title={`Not Started: ${sub.notStarted}`}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Vocab SRS Mastery + Advanced Mock Test Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Vocabulary Retention & Mastery Chart */}
        <div className="lg:col-span-4 liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold">Vocab SRS Mastery</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Day 0 to Day 30 · {vocabSrsStats.reviewedRatio}% active
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-400 font-mono text-xs font-bold tabular-nums">
              {vocabSrsStats.total} Words
            </span>
          </div>

          <div className="space-y-2.5 pt-1">
            {vocabSrsStats.stageCounts.map((s) => {
              const widthPct = Math.round((s.count / vocabSrsStats.maxCount) * 100);
              return (
                <div key={s.stage} className="flex items-center gap-3 text-xs">
                  <span className="w-14 font-mono tabular-nums font-semibold shrink-0" style={{ color: 'var(--text-secondary)' }}>
                    {s.label}
                  </span>
                  <div className="flex-1 h-5 rounded-lg bg-black/10 dark:bg-white/10 overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-md transition-all duration-300"
                      style={{
                        width: `${s.count > 0 ? Math.max(6, widthPct) : 0}%`,
                        background:
                          s.stage >= 14
                            ? 'linear-gradient(90deg, #7C3AED, #10B981)'
                            : 'linear-gradient(90deg, #8B5CF6, #6366F1)',
                      }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono tabular-nums font-bold">{s.count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Advanced Mock Test Analytics (Exam-Wise, Sectional, Topic-Wise) */}
        <div className="lg:col-span-8 liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Mock Test Analytics &amp; Weak-Area Radar</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Score %, Accuracy % &amp; Percentile trajectory ({filteredMocks.length} tests matched)
              </p>
            </div>

            {/* Primary Filter Segmented Pills */}
            <div className="liquid-glass rounded-full p-0.5 inline-flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
              {(
                [
                  { id: 'all', label: 'All Mocks' },
                  { id: 'exam', label: 'Exam-Wise' },
                  { id: 'sectional', label: 'Sectional' },
                  { id: 'topic', label: 'Topic-Wise' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMockFilterMode(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    mockFilterMode === tab.id ? 'bg-rose-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Secondary Drill-Down Filter Chips */}
          {mockFilterMode === 'exam' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {EXAM_FILTER_CHIPS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setSelectedExamFilter(ex)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer border transition-colors ${
                    selectedExamFilter === ex
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'border-black/10 dark:border-white/15 opacity-80 hover:opacity-100'
                  }`}
                >
                  {ex}
                </button>
              ))}
            </div>
          )}

          {mockFilterMode === 'sectional' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSectionalSub('all')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer border ${
                  selectedSectionalSub === 'all'
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'border-black/10 dark:border-white/15 opacity-80'
                }`}
              >
                All Sections
              </button>
              {SUBJECT_LIST.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSectionalSub(sub.id)}
                  className="px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer border"
                  style={{
                    backgroundColor: selectedSectionalSub === sub.id ? sub.color : 'transparent',
                    color: selectedSectionalSub === sub.id ? '#fff' : undefined,
                    borderColor: selectedSectionalSub === sub.id ? sub.color : 'var(--glass-border)',
                  }}
                >
                  {sub.shortName}
                </button>
              ))}
            </div>
          )}

          {mockFilterMode === 'topic' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {availableTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setSelectedTopicFilter(topic)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer border ${
                    selectedTopicFilter === topic
                      ? 'bg-violet-600 text-white border-violet-500'
                      : 'border-black/10 dark:border-white/15 opacity-80'
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>
          )}

          {/* Legend & Filtered Mini-KPI Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px]">
            <div className="flex items-center gap-3 font-semibold">
              <span className="inline-flex items-center gap-1 text-rose-500">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                Score % ({mockSummary.avgPct}%)
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-500">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Accuracy ({mockSummary.avgAccuracy}%)
              </span>
              <span className="inline-flex items-center gap-1 text-cyan-400">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                Percentile ({mockSummary.avgPercentile}%)
              </span>
            </div>
          </div>

          {filteredMocks.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs text-center px-4" style={{ color: 'var(--text-muted)' }}>
              No mock tests match this filter yet. Log tests in the Mocks tab with Exam Category or Topic tags to view deep progression curves.
            </div>
          ) : (
            <>
              <div className="w-full overflow-x-auto no-scrollbar">
                <svg
                  viewBox={`0 0 ${mockChart.width} ${mockChart.height}`}
                  className="w-full min-w-[320px] h-40 overflow-visible"
                >
                  {[25, 50, 75, 100].map((val) => {
                    const y = 18 + (160 - 36) * (1 - val / 100);
                    return (
                      <g key={val}>
                        <line
                          x1={20}
                          y1={y}
                          x2={mockChart.width - 10}
                          y2={y}
                          stroke="rgba(148,163,184,0.18)"
                          strokeDasharray="3 3"
                        />
                        <text x={2} y={y + 3} fontSize="9" fill="currentColor" opacity={0.45}>
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {mockChart.points.length > 1 && (
                    <>
                      <polyline
                        fill="none"
                        stroke="#F43F5E"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={mockChart.scoreLine}
                      />
                      <polyline
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="2.2"
                        strokeDasharray="5 3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={mockChart.accuracyLine}
                      />
                      <polyline
                        fill="none"
                        stroke="#22D3EE"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={mockChart.percentileLine}
                      />
                    </>
                  )}

                  {mockChart.points.map((p) => (
                    <g key={p.id}>
                      <circle cx={p.x} cy={p.yScore} r="4.2" fill="#F43F5E" />
                      <circle cx={p.x} cy={p.yAccuracy} r="3.6" fill="#10B981" />
                      <circle cx={p.x} cy={p.yPercentile} r="4.2" fill="#22D3EE" />
                    </g>
                  ))}
                </svg>
              </div>

              {/* Subject-Wise Weak Area Breakdown */}
              {weakAreaBreakdown.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
                  <div className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                    Subject Accuracy &amp; Weak-Area Breakdown
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {weakAreaBreakdown.map((item) => (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-xl border text-[11px] ${
                          item.needsDrill
                            ? 'bg-rose-500/10 border-rose-500/30'
                            : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-bold">
                          <span style={{ color: item.color }}>{item.shortName}</span>
                          {item.needsDrill && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-rose-400">
                              <AlertCircle className="w-3 h-3" />
                              Drill
                            </span>
                          )}
                        </div>
                        <div className="font-mono tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          Score {item.avgScore}% · Acc {item.avgAcc}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Row 4: Selection Capsule (SC) Economy Ledger Summary */}
      <div className="liquid-glass rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-500" />
            <div>
              <h3 className="text-base font-bold">Selection Capsule (SC) Economy Ledger Summary</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Closed-loop earn vs. Leisure Shop spend across {ledgerSummary.txCount} transactions
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-500/15 text-blue-400 font-mono text-xs font-bold tabular-nums">
            <TrendingUp className="w-3.5 h-3.5" />
            Wallet: {profile.scBalance} SC
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
              <ArrowUpRight className="w-3.5 h-3.5" />
              Total Earned
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-1">+{ledgerSummary.earned} SC</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-500">
              <ArrowDownRight className="w-3.5 h-3.5" />
              Shop Spent
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-1">-{ledgerSummary.spent} SC</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20">
            <div className="text-xs font-semibold text-rose-400">Revoked (Undo)</div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-1">-{ledgerSummary.revoked} SC</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20">
            <div className="text-xs font-semibold text-blue-400">Net Savings Rate</div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-1">{ledgerSummary.saveRate}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}
