import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  Droplets,
  Hourglass,
  CircleDot,
  Trees,
  CloudRain,
  Orbit,
  Sun,
  Zap,
  Waves,
  Bell,
  BellOff,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { SUBJECTS, SUBJECT_LIST, SubjectId, ThemePresetId } from '../types/game';

type TimerMode = 'pomodoro' | 'custom' | 'stopwatch';
type ExclusiveClockId =
  | 'tree'
  | 'rain-gauge'
  | 'pulsar-orrery'
  | 'zen-sundial'
  | 'laser-ring'
  | 'aurora-dial';
type VisualEngine = 'circular' | 'water' | 'sand' | ExclusiveClockId;

const THEME_EXCLUSIVE_CLOCK: Partial<
  Record<ThemePresetId, { id: ExclusiveClockId; label: string; activeClass: string }>
> = {
  'emerald-canopy': { id: 'tree', label: 'Living Banyan Tree', activeClass: 'bg-emerald-600 text-white shadow-sm' },
  'monsoon-mist': { id: 'rain-gauge', label: 'Monsoon Rain-Gauge', activeClass: 'bg-cyan-600 text-white shadow-sm' },
  'cosmic-nebula': { id: 'pulsar-orrery', label: 'Pulsar Orrery', activeClass: 'bg-fuchsia-600 text-white shadow-sm' },
  'zen-terracotta': { id: 'zen-sundial', label: 'Zen Sundial', activeClass: 'bg-amber-600 text-white shadow-sm' },
  'pitch-black': { id: 'laser-ring', label: 'Laser Ring', activeClass: 'bg-amber-500 text-slate-950 shadow-sm' },
  'midnight-aurora': { id: 'aurora-dial', label: 'Aurora Plasma', activeClass: 'bg-emerald-600 text-white shadow-sm' },
};

interface LeafNode {
  id: number;
  x: number;        // Branch attachment X (within 55..185)
  y: number;        // Branch attachment Y (within 55..145)
  angle: number;    // Resting branch tilt (-65deg to +65deg)
  scale: number;    // Natural size variation (0.85 to 1.2)
  hue: '#10B981' | '#34D399' | '#84CC16';
  groundX: number;  // Pre-calculated resting X on ground mound (70..170)
  groundY: number;  // Pre-calculated resting Y (182..190)
  driftX: number;   // Sinusoidal horizontal sway amplitude (-18..18)
}

interface BlossomNode {
  id: number;
  milestoneMin: number;
  x: number;
  y: number;
}

const BLOSSOM_NODES: BlossomNode[] = [
  { id: 1, milestoneMin: 15, x: 86, y: 112 },
  { id: 2, milestoneMin: 30, x: 156, y: 108 },
  { id: 3, milestoneMin: 45, x: 96, y: 74 },
  { id: 4, milestoneMin: 60, x: 136, y: 64 },
];

// Deterministic 48-leaf crown map anchored to sculpted branch geometry
function buildLeafMap(): LeafNode[] {
  const hues: Array<LeafNode['hue']> = ['#10B981', '#34D399', '#84CC16'];
  // Branch anchor clusters (center X, center Y, count, spreadX, spreadY)
  const clusters: Array<[number, number, number, number, number]> = [
    [120, 66, 8, 22, 12],   // Crown apex
    [94, 80, 7, 20, 12],    // Upper-left bough
    [146, 78, 7, 20, 12],   // Upper-right bough
    [72, 104, 7, 17, 13],   // Outer-left limb
    [168, 102, 7, 17, 13],  // Outer-right limb
    [102, 118, 6, 16, 12],  // Inner-left lower twig
    [138, 120, 6, 16, 12],  // Inner-right lower twig
  ];

  const raw: LeafNode[] = [];
  let idx = 0;
  clusters.forEach(([cx, cy, count, sx, sy], cIdx) => {
    for (let i = 0; i < count; i++) {
      const seed = idx * 17 + cIdx * 31 + i * 13;
      const fracX = ((seed * 37) % 100) / 100 - 0.5;
      const fracY = ((seed * 53) % 100) / 100 - 0.5;
      const x = Math.round(Math.min(185, Math.max(55, cx + fracX * sx * 2)));
      const y = Math.round(Math.min(145, Math.max(55, cy + fracY * sy * 2)));
      const angle = Math.round(((x - 120) / 65) * 48 + (((seed * 19) % 34) - 17));
      const clampedAngle = Math.max(-65, Math.min(65, angle));
      const scale = Number((0.85 + ((seed * 29) % 36) / 100).toFixed(2));
      const hue = hues[idx % hues.length];
      const groundX = Math.round(70 + ((idx * 23 + (seed % 19)) % 101));
      const groundY = Math.round(182 + ((idx * 7) % 9));
      const driftX = ((seed % 2 === 0 ? 1 : -1) * (8 + (seed % 11)));
      raw.push({
        id: idx,
        x,
        y,
        angle: clampedAngle,
        scale,
        hue,
        groundX,
        groundY,
        driftX,
      });
      idx++;
    }
  });

  // Sort bottom-to-top (higher Y first), inside-to-outside (closer to trunk X=120 first)
  return raw
    .sort((a, b) => {
      if (Math.abs(b.y - a.y) > 6) return b.y - a.y;
      return Math.abs(a.x - 120) - Math.abs(b.x - 120);
    })
    .map((leaf, sortedIdx) => ({ ...leaf, id: sortedIdx }));
}

