import React, { useEffect, useRef } from 'react';
import { ThemePresetId, ThemeSubMode } from '../types/game';
import { EmeraldFireflies } from './SelectionCapsuleEmblem';

const DUST_MOTES = [
  { top: '18%', left: '12%', size: 4, dur: '8.5s', delay: '0s', dx: '18px', dy: '-28px' },
  { top: '34%', left: '28%', size: 3, dur: '10.2s', delay: '1.2s', dx: '-14px', dy: '-22px' },
  { top: '26%', left: '72%', size: 5, dur: '9.1s', delay: '0.5s', dx: '12px', dy: '-30px' },
  { top: '58%', left: '84%', size: 4, dur: '11s', delay: '2.1s', dx: '-18px', dy: '-24px' },
  { top: '70%', left: '20%', size: 5, dur: '9.6s', delay: '0.9s', dx: '20px', dy: '-26px' },
  { top: '82%', left: '62%', size: 4, dur: '8.8s', delay: '1.7s', dx: '-16px', dy: '-20px' },
  { top: '46%', left: '46%', size: 3, dur: '10.8s', delay: '0.3s', dx: '15px', dy: '-25px' },
  { top: '14%', left: '54%', size: 4, dur: '9.4s', delay: '2.4s', dx: '-12px', dy: '-18px' },
  { top: '64%', left: '42%', size: 4, dur: '10.1s', delay: '1.4s', dx: '14px', dy: '-28px' },
  { top: '76%', left: '88%', size: 3, dur: '8.9s', delay: '0.7s', dx: '-16px', dy: '-22px' },
];

