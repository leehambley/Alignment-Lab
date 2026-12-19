import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Badge, Body, Button, Card, Muted, Screen, Subtitle, Title } from '../components/ui';

export default function HomeScreen() {
  return (
    <Screen>
      <View style={styles.heading}>
        <Badge tone="accent">Cross-platform prototype</Badge>
        <Subtitle>Phone + printed bracket</Subtitle>
        <Title>Datsun Alignment Lab</Title>
        <Body>A sensor-based toe and camber companion for Android and iOS.</Body>
      </View>

      <Card>
        <Subtitle>Vehicle profile</Subtitle>
        <Title>1976 Datsun</Title>
        <Body>Use level, firm ground and wheel chocks. This classic may have limited suspension adjustability; do not force adjustment points.</Body>
        <Muted>Readings are estimates. A qualified alignment shop should verify the car before highway driving or carrying heavy loads.</Muted>
      </Card>

      <Card>
        <Subtitle>Start a measurement</Subtitle>
        <Button title="Start toe lap" onPress={() => router.push('/toe')} />
        <Button title="Start camber pass" variant="secondary" onPress={() => router.push('/camber')} />
        <Button title="Bracket and safety guide" variant="secondary" onPress={() => router.push('/guide')} />
        <Button
          title="Saved sessions"
          variant="secondary"
          onPress={() => router.push({ pathname: '/sessions', params: { refresh: Date.now().toString() } })}
        />
      </Card>

      <Card>
        <Subtitle>What this prototype does</Subtitle>
        <Body>Guides an eight-visit toe lap, estimates relative gyroscope drift, checks repeat visits, and records two camber readings per wheel.</Body>
        <Muted>Toe yaw is relative to the initial ground rest. Camber uses the accelerometer and an optional raw zero.</Muted>
      </Card>

      <Card>
        <Subtitle>Not a professional alignment machine</Subtitle>
        <Muted>This version does not perform full wall-based bracket calibration, floor-slope correction, factory specification lookup, caster, steer-ahead, or thrust-angle measurement. Do not use it as the sole basis for suspension work.</Muted>
      </Card>

      <View style={styles.footer}>
        <Muted>Built with Expo and React Native. Raw sensor data stays on the device; saved sessions can sync.</Muted>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 10 },
  footer: { paddingVertical: 8 },
});
