import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  ExternalLink,
  UploadCloud,
  DownloadCloud,
  Trash2,
  RotateCcw,
  Palette,
  UserCheck,
  AlertTriangle,
  Bell,
  BellOff,
  Coins,
  Phone,
  Mail,
  Target,
  LogOut,
  ShieldAlert,
  Receipt,
  SunMoon,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { SUBJECTS, THEME_PRESETS, ThemeSubMode } from '../types/game';
import { getRankForXp } from '../data/demoSeed';
import {
  buildLedgerSheetRows,
  buildSyllabusSheetRows,
  buildVocabSheetRows,
  createStudySpreadsheet,
  exportDataToSheetTab,
  fetchSpreadsheetMeta,
  readSheetTabValues,
  SheetMetadata,
} from '../services/googleSheets';
import { GoogleSignInButton, SelectionCapsuleIcon } from './SelectionCapsuleEmblem';

type VaultTab = 'profile' | 'sheets' | 'ledger';

const SUB_MODE_OPTIONS: Array<{ id: ThemeSubMode; label: string; hint: string }> = [
  { id: 'original', label: 'Original', hint: 'Signature canvas & glass' },
  { id: 'light', label: 'Light', hint: 'Crisp high-contrast daylight' },
  { id: 'dark', label: 'Dark', hint: 'Deep night focus' },
];

