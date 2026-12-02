'use client';

import React, { useEffect, useState } from 'react';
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
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useProfileStore } from '@/store/useProfile';
import { useDailyStore } from '@/store/useDaily';
import { GlassCard } from '@/components/ui/GlassCard';
import { DRAFT_UI_LABELS } from '@/lib/i18n';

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
    communityMembers,
    cleanAirPoints,
    airHeroMode,
    completedHeroMissions,
    customHelplines,
    setCommunityGroupCode,
    setCommunityAlias,
    addCommunityMember,
    removeCommunityMember,
    toggleAirHeroMode,
    toggleHeroMission,
    addCustomHelpline,
    removeCustomHelpline,
  } = useProfileStore();
  const streakDays = useDailyStore((s) => s.streak);
  const locale = useProfileStore((s) => s.locale);
  const copy = DRAFT_UI_LABELS[locale];

  const [joinCodeInput, setJoinCodeInput] = useState(communityGroupCode);
  const [familyNameInput, setFamilyNameInput] = useState(communityAlias);
  const [memberName, setMemberName] = useState('');
  const [memberPoints, setMemberPoints] = useState('');
  const [memberStreak, setMemberStreak] = useState('');
  const [helplineName, setHelplineName] = useState('');
  const [helplinePhone, setHelplinePhone] = useState('');
  const [showCommunityDetails, setShowCommunityDetails] = useState(!communityGroupCode);
  const [communityNotice, setCommunityNotice] = useState('');

  useEffect(() => {
    setJoinCodeInput(communityGroupCode);
  }, [communityGroupCode]);

  const hasCommunity = Boolean(communityGroupCode.trim() && communityAlias.trim());
  const leaderboard = [
    ...communityMembers.map((member) => ({ ...member, isYou: false })),
    {
      id: 'you',
      name: `${communityAlias} (You)`,
      points: cleanAirPoints,
      streak: streakDays,
      isYou: true,
    },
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
    const alias = familyNameInput.trim();
    if (!alias) {
      setCommunityNotice('Enter your family or user name before creating a group.');
      return;
    }
    setCommunityAlias(alias);
    const code = `NEST-${Math.floor(100 + Math.random() * 899)}`;
    setCommunityGroupCode(code);
    setJoinCodeInput(code);
    setCommunityNotice('Group created and saved on this device.');
  };

  const handleJoinGroup = () => {
    const alias = familyNameInput.trim();
    if (!alias || !joinCodeInput.trim()) {
      setCommunityNotice('Enter your name and a group code to join.');
      return;
    }
    setCommunityAlias(alias);
    setCommunityGroupCode(joinCodeInput.trim().toUpperCase());
    setCommunityNotice('Group code saved on this device.');
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const name = memberName.trim();
    const points = Number(memberPoints);
    const streak = Number(memberStreak);
    if (
      !name ||
      !memberPoints.trim() ||
      !memberStreak.trim() ||
      !Number.isInteger(points) ||
      points < 0 ||
      !Number.isInteger(streak) ||
      streak < 0
    ) {
      setCommunityNotice('Enter a member name and non-negative whole-number points and streak.');
      return;
    }
    if (name.toLowerCase() === communityAlias.trim().toLowerCase()) {
      setCommunityNotice('Your name is already synced from the daily checklist.');
      return;
    }
    addCommunityMember({ name, points, streak });
    setMemberName('');
    setMemberPoints('');
    setMemberStreak('');
    setCommunityNotice(`${name} added to this device’s group list.`);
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
    <section id="community" className="scroll-reveal py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              {t('eyebrow')}
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {copy.communityTitle}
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

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-5">
          {/* Colony Summary + Weekly Leaderboard */}
          <GlassCard variant="elevated" className={`${cardSurface} p-4 sm:p-5 lg:col-span-6`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Group:{' '}
                  <span className="text-teal-700 dark:text-[var(--aqi-accent)]">
                    {hasCommunity ? communityGroupCode : 'Not set up'}
                  </span>
                </h3>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
                <Flame className="h-4 w-4" /> {streakDays}-day streak
              </span>
            </div>

            {hasCommunity ? (
              <>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                  <Trophy className="h-4 w-4 text-teal-700 dark:text-[var(--aqi-accent)]" />
                  Group Standings
                </h4>
                <div className="space-y-2" data-testid="community-members-list">
                  {leaderboard.map((row, idx) => (
                    <div
                      key={row.id}
                      data-testid={row.isYou ? 'community-own-standing' : undefined}
                      className={clsx(
                        'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm',
                        row.isYou
                          ? 'border-teal-600 bg-white font-semibold text-slate-900 dark:border-[var(--aqi-accent)] dark:bg-slate-800 dark:text-white'
                          : 'border-slate-200 bg-white/80 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
                      )}
                    >
                      <span className="min-w-0 truncate">
                        #{idx + 1} {row.name}
                      </span>
                      <span className="shrink-0 font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                        {row.points} pts · {row.streak}d
                      </span>
                      {!row.isYou && (
                        <button
                          type="button"
                          onClick={() => removeCommunityMember(row.id)}
                          aria-label={`Remove ${row.name} from this device’s group list`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleAddMember}
                  className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.5fr)_minmax(5rem,0.7fr)_minmax(5rem,0.7fr)_auto]"
                >
                  <input
                    value={memberName}
                    onChange={(event) => setMemberName(event.target.value)}
                    aria-label="Group member name"
                    placeholder="Member name"
                    maxLength={60}
                    className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={memberPoints}
                    onChange={(event) => setMemberPoints(event.target.value)}
                    aria-label="Member clean-air points"
                    placeholder="Points"
                    className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={memberStreak}
                    onChange={(event) => setMemberStreak(event.target.value)}
                    aria-label="Member checklist streak"
                    placeholder="Streak"
                    className="min-h-10 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
                  >
                    Add member
                  </button>
                </form>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  Your points and streak update from today’s checklist. Other member details are
                  entered here and saved only on this device; a code alone does not sync across
                  devices.
                </p>
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
                Create a group or enter a code to get started. Your checklist totals will appear
                here automatically.
              </p>
            )}

            <button
              type="button"
              aria-expanded={showCommunityDetails}
              onClick={() => setShowCommunityDetails((v) => !v)}
              className="mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <span>
                {showCommunityDetails ? 'Hide group settings & badges' : 'Create or join a group'}
              </span>
              {showCommunityDetails ? (
                <ChevronUp className="h-5 w-5" />
              ) : (
                <ChevronDown className="h-5 w-5" />
              )}
            </button>

            {showCommunityDetails && (
              <div className="mt-3 space-y-4 border-t border-slate-200 pt-3 dark:border-slate-700">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={familyNameInput}
                    onChange={(e) => setFamilyNameInput(e.target.value)}
                    aria-label="Your family or user name"
                    placeholder="Your family or user name"
                    maxLength={60}
                    className="min-h-10 min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      aria-label="Group code"
                      placeholder="Group code"
                      className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleJoinGroup}
                      className="min-h-10 rounded-xl bg-slate-900 px-3 text-sm font-semibold text-white dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
                    >
                      Join
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateCode}
                      aria-label="Create a new group"
                      className="flex min-h-10 items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <Plus className="h-4 w-4" /> Create
                    </button>
                  </div>
                </div>

                {communityNotice && (
                  <p role="status" className="text-sm text-teal-800 dark:text-teal-200">
                    {communityNotice}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {badges.map((b) => (
                    <div
                      key={b.title}
                      className={clsx(
                        'rounded-xl border p-3 text-center',
                        b.earned
                          ? 'border-teal-600 bg-white text-slate-900 dark:border-[var(--aqi-accent)] dark:bg-slate-800 dark:text-white'
                          : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400',
                      )}
                    >
                      <Award className="mx-auto h-5 w-5 text-teal-700 dark:text-[var(--aqi-accent)]" />
                      <p className="mt-1 text-sm font-semibold">{b.title}</p>
                      <p className="mt-1 text-xs">{b.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </GlassCard>

          {/* Right Column: Kid Air Hero Missions + Local Helplines */}
          <div className="space-y-4 lg:col-span-6">
            {airHeroMode && (
              <GlassCard className={`${cardSurface} p-4 sm:p-5`}>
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

            <GlassCard className={`${cardSurface} p-4 sm:p-5`}>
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

              <form onSubmit={handleAddHelpline} className="mt-3 flex flex-wrap gap-2">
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

              <p className="mt-3 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <ShieldCheck className="h-4 w-4 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <span>Saved privately on your device without requiring login.</span>
              </p>
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  );
}
