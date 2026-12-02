import { calculateInversionRisk, getDominantPollutant, pm25ToUsAqi } from './aqiMath';
import { getDemoDelhiWinterSnapshot } from './demoData';
import { formatCityTime, getCityLocalDate } from './skyTime';
import type { AirSnapshot, GeocodeResult, HourlyForecastPoint, UserProfile } from './schema';

export interface RoutineActivityItem {
  id: string;
  activity: string;
  bestWindow: string;
  avoidWindow: string;
  status: 'DO' | 'CAUTION' | 'AVOID';
  why: string;
  impactChip: string;
  ugHrsDelta: number; // negative = saved, positive = spent
}

/**
 * Fetch combined Open-Meteo Air Quality + Open-Meteo Weather 48-hour forecast.
 * Falls back cleanly to demo/cached snapshot on network outage.
 */
export async function fetchOpenMeteoAirAndWeather(params: {
  lat: number;
  lon: number;
  cityName: string;
  country?: string;
}): Promise<AirSnapshot> {
  const { lat, lon, cityName, country = '' } = params;

  const aqUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  aqUrl.searchParams.set('latitude', String(lat));
  aqUrl.searchParams.set('longitude', String(lon));
  aqUrl.searchParams.set(
    'hourly',
    'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,us_aqi,european_aqi',
  );
  aqUrl.searchParams.set(
    'current',
    'us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone',
  );
  aqUrl.searchParams.set('forecast_days', '2');
  aqUrl.searchParams.set('timezone', 'auto');

  const wxUrl = new URL('https://api.open-meteo.com/v1/forecast');
  wxUrl.searchParams.set('latitude', String(lat));
  wxUrl.searchParams.set('longitude', String(lon));
  wxUrl.searchParams.set(
    'hourly',
    'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,boundary_layer_height,visibility,surface_pressure',
  );
  wxUrl.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure',
  );
  wxUrl.searchParams.set('forecast_days', '2');
  wxUrl.searchParams.set('timezone', 'auto');

  const [aqRes, wxRes] = await Promise.all([
    fetch(aqUrl.toString(), { cache: 'no-store' }),
    fetch(wxUrl.toString(), { cache: 'no-store' }),
  ]);

  if (!aqRes.ok || !wxRes.ok) {
    throw new Error(`Open-Meteo HTTP error: AQ=${aqRes.status}, WX=${wxRes.status}`);
  }

  const aqData = await aqRes.json();
  const wxData = await wxRes.json();

  const aqTimes: string[] = aqData?.hourly?.time ?? [];
  const currentLocalIso: string | undefined = aqData?.current?.time;
  let startIdx = -1;
  if (typeof currentLocalIso === 'string' && currentLocalIso.length >= 13) {
    const prefix = currentLocalIso.slice(0, 13);
    startIdx = aqTimes.findIndex((t) => t.startsWith(prefix));
  }
  if (startIdx < 0) {
    const utcOffset = Number(aqData?.utc_offset_seconds ?? 0);
    const cityNow = new Date(Date.now() + utcOffset * 1000);
    const prefix = cityNow.toISOString().slice(0, 13);
    startIdx = aqTimes.findIndex((t) => t.startsWith(prefix));
  }
  if (startIdx < 0) startIdx = 0;

  const hourly: HourlyForecastPoint[] = [];
  for (let i = startIdx; i < Math.min(aqTimes.length, startIdx + 48); i++) {
    const pm25 = Number(aqData.hourly.pm2_5?.[i] ?? 20);
    const pm10 = Number(aqData.hourly.pm10?.[i] ?? pm25 * 1.5);
    const no2 = Number(aqData.hourly.nitrogen_dioxide?.[i] ?? 18);
    const o3 = Number(aqData.hourly.ozone?.[i] ?? 42);
    const co = Number(aqData.hourly.carbon_monoxide?.[i] ?? 380);
    const usAqi = Number(aqData.hourly.us_aqi?.[i] ?? pm25ToUsAqi(pm25));
    const euAqi = Number(aqData.hourly.european_aqi?.[i] ?? Math.round(usAqi * 0.48));

    const temperature = Number(wxData.hourly?.temperature_2m?.[i] ?? 22);
    const humidity = Number(wxData.hourly?.relative_humidity_2m?.[i] ?? 55);
    const windSpeed = Number(wxData.hourly?.wind_speed_10m?.[i] ?? 8);
    const windDirection = Number(wxData.hourly?.wind_direction_10m?.[i] ?? 180);
    const boundaryLayerHeight = Number(wxData.hourly?.boundary_layer_height?.[i] ?? 520);
    const visibility = Number(wxData.hourly?.visibility?.[i] ?? 10000);

    hourly.push({
      time: aqTimes[i],
      pm25: Math.round(pm25 * 10) / 10,
      pm10: Math.round(pm10 * 10) / 10,
      no2: Math.round(no2 * 10) / 10,
      o3: Math.round(o3 * 10) / 10,
      co: Math.round(co),
      usAqi: Math.round(usAqi),
      euAqi: Math.round(euAqi),
      temperature: Math.round(temperature * 10) / 10,
      humidity: Math.round(humidity),
      windSpeed: Math.round(windSpeed * 10) / 10,
      windDirection: Math.round(windDirection),
      boundaryLayerHeight: Math.round(boundaryLayerHeight),
      visibility: Math.round(visibility),
    });
  }

  const curPm25 = Number(aqData.current?.pm2_5 ?? hourly[0]?.pm25 ?? 24);
  const curPm10 = Number(aqData.current?.pm10 ?? hourly[0]?.pm10 ?? 38);
  const curNo2 = Number(aqData.current?.nitrogen_dioxide ?? hourly[0]?.no2 ?? 20);
  const curO3 = Number(aqData.current?.ozone ?? hourly[0]?.o3 ?? 40);
  const curCo = Number(aqData.current?.carbon_monoxide ?? hourly[0]?.co ?? 380);
  const curUsAqi = Number(aqData.current?.us_aqi ?? hourly[0]?.usAqi ?? pm25ToUsAqi(curPm25));
  const curEuAqi = Number(
    aqData.current?.european_aqi ?? hourly[0]?.euAqi ?? Math.round(curUsAqi * 0.48),
  );
  const curTemp = Number(wxData.current?.temperature_2m ?? hourly[0]?.temperature ?? 22);
  const curHum = Number(wxData.current?.relative_humidity_2m ?? hourly[0]?.humidity ?? 55);
  const curWind = Number(wxData.current?.wind_speed_10m ?? hourly[0]?.windSpeed ?? 8);
  const curWindDir = Number(wxData.current?.wind_direction_10m ?? hourly[0]?.windDirection ?? 180);
  const curPbl = Number(hourly[0]?.boundaryLayerHeight ?? 520);
  const curVis = Number(hourly[0]?.visibility ?? 10000);
  const curPressure = Number(wxData.current?.surface_pressure ?? 1013);

  const cityHour =
    typeof currentLocalIso === 'string' && currentLocalIso.length >= 13
      ? Number(currentLocalIso.slice(11, 13))
      : new Date().getHours();

  const inversion = calculateInversionRisk({
    boundaryLayerHeight: curPbl,
    windSpeed: curWind,
    temperature: curTemp,
    hourLocal: Number.isFinite(cityHour) ? cityHour : new Date().getHours(),
  });

  if (hourly.length === 0) {
    return getDemoDelhiWinterSnapshot();
  }

  const baseSnapshot: AirSnapshot = {
    location: {
      name: cityName,
      country,
      lat,
      lon,
      utcOffsetSeconds:
        typeof aqData.utc_offset_seconds === 'number'
          ? aqData.utc_offset_seconds
          : typeof wxData.utc_offset_seconds === 'number'
            ? wxData.utc_offset_seconds
            : undefined,
    },
    source: 'open-meteo',
    fetchedAt: new Date().toISOString(),
    isDemo: false,
    current: {
      usAqi: Math.round(curUsAqi),
      euAqi: Math.round(curEuAqi),
      pm25: Math.round(curPm25 * 10) / 10,
      pm10: Math.round(curPm10 * 10) / 10,
      no2: Math.round(curNo2 * 10) / 10,
      o3: Math.round(curO3 * 10) / 10,
      co: Math.round(curCo),
      temperature: Math.round(curTemp * 10) / 10,
      humidity: Math.round(curHum),
      windSpeed: Math.round(curWind * 10) / 10,
      windDirection: Math.round(curWindDir),
      boundaryLayerHeight: Math.round(curPbl),
      visibility: Math.round(curVis),
      surfacePressure: Math.round(curPressure),
      dominantPollutant: getDominantPollutant({
        pm25: curPm25,
        pm10: curPm10,
        no2: curNo2,
        o3: curO3,
        co: curCo,
      }),
      inversionRisk: inversion.level,
      inversionReason: inversion.reason,
    },
    hourly,
  };

  // Optional live ground-station overlay via WAQI when WAQI_API_TOKEN is configured on server
  const waqiToken = process.env.WAQI_API_TOKEN?.trim();
  if (waqiToken) {
    try {
      const waqiRes = await fetch(
        `https://api.waqi.info/feed/geo:${lat};${lon}/?token=${encodeURIComponent(waqiToken)}`,
        { cache: 'no-store' },
      );
      if (waqiRes.ok) {
        const waqiJson = await waqiRes.json();
        if (waqiJson?.status === 'ok' && waqiJson?.data && typeof waqiJson.data.aqi === 'number') {
          const iaqi = waqiJson.data.iaqi ?? {};
          const wPm25 = typeof iaqi.pm25?.v === 'number' ? iaqi.pm25.v : baseSnapshot.current.pm25;
          const wPm10 = typeof iaqi.pm10?.v === 'number' ? iaqi.pm10.v : baseSnapshot.current.pm10;
          const wNo2 = typeof iaqi.no2?.v === 'number' ? iaqi.no2.v : baseSnapshot.current.no2;
          const wO3 = typeof iaqi.o3?.v === 'number' ? iaqi.o3.v : baseSnapshot.current.o3;
          const wCo = typeof iaqi.co?.v === 'number' ? iaqi.co.v : baseSnapshot.current.co;
          const wTemp = typeof iaqi.t?.v === 'number' ? iaqi.t.v : baseSnapshot.current.temperature;
          const wHum = typeof iaqi.h?.v === 'number' ? iaqi.h.v : baseSnapshot.current.humidity;

          return {
            ...baseSnapshot,
            source: 'waqi',
            location: {
              ...baseSnapshot.location,
              stationName: String(waqiJson.data.city?.name ?? cityName),
            },
            current: {
              ...baseSnapshot.current,
              usAqi: Math.round(waqiJson.data.aqi),
              pm25: Math.round(wPm25 * 10) / 10,
              pm10: Math.round(wPm10 * 10) / 10,
              no2: Math.round(wNo2 * 10) / 10,
              o3: Math.round(wO3 * 10) / 10,
              co: Math.round(wCo),
              temperature: Math.round(wTemp * 10) / 10,
              humidity: Math.round(wHum),
              dominantPollutant: getDominantPollutant({
                pm25: wPm25,
                pm10: wPm10,
                no2: wNo2,
                o3: wO3,
                co: wCo,
              }),
            },
          };
        }
      }
    } catch {
      // keep Open-Meteo snapshot on WAQI error
    }
  }

  return baseSnapshot;
}

