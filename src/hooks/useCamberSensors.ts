import { useCallback, useEffect, useRef, useState } from 'react';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import {
  accelerometerFlatness,
  accelerometerToMetersPerSecondSquared,
  accelerometerUprightness,
  camberFromAccelerometer,
  Vec3,
  vectorLength,
} from '../lib/angles';

export type CamberSample = {
  timestampMs: number;
  gyroMagnitude: number;
  rawCamberDeg: number | null;
  camberDeg: number | null;
  uprightness: number;
  flatness: number;
  stable: boolean;
};

export type CamberCapture = {
  timestampMs: number;
  rawDeg: number;
  valueDeg: number;
};

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

export function useCamberSensors() {
  const [status, setStatus] = useState<'checking' | 'idle' | 'unavailable'>('checking');
  const [liveSample, setLiveSample] = useState<CamberSample | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zeroOffsetDeg, setZeroOffsetDeg] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const accelerationRef = useRef<Vec3 | null>(null);
  const gyroscopeRef = useRef<Vec3>({ ...ZERO });
  const latestSampleRef = useRef<CamberSample | null>(null);
  const lastUiUpdateRef = useRef(0);
  const mountedRef = useRef(true);
  const zeroOffsetRef = useRef(0);
  const directionRef = useRef<1 | -1>(1);

  useEffect(() => {
    zeroOffsetRef.current = zeroOffsetDeg;
  }, [zeroOffsetDeg]);

  useEffect(() => {
    directionRef.current = direction;
  }, [direction]);

  const publish = useCallback((sample: CamberSample) => {
    latestSampleRef.current = sample;
    const now = Date.now();
    if (now - lastUiUpdateRef.current < 100) return;
    lastUiUpdateRef.current = now;
    if (mountedRef.current) setLiveSample(sample);
  }, []);

  const makeSample = useCallback((): CamberSample => {
    const acceleration = accelerationRef.current;
    const rawCamberDeg = acceleration ? camberFromAccelerometer(acceleration) : null;
    const uprightness = acceleration ? accelerometerUprightness(acceleration) : 0;
    const flatness = acceleration ? accelerometerFlatness(acceleration) : 0;
    const gyroMagnitude = vectorLength(gyroscopeRef.current);
    const valueDeg = rawCamberDeg === null
      ? null
      : (rawCamberDeg - zeroOffsetRef.current) * directionRef.current;
    return {
      timestampMs: Date.now(),
      gyroMagnitude,
      rawCamberDeg,
      camberDeg: valueDeg,
      uprightness,
      flatness,
      stable: rawCamberDeg !== null && gyroMagnitude < 0.25,
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let gyroscopeSubscription: { remove: () => void } | undefined;
    let accelerometerSubscription: { remove: () => void } | undefined;
    Promise.all([Gyroscope.isAvailableAsync(), Accelerometer.isAvailableAsync()])
      .then(([gyroscopeAvailable, accelerometerAvailable]) => {
        if (!mountedRef.current) return;
        if (!gyroscopeAvailable || !accelerometerAvailable) {
          setStatus('unavailable');
          setError('Camber needs both a gyroscope and an accelerometer for a steady capture.');
          return;
        }
        Gyroscope.setUpdateInterval(50);
        Accelerometer.setUpdateInterval(50);
        gyroscopeSubscription = Gyroscope.addListener((measurement) => {
          gyroscopeRef.current = { x: measurement.x, y: measurement.y, z: measurement.z };
          if (mountedRef.current) publish(makeSample());
        });
        accelerometerSubscription = Accelerometer.addListener((measurement) => {
          accelerationRef.current = accelerometerToMetersPerSecondSquared(measurement);
          if (mountedRef.current) publish(makeSample());
        });
        setStatus('idle');
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setStatus('unavailable');
        setError('The motion sensors could not be initialized.');
      });
    return () => {
      mountedRef.current = false;
      gyroscopeSubscription?.remove();
      accelerometerSubscription?.remove();
    };
  }, [makeSample, publish]);

  const enable = useCallback(async () => {
    setError(null);
    try {
      const [gyroscopePermission, accelerometerPermission] = await Promise.all([
        Gyroscope.requestPermissionsAsync(),
        Accelerometer.requestPermissionsAsync(),
      ]);
      if (gyroscopePermission.status !== 'granted' || accelerometerPermission.status !== 'granted') {
        setError('Motion permission is required to take measurements.');
        return false;
      }
      setStatus('idle');
      return true;
    } catch {
      setError('Motion permission could not be requested.');
      return false;
    }
  }, []);

  const capture = useCallback((): CamberCapture | null => {
    const latest = latestSampleRef.current;
    if (!latest || Date.now() - latest.timestampMs > 750 || !latest.stable || latest.rawCamberDeg === null) {
      return null;
    }
    return {
      timestampMs: latest.timestampMs,
      rawDeg: latest.rawCamberDeg,
      valueDeg: latest.camberDeg!,
    };
  }, []);

  const calibrateZero = useCallback((): number | null => {
    const latest = latestSampleRef.current;
    if (!latest || latest.rawCamberDeg === null || !latest.stable) return null;
    setZeroOffsetDeg(latest.rawCamberDeg);
    zeroOffsetRef.current = latest.rawCamberDeg;
    return latest.rawCamberDeg;
  }, []);

  const reset = useCallback(() => {
    latestSampleRef.current = null;
    setLiveSample(null);
    setError(null);
  }, []);

  return {
    status,
    liveSample,
    error,
    zeroOffsetDeg,
    direction,
    setDirection,
    enable,
    capture,
    calibrateZero,
    reset,
  };
}
