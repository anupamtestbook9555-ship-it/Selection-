import React, { useMemo, useState } from 'react';
import {
  Play,
  Shield,
  Film,
  Gamepad2,
  Smartphone,
  Coffee,
  BookOpen,
  Trophy,
  Sliders,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { SHOP_CATALOG } from '../data/demoSeed';
import { ShopCategory } from '../types/game';
import { getCapsuleThemeMeta, SelectionCapsuleIcon } from './SelectionCapsuleEmblem';

interface CustomRateOption {
  category: Exclude<ShopCategory, 'SHIELD'>;
  title: string;
  subtitle: string;
  ratePerMin: number;
  icon: React.ReactNode;
  accent: string;
}

const CUSTOM_CATEGORIES: CustomRateOption[] = [
  {
    category: 'REELS',
    title: 'Instagram / YT Reels',
    subtitle: 'High-dopamine short-form scroll budget',
    ratePerMin: 3,
    icon: <Smartphone className="w-5 h-5" />,
    accent: '#EC4899',
  },
  {
    category: 'GAMING',
    title: 'Gaming Session',
    subtitle: 'Competitive match or campaign playtime',
    ratePerMin: 2.5,
    icon: <Gamepad2 className="w-5 h-5" />,
    accent: '#8B5CF6',
  },
  {
    category: 'MOVIE',
    title: 'Movies & Web Series',
    subtitle: 'Episodes, cinema & documentary blocks',
    ratePerMin: 2,
    icon: <Film className="w-5 h-5" />,
    accent: '#2563EB',
  },
  {
    category: 'BREAK',
    title: 'Power Nap / Guilt-Free Outing',
    subtitle: 'Restorative nap, walk or coffee outing',
    ratePerMin: 1.5,
    icon: <Coffee className="w-5 h-5" />,
    accent: '#10B981',
  },
];

const QUICK_MINUTE_CHIPS = [10, 15, 30, 45, 60, 120] as const;

export function LeisureShopView() {
  const { profile, shopPasses, purchaseShopItem, activateShopPass, setActiveTab } = useGame();
  const capsuleTheme = getCapsuleThemeMeta(profile.themePreset, profile.themeSubMode ?? 'original');

  const [selectedCategory, setSelectedCategory] = useState<Exclude<ShopCategory, 'SHIELD'>>('REELS');
  const [minutes, setMinutes] = useState<number>(30);

  const inventoryPasses = useMemo(
    () => shopPasses.filter((p) => p.status === 'INVENTORY'),
    [shopPasses]
  );

  const shieldItem = useMemo(
    () =>
      SHOP_CATALOG.find((item) => item.category === 'SHIELD') ?? {
        id: 'streak-shield',
        category: 'SHIELD' as const,
        tierName: 'RPG Armor',
        label: 'Streak Freeze Shield',
        durationMinutes: 0,
        scCost: 120,
        description: 'Automatically protects your active study streak if you miss a day.',
      },
    []
  );

  const activeCategoryMeta =
    CUSTOM_CATEGORIES.find((c) => c.category === selectedCategory) ?? CUSTOM_CATEGORIES[0];

  const totalCost = Math.ceil(minutes * activeCategoryMeta.ratePerMin);
  const deficit = Math.max(0, totalCost - profile.scBalance);
  const canAffordCustom = deficit === 0;

  // Max 5-minute step duration affordable with current SC balance
  const maxAffordableMinutes = useMemo(() => {
    const rawMax = Math.floor(profile.scBalance / activeCategoryMeta.ratePerMin / 5) * 5;
    return Math.min(180, Math.max(0, rawMax));
  }, [profile.scBalance, activeCategoryMeta.ratePerMin]);

  const handleMintCustomPass = async () => {
    await purchaseShopItem({
      id: `custom_${selectedCategory.toLowerCase()}_${minutes}m`,
      category: selectedCategory,
      tierName: 'Custom Pass',
      label: `${minutes}m ${activeCategoryMeta.title}`,
      durationMinutes: minutes,
      scCost: totalCost,
      description: `${minutes}-minute custom ${activeCategoryMeta.title} window (${activeCategoryMeta.ratePerMin} SC/min).`,
    });
  };

  const shieldDeficit = Math.max(0, shieldItem.scCost - profile.scBalance);

  return (
    <div className="space-y-6 pb-4">
      {/* Top Shelf: Pass Inventory + Streak Freeze Shield */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 liquid-glass rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Pass Inventory ({inventoryPasses.length} Ready)</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Activate any unlocked leisure pass to start its live countdown HUD pill.
              </p>
            </div>
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-mono tabular-nums font-bold"
              style={{
                backgroundColor: capsuleTheme.walletBg,
                borderColor: capsuleTheme.walletBorder,
                boxShadow: capsuleTheme.walletGlow,
                color: capsuleTheme.walletText,
              }}
            >
              <SelectionCapsuleIcon size={20} />
              <span>{profile.scBalance} SC · {profile.streakShields} Shields</span>
            </div>
          </div>

          {inventoryPasses.length === 0 ? (
            <div className="text-xs py-3" style={{ color: 'var(--text-muted)' }}>
              No unused passes in inventory yet. Mint a custom leisure pass below to stock your shelf.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {inventoryPasses.map((pass) => (
                <div
                  key={pass.id}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                >
                  <div>
                    <div className="text-xs font-bold">{pass.label}</div>
                    <div className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {pass.durationMinutes}m window
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => activateShopPass(pass)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Activate Pass
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Streak Freeze Shield Quick-Buy Card */}
        <div className="lg:col-span-4 liquid-glass rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-500">
                <Shield className="w-4 h-4" />
                Streak Armor
              </span>
              <span className="font-mono font-bold tabular-nums text-amber-500">{shieldItem.scCost} SC</span>
            </div>
            <h3 className="text-base font-bold">{shieldItem.label}</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {shieldItem.description}
            </p>
          </div>

          {shieldDeficit > 0 ? (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-500 font-mono tabular-nums">
              <Lock className="w-3.5 h-3.5" />
              Need {shieldDeficit} more SC
            </div>
          ) : (
            <button
              type="button"
              onClick={() => purchaseShopItem(shieldItem)}
              className="w-full py-2.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
            >
              Equip Shield ({shieldItem.scCost} SC)
            </button>
          )}
        </div>
      </div>

      {/* Interactive Custom Leisure Pass Builder */}
      <div className="liquid-glass-elevated rounded-3xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-500 mb-1">
              <Sliders className="w-3.5 h-3.5" />
              Custom Leisure Pass Builder
            </div>
            <h2 className="text-lg font-extrabold">Mint Exact Guilt-Free Minutes</h2>
          </div>
          <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
            5m – 180m · Dynamic per-minute SC pricing
          </div>
        </div>

        {/* Step 1: Select Activity Category */}
        <div className="space-y-2.5">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            Step 1 · Select Activity Category
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CUSTOM_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.category;
              return (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() => setSelectedCategory(cat.category)}
                  className={`p-4 rounded-2xl text-left border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    active ? 'shadow-md' : 'border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                  style={
                    active
                      ? {
                          borderColor: cat.accent,
                          backgroundColor: `${cat.accent}18`,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: cat.accent }}>{cat.icon}</span>
                    <span className="font-mono text-xs font-extrabold tabular-nums" style={{ color: cat.accent }}>
                      {cat.ratePerMin} SC/min
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-bold">{cat.title}</div>
                    <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {cat.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Interactive Time Slider + Quick Chips + Real-Time Cost */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center pt-2 border-t border-black/10 dark:border-white/10">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Step 2 · Choose Duration
              </span>
              <span className="text-base font-extrabold font-mono tabular-nums">
                {minutes} mins ({Math.floor(minutes / 60)}h {minutes % 60}m)
              </span>
            </div>

            <input
              type="range"
              min={5}
              max={180}
              step={5}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer h-2 rounded-lg"
              aria-label="Custom leisure pass duration in minutes"
            />

            <div className="flex flex-wrap items-center gap-2">
              {QUICK_MINUTE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setMinutes(chip)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-bold tabular-nums transition-all cursor-pointer ${
                    minutes === chip
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15'
                  }`}
                >
                  {chip}m
                </button>
              ))}
            </div>
          </div>

          {/* Live Checkout Summary */}
          <div className="lg:col-span-5 rounded-2xl p-4 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Custom Pass Total
                </div>
                <div className="text-sm font-bold truncate">
                  {minutes}m {activeCategoryMeta.title}
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xl font-extrabold font-mono tabular-nums text-amber-500">
                <SelectionCapsuleIcon size={24} />
                {totalCost} SC
              </div>
            </div>

            {canAffordCustom ? (
              <button
                type="button"
                onClick={handleMintCustomPass}
                className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Mint Pass to Inventory ({totalCost} SC)
              </button>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-rose-500 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" />
                    Need {deficit} more SC
                  </span>
                  <span>Balance: {profile.scBalance} SC</span>
                </div>

                {maxAffordableMinutes >= 5 ? (
                  <button
                    type="button"
                    onClick={() => setMinutes(maxAffordableMinutes)}
                    className="w-full py-2.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Snap to Max Affordable Time ({maxAffordableMinutes}m · {Math.ceil(maxAffordableMinutes * activeCategoryMeta.ratePerMin)} SC)
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('vocab')}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-violet-600/15 text-violet-400 text-xs font-semibold cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Vocab Drill
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('raids')}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-rose-600/15 text-rose-400 text-xs font-semibold cursor-pointer"
                    >
                      <Trophy className="w-3.5 h-3.5" /> Log Mock
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
