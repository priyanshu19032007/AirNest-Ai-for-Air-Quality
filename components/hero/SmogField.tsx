'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAqiTier } from '@/lib/aqiMath';
import { computeSkyState } from '@/lib/skyTime';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface SmogParticlesProps {
  pm25: number;
  usAqi: number;
  windSpeed: number;
  windDirection: number;
  utcOffsetSeconds?: number;
  hourOffset?: number;
}

const MAX_SMOG_PARTICLES = 360;
const STAR_COUNT = 140;

function SmogParticles({ pm25, usAqi, windSpeed, windDirection }: SmogParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const isLowEnd =
    typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 8) <= 4;

  const activeCount = useMemo(() => {
    const base = Math.min(MAX_SMOG_PARTICLES, Math.max(80, Math.round(80 + pm25 * 1.1)));
    return isLowEnd ? Math.min(MAX_SMOG_PARTICLES, Math.round(base * 0.5)) : base;
  }, [pm25, isLowEnd]);

  // Allocate fixed-size TypedArrays ONCE so Three.js BufferAttribute size NEVER changes
  const { positions, seeds } = useMemo(() => {
    const pos = new Float32Array(MAX_SMOG_PARTICLES * 3);
    const s = new Float32Array(MAX_SMOG_PARTICLES);
    for (let i = 0; i < MAX_SMOG_PARTICLES; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 18;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      s[i] = Math.random() * Math.PI * 2;
    }
    return { positions: pos, seeds: s };
  }, []);

  const tier = getAqiTier(usAqi);
  const colorHex =
    tier === 'good'
      ? '#66f5da'
      : tier === 'moderate'
        ? '#f2c94c'
        : tier === 'unhealthy'
          ? '#ff9248'
          : '#ff6482';

  const windRad = (windDirection * Math.PI) / 180;
  const driftX = Math.cos(windRad) * Math.max(0.14, windSpeed * 0.032);
  const driftZ = Math.sin(windRad) * Math.max(0.07, windSpeed * 0.018);

  useFrame((state, delta) => {
    const pts = pointsRef.current;
    if (!pts) return;

    pts.geometry.setDrawRange(0, activeCount);

    const attr = pts.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = state.clock.elapsedTime;
    const clampedDelta = Math.min(delta, 0.05);

    for (let i = 0; i < activeCount; i++) {
      const ix = i * 3;
      arr[ix] += driftX * clampedDelta * 0.85 + Math.sin(t * 0.4 + seeds[i]) * 0.002;
      arr[ix + 1] += Math.cos(t * 0.35 + seeds[i]) * 0.003;
      arr[ix + 2] += driftZ * clampedDelta * 0.5;

      if (arr[ix] > 9) arr[ix] = -9;
      if (arr[ix] < -9) arr[ix] = 9;
      if (arr[ix + 1] > 5) arr[ix + 1] = -5;
      if (arr[ix + 1] < -5) arr[ix + 1] = 5;
      if (arr[ix + 2] > 5) arr[ix + 2] = -5;
      if (arr[ix + 2] < -5) arr[ix + 2] = 5;
    }
    attr.needsUpdate = true;

    const mat = pts.material as THREE.PointsMaterial;
    mat.opacity =
      tier === 'good' ? 0.28 : tier === 'moderate' ? 0.4 : tier === 'unhealthy' ? 0.56 : 0.72;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={MAX_SMOG_PARTICLES}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={tier === 'good' ? 0.05 : 0.08}
        color={colorHex}
        transparent
        opacity={0.48}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

function NightStarsField({ starOpacity }: { starOpacity: number }) {
  const starsRef = useRef<THREE.Points>(null);

  const starPositions = useMemo(() => {
    const arr = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 20;
      arr[i * 3 + 1] = Math.random() * 8 - 1.5;
      arr[i * 3 + 2] = -4 - Math.random() * 4;
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (!starsRef.current) return;
    const mat = starsRef.current.material as THREE.PointsMaterial;
    const twinkle = 0.85 + Math.sin(state.clock.elapsedTime * 1.4) * 0.15;
    mat.opacity = starOpacity * twinkle;
    starsRef.current.rotation.z = state.clock.elapsedTime * 0.004;
  });

  if (starOpacity <= 0.02) return null;

  return (
    <points ref={starsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={STAR_COUNT}
          array={starPositions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.055}
        color="#f8fbff"
        transparent
        opacity={starOpacity}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

export default function SmogField({
  pm25,
  usAqi,
  windSpeed,
  windDirection,
  utcOffsetSeconds,
  hourOffset = 0,
}: SmogParticlesProps) {
  const reducedMotion = useReducedMotion();
  const [now, setNow] = useState(() => new Date());
  const [inView, setInView] = useState(true);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [compactViewport, setCompactViewport] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? window.innerWidth;
      setCompactViewport(w < 768);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const sky = computeSkyState({ utcOffsetSeconds, hourOffset, pm25, now });

  if (reducedMotion) {
    return null;
  }

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden opacity-90"
    >
      <Canvas
        frameloop={inView ? 'always' : 'demand'}
        dpr={compactViewport ? [1, 1] : [1, 1.25]}
        camera={{ position: [0, 0, 7], fov: 55 }}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      >
        <NightStarsField starOpacity={sky.starOpacity} />
        <SmogParticles
          pm25={compactViewport ? pm25 * 0.65 : pm25}
          usAqi={usAqi}
          windSpeed={windSpeed}
          windDirection={windDirection}
        />
      </Canvas>
    </div>
  );
}
