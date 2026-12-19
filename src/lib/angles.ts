export type Vec3 = { x: number; y: number; z: number };
export type Quaternion = { w: number; x: number; y: number; z: number };

export const STANDARD_GRAVITY = 9.81;

export function accelerometerToMetersPerSecondSquared(measurement: Vec3): Vec3 {
  return {
    x: measurement.x * STANDARD_GRAVITY,
    y: measurement.y * STANDARD_GRAVITY,
    z: measurement.z * STANDARD_GRAVITY,
  };
}

export const RAD_TO_DEG = 180 / Math.PI;
export const DEG_TO_RAD = Math.PI / 180;
export const WORLD_UP: Vec3 = { x: 0, y: 0, z: 1 };
export const IDENTITY_QUATERNION: Quaternion = { w: 1, x: 0, y: 0, z: 0 };

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function vectorLength(vector: Vec3): number {
  return Math.sqrt(dot(vector, vector));
}

export function normalizeVector(vector: Vec3): Vec3 | null {
  const length = vectorLength(vector);
  if (length < 1e-9) return null;
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
}

export function normalizeAngleRadians(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function normalizeAngleDegrees(angle: number): number {
  return normalizeAngleRadians(angle * DEG_TO_RAD) * RAD_TO_DEG;
}

export function angleDifferenceDegrees(a: number, b: number): number {
  return normalizeAngleDegrees(a - b);
}

export function averageAnglesDegrees(angles: number[]): number | null {
  if (angles.length === 0) return null;
  let sinSum = 0;
  let cosSum = 0;
  for (const angle of angles) {
    const radians = angle * DEG_TO_RAD;
    sinSum += Math.sin(radians);
    cosSum += Math.cos(radians);
  }
  if (Math.abs(sinSum) < 1e-9 && Math.abs(cosSum) < 1e-9) return null;
  return normalizeAngleRadians(Math.atan2(sinSum, cosSum)) * RAD_TO_DEG;
}

export function normalizeQuaternion(quaternion: Quaternion): Quaternion {
  const norm = Math.sqrt(
    quaternion.w * quaternion.w +
      quaternion.x * quaternion.x +
      quaternion.y * quaternion.y +
      quaternion.z * quaternion.z,
  );
  if (norm < 1e-9) return IDENTITY_QUATERNION;
  return {
    w: quaternion.w / norm,
    x: quaternion.x / norm,
    y: quaternion.y / norm,
    z: quaternion.z / norm,
  };
}

export function quaternionMultiply(a: Quaternion, b: Quaternion): Quaternion {
  return normalizeQuaternion({
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  });
}

export function quaternionFromUnitVectors(from: Vec3, to: Vec3): Quaternion {
  const source = normalizeVector(from);
  const target = normalizeVector(to);
  if (!source || !target) return IDENTITY_QUATERNION;

  const cosine = clamp(dot(source, target), -1, 1);
  if (cosine < -0.999999) {
    const reference = Math.abs(source.x) < 0.9
      ? { x: 1, y: 0, z: 0 }
      : { x: 0, y: 1, z: 0 };
    const axis = normalizeVector(cross(source, reference));
    if (!axis) return IDENTITY_QUATERNION;
    return { w: 0, x: axis.x, y: axis.y, z: axis.z };
  }

  const axis = cross(source, target);
  return normalizeQuaternion({ w: 1 + cosine, x: axis.x, y: axis.y, z: axis.z });
}

export function quaternionFromAccelerometer(acceleration: Vec3): Quaternion {
  // At rest the accelerometer reports specific force upward. Align that vector
  // with world up; the initial yaw is intentionally arbitrary and relative.
  return quaternionFromUnitVectors(acceleration, WORLD_UP);
}

export function quaternionFromAngularVelocity(angularVelocity: Vec3, deltaSeconds: number): Quaternion {
  const speed = vectorLength(angularVelocity);
  const angle = speed * deltaSeconds;
  if (speed < 1e-9 || Math.abs(angle) < 1e-12) return IDENTITY_QUATERNION;
  const halfAngle = angle / 2;
  const scale = Math.sin(halfAngle) / speed;
  return {
    w: Math.cos(halfAngle),
    x: angularVelocity.x * scale,
    y: angularVelocity.y * scale,
    z: angularVelocity.z * scale,
  };
}

export function integrateGyroscope(
  orientation: Quaternion,
  angularVelocity: Vec3,
  deltaSeconds: number,
  bias: Vec3 = { x: 0, y: 0, z: 0 },
): Quaternion {
  if (deltaSeconds <= 0) return orientation;
  const corrected = {
    x: angularVelocity.x - bias.x,
    y: angularVelocity.y - bias.y,
    z: angularVelocity.z - bias.z,
  };
  const delta = quaternionFromAngularVelocity(corrected, deltaSeconds);
  return normalizeQuaternion(quaternionMultiply(orientation, delta));
}

export function quaternionRotate(quaternion: Quaternion, vector: Vec3): Vec3 {
  const q = normalizeQuaternion(quaternion);
  const { x, y, z, w } = q;
  return {
    x: (1 - 2 * (y * y + z * z)) * vector.x +
      2 * (x * y - z * w) * vector.y +
      2 * (x * z + y * w) * vector.z,
    y: 2 * (x * y + z * w) * vector.x +
      (1 - 2 * (x * x + z * z)) * vector.y +
      2 * (y * z - x * w) * vector.z,
    z: 2 * (x * z - y * w) * vector.x +
      2 * (y * z + x * w) * vector.y +
      (1 - 2 * (x * x + y * y)) * vector.z,
  };
}

function scaleQuaternion(quaternion: Quaternion, scale: number): Quaternion {
  const q = normalizeQuaternion(quaternion);
  const sign = q.w < 0 ? -1 : 1;
  const w = clamp(q.w * sign, -1, 1);
  const angle = 2 * Math.acos(w);
  const sinHalf = Math.sqrt(Math.max(0, 1 - w * w));
  if (sinHalf < 1e-9 || angle < 1e-9) return IDENTITY_QUATERNION;
  const scaledAngle = angle * clamp(scale, 0, 1);
  const axisScale = Math.sin(scaledAngle / 2) / sinHalf;
  return {
    w: Math.cos(scaledAngle / 2),
    x: q.x * sign * axisScale,
    y: q.y * sign * axisScale,
    z: q.z * sign * axisScale,
  };
}

export function correctTiltFromAccelerometer(
  orientation: Quaternion,
  acceleration: Vec3,
  gain: number,
): Quaternion {
  const measuredUp = normalizeVector(acceleration);
  if (!measuredUp) return orientation;
  const predictedUp = normalizeVector(quaternionRotate(orientation, measuredUp));
  if (!predictedUp) return orientation;
  const correction = quaternionFromUnitVectors(predictedUp, WORLD_UP);
  return normalizeQuaternion(
    quaternionMultiply(scaleQuaternion(correction, gain), orientation),
  );
}

export function quaternionToEulerDegrees(quaternion: Quaternion): {
  yaw: number;
  pitch: number;
  roll: number;
} {
  const { x, y, z, w } = normalizeQuaternion(quaternion);
  const m00 = 1 - 2 * (y * y + z * z);
  const m10 = 2 * (x * y + z * w);
  const m20 = 2 * (x * z - y * w);
  const m21 = 2 * (y * z + x * w);
  const m22 = 1 - 2 * (x * x + y * y);
  return {
    yaw: normalizeAngleRadians(Math.atan2(m10, m00)) * RAD_TO_DEG,
    pitch: Math.asin(clamp(m20, -1, 1)) * RAD_TO_DEG,
    roll: Math.atan2(m21, m22) * RAD_TO_DEG,
  };
}

export function accelerometerFlatness(acceleration: Vec3): number {
  const length = vectorLength(acceleration);
  if (length < 1e-9) return 0;
  return Math.abs(acceleration.z) / length;
}

export function accelerometerUprightness(acceleration: Vec3): number {
  const length = vectorLength(acceleration);
  if (length < 1e-9) return 0;
  return Math.abs(acceleration.x) / length;
}

export function isFlatEnough(acceleration: Vec3, maximumTiltDegrees = 15): boolean {
  return accelerometerFlatness(acceleration) >= Math.cos(maximumTiltDegrees * DEG_TO_RAD);
}

export function isUprightEnough(acceleration: Vec3, maximumTiltDegrees = 35): boolean {
  return accelerometerUprightness(acceleration) >= Math.cos(maximumTiltDegrees * DEG_TO_RAD);
}

/**
 * Raw camber tilt for the bracket held upright with its top toward the car's
 * front. The bracket's vertical edge is phone X and its screen normal is Z.
 * The sign still needs a known-wheel check before using it for adjustment.
 */
export function camberFromAccelerometer(acceleration: Vec3): number | null {
  const length = vectorLength(acceleration);
  if (length < 4 || length > 20 || !isUprightEnough(acceleration)) return null;
  const x = acceleration.x / length;
  const y = acceleration.y / length;
  const z = acceleration.z / length;
  if (Math.abs(y) > 0.65) return null;
  return Math.atan2(z, Math.abs(x)) * RAD_TO_DEG;
}
