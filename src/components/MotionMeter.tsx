import { StyleSheet, Text, View } from 'react-native';
import { motionDegreesPerSecond, motionLevel } from '../lib/motion';
import { Card, colors } from './ui';

export type MotionSample = {
  gyroMagnitude: number;
  stable: boolean;
};

export function MotionMeter({ sample }: { sample: MotionSample | null }) {
  const level = sample ? motionLevel(sample.gyroMagnitude) : 0;
  const degrees = sample ? motionDegreesPerSecond(sample.gyroMagnitude) : null;
  const status = !sample ? 'Waiting' : sample.stable ? 'Stable' : 'Not stable';
  const tone = !sample
    ? colors.muted
    : sample.stable
      ? colors.good
      : sample.gyroMagnitude > 0.5
        ? colors.bad
        : colors.warning;
  const detail = !sample
    ? 'Waiting for sensor data'
    : sample.stable
      ? 'Ready for a clean reading'
      : 'Hold still and check the bracket position';

  return (
    <Card>
      <View style={styles.heading}>
        <Text style={styles.title}>Motion meter</Text>
        <Text style={[styles.status, { color: tone }]}>{status}</Text>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityLabel="Phone motion level"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(level * 100) }}
      >
        <View style={[styles.fill, { width: `${level * 100}%`, backgroundColor: tone }]} />
      </View>
      <Text style={styles.detail}>
        {detail}{degrees === null ? '' : ` | ${degrees.toFixed(1)} deg/s`}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  status: { fontSize: 14, fontWeight: '700' },
  track: { height: 10, borderRadius: 999, backgroundColor: '#253140', overflow: 'hidden' },
  fill: { height: '100%' },
  detail: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
