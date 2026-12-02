import { describe, expect, it } from 'vitest';
import { HOME_TEMPLATES, simulateHomeTwin, stepRoomMassBalance } from '@/lib/homeTwin';
import {
  analyzeCalendarClashes,
  buildManualEventIcs,
  buildSampleFamilyIcs,
  parseIcsCalendarOnDevice,
} from '@/lib/icsShield';
import {
  aggregateKAnonymousCells,
  buildCivicActionLetter,
  snapTo500mGrid,
} from '@/lib/mohallaMesh';
import { buildBaselineLogs, summarizeSmogReplay } from '@/lib/smogReplay';
import { getDemoDelhiWinterSnapshot } from '@/lib/demoData';

describe('homeTwin physics & signature features', () => {
  it('reduces room steady-state PM2.5 when purifier CADR increases or windows seal', () => {
    const dirtyRoom = stepRoomMassBalance({
      initialPm25: 180,
      outdoorPm25: 250,
      ach: 3.2,
      penetrationFactor: 0.96,
      cadrM3h: 0,
      volumeM3: 40,
      sourceUgPerHr: 120,
      dtHours: 1,
    });
    const cleanRoom = stepRoomMassBalance({
      initialPm25: 180,
      outdoorPm25: 250,
      ach: 0.36,
      penetrationFactor: 0.62,
      cadrM3h: 320,
      volumeM3: 40,
      sourceUgPerHr: 120,
      dtHours: 1,
    });

    expect(cleanRoom.nextPm25).toBeLessThan(dirtyRoom.nextPm25);
    expect(cleanRoom.steadyStatePm25).toBeLessThan(dirtyRoom.steadyStatePm25);
  });

  it('simulates full 2BHK Home Twin and recommends cleanest sleep room', () => {
    const summary = simulateHomeTwin(HOME_TEMPLATES['2bhk'].rooms, 240);
    expect(summary.rooms.length).toBe(4);
    expect(summary.cleanestSleepRoom.id).toBe('master-bed');
    expect(summary.recommendation).toContain('Master Bedroom');
  });

  it('parses local .ics calendar and flags high-AQI clashes with Parents WhatsApp draft', () => {
    const demo = getDemoDelhiWinterSnapshot();
    const ics = buildSampleFamilyIcs();
    const report = analyzeCalendarClashes(ics, demo.hourly, 'New Delhi');
    expect(report.totalScannedEvents).toBeGreaterThanOrEqual(2);
    expect(report.clashes.length).toBeGreaterThan(0);
    expect(report.whatsappDraft).toContain('New Delhi');
  });

  it('creates a valid single-event calendar for manual time checks', () => {
    const start = new Date(Date.now() + 2 * 60 * 60_000);
    const expectedStart = new Date(start);
    expectedStart.setUTCMilliseconds(0);
    const ics = buildManualEventIcs('Outdoor, school; walk', start);
    const [event] = parseIcsCalendarOnDevice(ics);

    expect(event.summary).toBe('Outdoor, school; walk');
    expect(event.startIso).toBe(expectedStart.toISOString());
  });

  it('enforces 500m grid blurring and k-anonymity >= 3 reports in Mohalla Mesh', () => {
    const cellA = snapTo500mGrid(28.6139, 77.209);
    const cellB = snapTo500mGrid(28.7041, 77.1025);

    const reports = [
      { id: '1', ...cellA, hazeRating: 4 as const, reportType: 'haze' as const, createdAt: '' },
      { id: '2', ...cellA, hazeRating: 5 as const, reportType: 'burning' as const, createdAt: '' },
      { id: '3', ...cellA, hazeRating: 4 as const, reportType: 'haze' as const, createdAt: '' },
      // Only 2 reports in cellB -> MUST be hidden for k-anonymity
      { id: '4', ...cellB, hazeRating: 5 as const, reportType: 'burning' as const, createdAt: '' },
      { id: '5', ...cellB, hazeRating: 5 as const, reportType: 'burning' as const, createdAt: '' },
    ];

    const visible = aggregateKAnonymousCells(reports, 3);
    expect(visible.length).toBe(1);
    expect(visible[0].cellId).toBe(cellA.cellId);

    const letter = buildCivicActionLetter({
      recipient: 'school',
      cityName: 'New Delhi',
      usAqi: 380,
      pm25: 288,
      inversionRisk: 'Severe',
    });
    expect(letter).toContain('AQI 380');
  });

  it('computes 7d and 30d Smog Replay timelines and biggest single win', () => {
    const logs = buildBaselineLogs(200, 30);
    const r7 = summarizeSmogReplay(logs, 7);
    const r30 = summarizeSmogReplay(logs, 30);
    expect(r7.days).toBe(7);
    expect(r30.days).toBe(30);
    expect(r30.totalActualDoseUg).toBeGreaterThan(r30.totalPlanDoseUg);
    expect(r30.biggestSingleWin.doseSavedUg).toBeGreaterThan(0);
  });
});
