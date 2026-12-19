import {
  accelerometerFlatness,
  accelerometerUprightness,
  correctTiltFromAccelerometer,
  DEG_TO_RAD,
  IDENTITY_QUATERNION,
  integrateGyroscope,
  Quaternion,
  quaternionFromAccelerometer,
  quaternionToEulerDegrees,
  Vec3,
  vectorLength,
} from './angles';

export type TrackerSample = {
  timestampMs: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  gyroMagnitude: number;
  flatness: number;
  uprightness: number;
  stable: boolean;
};

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Relative orientation tracker for the toe lap. Yaw is only meaningful relative
 * to the initial ground rest; it is not an absolute compass heading.
 */
export class GyroTracker {
  private orientation: Quaternion = IDENTITY_QUATERNION;
  private bias: Vec3 = ZERO;
  private lastTimestampMs: number | null = null;
  private lastAcceleration: Vec3 | null = null;
  private lastGyroMagnitude = 0;

  reset(acceleration: Vec3, timestampMs: number, bias: Vec3 = ZERO): void {
    this.orientation = quaternionFromAccelerometer(acceleration);
    this.bias = { ...bias };
    this.lastTimestampMs = timestampMs;
    this.lastAcceleration = { ...acceleration };
    this.lastGyroMagnitude = vectorLength(bias);
  }

  update(gyroscope: Vec3, acceleration: Vec3 | null, timestampMs: number): TrackerSample {
    const previousTimestamp = this.lastTimestampMs;
    if (previousTimestamp !== null) {
      const deltaSeconds = (timestampMs - previousTimestamp) / 1000;
      // A long gap usually means the app was backgrounded. Do not integrate a
      // large, unknown rotation when the session resumes.
      if (deltaSeconds > 0 && deltaSeconds <= 0.5) {
        this.orientation = integrateGyroscope(
          this.orientation,
          gyroscope,
          deltaSeconds,
          this.bias,
        );
        if (acceleration && this.shouldCorrectTilt(gyroscope, acceleration)) {
          this.orientation = correctTiltFromAccelerometer(this.orientation, acceleration, 0.08);
        }
      }
    }

    this.lastTimestampMs = timestampMs;
    if (acceleration) this.lastAcceleration = { ...acceleration };
    this.lastGyroMagnitude = vectorLength({
      x: gyroscope.x - this.bias.x,
      y: gyroscope.y - this.bias.y,
      z: gyroscope.z - this.bias.z,
    });
    return this.sample(timestampMs);
  }

  sample(timestampMs = this.lastTimestampMs ?? Date.now()): TrackerSample {
    const euler = quaternionToEulerDegrees(this.orientation);
    const flatness = this.lastAcceleration
      ? accelerometerFlatness(this.lastAcceleration)
      : 0;
    const uprightness = this.lastAcceleration
      ? accelerometerUprightness(this.lastAcceleration)
      : 0;
    return {
      timestampMs,
      yawDeg: euler.yaw,
      pitchDeg: euler.pitch,
      rollDeg: euler.roll,
      gyroMagnitude: this.lastGyroMagnitude,
      flatness,
      uprightness,
      stable: this.lastGyroMagnitude < 0.12 && flatness >= Math.cos(15 * DEG_TO_RAD),
    };
  }

  private shouldCorrectTilt(gyroscope: Vec3, acceleration: Vec3): boolean {
    const magnitude = vectorLength(acceleration);
    const rawSpeed = vectorLength(gyroscope);
    return rawSpeed < 0.35 && magnitude > 7 && magnitude < 12.5;
  }
}
