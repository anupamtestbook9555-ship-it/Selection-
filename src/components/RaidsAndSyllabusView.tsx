import React, { useMemo, useState } from 'react';
import {
  Trophy,
  Brain,
  Trash2,
  Upload,
  Download,
  FileSpreadsheet,
  Check,
  X,
  Plus,
  BookCheck,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  SUBJECTS,
  SUBJECT_LIST,
  SubjectId,
  SyllabusPriority,
  SyllabusStatus,
} from '../types/game';
import { escapeCsvCell, parseCsvRfc4180, SYLLABUS_DEMO_CSV } from '../data/demoSeed';
import { soundFx } from '../utils/sound';

const SYLLABUS_STATUSES: SyllabusStatus[] = ['Not Started', 'In Progress', 'Practiced', 'Revised'];

function mapCsvSubject(raw: string): SubjectId {
  const s = raw.toLowerCase();
  if (s.includes('quant') || s.includes('math')) return 'quant';
  if (s.includes('vocab')) return 'vocab';
  if (s.includes('grammar')) return 'grammar';
  if (s.includes('english') || s.includes('rc')) return 'english';
  if (s.includes('general') || s.includes('ga') || s.includes('gk')) return 'ga';
  return 'reasoning';
}

export function RaidsAndSyllabusView() {
  const {
    profile,
    syllabus,
    tests,
    logMockTest,
    updateSyllabusStatus,
    addSyllabusBatch,
    softDeleteItem,
    pushToast,
    raidsSubTab: subTab,
    setRaidsSubTab: setSubTab,
  } = useGame();

  // Mock Logger state
  const [testType, setTestType] = useState<'SECTIONAL' | 'FULL_MOCK'>('SECTIONAL');
  const [mockTier, setMockTier] = useState<'SECTIONAL' | 'PRELIMS' | 'MAINS'>('SECTIONAL');
  const [examTitle, setExamTitle] = useState('');
  const [examCategory, setExamCategory] = useState('IBPS PO');
  const [topicTag, setTopicTag] = useState('');
  const [subjectId, setSubjectId] = useState<string>('quant');
  const [score, setScore] = useState(28);
  const [maxScore, setMaxScore] = useState(35);
  const [accuracy, setAccuracy] = useState(88);
  const [percentile, setPercentile] = useState(91);

  // Deep Strategy AI state (ThinkingLevel.HIGH)
  const [strategyLoading, setStrategyLoading] = useState(false);
  const [strategyReport, setStrategyReport] = useState<{
    diagnosis: string;
    prioritySubject: string;
    tacticalSteps: string[];
    scAllocationTip: string;
  } | null>(null);

  // Syllabus filter & CSV state
  const [sylFilter, setSylFilter] = useState<SubjectId | 'all'>('all');
  const [newChapter, setNewChapter] = useState('');
  const [newSylSub, setNewSylSub] = useState<SubjectId>('quant');
  const [csvPreview, setCsvPreview] = useState<
    Array<{
      subjectId: SubjectId;
      chapter: string;
      status: SyllabusStatus;
      priority: SyllabusPriority;
      targetDate: string;
    }> | null
  >(null);

  const activeSyllabus = useMemo(() => syllabus.filter((s) => !s.isDeleted), [syllabus]);
  const visibleSyllabus = useMemo(
    () => (sylFilter === 'all' ? activeSyllabus : activeSyllabus.filter((s) => s.subjectId === sylFilter)),
    [activeSyllabus, sylFilter]
  );

  const handleLogMock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim()) return;
    await logMockTest({
      testType,
      mockTier: testType === 'SECTIONAL' ? 'SECTIONAL' : mockTier === 'SECTIONAL' ? 'PRELIMS' : mockTier,
      examTitle: examTitle.trim(),
      examCategory,
      topicTag: topicTag.trim() || undefined,
      subjectId: testType === 'FULL_MOCK' ? 'all' : subjectId,
      score,
      maxScore,
      accuracy,
      percentile,
    });
    setExamTitle('');
    setTopicTag('');
  };

  const handleRunDeepStrategy = async () => {
    setStrategyLoading(true);
    try {
      const syllabusStats = SUBJECT_LIST.map((sub) => {
        const items = activeSyllabus.filter((s) => s.subjectId === sub.id);
        const revised = items.filter((s) => s.status === 'Revised' || s.status === 'Practiced').length;
        return { subject: sub.shortName, total: items.length, mastered: revised };
      });
      const res = await fetch('/api/gemini/deep-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetExam: profile.targetExam,
          scBalance: profile.scBalance,
          totalXp: profile.totalXp,
          rankTitle: profile.rankTitle,
          streakDays: profile.streakDays,
          subjectSummary: syllabusStats,
          recentMocks: tests.slice(0, 5),
          syllabusStats,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Strategy request failed');
      setStrategyReport(data);
      soundFx.playEarn(true);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Strategy analyzer unavailable', 'warn');
    } finally {
      setStrategyLoading(false);
    }
  };

  const downloadCsv = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSyllabus = () => {
    const header = ['Subject', 'Chapter_Topic', 'Status', 'Priority', 'Target_Date'];
    const lines = [
      header.join(','),
      ...activeSyllabus.map((s) =>
        [SUBJECTS[s.subjectId].name, s.chapter, s.status, s.priority, s.targetDate].map(escapeCsvCell).join(',')
      ),
    ];
    downloadCsv('horney4selection_syllabus.csv', lines.join('\r\n'));
  };

  const handleSyllabusCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvRfc4180(text);
    if (rows.length < 2) {
      pushToast('CSV file needs a header row and at least 1 syllabus topic.', 'warn');
      return;
    }
    const parsed = rows
      .slice(1)
      .filter((r) => r[1])
      .map((r) => ({
        subjectId: mapCsvSubject(r[0] || ''),
        chapter: r[1] || '',
        status: (SYLLABUS_STATUSES.includes(r[2] as SyllabusStatus) ? r[2] : 'Not Started') as SyllabusStatus,
        priority: (['High', 'Medium', 'Low'].includes(r[3]) ? r[3] : 'High') as SyllabusPriority,
        targetDate: r[4] || '2026-12-30',
      }));
    setCsvPreview(parsed);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Clean Full-Width Segmented Tabs */}
      <div className="liquid-glass rounded-full p-1 grid grid-cols-2 gap-1.5 max-w-xl">
        <button
          type="button"
          onClick={() => setSubTab('mocks')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            subTab === 'mocks' ? 'bg-rose-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Mock Logger & Strategy</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('syllabus')}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            subTab === 'syllabus' ? 'bg-emerald-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <BookCheck className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Syllabus Tracker ({activeSyllabus.length})</span>
        </button>
      </div>

      {/* TAB 1: Mock Logger + Deep Thinking Strategy */}
      {subTab === 'mocks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <form onSubmit={handleLogMock} className="liquid-glass rounded-3xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold">Log Sectional or Full Mock</h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Sectional: +80 SC (+20 if ≥85% acc) · Prelims: +150 SC · Mains: +250 SC (+50 if ≥90%ile)
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTestType('SECTIONAL');
                    setMockTier('SECTIONAL');
                    setMaxScore(35);
                  }}
                  className={`py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    testType === 'SECTIONAL' ? 'bg-rose-600 text-white' : 'bg-black/5 dark:bg-white/10'
                  }`}
                >
                  Sectional Test
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTestType('FULL_MOCK');
                    setMockTier('PRELIMS');
                    setMaxScore(100);
                  }}
                  className={`py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    testType === 'FULL_MOCK' ? 'bg-rose-600 text-white' : 'bg-black/5 dark:bg-white/10'
                  }`}
                >
                  Full-Length Mock
                </button>
              </div>

              {testType === 'FULL_MOCK' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMockTier('PRELIMS');
                      setMaxScore(100);
                    }}
                    className={`py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      mockTier === 'PRELIMS' ? 'bg-amber-500 text-slate-950' : 'bg-black/5 dark:bg-white/10'
                    }`}
                  >
                    Prelims (+150 SC)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMockTier('MAINS');
                      setMaxScore(200);
                    }}
                    className={`py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      mockTier === 'MAINS' ? 'bg-amber-500 text-slate-950' : 'bg-black/5 dark:bg-white/10'
                    }`}
                  >
                    Mains (+250 SC)
                  </button>
                </div>
              ) : (
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
                >
                  {SUBJECT_LIST.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="text"
                required
                placeholder="e.g. SBI PO Prelims Mock #15"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={examCategory}
                  onChange={(e) => setExamCategory(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
                  aria-label="Exam Category"
                >
                  <option value="IBPS PO">IBPS PO</option>
                  <option value="SBI PO">SBI PO</option>
                  <option value="RBI Grade B">RBI Grade B</option>
                  <option value="Clerk">IBPS / SBI Clerk</option>
                  <option value="Other">Other Exam</option>
                </select>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Topic tag (e.g. DI, Puzzles)"
                  value={topicTag}
                  onChange={(e) => setTopicTag(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    Score
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl text-xs font-mono tabular-nums bg-black/5 dark:bg-white/10 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    Max
                  </label>
                  <input
                    type="number"
                    value={maxScore}
                    onChange={(e) => setMaxScore(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl text-xs font-mono tabular-nums bg-black/5 dark:bg-white/10 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    Accuracy %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={accuracy}
                    onChange={(e) => setAccuracy(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl text-xs font-mono tabular-nums bg-black/5 dark:bg-white/10 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                    %ile
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={percentile}
                    onChange={(e) => setPercentile(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl text-xs font-mono tabular-nums bg-black/5 dark:bg-white/10 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Log Mock & Claim SC
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {/* Gemini Deep Thinking Strategy Analyzer */}
            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-blue-500" />
                  <h3 className="text-base font-bold">Deep Strategy Analyzer</h3>
                </div>
                <button
                  type="button"
                  onClick={handleRunDeepStrategy}
                  disabled={strategyLoading}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {strategyLoading ? 'Thinking Deeply...' : 'Analyze Mock & Syllabus Gaps'}
                </button>
              </div>

              {strategyReport ? (
                <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
                  <div>
                    <span className="font-bold text-amber-500">Priority Target: {strategyReport.prioritySubject}</span>
                    <p className="mt-1 leading-relaxed">{strategyReport.diagnosis}</p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold">48-Hour Tactical Steps</div>
                    {strategyReport.tacticalSteps.map((step, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5">
                        {i + 1}. {step}
                      </div>
                    ))}
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20">
                    <strong className="text-blue-400">SC Allocation:</strong> {strategyReport.scAllocationTip}
                  </div>
                </div>
              ) : (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Analyzes your mock accuracy, percentile, and syllabus mastery to build a 48-hour rank-up plan.
                </p>
              )}
            </div>

            {/* Logged Mocks History */}
            <div className="liquid-glass rounded-3xl p-5 space-y-3">
              <h3 className="text-sm font-bold">Recent Mock Test Logs ({tests.length})</h3>
              <div className="space-y-2 max-h-64 overflow-auto">
                {tests.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{t.examTitle}</div>
                      <div className="font-mono tabular-nums mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                        {t.mockTier}
                        {t.examCategory ? ` · ${t.examCategory}` : ''}
                        {t.topicTag ? ` · ${t.topicTag}` : ''} · Score {t.score}/{t.maxScore} · Acc {t.accuracy}% ·{' '}
                        {t.percentile}%ile
                      </div>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-emerald-500 shrink-0">
                      +{t.scEarned} SC
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Color-Synchronized Syllabus Tracker + CSV */}
      {subTab === 'syllabus' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSylFilter('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  sylFilter === 'all' ? 'bg-blue-600 text-white' : 'liquid-glass'
                }`}
              >
                All ({activeSyllabus.length})
              </button>
              {SUBJECT_LIST.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSylFilter(s.id)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border"
                  style={{
                    backgroundColor: sylFilter === s.id ? s.color : 'transparent',
                    color: sylFilter === s.id ? '#fff' : undefined,
                    borderColor: sylFilter === s.id ? s.color : 'var(--glass-border)',
                  }}
                >
                  {s.shortName}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadCsv('syllabus_demo_template.csv', SYLLABUS_DEMO_CSV)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                Template
              </button>
              <button
                type="button"
                onClick={handleExportSyllabus}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Import CSV
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleSyllabusCsvFile} />
              </label>
            </div>
          </div>

          {csvPreview && (
            <div className="liquid-glass-elevated rounded-3xl p-4 space-y-3 border border-emerald-500/30">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Preview Syllabus Import ({csvPreview.length} chapters)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvPreview(null)}
                    className="px-3 py-1 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
                  >
                    <X className="w-3 h-3 inline mr-1" />Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await addSyllabusBatch(csvPreview);
                      setCsvPreview(null);
                    }}
                    className="px-4 py-1 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3 h-3 inline mr-1" />Commit
                  </button>
                </div>
              </div>
              <div className="max-h-40 overflow-auto text-xs space-y-1">
                {csvPreview.map((r, i) => (
                  <div key={i} className="flex justify-between p-1.5 rounded bg-black/5 dark:bg-white/5">
                    <span>
                      [{SUBJECTS[r.subjectId].shortName}] {r.chapter}
                    </span>
                    <span>
                      {r.status} · {r.priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Add Chapter */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newChapter.trim()) return;
              await addSyllabusBatch([
                {
                  subjectId: newSylSub,
                  chapter: newChapter.trim(),
                  status: 'Not Started',
                  priority: 'High',
                  targetDate: '2026-12-20',
                },
              ]);
              setNewChapter('');
            }}
            className="liquid-glass rounded-2xl p-3 flex flex-wrap items-center gap-2"
          >
            <select
              value={newSylSub}
              onChange={(e) => setNewSylSub(e.target.value as SubjectId)}
              className="px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
            >
              {SUBJECT_LIST.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortName}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Add syllabus chapter or topic..."
              value={newChapter}
              onChange={(e) => setNewChapter(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Chapter
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleSyllabus.map((topic) => {
              const sub = SUBJECTS[topic.subjectId];
              return (
                <div key={topic.id} className="liquid-glass rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                      <span className="font-bold" style={{ color: sub.color }}>
                        {sub.shortName}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>· {topic.priority}</span>
                    </div>
                    <div className="text-sm font-semibold mt-1 truncate">{topic.chapter}</div>
                    {topic.targetDate && (
                      <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Target: {topic.targetDate}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={topic.status}
                      onChange={(e) => updateSyllabusStatus(topic.id, e.target.value as SyllabusStatus)}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/10 outline-none cursor-pointer"
                    >
                      {SYLLABUS_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => softDeleteItem('syllabus', topic.id)}
                      className="p-1.5 rounded-lg opacity-45 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                      title="Move to Recycle Bin"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