async function fetchWithTimeout(url: string, ms: number, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      cache: 'no-store',
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(id);
  }
}

/**
 * Search cities, towns, villages (gaon), and 6-digit Indian PIN codes using
 * India Post + Open-Meteo + Photon (fuzzy OSM) + Nominatim with strict timeouts.
 */
export async function searchCities(query: string): Promise<GeocodeResult[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  // 1. 6-digit Indian PIN code lookup -> India Post + Nominatim postalcode parallel lookup
  if (/^\d{6}$/.test(clean)) {
    const [pinSettled, nomPinSettled] = await Promise.allSettled([
      fetchWithTimeout(`https://api.postalpincode.in/pincode/${clean}`, 6000),
      fetchWithTimeout(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&postalcode=${clean}&countrycodes=in&limit=5`,
        6000,
        { headers: { 'User-Agent': 'AirNest-UrbanAirQuality/1.0' } },
      ),
    ]);

    try {
      if (pinSettled.status === 'fulfilled' && pinSettled.value.ok) {
        const pinJson = (await pinSettled.value.json()) as Array<{
          Status?: string;
          PostOffice?: Array<{
            Name?: string;
            Block?: string;
            District?: string;
            State?: string;
            Country?: string;
          }>;
        }>;
        const offices = pinJson?.[0]?.PostOffice ?? [];
        if (offices.length > 0) {
          const sample = offices[0];
          const district = (sample.District || '').trim();
          const block = sample.Block && sample.Block !== 'NA' ? sample.Block.trim() : '';
          const state = (sample.State || '').trim();

          const targetName = district || block || clean;
          const omQuick = await fetchWithTimeout(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(targetName)}&count=6&language=en&format=json`,
            4500,
          )
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null);

          let lat: number | undefined;
          let lon: number | undefined;
          const omList = (omQuick?.results ?? []) as Array<Record<string, unknown>>;
          const matchedOm =
            omList.find(
              (r) =>
                String(r.country_code || '').toUpperCase() === 'IN' &&
                (!state ||
                  String(r.admin1 || '')
                    .toLowerCase()
                    .includes(state.toLowerCase().slice(0, 5))),
            ) ?? omList[0];

          if (matchedOm) {
            lat = Number(matchedOm.latitude);
            lon = Number(matchedOm.longitude);
          }

          if (typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat)) {
            return offices.slice(0, 8).map((po, idx) => ({
              id: Number(`${clean}${idx}`),
              name: po.Name || district || clean,
              district: po.District || undefined,
              admin1: po.State || undefined,
              country: po.Country || 'India',
              placeType: `PIN ${clean}`,
              latitude: lat as number,
              longitude: lon as number,
            }));
          }
        }
      }
    } catch {
      // fall through to Nominatim postalcode
    }

    try {
      if (nomPinSettled.status === 'fulfilled' && nomPinSettled.value.ok) {
        const rows = (await nomPinSettled.value.json()) as Array<{
          place_id?: number;
          display_name?: string;
          lat: string;
          lon: string;
          address?: Record<string, string>;
        }>;
        if (rows.length > 0) {
          return rows.map((row, idx) => {
            const addr = row.address ?? {};
            return {
              id: Number(row.place_id ?? `${clean}${idx}`),
              name:
                addr.village ||
                addr.town ||
                addr.city ||
                addr.state_district ||
                row.display_name?.split(',')[0] ||
                clean,
              district: addr.state_district || addr.county || undefined,
              admin1: addr.state || undefined,
              country: addr.country || 'India',
              placeType: `PIN ${clean}`,
              latitude: Number(row.lat),
              longitude: Number(row.lon),
            };
          });
        }
      }
    } catch {
      // fall through to general geo search
    }
  }

  // Open-Meteo only matches single place names cleanly (without commas)
  const primaryPlace = clean.split(',')[0].trim();
  const omUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(primaryPlace)}&count=8&language=en&format=json`;
  const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(clean)}&limit=8`;
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&q=${encodeURIComponent(clean)}`;

  const [omRes, photonRes, nomRes] = await Promise.allSettled([
    fetchWithTimeout(omUrl, 5000),
    fetchWithTimeout(photonUrl, 5000),
    fetchWithTimeout(nomUrl, 5000, {
      headers: { 'User-Agent': 'AirNest-UrbanAirQuality/1.0' },
    }),
  ]);

  const combined: GeocodeResult[] = [];

  if (omRes.status === 'fulfilled' && omRes.value.ok) {
    try {
      const data = await omRes.value.json();
      for (const r of (data.results ?? []) as Array<Record<string, unknown>>) {
        const fc = String(r.feature_code ?? '');
        const placeType = fc.startsWith('PPLA') || fc === 'PPLC' ? 'City' : 'Town / Area';
        combined.push({
          id: Number(r.id ?? Math.round(Math.random() * 1_000_000)),
          name: String(r.name ?? clean),
          admin1: r.admin1 ? String(r.admin1) : undefined,
          district: r.admin2 ? String(r.admin2) : undefined,
          country: r.country ? String(r.country) : undefined,
          placeType,
          latitude: Number(r.latitude),
          longitude: Number(r.longitude),
        });
      }
    } catch {
      // ignore parse failure
    }
  }

  if (nomRes.status === 'fulfilled' && nomRes.value.ok) {
    try {
      const rows = (await nomRes.value.json()) as Array<{
        place_id?: number;
        name?: string;
        addresstype?: string;
        type?: string;
        lat: string;
        lon: string;
        address?: Record<string, string>;
      }>;

      for (const item of rows) {
        const addr = item.address ?? {};
        const rawType = (item.addresstype || item.type || '').toLowerCase();
        const placeType =
          rawType === 'village' || rawType === 'hamlet' || rawType === 'locality'
            ? 'Village / Gaon'
            : rawType === 'town' || rawType === 'municipality'
              ? 'Town'
              : rawType === 'suburb' || rawType === 'neighbourhood'
                ? 'Neighbourhood'
                : 'City';

        const name =
          item.name ||
          addr.village ||
          addr.hamlet ||
          addr.town ||
          addr.city ||
          addr.suburb ||
          clean;

        combined.push({
          id: Number(item.place_id ?? Math.round(Math.random() * 1_000_000)),
          name,
          admin1: addr.state || undefined,
          district: addr.state_district || addr.county || undefined,
          country: addr.country || undefined,
          placeType,
          latitude: Number(item.lat),
          longitude: Number(item.lon),
        });
      }
    } catch {
      // ignore parse failure
    }
  }

  if (photonRes.status === 'fulfilled' && photonRes.value.ok) {
    try {
      const geo = (await photonRes.value.json()) as {
        features?: Array<{
          properties?: {
            osm_id?: number;
            osm_value?: string;
            name?: string;
            city?: string;
            county?: string;
            state?: string;
            country?: string;
          };
          geometry?: { coordinates?: [number, number] };
        }>;
      };
      for (const f of geo.features ?? []) {
        const props = f.properties ?? {};
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const val = (props.osm_value || '').toLowerCase();
        if (['bus_stop', 'secondary', 'residential', 'service', 'footway'].includes(val)) {
          continue;
        }
        const placeType =
          val === 'village' || val === 'hamlet' || val === 'locality'
            ? 'Village / Gaon'
            : val === 'town'
              ? 'Town'
              : val === 'suburb' || val === 'neighbourhood'
                ? 'Neighbourhood'
                : 'City / Area';
        combined.push({
          id: Number(props.osm_id ?? Math.round(Math.random() * 1_000_000)),
          name: props.name || props.city || clean,
          district: props.county || props.city || undefined,
          admin1: props.state || undefined,
          country: props.country || undefined,
          placeType,
          latitude: Number(coords[1]),
          longitude: Number(coords[0]),
        });
      }
    } catch {
      // ignore
    }
  }

  // Deduplicate nearby coordinates with same lowercase name
  const seen = new Set<string>();
  const unique: GeocodeResult[] = [];
  for (const item of combined) {
    if (!Number.isFinite(item.latitude) || !Number.isFinite(item.longitude)) continue;
    const key = `${item.name.toLowerCase()}|${item.latitude.toFixed(1)}|${item.longitude.toFixed(1)}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique.slice(0, 10);
}

