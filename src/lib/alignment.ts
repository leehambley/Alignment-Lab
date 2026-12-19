import { angleDifferenceDegrees, averageAnglesDegrees, normalizeAngleDegrees } from './angles';

export type WheelId = 'RL' | 'RR' | 'FL' | 'FR';
export type AxleId = 'front' | 'rear';
export type Confidence = 'high' | 'medium' | 'low';

export type WheelVisit = {
  wheel: WheelId;
  yawDeg: number;
  timestampMs: number;
};

export type AxleResult = {
  left: number;
  right: number;
  totalToeDeg: number;
  driftDegPerSecond: number;
  repeatabilityDeg: number;
  confidence: Confidence;
};

export type AlignmentResult = {
  front: AxleResult;
  rear: AxleResult;
  frontLeftRelativeToRearDeg: number;
  frontRightRelativeToRearDeg: number;
  rearLeftRelativeToThrustDeg: number;
  rearRightRelativeToThrustDeg: number;
  valid: boolean;
  message: string | null;
};

// Each wheel is visited twice. The second visit lets the solver distinguish
// gyroscope drift from a wheel that was mounted in a different place.
export const TOE_SEQUENCE: WheelId[] = ['RL', 'RR', 'RL', 'RR', 'FR', 'FL', 'FR', 'FL'];

export const WHEEL_NAMES: Record<WheelId, string> = {
  RL: 'Rear left',
  RR: 'Rear right',
  FL: 'Front left',
  FR: 'Front right',
};

function estimateDriftRate(visits: WheelVisit[], wheels: WheelId[]): number | null {
  const rates: number[] = [];
  for (const wheel of wheels) {
    const wheelVisits = visits
      .filter((visit) => visit.wheel === wheel)
      .sort((a, b) => a.timestampMs - b.timestampMs);
    if (wheelVisits.length !== 2) return null;
    const [first, second] = wheelVisits;
    const elapsedSeconds = (second.timestampMs - first.timestampMs) / 1000;
    if (elapsedSeconds <= 0) return null;
    rates.push(angleDifferenceDegrees(second.yawDeg, first.yawDeg) / elapsedSeconds);
  }
  return rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
}

export function correctAxleVisits(
  visits: WheelVisit[],
  axle: AxleId,
  suppliedDriftDegPerSecond?: number,
  suppliedOriginTimestamp?: number,
): AxleResult | null {
  const axleWheels: WheelId[] = axle === 'front' ? ['FL', 'FR'] : ['RL', 'RR'];
  const axleVisits = visits
    .filter((visit) => axleWheels.includes(visit.wheel))
    .sort((a, b) => a.timestampMs - b.timestampMs);

  if (axleVisits.length !== 4) return null;
  const firstByWheel = new Map<WheelId, WheelVisit>();
  const secondByWheel = new Map<WheelId, WheelVisit>();
  for (const wheel of axleWheels) {
    const wheelVisits = axleVisits.filter((visit) => visit.wheel === wheel);
    if (wheelVisits.length !== 2) return null;
    firstByWheel.set(wheel, wheelVisits[0]);
    secondByWheel.set(wheel, wheelVisits[1]);
  }

  const driftDegPerSecond = suppliedDriftDegPerSecond ?? estimateDriftRate(axleVisits, axleWheels);
  if (driftDegPerSecond === null || !Number.isFinite(driftDegPerSecond)) return null;
  const originTimestamp = suppliedOriginTimestamp ?? axleVisits[0].timestampMs;
  const correctedByWheel = new Map<WheelId, number[]>();
  let repeatabilityDeg = 0;

  for (const wheel of axleWheels) {
    const first = firstByWheel.get(wheel)!;
    const second = secondByWheel.get(wheel)!;
    const elapsedSeconds = (second.timestampMs - first.timestampMs) / 1000;
    const expectedDrift = driftDegPerSecond * elapsedSeconds;
    const residual = Math.abs(angleDifferenceDegrees(
      angleDifferenceDegrees(second.yawDeg, first.yawDeg),
      expectedDrift,
    ));
    repeatabilityDeg = Math.max(repeatabilityDeg, residual);

    const corrected = axleVisits
      .filter((visit) => visit.wheel === wheel)
      .map((visit) => normalizeAngleDegrees(
        visit.yawDeg - driftDegPerSecond * (visit.timestampMs - originTimestamp) / 1000,
      ));
    correctedByWheel.set(wheel, corrected);
  }

  const leftWheel = axle === 'front' ? 'FL' : 'RL';
  const rightWheel = axle === 'front' ? 'FR' : 'RR';
  const left = averageAnglesDegrees(correctedByWheel.get(leftWheel)!);
  const right = averageAnglesDegrees(correctedByWheel.get(rightWheel)!);
  if (left === null || right === null) return null;

  const totalToeDeg = Math.abs(angleDifferenceDegrees(right, left));
  const absoluteDrift = Math.abs(driftDegPerSecond);
  const confidence: Confidence = repeatabilityDeg <= 0.5 && absoluteDrift <= 0.25
    ? 'high'
    : repeatabilityDeg <= 1.5 && absoluteDrift <= 0.75
      ? 'medium'
      : 'low';

  return {
    left,
    right,
    totalToeDeg,
    driftDegPerSecond,
    repeatabilityDeg,
    confidence,
  };
}

export function calculateAlignment(visits: WheelVisit[]): AlignmentResult | null {
  const allWheels: WheelId[] = ['RL', 'RR', 'FL', 'FR'];
  const driftDegPerSecond = estimateDriftRate(visits, allWheels);
  if (driftDegPerSecond === null || visits.length === 0) return null;
  const originTimestamp = Math.min(...visits.map((visit) => visit.timestampMs));
  const front = correctAxleVisits(visits, 'front', driftDegPerSecond, originTimestamp);
  const rear = correctAxleVisits(visits, 'rear', driftDegPerSecond, originTimestamp);
  if (!front || !rear) return null;

  const rearAverage = averageAnglesDegrees([rear.left, rear.right]);
  if (rearAverage === null) return null;
  const repeatabilityDeg = Math.max(front.repeatabilityDeg, rear.repeatabilityDeg);
  const absoluteDrift = Math.abs(driftDegPerSecond);
  const valid = repeatabilityDeg <= 3 && absoluteDrift <= 2;

  return {
    front,
    rear,
    frontLeftRelativeToRearDeg: angleDifferenceDegrees(front.left, rearAverage),
    frontRightRelativeToRearDeg: angleDifferenceDegrees(front.right, rearAverage),
    rearLeftRelativeToThrustDeg: angleDifferenceDegrees(rear.left, rearAverage),
    rearRightRelativeToThrustDeg: angleDifferenceDegrees(rear.right, rearAverage),
    valid,
    message: valid
      ? null
      : 'The lap did not close reliably. Repeat the affected axle with slower, steadier carries; do not use these numbers for adjustment.',
  };
}
