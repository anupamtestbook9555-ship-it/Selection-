import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Play,
  Shield,
  Flame,
  Sparkles,
  BookOpen,
  Clock,
  ShoppingBag,
  AlertTriangle,
  Mail,
  Lock,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  GoogleSignInButton,
  SelectionCapsuleIcon,
} from './SelectionCapsuleEmblem';
import { LivingThemeCanvas } from './LivingThemeCanvas';
import { THEME_PRESETS, ThemeSubMode } from '../types/game';

const SUB_MODES: Array<{ id: ThemeSubMode; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export function TitleScreen() {
  const {
    enterDemoArena,
    loginWithGoogle,
    loginWithEmail,
    registerAccountWithEmail,
    resendVerification,
    refreshAuthUser,
    profile,
    setThemePreset,
    setThemeSubMode,
    firebaseUser,
    setGamePhase,
  } = useGame();

  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleAuthFailed, setGoogleAuthFailed] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailSubmitting, setEmailSubmitting] = useState(false);

  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        if (firebaseUser && firebaseUser.emailVerified) {
          setGamePhase('PLAYING');
        } else {
          enterDemoArena(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enterDemoArena, firebaseUser, setGamePhase]);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setAuthError(null);
    setGoogleAuthFailed(false);
    setNeedsVerification(false);
    try {
      const res = await loginWithGoogle();
      if (!res.ok) {
        setGoogleAuthFailed(true);
        setAuthError(res.error || 'Google Sign-In could not complete.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setEmailSubmitting(true);
    setAuthError(null);
    setGoogleAuthFailed(false);
    setNeedsVerification(false);
    try {
      const res =
        authMode === 'signin'
          ? await loginWithEmail(email.trim(), password)
          : await registerAccountWithEmail(email.trim(), password, displayName.trim() || undefined);
      if (!res.ok) {
        setAuthError(res.error || 'Authentication failed.');
        if (res.needsVerification) setNeedsVerification(true);
      }
    } finally {
      setEmailSubmitting(false);
    }
  };

  const isCloudVerified = Boolean(firebaseUser && firebaseUser.emailVerified);

  return (
    <div className="relative min-h-screen w-screen overflow-y-auto flex flex-col justify-between gap-6 px-4 py-6 sm:p-8 lg:p-10 select-none">
      {/* Live-world Ambient Canvas */}
      <LivingThemeCanvas
        themePreset={profile.themePreset}
        themeSubMode={profile.themeSubMode ?? 'original'}
      />

      {/* Top Subtle Theme Switcher Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full max-w-6xl mx-auto">
        <div
          className="flex items-center gap-2.5 text-sm font-medium whitespace-nowrap shrink-0"
          style={{ color: 'var(--text-secondary)' }}
        >
          <SelectionCapsuleIcon size={28} />
          <span className="whitespace-nowrap">IBPS · SBI · RBI Grade B</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full self-start sm:self-auto">
          <div className="flex items-center gap-1 liquid-glass rounded-full p-1 overflow-x-auto no-scrollbar max-w-full">
            {THEME_PRESETS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemePreset(t.id)}
                title={t.name}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  profile.themePreset === t.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                {t.id === 'zen-terracotta' ? 'Terracotta' : t.name.split(' ')[0]}
              </button>
            ))}
          </div>

          <div
            className="inline-flex items-center gap-0.5 liquid-glass rounded-full p-1 shrink-0"
            role="group"
            aria-label="Theme Light/Dark Sub-mode"
          >
            {SUB_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setThemeSubMode(m.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  (profile.themeSubMode ?? 'original') === m.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Center Hero Title Lockup + Interactive RPG Entry */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
        className="relative z-10 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto"
      >
        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-3">
            <SelectionCapsuleIcon size={48} />
            <span className="text-sm font-semibold tracking-wide text-blue-500 dark:text-amber-400">
              Closed-Loop Focus Economy
            </span>
          </div>

          <h1
            className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06]"
            style={{ textWrap: 'balance' }}
          >
            Horney4Selection
          </h1>

          <p className="text-sm sm:text-lg leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
            Turn daily banking exam preparation into an enforceable study RPG. Earn{' '}
            <strong style={{ color: 'var(--text-primary)' }}>Selection Capsules (SC)</strong> from verified habits,
            60fps emitting-wave focus blocks, Day 0–30 vocab drills, and mock raids before unlocking real-world leisure.
          </p>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {isCloudVerified ? (
              <button
                type="button"
                onClick={() => setGamePhase('PLAYING')}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm sm:text-base shadow-lg shadow-blue-600/30 transition-all cursor-pointer active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Cloud Arena
              </button>
            ) : (
              <button
                type="button"
                onClick={() => enterDemoArena(false)}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm sm:text-base shadow-lg shadow-blue-600/30 transition-all cursor-pointer active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                Explore Demo Account (340 SC)
              </button>
            )}

            {!isCloudVerified && (
              <GoogleSignInButton
                onClick={handleGoogleLogin}
                disabled={signingIn}
                label={signingIn ? 'Signing in...' : 'Sign in with Google'}
              />
            )}
          </div>

          {/* Auth Error / Domain Whitelist / Verification Banner */}
          {authError && (
            <div className="rounded-2xl p-3.5 border border-rose-500/40 bg-rose-500/10 text-xs space-y-2 max-w-xl">
              <div className="flex items-start gap-2 text-rose-400 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words">{authError}</span>
              </div>
              {googleAuthFailed && currentHostname && (
                <div className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  If using Google Sign-In inside AI Studio preview, whitelist this hostname in{' '}
                  <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>:{' '}
                  <code className="px-1.5 py-0.5 rounded bg-black/20 font-mono select-all text-amber-400">
                    {currentHostname}
                  </code>
                </div>
              )}
              {needsVerification && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={resendVerification}
                    className="px-3 py-1.5 rounded-full bg-amber-500 text-slate-950 font-semibold cursor-pointer"
                  >
                    Resend Verification Email
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await refreshAuthUser();
                      if (ok) setAuthError(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> I&apos;ve Verified — Enter
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reliable Email & Password Fallback Card */}
          {!isCloudVerified && (
            <div className="liquid-glass rounded-3xl p-4 sm:p-5 max-w-md space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wide">Cloud Account (Email & Password)</span>
                <div className="inline-flex rounded-full p-0.5 bg-black/10 dark:bg-white/10 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signin');
                      setAuthError(null);
                    }}
                    className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                      authMode === 'signin' ? 'bg-blue-600 text-white' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthError(null);
                    }}
                    className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                      authMode === 'signup' ? 'bg-blue-600 text-white' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-2.5">
                {authMode === 'signup' && (
                  <div className="relative">
                    <UserPlus className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="Aspirant Display Name (optional)"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="email"
                    required
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Password (min 6 characters)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={emailSubmitting}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {emailSubmitting
                    ? 'Please wait...'
                    : authMode === 'signin'
                      ? 'Sign In with Email'
                      : 'Create Cloud Account'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Interactive Orbital Selection Capsule Preview Card */}
        <div className="lg:col-span-5">
          <div className="liquid-glass-elevated rounded-3xl p-5 sm:p-6 space-y-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Selection Loop</span>
              <span className="text-xs font-mono tabular-nums text-amber-500 font-bold">1.25x FLOW</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl p-3.5 border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04]">
                <Clock className="w-4 h-4 text-blue-500 mb-2" />
                <div className="text-xs font-semibold">Focus Hourglass</div>
                <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  +1 SC / 2 mins
                </div>
              </div>
              <div className="rounded-2xl p-3.5 border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04]">
                <BookOpen className="w-4 h-4 text-violet-500 mb-2" />
                <div className="text-xs font-semibold">Day 0–30 SRS</div>
                <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  +2 SC / word
                </div>
              </div>
              <div className="rounded-2xl p-3.5 border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04]">
                <Flame className="w-4 h-4 text-rose-500 mb-2" />
                <div className="text-xs font-semibold">Mock Boss Raids</div>
                <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  +80 to +300 SC
                </div>
              </div>
              <div className="rounded-2xl p-3.5 border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04]">
                <ShoppingBag className="w-4 h-4 text-amber-500 mb-2" />
                <div className="text-xs font-semibold">Leisure Gate</div>
                <div className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Reels · Games · Film
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <Shield className="w-3.5 h-3.5 text-emerald-500" />
                Firestore + Sheets Sync
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-blue-500">
                <Sparkles className="w-3.5 h-3.5" />
                Gemini Strategy
              </span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Single flat control-hint line */}
      <div
        className="relative z-10 text-center text-xs tracking-wide font-medium pb-1"
        style={{ color: 'var(--text-muted)' }}
      >
        Enter Start Arena · F Focus · V Vocab · M Mocks · A Stats · S Shop · Esc Pause
      </div>
    </div>
  );
}
