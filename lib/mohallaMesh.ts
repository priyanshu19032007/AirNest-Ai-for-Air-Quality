export type MohallaReportType = 'haze' | 'burning' | 'dust';

export interface MohallaRawReport {
  id: string;
  cellId: string;
  gridLat: number;
  gridLon: number;
  hazeRating: 1 | 2 | 3 | 4 | 5; // 1 = crisp, 5 = severe smog
  reportType: MohallaReportType;
  createdAt: string;
  areaLabel?: string;
}

export interface MohallaGridCell {
  cellId: string;
  gridLat: number;
  gridLon: number;
  reportCount: number;
  avgHazeRating: number;
  estimatedPm25Equivalent: number;
  dominantType: MohallaReportType;
  areaLabel?: string;
}

export const MIN_K_ANONYMITY_REPORTS = 3;
const GRID_STEP_DEG = 0.0045; // ~500m grid resolution

/**
 * Privacy-preserving location blur: snaps any GPS coordinates to ~500m grid cell center.
 * Exact GPS coordinates are NEVER stored or transmitted.
 */
export function snapTo500mGrid(lat: number, lon: number): {
  cellId: string;
  gridLat: number;
  gridLon: number;
} {
  const gridLat = Math.round((Math.round(lat / GRID_STEP_DEG) * GRID_STEP_DEG) * 10000) / 10000;
  const gridLon = Math.round((Math.round(lon / GRID_STEP_DEG) * GRID_STEP_DEG) * 10000) / 10000;
  return {
    cellId: `${gridLat.toFixed(4)}_${gridLon.toFixed(4)}`,
    gridLat,
    gridLon,
  };
}

/**
 * Aggregate raw reports and enforce k-anonymity: cells with < 3 reports are NOT exposed.
 */
export function aggregateKAnonymousCells(
  reports: MohallaRawReport[],
  minReports = MIN_K_ANONYMITY_REPORTS,
): MohallaGridCell[] {
  const grouped = new Map<string, MohallaRawReport[]>();
  for (const r of reports) {
    const arr = grouped.get(r.cellId) ?? [];
    arr.push(r);
    grouped.set(r.cellId, arr);
  }

  const cells: MohallaGridCell[] = [];
  for (const [cellId, items] of Array.from(grouped.entries())) {
    if (items.length < minReports) continue; // k-anonymity privacy guard

    const avgHaze =
      items.reduce((s: number, item: MohallaRawReport) => s + item.hazeRating, 0) / items.length;
    const typeCounts: Record<MohallaReportType, number> = {
      haze: 0,
      burning: 0,
      dust: 0,
    };
    for (const item of items) {
      typeCounts[item.reportType] += 1;
    }
    const dominantType = (Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      'haze') as MohallaReportType;

    // Approximate visual haze rating (1..5) mapped to PM2.5 band for station comparison
    const estimatedPm25Equivalent = Math.round(avgHaze * 52 - 22);

    const areaLabel = items.find((i) => i.areaLabel)?.areaLabel;

    cells.push({
      cellId,
      gridLat: items[0].gridLat,
      gridLon: items[0].gridLon,
      reportCount: items.length,
      avgHazeRating: Math.round(avgHaze * 10) / 10,
      estimatedPm25Equivalent: Math.max(12, estimatedPm25Equivalent),
      dominantType,
      ...(areaLabel ? { areaLabel } : {}),
    });
  }

  return cells;
}

/**
 * Seed realistic k-anonymous sample cells around ANY selected city, town, or village
 * so the heatmap updates precisely when switching places without requiring a backend.
 */
export function buildSeedMohallaReports(
  centerLat: number,
  centerLon: number,
  nearbySpots?: Array<{ name: string; lat: number; lon: number }>,
): MohallaRawReport[] {
  const reports: MohallaRawReport[] = [];
  let seq = 1;
  const centerTag = `${centerLat.toFixed(2)}_${centerLon.toFixed(2)}`;

  if (nearbySpots && nearbySpots.length > 0) {
    const types: MohallaReportType[] = ['haze', 'burning', 'dust', 'haze'];
    const ratings: Array<1 | 2 | 3 | 4 | 5> = [4, 3, 5, 2];

    nearbySpots.slice(0, 5).forEach((spot, idx) => {
      const snapped = snapTo500mGrid(spot.lat, spot.lon);
      const count = idx === 0 ? 4 : 3;
      const rating = ratings[idx % ratings.length];
      const type = types[idx % types.length];
      for (let i = 0; i < count; i++) {
        reports.push({
          id: `seed-${centerTag}-${seq++}`,
          cellId: snapped.cellId,
          gridLat: snapped.gridLat,
          gridLon: snapped.gridLon,
          hazeRating: rating,
          reportType: type,
          areaLabel: spot.name,
          createdAt: new Date(Date.now() - seq * 600_000).toISOString(),
        });
      }
    });
    return reports;
  }

  const offsets: Array<[number, number, 1 | 2 | 3 | 4 | 5, MohallaReportType, number, string]> = [
    [0, 0, 4, 'haze', 4, 'Main Chowk / Center'],
    [0.005, 0.004, 5, 'burning', 3, 'North Ward / Road'],
    [-0.005, -0.004, 3, 'dust', 3, 'South Junction'],
    [0.009, -0.006, 2, 'haze', 3, 'Outer Colony / Basti'],
  ];

  for (const [dLat, dLon, rating, type, count, label] of offsets) {
    const snapped = snapTo500mGrid(centerLat + dLat, centerLon + dLon);
    for (let i = 0; i < count; i++) {
      reports.push({
        id: `seed-${centerTag}-${seq++}`,
        cellId: snapped.cellId,
        gridLat: snapped.gridLat,
        gridLon: snapped.gridLon,
        hazeRating: rating,
        reportType: type,
        areaLabel: label,
        createdAt: new Date(Date.now() - seq * 600_000).toISOString(),
      });
    }
  }
  return reports;
}

