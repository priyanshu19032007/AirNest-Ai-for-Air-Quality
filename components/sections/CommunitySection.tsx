'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import {
  Award,
  ChevronDown,
  ChevronUp,
  Flame,
  Gamepad2,
  PhoneCall,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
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
  {
    id: 'cpcb',
    name: 'CPCB Air Pollution Complaint Helpline',
    phone: '1800-11-0031',
    category: 'Central Pollution Control Board · Air quality complaints',
    isCustom: false,
  },
  {
    id: 'emergency',
    name: 'National Medical Emergency',
    phone: '112 / 108',
    category: 'Health Crisis',
    isCustom: false,
  },
  {
    id: 'civic',
    name: 'Municipal Waste / Leaf Burn Helpline',
    phone: '311 / Local RWA',
    category: 'Open Burning',
    isCustom: false,
  },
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
    removeCustomHelpline,
  } = useProfileStore();

  const [joinCodeInput, setJoinCodeInput] = useState(communityGroupCode);
  const [helplineName, setHelplineName] = useState('');
  const [helplinePhone, setHelplinePhone] = useState('');
  const [showCommunityDetails, setShowCommunityDetails] = useState(false);

  const leaderboard = [
    { name: 'Sharma Family · Block C-42', points: 420, streak: 9 },
    { name: 'Sunrise RWA Wing B', points: 365, streak: 7 },
    { name: `${communityAlias} (You)`, points: cleanAirPoints, streak: streakDays, isYou: true },
    { name: 'Iyer Family', points: 115, streak: 3 },
  ].sort((a, b) => b.points - a.points);

  const badges = [
    {
      title: 'Inversion Shield',
      earned: cleanAirPoints >= 100,
      desc: 'Timed ventilation & indoor barriers',
    },
    {
      title: 'Zero-Burn Guardian',
      earned: cleanAirPoints >= 180,
      desc: 'Committed to smoke-free swaps',
    },
    {
      title: 'Colony Catalyst',
      earned: streakDays >= 4,
      desc: '4+ day protection streak',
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
      isCustom: true,
    });
    setHelplineName('');
    setHelplinePhone('');
  };

  const handleRemoveHelpline = (id: string) => {
    removeCustomHelpline(id);
  };

  const allHelplines = [
    ...DEFAULT_HELPLINES.map((h) => ({ ...h, isCustom: false })),
    ...customHelplines.map((h) => ({ ...h, isCustom: true })),
  ];

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="community" className="scroll-reveal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {t('title')}
            </h2>
            <p className="mt-2 max-w-2xl text-base text-[var(--text-secondary)]">{t('subtitle')}</p>
          </div>

          {/* Large Accessible Kid Air Hero Switch (Desktop & Mobile) */}
          <button
            type="button"
            role="switch"
            aria-checked={airHeroMode}
            onClick={toggleAirHeroMode}
            className="inline-flex min-h-[52px] items-center gap-3 rounded-full border border-slate-300 bg-slate-50 px-5 py-2.5 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Gamepad2 className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
            <span>Kid Air Hero: {airHeroMode ? 'ON' : 'OFF'}</span>
            <span
              aria-hidden="true"
              className={clsx(
                'relative inline-flex h-10 w-16 shrink-0 items-center rounded-full p-1 transition-colors',
                airHeroMode ? 'bg-teal-600 dark:bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700',
              )}
            >
              <span
                className={clsx(
                  'inline-block h-8 w-8 rounded-full bg-white shadow transition-transform',
                  airHeroMode ? 'translate-x-6' : 'translate-x-0',
                )}
              />
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Colony Summary + Weekly Leaderboard */}
          <GlassCard variant="elevated" className={`${cardSurface} p-6 sm:p-8 lg:col-span-6`}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Group:{' '}
                  <span className="text-teal-700 dark:text-[var(--aqi-accent)]">
                    {communityGroupCode}
                  </span>
                </h3>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1.5 text-base font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                <Flame className="h-4 w-4" /> {streakDays}-day streak
              </span>
            </div>

            <h4 className="mb-3 flex items-center gap-2 text-base font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              <Trophy className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" /> Weekly
              Standings
            </h4>
            <div className="space-y-2.5">
              {leaderboard.map((row, idx) => (
                <div
                  key={row.name}
                  className={clsx(
                    'flex items-center justify-between rounded-2xl border px-4 py-3 text-base',
                    row.isYou
                      ? 'border-teal-600 bg-white font-semibold text-slate-900 dark:border-[var(--aqi-accent)] dark:bg-slate-800 dark:text-white'
                      : 'border-slate-200 bg-white/80 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
                  )}
                >
                  <span>
                    #{idx + 1} {row.name}
                  </span>
                  <span className="font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                    {row.points} pts • {row.streak}d
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              aria-expanded={showCommunityDetails}
              onClick={() => setShowCommunityDetails((v) => !v)}
              className="mt-5 flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <span>
                {showCommunityDetails
                  ? 'Hide Code Editor & Badges'
                  : 'Edit Group Code & View Badges'}
              </span>
              {showCommunityDetails ? (
                <ChevronUp className="h-5 w-5" />
              ) : (
                <ChevronDown className="h-5 w-5" />
              )}
            </button>

            {showCommunityDetails && (
              <div className="mt-5 space-y-5 border-t border-slate-200 pt-5 dark:border-slate-700">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={communityAlias}
                    onChange={(e) => setCommunityAlias(e.target.value)}
                    aria-label="Anonymous family display alias"
                    placeholder="Family / Flat alias"
                    className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      aria-label="Colony challenge code"
                      className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setCommunityGroupCode(joinCodeInput || 'GREEN-NEST-108')}
                      className="min-h-[48px] rounded-xl bg-slate-900 px-4 text-base font-semibold text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
                    >
                      Join
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateCode}
                      aria-label="Generate new colony code"
                      className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {badges.map((b) => (
                    <div
                      key={b.title}
                      className={clsx(
                        'rounded-2xl border p-4 text-center',
                        b.earned
                          ? 'border-teal-600 bg-white text-slate-900 dark:border-[var(--aqi-accent)] dark:bg-slate-800 dark:text-white'
                          : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400',
                      )}
                    >
                      <Award className="mx-auto h-6 w-6 text-teal-700 dark:text-[var(--aqi-accent)]" />
                      <p className="mt-2 text-base font-semibold">{b.title}</p>
                      <p className="mt-1 text-sm">{b.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </GlassCard>

          {/* Right Column: Kid Air Hero Missions + Local Helplines */}
          <div className="space-y-6 lg:col-span-6">
            {airHeroMode && (
              <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                    <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                      Air Hero Kid Missions
                    </h3>
                  </div>
                  <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3.5 py-1.5 text-base font-bold text-[var(--aqi-badge-text)]">
                    {cleanAirPoints} Stars
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {KID_MISSIONS.map((m) => {
                    const done = completedHeroMissions.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleHeroMission(m.id)}
                        className={clsx(
                          'min-h-[88px] rounded-2xl border p-4 text-left text-base transition',
                          done
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400/60 dark:bg-emerald-950/60 dark:text-emerald-100'
                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100',
                        )}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>{m.title}</span>
                          <span className="text-teal-700 dark:text-[var(--aqi-accent)]">
                            {done ? '★ Done' : `+${m.pts}`}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{m.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </GlassCard>
            )}

            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <div className="mb-4 flex items-center gap-2">
                <PhoneCall className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Pollution Helplines
                </h3>
              </div>

              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {allHelplines.map((h) => (
                    <motion.div
                      key={h.id}
                      layout
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: 'hidden' }}
                      transition={{ duration: 0.22 }}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base dark:border-slate-700 dark:bg-slate-800/80"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{h.name}</p>
                        <p className="text-sm text-slate-700 dark:text-slate-300">{h.category}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {h.id === 'cpcb' ? (
                          <a
                            href="tel:1800110031"
                            className="rounded-full bg-[var(--aqi-badge-bg)] px-3.5 py-1.5 text-base font-semibold text-[var(--aqi-badge-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                          >
                            {h.phone}
                          </a>
                        ) : (
                          <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3.5 py-1.5 text-base font-semibold text-[var(--aqi-badge-text)]">
                            {h.phone}
                          </span>
                        )}
                        {h.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleRemoveHelpline(h.id)}
                            aria-label={`Remove helpline ${h.name}`}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              <form onSubmit={handleAddHelpline} className="mt-5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={helplineName}
                  onChange={(e) => setHelplineName(e.target.value)}
                  placeholder="Add city helpline / RWA"
                  aria-label="Local helpline name"
                  className="min-h-[48px] min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="text"
                  value={helplinePhone}
                  onChange={(e) => setHelplinePhone(e.target.value)}
                  placeholder="Number"
                  aria-label="Local helpline number"
                  className="min-h-[48px] w-36 rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-slate-900 px-5 text-base font-semibold text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
                >
                  <Plus className="h-4 w-4" /> Save
                </button>
              </form>

              <p className="mt-4 flex items-center gap-2 text-base text-slate-700 dark:text-slate-300">
                <ShieldCheck className="h-5 w-5 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <span>Saved privately on your device without requiring login.</span>
              </p>
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  );
}
