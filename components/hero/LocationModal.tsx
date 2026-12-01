'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass, Loader2, MapPin, Search, ShieldAlert, X } from 'lucide-react';
import type { AreaType, GeocodeResult } from '@/lib/schema';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useAirStore } from '@/store/useAir';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';

const PRESET_PLACES: Array<{
  name: string;
  country: string;
  tag: string;
  areaType: AreaType;
  lat: number;
  lon: number;
}> = [
  { name: 'New Delhi', country: 'India', tag: 'Metro City', areaType: 'city', lat: 28.6139, lon: 77.209 },
  { name: 'Mumbai', country: 'India', tag: 'Metro City', areaType: 'city', lat: 19.076, lon: 72.8777 },
  { name: 'Bengaluru', country: 'India', tag: 'Metro City', areaType: 'city', lat: 12.9716, lon: 77.5946 },
  { name: 'Bhiwadi', country: 'India', tag: 'Industrial Town', areaType: 'town', lat: 28.2096, lon: 76.8606 },
  { name: 'Barabanki', country: 'India', tag: 'District Town', areaType: 'town', lat: 26.9255, lon: 81.1903 },
  { name: 'Sitalwadi', country: 'India', tag: 'Village / Gaon', areaType: 'village', lat: 21.2535, lon: 79.0512 },
];

export function LocationModal() {
  const open = useAirStore((s) => s.locationModalOpen);
  const setOpen = useAirStore((s) => s.setLocationModalOpen);
  const fetchAirByCoords = useAirStore((s) => s.fetchAirByCoords);
  const detectLiveLocation = useAirStore((s) => s.detectLiveLocation);
  const enableDemoMode = useAirStore((s) => s.enableDemoMode);
  const setAreaType = useProfileStore((s) => s.setAreaType);

  const { status, errorMsg, requestPosition } = useGeolocation();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<GeocodeResult[]>([]);

  // Live debounced search for cities, towns, villages (gaon), and 6-digit PIN codes
  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/air?q=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        setResults(json.results ?? []);
        setHasSearched(true);
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setHasSearched(true);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/air?q=${encodeURIComponent(query.trim())}`);
      const json = await res.json();
      setResults(json.results ?? []);
      setHasSearched(true);
    } catch {
      setResults([]);
      setHasSearched(true);
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    const pos = await requestPosition();
    if (pos) {
      await fetchAirByCoords(pos.lat, pos.lon, undefined, '', true, true);
      setOpen(false);
    } else {
      await detectLiveLocation(false);
      setOpen(false);
    }
  };

  const handleSelectPlace = async (
    lat: number,
    lon: number,
    name: string,
    country = '',
    placeType?: string,
  ) => {
    if (placeType) {
      const lower = placeType.toLowerCase();
      if (lower.includes('village') || lower.includes('gaon')) setAreaType('village');
      else if (lower.includes('town')) setAreaType('town');
      else setAreaType('city');
    }
    await fetchAirByCoords(lat, lon, name, country, true, true);
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Choose Location"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-full max-w-lg"
          >
            <GlassCard variant="elevated" refraction className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-[var(--aqi-accent)]" />
                  <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                    Select City, Town, or Village (Gaon)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close location modal"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white/10 text-[var(--text-secondary)] hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mb-4 text-xs text-[var(--text-secondary)]">
                Supports every metro city, district town, tehsil, and village (gaon) via Open-Meteo
                + OpenStreetMap. Coordinates stay on your device.
              </p>

              <div className="mb-4 flex flex-wrap gap-2">
                <MagneticButton
                  type="button"
                  size="sm"
                  onClick={handleUseCurrentLocation}
                  disabled={status === 'requesting'}
                >
                  {status === 'requesting' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Compass className="h-4 w-4" />
                  )}
                  <span>Use GPS Location</span>
                </MagneticButton>

                <MagneticButton
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    enableDemoMode();
                    setOpen(false);
                  }}
                >
                  <ShieldAlert className="h-4 w-4 text-rose-400" />
                  <span>Demo: Delhi Winter (AQI 380)</span>
                </MagneticButton>
              </div>

              {errorMsg && (
                <p className="mb-3 rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
                  {errorMsg} Search any city, town, or village below instead.
                </p>
              )}

              <form onSubmit={handleSearch} className="mb-4 flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="City, town, gaon, ya 6-digit PIN code (e.g. 225001)..."
                    aria-label="Search city, town, village, or PIN code"
                    className="min-h-[44px] w-full rounded-full border border-white/20 bg-white/10 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--aqi-accent)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="min-h-[44px] rounded-full bg-[var(--aqi-badge-bg)] px-5 text-sm font-semibold text-[var(--text-primary)] hover:brightness-110"
                >
                  {searching ? '...' : 'Search'}
                </button>
              </form>

              {searching && (
                <p className="mb-3 flex items-center gap-2 text-xs text-[var(--aqi-accent)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Searching cities, towns, villages & PIN codes...</span>
                </p>
              )}

              {!searching && hasSearched && results.length === 0 && query.trim().length >= 2 && (
                <p className="mb-4 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                  No exact match for <strong>&ldquo;{query.trim()}&rdquo;</strong>. Try adding
                  district/state (e.g. <em>&ldquo;Sitalwadi, Maharashtra&rdquo;</em>) or enter your{' '}
                  <strong>6-digit PIN code</strong> (e.g. <code>225001</code>) or use{' '}
                  <strong>Use GPS Location</strong>.
                </p>
              )}

              {results.length > 0 && (
                <div className="mb-4 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {results.map((r) => (
                    <button
                      key={`${r.id}-${r.latitude}`}
                      type="button"
                      onClick={() =>
                        handleSelectPlace(
                          r.latitude,
                          r.longitude,
                          r.name,
                          r.country,
                          r.placeType,
                        )
                      }
                      className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-left text-sm transition hover:bg-white/20"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--text-primary)]">{r.name}</span>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {[r.district, r.admin1, r.country].filter(Boolean).join(', ')}
                        </p>
                      </div>
                      {r.placeType && (
                        <span className="shrink-0 rounded-full bg-[var(--aqi-badge-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--aqi-badge-text)]">
                          {r.placeType}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Quick Cities, Towns & Villages
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PRESET_PLACES.map((place) => (
                  <button
                    key={place.name}
                    type="button"
                    onClick={() =>
                      handleSelectPlace(
                        place.lat,
                        place.lon,
                        place.name,
                        place.country,
                        place.areaType,
                      )
                    }
                    className="min-h-[48px] rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left text-xs font-medium text-[var(--text-secondary)] transition hover:bg-white/15 hover:text-[var(--text-primary)]"
                  >
                    <div className="text-[var(--text-primary)]">{place.name}</div>
                    <div className="text-[10px] text-[var(--aqi-accent)]">{place.tag}</div>
                  </button>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
