import { RAD_TO_DEG } from './angles';

export const MOTION_FULL_SCALE_RAD_PER_SECOND = 0.5;

export function motionLevel(gyroMagnitude: number): number {
  if (!Number.isFinite(gyroMagnitude) || gyroMagnitude <= 0) return 0;
  return Math.min(1, gyroMagnitude / MOTION_FULL_SCALE_RAD_PER_SECOND);
}

export function motionDegreesPerSecond(gyroMagnitude: number): number {
  if (!Number.isFinite(gyroMagnitude)) return 0;
  return Math.max(0, gyroMagnitude) * RAD_TO_DEG;
}
