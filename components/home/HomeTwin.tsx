'use client';

import React, { useState } from 'react';
import {
  AirVent,
  ChevronDown,
  ChevronUp,
  DoorClosed,
  Flame,
  Home,
  Sliders,
  Sparkles,
  Wind,
} from 'lucide-react';
import { clsx } from 'clsx';
import { HOME_TEMPLATES, simulateHomeTwin, type HomeTemplateId } from '@/lib/homeTwin';
import { useAirStore } from '@/store/useAir';
import { useHomeStore } from '@/store/useHome';
import { GlassCard } from '@/components/ui/GlassCard';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';

function trafficLightColor(status: 'clean' | 'moderate' | 'elevated' | 'heavy'): {
  dotClass: string;
  hex: string;
  fill: string;
  label: string;
} {
  switch (status) {
    case 'clean':
      return {
        dotClass: 'bg-emerald-500',
        hex: '#10b981',
        fill: 'rgba(16, 185, 129, 0.22)',
        label: 'Safe',
      };
    case 'moderate':
      return {
        dotClass: 'bg-amber-400',
        hex: '#f59e0b',
        fill: 'rgba(245, 158, 11, 0.22)',
        label: 'Moderate',
      };
    case 'elevated':
    case 'heavy':
      return {
        dotClass: 'bg-rose-500',
        hex: '#ef4444',
        fill: 'rgba(239, 68, 68, 0.24)',
        label: 'High',
      };
  }
}

interface HomeToggleSwitchProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  icon: React.ComponentType<{ className?: string }>;
  dangerWhenOn?: boolean;
}

function HomeToggleSwitch({
  label,
  checked,
  onToggle,
  icon: Icon,
  dangerWhenOn = false,
}: HomeToggleSwitchProps) {
  const activeBg = dangerWhenOn ? 'bg-rose-600' : 'bg-teal-600 dark:bg-emerald-500';
  const inactiveBg = 'bg-slate-300 dark:bg-slate-700';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-[56px] w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] dark:border-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-800"
    >
      <span className="flex items-center gap-3 text-base font-semibold text-slate-800 dark:text-slate-100">
        <Icon className="h-5 w-5 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
        <span>
          {label}:{' '}
          <span
            className={clsx(
              'font-bold',
              checked
                ? dangerWhenOn
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-teal-700 dark:text-emerald-300'
                : 'text-slate-600 dark:text-slate-400',
            )}
          >
            {checked ? 'ON' : 'OFF'}
          </span>
        </span>
      </span>

      {/* Accessible min 44x44px tap-target pill toggle switch on mobile & desktop */}
      <span
        aria-hidden="true"
        className={clsx(
          'relative inline-flex h-11 w-[72px] shrink-0 items-center rounded-full p-1 transition-colors',
          checked ? activeBg : inactiveBg,
        )}
      >
        <span
          className={clsx(
            'inline-block h-9 w-9 rounded-full bg-white shadow-md transition-transform duration-200',
            checked ? 'translate-x-7' : 'translate-x-0',
          )}
        />
      </span>
    </button>
  );
}

