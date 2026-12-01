'use client';

import React, { useState } from 'react';
import {
  AirVent,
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

function statusFill(status: 'clean' | 'moderate' | 'elevated' | 'heavy'): string {
  switch (status) {
    case 'clean':
      return 'rgba(46, 230, 197, 0.28)';
    case 'moderate':
      return 'rgba(242, 201, 76, 0.28)';
    case 'elevated':
      return 'rgba(255, 138, 61, 0.34)';
    case 'heavy':
      return 'rgba(255, 77, 109, 0.38)';
  }
}

function statusStroke(status: 'clean' | 'moderate' | 'elevated' | 'heavy'): string {
  switch (status) {
    case 'clean':
      return '#2ee6c5';
    case 'moderate':
      return '#f2c94c';
    case 'elevated':
      return '#ff8a3d';
    case 'heavy':
      return '#ff4d6d';
  }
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

  const summary = simulateHomeTwin(rooms, snapshot.current.pm25, manualSensorPm25);
  const activeRoom =
    summary.rooms.find((r) => r.id === selectedRoomId) ?? summary.rooms[0];

  const handleApplyCalibration = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(sensorInput);
    if (Number.isFinite(num) && num > 0) {
      setManualSensorPm25(Math.round(num));
    } else {
      setManualSensorPm25(null);
    }
  };

  return (
    <section id="home-twin" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              Room-by-Room Air Flow Model • Estimate
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Home Air Twin
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              Pick your home layout and toggle windows, purifiers, door gaps, or cooking smoke—watch
              each room&apos;s air update live and sync with your Family Dose Meter.
            </p>
          </div>

          {/* Floor Plan Template Switcher */}
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(HOME_TEMPLATES) as HomeTemplateId[]).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => setTemplate(tpl)}
                className={clsx(
                  'min-h-[40px] rounded-full px-3.5 text-xs font-semibold transition',
                  templateId === tpl
                    ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)]'
                    : 'liquid-glass text-[var(--text-secondary)] hover:bg-[var(--glass-bg-hover)]',
                )}
              >
                {HOME_TEMPLATES[tpl].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 2.5D Isometric House Cutaway */}
          <GlassCard variant="elevated" className="p-5 sm:p-6 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--aqi-accent)]">
                <Home className="h-4 w-4" />
                Tap any room to inspect & control
              </span>
              <span className="text-[var(--text-secondary)]">
                Outdoor: <strong>{snapshot.current.pm25} µg/m³</strong> → Indoor Avg:{' '}
                <strong className="text-[var(--aqi-accent)]">
                  {summary.averageIndoorPm25} µg/m³
                </strong>
              </span>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-slate-950/55 p-3">
              <svg
                viewBox="0 0 760 430"
                className="h-auto w-full"
                aria-label="Interactive 2.5D isometric Home Air Twin floor plan showing estimated PM2.5 per room"
              >
                {/* Isometric Outer Shell Slab */}
                <polygon
                  points="32,80 718,80 742,108 742,398 56,398 32,370"
                  fill="rgba(255,255,255,0.03)"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="2"
                />

                {summary.rooms.map((room) => {
                  const selected = room.id === activeRoom.id;
                  const fill = statusFill(room.status);
                  const stroke = statusStroke(room.status);
                  const depth = 16;

                  return (
                    <g
                      key={room.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${room.name}: ${room.estimatedPm25} µg/m³`}
                      onClick={() => setSelectedRoomId(room.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedRoomId(room.id);
                        }
                      }}
                      className="cursor-pointer transition-opacity hover:opacity-95 focus:outline-none"
                    >
                      {/* 2.5D Extruded Side & Bottom Walls */}
                      <polygon
                        points={`${room.x},${room.y + room.h} ${room.x + room.w},${room.y + room.h} ${room.x + room.w + depth},${room.y + room.h + depth} ${room.x + depth},${room.y + room.h + depth}`}
                        fill="rgba(15, 23, 42, 0.72)"
                        stroke={stroke}
                        strokeOpacity={0.55}
                        strokeWidth="1.2"
                      />
                      <polygon
                        points={`${room.x + room.w},${room.y} ${room.x + room.w + depth},${room.y + depth} ${room.x + room.w + depth},${room.y + room.h + depth} ${room.x + room.w},${room.y + room.h}`}
                        fill="rgba(15, 23, 42, 0.56)"
                        stroke={stroke}
                        strokeOpacity={0.55}
                        strokeWidth="1.2"
                      />

                      {/* Glowing Room Floor Plane */}
                      <rect
                        x={room.x}
                        y={room.y}
                        width={room.w}
                        height={room.h}
                        rx="12"
                        fill={fill}
                        stroke={selected ? '#ffffff' : stroke}
                        strokeWidth={selected ? '3' : '1.8'}
                      />

                      <text
                        x={room.x + 14}
                        y={room.y + 28}
                        fill="#ffffff"
                        fontSize="14"
                        fontWeight="700"
                      >
                        {room.name}
                      </text>
                      <text
                        x={room.x + 14}
                        y={room.y + 56}
                        fill={stroke}
                        fontSize="24"
                        fontWeight="800"
                      >
                        {room.estimatedPm25} µg/m³
                      </text>
                      <text
                        x={room.x + 14}
                        y={room.y + 78}
                        fill="rgba(255,255,255,0.75)"
                        fontSize="11"
                      >
                        {room.purifierOn ? 'HEPA ON' : 'No Purifier'} •{' '}
                        {room.windowOpen ? 'Window OPEN' : room.doorSealed ? 'Sealed' : 'Closed'}
                      </text>
                      {(room.cookingActive || room.incenseActive) && (
                        <text
                          x={room.x + 14}
                          y={room.y + 98}
                          fill="#ffb3c1"
                          fontSize="11"
                          fontWeight="700"
                        >
                          ▲ Active Indoor Smoke Source
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Live Room Suggestion Banner */}
            <div className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-[var(--aqi-accent)]/35 bg-[var(--aqi-badge-bg)] px-4 py-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aqi-accent)]" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    Live Twin Recommendation (Model Estimate)
                  </p>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{summary.recommendation}</p>
                </div>
              </div>
              <ExplainWhyPopover
                title="How Room Air Is Estimated"
                explanation="Estimates how fast outside smoke sneaks in through cracks and windows, minus how fast your HEPA purifier cleans the room air (dC/dt = ACH × (P × C_out − C) − (CADR / V) × C + S / V)."
                metric={`${activeRoom.name}: Air leaks ${activeRoom.ach}/hr • Filter power ${activeRoom.effectiveCadrM3h} m³/h • Room size ${activeRoom.volumeM3} m³`}
              />
            </div>
          </GlassCard>

          {/* Right Column: Instant What-If Controls + Optional Sensor Calibration */}
          <div className="space-y-5 lg:col-span-5">
            <GlassCard refraction className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--aqi-accent)]">
                    What-If Controls
                  </p>
                  <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                    {activeRoom.name}
                  </h3>
                </div>
                <span className="rounded-full bg-[var(--aqi-badge-bg)] px-3 py-1 text-sm font-bold text-[var(--aqi-badge-text)]">
                  {activeRoom.estimatedPm25} µg/m³
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => toggleRoomControl(activeRoom.id, 'windowOpen')}
                  className={clsx(
                    'flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 font-medium transition',
                    !activeRoom.windowOpen
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-white'
                      : 'border-amber-400/40 bg-amber-500/20 text-amber-100',
                  )}
                >
                  <Wind className="h-4 w-4 shrink-0" />
                  <span>{activeRoom.windowOpen ? 'Window OPEN' : 'Window Closed'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleRoomControl(activeRoom.id, 'doorSealed')}
                  className={clsx(
                    'flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 font-medium transition',
                    activeRoom.doorSealed
                      ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-white'
                      : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                  )}
                >
                  <DoorClosed className="h-4 w-4 shrink-0" />
                  <span>{activeRoom.doorSealed ? 'Gaps Sealed' : 'Seal Door Gaps'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleRoomControl(activeRoom.id, 'purifierOn')}
                  className={clsx(
                    'flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 font-medium transition',
                    activeRoom.purifierOn
                      ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-white'
                      : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                  )}
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>{activeRoom.purifierOn ? 'Purifier ON' : 'Purifier OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleRoomControl(activeRoom.id, 'acRecirculating')}
                  className={clsx(
                    'flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 font-medium transition',
                    activeRoom.acRecirculating
                      ? 'border-[var(--aqi-accent)] bg-[var(--aqi-badge-bg)] text-white'
                      : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                  )}
                >
                  <AirVent className="h-4 w-4 shrink-0" />
                  <span>{activeRoom.acRecirculating ? 'AC Recirculate' : 'AC Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleRoomControl(activeRoom.id, 'cookingActive')}
                  className={clsx(
                    'flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 font-medium transition',
                    activeRoom.cookingActive
                      ? 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                      : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                  )}
                >
                  <Flame className="h-4 w-4 shrink-0" />
                  <span>{activeRoom.cookingActive ? 'Cooking Active' : 'No Cooking'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleRoomControl(activeRoom.id, 'incenseActive')}
                  className={clsx(
                    'flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 font-medium transition',
                    activeRoom.incenseActive
                      ? 'border-rose-400/60 bg-rose-500/25 text-rose-100'
                      : 'border-white/15 bg-white/5 text-[var(--text-secondary)]',
                  )}
                >
                  <Flame className="h-4 w-4 shrink-0" />
                  <span>{activeRoom.incenseActive ? 'Incense/Coil ON' : 'Zero Smoke'}</span>
                </button>
              </div>

              {activeRoom.purifierOn && (
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">Purifier / CR-Box CADR</span>
                    <strong className="text-[var(--aqi-accent)]">
                      {activeRoom.purifierCadrM3h} m³/h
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
                    className="h-2 w-full cursor-pointer accent-[var(--aqi-accent)]"
                  />
                </div>
              )}

              <p className="mt-4 text-[11px] text-[var(--text-muted)]">
                Estimated settled room PM2.5: ~{activeRoom.steadyStatePm25} µg/m³.
              </p>
            </GlassCard>

            {/* Optional Real Indoor Sensor Calibration */}
            <GlassCard className="p-5">
              <div className="mb-2 flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[var(--aqi-accent)]" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Match With a Real Room Sensor (Optional)
                </h3>
              </div>
              <p className="mb-3 text-xs text-[var(--text-secondary)]">
                Have a PM2.5 meter at home? Type its reading here to tune all rooms automatically.
              </p>

              <form onSubmit={handleApplyCalibration} className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={sensorInput}
                  onChange={(e) => setSensorInput(e.target.value)}
                  placeholder="e.g. 42 µg/m³"
                  aria-label="Manual indoor PM2.5 calibration reading"
                  className="min-h-[42px] flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-full bg-[var(--aqi-badge-bg)] px-4 text-xs font-semibold text-[var(--aqi-badge-text)]"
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
                    className="min-h-[42px] rounded-full bg-white/10 px-3 text-xs text-[var(--text-muted)]"
                  >
                    Reset
                  </button>
                )}
              </form>
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  );
}
