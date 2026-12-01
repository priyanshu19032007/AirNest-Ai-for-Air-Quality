'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Camera,
  Check,
  Copy,
  FileText,
  Loader2,
  Lock,
  MapPin,
  MapPinned,
  Navigation,
  Search,
  Send,
  ZoomIn,
} from 'lucide-react';
import { clsx } from 'clsx';
import type { GeocodeResult } from '@/lib/schema';
import type { NearbyLocality } from '@/lib/airApi';
import {
  aggregateKAnonymousCells,
  buildCivicActionLetter,
  estimateHazeFromImageOnDevice,
  MIN_K_ANONYMITY_REPORTS,
  snapTo500mGrid,
  type CivicRecipient,
  type MohallaGridCell,
  type MohallaReportType,
} from '@/lib/mohallaMesh';
import { useAirStore } from '@/store/useAir';
import { useLogsStore } from '@/store/useLogs';
import { useProfileStore } from '@/store/useProfile';
import { GlassCard } from '@/components/ui/GlassCard';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { ExplainWhyPopover } from '@/components/ui/ExplainWhyPopover';
import type { SelectedMapSpot } from './MohallaLeafletMap';

const MohallaLeafletMap = dynamic(() => import('./MohallaLeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="glass-skeleton flex h-80 w-full items-center justify-center rounded-2xl text-xs text-[var(--text-muted)] sm:h-96">
      Loading interactive local map...
    </div>
  ),
});

