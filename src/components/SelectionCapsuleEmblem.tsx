import React, { useId } from 'react';
import { useGame } from '../context/GameContext';
import { ThemePresetId, ThemeSubMode } from '../types/game';

interface CapsulePalette {
  leftStart: string;
  leftEnd: string;
  rightStart: string;
  rightEnd: string;
  rimStroke: string;
  starFill: string;
  starGlow: string;
  orbitalRing?: string;
  walletBorder: string;
  walletBg: string;
  walletGlow: string;
  walletText: string;
}

const CAPSULE_PALETTES: Record<ThemePresetId, CapsulePalette> = {
  'midnight-aurora': {
    leftStart: '#06B6D4',
    leftEnd: '#10B981',
    rightStart: '#8B5CF6',
    rightEnd: '#3B82F6',
    rimStroke: 'rgba(167, 243, 208, 0.72)',
    starFill: '#F0FDF4',
    starGlow: 'rgba(16, 185, 129, 0.58)',
    walletBorder: 'rgba(16, 185, 129, 0.4)',
    walletBg: 'rgba(6, 182, 212, 0.16)',
    walletGlow: '0 0 18px -4px rgba(16, 185, 129, 0.42)',
    walletText: '#A7F3D0',
  },
  'deep-focus': {
    leftStart: '#3B82F6',
    leftEnd: '#2563EB',
    rightStart: '#FBBF24',
    rightEnd: '#F59E0B',
    rimStroke: 'rgba(255, 255, 255, 0.62)',
    starFill: '#FFFBEB',
    starGlow: 'rgba(251, 191, 36, 0.5)',
    walletBorder: 'rgba(96, 165, 250, 0.35)',
    walletBg: 'rgba(37, 99, 235, 0.16)',
    walletGlow: '0 0 16px -4px rgba(59, 130, 246, 0.35)',
    walletText: '#FDE68A',
  },
  'pitch-black': {
    leftStart: '#09090B',
    leftEnd: '#111827',
    rightStart: '#111116',
    rightEnd: '#050507',
    rimStroke: 'rgba(251, 191, 36, 0.78)',
    starFill: '#FDE047',
    starGlow: 'rgba(245, 158, 11, 0.7)',
    walletBorder: 'rgba(245, 158, 11, 0.45)',
    walletBg: 'rgba(12, 12, 16, 0.85)',
    walletGlow: '0 0 18px -4px rgba(245, 158, 11, 0.42)',
    walletText: '#FCD34D',
  },
  'emerald-canopy': {
    leftStart: '#10B981',
    leftEnd: '#047857',
    rightStart: '#65A30D',
    rightEnd: '#065F46',
    rimStroke: 'rgba(167, 243, 208, 0.88)',
    starFill: '#FEF08A',
    starGlow: 'rgba(132, 204, 22, 0.68)',
    walletBorder: 'rgba(52, 211, 153, 0.45)',
    walletBg: 'rgba(5, 150, 105, 0.22)',
    walletGlow: '0 0 20px -4px rgba(132, 204, 22, 0.45)',
    walletText: '#D9F99D',
  },
  'monsoon-mist': {
    leftStart: '#1E3A8A',
    leftEnd: '#0F172A',
    rightStart: '#0E7490',
    rightEnd: '#1D4ED8',
    rimStroke: 'rgba(103, 232, 249, 0.88)',
    starFill: '#67E8F9',
    starGlow: 'rgba(6, 182, 212, 0.72)',
    walletBorder: 'rgba(34, 211, 238, 0.45)',
    walletBg: 'rgba(15, 23, 42, 0.55)',
    walletGlow: '0 0 20px -4px rgba(6, 182, 212, 0.46)',
    walletText: '#A5F3FC',
  },
  'cosmic-nebula': {
    leftStart: '#6D28D9',
    leftEnd: '#4C1D95',
    rightStart: '#DB2777',
    rightEnd: '#7C3AED',
    rimStroke: 'rgba(233, 213, 255, 0.84)',
    starFill: '#FDF4FF',
    starGlow: 'rgba(236, 72, 153, 0.72)',
    orbitalRing: 'rgba(244, 114, 182, 0.75)',
    walletBorder: 'rgba(236, 72, 153, 0.46)',
    walletBg: 'rgba(88, 28, 135, 0.34)',
    walletGlow: '0 0 22px -4px rgba(236, 72, 153, 0.48)',
    walletText: '#FBCFE8',
  },
  'zen-terracotta': {
    leftStart: '#C2410C',
    leftEnd: '#7C2D12',
    rightStart: '#D97706',
    rightEnd: '#9A3412',
    rimStroke: 'rgba(251, 191, 36, 0.82)',
    starFill: '#FEF3C7',
    starGlow: 'rgba(245, 158, 11, 0.64)',
    walletBorder: 'rgba(251, 146, 60, 0.48)',
    walletBg: 'rgba(124, 45, 18, 0.34)',
    walletGlow: '0 0 18px -4px rgba(217, 119, 6, 0.44)',
    walletText: '#FED7AA',
  },
  'liquid-frost': {
    leftStart: '#3B82F6',
    leftEnd: '#2563EB',
    rightStart: '#FBBF24',
    rightEnd: '#F59E0B',
    rimStroke: 'rgba(15, 23, 42, 0.25)',
    starFill: '#FFFFFF',
    starGlow: 'rgba(59, 130, 246, 0.45)',
    walletBorder: 'rgba(59, 130, 246, 0.35)',
    walletBg: 'rgba(59, 130, 246, 0.12)',
    walletGlow: '0 4px 16px -4px rgba(59, 130, 246, 0.25)',
    walletText: '#1D4ED8',
  },
  'warm-daylight': {
    leftStart: '#3B82F6',
    leftEnd: '#2563EB',
    rightStart: '#FBBF24',
    rightEnd: '#F59E0B',
    rimStroke: 'rgba(120, 53, 15, 0.28)',
    starFill: '#FFFBEB',
    starGlow: 'rgba(245, 158, 11, 0.45)',
    walletBorder: 'rgba(217, 119, 6, 0.38)',
    walletBg: 'rgba(245, 158, 11, 0.14)',
    walletGlow: '0 4px 16px -4px rgba(217, 119, 6, 0.25)',
    walletText: '#B45309',
  },
};

