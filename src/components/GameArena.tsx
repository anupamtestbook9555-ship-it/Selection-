import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutGrid,
  Clock,
  BookOpen,
  Trophy,
  BarChart3,
  ShoppingBag,
  Settings2,
  Flame,
  Shield,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  Pause,
  Zap,
  Cloud,
  HardDrive,
  X,
  Timer,
  CheckCircle2,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { ArenaTab } from '../types/game';
import { getRankForXp } from '../data/demoSeed';
import {
  getCapsuleThemeMeta,
  SelectionCapsuleIcon,
} from './SelectionCapsuleEmblem';
import { LivingThemeCanvas } from './LivingThemeCanvas';
import { AllClearCelebration } from './AllClearCelebration';
import { CommandHubView } from './CommandHubView';
import { FocusCloakView } from './FocusCloakView';
import { VocabBattleView } from './VocabBattleView';
import { RaidsAndSyllabusView } from './RaidsAndSyllabusView';
import { StatsView } from './StatsView';
import { LeisureShopView } from './LeisureShopView';
import { VaultSheetsView } from './VaultSheetsView';

const TABS: Array<{ id: ArenaTab; label: string; keyHint: string; icon: React.ReactNode }> = [
  { id: 'hub', label: 'Command', keyHint: 'H', icon: <LayoutGrid className="w-4 h-4" /> },
  { id: 'focus', label: 'Focus', keyHint: 'F', icon: <Clock className="w-4 h-4" /> },
  { id: 'vocab', label: 'Vocab', keyHint: 'V', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'raids', label: 'Mocks', keyHint: 'M', icon: <Trophy className="w-4 h-4" /> },
  { id: 'stats', label: 'Stats', keyHint: 'A', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'shop', label: 'Shop', keyHint: 'S', icon: <ShoppingBag className="w-4 h-4" /> },
  { id: 'vault', label: 'Vault', keyHint: 'P', icon: <Settings2 className="w-4 h-4" /> },
];