export function VaultSheetsView() {
  const {
    profile,
    isDemoMode,
    firebaseUser,
    habits,
    vocab,
    syllabus,
    scLedger,
    setThemePreset,
    setThemeSubMode,
    updateProfileMeta,
    resetAllData,
    alarmEnabled,
    toggleAlarm,
    restoreItem,
    permanentDeleteItem,
    addVocabBatch,
    sheetsToken,
    sheetsEmail,
    linkedSpreadsheetId,
    setLinkedSpreadsheetId,
    connectSheets,
    disconnectSheets,
    loginWithGoogle,
    logoutSession,
    pushToast,
  } = useGame();

  const [vaultTab, setVaultTab] = useState<VaultTab>('profile');
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [mobileNumber, setMobileNumber] = useState(profile.mobileNumber || '');
  const [targetExam, setTargetExam] = useState(profile.targetExam);
  const [savingProfile, setSavingProfile] = useState(false);

  const [sheetInput, setSheetInput] = useState(linkedSpreadsheetId);
  const [sheetMeta, setSheetMeta] = useState<SheetMetadata | null>(null);
  const [selectedImportTab, setSelectedImportTab] = useState('');
  const [sheetsBusy, setSheetsBusy] = useState(false);

  // Two-step confirmation for Full Data Reset
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetPhrase, setResetPhrase] = useState('');
  const [resettingData, setResettingData] = useState(false);

  // Mandatory explicit confirmation dialog before mutating Google Sheets
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setMobileNumber(profile.mobileNumber || '');
    setTargetExam(profile.targetExam);
  }, [profile.displayName, profile.mobileNumber, profile.targetExam]);

  const deletedHabits = useMemo(() => habits.filter((h) => h.isDeleted), [habits]);
  const deletedVocab = useMemo(() => vocab.filter((v) => v.isDeleted), [vocab]);
  const deletedSyllabus = useMemo(() => syllabus.filter((s) => s.isDeleted), [syllabus]);
  const totalDeleted = deletedHabits.length + deletedVocab.length + deletedSyllabus.length;

  const economySummary = useMemo(() => {
    const ledgerEarned = scLedger
      .filter((tx) => tx.type === 'EARN')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const ledgerSpent = scLedger
      .filter((tx) => tx.type === 'SPEND')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const lifetimeEarned = Math.max(profile.lifetimeScEarned ?? 0, ledgerEarned);
    const totalSpent = Math.max(profile.lifetimeScSpent ?? 0, ledgerSpent);
    const netSavingsRate =
      lifetimeEarned > 0
        ? Math.max(0, Math.round(((lifetimeEarned - totalSpent) / lifetimeEarned) * 100))
        : 0;
    return { lifetimeEarned, totalSpent, netSavingsRate };
  }, [scLedger, profile.lifetimeScEarned, profile.lifetimeScSpent]);

  const rankInfo = getRankForXp(profile.totalXp);
  const resolvedEmail = firebaseUser?.email || profile.email || '';
  const avatarInitials = (profile.displayName || 'A')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfileMeta({
        displayName: displayName.trim() || 'Banking Aspirant',
        mobileNumber: mobileNumber.trim(),
        targetExam: targetExam.trim() || 'IBPS PO + SBI PO',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConfirmResetAllData = async () => {
    setResettingData(true);
    try {
      await resetAllData();
      setResetConfirmOpen(false);
      setResetPhrase('');
    } finally {
      setResettingData(false);
    }
  };

  const handleCreateSpreadsheet = async () => {
    if (!sheetsToken) return;
    setSheetsBusy(true);
    try {
      const meta = await createStudySpreadsheet(sheetsToken, `Horney4Selection — ${profile.displayName}`);
      setSheetMeta(meta);
      setLinkedSpreadsheetId(meta.spreadsheetId);
      setSheetInput(meta.spreadsheetId);
      setSelectedImportTab(meta.sheetTitles[0] || '');
      pushToast(`Created Google Sheet "${meta.title}"`, 'earn');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create spreadsheet', 'warn');
    } finally {
      setSheetsBusy(false);
    }
  };

  const handleLoadSheetMeta = async () => {
    if (!sheetsToken || !sheetInput.trim()) return;
    setSheetsBusy(true);
    try {
      const meta = await fetchSpreadsheetMeta(sheetsToken, sheetInput.trim());
      setSheetMeta(meta);
      setLinkedSpreadsheetId(meta.spreadsheetId);
      setSelectedImportTab(meta.sheetTitles[0] || '');
      pushToast(`Connected to "${meta.title}"`, 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load spreadsheet', 'warn');
    } finally {
      setSheetsBusy(false);
    }
  };

  const triggerExportToSheets = () => {
    if (!sheetsToken || !linkedSpreadsheetId) return;
    const activeVocabCount = vocab.filter((v) => !v.isDeleted).length;
    const activeSylCount = syllabus.filter((s) => !s.isDeleted).length;
    setPendingConfirm({
      title: 'Overwrite Google Sheet Tabs?',
      description: `This will update "Vocab" (${activeVocabCount} words), "Syllabus" (${activeSylCount} chapters), and "SC_Ledger" (${scLedger.length} entries) inside "${sheetMeta?.title || linkedSpreadsheetId}".`,
      onConfirm: async () => {
        setSheetsBusy(true);
        try {
          await exportDataToSheetTab(sheetsToken, linkedSpreadsheetId, 'Vocab', buildVocabSheetRows(vocab));
          await exportDataToSheetTab(sheetsToken, linkedSpreadsheetId, 'Syllabus', buildSyllabusSheetRows(syllabus));
          await exportDataToSheetTab(sheetsToken, linkedSpreadsheetId, 'SC_Ledger', buildLedgerSheetRows(scLedger));
          pushToast('Synced Vocab, Syllabus & SC Ledger to Google Sheets!', 'earn');
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Sheets export failed', 'warn');
        } finally {
          setSheetsBusy(false);
          setPendingConfirm(null);
        }
      },
    });
  };

  const handleImportVocabFromSheet = async () => {
    if (!sheetsToken || !linkedSpreadsheetId || !selectedImportTab) return;
    setSheetsBusy(true);
    try {
      const rows = await readSheetTabValues(sheetsToken, linkedSpreadsheetId, selectedImportTab);
      if (rows.length < 2) {
        pushToast(`Tab "${selectedImportTab}" has fewer than 2 rows.`, 'warn');
        return;
      }
      const parsed = rows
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
          examTag: r[8] || 'Google Sheets',
          example: '',
        }));
      if (parsed.length === 0) {
        pushToast('No valid vocab rows (expects Word in Col A and English_Meaning in Col D).', 'warn');
        return;
      }
      await addVocabBatch(parsed);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Import from Google Sheets failed', 'warn');
    } finally {
      setSheetsBusy(false);
    }
  };

  return (
    <div className="space-y-5 pb-4">
      {/* Confirmation Modal for Google Sheets Mutations */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="liquid-glass-elevated rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-2 text-amber-500 font-bold text-base">
              <AlertTriangle className="w-5 h-5" />
              {pendingConfirm.title}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {pendingConfirm.description}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sheetsBusy}
                onClick={() => void pendingConfirm.onConfirm()}
                className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                {sheetsBusy ? 'Syncing...' : 'Confirm & Sync'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Two-Step Confirmation Modal for Reset All Data */}
      {resetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
          <div className="liquid-glass-elevated rounded-3xl p-6 max-w-md w-full space-y-4 border border-rose-500/40">
            <div className="flex items-center gap-2 text-rose-500 font-bold text-base">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              Reset All Data &amp; Start Fresh?
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              This will permanently wipe all your habits, habit logs, vocabulary cards, syllabus progress, mock test records, shop passes, and SC audit ledger entries, resetting your Selection Capsule balance, XP, and streak to <strong>0</strong>. Your signed-in account and theme preference remain intact.
            </p>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                Type <span className="font-mono text-rose-400">RESET</span> below to confirm:
              </label>
              <input
                type="text"
                value={resetPhrase}
                onChange={(e) => setResetPhrase(e.target.value)}
                placeholder="Type RESET"
                className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-black/10 dark:bg-white/10 border border-rose-500/30 outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setResetConfirmOpen(false);
                  setResetPhrase('');
                }}
                className="px-4 py-2 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetPhrase.trim().toUpperCase() !== 'RESET' || resettingData}
                onClick={handleConfirmResetAllData}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                {resettingData ? 'Resetting...' : 'Reset Everything to 0'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vault Sub-Tab Switcher: Profile | Sheets | Ledger */}
      <div className="liquid-glass rounded-full p-1 grid grid-cols-3 gap-1.5 max-w-lg">
        <button
          type="button"
          onClick={() => setVaultTab('profile')}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            vaultTab === 'profile' ? 'bg-blue-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Profile</span>
        </button>
        <button
          type="button"
          onClick={() => setVaultTab('sheets')}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            vaultTab === 'sheets' ? 'bg-emerald-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
          <span>Sheets</span>
        </button>
        <button
          type="button"
          onClick={() => setVaultTab('ledger')}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            vaultTab === 'ledger' ? 'bg-amber-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
          }`}
        >
          <Receipt className="w-3.5 h-3.5 shrink-0" />
          <span>Ledger ({scLedger.length})</span>
        </button>
      </div>

      {/* TAB 1: FULL ASPIRANT PROFILE, SC ECONOMY SUMMARY, THEMES & CONTROLS */}
      {vaultTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Aspirant Account Details + SC Economy Summary */}
          <div className="lg:col-span-6 space-y-5">
            <div className="liquid-glass rounded-3xl p-5 space-y-5">
              {/* Identity Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  {profile.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt={profile.displayName}
                      className="w-12 h-12 rounded-2xl object-cover border border-white/20 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/35 text-blue-500 font-extrabold text-sm flex items-center justify-center shrink-0">
                      {avatarInitials || 'A'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-base font-extrabold truncate">{profile.displayName}</div>
                    <div className="text-xs flex items-center gap-1.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                      <Mail className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {isDemoMode || !resolvedEmail ? 'Demo Sandbox Account' : resolvedEmail}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums mt-0.5 text-blue-500 font-semibold">
                      {rankInfo.title} · {profile.totalXp} XP · {profile.streakDays}d Streak
                    </div>
                  </div>
                </div>

                {isDemoMode || !firebaseUser ? (
                  <button
                    type="button"
                    onClick={loginWithGoogle}
                    className="px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Sign In Cloud
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={logoutSession}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full liquid-glass text-xs font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                )}
              </div>

              {/* Editable Personal Info Form */}
              <form onSubmit={handleSaveProfile} className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="block font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Aspirant Full Name"
                      className="w-full px-3 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                      <input
                        type="tel"
                        maxLength={24}
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-end">
                  <div className="sm:col-span-9 space-y-1">
                    <label className="block font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Target Banking Exam
                    </label>
                    <div className="relative">
                      <Target className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                      <input
                        type="text"
                        maxLength={120}
                        value={targetExam}
                        onChange={(e) => setTargetExam(e.target.value)}
                        placeholder="e.g. IBPS PO + SBI PO + RBI Grade B"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="sm:col-span-3 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            </div>

            {/* Selection Capsule Economy Summary */}
            <div className="liquid-glass rounded-3xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-bold">Selection Capsule (SC) Economy</h3>
                </div>
                <SelectionCapsuleIcon size={26} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Current Balance
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5 text-blue-500">
                    {profile.scBalance} SC
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                  <div className="text-[11px] font-semibold text-emerald-500">Lifetime SC Earned</div>
                  <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
                    +{economySummary.lifetimeEarned} SC
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                  <div className="text-[11px] font-semibold text-amber-500">Total Spent in Shop</div>
                  <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
                    -{economySummary.totalSpent} SC
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-violet-500/10 border border-violet-500/20">
                  <div className="text-[11px] font-semibold text-violet-400">Net Savings Rate</div>
                  <div className="text-xl font-extrabold font-mono tabular-nums mt-0.5">
                    {economySummary.netSavingsRate}%
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Theme Presets, Sub-Modes & Account Controls */}
          <div className="lg:col-span-6 space-y-5">
            <div className="liquid-glass rounded-3xl p-5 space-y-4">
              {/* Light / Dark / Original Sub-Mode Switcher */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    <SunMoon className="w-3.5 h-3.5 text-blue-500" />
                    Theme Tone Sub-Mode
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {SUB_MODE_OPTIONS.find((m) => m.id === (profile.themeSubMode ?? 'original'))?.hint}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SUB_MODE_OPTIONS.map((mode) => {
                    const active = (profile.themeSubMode ?? 'original') === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setThemeSubMode(mode.id)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                            : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 opacity-80 hover:opacity-100'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 9 Curated Theme Presets */}
              <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
                <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  <Palette className="w-3.5 h-3.5" />
                  9 Living World Themes
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {THEME_PRESETS.map((t) => {
                    const active = profile.themePreset === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setThemePreset(t.id)}
                        className={`p-2.5 rounded-2xl text-left border transition-all cursor-pointer flex items-center gap-2.5 ${
                          active ? 'border-blue-500 bg-blue-500/10' : 'border-black/10 dark:border-white/10'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                          style={{ background: t.previewBg }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{t.name}</div>
                          <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                            {t.mode} · {t.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Preferences & Reset All Data */}
            <div className="liquid-glass rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    {alarmEnabled ? (
                      <Bell className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5 opacity-60" />
                    )}
                    Timer &amp; Leisure Pass Alarm Sound
                  </div>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Plays an offline chime cadence once when timers reach 00:00.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={alarmEnabled}
                  onClick={toggleAlarm}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                    alarmEnabled
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-black/10 dark:bg-white/10 opacity-75'
                  }`}
                >
                  {alarmEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="pt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-rose-500">Danger Zone</div>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Clear all study logs, habits, vocab, mocks &amp; reset SC to 0.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/40 text-rose-500 text-xs font-bold cursor-pointer transition-colors"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Reset All Data (Start Fresh)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GOOGLE SHEETS STUDY SYNC */}
      {vaultTab === 'sheets' && (
        <div className="liquid-glass rounded-3xl p-6 max-w-3xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
              <h2 className="text-base font-bold">Google Sheets Study Sync</h2>
            </div>
            {sheetsToken && (
              <button
                type="button"
                onClick={disconnectSheets}
                className="text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
              >
                Disconnect
              </button>
            )}
          </div>

          {!sheetsToken ? (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Connect Google Sheets to export your bilingual Vocab Bank, Syllabus chapters, and SC Ledger or import study rows directly from your spreadsheets.
              </p>
              <GoogleSignInButton onClick={connectSheets} label="Connect Google Sheets" />
            </div>
          ) : (
            <div className="space-y-3.5 text-xs">
              <div className="text-emerald-500 font-semibold">
                Authorized {sheetsEmail ? `as ${sheetsEmail}` : ''}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sheetsBusy}
                  onClick={handleCreateSpreadsheet}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                >
                  Create New Study Ledger Sheet
                </button>
                {sheetMeta?.spreadsheetUrl && (
                  <a
                    href={sheetMeta.spreadsheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl liquid-glass font-semibold"
                  >
                    Open Sheet <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Paste Google Sheet URL or Spreadsheet ID..."
                  value={sheetInput}
                  onChange={(e) => setSheetInput(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/10 outline-none"
                />
                <button
                  type="button"
                  disabled={sheetsBusy}
                  onClick={handleLoadSheetMeta}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 text-white font-semibold cursor-pointer"
                >
                  Load
                </button>
              </div>

              {linkedSpreadsheetId && (
                <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={sheetsBusy}
                      onClick={triggerExportToSheets}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      Export All to Sheets
                    </button>

                    {sheetMeta && sheetMeta.sheetTitles.length > 0 && (
                      <>
                        <select
                          value={selectedImportTab}
                          onChange={(e) => setSelectedImportTab(e.target.value)}
                          className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/10 outline-none"
                        >
                          {sheetMeta.sheetTitles.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={sheetsBusy}
                          onClick={handleImportVocabFromSheet}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl liquid-glass font-semibold cursor-pointer"
                        >
                          <DownloadCloud className="w-3.5 h-3.5" />
                          Import Vocab Tab
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: IMMUTABLE SC AUDIT LEDGER + 30-DAY RECYCLE BIN */}
      {vaultTab === 'ledger' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 liquid-glass rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold">Immutable SC Audit Ledger ({scLedger.length})</h3>
            {scLedger.length === 0 ? (
              <div className="text-xs py-10 text-center" style={{ color: 'var(--text-muted)' }}>
                No Selection Capsule transactions recorded yet. Complete habits, focus blocks, vocab drills, or mock tests to populate your ledger.
              </div>
            ) : (
              <div className="max-h-96 overflow-auto space-y-2">
                {scLedger.map((tx) => {
                  const colorClass =
                    tx.type === 'EARN'
                      ? 'text-emerald-500'
                      : tx.type === 'SPEND'
                        ? 'text-amber-500'
                        : 'text-rose-500';
                  const sign = tx.type === 'EARN' ? '+' : '-';
                  return (
                    <div
                      key={tx.id}
                      className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{tx.note}</div>
                        <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                          {tx.type} · {tx.source}
                        </div>
                      </div>
                      <span className={`font-mono font-bold tabular-nums shrink-0 ${colorClass}`}>
                        {sign}
                        {tx.amount} SC
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 liquid-glass rounded-3xl p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold">30-Day Recycle Bin ({totalDeleted})</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Restore soft-deleted habits, vocab words, or syllabus topics with full history intact.
              </p>
            </div>
            {totalDeleted === 0 ? (
              <div className="text-xs py-10 text-center" style={{ color: 'var(--text-muted)' }}>
                Recycle Bin is empty.
              </div>
            ) : (
              <div className="max-h-96 overflow-auto space-y-2">
                {deletedHabits.map((h) => (
                  <div key={h.id} className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold" style={{ color: SUBJECTS[h.subjectId].color }}>Habit · </span>
                      <span className="truncate">{h.title}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => restoreItem('habits', h.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => permanentDeleteItem('habits', h.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {deletedVocab.map((w) => (
                  <div key={w.id} className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-violet-400">Vocab · </span>
                      <span className="truncate">{w.word}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => restoreItem('vocab', w.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => permanentDeleteItem('vocab', w.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {deletedSyllabus.map((s) => (
                  <div key={s.id} className="p-3 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-emerald-400">Syllabus · </span>
                      <span className="truncate">{s.chapter}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => restoreItem('syllabus', s.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => permanentDeleteItem('syllabus', s.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
