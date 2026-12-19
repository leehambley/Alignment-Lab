import { StyleSheet, View } from 'react-native';
import { Body, Card, Muted, Screen, Subtitle, Title } from '../components/ui';

export default function GuideScreen() {
  return (
    <Screen>
      <View style={styles.heading}>
        <Subtitle>Printed bracket + phone</Subtitle>
        <Title>Setup and safety</Title>
      </View>

      <Card>
        <Subtitle>Bracket setup</Subtitle>
        <Body>Use a printed bracket and wedge matching your phone width in its case.</Body>
        <Muted>Follow the bracket manufacturer&apos;s instructions for materials, layer height, supports, fit, and licensing.</Muted>
      </Card>

      <Card>
        <Subtitle>Fit the phone</Subtitle>
        <Body>Drop the phone in screen up, top against the FRONT end stop and right side against the rail. Push the wedge in beside it, thin end toward FRONT, until snug.</Body>
        <Muted>A camera bump may make the phone sit slightly nose-up. This prototype&apos;s ground rest is not a substitute for full bracket calibration.</Muted>
      </Card>

      <Card>
        <Subtitle>Toe</Subtitle>
        <Body>Start with the bracket flat on the ground for ten seconds. Then hold it flat on top of each wheel, screen up, FRONT toward the front of the car, with both prongs on the rim&apos;s metal lip.</Body>
        <Muted>Capture each wheel twice in the order shown by the app. Lift the bracket completely off between visits. Keep the phone still until Capture unlocks.</Muted>
      </Card>

      <Card>
        <Subtitle>Camber</Subtitle>
        <Body>Stand the bracket upright against the side of the rim. With the lip bracket, use the back of the left wheels and the front of the right wheels so the screen faces away from the hub.</Body>
        <Muted>The optional wall zero is only a starting reference. Floor slope and bracket geometry are not fully corrected in this prototype.</Muted>
      </Card>

      <Card>
        <Subtitle>Vehicle safety</Subtitle>
        <Body>Use a level, firm surface, engine off, steering centred, and wheel chocks. Keep hands and clothing clear of the tire and suspension.</Body>
        <Muted>Do not adjust tie rods, control arms, or other parts from an unverified phone reading. Have a qualified alignment shop check the result before highway driving or carrying heavy loads.</Muted>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6 },
});
