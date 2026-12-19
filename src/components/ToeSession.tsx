import { useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useToeSensors } from '../hooks/useToeSensors';
import {
  calculateAlignment,
  TOE_SEQUENCE,
  WheelVisit,
  WHEEL_NAMES,
} from '../lib/alignment';
import { createSession } from '../lib/sessionModel';
import { saveSessionWithOptionalSync } from '../lib/sessionSync';
import { MotionMeter } from './MotionMeter';
import { Badge, Body, Button, Card, Metric, Muted, Screen, Subtitle, Title, colors } from './ui';

function signedDegrees(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}°`;
}

function confidenceTone(confidence: 'high' | 'medium' | 'low'): 'good' | 'warning' | 'bad' {
  return confidence === 'high' ? 'good' : confidence === 'medium' ? 'warning' : 'bad';
}

export function ToeSession() {
  const sensors = useToeSensors();
  const [visits, setVisits] = useState<WheelVisit[]>([]);
  const [captureMessage, setCaptureMessage] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const currentWheel = TOE_SEQUENCE[visits.length];
  const complete = visits.length === TOE_SEQUENCE.length;
  const result = complete ? calculateAlignment(visits) : null;

  const capture = () => {
    if (!currentWheel) return;
    const sample = sensors.capture();
    if (!sample) {
      setCaptureMessage('Hold the bracket flat and still. Capture unlocks when the phone is steady.');
      return;
    }
    setVisits((current) => [
      ...current,
      { wheel: currentWheel, yawDeg: sample.yawDeg, timestampMs: sample.timestampMs },
    ]);
    setCaptureMessage(null);
  };

  const restart = () => {
    setVisits([]);
    setCaptureMessage(null);
    setSaveMessage(null);
    sensors.reset();
  };

  const saveResult = async () => {
    if (!result?.valid) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const writeResult = await saveSessionWithOptionalSync(
        createSession('toe', result, { calibration: { groundRest: true } }),
      );
      setSaveMessage(writeResult.cloudSynced === true
        ? 'Session saved and synced to your account.'
        : writeResult.cloudSynced === false
          ? 'Session saved on this device; cloud sync will retry.'
          : 'Session saved on this device.');
    } catch {
      setSaveMessage('Session could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <View style={styles.headingRow}>
        <View style={styles.headingText}>
          <Subtitle>Toe lap</Subtitle>
          <Title>Walk the car</Title>
        </View>
        <Badge tone="accent">Prototype</Badge>
      </View>

      <MotionMeter sample={sensors.liveSample} />

      <Card>
        <Body>Level, firm ground. Steering centred, engine off, wheels chocked.</Body>
        <Muted>This app tracks relative rotation with the gyroscope. It does not use a compass or a professional alignment rack.</Muted>
        <Link href="/guide" style={styles.link}>Bracket and safety guide</Link>
      </Card>

      {sensors.status === 'checking' ? (
        <Card><Body>Checking the phone motion sensors...</Body></Card>
      ) : null}

      {sensors.status === 'unavailable' ? (
        <Card>
          <Badge tone="bad">Sensor unavailable</Badge>
          <Body>{sensors.error ?? 'This phone cannot run the toe lap.'}</Body>
        </Card>
      ) : null}

      {sensors.error && sensors.status !== 'unavailable' ? (
        <Card><Badge tone="bad">Check sensors</Badge><Body>{sensors.error}</Body></Card>
      ) : null}

      {sensors.status === 'idle' && !complete ? (
        <Card>
          <Subtitle>1. Ground rest</Subtitle>
          <Body>Place the bracket flat on the ground with the screen up. Keep it completely still for ten seconds.</Body>
          <Muted>The rest estimates gyroscope bias and establishes the relative starting orientation. It does not calibrate the printed bracket.</Muted>
          <Button title="Start 10-second ground rest" onPress={() => { void sensors.startRest(); }} />
        </Card>
      ) : null}

      {sensors.status === 'resting' ? (
        <Card>
          <Subtitle>Hold still</Subtitle>
          <Body>Ground rest in progress: {Math.max(0, Math.ceil((1 - sensors.restProgress) * 10))} seconds remaining.</Body>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${sensors.restProgress * 100}%` }]} />
          </View>
          <Button title="Cancel rest" variant="secondary" onPress={sensors.cancelRest} />
        </Card>
      ) : null}

      {sensors.status === 'ready' && !complete ? (
        <>
          <Card>
            <View style={styles.cardHeading}>
              <Subtitle>2. Capture wheel</Subtitle>
              <Badge tone="neutral">Visit {visits.length + 1} of {TOE_SEQUENCE.length}</Badge>
            </View>
            <Title>{currentWheel ? WHEEL_NAMES[currentWheel] : 'Lap complete'}</Title>
            <Body>Hold the bracket flat on top of the wheel, screen up, with FRONT toward the front of the car. Put both prongs on the rim&apos;s metal lip.</Body>
            <Muted>Lift the bracket completely off between repeat visits. Keep the phone still until Capture unlocks.</Muted>
            <View style={styles.liveRow}>
              <Metric label="Relative yaw" value={sensors.liveSample ? signedDegrees(sensors.liveSample.yawDeg) : '--'} />
              <Metric label="Gyro motion" value={sensors.liveSample ? `${(sensors.liveSample.gyroMagnitude * 57.2958).toFixed(1)}°/s` : '--'} />
            </View>
            <Button
              title={currentWheel ? `Capture ${WHEEL_NAMES[currentWheel]}` : 'Capture'}
              onPress={capture}
              disabled={!sensors.liveSample?.stable}
            />
            {captureMessage ? <Body style={styles.warningText}>{captureMessage}</Body> : null}
          </Card>
          <Card>
            <Muted>Sequence: rear left, rear right, rear left, rear right, front right, front left, front right, front left.</Muted>
            <Button title="Restart toe lap" variant="secondary" onPress={restart} />
          </Card>
        </>
      ) : null}

      {complete && !result ? (
        <Card>
          <Badge tone="bad">Lap incomplete</Badge>
          <Body>The eight visits are not usable. Restart and capture each wheel twice with a lift between visits.</Body>
          <Button title="Restart toe lap" onPress={restart} />
        </Card>
      ) : null}

      {result && !result.valid ? (
        <Card>
          <Badge tone="bad">Do not use this lap</Badge>
          <Body>{result.message}</Body>
          <Muted>Rear repeatability: {result.rear.repeatabilityDeg.toFixed(2)}°. Front repeatability: {result.front.repeatabilityDeg.toFixed(2)}°.</Muted>
          <Button title="Repeat toe lap" onPress={restart} />
        </Card>
      ) : null}

      {result?.valid ? (
        <>
          <Card>
            <View style={styles.cardHeading}>
              <Subtitle>3. Relative results</Subtitle>
              <Badge tone={confidenceTone(result.front.confidence)}>Front {result.front.confidence}</Badge>
            </View>
            <Body>These are prototype estimates, not factory specifications or a shop alignment report.</Body>
            <View style={styles.metricsGrid}>
              <Metric label="Front total toe" value={`${result.front.totalToeDeg.toFixed(2)}°`} detail={`Repeatability ${result.front.repeatabilityDeg.toFixed(2)}°`} />
              <Metric label="Rear total toe" value={`${result.rear.totalToeDeg.toFixed(2)}°`} detail={`Repeatability ${result.rear.repeatabilityDeg.toFixed(2)}°`} />
            </View>
            <View style={styles.metricsGrid}>
              <Metric label="Front left vs rear axle" value={signedDegrees(result.frontLeftRelativeToRearDeg)} />
              <Metric label="Front right vs rear axle" value={signedDegrees(result.frontRightRelativeToRearDeg)} />
            </View>
            <View style={styles.metricsGrid}>
              <Metric label="Rear left vs thrust line" value={signedDegrees(result.rearLeftRelativeToThrustDeg)} />
              <Metric label="Rear right vs thrust line" value={signedDegrees(result.rearRightRelativeToThrustDeg)} />
            </View>
            <Muted>Drift estimate: front {result.front.driftDegPerSecond.toFixed(3)}°/s, rear {result.rear.driftDegPerSecond.toFixed(3)}°/s. Signs are relative to this lap&apos;s starting direction.</Muted>
          </Card>
          <Card>
            <Badge tone="warning">Safety check</Badge>
            <Body>Do not adjust suspension or steering parts from these numbers alone. Have a qualified alignment shop verify the vehicle before highway driving or carrying heavy loads.</Body>
            <Button title={saving ? 'Saving session...' : 'Save session'} onPress={() => { void saveResult(); }} disabled={saving} />
            {saveMessage ? <Muted>{saveMessage}</Muted> : null}
            <Button title="Start a new toe lap" variant="secondary" onPress={restart} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headingText: { flex: 1, gap: 4 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  link: { color: colors.accent, fontSize: 15, lineHeight: 22, textDecorationLine: 'underline' },
  progressTrack: { height: 10, borderRadius: 999, backgroundColor: '#253140', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.accent },
  liveRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  warningText: { color: colors.warning },
});