export interface NearbyLocality {
  name: string;
  placeType: string;
  lat: number;
  lon: number;
}

/**
 * Reverse geocode lat/lon to a street, village, town, neighborhood, or city label.
 */
export async function reverseGeocodeCoords(
  lat: number,
  lon: number,
  includeStreet = false,
): Promise<{ name: string; country: string }> {
  try {
    const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
    const res = await fetchWithTimeout(nomUrl, 4500, {
      headers: { 'User-Agent': 'AirNest-UrbanAirQuality/1.0' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        name?: string;
        address?: Record<string, string>;
      };
      const addr = data.address ?? {};
      const street = includeStreet ? addr.road || addr.pedestrian || data.name || '' : '';
      const local =
        addr.village ||
        addr.hamlet ||
        addr.town ||
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        '';
      const parent = addr.city || addr.state_district || addr.state || '';
      const country = addr.country || '';

      const primary =
        street && local && !street.toLowerCase().includes(local.toLowerCase())
          ? `${street}, ${local}`
          : local || street;
      const name =
        primary && parent && primary.toLowerCase() !== parent.toLowerCase()
          ? `${primary}, ${parent}`
          : primary || parent || 'Selected Spot';
      return { name, country };
    }
  } catch {
    // fallback below
  }

  try {
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;
    const res = await fetchWithTimeout(bdcUrl, 4000);
    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>;
      const locality = String(data.locality || '').trim();
      const city = String(data.city || data.principalSubdivision || '').trim();
      const country = String(data.countryName || '').trim();
      const displayName =
        locality && city && locality.toLowerCase() !== city.toLowerCase()
          ? `${locality}, ${city}`
          : city || locality || 'Your Area';
      return { name: displayName, country };
    }
  } catch {
    // ignore
  }

  return { name: `Pinned (${lat.toFixed(3)}, ${lon.toFixed(3)})`, country: '' };
}

