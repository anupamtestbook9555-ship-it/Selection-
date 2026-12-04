import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  RotateCw,
  Upload,
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  Plus,
  Check,
  X,
  BrainCircuit,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { VocabWord } from '../types/game';
import {
  escapeCsvCell,
  getTodayKey,
  parseCsvRfc4180,
  VOCAB_DEMO_CSV,
} from '../data/demoSeed';
import { generateLocalVocabQuiz, LocalVocabQuizQuestion } from '../utils/vocabQuiz';
import { soundFx } from '../utils/sound';

type CsvVocabDraft = Omit<
  VocabWord,
  'id' | 'uid' | 'isDeleted' | 'deletedAt' | 'stage' | 'nextReview' | 'lastRewardCycle'
>;

export function VocabBattleView() {
  const {
    vocab,
    reviewVocabWord,
    awardVocabQuizResult,
    addVocabBatch,
    updateVocabMnemonic,
    softDeleteItem,
    pushToast,
  } = useGame();

  const [mode, setMode] = useState<'drill' | 'bank' | 'quiz'>('drill');
  const [flipped, setFlipped] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTip, setAiTip] = useState<{ mnemonic: string; editorialExample: string; examTrapTip: string } | null>(null);

  // Local Vocab Quiz state
  const [quizQuestions, setQuizQuestions] = useState<LocalVocabQuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedWordIds, setMissedWordIds] = useState<string[]>([]);
  const [quizSummary, setQuizSummary] = useState<{
    correct: number;
    total: number;
    scGain: number;
    flaggedCount: number;
  } | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newHindi, setNewHindi] = useState('');
  const [newEnglish, setNewEnglish] = useState('');
  const [newMnemonic, setNewMnemonic] = useState('');
  const [newExamTag, setNewExamTag] = useState('The Hindu Editorial');

  const [csvPreviewRows, setCsvPreviewRows] = useState<CsvVocabDraft[] | null>(null);

  const today = getTodayKey();
  const activeVocab = useMemo(() => vocab.filter((w) => !w.isDeleted), [vocab]);
  const dueQueue = useMemo(
    () => activeVocab.filter((w) => !w.nextReview || w.nextReview <= today),
    [activeVocab, today]
  );

  const [drillIdx, setDrillIdx] = useState(0);
  const currentCard = dueQueue[drillIdx % Math.max(1, dueQueue.length)] ?? activeVocab[0] ?? null;

  const filteredBank = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return activeVocab;
    return activeVocab.filter(
      (w) =>
        w.word.toLowerCase().includes(q) ||
        w.hindi.toLowerCase().includes(q) ||
        w.english.toLowerCase().includes(q) ||
        w.examTag.toLowerCase().includes(q)
    );
  }, [activeVocab, searchTerm]);

  const handleGrade = useCallback(
    async (grade: 'forgot' | 'hard' | 'good' | 'easy') => {
      if (!currentCard) return;
      const earned = await reviewVocabWord(currentCard, grade);
      setFlipped(false);
      setAiTip(null);
      setDrillIdx((i) => i + 1);
      if (earned > 0) {
        pushToast(`"${currentCard.word}" mastered (+${earned} SC)`, 'earn');
      } else {
        pushToast(`"${currentCard.word}" scheduled for re-drill`, 'info');
      }
    },
    [currentCard, reviewVocabWord, pushToast]
  );

  const handleStartQuiz = (count: 5 | 10) => {
    const generated = generateLocalVocabQuiz(activeVocab, count);
    if (generated.length === 0) {
      pushToast('Add at least 4 active vocabulary words to start a quiz.', 'warn');
      return;
    }
    setQuizQuestions(generated);
    setQuizIndex(0);
    setSelectedOption(null);
    setCorrectCount(0);
    setMissedWordIds([]);
    setQuizSummary(null);
    soundFx.playFlip();
  };

  const handlePickQuizOption = (idx: number) => {
    if (selectedOption !== null) return;
    const currentQ = quizQuestions[quizIndex];
    if (!currentQ) return;
    setSelectedOption(idx);
    if (idx === currentQ.correctIndex) {
      setCorrectCount((c) => c + 1);
      soundFx.playEarn(false);
    } else {
      setMissedWordIds((prev) => [...prev, currentQ.wordId]);
      soundFx.playLocked();
    }
  };

  const handleAdvanceQuiz = async () => {
    if (selectedOption === null) return;
    if (quizIndex + 1 < quizQuestions.length) {
      setQuizIndex((i) => i + 1);
      setSelectedOption(null);
      return;
    }
    const { scGain, flaggedCount } = await awardVocabQuizResult(
      correctCount,
      quizQuestions.length,
      missedWordIds
    );
    setQuizSummary({
      correct: correctCount,
      total: quizQuestions.length,
      scGain,
      flaggedCount,
    });
  };

  // Keyboard shortcuts in Flashcard Drill mode
  useEffect(() => {
    if (mode !== 'drill') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        soundFx.playFlip();
        setFlipped((f) => !f);
      } else if (flipped) {
        if (e.key === '1') void handleGrade('forgot');
        if (e.key === '2') void handleGrade('hard');
        if (e.key === '3') void handleGrade('good');
        if (e.key === '4') void handleGrade('easy');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, flipped, handleGrade]);

  const handleGenerateAiCoach = async () => {
    if (!currentCard) return;
    setAiLoading(true);
    setAiTip(null);
    try {
      const res = await fetch('/api/gemini/fast-vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: currentCard.word,
          hindi: currentCard.hindi,
          english: currentCard.english,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate mnemonic');
      setAiTip(data);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gemini flash-lite error', 'warn');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiMnemonic = async () => {
    if (!currentCard || !aiTip) return;
    await updateVocabMnemonic(currentCard.id, aiTip.mnemonic, aiTip.editorialExample);
    pushToast(`Saved AI mnemonic to "${currentCard.word}"`, 'earn');
  };

  const handleAddManualWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newEnglish.trim()) return;
    await addVocabBatch([
      {
        word: newWord.trim(),
        phonetic: '',
        hindi: newHindi.trim(),
        english: newEnglish.trim(),
        example: '',
        pos: 'Word',
        synonyms: '',
        antonyms: '',
        mnemonic: newMnemonic.trim(),
        examTag: newExamTag.trim() || 'Banking',
      },
    ]);
    setNewWord('');
    setNewHindi('');
    setNewEnglish('');
    setNewMnemonic('');
    setShowAddForm(false);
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

  const handleExportVocab = () => {
    const header = [
      'Word',
      'Phonetic',
      'Hindi_Meaning',
      'English_Meaning',
      'Part_of_Speech',
      'Synonyms',
      'Antonyms',
      'Mnemonic_Notes',
      'Exam_Tag',
    ];
    const lines = [
      header.join(','),
      ...activeVocab.map((w) =>
        [
          w.word,
          w.phonetic,
          w.hindi,
          w.english,
          w.pos,
          w.synonyms,
          w.antonyms,
          w.mnemonic,
          w.examTag,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    downloadCsv('horney4selection_vocab.csv', lines.join('\r\n'));
  };

  const handleCsvFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCsvRfc4180(text);
    if (rows.length < 2) {
      pushToast('CSV file needs a header row and at least 1 word.', 'warn');
      return;
    }
    const parsed: CsvVocabDraft[] = rows
      .slice(1)
      .filter((r) => r[0] && r[3])
      .map((r) => ({
        word: r[0] || '',
        phonetic: r[1] || '',
        hindi: r[2] || '',
        english: r[3] || '',
        pos: r[4] || 'Word',
        synonyms: r[5] || '',
        antonyms: r[6] || '',
        mnemonic: r[7] || '',
        examTag: r[8] || 'Imported',
        example: '',
      }));
    if (parsed.length === 0) {
      pushToast('No valid rows found (requires Word and English_Meaning).', 'warn');
      return;
    }
    setCsvPreviewRows(parsed);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Sub-Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 liquid-glass rounded-full p-1 overflow-x-auto no-scrollbar max-w-full">
          <button
            type="button"
            onClick={() => setMode('drill')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'drill' ? 'bg-violet-600 text-white' : 'opacity-75 hover:opacity-100'
            }`}
          >
            Flashcard Battle ({dueQueue.length} Due)
          </button>
          <button
            type="button"
            onClick={() => setMode('bank')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'bank' ? 'bg-violet-600 text-white' : 'opacity-75 hover:opacity-100'
            }`}
          >
            Bilingual Bank ({activeVocab.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('quiz')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'quiz' ? 'bg-violet-600 text-white' : 'opacity-75 hover:opacity-100'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            Vocab Quiz
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadCsv('vocab_demo_template.csv', VOCAB_DEMO_CSV)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer hover:scale-105 transition-transform"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-violet-500" />
            Demo Template
          </button>
          <button
            type="button"
            onClick={handleExportVocab}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer hover:scale-105 transition-transform"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import CSV
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFileSelect} />
          </label>
        </div>
      </div>

      {/* CSV Validation Preview Modal */}
      {csvPreviewRows && (
        <div className="liquid-glass-elevated rounded-3xl p-5 space-y-4 border border-violet-500/30">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold">CSV Import Validation Preview ({csvPreviewRows.length} words)</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Verify parsed bilingual columns before committing to your Vocabulary Bank.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCsvPreviewRows(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await addVocabBatch(csvPreviewRows);
                  setCsvPreviewRows(null);
                }}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Commit {csvPreviewRows.length} Words
              </button>
            </div>
          </div>
          <div className="max-h-48 overflow-auto rounded-2xl border border-black/10 dark:border-white/10">
            <table className="w-full text-xs text-left">
              <thead className="bg-black/5 dark:bg-white/5 font-semibold">
                <tr>
                  <th className="p-2.5">Word</th>
                  <th className="p-2.5">Hindi</th>
                  <th className="p-2.5">English Meaning</th>
                  <th className="p-2.5">Exam Tag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {csvPreviewRows.slice(0, 12).map((r, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 font-semibold">{r.word}</td>
                    <td className="p-2.5">{r.hindi}</td>
                    <td className="p-2.5 max-w-xs truncate">{r.english}</td>
                    <td className="p-2.5">{r.examTag}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODE 1: Flashcard Battle Drill */}
      {mode === 'drill' && currentCard && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div
              onClick={() => {
                soundFx.playFlip();
                setFlipped((f) => !f);
              }}
              className="liquid-glass-elevated rounded-3xl p-7 sm:p-9 min-h-[300px] flex flex-col justify-between cursor-pointer transition-transform duration-200 active:scale-[0.99]"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-violet-500">
                  Day {currentCard.stage} SRS · {currentCard.pos} · {currentCard.examTag}
                </span>
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                  <RotateCw className="w-3.5 h-3.5" />
                  Space or Tap to Flip
                </span>
              </div>

              <div className="my-6 text-center space-y-3">
                <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">{currentCard.word}</h2>
                {currentCard.phonetic && (
                  <div className="text-sm font-mono" style={{ color: 'var(--text-muted)' }}>
                    {currentCard.phonetic}
                  </div>
                )}

                {flipped ? (
                  <div className="pt-4 border-t border-black/10 dark:border-white/10 space-y-2.5 text-left max-w-2xl mx-auto">
                    <div className="text-lg font-bold text-amber-500">{currentCard.hindi}</div>
                    <p className="text-sm leading-relaxed">{currentCard.english}</p>
                    {currentCard.example && (
                      <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                        “{currentCard.example}”
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs">
                      {currentCard.synonyms && (
                        <div>
                          <span className="font-semibold text-emerald-500">Synonyms: </span>
                          {currentCard.synonyms}
                        </div>
                      )}
                      {currentCard.antonyms && (
                        <div>
                          <span className="font-semibold text-rose-500">Antonyms: </span>
                          {currentCard.antonyms}
                        </div>
                      )}
                    </div>
                    {currentCard.mnemonic && (
                      <div className="text-xs p-3 rounded-2xl bg-violet-500/10 border border-violet-500/20">
                        <strong className="text-violet-400">Mnemonic:</strong> {currentCard.mnemonic}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs pt-2" style={{ color: 'var(--text-muted)' }}>
                    Recall the Hindi + English meaning, then flip to grade and earn SC.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between text-xs font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                <span>Schedule: Day 0 → 1 → 3 → 7 → 14 → 30</span>
                <span>{currentCard.lastRewardCycle === today ? 'Reward claimed today' : 'Reward ready: up to +2 SC'}</span>
              </div>
            </div>

            {/* Grading Controls */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => handleGrade('forgot')}
                className="py-3 px-4 rounded-2xl liquid-glass hover:border-rose-500/50 text-xs font-bold transition-all cursor-pointer"
              >
                1 · Forgot <span className="block font-mono text-rose-500 mt-0.5">0 SC · Reset Day 0</span>
              </button>
              <button
                type="button"
                onClick={() => handleGrade('hard')}
                className="py-3 px-4 rounded-2xl liquid-glass hover:border-amber-500/50 text-xs font-bold transition-all cursor-pointer"
              >
                2 · Hard <span className="block font-mono text-amber-500 mt-0.5">+1 SC</span>
              </button>
              <button
                type="button"
                onClick={() => handleGrade('good')}
                className="py-3 px-4 rounded-2xl liquid-glass hover:border-blue-500/50 text-xs font-bold transition-all cursor-pointer"
              >
                3 · Good <span className="block font-mono text-blue-500 mt-0.5">+2 SC</span>
              </button>
              <button
                type="button"
                onClick={() => handleGrade('easy')}
                className="py-3 px-4 rounded-2xl liquid-glass hover:border-emerald-500/50 text-xs font-bold transition-all cursor-pointer"
              >
                4 · Easy <span className="block font-mono text-emerald-500 mt-0.5">+2 SC · Jump +2</span>
              </button>
            </div>
          </div>

          {/* Right: Low-Latency Gemini 3.1 Flash-Lite Mnemonic Coach */}
          <div className="lg:col-span-4 liquid-glass rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-500" />
                <h3 className="text-sm font-bold">Instant Vocab Coach</h3>
              </div>
              <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                Flash-Lite
              </span>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Generate an instant Hindi/English memory hook and banking editorial sentence for{' '}
              <strong>{currentCard.word}</strong>.
            </p>

            <button
              type="button"
              onClick={handleGenerateAiCoach}
              disabled={aiLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {aiLoading ? 'Generating...' : `Generate Mnemonic for "${currentCard.word}"`}
            </button>

            {aiTip && (
              <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
                <div>
                  <div className="font-semibold text-violet-400">Memory Hook</div>
                  <p className="mt-0.5">{aiTip.mnemonic}</p>
                </div>
                <div>
                  <div className="font-semibold text-cyan-400">Editorial Context</div>
                  <p className="mt-0.5 italic">{aiTip.editorialExample}</p>
                </div>
                <div>
                  <div className="font-semibold text-amber-400">Exam Trap Tip</div>
                  <p className="mt-0.5">{aiTip.examTrapTip}</p>
                </div>
                <button
                  type="button"
                  onClick={handleApplyAiMnemonic}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                >
                  Save Mnemonic to Card
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: Bilingual Vocab Bank */}
      {mode === 'bank' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                placeholder="Search English, Hindi, or exam tag..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl liquid-glass text-xs outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-violet-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Word
            </button>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddManualWord} className="liquid-glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                required
                placeholder="English Word"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
              />
              <input
                type="text"
                placeholder="Hindi Meaning"
                value={newHindi}
                onChange={(e) => setNewHindi(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
              />
              <input
                type="text"
                required
                placeholder="English Definition"
                value={newEnglish}
                onChange={(e) => setNewEnglish(e.target.value)}
                className="sm:col-span-4 px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
              />
              <input
                type="text"
                placeholder="Mnemonic Trick"
                value={newMnemonic}
                onChange={(e) => setNewMnemonic(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 outline-none"
              />
              <button
                type="submit"
                className="sm:col-span-2 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Add Word
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredBank.map((w) => (
              <div key={w.id} className="liquid-glass rounded-2xl p-4 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold">{w.word}</span>
                    <span className="text-xs font-mono text-violet-400">Day {w.stage}</span>
                  </div>
                  {w.hindi && <div className="text-xs font-semibold text-amber-500">{w.hindi}</div>}
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {w.english}
                  </p>
                  {w.mnemonic && (
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Trick: {w.mnemonic}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => softDeleteItem('vocab', w.id)}
                  className="p-1.5 rounded-lg opacity-45 hover:opacity-100 hover:text-rose-500 cursor-pointer shrink-0"
                  title="Move to Recycle Bin"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODE 3: 100% Local Bilingual Vocab Quiz */}
      {mode === 'quiz' && (
        <div className="max-w-3xl mx-auto">
          {quizQuestions.length === 0 ? (
            <div className="liquid-glass-elevated rounded-3xl p-6 sm:p-8 text-center space-y-5">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-violet-600/15 text-violet-400 mx-auto">
                <BrainCircuit className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold">Local Vocab Recall Quiz</h2>
                <p className="text-xs leading-relaxed max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
                  100% offline-resilient drill generated directly from your {activeVocab.length} saved words. Mixes
                  English/Hindi Meaning Match, Synonym/Antonym checks, and Context Fill-in-the-Blanks.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono tabular-nums">
                <span className="text-emerald-500 font-bold">+3 SC / Correct Answer</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-500 font-bold">+15 SC for 100% Score</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: 'var(--text-muted)' }}>Missed words flagged Hard in SRS</span>
              </div>

              {activeVocab.length < 4 ? (
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-rose-400 font-semibold">
                    You need at least 4 active words in your bank to build 4-option questions.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMode('bank')}
                    className="px-5 py-2.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Bilingual Bank to Add Words
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto pt-2">
                  <button
                    type="button"
                    onClick={() => handleStartQuiz(5)}
                    className="py-3.5 px-5 rounded-2xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Start 5-Question Sprint
                    <span className="block font-mono text-[11px] opacity-85 mt-0.5">Up to +30 SC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartQuiz(10)}
                    className="py-3.5 px-5 rounded-2xl liquid-glass hover:border-violet-500/50 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Start 10-Question Raid
                    <span className="block font-mono text-[11px] text-amber-500 mt-0.5">
                      {activeVocab.length < 10 ? `${activeVocab.length}Q available` : 'Up to +45 SC'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : quizSummary ? (
            <div className="liquid-glass-elevated rounded-3xl p-6 sm:p-8 text-center space-y-5">
              <div className="space-y-1">
                <div className="text-xs font-bold text-violet-400">Quiz Complete</div>
                <h2 className="text-3xl font-extrabold font-mono tabular-nums">
                  {quizSummary.correct} / {quizSummary.total} Correct
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Accuracy: {Math.round((quizSummary.correct / quizSummary.total) * 100)}%
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <div className="px-4 py-2 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 font-mono text-xs font-extrabold tabular-nums">
                  +{quizSummary.scGain} SC Earned
                </div>
                {quizSummary.flaggedCount > 0 && (
                  <div className="px-4 py-2 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-400 font-mono text-xs font-bold tabular-nums">
                    {quizSummary.flaggedCount} Missed Words Flagged Hard (Due Today)
                  </div>
                )}
              </div>

              {missedWordIds.length > 0 && (
                <div className="text-left rounded-2xl p-4 bg-black/5 dark:bg-white/5 space-y-2">
                  <div className="text-xs font-bold text-rose-400">Flagged for Re-Drill Today</div>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(new Set(missedWordIds)).map((id) => {
                      const w = activeVocab.find((item) => item.id === id);
                      if (!w) return null;
                      return (
                        <span
                          key={id}
                          className="text-xs px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 font-semibold"
                        >
                          {w.word} {w.hindi ? `(${w.hindi})` : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleStartQuiz(5)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Play 5Q Again
                </button>
                <button
                  type="button"
                  onClick={() => handleStartQuiz(10)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Play 10Q Again
                </button>
                {quizSummary.flaggedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizQuestions([]);
                      setMode('drill');
                      setDrillIdx(0);
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Drill Flagged Words
                  </button>
                )}
              </div>
            </div>
          ) : (
            (() => {
              const currentQ = quizQuestions[quizIndex];
              const isLast = quizIndex + 1 === quizQuestions.length;
              return (
                <div className="liquid-glass-elevated rounded-3xl p-6 sm:p-7 space-y-5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-violet-400">{currentQ.kindLabel}</span>
                    <span className="font-mono tabular-nums font-bold" style={{ color: 'var(--text-muted)' }}>
                      Question {quizIndex + 1} / {quizQuestions.length} · Score: {correctCount}
                    </span>
                  </div>

                  {/* Progress Track */}
                  <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-500 transition-all duration-300"
                      style={{ width: `${((quizIndex + (selectedOption !== null ? 1 : 0)) / quizQuestions.length) * 100}%` }}
                    />
                  </div>

                  <div className="space-y-1.5 py-2">
                    <h3 className="text-lg sm:text-xl font-bold leading-snug">{currentQ.prompt}</h3>
                    {currentQ.subPrompt && (
                      <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                        {currentQ.subPrompt}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {currentQ.options.map((opt, idx) => {
                      const answered = selectedOption !== null;
                      const isPicked = selectedOption === idx;
                      const isCorrect = idx === currentQ.correctIndex;

                      let btnStyle =
                        'border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 hover:border-violet-500/45';
                      if (answered) {
                        if (isCorrect) {
                          btnStyle = 'border-emerald-500 bg-emerald-500/15 text-emerald-400';
                        } else if (isPicked) {
                          btnStyle = 'border-rose-500 bg-rose-500/15 text-rose-400';
                        } else {
                          btnStyle = 'border-black/5 dark:border-white/5 opacity-55';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          onClick={() => handlePickQuizOption(idx)}
                          className={`min-h-[44px] w-full text-left px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold transition-all flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${btnStyle}`}
                        >
                          <span>{opt}</span>
                          {answered && isCorrect && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                          {answered && isPicked && !isCorrect && <X className="w-4 h-4 text-rose-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {selectedOption !== null && (
                    <div className="pt-2 space-y-3">
                      <div className="p-3.5 rounded-2xl bg-violet-500/10 border border-violet-500/25 text-xs leading-relaxed">
                        <strong>Answer Note:</strong> {currentQ.explanation}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleAdvanceQuiz}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                        >
                          {isLast ? 'Finish & Claim SC' : 'Next Question'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
