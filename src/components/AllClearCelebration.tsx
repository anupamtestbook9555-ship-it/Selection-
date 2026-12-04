import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { ThemePresetId } from '../types/game';
import { SelectionCapsuleIcon } from './SelectionCapsuleEmblem';

const CELEBRATION_COPY: Record<ThemePresetId, { title: string; subtitle: string; accent: string }> = {
  'emerald-canopy': {
    title: 'Canopy Vine Bloom',
    subtitle: 'Emerald vines unfurl & fireflies swirl around your 100% Daily All-Clear!',
    accent: '#10B981',
  },
  'monsoon-mist': {
    title: 'Cloudbreak Sunbeam',
    subtitle: 'Storm clouds part to reveal a cyan-gold rainbow shimmer over your streak!',
    accent: '#22D3EE',
  },
  'cosmic-nebula': {
    title: 'Supernova Resonance',
    subtitle: 'A violet-gold shockwave erupts from mastering every daily target!',
    accent: '#EC4899',
  },
  'zen-terracotta': {
    title: 'Golden Mandala Bloom',
    subtitle: 'Concentric ochre petals unfold in perfect discipline & balance.',
    accent: '#F59E0B',
  },
  'pitch-black': {
    title: 'Electric Circuit Lock',
    subtitle: 'Precision gold & cobalt traces seal today’s zero-distraction sweep.',
    accent: '#FBBF24',
  },
  'midnight-aurora': {
    title: 'Polar Curtain Surge',
    subtitle: 'Northern lights surge across the horizon for your 100% completion!',
    accent: '#10B981',
  },
  'liquid-frost': {
    title: 'Specular Crystal Sweep',
    subtitle: 'Prismatic frosted light sweeps across your completed daily ledger.',
    accent: '#2563EB',
  },
  'warm-daylight': {
    title: 'Golden Specular Sweep',
    subtitle: 'Warm daylight refraction seals your 100% Daily All-Clear Quest.',
    accent: '#D97706',
  },
  'deep-focus': {
    title: 'Slate Precision Sweep',
    subtitle: 'Every focus target cleared — +50 SC Daily All-Clear Bonus awarded.',
    accent: '#60A5FA',
  },
};

export function AllClearCelebration() {
  const { allClearCelebrationNonce, profile } = useGame();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (allClearCelebrationNonce <= 0) return;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 6200);
    return () => clearTimeout(timer);
  }, [allClearCelebrationNonce]);

  const theme = profile.themePreset;
  const meta = CELEBRATION_COPY[theme] ?? CELEBRATION_COPY['midnight-aurora'];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={allClearCelebrationNonce}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md overflow-hidden"
        >
          {/* Theme-Specific Background Backdrop Effect */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            {theme === 'monsoon-mist' && (
              <>
                <div
                  className="absolute inset-0 opacity-80"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 35%, rgba(253, 224, 71, 0.28) 0%, rgba(34, 211, 238, 0.22) 38%, transparent 72%)',
                  }}
                />
                {/* Cyan-gold rainbow shimmer arc */}
                <svg viewBox="0 0 400 220" className="w-[520px] max-w-[92vw] -translate-y-12 opacity-85">
                  <path
                    d="M 30 200 A 170 170 0 0 1 370 200"
                    fill="none"
                    stroke="#22D3EE"
                    strokeWidth="8"
                    strokeOpacity="0.45"
                  />
                  <path
                    d="M 46 200 A 154 154 0 0 1 354 200"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="6"
                    strokeOpacity="0.55"
                  />
                </svg>
                {/* Parting storm clouds */}
                <div className="animate-cloud-left absolute top-12 left-1/4 w-72 h-24 rounded-full bg-slate-900/90 blur-xl" />
                <div className="animate-cloud-right absolute top-12 right-1/4 w-72 h-24 rounded-full bg-slate-900/90 blur-xl" />
              </>
            )}

            {theme === 'cosmic-nebula' && (
              <>
                <div className="animate-supernova absolute w-72 h-72 rounded-full border-2 border-pink-400/70 shadow-[0_0_50px_rgba(236,72,153,0.6)]" />
                <div
                  className="animate-supernova absolute w-72 h-72 rounded-full border-2 border-amber-300/60"
                  style={{ animationDelay: '0.6s' }}
                />
              </>
            )}

            {theme === 'zen-terracotta' && (
              <svg viewBox="0 0 260 260" className="animate-mandala-spin w-96 h-96 opacity-45">
                {Array.from({ length: 12 }, (_, i) => (
                  <g key={i} transform={`rotate(${i * 30} 130 130)`}>
                    <path
                      d="M 130 22 C 146 58 146 92 130 124 C 114 92 114 58 130 22 Z"
                      fill="none"
                      stroke="#FBBF24"
                      strokeWidth="1.6"
                    />
                  </g>
                ))}
                <circle cx="130" cy="130" r="64" fill="none" stroke="#F59E0B" strokeWidth="1.4" strokeDasharray="6 4" />
              </svg>
            )}

            {theme === 'midnight-aurora' && (
              <div
                className="animate-aurora-1 w-[130%] h-72 blur-3xl opacity-85"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(16,185,129,0.5) 0%, rgba(6,182,212,0.5) 50%, rgba(139,92,246,0.5) 100%)',
                }}
              />
            )}

            {theme === 'emerald-canopy' && (
              <svg viewBox="0 0 360 360" className="w-96 h-96 opacity-65">
                <path
                  d="M 40 310 C 60 220 120 190 180 120 C 240 190 300 220 320 310"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {[80, 130, 180, 230, 280].map((cx, idx) => (
                  <circle
                    key={cx}
                    cx={cx}
                    cy={240 - Math.abs(idx - 2) * 32}
                    r="6"
                    fill="#FDE047"
                    opacity="0.85"
                  />
                ))}
              </svg>
            )}
          </div>

          {/* Center Celebration Card */}
          <motion.div
            initial={{ scale: 0.86, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, y: 10, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
            className="relative liquid-glass-elevated rounded-3xl p-7 max-w-md w-full text-center space-y-4 overflow-hidden"
          >
            {/* Pitch Black OLED electric-gold circuit trace around card */}
            {theme === 'pitch-black' && (
              <svg
                viewBox="0 0 400 280"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <rect
                  x="3"
                  y="3"
                  width="394"
                  height="274"
                  rx="22"
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="2.5"
                  className="animate-circuit-trace"
                />
              </svg>
            )}

            {/* Liquid Frost / Daylight / Deep Focus Specular Light-Sweep */}
            {(theme === 'liquid-frost' || theme === 'warm-daylight' || theme === 'deep-focus') && (
              <div
                className="animate-glass-sweep pointer-events-none absolute inset-y-0 w-28 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
            )}

            <button
              type="button"
              onClick={() => setVisible(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close celebration"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex justify-center pt-1">
              <SelectionCapsuleIcon size={58} pulse />
            </div>

            <div className="space-y-1.5">
              <div
                className="inline-flex items-center gap-1.5 text-xs font-bold"
                style={{ color: meta.accent }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                100% Daily All-Clear Quest
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight">{meta.title}</h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {meta.subtitle}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-400 font-mono text-sm font-extrabold tabular-nums">
              +50 SC All-Clear Bonus
            </div>

            <div>
              <button
                type="button"
                onClick={() => setVisible(false)}
                className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Continue Study Streak
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
