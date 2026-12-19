import { useCallback, useEffect, useRef, useState } from 'react';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import { accelerometerToMetersPerSecondSquared, Vec3, vectorLength } from '../lib/angles';
import { GyroTracker, TrackerSample } from '../lib/gyroTracker';

export type ToeSensorStatus = 'checking' | 'idle' | 'resting' | 'ready' | 'unavailable';

type RestSample = { gyroscope: Vec3; acceleration: Vec3 };

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };
const REST_DURATION_MS = 10_000;

function averageVector(samples: Vec3[]): Vec3 {
  return samples.reduce(
    (sum, sample) => ({
      x: sum.x + sample.x / samples.length,
      y: sum.y + sample.y / samples.length,
      z: sum.z + sample.z / samples.length,
    }),
    { ...ZERO },
  );
}

export function useToeSensors() {
  const [status, setStatus] = useState<ToeSensorStatus>('checking');
  const [restProgress, setRestProgress] = useState(0);
  const [liveSample, setLiveSample] = useState<TrackerSample | null>(null);
  const [error, setError] = useState<string | null>(null);
  const trackerRef = useRef(new GyroTracker());
  const statusRef = useRef<ToeSensorStatus>('checking');
  const gyroscopeRef = useRef<Vec3>({ ...ZERO });
  const accelerationRef = useRef<Vec3 | null>(null);
  const latestSampleRef = useRef<TrackerSample | null>(null);
  const restSamplesRef = useRef<RestSample[]>([]);
  const restStartedRef = useRef<number | null>(null);
  const lastUiUpdateRef = useRef(0);
  const mountedRef = useRef(true);

  const updateStatus = useCallback((next: ToeSensorStatus) => {
    statusRef.current = next;
    if (mountedRef.current) setStatus(next);
  }, []);

  const publishSample = useCallback((sample: TrackerSample) => {
    latestSampleRef.current = sample;
    const now = Date.now();
    if (now - lastUiUpdateRef.current < 100) return;
    lastUiUpdateRef.current = now;
    if (mountedRef.current) setLiveSample(sample);
  }, []);

  const finishRest = useCallback(() => {
    const samples = restSamplesRef.current;
    if (samples.length < 5) {
      updateStatus('idle');
      setError('Not enough sensor data. Keep the bracket flat and still, then try again.');
      return;
    }
    const gyroscope = averageVector(samples.map((sample) => sample.gyroscope));
    const acceleration = averageVector(samples.map((sample) => sample.acceleration));
    if (vectorLength(acceleration) < 4) {
      updateStatus('idle');
      setError('The accelerometer did not report a usable gravity vector.');
      return;
    }
    const now = Date.now();
    trackerRef.current.reset(acceleration, now, gyroscope);
    restSamplesRef.current = [];
    restStartedRef.current = null;
    const sample = trackerRef.current.sample(now);
    latestSampleRef.current = sample;
    setLiveSample(sample);
    setRestProgress(1);
    setError(null);
    updateStatus('ready');
  }, [updateStatus]);

  useEffect(() => {
    mountedRef.current = true;
    let gyroscopeSubscription: { remove: () => void } | undefined;
    let accelerometerSubscription: { remove: () => void } | undefined;

    Promise.all([Gyroscope.isAvailableAsync(), Accelerometer.isAvailableAsync()])
      .then(([gyroscopeAvailable, accelerometerAvailable]) => {
        if (!mountedRef.current) return;
        if (!gyroscopeAvailable || !accelerometerAvailable) {
          updateStatus('unavailable');
          setError('This phone needs both a gyroscope and an accelerometer.');
          return;
        }
        Gyroscope.setUpdateInterval(50);
        Accelerometer.setUpdateInterval(50);
        gyroscopeSubscription = Gyroscope.addListener((measurement) => {
          const gyroscope = { x: measurement.x, y: measurement.y, z: measurement.z };
          gyroscopeRef.current = gyroscope;
          const now = Date.now();
          if (statusRef.current === 'resting' && accelerationRef.current) {
            restSamplesRef.current.push({
              gyroscope,
              acceleration: { ...accelerationRef.current },
            });
          }
          if (accelerationRef.current) {
            // Publish during rest too so the motion meter can warn the user.
            publishSample(trackerRef.current.update(gyroscope, accelerationRef.current, now));
          }
        });
        accelerometerSubscription = Accelerometer.addListener((measurement) => {
          accelerationRef.current = accelerometerToMetersPerSecondSquared(measurement);
        });
        updateStatus('idle');
      })
      .catch(() => {
        if (!mountedRef.current) return;
        updateStatus('unavailable');
        setError('The motion sensors could not be initialized.');
      });

    return () => {
      mountedRef.current = false;
      gyroscopeSubscription?.remove();
      accelerometerSubscription?.remove();
    };
  }, [publishSample, updateStatus]);

  useEffect(() => {
    if (status !== 'resting') return;
    const interval = setInterval(() => {
      const started = restStartedRef.current;
      if (started === null) return;
      const progress = Math.min(1, (Date.now() - started) / REST_DURATION_MS);
      setRestProgress(progress);
      if (progress >= 1) finishRest();
    }, 100);
    return () => clearInterval(interval);
  }, [finishRest, status]);

  const startRest = useCallback(async () => {
    setError(null);
    try {
      const [gyroscopePermission, accelerometerPermission] = await Promise.all([
        Gyroscope.requestPermissionsAsync(),
        Accelerometer.requestPermissionsAsync(),
      ]);
      if (gyroscopePermission.status !== 'granted' || accelerometerPermission.status !== 'granted') {
        setError('Motion permission is required to take measurements.');
        return;
      }
      restSamplesRef.current = [];
      restStartedRef.current = Date.now();
      latestSampleRef.current = null;
      setLiveSample(null);
      setRestProgress(0);
      updateStatus('resting');
    } catch {
      setError('Motion permission could not be requested.');
    }
  }, [updateStatus]);

  const cancelRest = useCallback(() => {
    restStartedRef.current = null;
    restSamplesRef.current = [];
    setRestProgress(0);
    updateStatus('idle');
  }, [updateStatus]);

  const capture = useCallback((): TrackerSample | null => {
    if (statusRef.current !== 'ready') return null;
    const latest = latestSampleRef.current;
    if (!latest || Date.now() - latest.timestampMs > 750 || !latest.stable) return null;
    return trackerRef.current.sample();
  }, []);

  const reset = useCallback(() => {
    restStartedRef.current = null;
    restSamplesRef.current = [];
    latestSampleRef.current = null;
    setLiveSample(null);
    setRestProgress(0);
    setError(null);
    updateStatus('idle');
  }, [updateStatus]);

  return {
    status,
    restProgress,
    liveSample,
    error,
    startRest,
    cancelRest,
    capture,
    reset,
  };
}