/**
 * On-device Smog Lens photo haze estimator (never uploads photos to any server).
 * Measures mid-sky luminance & local contrast ratio on an offscreen HTMLCanvasElement.
 */
export async function estimateHazeFromImageOnDevice(
  file: File,
): Promise<{ rating: 1 | 2 | 3 | 4 | 5; contrastScore: number; label: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve({ rating: 3, contrastScore: 50, label: 'Moderate Haze' });
          return;
        }
        ctx.drawImage(img, 0, 0, 96, 96);
        const data = ctx.getImageData(0, 0, 96, 96).data;

        let sum = 0;
        let sumSq = 0;
        const n = 96 * 96;
        for (let i = 0; i < data.length; i += 4) {
          const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          sum += lum;
          sumSq += lum * lum;
        }
        const mean = sum / n;
        const variance = Math.max(0, sumSq / n - mean * mean);
        const stdDev = Math.sqrt(variance);

        // Low contrast & bright milky sky/grey scattering implies denser haze
        const contrastScore = Math.min(100, Math.round((stdDev / 85) * 100));
        const rating: 1 | 2 | 3 | 4 | 5 =
          contrastScore >= 76
            ? 1
            : contrastScore >= 58
              ? 2
              : contrastScore >= 40
                ? 3
                : contrastScore >= 24
                  ? 4
                  : 5;

        const labels: Record<number, string> = {
          1: 'Crisp Visibility',
          2: 'Light Mist',
          3: 'Moderate Haze',
          4: 'Dense Smog',
          5: 'Severe Whiteout Smog',
        };

        URL.revokeObjectURL(objectUrl);
        resolve({ rating, contrastScore, label: labels[rating] });
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve({ rating: 3, contrastScore: 50, label: 'Moderate Haze' });
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ rating: 3, contrastScore: 50, label: 'Moderate Haze' });
    };

    img.src = objectUrl;
  });
}

export type CivicRecipient = 'school' | 'rwa' | 'municipal';

export function buildCivicActionLetter(params: {
  recipient: CivicRecipient;
  cityName: string;
  usAqi: number;
  pm25: number;
  inversionRisk: string;
}): string {
  const { recipient, cityName, usAqi, pm25, inversionRisk } = params;
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const addressee =
    recipient === 'school'
      ? 'The Principal & School Management'
      : recipient === 'rwa'
        ? 'The President & Residents Welfare Association (RWA)'
        : 'The Municipal Commissioner & Local Pollution Control Officer';

  const asks =
    recipient === 'school'
      ? [
          '1. Move morning assemblies and physical education indoors whenever local US AQI exceeds 200 (and halt all outdoor sports above AQI 300).',
          '2. Keep classroom windows closed during morning inversion peaks and run brief cross-ventilation only during afternoon dips.',
          '3. Encourage child-sized KF94/N95 masks during school bus/van transit days with high smog.',
        ]
      : recipient === 'rwa'
        ? [
            '1. Strictly enforce zero leaf, garden waste, and night security-guard bonfire burning inside and around our society perimeter.',
            '2. Provide electric warmers/thermals for security staff and sprinkle water on dusty internal driveways.',
            '3. Share daily clean ventilation hours on the society WhatsApp noticeboard.',
          ]
        : [
            '1. Enforce immediate bans on open municipal waste and dry-leaf burning in our 500 m neighborhood grid.',
            '2. Deploy mechanized sweeping and water sprinkling on high-PM10 arterial roads during morning hours.',
            '3. Issue clear public health advisories when thermal inversion traps pollutants near ground level.',
          ];

  return [
    `Date: ${dateStr}`,
    `To: ${addressee}`,
    `Location: ${cityName}`,
    ``,
    `Subject: Urgent Request for Clean-Air Protective Action (Current US AQI: ${usAqi}, PM2.5: ${pm25} µg/m³)`,
    ``,
    `Dear Sir / Madam,`,
    ``,
    `As families living in ${cityName}, we are writing with concern regarding today's elevated air pollution readings (US AQI ${usAqi}, PM2.5 ${pm25} µg/m³, with ${inversionRisk} atmospheric inversion trapping pollutants at breathing height).`,
    ``,
    `To protect children, elderly residents, and people with asthma/COPD, we respectfully request the following immediate, practical measures:`,
    ...asks,
    ``,
    `Thank you for prioritizing our community's respiratory health.`,
    ``,
    `Sincerely,`,
    `Concerned Residents of ${cityName}`,
    `(Prepared with live atmospheric data via AirNest)`,
  ].join('\n');
}
