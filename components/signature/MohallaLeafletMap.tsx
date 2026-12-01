'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Layers,
  LocateFixed,
  Lock,
  Minus,
  MousePointerClick,
  Plus,
  Unlock,
} from 'lucide-react';
import type { AreaType } from '@/lib/schema';
import type { MohallaGridCell } from '@/lib/mohallaMesh';
import type { NearbyLocality } from '@/lib/airApi';

export interface SelectedMapSpot {
  lat: number;
  lon: number;
  label: string;
  cellId?: string;
  pm25Est?: number;
}

interface MohallaLeafletMapProps {
  centerLat: number;
  centerLon: number;
  locationName: string;
  areaType: AreaType;
  usAqi: number;
  pm25: number;
  cells: MohallaGridCell[];
  nearbyPlaces: NearbyLocality[];
  selectedSpot: SelectedMapSpot | null;
  focusTarget: { lat: number; lon: number; zoom?: number; seq: number } | null;
  onMapSpotClick: (lat: number, lon: number, labelHint?: string, cell?: MohallaGridCell) => void;
  onCheckLiveAirAtSpot: (lat: number, lon: number, label: string) => void;
  onDetectLiveGps: () => void;
}

type MapStyleMode = 'street' | 'satellite';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cellColor(avgHaze: number): string {
  if (avgHaze <= 1.8) return '#2ee6c5';
  if (avgHaze <= 2.8) return '#f2c94c';
  if (avgHaze <= 3.8) return '#ff8a3d';
  return '#ff4d6d';
}

function defaultZoomForArea(areaType: AreaType): number {
  if (areaType === 'village') return 15;
  if (areaType === 'town') return 14;
  return 13;
}