/**
 * Fetch nearby named neighbourhoods, wards, towns, and surrounding villages around a point
 * via OpenStreetMap Overpass + Photon so the interactive map highlights real local places.
 */
export async function fetchNearbyLocalities(lat: number, lon: number): Promise<NearbyLocality[]> {
  const results: NearbyLocality[] = [];

  try {
    const query = `[out:json][timeout:4];(node["place"~"suburb|neighbourhood|quarter|village|hamlet|town|locality"](around:6500,${lat},${lon});way["place"~"suburb|neighbourhood|quarter|village|hamlet|town|locality"](around:6500,${lat},${lon}););out center 18;`;
    const ovRes = await fetchWithTimeout(
      `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`,
      4500,
    );
    if (ovRes.ok) {
      const json = (await ovRes.json()) as {
        elements?: Array<{
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      for (const el of json.elements ?? []) {
        const name = (el.tags?.['name:en'] || el.tags?.name || '').trim();
        const ptLat = el.lat ?? el.center?.lat;
        const ptLon = el.lon ?? el.center?.lon;
        if (!name || typeof ptLat !== 'number' || typeof ptLon !== 'number') continue;
        const rawType = (el.tags?.place || 'area').toLowerCase();
        const placeType =
          rawType === 'village' || rawType === 'hamlet'
            ? 'Village / Gaon'
            : rawType === 'town'
              ? 'Town'
              : 'Neighbourhood';
        results.push({ name, placeType, lat: ptLat, lon: ptLon });
      }
    }
  } catch {
    // fallback below
  }

  if (results.length < 4) {
    try {
      const photonUrl = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&radius=6&limit=12`;
      const pRes = await fetchWithTimeout(photonUrl, 3500);
      if (pRes.ok) {
        const pJson = (await pRes.json()) as {
          features?: Array<{
            properties?: { name?: string; osm_value?: string };
            geometry?: { coordinates?: [number, number] };
          }>;
        };
        const allowedPlaceValues = new Set([
          'village',
          'hamlet',
          'town',
          'suburb',
          'neighbourhood',
          'quarter',
          'city_district',
          'locality',
          'residential',
        ]);
        for (const f of pJson.features ?? []) {
          const name = f.properties?.name?.trim();
          const coords = f.geometry?.coordinates;
          const val = (f.properties?.osm_value || '').toLowerCase();
          if (!name || !coords || coords.length < 2) continue;
          if (!allowedPlaceValues.has(val)) continue;
          if (
            name.length > 34 ||
            /\b(no entry|restricted|gate|parking|ticket|entrance|building|ministry)\b/i.test(name)
          ) {
            continue;
          }
          const placeType =
            val === 'village' || val === 'hamlet'
              ? 'Village / Gaon'
              : val === 'town'
                ? 'Town'
                : 'Neighbourhood';
          results.push({
            name,
            placeType,
            lat: Number(coords[1]),
            lon: Number(coords[0]),
          });
        }
      }
    } catch {
      // ignore
    }
  }

  const seen = new Set<string>();
  const deduped: NearbyLocality[] = [];
  for (const r of results) {
    if (
      r.name.length > 34 ||
      /\b(no entry|restricted|gate|parking|ticket|entrance)\b/i.test(r.name)
    ) {
      continue;
    }
    const key = r.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(r);
  }
  return deduped.slice(0, 8);
}

/**
 * Build an hourly clean-air routine tailored to forecast slice & user profile.
 */
export function buildCleanAirRoutine(
  air: AirSnapshot,
  profile: UserProfile,
  hourOffset = 0,
): RoutineActivityItem[] {
  const slice = air.hourly.slice(hourOffset, hourOffset + 24);
  const windowData = slice.length >= 6 ? slice : air.hourly.slice(0, 24);

  const sortedByClean = [...windowData].sort((a, b) => a.pm25 - b.pm25);
  const cleanest = sortedByClean[0] ?? air.hourly[0];
  const dirtiest = sortedByClean[sortedByClean.length - 1] ?? air.hourly[0];

  const utcOffsetSeconds = air.location.utcOffsetSeconds ?? 0;
  const formatRange = (iso: string) => {
    const start = getCityLocalDate(iso, utcOffsetSeconds);
    if (!start) return 'Time unavailable';
    const end = new Date(start.getTime() + 2 * 3600_000);
    const fmt = (date: Date) =>
      formatCityTime(date.toISOString(), 0, { hour: 'numeric', minute: '2-digit' });
    return `${fmt(start)} – ${fmt(end)}`;
  };

  const cleanestWindow = cleanest ? formatRange(cleanest.time) : '1:00 PM – 3:00 PM';
  const worstWindow = dirtiest ? formatRange(dirtiest.time) : '7:00 AM – 9:00 AM';
  const currentPm = windowData[0]?.pm25 ?? air.current.pm25;
  const currentAqi = windowData[0]?.usAqi ?? air.current.usAqi;
  const hasSensitive =
    profile.members.includes('kids') ||
    profile.members.includes('elderly') ||
    profile.members.includes('asthma') ||
    profile.members.includes('pregnant');

  const highSmog = currentAqi > 150;
  const extremeSmog = currentAqi > 220;

  return [
    {
      id: 'morning-walk',
      activity: 'Morning Walk',
      bestWindow: highSmog ? cleanestWindow : '7:00 AM – 8:30 AM',
      avoidWindow: worstWindow,
      status: extremeSmog ? 'AVOID' : highSmog ? 'CAUTION' : 'DO',
      why: highSmog
        ? `Morning cold air traps heavy smog near streets (${Math.round(dirtiest?.pm25 ?? currentPm)} µg/m³); walking during ${cleanestWindow} cuts what you breathe in.`
        : `Low smog (${Math.round(currentPm)} µg/m³) makes morning walks safe away from main roads.`,
      impactChip: `−${Math.max(12, Math.round((dirtiest?.pm25 ?? currentPm) - (cleanest?.pm25 ?? currentPm * 0.6)))} µg/m³ peak`,
      ugHrsDelta: highSmog ? -42 : 12,
    },
    {
      id: 'kids-play',
      activity: "Kids' Outdoor Play",
      bestWindow: cleanestWindow,
      avoidWindow: worstWindow,
      status: extremeSmog ? 'AVOID' : currentAqi > 120 && hasSensitive ? 'CAUTION' : 'DO',
      why: extremeSmog
        ? 'Kids breathe ~2× more air per kg than adults; today is much safer for indoor games.'
        : `Outdoor play during ${cleanestWindow} uses the cleanest daytime hours and protects young lungs.`,
      impactChip: `−${Math.round(currentPm * 0.45)} µg/m³ less smog`,
      ugHrsDelta: extremeSmog ? -55 : 18,
    },
    {
      id: 'school-commute',
      activity: 'School & Work Travel',
      bestWindow:
        profile.areaType === 'village'
          ? 'Snug N95 / covered van away from dust'
          : 'Closed car/metro or N95',
      avoidWindow: 'Dusty main road / rush hour without mask',
      status: highSmog ? 'CAUTION' : 'DO',
      why:
        profile.areaType === 'village'
          ? 'Kaccha/tractor roads kick up heavy dust and crop smoke; a damp cloth helps short rides, and an N95 blocks fine smoke.'
          : profile.commuteMode === 'walk' ||
              profile.commuteMode === 'bike' ||
              profile.commuteMode === 'two-wheeler'
            ? 'Open-road travel breathes 2–3× more traffic smoke; a tight N95 mask cuts ~85–90% of it.'
            : 'Closed metro or AC bus blocks a lot more road smoke than open bikes or walking.',
      impactChip: `−${Math.round(currentPm * 0.65)} µg/m³ w/ N95`,
      ugHrsDelta: -36,
    },
    {
      id: 'exercise',
      activity: 'Cardio / Exercise',
      bestWindow: highSmog ? 'Indoor mat / clean-air gym' : cleanestWindow,
      avoidWindow: worstWindow,
      status: highSmog ? 'AVOID' : 'DO',
      why: 'Hard exercise makes you breathe 4–6× faster, pulling smoky outdoor air deep into the lungs.',
      impactChip: `−${Math.round(currentPm * 0.72)} µg/m³ lung dose`,
      ugHrsDelta: -64,
    },
    {
      id: 'ventilation',
      activity: 'Opening Windows',
      bestWindow: `${cleanestWindow} (20–25 mins)`,
      avoidWindow: '6:00 PM – 10:00 AM',
      status: extremeSmog ? 'CAUTION' : 'DO',
      why: `Warm afternoon air lifts trapped smog (~${Math.round(cleanest?.boundaryLayerHeight ?? 620)} m high), making ${cleanestWindow} the safest time to bring fresh air inside.`,
      impactChip: `−${Math.round(Math.max(15, currentPm * 0.25))} µg/m³ outside smoke`,
      ugHrsDelta: -32,
    },
    {
      id: 'laundry',
      activity: 'Drying Clothes',
      bestWindow: cleanestWindow,
      avoidWindow: 'Late night / smoky evenings',
      status: currentAqi > 200 ? 'CAUTION' : 'DO',
      why: 'Drying wet clothes in bedrooms makes rooms damp (>65% humidity), which grows dust mites and mold; dry on an airy afternoon balcony.',
      impactChip: 'Avoids indoor dampness',
      ugHrsDelta: -10,
    },
    {
      id: 'cooking',
      activity: 'Cooking & Kitchen Air',
      bestWindow:
        profile.cookingFuel === 'biomass'
          ? 'Open courtyard + dry wood / LPG'
          : 'Chimney / fan ON + pot lids on',
      avoidWindow: 'Closed smoky kitchen / wet wood',
      status: profile.cookingFuel === 'biomass' ? 'AVOID' : 'DO',
      why:
        profile.cookingFuel === 'biomass'
          ? 'Indoor chulha smoke can spike PM2.5 to 300–1,000+ µg/m³; cook in an airy space with kids upwind, use dry wood, or switch to LPG.'
          : 'Frying and tadka create thick cooking smoke; switching on your exhaust or opening a kitchen window with lids on cuts smoke by ~55%.',
      impactChip: '−38 µg/m³ cooking spike',
      ugHrsDelta: -38,
    },
    {
      id: 'errands',
      activity: 'Market & Daily Errands',
      bestWindow: cleanestWindow,
      avoidWindow: `${worstWindow} peak traffic`,
      status: extremeSmog ? 'CAUTION' : 'DO',
      why: 'Combining short market trips into one afternoon run avoids heavy evening traffic smoke.',
      impactChip: `−${Math.round(currentPm * 0.3)} µg/m³ + CO₂ cut`,
      ugHrsDelta: -24,
    },
  ];
}