export function MohallaMeshSection() {
  const snapshot = useAirStore((s) => s.snapshot);
  const fetchAirByCoords = useAirStore((s) => s.fetchAirByCoords);
  const detectLiveLocation = useAirStore((s) => s.detectLiveLocation);
  const areaType = useProfileStore((s) => s.profile.areaType);
  const setAreaType = useProfileStore((s) => s.setAreaType);
  const { mohallaReports, initMohallaSeed, submitMohallaReport } = useLogsStore();

  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [reportType, setReportType] = useState<MohallaReportType>('haze');
  const [lensStatus, setLensStatus] = useState<string | null>(null);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [recipient, setRecipient] = useState<CivicRecipient>('school');
  const [copiedLetter, setCopiedLetter] = useState(false);

  // Google-Maps-like search + nearby wards/villages + click-to-inspect pin state
  const [mapQuery, setMapQuery] = useState('');
  const [mapSearching, setMapSearching] = useState(false);
  const [mapResults, setMapResults] = useState<GeocodeResult[]>([]);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyLocality[]>([]);
  const [selectedSpot, setSelectedSpot] = useState<SelectedMapSpot | null>(null);
  const [resolvingSpot, setResolvingSpot] = useState(false);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lon: number;
    zoom?: number;
    seq: number;
  } | null>(null);

  const locLat = snapshot.location.lat;
  const locLon = snapshot.location.lon;

  // Re-seed local community zones around current city/town/village & discover real nearby spots
  useEffect(() => {
    initMohallaSeed(locLat, locLon);
    setSelectedSpot(null);

    const controller = new AbortController();
    fetch(`/api/air?nearby=1&lat=${encodeURIComponent(locLat)}&lon=${encodeURIComponent(locLon)}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : { places: [] }))
      .then((json: { places?: NearbyLocality[] }) => {
        if (!controller.signal.aborted) {
          setNearbyPlaces(Array.isArray(json.places) ? json.places : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setNearbyPlaces([]);
      });

    return () => controller.abort();
  }, [locLat, locLon, initMohallaSeed]);

  // Debounced Google-Maps-style in-map place/town/village/PIN search
  useEffect(() => {
    const clean = mapQuery.trim();
    if (clean.length < 2) {
      setMapResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setMapSearching(true);
      try {
        const res = await fetch(`/api/air?q=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as { results?: GeocodeResult[] };
        if (!controller.signal.aborted) {
          setMapResults(json.results ?? []);
        }
      } catch {
        if (!controller.signal.aborted) setMapResults([]);
      } finally {
        if (!controller.signal.aborted) setMapSearching(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [mapQuery]);

  // Filter cells to within ~25 km (~0.25 deg) of current city/town/village
  const kAnonymousCells = useMemo(() => {
    const localReports = mohallaReports.filter(
      (r) =>
        Math.abs(r.gridLat - snapshot.location.lat) <= 0.25 &&
        Math.abs(r.gridLon - snapshot.location.lon) <= 0.25,
    );
    return aggregateKAnonymousCells(localReports, MIN_K_ANONYMITY_REPORTS);
  }, [mohallaReports, snapshot.location.lat, snapshot.location.lon]);

  const officialPm25 = snapshot.current.pm25;
  const avgCommunityPm = useMemo(() => {
    if (kAnonymousCells.length === 0) return officialPm25;
    return Math.round(
      kAnonymousCells.reduce((s, c) => s + c.estimatedPm25Equivalent, 0) / kAnonymousCells.length,
    );
  }, [kAnonymousCells, officialPm25]);

  const handleSelectSearchPlace = async (r: GeocodeResult) => {
    setMapQuery('');
    setMapResults([]);
    const lower = (r.placeType || '').toLowerCase();
    if (lower.includes('village') || lower.includes('gaon')) setAreaType('village');
    else if (lower.includes('town')) setAreaType('town');
    else setAreaType('city');
    await fetchAirByCoords(r.latitude, r.longitude, r.name, r.country || '', true, true);
  };

  const handleMapSpotClick = useCallback(
    async (lat: number, lon: number, labelHint?: string, cell?: MohallaGridCell) => {
      const snapped = snapTo500mGrid(lat, lon);
      setSelectedSpot({
        lat,
        lon,
        label: labelHint || cell?.areaLabel || 'Checking street/area name...',
        cellId: cell?.cellId ?? snapped.cellId,
        pm25Est: cell?.estimatedPm25Equivalent,
      });

      if (!labelHint && !cell?.areaLabel) {
        setResolvingSpot(true);
        try {
          const res = await fetch(
            `/api/air?reverse=1&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
          );
          if (res.ok) {
            const info = (await res.json()) as { name?: string };
            if (info.name) {
              setSelectedSpot((prev) =>
                prev && Math.abs(prev.lat - lat) < 0.0001
                  ? { ...prev, label: info.name as string }
                  : prev,
              );
            }
          }
        } catch {
          // keep fallback label
        } finally {
          setResolvingSpot(false);
        }
      }
    },
    [],
  );

  const handleCheckLiveAirAtSpot = useCallback(
    (lat: number, lon: number, label: string) => {
      void fetchAirByCoords(lat, lon, label, snapshot.location.country || '', true, true);
    },
    [fetchAirByCoords, snapshot.location.country],
  );

  const jumpToPlaceOnMap = (lat: number, lon: number, label: string, zoom = 15, cell?: MohallaGridCell) => {
    setFocusTarget({ lat, lon, zoom, seq: Date.now() });
    void handleMapSpotClick(lat, lon, label, cell);
  };

  const handlePhotoAnalyze = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await estimateHazeFromImageOnDevice(file);
    setRating(res.rating);
    setLensStatus(
      `Analyzed strictly on your device (photo NOT uploaded): ${res.label} (${res.rating}/5 haze, contrast ${res.contrastScore}%).`,
    );
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    const targetLat = selectedSpot?.lat ?? snapshot.location.lat;
    const targetLon = selectedSpot?.lon ?? snapshot.location.lon;
    const blurred = snapTo500mGrid(targetLat, targetLon);
    const areaLabel = selectedSpot?.label || snapshot.location.name;
    const res = submitMohallaReport({
      cellId: blurred.cellId,
      gridLat: blurred.gridLat,
      gridLon: blurred.gridLon,
      hazeRating: rating,
      reportType,
      areaLabel,
    });
    setSubmitMsg(
      res.ok
        ? `Submitted anonymously for ${areaLabel} (~500m grid ${blurred.cellId}). Exact GPS never stored.`
        : res.reason ?? 'Rate limited.',
    );
  };

  const civicLetter = buildCivicActionLetter({
    recipient,
    cityName: snapshot.location.name,
    usAqi: Math.round(snapshot.current.usAqi),
    pm25: Math.round(snapshot.current.pm25),
    inversionRisk: snapshot.current.inversionRisk,
  });

  const civicParagraphs = civicLetter.split(/\n{2,}/);

  const handleCopyLetter = async () => {
    try {
      await navigator.clipboard.writeText(civicLetter);
      setCopiedLetter(true);
      setTimeout(() => setCopiedLetter(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <section id="mohalla-mesh" className="scroll-reveal px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--aqi-accent)]">
              ~500m Area Privacy • Needs 3+ Reports to Show • Zero Photos Uploaded
            </p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Mohalla Mesh & Civic Action
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)] sm:text-base">
              Explore live roads, nearby villages, and neighbourhoods like Google Maps—click or zoom
              into any street to check air quality or share an anonymous local haze report.
            </p>
          </div>

          <ExplainWhyPopover
            title="Mohalla Privacy Guarantee"
            explanation="GPS is blurred to ~500m blocks before saving, sky photos stay only inside your browser and are never uploaded, and areas only show up once 3+ people report."
            metric={`Visible areas: ${kAnonymousCells.length} • Official PM2.5: ~${Math.round(snapshot.current.pm25)} vs Local Reports Avg: ~${Math.round(avgCommunityPm)} µg/m³`}
          />
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Google-Maps-Style Interactive Map + Spot Inspector + Reporter */}
          <GlassCard variant="elevated" className="space-y-4 p-5 sm:p-6 lg:col-span-7">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[var(--text-muted)]">
                  Official API ({snapshot.location.name})
                </p>
                <p className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                  ~{Math.round(snapshot.current.pm25)} µg/m³
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--aqi-badge-bg)] p-3.5">
                <p className="text-[var(--text-muted)]">Mohalla Crowd Estimate</p>
                <p className="mt-1 text-xl font-bold text-[var(--aqi-accent)]">
                  ~{Math.round(avgCommunityPm)} µg/m³
                </p>
              </div>
            </div>

            {/* In-Map Search Bar for City / Town / Village / Street / PIN */}
            <div className="relative z-20">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  placeholder="Jump map to any town, gaon, colony, or 6-digit PIN..."
                  aria-label="Search town, village, or colony on Mohalla map"
                  className="min-h-[42px] w-full rounded-full border border-white/20 bg-white/10 pl-10 pr-10 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--aqi-accent)] focus:outline-none"
                />
                {mapSearching && (
                  <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--aqi-accent)]" />
                )}
              </div>

              {mapResults.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Matching map places"
                  className="absolute left-0 right-0 top-12 z-30 max-h-52 space-y-1 overflow-y-auto rounded-2xl border border-white/25 bg-[#09152c]/95 p-2 shadow-2xl"
                >
                  {mapResults.map((r) => (
                    <button
                      key={`${r.id}-${r.latitude}`}
                      type="button"
                      onClick={() => void handleSelectSearchPlace(r)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs text-[var(--text-primary)] transition hover:bg-white/15"
                    >
                      <span className="min-w-0 truncate">
                        <strong>{r.name}</strong>{' '}
                        <span className="text-[var(--text-muted)]">
                          {[r.district, r.admin1, r.country].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      {r.placeType && (
                        <span className="shrink-0 rounded-full bg-[var(--aqi-badge-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--aqi-badge-text)]">
                          {r.placeType}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <MohallaLeafletMap
              centerLat={snapshot.location.lat}
              centerLon={snapshot.location.lon}
              locationName={snapshot.location.name}
              areaType={areaType}
              usAqi={snapshot.current.usAqi}
              pm25={snapshot.current.pm25}
              cells={kAnonymousCells}
              nearbyPlaces={nearbyPlaces}
              selectedSpot={selectedSpot}
              focusTarget={focusTarget}
              onMapSpotClick={handleMapSpotClick}
              onCheckLiveAirAtSpot={handleCheckLiveAirAtSpot}
              onDetectLiveGps={() => void detectLiveLocation(true)}
            />

            {/* Accessible Clickable Nearby Villages / Wards / Zones Strip */}
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Tap any nearby village, colony, or zone to zoom &amp; inspect:
              </p>
              <div className="flex flex-wrap gap-1.5" role="list" aria-label="Nearby map spots">
                {nearbyPlaces.slice(0, 6).map((place) => (
                  <button
                    key={`${place.name}-${place.lat}`}
                    type="button"
                    onClick={() => jumpToPlaceOnMap(place.lat, place.lon, place.name, 15)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-[var(--text-primary)] transition hover:border-[var(--aqi-accent)] hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                  >
                    <MapPin className="h-3 w-3 text-[var(--aqi-accent)]" />
                    <span>{place.name}</span>
                  </button>
                ))}
                {kAnonymousCells.map((cell) => (
                  <button
                    key={cell.cellId}
                    type="button"
                    onClick={() =>
                      jumpToPlaceOnMap(
                        cell.gridLat,
                        cell.gridLon,
                        cell.areaLabel || `Zone ${cell.cellId}`,
                        15,
                        cell,
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-[var(--aqi-badge-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--aqi-badge-text)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                  >
                    <span>
                      {cell.areaLabel || cell.cellId} (~{cell.estimatedPm25Equivalent} µg/m³)
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Map Spot Action Card (appears when user clicks any spot on map) */}
            {selectedSpot && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--aqi-accent)]/40 bg-[var(--aqi-badge-bg)] px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                    <Navigation className="h-3.5 w-3.5 shrink-0 text-[var(--aqi-accent)]" />
                    <span className="truncate">{selectedSpot.label}</span>
                    {resolvingSpot && <Loader2 className="h-3 w-3 animate-spin" />}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    {selectedSpot.lat.toFixed(4)}, {selectedSpot.lon.toFixed(4)} • 500m Zone{' '}
                    {selectedSpot.cellId}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setFocusTarget({
                        lat: selectedSpot.lat,
                        lon: selectedSpot.lon,
                        zoom: 16,
                        seq: Date.now(),
                      })
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-white/15 px-3 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-white/25"
                  >
                    <ZoomIn className="h-3.5 w-3.5" /> Zoom Street
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCheckLiveAirAtSpot(
                        selectedSpot.lat,
                        selectedSpot.lon,
                        selectedSpot.label,
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[var(--aqi-accent)] px-3 text-[11px] font-bold text-slate-950 hover:brightness-110"
                  >
                    Load Live AQI Here
                  </button>
                </div>
              </div>
            )}

            {/* Anonymous Report + Smog Lens Device Analyzer */}
            <form onSubmit={handleSubmitReport} className="space-y-3 rounded-2xl bg-white/5 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <MapPinned className="h-4 w-4 text-[var(--aqi-accent)]" />
                  Report Haze at{' '}
                  <span className="text-[var(--aqi-accent)]">
                    {selectedSpot?.label ?? snapshot.location.name}
                  </span>
                </span>

                <label className="liquid-glass inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold text-[var(--aqi-accent)]">
                  <Camera className="h-3.5 w-3.5" />
                  <span>Photo Haze Check (Private)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoAnalyze}
                    className="sr-only"
                  />
                </label>
              </div>

              {lensStatus && (
                <p className="rounded-xl bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-200">
                  {lensStatus}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--text-muted)]">Haze:</span>
                  {([1, 2, 3, 4, 5] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRating(r)}
                      className={clsx(
                        'h-8 w-8 rounded-full text-xs font-bold transition',
                        rating === r
                          ? 'bg-[var(--aqi-accent)] text-slate-950'
                          : 'bg-white/10 text-[var(--text-secondary)]',
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  {(['haze', 'burning', 'dust'] as MohallaReportType[]).map((rt) => (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => setReportType(rt)}
                      className={clsx(
                        'min-h-[34px] rounded-full px-3 text-[11px] font-semibold capitalize',
                        reportType === rt
                          ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)]'
                          : 'bg-white/10 text-[var(--text-muted)]',
                      )}
                    >
                      {rt}
                    </button>
                  ))}
                </div>

                <MagneticButton type="submit" size="sm">
                  <Send className="h-3.5 w-3.5" />
                  <span>Report</span>
                </MagneticButton>
              </div>

              {submitMsg && (
                <p className="flex items-center gap-1.5 text-[11px] text-[var(--aqi-accent)]">
                  <Lock className="h-3 w-3" /> {submitMsg}
                </p>
              )}
            </form>
          </GlassCard>

          {/* Right Column: One-Tap Civic Action Letter (Same Liquid Glass style, zero extra blank gap) */}
          <GlassCard data-tour="civic-letter" refraction className="p-6 lg:col-span-5">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-[var(--aqi-accent)]" />
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                One-Tap Civic Action Letter
              </h3>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'school', label: 'School' },
                  { id: 'rwa', label: 'Society RWA' },
                  { id: 'municipal', label: 'Municipal' },
                ] as Array<{ id: CivicRecipient; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRecipient(item.id)}
                  className={clsx(
                    'min-h-[40px] rounded-full text-xs font-semibold transition',
                    recipient === item.id
                      ? 'bg-[var(--aqi-badge-bg)] text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)]'
                      : 'bg-white/10 text-[var(--text-secondary)] hover:bg-white/15',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="max-h-[420px] overflow-y-auto rounded-2xl bg-black/25 p-5">
              {civicParagraphs.map((para, idx) => {
                const trimmed = para.trim();
                const isSubject = /^Subject:/i.test(trimmed);
                return (
                  <p
                    key={idx}
                    className={clsx(
                      'whitespace-pre-line font-sans leading-relaxed text-[var(--text-secondary)]',
                      idx < civicParagraphs.length - 1 ? 'mb-4' : '',
                      isSubject ? 'text-sm font-semibold text-[var(--text-primary)]' : 'text-xs',
                    )}
                  >
                    {trimmed}
                  </p>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <MagneticButton type="button" size="sm" onClick={handleCopyLetter} className="w-full sm:w-auto">
                {copiedLetter ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedLetter ? 'Copied Letter!' : 'Copy Civic Letter'}</span>
              </MagneticButton>
            </div>
          </GlassCard>
        </div>
      </div>
    </section>
  );
}
