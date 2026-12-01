'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Award,
  Flame,
  Gamepad2,
  PhoneCall,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';

const KID_MISSIONS = [
  {
    id: 'mission-mask',
    title: 'Mask Detective',
    desc: 'Check if everyone going outdoors has a snug N95 clip!',
    pts: 25,
  },
  {
    id: 'mission-window',
    title: 'Window Watcher',
    desc: 'Remind parents to latch windows before evening smog settles.',
    pts: 25,
  },
  {
    id: 'mission-mop',
    title: 'Dust Buster',
    desc: 'Pick wet wiping over dry dusting in your study corner.',
    pts: 25,
  },
  {
    id: 'mission-leaves',
    title: 'Zero-Smoke Hero',
    desc: 'Never burn dry leaves—remind your building guard to compost!',
    pts: 25,
  },
];

const DEFAULT_HELPLINES = [
  { id: 'cpcb', name: 'Central Pollution Control (Sameer / CPCB)', phone: '1800-11-0031', category: 'Air Complaints' },
  { id: 'emergency', name: 'National Medical Emergency', phone: '112 / 108', category: 'Health Crisis' },
  { id: 'civic', name: 'Municipal Waste / Leaf Burn Helpline', phone: '311 / Local RWA', category: 'Open Burning' },
];

