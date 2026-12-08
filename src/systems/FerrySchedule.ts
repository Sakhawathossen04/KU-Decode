export const BOARDING_MS = 1800;
export const WARNING_MS = 850;
export const DOCK_MS = BOARDING_MS + WARNING_MS;

export interface FerryState {
  returning: boolean;
  docked: boolean;
  remaining: number;
  position: number;
}

/**
 * Pure schedule calculator for the Jowar Ferry cycle:
 * Docked (BOARD -> LAST CALL) -> CROSSING -> Docked -> RETURNING.
 */
export function ferryPosition(elapsed: number, travelMs: number): FerryState {
  const legDuration = DOCK_MS + Math.max(1, travelMs);
  const time = Math.max(0, elapsed) % (2 * legDuration);
  const returning = time >= legDuration;
  const leg = time - (returning ? legDuration : 0);
  const docked = leg < DOCK_MS;
  const remaining = docked ? DOCK_MS - leg : 0;
  const progress = docked ? 0 : Math.min(1, (leg - DOCK_MS) / Math.max(1, travelMs));
  return {
    returning,
    docked,
    remaining,
    position: returning ? 1 - progress : progress,
  };
}