function MonsoonWeatherCanvas({ isLight }: { isLight: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Drifting storm cloud clusters
    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 7) * (width + 420) - 200,
      y: 26 + (i % 3) * 48,
      rx: 150 + (i % 3) * 55,
      ry: 42 + (i % 2) * 18,
      speed: 10 + (i % 4) * 5,
      alpha: 0.24 + (i % 3) * 0.08,
    }));

    // Diagonal rain streaks pool (max 180)
    const drops = Array.from({ length: 180 }, (_, i) => ({
      x: Math.random() * (width + 200) - 100,
      y: Math.random() * height,
      len: 12 + (i % 5) * 6,
      speed: 480 + (i % 6) * 85,
      alpha: 0.14 + (i % 4) * 0.08,
    }));

    let lastTime = performance.now();
    let elapsed = 0;
    let nextFlashAt = 7.5;
    let flashPower = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!document.hidden && !prefersReduced) {
        elapsed += dt;
      }

      ctx.clearRect(0, 0, width, height);

      // Smoothly evolving weather intensity wave: 0.22 (light drizzle) -> 1.0 (heavy monsoon rain)
      const intensity = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(elapsed * 0.24));

      // Occasional distant lightning flash
      if (!prefersReduced && elapsed >= nextFlashAt) {
        flashPower = 0.24;
        nextFlashAt = elapsed + 8.5 + Math.random() * 8;
      }
      if (flashPower > 0.005) {
        ctx.fillStyle = `rgba(186, 230, 253, ${flashPower.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        flashPower *= Math.pow(0.06, dt);
      } else {
        flashPower = 0;
      }

      // Drifting dark storm clouds
      for (const c of clouds) {
        if (!prefersReduced && !document.hidden) {
          c.x += c.speed * (0.7 + intensity * 0.5) * dt;
          if (c.x - c.rx > width + 80) c.x = -c.rx - 80;
        }
        const grad = ctx.createRadialGradient(c.x, c.y, c.ry * 0.2, c.x, c.y, c.rx);
        if (isLight) {
          grad.addColorStop(0, `rgba(100, 116, 139, ${Math.min(0.32, c.alpha * 0.65 + intensity * 0.08)})`);
          grad.addColorStop(0.6, `rgba(148, 163, 184, ${c.alpha * 0.35})`);
          grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
        } else {
          grad.addColorStop(0, `rgba(15, 23, 42, ${Math.min(0.55, c.alpha + intensity * 0.14 + flashPower * 0.4)})`);
          grad.addColorStop(0.6, `rgba(30, 41, 59, ${c.alpha * 0.55})`);
          grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Diagonal rain streaks scaled by active monsoon intensity
      const activeCount = Math.floor(45 + intensity * (drops.length - 45));
      ctx.lineCap = 'round';
      for (let i = 0; i < activeCount; i++) {
        const d = drops[i];
        const speedMult = 0.75 + intensity * 0.65;
        if (!prefersReduced && !document.hidden) {
          d.x -= d.speed * 0.22 * speedMult * dt;
          d.y += d.speed * speedMult * dt;
          if (d.y > height + 30) {
            d.y = -30;
            d.x = Math.random() * (width + 240);
          }
          if (d.x < -60) {
            d.x = width + 60;
          }
        }
        const streakLen = d.len * (0.7 + intensity * 0.65);
        ctx.strokeStyle = isLight
          ? `rgba(2, 132, 199, ${(d.alpha * (0.6 + intensity * 0.5)).toFixed(3)})`
          : `rgba(125, 211, 252, ${(d.alpha * (0.55 + intensity * 0.6)).toFixed(3)})`;
        ctx.lineWidth = intensity > 0.7 ? 1.25 : 0.9;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - streakLen * 0.22, d.y + streakLen);
        ctx.stroke();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isLight]);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[1]" aria-hidden="true" />;
}

function CosmicNebulaCanvas({ isLight }: { isLight: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 95 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + (i % 4) * 0.45,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + (i % 5) * 0.45,
      hue: isLight
        ? i % 7 === 0
          ? '190, 24, 93'
          : i % 5 === 0
            ? '109, 40, 217'
            : '76, 29, 149'
        : i % 7 === 0
          ? '244, 114, 182'
          : i % 5 === 0
            ? '196, 181, 253'
            : '255, 255, 255',
    }));

    let shootingStar: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number } | null = null;
    let nextShootAt = 3.5;
    let elapsed = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!document.hidden && !prefersReduced) elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      // Twinkling stars
      for (const s of stars) {
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * s.speed + s.phase));
        ctx.fillStyle = `rgba(${s.hue}, ${twinkle.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x % width, s.y % height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Occasional shooting star
      if (!prefersReduced && !document.hidden) {
        if (!shootingStar && elapsed >= nextShootAt) {
          shootingStar = {
            x: width * (0.15 + Math.random() * 0.55),
            y: height * (0.06 + Math.random() * 0.25),
            vx: 520 + Math.random() * 220,
            vy: 210 + Math.random() * 120,
            life: 0,
            maxLife: 0.9,
          };
          nextShootAt = elapsed + 5 + Math.random() * 6;
        }
        if (shootingStar) {
          shootingStar.x += shootingStar.vx * dt;
          shootingStar.y += shootingStar.vy * dt;
          shootingStar.life += dt;
          const alpha = Math.max(0, 1 - shootingStar.life / shootingStar.maxLife);
          const tailX = shootingStar.x - shootingStar.vx * 0.14;
          const tailY = shootingStar.y - shootingStar.vy * 0.14;
          const grad = ctx.createLinearGradient(tailX, tailY, shootingStar.x, shootingStar.y);
          grad.addColorStop(0, 'rgba(244, 114, 182, 0)');
          grad.addColorStop(1, `rgba(253, 244, 255, ${alpha.toFixed(3)})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(shootingStar.x, shootingStar.y);
          ctx.stroke();

          if (shootingStar.life >= shootingStar.maxLife) {
            shootingStar = null;
          }
        }
      }

      if (!prefersReduced) rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isLight]);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[1]" aria-hidden="true" />;
}

export function LivingThemeCanvas({
  themePreset,
  themeSubMode = 'original',
}: {
  themePreset: ThemePresetId;
  themeSubMode?: ThemeSubMode;
}) {
  const isLight = themeSubMode === 'light';

  // Pitch Black OLED: pure zero-emission #000000 canvas in Original & Dark sub-modes
  if (themePreset === 'pitch-black' && !isLight) {
    return null;
  }

  return (
    <>
      {/* Ambient Liquid Glass Refraction Blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="animate-blob-1 absolute -top-28 -left-20 w-[440px] h-[440px] rounded-full blur-3xl opacity-75"
          style={{ background: 'var(--blob-1)' }}
        />
        <div
          className="animate-blob-2 absolute top-1/2 -right-24 w-[480px] h-[480px] rounded-full blur-3xl opacity-70"
          style={{ background: 'var(--blob-2)' }}
        />
        <div
          className="animate-blob-1 absolute -bottom-24 left-1/4 w-[420px] h-[420px] rounded-full blur-3xl opacity-65"
          style={{ background: 'var(--blob-4)' }}
        />
      </div>

      {/* 1. Emerald Canopy: Bright Fireflies + Subtle Edge Foliage */}
      {themePreset === 'emerald-canopy' && (
        <>
          <EmeraldFireflies />
          <svg
            className="pointer-events-none fixed bottom-0 left-0 w-56 h-48 opacity-35 z-[1]"
            viewBox="0 0 220 180"
            fill="none"
            aria-hidden="true"
          >
            <path d="M-10 180 C 18 130 48 110 86 92 C 58 122 44 152 24 180 Z" fill="#065F46" />
            <path d="M 10 180 C 48 142 96 132 142 138 C 96 154 70 166 48 180 Z" fill="#047857" />
            <path d="M-15 140 C 15 104 38 78 62 46 C 46 86 30 116 4 155 Z" fill="#064E3B" />
          </svg>
          <svg
            className="pointer-events-none fixed top-0 right-0 w-52 h-44 opacity-30 z-[1] rotate-180"
            viewBox="0 0 220 180"
            fill="none"
            aria-hidden="true"
          >
            <path d="M-10 180 C 24 128 56 108 94 94 C 62 126 42 154 24 180 Z" fill="#065F46" />
            <path d="M 15 180 C 52 146 98 136 138 144 C 92 156 66 168 44 180 Z" fill="#047857" />
          </svg>
        </>
      )}

      {/* 2. Monsoon Mist: Drifting Storm Clouds + Evolving Rain + Distant Lightning */}
      {themePreset === 'monsoon-mist' && <MonsoonWeatherCanvas isLight={isLight} />}

      {/* 3. Cosmic Nebula: Twinkling Stars + Nebula Glow + Shooting Stars */}
      {themePreset === 'cosmic-nebula' && <CosmicNebulaCanvas isLight={isLight} />}

      {/* 4. Zen Terracotta: Floating Warm Dusk Dust Motes */}
      {themePreset === 'zen-terracotta' && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-[1]" aria-hidden="true">
          {DUST_MOTES.map((m, i) => (
            <span
              key={i}
              className="animate-dust-mote absolute rounded-full"
              style={
                {
                  top: m.top,
                  left: m.left,
                  width: `${m.size}px`,
                  height: `${m.size}px`,
                  background: 'radial-gradient(circle, #FED7AA 0%, #F59E0B 60%, rgba(245,158,11,0) 100%)',
                  boxShadow: '0 0 10px 2px rgba(251, 146, 60, 0.45)',
                  '--dur': m.dur,
                  '--delay': m.delay,
                  '--dx': m.dx,
                  '--dy': m.dy,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* 5. Midnight Aurora: Undulating Northern Lights Ribbons */}
      {themePreset === 'midnight-aurora' && (
        <div className="pointer-events-none fixed inset-x-0 top-0 h-[55vh] overflow-hidden z-[1]" aria-hidden="true">
          <div
            className="animate-aurora-1 absolute -top-16 -left-[12%] w-[124%] h-64 blur-3xl rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(16,185,129,0.08) 0%, rgba(16,185,129,0.28) 32%, rgba(6,182,212,0.24) 62%, rgba(124,58,237,0.25) 100%)',
            }}
          />
          <div
            className="animate-aurora-2 absolute top-6 -right-[10%] w-[115%] h-52 blur-3xl rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(124,58,237,0.14) 0%, rgba(6,182,212,0.22) 48%, rgba(16,185,129,0.22) 85%, transparent 100%)',
            }}
          />
        </div>
      )}
    </>
  );
}