const LIGHT_WALLET_TEXT: Partial<Record<ThemePresetId, { text: string; bg: string; border: string }>> = {
  'midnight-aurora': { text: '#0F766E', bg: 'rgba(20, 184, 166, 0.14)', border: 'rgba(13, 148, 136, 0.36)' },
  'deep-focus': { text: '#1D4ED8', bg: 'rgba(37, 99, 235, 0.12)', border: 'rgba(37, 99, 235, 0.32)' },
  'pitch-black': { text: '#B45309', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(24, 24, 27, 0.28)' },
  'emerald-canopy': { text: '#047857', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(5, 150, 105, 0.36)' },
  'monsoon-mist': { text: '#0369A1', bg: 'rgba(14, 165, 233, 0.14)', border: 'rgba(2, 132, 199, 0.36)' },
  'cosmic-nebula': { text: '#7E22CE', bg: 'rgba(168, 85, 247, 0.14)', border: 'rgba(147, 51, 234, 0.34)' },
  'zen-terracotta': { text: '#9A3412', bg: 'rgba(234, 88, 12, 0.14)', border: 'rgba(194, 65, 12, 0.36)' },
};

const DARK_WALLET_TEXT: Partial<Record<ThemePresetId, { text: string; bg: string; border: string }>> = {
  'liquid-frost': { text: '#93C5FD', bg: 'rgba(37, 99, 235, 0.22)', border: 'rgba(96, 165, 250, 0.42)' },
  'warm-daylight': { text: '#FDE68A', bg: 'rgba(245, 158, 11, 0.2)', border: 'rgba(251, 191, 36, 0.42)' },
};

export function getCapsuleThemeMeta(
  themePreset: ThemePresetId,
  themeSubMode: ThemeSubMode = 'original'
): CapsulePalette {
  const base = CAPSULE_PALETTES[themePreset] ?? CAPSULE_PALETTES['midnight-aurora'];
  if (themeSubMode === 'light' && LIGHT_WALLET_TEXT[themePreset]) {
    const ov = LIGHT_WALLET_TEXT[themePreset]!;
    return { ...base, walletText: ov.text, walletBg: ov.bg, walletBorder: ov.border };
  }
  if (themeSubMode === 'dark' && DARK_WALLET_TEXT[themePreset]) {
    const ov = DARK_WALLET_TEXT[themePreset]!;
    return { ...base, walletText: ov.text, walletBg: ov.bg, walletBorder: ov.border };
  }
  return base;
}

export function SelectionCapsuleIcon({
  size = 34,
  themePreset,
  pulse = false,
  className = '',
}: {
  size?: number;
  themePreset?: ThemePresetId;
  pulse?: boolean;
  className?: string;
}) {
  const { profile } = useGame();
  const activeTheme = themePreset ?? profile.themePreset;
  const palette = getCapsuleThemeMeta(activeTheme, profile.themeSubMode ?? 'original');
  const uid = useId().replace(/:/g, '');
  const height = Math.round(size * 0.64);

  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 68 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
        pulse ? 'scale-[1.12]' : 'scale-100'
      } ${className}`}
      style={{ filter: `drop-shadow(0 2px 8px ${palette.starGlow})` }}
    >
      <defs>
        <linearGradient id={`${uid}_left`} x1="4" y1="4" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.leftStart} />
          <stop offset="100%" stopColor={palette.leftEnd} />
        </linearGradient>
        <linearGradient id={`${uid}_right`} x1="32" y1="4" x2="64" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.rightStart} />
          <stop offset="100%" stopColor={palette.rightEnd} />
        </linearGradient>
        <linearGradient id={`${uid}_aurora`} x1="4" y1="22" x2="64" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="50%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>
        <clipPath id={`${uid}_clip`}>
          <rect x="4" y="4" width="60" height="36" rx="18" />
        </clipPath>
      </defs>

      {/* Cosmic Nebula outer orbital ring */}
      {activeTheme === 'cosmic-nebula' && (
        <ellipse
          cx="34"
          cy="22"
          rx="32.5"
          ry="13"
          transform="rotate(-14 34 22)"
          stroke={palette.orbitalRing}
          strokeWidth="1.25"
          strokeDasharray="6 3.5"
        />
      )}

      {/* Capsule Interior Artwork per Theme */}
      <g clipPath={`url(#${uid}_clip)`}>
        <polygon points="0,0 41,0 27,44 0,44" fill={`url(#${uid}_left)`} />
        <polygon points="41,0 68,0 68,44 27,44" fill={`url(#${uid}_right)`} />

        {/* 1. Emerald Canopy: Leaf-veined glass pod */}
        {activeTheme === 'emerald-canopy' && (
          <g stroke="rgba(209, 250, 229, 0.34)" strokeWidth="1.1" strokeLinecap="round">
            <path d="M 8 24 C 22 21 44 21 60 19" />
            <path d="M 16 22 L 22 12 M 26 21 L 32 10 M 40 20 L 46 11" />
            <path d="M 18 22 L 24 33 M 30 21 L 36 34 M 44 20 L 50 32" />
          </g>
        )}

        {/* 2. Monsoon Mist: Storm-indigo vial sheen */}
        {activeTheme === 'monsoon-mist' && (
          <g>
            <path
              d="M 4 28 Q 20 24 34 28 T 64 26 L 64 44 L 4 44 Z"
              fill="rgba(34, 211, 238, 0.24)"
            />
            <line x1="12" y1="8" x2="8" y2="36" stroke="rgba(165, 243, 252, 0.22)" strokeWidth="1.2" />
            <line x1="56" y1="8" x2="52" y2="36" stroke="rgba(165, 243, 252, 0.22)" strokeWidth="1.2" />
          </g>
        )}

        {/* 3. Cosmic Nebula: Crystal facet planes */}
        {activeTheme === 'cosmic-nebula' && (
          <g stroke="rgba(244, 114, 182, 0.34)" strokeWidth="1">
            <polygon points="18,4 34,22 14,40" fill="rgba(139, 92, 246, 0.18)" />
            <polygon points="50,4 34,22 54,40" fill="rgba(236, 72, 153, 0.16)" />
          </g>
        )}

        {/* 4. Zen Terracotta: Carved ochre stone + polished brass collar */}
        {activeTheme === 'zen-terracotta' && (
          <g>
            <rect x="29.5" y="4" width="9" height="36" fill="rgba(251, 191, 36, 0.35)" />
            <line x1="29.5" y1="4" x2="29.5" y2="40" stroke="#FCD34D" strokeWidth="1.2" />
            <line x1="38.5" y1="4" x2="38.5" y2="40" stroke="#F59E0B" strokeWidth="1.2" />
          </g>
        )}

        {/* 5. Pitch Black OLED: Matte obsidian + razor-sharp gold & cobalt neon filament */}
        {activeTheme === 'pitch-black' && (
          <g>
            <path d="M 8 22 L 24 22" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M 44 22 L 60 22" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="14" cy="22" r="2" fill="#60A5FA" />
            <circle cx="54" cy="22" r="2" fill="#FDE047" />
          </g>
        )}

        {/* 6. Midnight Aurora: Iridescent aurora prism ribbon */}
        {activeTheme === 'midnight-aurora' && (
          <path
            d="M 4 26 Q 19 13 34 22 T 64 17 L 64 31 Q 49 36 34 26 T 4 33 Z"
            fill={`url(#${uid}_aurora)`}
            opacity="0.62"
          />
        )}

        {/* Diagonal seam sheen for glass refraction */}
        {activeTheme !== 'zen-terracotta' && activeTheme !== 'pitch-black' && (
          <line x1="41" y1="2" x2="27" y2="42" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
        )}

        {/* Top-left liquid glass specular rim highlight */}
        <path
          d="M 10 18 C 10 10.5 16.5 7 26 7 L 42 7"
          stroke="rgba(255,255,255,0.56)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Crisp frosted capsule outer border */}
      <rect
        x="4"
        y="4"
        width="60"
        height="36"
        rx="18"
        stroke={palette.rimStroke}
        strokeWidth="1.6"
      />

      {/* Bespoke Central Core Motif per Theme */}
      <circle cx="34" cy="22" r="9.5" fill={palette.starGlow} opacity="0.45" />

      {activeTheme === 'emerald-canopy' && (
        <g>
          {/* Glowing golden seed core */}
          <path
            d="M 34 12 C 38.5 17 39.5 24 34 32 C 28.5 24 29.5 17 34 12 Z"
            fill="#FDE047"
            stroke="#F59E0B"
            strokeWidth="0.9"
          />
          <circle cx="34" cy="23" r="2.2" fill="#FFFBEB" />
        </g>
      )}

      {activeTheme === 'monsoon-mist' && (
        <g>
          {/* Suspended glowing cyan raindrop + tiny spark */}
          <path
            d="M 34 11.5 C 38.5 18 40.5 22.5 40.5 25.5 C 40.5 29.2 37.6 32 34 32 C 30.4 32 27.5 29.2 27.5 25.5 C 27.5 22.5 29.5 18 34 11.5 Z"
            fill="#22D3EE"
            stroke="#ECFEFF"
            strokeWidth="1"
          />
          <path
            d="M 35 19 L 32.5 24 L 35 24 L 33 29"
            stroke="#FEF08A"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {activeTheme === 'cosmic-nebula' && (
        <g>
          {/* Spinning 8-point pulsar star + inner orbital ring */}
          <ellipse
            cx="34"
            cy="22"
            rx="11"
            ry="4.5"
            transform="rotate(24 34 22)"
            stroke="#FDE047"
            strokeWidth="1"
            opacity="0.85"
          />
          <path
            d="M34 11L36.4 19.6L45 22L36.4 24.4L34 33L31.6 24.4L23 22L31.6 19.6L34 11Z"
            fill="#FDF4FF"
          />
          <circle cx="34" cy="22" r="2.3" fill="#FDE047" />
        </g>
      )}

      {activeTheme === 'zen-terracotta' && (
        <g>
          {/* Solar core with warm stone ring */}
          <circle cx="34" cy="22" r="7.5" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.1" />
          <circle cx="34" cy="22" r="3.4" fill="#FFFBEB" />
        </g>
      )}

      {activeTheme === 'pitch-black' && (
        <g>
          {/* Neon diamond filament core */}
          <path
            d="M34 11.5L37.2 19.2L44.5 22L37.2 24.8L34 32.5L30.8 24.8L23.5 22L30.8 19.2L34 11.5Z"
            fill="#FDE047"
            stroke="#3B82F6"
            strokeWidth="0.9"
          />
        </g>
      )}

      {(activeTheme === 'midnight-aurora' ||
        activeTheme === 'liquid-frost' ||
        activeTheme === 'warm-daylight' ||
        activeTheme === 'deep-focus') && (
        <path
          d="M34 11L36.9 19.1L45 22L36.9 24.9L34 33L31.1 24.9L23 22L31.1 19.1L34 11Z"
          fill={palette.starFill}
        />
      )}
    </svg>
  );
}

export function SelectionCapsuleEmblem({
  size = 34,
  pulse = false,
  className = '',
}: {
  size?: number;
  pulse?: boolean;
  className?: string;
}) {
  return <SelectionCapsuleIcon size={size} pulse={pulse} className={className} />;
}

const FIREFLIES = [
  { top: '12%', left: '8%', size: 6, dur: '6.5s', delay: '0s', fx: '26px', fy: '-28px' },
  { top: '24%', left: '22%', size: 5, dur: '8.2s', delay: '0.8s', fx: '-22px', fy: '-18px' },
  { top: '18%', left: '78%', size: 7, dur: '7.1s', delay: '1.4s', fx: '-24px', fy: '22px' },
  { top: '38%', left: '90%', size: 5, dur: '9.0s', delay: '0.4s', fx: '-18px', fy: '-26px' },
  { top: '52%', left: '14%', size: 7, dur: '7.6s', delay: '2.1s', fx: '28px', fy: '-20px' },
  { top: '66%', left: '34%', size: 5, dur: '6.8s', delay: '1.1s', fx: '-20px', fy: '-30px' },
  { top: '44%', left: '54%', size: 6, dur: '8.4s', delay: '0.2s', fx: '24px', fy: '20px' },
  { top: '76%', left: '72%', size: 7, dur: '7.3s', delay: '1.8s', fx: '-26px', fy: '-24px' },
  { top: '84%', left: '18%', size: 6, dur: '8.8s', delay: '0.6s', fx: '22px', fy: '-26px' },
  { top: '60%', left: '86%', size: 5, dur: '6.9s', delay: '2.5s', fx: '-22px', fy: '-16px' },
  { top: '30%', left: '42%', size: 5, dur: '9.2s', delay: '1.6s', fx: '18px', fy: '-24px' },
  { top: '88%', left: '52%', size: 6, dur: '7.5s', delay: '0.9s', fx: '-16px', fy: '-28px' },
];

export function EmeraldFireflies() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-[1]" aria-hidden="true">
      {FIREFLIES.map((f, i) => (
        <span
          key={i}
          className="animate-firefly absolute rounded-full"
          style={
            {
              top: f.top,
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              background: 'radial-gradient(circle, #FEF08A 0%, #F59E0B 55%, rgba(245,158,11,0) 100%)',
              boxShadow: '0 0 14px 4px rgba(250, 204, 21, 0.72), 0 0 28px 8px rgba(132, 204, 22, 0.36)',
              '--dur': f.dur,
              '--delay': f.delay,
              '--fx': f.fx,
              '--fy': f.fy,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function GoogleSignInButton({
  onClick,
  disabled,
  label = 'Sign in with Google',
}: {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="gsi-material-button disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block' }}
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span>{label}</span>
      </div>
    </button>
  );
}