export default function MohallaLeafletMap({
  centerLat,
  centerLon,
  locationName,
  areaType,
  usAqi,
  pm25,
  cells,
  nearbyPlaces,
  selectedSpot,
  focusTarget,
  onMapSpotClick,
  onCheckLiveAirAtSpot,
  onDetectLiveGps,
}: MohallaLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const pinGroupRef = useRef<L.LayerGroup | null>(null);
  const prevCenterRef = useRef<string>('');

  const [mapStyle, setMapStyle] = useState<MapStyleMode>('street');
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(() => defaultZoomForArea(areaType));

  // Keep latest callbacks in refs so Leaflet event bindings stay fresh without re-creating map
  const onMapSpotClickRef = useRef(onMapSpotClick);
  onMapSpotClickRef.current = onMapSpotClick;
  const onCheckLiveAirRef = useRef(onCheckLiveAirAtSpot);
  onCheckLiveAirRef.current = onCheckLiveAirAtSpot;

  const targetZoom = defaultZoomForArea(areaType);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLon],
      zoom: targetZoom,
      zoomControl: false, // use custom accessible glass +/- buttons
      scrollWheelZoom: false,
      doubleClickZoom: true,
      touchZoom: true,
      keyboard: true,
    });

    tileGroupRef.current = L.layerGroup().addTo(map);
    overlayGroupRef.current = L.layerGroup().addTo(map);
    pinGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    prevCenterRef.current = `${centerLat.toFixed(4)},${centerLon.toFixed(4)},${areaType}`;
    setZoomLevel(map.getZoom());

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    // Click anywhere on the map like Google Maps to inspect, pin, and unlock wheel zoom
    map.on('click', (ev: L.LeafletMouseEvent) => {
      setWheelZoomEnabled(true);
      onMapSpotClickRef.current(ev.latlng.lat, ev.latlng.lng);
      const nextZoom = Math.max(map.getZoom(), 15);
      map.flyTo([ev.latlng.lat, ev.latlng.lng], nextZoom, { duration: 0.45 });
    });

    // Handle action buttons rendered inside Leaflet popups (attach once per DOM element)
    map.on('popupopen', (e: L.PopupEvent) => {
      const el = e.popup.getElement();
      if (!el || el.dataset.boundActions === '1') return;
      el.dataset.boundActions = '1';
      el.addEventListener('click', (ev: MouseEvent) => {
        const btn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-map-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-map-action');
        const latVal = Number(btn.getAttribute('data-lat'));
        const lonVal = Number(btn.getAttribute('data-lon'));
        const labelVal = btn.getAttribute('data-label') || 'Selected Area';
        if (!Number.isFinite(latVal) || !Number.isFinite(lonVal)) return;

        if (action === 'zoom-in') {
          map.flyTo([latVal, lonVal], Math.min(18, Math.max(map.getZoom() + 2, 16)), {
            duration: 0.45,
          });
        } else if (action === 'check-air') {
          onCheckLiveAirRef.current(latVal, lonVal, labelVal);
        }
      });
    });

    return () => {
      try {
        map.stop();
        map.remove();
      } catch {
        // ignore unmount race
      }
      mapRef.current = null;
      tileGroupRef.current = null;
      overlayGroupRef.current = null;
      pinGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap Street vs Satellite + Place Labels layer cleanly
  useEffect(() => {
    const group = tileGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mapStyle === 'street') {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(group);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
          maxZoom: 18,
        },
      ).addTo(group);
      L.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          opacity: 0.9,
        },
      ).addTo(group);
    }
  }, [mapStyle]);

  // Sync wheel zoom activation with Leaflet & Lenis scroll guard
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (wheelZoomEnabled) {
      map.scrollWheelZoom.enable();
    } else {
      map.scrollWheelZoom.disable();
    }
  }, [wheelZoomEnabled]);

  // Smoothly fly precisely to newly chosen city, town, or village
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const key = `${centerLat.toFixed(4)},${centerLon.toFixed(4)},${areaType}`;
    if (prevCenterRef.current === key) return;
    prevCenterRef.current = key;
    map.invalidateSize();
    map.flyTo([centerLat, centerLon], targetZoom, { duration: 0.65 });
  }, [centerLat, centerLon, areaType, targetZoom]);

  // Smoothly zoom/fly when clicking a nearby place pill or focus button
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lon], focusTarget.zoom ?? 15, { duration: 0.5 });
  }, [focusTarget]);

  // Render Center Pin, Nearby Villages/Localities, and 500m Mohalla Circles
  useEffect(() => {
    const group = overlayGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    // 1. 500m Mohalla Air Circles (clickable to zoom & report)
    for (const cell of cells) {
      const color = cellColor(cell.avgHazeRating);
      const safeLabel = escapeHtml(cell.areaLabel || '500m Local Zone');
      const circle = L.circle([cell.gridLat, cell.gridLon], {
        radius: 290,
        color,
        fillColor: color,
        fillOpacity: 0.32,
        weight: 2,
      });

      circle
        .bindPopup(
          `<div style="font-family:system-ui,sans-serif;font-size:12px;min-width:190px;line-height:1.45;">
            <strong style="color:${color};font-size:13px;">${safeLabel}</strong><br/>
            <span style="opacity:0.8;">500m Grid • ${cell.reportCount} reports</span><br/>
            <strong>Haze:</strong> ${cell.avgHazeRating}/5 (~${cell.estimatedPm25Equivalent} µg/m³ eq.)<br/>
            <strong>Top cause:</strong> ${escapeHtml(cell.dominantType)}
            <div style="margin-top:8px;display:flex;gap:6px;">
              <button type="button" data-map-action="zoom-in" data-lat="${cell.gridLat}" data-lon="${cell.gridLon}" style="background:rgba(255,255,255,0.16);color:#fff;border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:4px 9px;font-size:11px;cursor:pointer;">Zoom In</button>
              <button type="button" data-map-action="check-air" data-lat="${cell.gridLat}" data-lon="${cell.gridLon}" data-label="${safeLabel}" style="background:#5ef7da;color:#09111e;border:none;border-radius:999px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Check Live Air</button>
            </div>
          </div>`,
        )
        .on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          setWheelZoomEnabled(true);
          onMapSpotClickRef.current(cell.gridLat, cell.gridLon, cell.areaLabel, cell);
          map.flyTo([cell.gridLat, cell.gridLon], Math.max(map.getZoom(), 15), {
            duration: 0.45,
          });
        })
        .addTo(group);
    }

    // 2. Real Nearby Villages, Towns & Neighbourhoods around this place
    for (const place of nearbyPlaces) {
      const safeName = escapeHtml(place.name);
      const safeType = escapeHtml(place.placeType);
      const icon = L.divIcon({
        className: '',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;background:rgba(9,21,44,0.88);color:#f4f9ff;border:1px solid rgba(124,196,255,0.65);border-radius:999px;padding:3px 8px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.4);">
          <span style="width:7px;height:7px;border-radius:999px;background:#7cc4ff;display:inline-block;"></span>
          <span>${safeName}</span>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 12],
      });

      L.marker([place.lat, place.lon], { icon })
        .bindPopup(
          `<div style="font-family:system-ui,sans-serif;font-size:12px;min-width:190px;line-height:1.45;">
            <strong style="font-size:13px;color:#7cc4ff;">${safeName}</strong><br/>
            <span style="opacity:0.8;">${safeType}</span><br/>
            <div style="margin-top:8px;display:flex;gap:6px;">
              <button type="button" data-map-action="zoom-in" data-lat="${place.lat}" data-lon="${place.lon}" style="background:rgba(255,255,255,0.16);color:#fff;border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:4px 9px;font-size:11px;cursor:pointer;">Zoom Streets</button>
              <button type="button" data-map-action="check-air" data-lat="${place.lat}" data-lon="${place.lon}" data-label="${safeName}" style="background:#5ef7da;color:#09111e;border:none;border-radius:999px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Load Live AQI</button>
            </div>
          </div>`,
        )
        .on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          setWheelZoomEnabled(true);
          onMapSpotClickRef.current(place.lat, place.lon, place.name);
          map.flyTo([place.lat, place.lon], Math.max(map.getZoom(), 15), { duration: 0.45 });
        })
        .addTo(group);
    }

    // 3. Selected Center Pin (Current City / Town / Village)
    const safeCenterName = escapeHtml(locationName);
    const centerIcon = L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:6px;background:rgba(8,19,39,0.95);color:#ffffff;border:2px solid #5ef7da;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,0.5);">
        <span style="width:9px;height:9px;border-radius:999px;background:#5ef7da;display:inline-block;"></span>
        <span>${safeCenterName} • AQI ${usAqi}</span>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [16, 16],
    });

    L.marker([centerLat, centerLon], { icon: centerIcon, zIndexOffset: 400 })
      .bindPopup(
        `<div style="font-family:system-ui,sans-serif;font-size:12px;min-width:190px;line-height:1.45;">
          <strong style="font-size:13px;color:#5ef7da;">${safeCenterName}</strong><br/>
          <strong>US AQI:</strong> ${usAqi} • <strong>PM2.5:</strong> ${pm25} µg/m³<br/>
          <span style="opacity:0.8;">Tap anywhere on map roads or nearby areas to inspect &amp; zoom.</span>
          <div style="margin-top:8px;">
            <button type="button" data-map-action="zoom-in" data-lat="${centerLat}" data-lon="${centerLon}" style="background:rgba(255,255,255,0.16);color:#fff;border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:4px 10px;font-size:11px;cursor:pointer;">Zoom Closer</button>
          </div>
        </div>`,
      )
      .on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        setWheelZoomEnabled(true);
        map.flyTo([centerLat, centerLon], Math.max(map.getZoom(), targetZoom + 1), {
          duration: 0.45,
        });
      })
      .addTo(group);
  }, [cells, nearbyPlaces, centerLat, centerLon, locationName, usAqi, pm25, targetZoom]);

  // Render interactive dropped click-pin
  useEffect(() => {
    const group = pinGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!selectedSpot) return;

    const safeLabel = escapeHtml(selectedSpot.label);
    const pinIcon = L.divIcon({
      className: '',
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#ffe074;color:#09111e;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.45);">
          ${safeLabel}
        </div>
        <div style="width:12px;height:12px;border-radius:999px;background:#ffe074;border:2px solid #09111e;margin-top:3px;"></div>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    L.marker([selectedSpot.lat, selectedSpot.lon], { icon: pinIcon, zIndexOffset: 500 })
      .bindPopup(
        `<div style="font-family:system-ui,sans-serif;font-size:12px;min-width:190px;line-height:1.45;">
          <strong style="color:#ffe074;font-size:13px;">${safeLabel}</strong><br/>
          <span style="opacity:0.8;">${selectedSpot.lat.toFixed(4)}, ${selectedSpot.lon.toFixed(4)}</span><br/>
          ${selectedSpot.cellId ? `<span>500m Zone: ${escapeHtml(selectedSpot.cellId)}</span><br/>` : ''}
          <div style="margin-top:8px;display:flex;gap:6px;">
            <button type="button" data-map-action="zoom-in" data-lat="${selectedSpot.lat}" data-lon="${selectedSpot.lon}" style="background:rgba(255,255,255,0.16);color:#fff;border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:4px 9px;font-size:11px;cursor:pointer;">Zoom In</button>
            <button type="button" data-map-action="check-air" data-lat="${selectedSpot.lat}" data-lon="${selectedSpot.lon}" data-label="${safeLabel}" style="background:#5ef7da;color:#09111e;border:none;border-radius:999px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Check Live Air</button>
          </div>
        </div>`,
      )
      .addTo(group);
  }, [selectedSpot]);

  const handleZoomIn = useCallback(() => {
    mapRef.current?.zoomIn(1);
  }, []);

  const handleZoomOut = useCallback(() => {
    mapRef.current?.zoomOut(1);
  }, []);

  const handleRecenter = useCallback(() => {
    mapRef.current?.flyTo([centerLat, centerLon], targetZoom, { duration: 0.55 });
  }, [centerLat, centerLon, targetZoom]);

  const handleMapKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      handleZoomIn();
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      handleZoomOut();
    } else if (e.key === 'Escape' && wheelZoomEnabled) {
      setWheelZoomEnabled(false);
    }
  };

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-white/20"
      data-lenis-prevent={wheelZoomEnabled ? 'true' : undefined}
      onMouseLeave={() => setWheelZoomEnabled(false)}
      onKeyDown={handleMapKeyDown}
    >
      {/* Top-Left Map / Satellite Switcher (Google Maps style) */}
      <div className="pointer-events-none absolute left-3 top-3 z-[500] flex flex-wrap items-center gap-1.5">
        <div className="pointer-events-auto inline-flex rounded-full border border-white/25 bg-[#09152c]/90 p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setMapStyle('street')}
            aria-pressed={mapStyle === 'street'}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition ${
              mapStyle === 'street'
                ? 'bg-[var(--aqi-accent)] text-slate-950'
                : 'text-white/90 hover:bg-white/10'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Map</span>
          </button>
          <button
            type="button"
            onClick={() => setMapStyle('satellite')}
            aria-pressed={mapStyle === 'satellite'}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition ${
              mapStyle === 'satellite'
                ? 'bg-[var(--aqi-accent)] text-slate-950'
                : 'text-white/90 hover:bg-white/10'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Satellite</span>
          </button>
        </div>

        <span className="hidden rounded-full border border-white/20 bg-[#09152c]/85 px-2.5 py-1 text-[10px] font-medium text-white/90 sm:inline-flex">
          Zoom {zoomLevel}x • Click anywhere to inspect &amp; zoom
        </span>
      </div>

      {/* Top-Right Accessible Map Controls: Zoom +, -, Recenter, GPS, Wheel Lock */}
      <div className="pointer-events-none absolute right-3 top-3 z-[500] flex flex-col items-end gap-1.5">
        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-white/25 bg-[#09152c]/90 shadow-lg">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in map"
            title="Zoom in (+)"
            className="flex h-9 w-9 items-center justify-center border-b border-white/15 text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out map"
            title="Zoom out (-)"
            className="flex h-9 w-9 items-center justify-center text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          aria-label={`Recenter map on ${locationName}`}
          title={`Recenter on ${locationName}`}
          className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl border border-white/25 bg-[#09152c]/90 text-white shadow-lg hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
        >
          <LocateFixed className="h-4 w-4 text-[var(--aqi-accent)]" />
        </button>

        <button
          type="button"
          onClick={onDetectLiveGps}
          aria-label="Jump map to my live GPS"
          title="Use my GPS location"
          className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/25 bg-[#09152c]/90 px-2.5 text-[10px] font-semibold text-[var(--aqi-accent)] shadow-lg hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
        >
          <MousePointerClick className="h-3 w-3" />
          <span>My GPS</span>
        </button>

        <button
          type="button"
          onClick={() => setWheelZoomEnabled((v) => !v)}
          aria-pressed={wheelZoomEnabled}
          aria-label="Toggle mouse wheel zoom on map"
          title={wheelZoomEnabled ? 'Wheel zoom ON (mouse scroll zooms map)' : 'Click to enable wheel zoom'}
          className={`pointer-events-auto inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 text-[10px] font-semibold shadow-lg transition ${
            wheelZoomEnabled
              ? 'border-[var(--aqi-accent)] bg-[#09152c]/95 text-[var(--aqi-accent)]'
              : 'border-white/25 bg-[#09152c]/90 text-white/85 hover:bg-white/15'
          }`}
        >
          {wheelZoomEnabled ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          <span>{wheelZoomEnabled ? 'Wheel Zoom ON' : 'Wheel Zoom'}</span>
        </button>
      </div>

      {/* Actual Interactive Leaflet Map Canvas */}
      <div
        ref={containerRef}
        tabIndex={0}
        role="region"
        aria-label={`Interactive local air map of ${locationName}. Use + and - keys to zoom, arrow keys to pan, or click anywhere to drop a pin.`}
        className="h-80 w-full cursor-crosshair focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:h-96"
      />
    </div>
  );
}
