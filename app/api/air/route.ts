import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  fetchNearbyLocalities,
  fetchOpenMeteoAirAndWeather,
  reverseGeocodeCoords,
  searchCities,
} from '@/lib/airApi';
import { getDemoDelhiWinterSnapshot } from '@/lib/demoData';
import type { AirSnapshot } from '@/lib/schema';

const CACHE_TTL_MS = 2 * 60 * 1000;
const airCache = new Map<string, { data: AirSnapshot; timestamp: number }>();

const CoordsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  city: z.string().min(1).max(120).optional(),
  country: z.string().max(80).default(''),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  // Nearby neighbourhoods / villages discovery for interactive map
  if (searchParams.get('nearby') === '1') {
    const latNum = Number(searchParams.get('lat'));
    const lonNum = Number(searchParams.get('lon'));
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
      return NextResponse.json({ places: [] }, { status: 200 });
    }
    try {
      const places = await fetchNearbyLocalities(latNum, lonNum);
      return NextResponse.json({ places }, { status: 200 });
    } catch {
      return NextResponse.json({ places: [] }, { status: 200 });
    }
  }

  // Exact street/locality reverse lookup when clicking anywhere on map
  if (searchParams.get('reverse') === '1') {
    const latNum = Number(searchParams.get('lat'));
    const lonNum = Number(searchParams.get('lon'));
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
      return NextResponse.json({ name: 'Selected Spot', country: '' }, { status: 200 });
    }
    try {
      const place = await reverseGeocodeCoords(latNum, lonNum, true);
      return NextResponse.json(place, { status: 200 });
    } catch {
      return NextResponse.json({ name: 'Selected Spot', country: '' }, { status: 200 });
    }
  }

  // City geocoding search mode
  const searchQuery = searchParams.get('q');
  if (searchQuery !== null) {
    try {
      const results = await searchCities(searchQuery);
      return NextResponse.json({ results }, { status: 200 });
    } catch {
      return NextResponse.json({ results: [] }, { status: 200 });
    }
  }

  // Explicit demo mode
  if (searchParams.get('demo') === 'true') {
    return NextResponse.json(getDemoDelhiWinterSnapshot(), {
      status: 200,
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  }

  const parsed = CoordsQuerySchema.safeParse({
    lat: searchParams.get('lat') ?? 28.6139,
    lon: searchParams.get('lon') ?? 77.209,
    city: searchParams.get('city') || undefined,
    country: searchParams.get('country') ?? '',
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid location parameters', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { lat, lon } = parsed.data;
  let city = parsed.data.city ?? '';
  let country = parsed.data.country;

  if (!city || city === 'Your Location') {
    const resolved = await reverseGeocodeCoords(lat, lon);
    city = resolved.name;
    country = country || resolved.country;
  }

  const forceFresh = searchParams.get('fresh') === '1';
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = airCache.get(cacheKey);
  const now = Date.now();

  if (!forceFresh && cached && now - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json(cached.data, {
      status: 200,
      headers: {
        'Cache-Control': 'no-cache, max-age=0, must-revalidate',
        'X-AirNest-Cache': 'HIT',
      },
    });
  }

  try {
    const snapshot = await fetchOpenMeteoAirAndWeather({
      lat,
      lon,
      cityName: city,
      country,
    });
    airCache.set(cacheKey, { data: snapshot, timestamp: now });
    return NextResponse.json(snapshot, {
      status: 200,
      headers: {
        'Cache-Control': 'no-cache, max-age=0, must-revalidate',
        'X-AirNest-Cache': 'MISS',
      },
    });
  } catch {
    if (cached) {
      return NextResponse.json(cached.data, {
        status: 200,
        headers: { 'X-AirNest-Cache': 'STALE' },
      });
    }
    const demo = getDemoDelhiWinterSnapshot();
    return NextResponse.json(
      {
        ...demo,
        location: { name: `${city} (Offline Fallback)`, country, lat, lon },
      },
      { status: 200, headers: { 'X-AirNest-Fallback': 'demo' } },
    );
  }
}