export function FocusCloakView() {
  const {
    profile,
    habits,
    awardFocusSession,
    pushToast,
    alarmEnabled,
    toggleAlarm,
    triggerAlarm,
  } = useGame();
  const activeHabits = useMemo(() => habits.filter((h) => !h.isDeleted), [habits]);
  const leafNodes = useMemo(() => buildLeafMap(), []);
  const exclusiveClock = THEME_EXCLUSIVE_CLOCK[profile.themePreset] ?? null;

  const [subjectId, setSubjectId] = useState<SubjectId>('quant');
  const [linkedHabitId, setLinkedHabitId] = useState<string>('');
  const [timerMode, setTimerMode] = useState<TimerMode>('pomodoro');
  const [visualEngine, setVisualEngine] = useState<VisualEngine>(
    () => THEME_EXCLUSIVE_CLOCK[profile.themePreset]?.id ?? 'water'
  );
  const [targetMinutes, setTargetMinutes] = useState<number>(25);

  // Sync exclusive Focus Clock whenever active theme changes
  useEffect(() => {
    const nextExclusive = THEME_EXCLUSIVE_CLOCK[profile.themePreset]?.id ?? null;
    if (nextExclusive) {
      setVisualEngine(nextExclusive);
    } else {
      setVisualEngine((curr) => (curr === 'circular' || curr === 'water' || curr === 'sand' ? curr : 'water'));
    }
  }, [profile.themePreset]);

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [animPhase, setAnimPhase] = useState(0);

  const lastTickRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const completedTriggeredRef = useRef(false);

  const totalSec = targetMinutes * 60;
  const progress =
    timerMode === 'stopwatch'
      ? Math.min(1, elapsedSec / 3600)
      : Math.min(1, totalSec > 0 ? elapsedSec / totalSec : 0);

  const activeSubject = SUBJECTS[subjectId];
  const linkedHabit = activeHabits.find((h) => h.id === linkedHabitId);
  const sessionLabel = linkedHabit ? linkedHabit.title : activeSubject.name;

  // 60fps smooth SVG animation loop for waves, rotating cloak, and sand cone
  useEffect(() => {
    let mounted = true;
    const step = (now: number) => {
      if (!mounted) return;
      if (lastTickRef.current === null) lastTickRef.current = now;
      const dt = Math.min((now - lastTickRef.current) / 1000, 0.05);
      lastTickRef.current = now;

      setAnimPhase((prev) => (prev + dt * (isRunning ? 2.4 : 0.7)) % (Math.PI * 200));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      mounted = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isRunning]);

  // Accurate 1-second timer tick (pure state update)
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      setElapsedSec((prev) => {
        if (timerMode !== 'stopwatch') {
          return Math.min(totalSec, prev + 1);
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning, timerMode, totalSec]);

  // Trigger focus reward & offline chime alarm safely in effect when countdown reaches 00:00
  useEffect(() => {
    if (isRunning && timerMode !== 'stopwatch' && totalSec > 0 && elapsedSec >= totalSec && !completedTriggeredRef.current) {
      completedTriggeredRef.current = true;
      setIsRunning(false);
      triggerAlarm(
        'FOCUS_TIMER',
        'Focus Cloak Complete!',
        `Finished ${targetMinutes}m ${activeSubject.name} session (${sessionLabel}).`
      );
      void awardFocusSession(targetMinutes, subjectId, sessionLabel);
    }
  }, [
    isRunning,
    timerMode,
    totalSec,
    elapsedSec,
    targetMinutes,
    subjectId,
    activeSubject.name,
    sessionLabel,
    awardFocusSession,
    triggerAlarm,
  ]);

  const remainingSec = timerMode === 'stopwatch' ? elapsedSec : Math.max(0, totalSec - elapsedSec);
  const minsStr = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secsStr = String(remainingSec % 60).padStart(2, '0');

  const handleModeSwitch = (mode: TimerMode, mins: number) => {
    completedTriggeredRef.current = false;
    setIsRunning(false);
    setTimerMode(mode);
    setTargetMinutes(mins);
    setElapsedSec(0);
  };

  const handleReset = () => {
    completedTriggeredRef.current = false;
    setIsRunning(false);
    setElapsedSec(0);
  };

  const handleClaimStopwatch = async () => {
    const completedMins = Math.floor(elapsedSec / 60);
    if (completedMins < 15) {
      pushToast('Focus at least 15 minutes to claim SC reward (or use Complete button).', 'warn');
      return;
    }
    setIsRunning(false);
    await awardFocusSession(completedMins, subjectId, sessionLabel);
    setElapsedSec(0);
  };

  const handleQuickCompleteDemo = async () => {
    completedTriggeredRef.current = true;
    setIsRunning(false);
    const awardMins = Math.max(15, targetMinutes);
    setElapsedSec(totalSec);
    await awardFocusSession(awardMins, subjectId, sessionLabel);
  };

  // Wave geometry calculations
  const waveOffset1 = Math.sin(animPhase) * 4;
  const waveOffset2 = Math.cos(animPhase * 1.3) * 4;
  const pulseCycle = (animPhase / 2.4) % 1;
  const pulseScale = 1 + pulseCycle * 0.28;
  const pulseOpacity = isRunning ? (1 - pulseCycle) * 0.45 : 0;

  // Living Tree state calculations (1-second React tick, CSS transitions handle 60fps interpolation)
  const isStopwatch = timerMode === 'stopwatch';
  const elapsedMins = elapsedSec / 60;
  const sproutedCount = isStopwatch
    ? elapsedSec === 0
      ? 0
      : Math.min(leafNodes.length, Math.max(1, Math.floor((elapsedSec / 3600) * leafNodes.length)))
    : leafNodes.length;
  const detachedCount = !isStopwatch ? Math.min(leafNodes.length, Math.floor(progress * leafNodes.length)) : 0;

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      {/* Left: Visual Emitting Wave Cloak & Switchable Hourglass / Living Tree Stage */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center relative py-4">
        {/* Visual Engine Switcher (Theme-Exclusive Clock + Standard Fallbacks) */}
        <div className="flex items-center gap-1 liquid-glass rounded-full p-1 mb-6 z-10 overflow-x-auto no-scrollbar max-w-full">
          {exclusiveClock && (
            <button
              type="button"
              onClick={() => setVisualEngine(exclusiveClock.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                visualEngine === exclusiveClock.id ? exclusiveClock.activeClass : 'opacity-75 hover:opacity-100'
              }`}
            >
              {exclusiveClock.id === 'tree' && <Trees className="w-3.5 h-3.5" />}
              {exclusiveClock.id === 'rain-gauge' && <CloudRain className="w-3.5 h-3.5" />}
              {exclusiveClock.id === 'pulsar-orrery' && <Orbit className="w-3.5 h-3.5" />}
              {exclusiveClock.id === 'zen-sundial' && <Sun className="w-3.5 h-3.5" />}
              {exclusiveClock.id === 'laser-ring' && <Zap className="w-3.5 h-3.5" />}
              {exclusiveClock.id === 'aurora-dial' && <Waves className="w-3.5 h-3.5" />}
              {exclusiveClock.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => setVisualEngine('circular')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              visualEngine === 'circular' ? 'bg-blue-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5" />
            Wave Dial
          </button>
          <button
            type="button"
            onClick={() => setVisualEngine('water')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              visualEngine === 'water' ? 'bg-blue-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            Water Hourglass
          </button>
          <button
            type="button"
            onClick={() => setVisualEngine('sand')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              visualEngine === 'sand' ? 'bg-amber-600 text-white shadow-sm' : 'opacity-75 hover:opacity-100'
            }`}
          >
            <Hourglass className="w-3.5 h-3.5" />
            Sand Hourglass
          </button>
        </div>

        {/* Multi-Layered SVG Emitting Wave Cloak + Visual Engine */}
        <div className="relative w-[320px] h-[320px] sm:w-[360px] sm:h-[360px] flex items-center justify-center">
          {/* 2.4s Radial Emitting Pulse Ring */}
          <div
            className="absolute inset-4 rounded-full pointer-events-none"
            style={{
              border: `2px solid ${activeSubject.color}`,
              transform: `scale(${pulseScale})`,
              opacity: pulseOpacity,
            }}
          />

          <svg viewBox="0 0 360 360" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="cloakGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={activeSubject.color} stopOpacity="0.95" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.7" />
              </linearGradient>
              <clipPath id="dialInnerClip">
                <circle cx="180" cy="180" r="112" />
              </clipPath>
              <clipPath id="upperBulbClip">
                <path d="M126,92 C126,128 164,158 175,174 L185,174 C196,158 234,128 234,92 Z" />
              </clipPath>
              <clipPath id="lowerBulbClip">
                <path d="M175,186 C164,202 126,232 126,268 L234,268 C234,232 196,202 185,186 Z" />
              </clipPath>
              <linearGradient id="sandGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>

              {/* Living Tree Reusable GPU-Composited <defs> */}
              <radialGradient id="canopyGlowGrad" cx="50%" cy="42%" r="50%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.34" />
                <stop offset="55%" stopColor="#84CC16" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="trunkBarkGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#92400E" />
                <stop offset="50%" stopColor="#78350F" />
                <stop offset="100%" stopColor="#451A03" />
              </linearGradient>
              <g id="leaf-shape">
                <path d="M 0 0 C -5.5 -4.5 -6 -13.5 0 -19 C 6 -13.5 5.5 -4.5 0 0 Z" />
                <path
                  d="M 0 -1.5 L 0 -15.5"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="0.9"
                  strokeLinecap="round"
                />
              </g>
              <g id="sc-blossom">
                <circle cx="0" cy="0" r="8" fill="rgba(251, 191, 36, 0.35)" />
                <path
                  d="M 0 -7.5 L 2 -2 L 7.5 0 L 2 2 L 0 7.5 L -2 2 L -7.5 0 L -2 -2 Z"
                  fill="#FDE047"
                  stroke="#F59E0B"
                  strokeWidth="0.8"
                />
                <circle cx="0" cy="0" r="1.6" fill="#FFFFFF" />
              </g>
            </defs>

            {/* Counter-Rotating Outer Orbital Cloak */}
            <g transform={`rotate(${(animPhase * 12) % 360} 180 180)`}>
              <circle
                cx="180"
                cy="180"
                r="164"
                fill="none"
                stroke="url(#cloakGrad)"
                strokeWidth="2.5"
                strokeDasharray="18 10 6 10"
                opacity="0.75"
              />
            </g>
            {/* Counter-Rotating Inner Orbital Cloak */}
            <g transform={`rotate(${-(animPhase * 18) % 360} 180 180)`}>
              <circle
                cx="180"
                cy="180"
                r="146"
                fill="none"
                stroke={activeSubject.color}
                strokeWidth="2"
                strokeDasharray="8 14"
                opacity="0.55"
              />
            </g>

            {/* ENGINE 1: Circular Wave Dial */}
            {visualEngine === 'circular' && (
              <g>
                <circle
                  cx="180"
                  cy="180"
                  r="124"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.2)"
                  strokeWidth="8"
                />
                <circle
                  cx="180"
                  cy="180"
                  r="124"
                  fill="none"
                  stroke={activeSubject.color}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 124}
                  strokeDashoffset={2 * Math.PI * 124 * (1 - progress)}
                  transform="rotate(-90 180 180)"
                />
                <g clipPath="url(#dialInnerClip)">
                  <rect x="68" y="68" width="224" height="224" fill="rgba(15, 23, 42, 0.14)" />
                  {(() => {
                    const waterTop = 292 - progress * 224;
                    return (
                      <>
                        <path
                          d={`M 60 ${waterTop + waveOffset2} Q 120 ${waterTop - 12 - waveOffset2} 180 ${waterTop + waveOffset1} T 300 ${waterTop + waveOffset2} L 300 300 L 60 300 Z`}
                          fill={activeSubject.color}
                          opacity="0.35"
                        />
                        <path
                          d={`M 60 ${waterTop + waveOffset1} Q 120 ${waterTop + 10 + waveOffset1} 180 ${waterTop - waveOffset2} T 300 ${waterTop + waveOffset1} L 300 300 L 60 300 Z`}
                          fill={activeSubject.color}
                          opacity="0.62"
                        />
                      </>
                    );
                  })()}
                </g>
              </g>
            )}

            {/* ENGINE 2: Water-Flowing Hourglass */}
            {visualEngine === 'water' && (
              <g>
                <path
                  d="M118,88 L242,88 M118,272 L242,272"
                  stroke="rgba(148,163,184,0.6)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path
                  d="M126,92 C126,128 164,158 175,174 L175,186 C164,202 126,232 126,268 L234,268 C234,232 196,202 185,186 L185,174 C196,158 234,128 234,92 Z"
                  fill="rgba(255,255,255,0.06)"
                  stroke="rgba(255,255,255,0.42)"
                  strokeWidth="2.5"
                />

                <g clipPath="url(#upperBulbClip)">
                  {(() => {
                    const upperRemain = 1 - progress;
                    const yTop = 174 - upperRemain * 80;
                    return (
                      <path
                        d={`M 120 ${yTop + waveOffset1 * 0.6} Q 150 ${yTop - 5} 180 ${yTop + waveOffset2 * 0.6} T 240 ${yTop} L 240 180 L 120 180 Z`}
                        fill={activeSubject.color}
                        opacity="0.72"
                      />
                    );
                  })()}
                </g>

                {progress < 0.99 && (
                  <line
                    x1="180"
                    y1="172"
                    x2="180"
                    y2="266"
                    stroke={activeSubject.color}
                    strokeWidth={isRunning ? '3' : '1.5'}
                    strokeDasharray={isRunning ? '6 4' : 'none'}
                    strokeDashoffset={-animPhase * 14}
                    opacity={isRunning ? 0.85 : 0.35}
                  />
                )}

                <g clipPath="url(#lowerBulbClip)">
                  {(() => {
                    const yLower = 268 - progress * 78;
                    return (
                      <>
                        <path
                          d={`M 120 ${yLower + waveOffset2 * 0.6} Q 150 ${yLower + 5} 180 ${yLower - waveOffset1 * 0.6} T 240 ${yLower} L 240 274 L 120 274 Z`}
                          fill={activeSubject.color}
                          opacity="0.78"
                        />
                        {isRunning && (
                          <ellipse
                            cx="180"
                            cy={yLower + 2}
                            rx={8 + ((animPhase * 8) % 18)}
                            ry={2.2}
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="1.2"
                            opacity={Math.max(0, 0.7 - ((animPhase * 0.4) % 0.7))}
                          />
                        )}
                      </>
                    );
                  })()}
                </g>
              </g>
            )}

            {/* ENGINE 3: Golden-Amber Sand Hourglass */}
            {visualEngine === 'sand' && (
              <g>
                <path
                  d="M118,88 L242,88 M118,272 L242,272"
                  stroke="rgba(245,158,11,0.65)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path
                  d="M126,92 C126,128 164,158 175,174 L175,186 C164,202 126,232 126,268 L234,268 C234,232 196,202 185,186 L185,174 C196,158 234,128 234,92 Z"
                  fill="rgba(255,255,255,0.05)"
                  stroke="rgba(255,255,255,0.42)"
                  strokeWidth="2.5"
                />

                <g clipPath="url(#upperBulbClip)">
                  {(() => {
                    const upperRemain = Math.max(0.02, 1 - progress);
                    const edgeY = 174 - upperRemain * 78;
                    const funnelDip = edgeY + Math.min(18, progress * 22 + 4);
                    return (
                      <path
                        d={`M 122 ${edgeY} L 180 ${funnelDip} L 238 ${edgeY} L 238 178 L 122 178 Z`}
                        fill="url(#sandGrad)"
                      />
                    );
                  })()}
                </g>

                {progress < 0.99 && (
                  <g>
                    <line
                      x1="180"
                      y1="174"
                      x2="180"
                      y2="266"
                      stroke="#FBBF24"
                      strokeWidth={isRunning ? '2.5' : '1.2'}
                      strokeDasharray={isRunning ? '3 3' : 'none'}
                      strokeDashoffset={-animPhase * 22}
                      opacity={isRunning ? 0.95 : 0.4}
                    />
                    {isRunning &&
                      [0, 1, 2, 3].map((p) => (
                        <circle
                          key={p}
                          cx={178 + (p % 3) * 2}
                          cy={186 + ((animPhase * 28 + p * 19) % 74)}
                          r="1.3"
                          fill="#FDE68A"
                        />
                      ))}
                  </g>
                )}

                <g clipPath="url(#lowerBulbClip)">
                  {(() => {
                    const peakY = 268 - progress * 76;
                    const shoulderY = Math.min(268, peakY + 22);
                    return (
                      <path
                        d={`M 122 ${shoulderY} L 180 ${peakY} L 238 ${shoulderY} L 238 272 L 122 272 Z`}
                        fill="url(#sandGrad)"
                      />
                    );
                  })()}
                </g>
              </g>
            )}

            {/* ENGINE 4: GPU-Composited Living Tree Visualizer (Emerald Canopy Exclusive) */}
            {visualEngine === 'tree' && profile.themePreset === 'emerald-canopy' && (
              <g>
                {/* Dial progress perimeter ring */}
                <circle
                  cx="180"
                  cy="180"
                  r="132"
                  fill="rgba(6, 20, 14, 0.24)"
                  stroke="rgba(16, 185, 129, 0.2)"
                  strokeWidth="4"
                />
                <circle
                  cx="180"
                  cy="180"
                  r="132"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 132}
                  strokeDashoffset={2 * Math.PI * 132 * (1 - progress)}
                  transform="rotate(-90 180 180)"
                />

                {/* Inner 240x220 Tree Stage centered inside the dial */}
                <g transform="translate(60, 62)">
                  {/* Single soft radial canopy glow (no per-leaf blur filters) */}
                  <circle
                    cx="120"
                    cy="98"
                    r="84"
                    fill="url(#canopyGlowGrad)"
                    style={{
                      opacity: isStopwatch ? Math.min(1, 0.25 + (sproutedCount / 48) * 0.75) : Math.max(0.15, 1 - progress * 0.8),
                      transition: 'opacity 600ms ease',
                    }}
                  />

                  {/* Soft Ground Mound at Trunk Base */}
                  <ellipse cx="120" cy="187" rx="64" ry="11" fill="rgba(20, 83, 45, 0.45)" />
                  <ellipse cx="120" cy="186" rx="54" ry="8" fill="rgba(120, 53, 15, 0.42)" />

                  {/* Sculpted Trunk & Organic Branches */}
                  <g
                    id="canopy-sway"
                    className="animate-canopy-sway"
                    style={{ animationPlayState: isRunning ? 'running' : 'paused' }}
                  >
                    {/* Main Trunk & Roots */}
                    <path
                      d="M 107 186 C 113 172 114 156 114 134 C 114 114 112 96 116 74 L 124 74 C 127 96 126 116 126 136 C 127 156 129 172 135 186 Z"
                      fill="url(#trunkBarkGrad)"
                    />
                    {/* Left & Right Organic Branches */}
                    <path
                      d="M 116 130 C 102 122 88 114 68 104 M 115 112 C 102 98 94 88 84 74 M 125 128 C 142 120 154 112 172 100 M 124 108 C 138 94 146 84 156 72 M 120 92 C 118 78 120 68 122 58 M 96 120 C 90 126 84 126 78 124 M 146 116 C 154 122 160 122 166 118"
                      fill="none"
                      stroke="#78350F"
                      strokeWidth="4.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 116 130 C 102 122 88 114 68 104 M 115 112 C 102 98 94 88 84 74 M 125 128 C 142 120 154 112 172 100 M 124 108 C 138 94 146 84 156 72"
                      fill="none"
                      stroke="#92400E"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      opacity="0.7"
                    />

                    {/* 48 Persistent Pre-Computed <use> Leaves (sorted bottom-to-top, inside-to-outside) */}
                    {leafNodes.map((leaf, idx) => {
                      const isSprouted = isStopwatch ? idx < sproutedCount : true;
                      const isDetached = !isStopwatch && idx >= leafNodes.length - detachedCount;
                      const restTransform = isSprouted
                        ? `rotate(${leaf.angle}deg) scale(${leaf.scale})`
                        : `rotate(${leaf.angle}deg) scale(0)`;

                      return (
                        <g key={leaf.id} transform={`translate(${leaf.x}, ${leaf.y})`}>
                          <use
                            href="#leaf-shape"
                            fill={leaf.hue}
                            className={isDetached ? 'animate-leaf-fall' : undefined}
                            style={
                              isDetached
                                ? ({
                                    transformOrigin: '0px 0px',
                                    '--rest-angle': `${leaf.angle}deg`,
                                    '--dx': `${leaf.groundX - leaf.x}px`,
                                    '--dy': `${leaf.groundY - leaf.y}px`,
                                    '--sway': `${leaf.driftX}px`,
                                    animationDelay: `${(idx % 5) * 45}ms`,
                                  } as React.CSSProperties)
                                : {
                                    transformOrigin: '0px 0px',
                                    transform: restTransform,
                                    opacity: isSprouted ? 0.96 : 0,
                                    transition:
                                      'transform 680ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 380ms ease',
                                  }
                            }
                          />
                        </g>
                      );
                    })}

                    {/* Golden Selection Capsule Blossoms at 15m, 30m, 45m, 60m Milestones */}
                    {BLOSSOM_NODES.map((b) => {
                      const unlocked = isStopwatch && elapsedMins >= b.milestoneMin;
                      return (
                        <g key={b.id} transform={`translate(${b.x}, ${b.y})`}>
                          <use
                            href="#sc-blossom"
                            style={{
                              transformOrigin: '0px 0px',
                              transform: unlocked ? 'scale(1)' : 'scale(0)',
                              opacity: unlocked ? 1 : 0,
                              transition:
                                'transform 750ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 420ms ease',
                            }}
                          />
                        </g>
                      );
                    })}
                  </g>
                </g>
              </g>
            )}

            {/* ENGINE 5: Monsoon Mist Exclusive — Rain-Gauge & Storm Cloud */}
            {visualEngine === 'rain-gauge' && profile.themePreset === 'monsoon-mist' && (
              <g>
                <defs>
                  <clipPath id="rainGaugeClip">
                    <rect x="134" y="128" width="92" height="148" rx="18" />
                  </clipPath>
                  <linearGradient id="rainWaterGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.88" />
                    <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.92" />
                  </linearGradient>
                </defs>

                {/* Storm Cloud Canopy at Top */}
                <g transform={`translate(${Math.sin(animPhase * 0.7) * 4}, 0)`}>
                  <path
                    d="M 118 112 C 110 112 104 104 108 96 C 110 86 122 82 132 86 C 138 74 156 70 172 78 C 184 70 206 74 214 88 C 226 84 240 90 242 102 C 244 110 236 116 226 116 L 122 116 Z"
                    fill="#1E293B"
                    stroke="rgba(103, 232, 249, 0.45)"
                    strokeWidth="1.5"
                  />
                  {/* Subtle cloud lightning glint */}
                  {isRunning && Math.sin(animPhase * 3.1) > 0.94 && (
                    <path d="M 184 100 L 176 112 L 183 112 L 178 124" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
                  )}
                </g>

                {/* Falling Raindrops into Cylinder */}
                {isRunning &&
                  [148, 164, 180, 196, 212].map((rx, idx) => {
                    const dropY = 118 + ((animPhase * 68 + idx * 31) % 135);
                    return (
                      <line
                        key={rx}
                        x1={rx}
                        y1={dropY}
                        x2={rx - 3}
                        y2={dropY + 11}
                        stroke="#67E8F9"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        opacity="0.82"
                      />
                    );
                  })}

                {/* Calibrated Glass Rain-Gauge Cylinder */}
                <g clipPath="url(#rainGaugeClip)">
                  <rect x="134" y="128" width="92" height="148" fill="rgba(15, 23, 42, 0.35)" />
                  {(() => {
                    const fillTop = 276 - progress * 144;
                    return (
                      <path
                        d={`M 130 ${fillTop + waveOffset1 * 0.7} Q 156 ${fillTop - 6} 180 ${fillTop + waveOffset2 * 0.7} T 232 ${fillTop} L 232 282 L 130 282 Z`}
                        fill="url(#rainWaterGrad)"
                      />
                    );
                  })()}
                </g>
                <rect
                  x="134"
                  y="128"
                  width="92"
                  height="148"
                  rx="18"
                  fill="none"
                  stroke="rgba(165, 243, 252, 0.55)"
                  strokeWidth="2.2"
                />
                {/* Gauge Measurement Ticks */}
                {[165, 202, 239].map((ty) => (
                  <line
                    key={ty}
                    x1="212"
                    y1={ty}
                    x2="224"
                    y2={ty}
                    stroke="rgba(165, 243, 252, 0.65)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                ))}
              </g>
            )}

            {/* ENGINE 6: Cosmic Nebula Exclusive — Orbital Pulsar Orrery */}
            {visualEngine === 'pulsar-orrery' && profile.themePreset === 'cosmic-nebula' && (
              <g>
                <circle cx="180" cy="180" r="126" fill="rgba(12, 6, 26, 0.5)" stroke="rgba(196, 181, 253, 0.18)" strokeWidth="2" />
                {/* 12 Sector Arcs lighting up sequentially with progress */}
                {Array.from({ length: 12 }, (_, idx) => {
                  const lit = progress >= (idx + 0.5) / 12;
                  const a1 = ((idx * 30 - 90) * Math.PI) / 180;
                  const a2 = (((idx + 1) * 30 - 94) * Math.PI) / 180;
                  const r = 126;
                  const x1 = 180 + r * Math.cos(a1);
                  const y1 = 180 + r * Math.sin(a1);
                  const x2 = 180 + r * Math.cos(a2);
                  const y2 = 180 + r * Math.sin(a2);
                  return (
                    <path
                      key={idx}
                      d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`}
                      fill="none"
                      stroke={lit ? '#EC4899' : 'rgba(139, 92, 246, 0.2)'}
                      strokeWidth={lit ? '6' : '3'}
                      strokeLinecap="round"
                    />
                  );
                })}
                {/* Inner Concentric Orbits & Planets */}
                <circle cx="180" cy="180" r="92" fill="none" stroke="rgba(167, 139, 250, 0.28)" strokeWidth="1.2" strokeDasharray="4 4" />
                <circle cx="180" cy="180" r="58" fill="none" stroke="rgba(244, 114, 182, 0.32)" strokeWidth="1.2" />
                {(() => {
                  const angle1 = animPhase * 0.9 - Math.PI / 2;
                  const angle2 = -animPhase * 1.45 + progress * Math.PI * 2;
                  const px1 = 180 + 92 * Math.cos(angle1);
                  const py1 = 180 + 92 * Math.sin(angle1);
                  const px2 = 180 + 58 * Math.cos(angle2);
                  const py2 = 180 + 58 * Math.sin(angle2);
                  return (
                    <>
                      <circle cx={px1} cy={py1} r="7" fill="#A855F7" stroke="#FDF4FF" strokeWidth="1.4" />
                      <circle cx={px2} cy={py2} r="5.2" fill="#EC4899" stroke="#FDE047" strokeWidth="1.2" />
                    </>
                  );
                })()}
                {/* Central Glowing Pulsar Star */}
                <circle cx="180" cy="180" r="22" fill="rgba(236, 72, 153, 0.24)" />
                <path
                  d="M180 156 L186 174 L204 180 L186 186 L180 204 L174 186 L156 180 L174 174 Z"
                  fill="#FDE047"
                />
              </g>
            )}

            {/* ENGINE 7: Zen Terracotta Exclusive — Zen Sand & Sundial */}
            {visualEngine === 'zen-sundial' && profile.themePreset === 'zen-terracotta' && (
              <g>
                <circle cx="180" cy="180" r="126" fill="rgba(69, 26, 3, 0.45)" stroke="#D97706" strokeWidth="3" />
                {/* Concentric Raked Sand Ripples */}
                {[110, 92, 74, 56, 38].map((r) => (
                  <circle
                    key={r}
                    cx="180"
                    cy="180"
                    r={r}
                    fill="none"
                    stroke="rgba(253, 186, 116, 0.24)"
                    strokeWidth="1.4"
                    strokeDasharray={r % 4 === 0 ? 'none' : '10 6'}
                  />
                ))}
                {/* Sweeping Sundial Shadow Sector */}
                {(() => {
                  const angle = progress * Math.PI * 2 - Math.PI / 2;
                  const gx = 180 + 114 * Math.cos(angle);
                  const gy = 180 + 114 * Math.sin(angle);
                  const largeArc = progress > 0.5 ? 1 : 0;
                  return (
                    <>
                      {progress > 0.01 && (
                        <path
                          d={`M 180 180 L 180 66 A 114 114 0 ${largeArc} 1 ${gx} ${gy} Z`}
                          fill="rgba(24, 17, 12, 0.52)"
                        />
                      )}
                      <line x1="180" y1="180" x2={gx} y2={gy} stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
                      <circle cx={gx} cy={gy} r="5.5" fill="#FDE047" />
                    </>
                  );
                })()}
                {/* Brass Gnomon Center */}
                <circle cx="180" cy="180" r="8" fill="#D97706" stroke="#FEF3C7" strokeWidth="1.5" />
              </g>
            )}

            {/* ENGINE 8: Pitch Black OLED Exclusive — Chrono-Pulse Laser Ring */}
            {visualEngine === 'laser-ring' && profile.themePreset === 'pitch-black' && (
              <g>
                <circle cx="180" cy="180" r="126" fill="#000000" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
                {/* 60 Precision Second Ticks */}
                {Array.from({ length: 60 }, (_, idx) => {
                  const a = ((idx * 6 - 90) * Math.PI) / 180;
                  const major = idx % 5 === 0;
                  const r1 = major ? 110 : 115;
                  const r2 = 122;
                  const passed = progress >= idx / 60;
                  return (
                    <line
                      key={idx}
                      x1={180 + r1 * Math.cos(a)}
                      y1={180 + r1 * Math.sin(a)}
                      x2={180 + r2 * Math.cos(a)}
                      y2={180 + r2 * Math.sin(a)}
                      stroke={passed ? '#FBBF24' : 'rgba(148, 163, 184, 0.28)'}
                      strokeWidth={major ? '2' : '1'}
                    />
                  );
                })}
                {/* Dual Electric-Gold & Cobalt Laser Arcs */}
                <circle
                  cx="180"
                  cy="180"
                  r="128"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 128}
                  strokeDashoffset={2 * Math.PI * 128 * (1 - progress)}
                  transform="rotate(-90 180 180)"
                />
                <circle
                  cx="180"
                  cy="180"
                  r="102"
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth="2"
                  strokeDasharray="16 10"
                  transform={`rotate(${(animPhase * 28) % 360} 180 180)`}
                  opacity="0.75"
                />
              </g>
            )}

            {/* ENGINE 9: Midnight Aurora Exclusive — Aurora Plasma Dial */}
            {visualEngine === 'aurora-dial' && profile.themePreset === 'midnight-aurora' && (
              <g>
                <defs>
                  <linearGradient id="auroraDialGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10B981" />
                    <stop offset="50%" stopColor="#06B6D4" />
                    <stop offset="100%" stopColor="#8B5CF6" />
                  </linearGradient>
                </defs>
                <circle cx="180" cy="180" r="124" fill="rgba(7, 11, 25, 0.55)" stroke="rgba(16, 185, 129, 0.22)" strokeWidth="7" />
                <circle
                  cx="180"
                  cy="180"
                  r="124"
                  fill="none"
                  stroke="url(#auroraDialGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 124}
                  strokeDashoffset={2 * Math.PI * 124 * (1 - progress)}
                  transform="rotate(-90 180 180)"
                />
                <g clipPath="url(#dialInnerClip)">
                  {(() => {
                    const yBase = 264 - progress * 168;
                    return (
                      <>
                        <path
                          d={`M 60 ${yBase + waveOffset2 * 1.4} Q 120 ${yBase - 22} 180 ${yBase + waveOffset1 * 1.4} T 300 ${yBase - 8} L 300 300 L 60 300 Z`}
                          fill="#8B5CF6"
                          opacity="0.34"
                        />
                        <path
                          d={`M 60 ${yBase + waveOffset1 * 1.2} Q 130 ${yBase + 16} 180 ${yBase - 14} T 300 ${yBase + 6} L 300 300 L 60 300 Z`}
                          fill="#10B981"
                          opacity="0.52"
                        />
                      </>
                    );
                  })()}
                </g>
              </g>
            )}
          </svg>
        </div>

        {/* Dedicated Clean Digital Readout Below the Focus Cloak Ring (unobstructed cloak art) */}
        <div className="liquid-glass rounded-3xl px-7 py-3.5 mt-4 flex flex-col items-center gap-1 text-center shadow-sm">
          <div className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums tracking-tight leading-none">
            {minsStr}:{secsStr}
          </div>
          <div
            className="text-xs font-semibold flex flex-wrap items-center justify-center gap-2 pt-0.5 tabular-nums"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeSubject.color }}
              />
              {sessionLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {visualEngine === 'tree' && isStopwatch
                ? `${sproutedCount}/48 leaves · ${BLOSSOM_NODES.filter((b) => elapsedMins >= b.milestoneMin).length}/4 blossoms`
                : `${Math.round(progress * 100)}% complete`}
            </span>
          </div>
        </div>

        {/* Stopwatch Blossom Milestone Strip when Living Tree Stopwatch is selected */}
        {visualEngine === 'tree' && isStopwatch && (
          <div className="flex flex-wrap items-center justify-center gap-2 mt-2.5 text-[11px] font-mono tabular-nums">
            {BLOSSOM_NODES.map((b) => {
              const hit = elapsedMins >= b.milestoneMin;
              return (
                <span
                  key={b.id}
                  className={`px-2.5 py-0.5 rounded-full border transition-colors ${
                    hit
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-400 font-bold'
                      : 'border-black/10 dark:border-white/15 opacity-55'
                  }`}
                >
                  ✦ {b.milestoneMin}m
                </span>
              );
            })}
          </div>
        )}

        {/* Transport Controls */}
        <div className="flex items-center gap-3 mt-4">
          <button
            type="button"
            onClick={() => {
              if (!isRunning && timerMode !== 'stopwatch' && elapsedSec >= totalSec) {
                completedTriggeredRef.current = false;
                setElapsedSec(0);
              }
              setIsRunning((r) => !r);
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-white shadow-lg transition-all cursor-pointer active:scale-95"
            style={{ backgroundColor: activeSubject.color }}
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            {isRunning ? 'Pause Cloak' : 'Start Focus'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="p-3 rounded-full liquid-glass hover:scale-105 transition-transform cursor-pointer"
            title="Reset Timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {timerMode === 'stopwatch' ? (
            <button
              type="button"
              onClick={handleClaimStopwatch}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full liquid-glass text-xs font-semibold hover:scale-105 transition-transform cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Claim SC
            </button>
          ) : (
            <button
              type="button"
              onClick={handleQuickCompleteDemo}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-full liquid-glass text-xs font-semibold hover:scale-105 transition-transform cursor-pointer"
              title="Complete active block and claim +1 SC / 2 mins"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Complete (+{Math.floor(targetMinutes / 2)} SC)
            </button>
          )}
        </div>
      </div>

      {/* Right: Subject Cloak Selector, Timer Presets & Habit Linker */}
      <div className="lg:col-span-5 space-y-4">
        <div className="liquid-glass rounded-3xl p-5 space-y-5">
          <div>
            <h2 className="text-lg font-bold">Emitting Wave Cloak Config</h2>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              Requires 15+ minutes of verified uninterrupted focus (+1 SC per 2 mins).
            </p>
          </div>

          {/* Timer Mode & Duration */}
          <div className="space-y-2">
            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Session Mode
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleModeSwitch('pomodoro', 25)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  timerMode === 'pomodoro' && targetMinutes === 25
                    ? 'bg-blue-600 text-white'
                    : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                Pomodoro 25m
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('pomodoro', 50)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  timerMode === 'pomodoro' && targetMinutes === 50
                    ? 'bg-blue-600 text-white'
                    : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                Deep 50m
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('stopwatch', 60)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  timerMode === 'stopwatch'
                    ? 'bg-blue-600 text-white'
                    : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                Stopwatch
              </button>
            </div>
            {timerMode !== 'stopwatch' && (
              <div className="flex items-center gap-2 pt-1">
                {[15, 30, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModeSwitch('custom', m)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-mono tabular-nums font-semibold transition-all cursor-pointer ${
                      timerMode === 'custom' && targetMinutes === m
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-black/5 dark:bg-white/5'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Subject Color Cloak */}
          <div className="space-y-2">
            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Active Subject Cloak
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SUBJECT_LIST.map((sub) => {
                const selected = subjectId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSubjectId(sub.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-all cursor-pointer border"
                    style={{
                      backgroundColor: selected ? sub.softBg : 'transparent',
                      borderColor: selected ? sub.color : 'var(--glass-border)',
                    }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: sub.color }}
                    />
                    <span className="truncate">{sub.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Habit Link */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Link Study Habit (Optional)
            </label>
            <select
              value={linkedHabitId}
              onChange={(e) => {
                const val = e.target.value;
                setLinkedHabitId(val);
                const found = activeHabits.find((h) => h.id === val);
                if (found) setSubjectId(found.subjectId);
              }}
              className="w-full px-3 py-2 rounded-xl text-xs font-medium bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
            >
              <option value="">General {activeSubject.name} Block</option>
              {activeHabits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title} (+{h.scReward} SC)
                </option>
              ))}
            </select>
          </div>

          {/* Synchronized Offline Alarm Sound Toggle */}
          <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                {alarmEnabled ? (
                  <Bell className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <BellOff className="w-3.5 h-3.5 opacity-60" />
                )}
                Alarm Sound
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Chime cadence when Focus Timer or Leisure Pass reaches 00:00
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={alarmEnabled}
              onClick={toggleAlarm}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                alarmEnabled
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-black/10 dark:bg-white/10 opacity-75'
              }`}
            >
              {alarmEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
