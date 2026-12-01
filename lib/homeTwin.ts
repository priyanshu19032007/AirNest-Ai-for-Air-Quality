export type HomeTemplateId = '1bhk' | '2bhk' | '3bhk' | 'independent';

export interface HomeRoomState {
  id: string;
  name: string;
  role: 'living' | 'bedroom' | 'kids' | 'kitchen';
  volumeM3: number;
  windowOpen: boolean;
  doorSealed: boolean;
  purifierOn: boolean;
  purifierCadrM3h: number;
  acRecirculating: boolean;
  cookingActive: boolean;
  incenseActive: boolean;
  // Isometric 2.5D polygon placement
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomSimulationResult extends HomeRoomState {
  ach: number;
  penetrationFactor: number;
  effectiveCadrM3h: number;
  sourceUgPerHr: number;
  estimatedPm25: number;
  steadyStatePm25: number;
  status: 'clean' | 'moderate' | 'elevated' | 'heavy';
}

export interface HomeTwinSummary {
  rooms: RoomSimulationResult[];
  averageIndoorPm25: number;
  livingPm25: number;
  bedroomPm25: number;
  cleanestSleepRoom: RoomSimulationResult;
  recommendation: string;
  calibrationDelta: number;
}

export const HOME_TEMPLATES: Record<
  HomeTemplateId,
  { label: string; rooms: HomeRoomState[] }
> = {
  '1bhk': {
    label: '1 BHK Flat',
    rooms: [
      {
        id: 'living',
        name: 'Living Room',
        role: 'living',
        volumeM3: 48,
        windowOpen: false,
        doorSealed: true,
        purifierOn: false,
        purifierCadrM3h: 260,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 60,
        y: 120,
        w: 230,
        h: 170,
      },
      {
        id: 'master-bed',
        name: 'Bedroom',
        role: 'bedroom',
        volumeM3: 36,
        windowOpen: false,
        doorSealed: true,
        purifierOn: true,
        purifierCadrM3h: 280,
        acRecirculating: true,
        cookingActive: false,
        incenseActive: false,
        x: 310,
        y: 120,
        w: 210,
        h: 170,
      },
      {
        id: 'kitchen',
        name: 'Kitchen',
        role: 'kitchen',
        volumeM3: 24,
        windowOpen: true,
        doorSealed: false,
        purifierOn: false,
        purifierCadrM3h: 0,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 540,
        y: 145,
        w: 160,
        h: 145,
      },
    ],
  },
  '2bhk': {
    label: '2 BHK Flat',
    rooms: [
      {
        id: 'living',
        name: 'Living Room',
        role: 'living',
        volumeM3: 58,
        windowOpen: false,
        doorSealed: false,
        purifierOn: false,
        purifierCadrM3h: 300,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 55,
        y: 95,
        w: 220,
        h: 195,
      },
      {
        id: 'master-bed',
        name: 'Master Bedroom',
        role: 'bedroom',
        volumeM3: 40,
        windowOpen: false,
        doorSealed: true,
        purifierOn: true,
        purifierCadrM3h: 320,
        acRecirculating: true,
        cookingActive: false,
        incenseActive: false,
        x: 295,
        y: 95,
        w: 195,
        h: 145,
      },
      {
        id: 'kids-room',
        name: 'Kids Room',
        role: 'kids',
        volumeM3: 34,
        windowOpen: false,
        doorSealed: true,
        purifierOn: false,
        purifierCadrM3h: 240,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 295,
        y: 255,
        w: 195,
        h: 120,
      },
      {
        id: 'kitchen',
        name: 'Kitchen',
        role: 'kitchen',
        volumeM3: 26,
        windowOpen: true,
        doorSealed: false,
        purifierOn: false,
        purifierCadrM3h: 0,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 510,
        y: 110,
        w: 195,
        h: 170,
      },
    ],
  },
  '3bhk': {
    label: '3 BHK Family Home',
    rooms: [
      {
        id: 'living',
        name: 'Living & Dining',
        role: 'living',
        volumeM3: 68,
        windowOpen: false,
        doorSealed: false,
        purifierOn: false,
        purifierCadrM3h: 320,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 50,
        y: 90,
        w: 220,
        h: 220,
      },
      {
        id: 'master-bed',
        name: 'Master Bedroom',
        role: 'bedroom',
        volumeM3: 42,
        windowOpen: false,
        doorSealed: true,
        purifierOn: true,
        purifierCadrM3h: 340,
        acRecirculating: true,
        cookingActive: false,
        incenseActive: false,
        x: 290,
        y: 90,
        w: 200,
        h: 135,
      },
      {
        id: 'kids-room',
        name: 'Kids & Elders Room',
        role: 'kids',
        volumeM3: 36,
        windowOpen: false,
        doorSealed: true,
        purifierOn: false,
        purifierCadrM3h: 260,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 290,
        y: 240,
        w: 200,
        h: 130,
      },
      {
        id: 'kitchen',
        name: 'Kitchen',
        role: 'kitchen',
        volumeM3: 28,
        windowOpen: true,
        doorSealed: false,
        purifierOn: false,
        purifierCadrM3h: 0,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 510,
        y: 110,
        w: 195,
        h: 165,
      },
    ],
  },
  independent: {
    label: 'Independent House / Courtyard',
    rooms: [
      {
        id: 'living',
        name: 'Front Verandah / Hall',
        role: 'living',
        volumeM3: 64,
        windowOpen: false,
        doorSealed: false,
        purifierOn: false,
        purifierCadrM3h: 280,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 50,
        y: 95,
        w: 220,
        h: 205,
      },
      {
        id: 'master-bed',
        name: 'Inner Bedroom',
        role: 'bedroom',
        volumeM3: 42,
        windowOpen: false,
        doorSealed: true,
        purifierOn: true,
        purifierCadrM3h: 320,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 290,
        y: 95,
        w: 205,
        h: 145,
      },
      {
        id: 'kids-room',
        name: 'Study / Kids Room',
        role: 'kids',
        volumeM3: 34,
        windowOpen: false,
        doorSealed: true,
        purifierOn: false,
        purifierCadrM3h: 240,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 290,
        y: 255,
        w: 205,
        h: 120,
      },
      {
        id: 'kitchen',
        name: 'Kitchen / Courtyard',
        role: 'kitchen',
        volumeM3: 32,
        windowOpen: true,
        doorSealed: false,
        purifierOn: false,
        purifierCadrM3h: 0,
        acRecirculating: false,
        cookingActive: false,
        incenseActive: false,
        x: 515,
        y: 110,
        w: 190,
        h: 165,
      },
    ],
  },
};

/**
 * Single-zone mass-balance ODE analytical step:
 * dC/dt = ACH * (P * C_out - C) - (CADR / V) * C + S / V
 */
export function stepRoomMassBalance(params: {
  initialPm25: number;
  outdoorPm25: number;
  ach: number;
  penetrationFactor: number;
  cadrM3h: number;
  volumeM3: number;
  sourceUgPerHr: number;
  dtHours: number;
}): { nextPm25: number; steadyStatePm25: number } {
  const {
    initialPm25,
    outdoorPm25,
    ach,
    penetrationFactor,
    cadrM3h,
    volumeM3,
    sourceUgPerHr,
    dtHours,
  } = params;

  const safeV = Math.max(10, volumeM3);
  const lossRate = Math.max(0.05, ach + cadrM3h / safeV);
  const inflowRate = ach * penetrationFactor * Math.max(0, outdoorPm25) + sourceUgPerHr / safeV;
  const steadyStatePm25 = Math.max(3, inflowRate / lossRate);
  const nextPm25 = Math.max(
    3,
    steadyStatePm25 + (initialPm25 - steadyStatePm25) * Math.exp(-lossRate * dtHours),
  );

  return {
    nextPm25: Math.round(nextPm25 * 10) / 10,
    steadyStatePm25: Math.round(steadyStatePm25 * 10) / 10,
  };
}

export function computeRoomPhysics(
  room: HomeRoomState,
  outdoorPm25: number,
  calibrationRatio = 1,
): RoomSimulationResult {
  const ach = room.windowOpen ? 3.2 : room.doorSealed ? 0.36 : 0.85;
  const penetrationFactor = room.windowOpen ? 0.96 : room.doorSealed ? 0.62 : 0.78;
  const effectiveCadrM3h =
    (room.purifierOn ? room.purifierCadrM3h : 0) + (room.acRecirculating ? 45 : 0);

  let sourceUgPerHr = 120; // baseline human/dust resuspension
  if (room.cookingActive) {
    sourceUgPerHr += room.windowOpen ? 3800 : 7500;
  }
  if (room.incenseActive) {
    sourceUgPerHr += 5200;
  }

  // Evaluate 45-minute representative transient from typical baseline indoor infiltration
  const initialPm25 = Math.max(8, outdoorPm25 * 0.68);
  const { nextPm25, steadyStatePm25 } = stepRoomMassBalance({
    initialPm25,
    outdoorPm25,
    ach,
    penetrationFactor,
    cadrM3h: effectiveCadrM3h,
    volumeM3: room.volumeM3,
    sourceUgPerHr,
    dtHours: 0.75,
  });

  const calibratedPm25 = Math.max(3, Math.round(nextPm25 * calibrationRatio * 10) / 10);
  const status: RoomSimulationResult['status'] =
    calibratedPm25 <= 25
      ? 'clean'
      : calibratedPm25 <= 60
        ? 'moderate'
        : calibratedPm25 <= 130
          ? 'elevated'
          : 'heavy';

  return {
    ...room,
    ach,
    penetrationFactor,
    effectiveCadrM3h,
    sourceUgPerHr,
    estimatedPm25: calibratedPm25,
    steadyStatePm25: Math.round(steadyStatePm25 * calibrationRatio * 10) / 10,
    status,
  };
}

export function simulateHomeTwin(
  rooms: HomeRoomState[],
  outdoorPm25: number,
  manualSensorPm25?: number | null,
): HomeTwinSummary {
  const uncalibrated = rooms.map((r) => computeRoomPhysics(r, outdoorPm25, 1));
  const rawLiving =
    uncalibrated.find((r) => r.role === 'living')?.estimatedPm25 ??
    uncalibrated[0]?.estimatedPm25 ??
    outdoorPm25 * 0.65;

  const calibrationRatio =
    typeof manualSensorPm25 === 'number' && manualSensorPm25 > 0 && rawLiving > 0
      ? Math.min(2.2, Math.max(0.35, manualSensorPm25 / rawLiving))
      : 1;

  const simulated = rooms.map((r) => computeRoomPhysics(r, outdoorPm25, calibrationRatio));
  const avg =
    simulated.reduce((acc, r) => acc + r.estimatedPm25, 0) / Math.max(1, simulated.length);
  const living =
    simulated.find((r) => r.role === 'living')?.estimatedPm25 ?? Math.round(avg * 10) / 10;
  const bedrooms = simulated.filter((r) => r.role === 'bedroom' || r.role === 'kids');
  const cleanestSleepRoom =
    [...(bedrooms.length > 0 ? bedrooms : simulated)].sort(
      (a, b) => a.estimatedPm25 - b.estimatedPm25,
    )[0] ?? simulated[0];

  const cleanestPctCleaner =
    living > cleanestSleepRoom.estimatedPm25
      ? Math.round(((living - cleanestSleepRoom.estimatedPm25) / living) * 100)
      : 0;

  let recommendation = '';
  const activeCooking = simulated.find((r) => r.cookingActive && !r.windowOpen);
  const activeIncense = simulated.find((r) => r.incenseActive);

  if (activeIncense) {
    recommendation = `Turn off incense/coils in ${activeIncense.name} to immediately remove +${Math.round(activeIncense.sourceUgPerHr / activeIncense.volumeM3)} µg/m³/h indoor load.`;
  } else if (activeCooking) {
    recommendation = `Open kitchen exhaust/window while cooking in ${activeCooking.name} so plumes do not drift into sleeping rooms.`;
  } else if (cleanestPctCleaner >= 15) {
    recommendation = `Tonight, have kids/elders sleep in ${cleanestSleepRoom.name}: estimated ${cleanestPctCleaner}% cleaner air (${cleanestSleepRoom.estimatedPm25} vs ${living} µg/m³ in ${simulated[0]?.name}).`;
  } else {
    recommendation = `Seal door gaps and run filtration in ${cleanestSleepRoom.name} to drop sleeping PM2.5 below ${Math.round(cleanestSleepRoom.estimatedPm25 * 0.6)} µg/m³.`;
  }

  return {
    rooms: simulated,
    averageIndoorPm25: Math.round(avg * 10) / 10,
    livingPm25: living,
    bedroomPm25: cleanestSleepRoom.estimatedPm25,
    cleanestSleepRoom,
    recommendation,
    calibrationDelta: Math.round((calibrationRatio - 1) * 100),
  };
}