export function HomeTwin() {
  const snapshot = useAirStore((s) => s.snapshot);
  const {
    templateId,
    rooms,
    selectedRoomId,
    manualSensorPm25,
    setTemplate,
    setSelectedRoomId,
    updateRoom,
    toggleRoomControl,
    setManualSensorPm25,
  } = useHomeStore();

  const [sensorInput, setSensorInput] = useState(
    manualSensorPm25 !== null ? String(manualSensorPm25) : '',
  );
  const [showAdvancedTwin, setShowAdvancedTwin] = useState(false);

  const summary = simulateHomeTwin(rooms, snapshot.current.pm25, manualSensorPm25);
  const activeRoom = summary.rooms.find((r) => r.id === selectedRoomId) ?? summary.rooms[0];

  const handleApplyCalibration = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(sensorInput);
    if (Number.isFinite(num) && num > 0) {
      setManualSensorPm25(Math.round(num));
    } else {
      setManualSensorPm25(null);
    }
  };

  const outdoorRounded = Math.round(snapshot.current.pm25);
  const indoorAvgRounded = Math.round(summary.averageIndoorPm25);
  const activeRoomRounded = Math.round(activeRoom.estimatedPm25);
  const steadyRoomRounded = Math.round(activeRoom.steadyStatePm25);

  const cardSurface =
    'border border-slate-200/90 bg-slate-50/95 text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100';

  return (
    <section id="home-twin" className="scroll-reveal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-base font-semibold uppercase tracking-wide text-[var(--aqi-accent)]">
              Room Air Monitor
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Home Air Twin
            </h2>
            <p className="mt-2 max-w-2xl text-base text-[var(--text-secondary)]">
              Tap a room to check its status and toggle switches below.
            </p>
          </div>

          {/* Floor Plan Template Switcher */}
          <div className="flex flex-wrap gap-2">
            {(Object.keys(HOME_TEMPLATES) as HomeTemplateId[]).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => setTemplate(tpl)}
                className={clsx(
                  'min-h-[44px] rounded-full px-4 text-base font-semibold transition',
                  templateId === tpl
                    ? 'bg-slate-900 text-white ring-2 ring-[var(--aqi-accent)] dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--text-primary)]'
                    : 'border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
                )}
              >
                {HOME_TEMPLATES[tpl].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left: Visual Floor Plan + Traffic-Light Room Pills */}
          <GlassCard variant="elevated" className={`${cardSurface} p-6 sm:p-8 lg:col-span-7`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2 font-semibold text-teal-800 dark:text-[var(--aqi-accent)]">
                <Home className="h-5 w-5" />
                <span>Tap a room</span>
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Outdoor ~{outdoorRounded} → Indoor ~{indoorAvgRounded} µg/m³
              </span>
            </div>

            {/* Traffic-Light Room Selector Pills (Green/Yellow/Red dots) */}
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {summary.rooms.map((room) => {
                const light = trafficLightColor(room.status);
                const selected = room.id === activeRoom.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    aria-pressed={selected}
                    className={clsx(
                      'flex min-h-[48px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-base font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]',
                      selected
                        ? 'border-slate-900 bg-white text-slate-900 shadow-sm dark:border-[var(--aqi-accent)] dark:bg-slate-800 dark:text-white'
                        : 'border-slate-200 bg-white/80 text-slate-800 hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800',
                    )}
                  >
                    <span
                      className={clsx('h-3.5 w-3.5 shrink-0 rounded-full', light.dotClass)}
                      aria-label={light.label}
                    />
                    <span className="truncate">{room.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-700/60 bg-slate-950 p-3">
              <svg
                viewBox="0 0 760 430"
                className="h-auto w-full"
                aria-label="Interactive Home Air Twin floor plan with traffic-light room air status"
              >
                <polygon
                  points="32,80 718,80 742,108 742,398 56,398 32,370"
                  fill="rgba(255,255,255,0.03)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="2"
                />

                {summary.rooms.map((room) => {
                  const selected = room.id === activeRoom.id;
                  const light = trafficLightColor(room.status);
                  const depth = 16;

                  return (
                    <g
                      key={room.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${room.name}: ~${Math.round(room.estimatedPm25)} µg/m³ (${light.label})`}
                      onClick={() => setSelectedRoomId(room.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedRoomId(room.id);
                        }
                      }}
                      className="cursor-pointer transition-opacity hover:opacity-95 focus:outline-none"
                    >
                      <polygon
                        points={`${room.x},${room.y + room.h} ${room.x + room.w},${room.y + room.h} ${room.x + room.w + depth},${room.y + room.h + depth} ${room.x + depth},${room.y + room.h + depth}`}
                        fill="rgba(15, 23, 42, 0.72)"
                        stroke={light.hex}
                        strokeOpacity={0.55}
                        strokeWidth="1.2"
                      />
                      <polygon
                        points={`${room.x + room.w},${room.y} ${room.x + room.w + depth},${room.y + depth} ${room.x + room.w + depth},${room.y + room.h + depth} ${room.x + room.w},${room.y + room.h}`}
                        fill="rgba(15, 23, 42, 0.56)"
                        stroke={light.hex}
                        strokeOpacity={0.55}
                        strokeWidth="1.2"
                      />

                      <rect
                        x={room.x}
                        y={room.y}
                        width={room.w}
                        height={room.h}
                        rx="12"
                        fill={light.fill}
                        stroke={selected ? '#ffffff' : light.hex}
                        strokeWidth={selected ? '3' : '1.8'}
                      />

                      {/* Traffic-light indicator dot beside room name */}
                      <circle cx={room.x + 22} cy={room.y + 24} r="7" fill={light.hex} />
                      <text
                        x={room.x + 36}
                        y={room.y + 29}
                        fill="#ffffff"
                        fontSize="15"
                        fontWeight="700"
                      >
                        {room.name}
                      </text>
                      <text
                        x={room.x + 14}
                        y={room.y + 62}
                        fill={light.hex}
                        fontSize="24"
                        fontWeight="800"
                      >
                        ~{Math.round(room.estimatedPm25)} µg/m³
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Actionable Summary Banner with Hidden Math Tooltip */}
            <div className="mt-5 flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-base dark:border-slate-700 dark:bg-slate-800/80">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-1 h-5 w-5 shrink-0 text-teal-700 dark:text-[var(--aqi-accent)]" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Top Room Action</p>
                  <p className="mt-1 text-slate-700 dark:text-slate-200">
                    {summary.recommendation}
                  </p>
                </div>
              </div>
              <ExplainWhyPopover
                title="How Room Air Is Estimated"
                explanation="Estimates how fast outside air enters minus purifier cleaning speed."
                metric={`${activeRoom.name}: ~${activeRoom.effectiveCadrM3h} m³/h filter • ~${activeRoom.volumeM3} m³ room`}
              />
            </div>
          </GlassCard>

          {/* Right Column: Large Accessible Toggle Switches (Desktop + Mobile) */}
          <div className="space-y-6 lg:col-span-5">
            <GlassCard className={`${cardSurface} p-6 sm:p-8`}>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={clsx(
                      'h-4 w-4 shrink-0 rounded-full',
                      trafficLightColor(activeRoom.status).dotClass,
                    )}
                    aria-hidden="true"
                  />
                  <h3 className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {activeRoom.name}
                  </h3>
                </div>
                <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3.5 py-1.5 text-base font-bold text-[var(--aqi-badge-text)]">
                  ~{activeRoomRounded} µg/m³
                </span>
              </div>

              <div className="space-y-3">
                <HomeToggleSwitch
                  label="Purifier"
                  checked={activeRoom.purifierOn}
                  onToggle={() => toggleRoomControl(activeRoom.id, 'purifierOn')}
                  icon={Sparkles}
                />
                <HomeToggleSwitch
                  label="Windows Open"
                  checked={activeRoom.windowOpen}
                  onToggle={() => toggleRoomControl(activeRoom.id, 'windowOpen')}
                  icon={Wind}
                />
                <HomeToggleSwitch
                  label="Door Gaps Sealed"
                  checked={activeRoom.doorSealed}
                  onToggle={() => toggleRoomControl(activeRoom.id, 'doorSealed')}
                  icon={DoorClosed}
                />
                <HomeToggleSwitch
                  label="AC Recirculate"
                  checked={activeRoom.acRecirculating}
                  onToggle={() => toggleRoomControl(activeRoom.id, 'acRecirculating')}
                  icon={AirVent}
                />
                <HomeToggleSwitch
                  label="Cooking Smoke"
                  checked={activeRoom.cookingActive}
                  onToggle={() => toggleRoomControl(activeRoom.id, 'cookingActive')}
                  icon={Flame}
                  dangerWhenOn
                />
              </div>

              <button
                type="button"
                aria-expanded={showAdvancedTwin}
                onClick={() => setShowAdvancedTwin((v) => !v)}
                className="mt-5 flex min-h-[48px] w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <span className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-teal-700 dark:text-[var(--aqi-accent)]" />
                  <span>{showAdvancedTwin ? 'Hide Sensor & Fine Controls' : 'Show Details & Sensor'}</span>
                </span>
                {showAdvancedTwin ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </button>

              {showAdvancedTwin && (
                <div className="mt-5 space-y-5 border-t border-slate-200 pt-5 dark:border-slate-700">
                  <HomeToggleSwitch
                    label="Incense / Coil Smoke"
                    checked={activeRoom.incenseActive}
                    onToggle={() => toggleRoomControl(activeRoom.id, 'incenseActive')}
                    icon={Flame}
                    dangerWhenOn
                  />

                  {activeRoom.purifierOn && (
                    <div>
                      <div className="mb-2 flex justify-between text-base">
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          Purifier Strength (CADR)
                        </span>
                        <strong className="text-slate-900 dark:text-white">
                          ~{Math.round(activeRoom.purifierCadrM3h)} m³/h
                        </strong>
                      </div>
                      <input
                        type="range"
                        min={120}
                        max={520}
                        step={20}
                        value={activeRoom.purifierCadrM3h}
                        aria-label="Room purifier CADR"
                        onChange={(e) =>
                          updateRoom(activeRoom.id, { purifierCadrM3h: Number(e.target.value) })
                        }
                        className="h-3 w-full cursor-pointer accent-teal-600 dark:accent-[var(--aqi-accent)]"
                      />
                    </div>
                  )}

                  <form onSubmit={handleApplyCalibration} className="space-y-3">
                    <label
                      htmlFor="room-sensor-input"
                      className="block text-base font-medium text-slate-700 dark:text-slate-200"
                    >
                      Calibrate With Real Room Meter (Optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="room-sensor-input"
                        type="number"
                        min={1}
                        max={999}
                        value={sensorInput}
                        onChange={(e) => setSensorInput(e.target.value)}
                        placeholder="e.g. 42"
                        aria-label="Manual indoor PM2.5 calibration reading"
                        className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        type="submit"
                        className="min-h-[48px] rounded-xl bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 dark:bg-[var(--aqi-badge-bg)] dark:text-[var(--aqi-badge-text)]"
                      >
                        Apply
                      </button>
                      {manualSensorPm25 !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setSensorInput('');
                            setManualSensorPm25(null);
                          }}
                          className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base font-medium text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </form>

                  <p className="text-base text-slate-700 dark:text-slate-300">
                    Steady-state room estimate: ~{steadyRoomRounded} µg/m³.
                  </p>
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  );
}