export function GameArena() {
  const {
    gamePhase,
    setGamePhase,
    activeTab,
    setActiveTab,
    isDemoMode,
    firebaseUser,
    profile,
    activePass,
    endActivePassEarly,
    isFlowStateActive,
    isMuted,
    toggleMute,
    alarmEnabled,
    toggleAlarm,
    activeAlarm,
    dismissAlarm,
    toasts,
    logoutSession,
    enterDemoArena,
  } = useGame();

  const [nowMs, setNowMs] = useState(Date.now());
  const [confirmEndPass, setConfirmEndPass] = useState(false);
  const [scPulse, setScPulse] = useState(false);
  const prevScRef = useRef(profile.scBalance);

  const rankInfo = getRankForXp(profile.totalXp);
  const capsuleTheme = getCapsuleThemeMeta(profile.themePreset, profile.themeSubMode ?? 'original');

  // Trigger brief spring pulse on Selection Capsule icon whenever SC is earned or spent
  useEffect(() => {
    if (profile.scBalance !== prevScRef.current) {
      prevScRef.current = profile.scBalance;
      setScPulse(true);
      const id = setTimeout(() => setScPulse(false), 380);
      return () => clearTimeout(id);
    }
  }, [profile.scBalance]);

  useEffect(() => {
    if (!activePass) {
      setConfirmEndPass(false);
      return;
    }
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activePass]);

  // Global keyboard shortcuts for fast game navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (confirmEndPass) {
          setConfirmEndPass(false);
          return;
        }
        setGamePhase(gamePhase === 'PAUSED' ? 'PLAYING' : 'PAUSED');
        return;
      }
      if (gamePhase !== 'PLAYING') return;
      const lower = e.key.toLowerCase();
      if (lower === 'h') setActiveTab('hub');
      else if (lower === 'f') setActiveTab('focus');
      else if (lower === 'v') setActiveTab('vocab');
      else if (lower === 'm') setActiveTab('raids');
      else if (lower === 'a') setActiveTab('stats');
      else if (lower === 's') setActiveTab('shop');
      else if (lower === 'p') setActiveTab('vault');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gamePhase, setGamePhase, setActiveTab, confirmEndPass]);

  const activePassRemainSec = activePass ? Math.max(0, Math.floor((activePass.expiresAt - nowMs) / 1000)) : 0;
  const passMin = String(Math.floor(activePassRemainSec / 60)).padStart(2, '0');
  const passSec = String(activePassRemainSec % 60).padStart(2, '0');

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col">
      {/* Living Theme World Ambient Canvas */}
      <LivingThemeCanvas
        themePreset={profile.themePreset}
        themeSubMode={profile.themeSubMode ?? 'original'}
      />

      {/* Top Perimeter Game HUD */}
      <header className="relative z-20 px-3 sm:px-6 pt-3 pb-2 shrink-0 space-y-2">
        <div className="liquid-glass rounded-full px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
          {/* Left: Brand Lockup + Rank + XP + Streak */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="flex items-center gap-2 shrink-0 cursor-pointer text-left"
              title="Horney4Selection — Command Hub"
            >
              <SelectionCapsuleIcon size={30} />
              <div className="leading-tight">
                <div className="text-xs sm:text-sm font-extrabold tracking-tight truncate max-w-[128px] sm:max-w-[165px]">
                  Horney4Selection
                </div>
                <div className="hidden md:flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-semibold truncate max-w-[88px]" style={{ color: 'var(--text-secondary)' }}>
                    {rankInfo.title}
                  </span>
                  <div className="w-14 h-1.5 rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all"
                      style={{ width: `${rankInfo.progressPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {profile.totalXp} XP
                  </span>
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-mono tabular-nums font-bold shrink-0">
              <span className="inline-flex items-center gap-1 text-amber-500 whitespace-nowrap" title="Study Streak">
                <Flame className="w-3.5 h-3.5 fill-current" />
                {profile.streakDays}d
              </span>
              <span className="hidden xs:inline-flex sm:inline-flex items-center gap-1 text-cyan-500 whitespace-nowrap" title="Streak Freeze Shields">
                <Shield className="w-3.5 h-3.5" />
                {profile.streakShields}
              </span>
            </div>
          </div>

          {/* Center (Desktop / >=640px): Flow-State Combo & Active Leisure Pass Countdown Pill */}
          <div className="hidden sm:flex items-center gap-2 min-w-0">
            {isFlowStateActive && (
              <div className="hidden lg:inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-bold tabular-nums whitespace-nowrap">
                <Zap className="w-3.5 h-3.5 fill-current" />
                1.25x Flow Aura
              </div>
            )}

            {activePass && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-mono font-bold tabular-nums min-w-0">
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[140px] whitespace-nowrap">{activePass.label}</span>
                <span className="whitespace-nowrap">
                  {passMin}:{passSec}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmEndPass(true)}
                  className="ml-0.5 p-0.5 rounded-full hover:bg-emerald-500/30 text-emerald-300 hover:text-white transition-colors cursor-pointer shrink-0"
                  title="End active leisure pass early"
                  aria-label="End active pass"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Theme-Synced Glowing SC Wallet + Sync Mode + Sound + Pause */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-xs font-extrabold tabular-nums whitespace-nowrap transition-transform hover:scale-105 cursor-pointer border"
              style={{
                backgroundColor: capsuleTheme.walletBg,
                borderColor: capsuleTheme.walletBorder,
                boxShadow: capsuleTheme.walletGlow,
                color: capsuleTheme.walletText,
              }}
              title="Open Leisure Shop"
            >
              <SelectionCapsuleIcon size={20} pulse={scPulse} />
              <span>{profile.scBalance} SC</span>
            </button>

            <span
              className="hidden lg:inline-flex items-center gap-1 text-[11px] font-medium px-2 whitespace-nowrap"
              style={{ color: 'var(--text-muted)' }}
              title={isDemoMode ? 'Local Demo Sandbox' : 'Synced to Cloud Firestore'}
            >
              {isDemoMode || !firebaseUser ? (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  Demo
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                  Cloud
                </>
              )}
            </span>

            <button
              type="button"
              onClick={toggleAlarm}
              className={`p-1.5 sm:p-2 rounded-full transition-colors cursor-pointer relative ${
                alarmEnabled
                  ? 'text-emerald-500 hover:bg-emerald-500/15'
                  : 'opacity-55 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              title={alarmEnabled ? 'Alarm Sound: ON (Click to disable)' : 'Alarm Sound: OFF (Click to enable)'}
              aria-label={alarmEnabled ? 'Disable alarm chime' : 'Enable alarm chime'}
            >
              {alarmEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 sm:p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title={isMuted ? 'Unmute Sound FX' : 'Mute Sound FX'}
              aria-label={isMuted ? 'Unmute Sound FX' : 'Mute Sound FX'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 opacity-60" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setGamePhase('PAUSED')}
              className="p-1.5 sm:p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Pause (Esc)"
              aria-label="Pause study arena"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile (<640px) Dedicated Active Leisure Pass Sub-Bar — zero overlap */}
        {activePass && (
          <div className="sm:hidden liquid-glass rounded-full px-3.5 py-1.5 flex items-center justify-between gap-2 bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 text-xs font-mono font-bold tabular-nums">
            <div className="flex items-center gap-2 min-w-0">
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate whitespace-nowrap">{activePass.label}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="whitespace-nowrap">
                {passMin}:{passSec}
              </span>
              <button
                type="button"
                onClick={() => setConfirmEndPass(true)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-200 text-[11px] font-sans font-semibold cursor-pointer"
                title="End active leisure pass early"
              >
                <X className="w-3 h-3" />
                End
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Scrollable Arena Playfield */}
      <main className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto h-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="h-full"
            >
              {activeTab === 'hub' && <CommandHubView />}
              {activeTab === 'focus' && <FocusCloakView />}
              {activeTab === 'vocab' && <VocabBattleView />}
              {activeTab === 'raids' && <RaidsAndSyllabusView />}
              {activeTab === 'stats' && <StatsView />}
              {activeTab === 'shop' && <LeisureShopView />}
              {activeTab === 'vault' && <VaultSheetsView />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Bottom Floating Liquid Glass Arena Dock — All 7 Primary Tabs, Smooth Mobile Scroll */}
      <nav className="relative z-20 px-3 sm:px-4 pb-3 pt-1 shrink-0 flex justify-center">
        <div className="liquid-glass rounded-full p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar snap-x snap-mandatory max-w-full">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`snap-center inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-blue-600 text-white shadow-md' : 'opacity-80 hover:opacity-100'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification Stack with Theme-Aware SC Icon */}
      <div className="fixed bottom-20 right-4 z-40 space-y-2 pointer-events-none max-w-xs w-full">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 24, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.95 }}
              className={`liquid-glass-elevated rounded-2xl px-3.5 py-2.5 text-xs font-semibold shadow-xl border flex items-center gap-2.5 ${
                t.tone === 'earn'
                  ? 'border-emerald-500/40 text-emerald-400'
                  : t.tone === 'spend'
                    ? 'border-amber-500/40 text-amber-400'
                    : t.tone === 'warn'
                      ? 'border-rose-500/40 text-rose-400'
                      : 'border-blue-500/30'
              }`}
            >
              {(t.tone === 'earn' || t.tone === 'spend') && <SelectionCapsuleIcon size={20} />}
              <span className="min-w-0">{t.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Confirm End Active Pass Modal */}
      {confirmEndPass && activePass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
          <div className="liquid-glass-elevated rounded-3xl p-6 max-w-sm w-full space-y-4 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 mx-auto">
              <Timer className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold">End Active Pass Early?</h2>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Stop <strong style={{ color: 'var(--text-primary)' }}>{activePass.label}</strong> with{' '}
                <span className="font-mono tabular-nums font-bold text-emerald-400">
                  {passMin}:{passSec}
                </span>{' '}
                remaining and return to study mode?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmEndPass(false)}
                className="py-2.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
              >
                Keep Running
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = activePass.id;
                  setConfirmEndPass(false);
                  await endActivePassEarly(id);
                }}
                className="py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                End Pass
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {gamePhase === 'PAUSED' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
          <div className="liquid-glass-elevated rounded-3xl p-7 max-w-sm w-full space-y-5 text-center">
            <div className="flex justify-center">
              <SelectionCapsuleIcon size={48} />
            </div>
            <div>
              <h2 className="text-xl font-extrabold">Arena Paused</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {profile.displayName} · {rankInfo.title} · {profile.scBalance} SC
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setGamePhase('PLAYING')}
                className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
              >
                Resume Study Arena
              </button>
              <button
                type="button"
                onClick={() => {
                  setGamePhase('TITLE_MENU');
                }}
                className="w-full py-2.5 rounded-full liquid-glass text-sm font-semibold cursor-pointer"
              >
                Return to Title Screen
              </button>
              {isDemoMode ? (
                <button
                  type="button"
                  onClick={() => enterDemoArena(true)}
                  className="w-full py-2.5 rounded-full liquid-glass text-xs font-semibold text-amber-500 cursor-pointer"
                >
                  Reset Demo Sandbox (340 SC)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={logoutSession}
                  className="w-full py-2.5 rounded-full liquid-glass text-xs font-semibold text-rose-400 cursor-pointer"
                >
                  Sign Out
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Global Dismissible Alarm Alert Modal (Focus Timer 00:00 or Leisure Pass 00:00) */}
      <AnimatePresence>
        {activeAlarm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="liquid-glass-elevated rounded-3xl p-6 sm:p-7 max-w-sm w-full space-y-5 text-center border border-amber-500/40"
            >
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 mx-auto relative">
                {activeAlarm.kind === 'FOCUS_TIMER' ? (
                  <Clock className="w-7 h-7 animate-pulse" />
                ) : (
                  <ShoppingBag className="w-7 h-7 animate-pulse" />
                )}
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-400 text-[11px] font-mono font-bold tabular-nums">
                  <Bell className="w-3 h-3" />
                  00:00 · TIMER ALARM
                </div>
                <h2 className="text-xl font-extrabold">{activeAlarm.title}</h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {activeAlarm.subtitle}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={dismissAlarm}
                  className="w-full py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-600/25 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Dismiss Alarm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dest = activeAlarm.kind === 'LEISURE_PASS' ? 'hub' : 'focus';
                    dismissAlarm();
                    setActiveTab(dest);
                  }}
                  className="w-full py-2.5 rounded-full liquid-glass text-xs font-semibold cursor-pointer"
                >
                  {activeAlarm.kind === 'LEISURE_PASS' ? 'Return to Command Hub' : 'View Focus Cloak'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Daily All-Clear Theme Celebration Overlay */}
      <AllClearCelebration />
    </div>
  );
}
