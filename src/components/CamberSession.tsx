import { useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useCamberSensors } from '../hooks/useCamberSensors';
import { WheelId, WHEEL_NAMES } from '../lib/alignment';
import { CAMBER_SEQUENCE, CamberVisit, summarizeCamber } from '../lib/camber';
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

export function CamberSession() {
  const sensors = useCamberSensors();
  const [enabled, setEnabled] = useState(false);
  const [visits, setVisits] = useState<CamberVisit[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const currentWheel = CAMBER_SEQUENCE[visits.length];
  const complete = visits.length === CAMBER_SEQUENCE.length;
  const result = complete ? summarizeCamber(visits) : null;

  const enableSensors = async () => {
    if (await sensors.enable()) setEnabled(true);
  };

  const capture = () => {
    if (!currentWheel) return;
    const sample = sensors.capture();
    if (!sample) {
      setMessage('Hold the bracket upright and still. Capture unlocks when the reading is steady.');
      return;
    }
    setVisits((current) => [
      ...current,
      {
        wheel: currentWheel,
        valueDeg: sample.valueDeg,
        rawDeg: sample.rawDeg,
        timestampMs: sample.timestampMs,
      },
    ]);
    setMessage(null);
  };

  const calibrateZero = () => {
    const raw = sensors.calibrateZero();
    setMessage(raw === null
      ? 'Hold the bracket upright against a known vertical wall and keep it still.'
      : `Raw zero set to ${signedDegrees(raw)}. Check the sign on a known wheel before adjusting.`);
  };

  const restart = () => {
    setVisits([]);
    setMessage(null);
    setSaveMessage(null);
    sensors.reset();
  };

  const saveResult = async () => {
    if (!result?.valid) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const writeResult = await saveSessionWithOptionalSync(createSession('camber', result, {
        calibration: {
          camberZeroDeg: sensors.zeroOffsetDeg,
          camberDirection: sensors.direction,
        },
      }));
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
          <Subtitle>Camber pass</Subtitle>
          <Title>Check each wheel</Title>
        </View>
        <Badge tone="accent">Prototype</Badge>
      </View>

      <MotionMeter sample={sensors.liveSample} />

      <Card>
        <Body>Use level ground and wheel chocks. Camber is estimated from gravity, not from a laser or alignment rack.</Body>
        <Muted>This pass does not correct for floor slope. The sensor sign must be checked against a known wheel before making adjustments.</Muted>
        <Link href="/guide" style={styles.link}>Bracket and safety guide</Link>
      </Card>

      {sensors.status === 'checking' ? <Card><Body>Checking the phone motion sensors...</Body></Card> : null}
      {sensors.status === 'unavailable' ? (
        <Card><Badge tone="bad">Sensor unavailable</Badge><Body>{sensors.error ?? 'This phone cannot run the camber pass.'}</Body></Card>
      ) : null}
      {sensors.error && sensors.status !== 'unavailable' ? <Card><Badge tone="bad">Check sensors</Badge><Body>{sensors.error}</Body></Card> : null}

      {!enabled && sensors.status === 'idle' ? (
        <Card>
          <Subtitle>Enable motion sensors</Subtitle>
          <Body>Allow motion access when Android asks. Raw sensor readings stay on this device; saving a session can sync it to your account.</Body>
          <Button title="Enable motion sensors" onPress={() => { void enableSensors(); }} />
        </Card>
      ) : null}

      {enabled && !complete ? (
        <>
          <Card>
            <Subtitle>Optional zero check</Subtitle>
            <Body>With the bracket upright against a known vertical wall, hold still and set a raw zero. This is only a starting reference, not a full bracket calibration.</Body>
            <Muted>Current raw zero: {sensors.zeroOffsetDeg === 0 ? 'not set' : signedDegrees(sensors.zeroOffsetDeg)}. Sign: {sensors.direction === 1 ? 'sensor positive' : 'flipped'}.</Muted>
            <View style={styles.buttonRow}>
              <Button title="Set raw zero" variant="secondary" onPress={calibrateZero} disabled={!sensors.liveSample?.stable || visits.length > 0} />
              <Button title="Flip sign" variant="secondary" onPress={() => sensors.setDirection(sensors.direction === 1 ? -1 : 1)} disabled={visits.length > 0} />
            </View>
          </Card>

          <Card>
            <View style={styles.cardHeading}>
              <Subtitle>Capture wheel</Subtitle>
              <Badge tone="neutral">Visit {visits.length + 1} of {CAMBER_SEQUENCE.length}</Badge>
            </View>
            <Title>{currentWheel ? WHEEL_NAMES[currentWheel] : 'Pass complete'}</Title>
            <Body>Stand the bracket upright against the side of the rim. With the lip bracket, use the back of the left wheels and the front of the right wheels so the screen faces away from the hub.</Body>
            <Muted>Keep the bracket top toward the front of the car. Lift it off between repeat visits. Sequence: RL, RR, FL, FR, then repeat.</Muted>
            <View style={styles.liveRow}>
              <Metric label="Camber estimate" value={sensors.liveSample?.camberDeg == null ? '--' : signedDegrees(sensors.liveSample.camberDeg)} />
              <Metric label="Uprightness" value={sensors.liveSample ? `${Math.round(sensors.liveSample.uprightness * 100)}%` : '--'} />
            </View>
            <Button title={currentWheel ? `Capture ${WHEEL_NAMES[currentWheel]}` : 'Capture'} onPress={capture} disabled={!sensors.liveSample?.stable} />
            {message ? <Body style={styles.warningText}>{message}</Body> : null}
          </Card>
          <Button title="Restart camber pass" variant="secondary" onPress={restart} />
        </>
      ) : null}

      {complete && !result ? (
        <Card><Badge tone="bad">Pass incomplete</Badge><Body>Each wheel needs two steady readings. Restart and repeat the pass.</Body><Button title="Restart camber pass" onPress={restart} /></Card>
      ) : null}

      {result && !result.valid ? (
        <Card><Badge tone="bad">Do not use this pass</Badge><Body>{result.message}</Body><Button title="Repeat camber pass" onPress={restart} /></Card>
      ) : null}

      {result?.valid ? (
        <>
          <Card>
            <Subtitle>Camber estimates</Subtitle>
            <Body>Values include the optional raw zero and selected sign. They are not corrected for floor slope or bracket calibration.</Body>
            {result.wheels.map((wheel: { wheel: WheelId; name: string; valueDeg: number; repeatabilityDeg: number; confidence: 'high' | 'medium' | 'low' }) => (
              <View key={wheel.wheel} style={styles.resultRow}>
                <View style={styles.resultName}>
                  <Body>{wheel.name}</Body>
                  <Muted>Repeatability {wheel.repeatabilityDeg.toFixed(2)}°</Muted>
                </View>
                <Metric label="Camber" value={signedDegrees(wheel.valueDeg)} />
                <Badge tone={confidenceTone(wheel.confidence)}>{wheel.confidence}</Badge>
              </View>
            ))}
          </Card>
          <Card>
            <Badge tone="warning">Verify before adjustment</Badge>
            <Body>Check the sign and zero on a known wheel, and have a qualified alignment shop verify the Datsun. The 1976 Datsun may have limited suspension adjustability.</Body>
            <Button title={saving ? 'Saving session...' : 'Save session'} onPress={() => { void saveResult(); }} disabled={saving} />
            {saveMessage ? <Muted>{saveMessage}</Muted> : null}
            <Button title="Start a new camber pass" variant="secondary" onPress={restart} />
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
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  liveRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  warningText: { color: colors.warning },
  resultRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, borderTopColor: colors.cardBorder, borderTopWidth: 1, paddingTop: 12 },
  resultName: { flex: 1, minWidth: 140, gap: 4 },
});
