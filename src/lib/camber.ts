import { angleDifferenceDegrees, averageAnglesDegrees } from './angles';
import { Confidence, WheelId, WHEEL_NAMES } from './alignment';

export const CAMBER_SEQUENCE: WheelId[] = ['RL', 'RR', 'FL', 'FR', 'RL', 'RR', 'FL', 'FR'];

export type CamberVisit = {
  wheel: WheelId;
  valueDeg: number;
  rawDeg: number;
  timestampMs: number;
};

export type CamberWheelResult = {
  wheel: WheelId;
  name: string;
  valueDeg: number;
  repeatabilityDeg: number;
  confidence: Confidence;
};

export type CamberResult = {
  wheels: CamberWheelResult[];
  valid: boolean;
  message: string | null;
};

export function summarizeCamber(visits: CamberVisit[]): CamberResult | null {
  if (visits.length !== CAMBER_SEQUENCE.length) return null;
  const wheels: CamberWheelResult[] = [];
  for (const wheel of ['RL', 'RR', 'FL', 'FR'] as WheelId[]) {
    const wheelVisits = visits.filter((visit) => visit.wheel === wheel);
    if (wheelVisits.length !== 2) return null;
    const [first, second] = wheelVisits;
    const valueDeg = averageAnglesDegrees([first.valueDeg, second.valueDeg]);
    if (valueDeg === null) return null;
    const repeatabilityDeg = Math.abs(angleDifferenceDegrees(second.valueDeg, first.valueDeg));
    const confidence: Confidence = repeatabilityDeg <= 0.5
      ? 'high'
      : repeatabilityDeg <= 1.5
        ? 'medium'
        : 'low';
    wheels.push({ wheel, name: WHEEL_NAMES[wheel], valueDeg, repeatabilityDeg, confidence });
  }
  const worstRepeatability = Math.max(...wheels.map((wheel) => wheel.repeatabilityDeg));
  const valid = worstRepeatability <= 3;
  return {
    wheels,
    valid,
    message: valid
      ? null
      : 'The camber readings did not repeat closely enough. Lift and replace the bracket, then repeat this pass. Do not use these numbers for adjustment.',
  };
}