export function CommunitySection() {
  const t = useTranslations('community');
  const {
    communityGroupCode,
    communityAlias,
    cleanAirPoints,
    streakDays,
    airHeroMode,
    completedHeroMissions,
    customHelplines,
    setCommunityGroupCode,
    setCommunityAlias,
    toggleAirHeroMode,
    toggleHeroMission,
    addCustomHelpline,
  } = useProfileStore();

  const [joinCodeInput, setJoinCodeInput] = useState(communityGroupCode);
  const [helplineName, setHelplineName] = useState('');
  const [helplinePhone, setHelplinePhone] = useState('');

  const leaderboard = [
    { name: 'Block C-42 (Sharmas)', points: 420, streak: 9 },
    { name: 'Sunrise RWA Wing B', points: 365, streak: 7 },
    { name: `${communityAlias} (You)`, points: cleanAirPoints, streak: streakDays, isYou: true },
    { name: 'Oakwood Eco Club', points: 115, streak: 3 },
  ].sort((a, b) => b.points - a.points);

  const badges = [
    {
      title: 'Inversion Shield',
      earned: cleanAirPoints >= 100,
      desc: 'Logged timed ventilation & indoor barriers',
    },
    {
      title: 'Zero-Burn Guardian',
      earned: cleanAirPoints >= 180,
      desc: 'Committed to clean swaps & smoke-free home',
    },
    {
      title: 'Colony Catalyst',
      earned: streakDays >= 4,
      desc: '4+ day clean-air protection streak',
    },
  ];

  const handleGenerateCode = () => {
    const code = `NEST-${Math.floor(100 + Math.random() * 899)}`;
    setCommunityGroupCode(code);
    setJoinCodeInput(code);
  };

  const handleAddHelpline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!helplineName.trim() || !helplinePhone.trim()) return;
    addCustomHelpline({
      name: helplineName.trim(),
      phone: helplinePhone.trim(),
      category: 'Local Authority',
    });
    setHelplineName('');
    setHelplinePhone('');
  };

  return (
    <section id="community" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              {t('subtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={toggleAirHeroMode}
            aria-pressed={airHeroMode}
            className={clsx(
              'liquid-glass inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition',
              airHeroMode
                ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)]',
            )}
          >
            <Gamepad2 className="h-4 w-4 text-[var(--aqi-accent)]" />
            <span>Kid &ldquo;Air Hero&rdquo; Mode: {airHeroMode ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Colony Code + Weekly Leaderboard */}
          <GlassCard variant="elevated" className="p-6 lg:col-span-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[var(--aqi-accent)]" />
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  Neighbourhood Code: <span className="text-[var(--aqi-accent)]">{communityGroupCode}</span>
                </h3>
              </div>

              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-200">
                <Flame className="h-3.5 w-3.5" /> {streakDays}-day streak
              </span>
            </div>

            <div className="mb-5 grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={communityAlias}
                onChange={(e) => setCommunityAlias(e.target.value)}
                aria-label="Anonymous family display alias"
                placeholder="Family / Flat alias"
                className="min-h-[42px] rounded-full border border-white/20 bg-white/10 px-4 text-xs text-[var(--text-primary)]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  aria-label="Colony challenge code"
                  className="min-h-[42px] flex-1 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={() => setCommunityGroupCode(joinCodeInput || 'GREEN-NEST-108')}
                  className="min-h-[42px] rounded-full bg-[var(--aqi-badge-bg)] px-3.5 text-xs font-semibold text-[var(--text-primary)]"
                >
                  Join
                </button>
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  title="Generate new colony code"
                  aria-label="Generate new colony code"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Trophy className="h-3.5 w-3.5 text-[var(--aqi-accent)]" /> Weekly Colony Standings
            </h4>
            <div className="space-y-2">
              {leaderboard.map((row, idx) => (
                <div
                  key={row.name}
                  className={clsx(
                    'flex items-center justify-between rounded-2xl px-4 py-2.5 text-xs',
                    row.isYou
                      ? 'border border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] font-semibold'
                      : 'bg-white/10',
                  )}
                >
                  <span className="text-[var(--text-primary)]">
                    #{idx + 1} {row.name}
                  </span>
                  <span className="text-[var(--aqi-accent)]">
                    {row.points} pts • {row.streak}d
                  </span>
                </div>
              ))}
            </div>

            {/* 3D-Tilt Glass Medal Badges */}
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {badges.map((b) => (
                <GlassCard
                  key={b.title}
                  tilt
                  className={clsx(
                    'p-3 text-center',
                    b.earned ? 'ring-1 ring-[var(--aqi-accent)]/50' : 'opacity-55',
                  )}
                >
                  <Award
                    className={clsx(
                      'mx-auto h-6 w-6',
                      b.earned ? 'text-[var(--aqi-accent)]' : 'text-[var(--text-muted)]',
                    )}
                  />
                  <p className="mt-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
                    {b.title}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">{b.desc}</p>
                </GlassCard>
              ))}
            </div>
          </GlassCard>

          {/* Right Column: Kid Air Hero Missions + Local Helplines */}
          <div className="space-y-5 lg:col-span-6">
            {airHeroMode && (
              <GlassCard refraction className="border border-[var(--aqi-accent)]/40 p-6">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="h-5 w-5 text-[var(--aqi-accent)]" />
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                      Air Hero Kid Missions
                    </h3>
                  </div>
                  <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 text-xs font-bold text-[var(--aqi-badge-text)]">
                    {cleanAirPoints} Hero Stars
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {KID_MISSIONS.map((m) => {
                    const done = completedHeroMissions.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleHeroMission(m.id)}
                        className={clsx(
                          'min-h-[82px] rounded-2xl border p-3 text-left text-xs transition',
                          done
                            ? 'border-emerald-400/50 bg-emerald-500/20'
                            : 'border-white/15 bg-white/10 hover:bg-white/15',
                        )}
                      >
                        <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
                          <span>{m.title}</span>
                          <span className="text-[var(--aqi-accent)]">
                            {done ? '★ Done' : `+${m.pts}`}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{m.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </GlassCard>
            )}

            <GlassCard className="p-6">
              <div className="mb-3 flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-[var(--aqi-accent)]" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Local Pollution Helplines & Authority Numbers
                </h3>
              </div>

              <div className="space-y-2">
                {[...DEFAULT_HELPLINES, ...customHelplines].map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[var(--text-primary)]">{h.name}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">{h.category}</p>
                    </div>
                    <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 font-semibold text-[var(--aqi-badge-text)]">
                      {h.phone}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddHelpline} className="mt-4 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={helplineName}
                  onChange={(e) => setHelplineName(e.target.value)}
                  placeholder="Add city helpline / RWA name"
                  aria-label="Local helpline name"
                  className="min-h-[42px] flex-1 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs text-[var(--text-primary)]"
                />
                <input
                  type="text"
                  value={helplinePhone}
                  onChange={(e) => setHelplinePhone(e.target.value)}
                  placeholder="Phone / Portal"
                  aria-label="Local helpline number"
                  className="min-h-[42px] w-36 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-[var(--aqi-badge-bg)] px-4 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" /> Save
                </button>
              </form>

              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--aqi-accent)]" />
                Community scores and custom helplines store locally without requiring login.
              </p>
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  );
}
