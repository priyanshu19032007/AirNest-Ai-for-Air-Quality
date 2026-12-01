import { calculateMemberDailyDose, type FamilyDoseMember } from './doseCalc';
import { simulateHomeTwin, type HomeRoomState } from './homeTwin';
import type { AirSnapshot, ExposureContext } from './schema';

/**
 * Builds combined Dose Meter + Home Air Twin exposure summary sent to GenAI endpoints.
 */
export function buildExposureContextPayload(params: {
  air: AirSnapshot;
  familyMembers: FamilyDoseMember[];
  rooms: HomeRoomState[];
  manualSensorPm25: number | null;
  calendarClashes?: string[];
}): NonNullable<ExposureContext> {
  const { air, familyMembers, rooms, manualSensorPm25, calendarClashes } = params;
  const homeSummary = simulateHomeTwin(rooms, air.current.pm25, manualSensorPm25);

  const familyDoses = familyMembers.map((member) => {
    const room =
      homeSummary.rooms.find((r) => r.id === member.roomId) ?? homeSummary.cleanestSleepRoom;
    const d = calculateMemberDailyDose({
      member,
      indoorPm25: room?.estimatedPm25 ?? homeSummary.averageIndoorPm25,
      outdoorPm25: air.current.pm25,
    });
    return {
      name: member.name,
      ageGroup: member.ageGroup,
      totalDoseUg: d.totalDoseUg,
      dosePerKg: d.dosePerKg,
    };
  });

  return {
    familyDoses,
    homeRooms: homeSummary.rooms.map((r) => ({
      name: r.name,
      estimatedPm25: r.estimatedPm25,
    })),
    cleanestRoom: homeSummary.cleanestSleepRoom.name,
    ...(calendarClashes && calendarClashes.length > 0 ? { calendarClashes } : {}),
  };
}
