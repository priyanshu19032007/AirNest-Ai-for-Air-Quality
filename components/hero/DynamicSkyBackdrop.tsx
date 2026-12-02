'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { computeSkyState } from '@/lib/skyTime';
import { useAirStore } from '@/store/useAir';
import { useProfileStore } from '@/store/useProfile';

/**
 * Bright, sunlit atmospheric sky dome rendering Sun with volumetric beams + halo,
 * Moon, twinkling Stars, and horizon mist synced to the city's actual clock.
 */
export function DynamicSkyBackdrop() {
  const snapshot = useAirStore((s) => s.snapshot);
  const hourOffset = useAirStore((s) => s.timeMachineHourOffset);
  const theme = useProfileStore((s) => s.theme);

  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const activePoint = snapshot.hourly[hourOffset];
  const activePm25 = activePoint?.pm25 ?? snapshot.current.pm25;

  const sky = useMemo(
    () =>
      computeSkyState({
        utcOffsetSeconds: snapshot.location.utcOffsetSeconds,
        hourOffset,
        pm25: activePm25,
        now: now ?? new Date(0),
      }),
    [snapshot.location.utcOffsetSeconds, hourOffset, activePm25, now],
  );

  const stars = useMemo(
    () =>
      Array.from({ length: 48 }, (_, idx) => ({
        id: idx,
        left: ((idx * 37 + 13) % 96) + 2,
        top: ((idx * 53 + 7) % 55) + 3,
        size: idx % 5 === 0 ? 3 : 2,
        delay: `${(idx % 7) * 0.6}s`,
      })),
    [],
  );

  const smogHazeOpacity = Math.min(0.45, 0.08 + activePm25 / 550);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-20 overflow-hidden"
      style={{
        transform: 'translateZ(0)',
        background:
          theme === 'light' && sky.phase === 'day'
            ? 'linear-gradient(180deg, #568fd1 0%, #86b4e6 34%, #b5d5f2 58%, #6d9ed4 82%, #4877b3 100%)'
            : sky.skyGradient,
      }}
    >
      {/* Twinkling Starfield (night / dawn / dusk) */}
      {sky.starOpacity > 0.03 && (
        <div className="absolute inset-0" style={{ opacity: sky.starOpacity }}>
          {stars.map((s) => (
            <span
              key={s.id}
              className="sky-star absolute rounded-full bg-white"
              style={{
                left: `${s.left}%`,
                top: `${s.top}%`,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: s.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Bright Sun with Volumetric God Rays + Soft Radial Prism Halo (zero Gaussian blur cost) */}
      {sky.sunVisible && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${sky.sunX}%`,
            top: `${sky.sunY}%`,
            opacity: Math.max(0.58, 1 - activePm25 / 600),
          }}
        >
          {/* Volumetric angled light rays */}
          <div
            className="absolute left-1/2 top-1/2 h-[120vmax] w-[120vmax] -translate-x-1/2 -translate-y-1/2 opacity-35"
            style={{
              background:
                'repeating-conic-gradient(from 15deg, rgba(255,255,255,0.14) 0deg 8deg, transparent 8deg 26deg)',
              maskImage: 'radial-gradient(circle, black 0%, transparent 52%)',
              WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 52%)',
            }}
          />

          {/* Soft solar rainbow halo via pure radial gradient */}
          <div
            className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 sm:h-[28rem] sm:w-[28rem]"
            style={{
              background:
                'radial-gradient(circle, transparent 48%, rgba(255,195,120,0.22) 56%, rgba(160,225,255,0.2) 63%, transparent 74%)',
            }}
          />

          {/* Outer warm solar bloom (smooth falloff, no blur filter) */}
          <div
            className="h-64 w-64 rounded-full sm:h-80 sm:w-80"
            style={{
              background:
                sky.phase === 'dawn' || sky.phase === 'dusk'
                  ? 'radial-gradient(circle, rgba(255,220,175,0.8) 0%, rgba(255,145,105,0.28) 46%, transparent 74%)'
                  : 'radial-gradient(circle, rgba(255,255,245,0.88) 0%, rgba(215,238,255,0.36) 44%, transparent 74%)',
            }}
          />

          {/* Crisp bright sun disc */}
          <div
            className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-20 sm:w-20"
            style={{
              background:
                'radial-gradient(circle, #ffffff 0%, #fffbe6 55%, rgba(255,230,170,0.9) 100%)',
              boxShadow: '0 0 60px rgba(255, 255, 255, 0.85)',
            }}
          />

          {/* Subtle optical lens-flare bokeh spot */}
          <div className="absolute left-[58%] top-[78%] h-10 w-10 rounded-full bg-white/15" />
          <div className="absolute left-[63%] top-[92%] h-6 w-6 rounded-full bg-cyan-100/15" />
        </div>
      )}

      {/* Real-Time Moon Arc */}
      {sky.moonVisible && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${sky.moonX}%`,
            top: `${sky.moonY}%`,
            opacity: sky.phase === 'night' ? Math.max(0.55, 1 - activePm25 / 500) : 0.3,
          }}
        >
          <div
            className="h-40 w-40 rounded-full sm:h-52 sm:w-52"
            style={{
              background:
                'radial-gradient(circle, rgba(215,235,255,0.42) 0%, rgba(147,197,253,0.14) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full sm:h-16 sm:w-16"
            style={{
              background:
                'radial-gradient(circle at 35% 35%, #ffffff 0%, #dcebff 60%, #9ab4d6 100%)',
              boxShadow: '0 0 36px rgba(210, 230, 255, 0.68)',
            }}
          >
            <span className="absolute left-3 top-3 h-2.5 w-2.5 rounded-full bg-slate-400/25" />
            <span className="absolute bottom-3 right-3 h-3.5 w-3.5 rounded-full bg-slate-400/20" />
            <span className="absolute right-4 top-5 h-1.5 w-1.5 rounded-full bg-slate-400/25" />
          </div>
        </div>
      )}

      {/* Luminous Atmospheric Horizon Mist Band (smooth linear feathering, zero blur cost) */}
      <div
        className="absolute inset-x-0 top-[36%] h-52"
        style={{
          opacity: sky.phase === 'night' ? 0.14 : 0.56,
          background:
            'linear-gradient(180deg, transparent 0%, rgba(235, 246, 255, 0.3) 48%, rgba(185, 220, 250, 0.14) 82%, transparent 100%)',
        }}
      />

      {/* Soft Feathered Atmospheric Clouds (static cached GPU layer) */}
      <div
        className="sky-cloud-drift absolute inset-x-0 top-[10%] h-52"
        style={{
          opacity: sky.cloudOpacity,
          background:
            'radial-gradient(ellipse 30% 58% at 22% 50%, rgba(255,255,255,0.26), transparent 72%), radial-gradient(ellipse 34% 52% at 62% 45%, rgba(255,255,255,0.22), transparent 72%), radial-gradient(ellipse 26% 48% at 88% 55%, rgba(255,255,255,0.18), transparent 72%)',
        }}
      />

      {/* Gentle Static AQI Accent Tint Veil */}
      <div
        className="absolute inset-0"
        style={{
          opacity: Number((smogHazeOpacity * 0.55).toFixed(2)),
          background: 'radial-gradient(circle at 28% 35%, var(--aqi-glow), transparent 58%)',
        }}
      />
    </div>
  );
}
