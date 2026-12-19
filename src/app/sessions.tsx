import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Badge, Body, Button, Card, Muted, Screen, Subtitle, Title } from '../components/ui';
import { useFirebaseAuth } from '../hooks/useFirebaseAuth';
import {
  isGoogleSignInConfigured,
  signInWithGoogle,
  signOutWithGoogle,
} from '../lib/firebaseClient';
import type { AlignmentSession } from '../lib/sessionModel';
import { loadSessions } from '../lib/sessionStorage';
import {
  deleteSessionWithOptionalSync,
  syncSessionsWithCloud,
} from '../lib/sessionSync';

function summary(session: AlignmentSession): string {
  if (session.toe) {
    return `Front total toe ${session.toe.front.totalToeDeg.toFixed(2)}°; rear total toe ${session.toe.rear.totalToeDeg.toFixed(2)}°`;
  }
  if (session.camber) {
    return session.camber.wheels
      .map((wheel) => `${wheel.name} ${wheel.valueDeg >= 0 ? '+' : ''}${wheel.valueDeg.toFixed(2)}°`)
      .join('; ');
  }
  return 'No measurements saved';
}

export default function SessionsScreen() {
  const params = useLocalSearchParams<{ refresh?: string }>();
  const auth = useFirebaseAuth();
  const [sessions, setSessions] = useState<AlignmentSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  const reload = useCallback(() => {
    loadSessions()
      .then((loaded) => {
        setSessions(loaded);
        setError(null);
      })
      .catch(() => setError('Saved sessions could not be loaded.'));
  }, []);

  useEffect(() => {
    reload();
  }, [params.refresh, reload]);

  const sync = async () => {
    if (!auth.user) return;
    setCloudBusy(true);
    setCloudMessage(null);
    setError(null);
    try {
      const result = await syncSessionsWithCloud(auth.user.uid);
      setSessions(result.sessions);
      setCloudMessage(result.pending === 0
        ? 'Cloud sync complete.'
        : `Saved locally; ${result.pending} cloud ${result.pending === 1 ? 'change' : 'changes'} still need syncing.`);
    } catch {
      setError('Cloud sync could not be completed. Check your connection and try again.');
    } finally {
      setCloudBusy(false);
    }
  };

  const signIn = async () => {
    setCloudBusy(true);
    setCloudMessage(null);
    setError(null);
    try {
      await signInWithGoogle();
      setCloudMessage('Signed in with Google. You can now sync sessions.');
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Google sign-in failed.');
    } finally {
      setCloudBusy(false);
    }
  };

  const signOut = async () => {
    setCloudBusy(true);
    setCloudMessage(null);
    setError(null);
    try {
      await signOutWithGoogle();
      setCloudMessage('Signed out. Your sessions remain on this device.');
    } catch {
      setError('Sign-out could not be completed.');
    } finally {
      setCloudBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      const result = await deleteSessionWithOptionalSync(id);
      setSessions(result.sessions);
      setCloudMessage(result.cloudSynced === false
        ? 'Session deleted locally; cloud delete will retry.'
        : null);
      setError(null);
    } catch {
      setError('The session could not be deleted.');
    }
  };

  return (
    <Screen>
      <View style={styles.heading}>
        <Subtitle>On this device</Subtitle>
        <Title>Saved sessions</Title>
        <Body>Sessions are stored locally first. Sign in with Google to sync them across devices.</Body>
      </View>

      <Card>
        <Subtitle>Cloud sync</Subtitle>
        {!auth.configured ? (
          <Body>Firebase is not configured. Your sessions remain on this device.</Body>
        ) : auth.loading ? (
          <Body>Checking Google sign-in...</Body>
        ) : auth.user ? (
          <>
            <Badge tone="good">Signed in</Badge>
            <Body>{auth.user.email ?? 'Google account'}</Body>
            <Muted>Only saved sessions are uploaded. Raw sensor readings stay on this device.</Muted>
            <View style={styles.buttonRow}>
              <Button title={cloudBusy ? 'Syncing...' : 'Sync now'} onPress={() => { void sync(); }} disabled={cloudBusy} />
              <Button title="Sign out" variant="secondary" onPress={() => { void signOut(); }} disabled={cloudBusy} />
            </View>
          </>
        ) : isGoogleSignInConfigured ? (
          <>
            <Body>Sign in with Google to back up and restore saved sessions.</Body>
            <Button title={cloudBusy ? 'Signing in...' : 'Sign in with Google'} onPress={() => { void signIn(); }} disabled={cloudBusy} />
          </>
        ) : (
          <Body>Google sign-in needs a web OAuth client ID. Your sessions remain on this device.</Body>
        )}
        {cloudMessage ? <Muted>{cloudMessage}</Muted> : null}
      </Card>

      {error ? <Card><Badge tone="bad">Storage error</Badge><Body>{error}</Body></Card> : null}
      {!error && sessions.length === 0 ? (
        <Card><Body>No saved sessions yet. Complete a toe lap or camber pass and choose Save session.</Body></Card>
      ) : null}

      {sessions.map((session) => (
        <Card key={session.id}>
          <View style={styles.row}>
            <Badge tone={session.kind === 'toe' ? 'accent' : 'good'}>{session.kind}</Badge>
            <Muted>{new Date(session.createdAt).toLocaleString()}</Muted>
          </View>
          <Title>{session.vehicle}</Title>
          <Body>{summary(session)}</Body>
          {session.calibration ? (
            <Muted>
              Calibration: {session.calibration.groundRest ? 'ground rest completed' : 'not recorded'}
              {session.calibration.camberZeroDeg !== undefined
                ? `; camber zero ${session.calibration.camberZeroDeg.toFixed(2)}°`
                : ''}
            </Muted>
          ) : null}
          <Button title="Delete session" variant="danger" onPress={() => { void remove(session.id); }} />
        </Card>
      ))}

      <Button title="Refresh" variant="secondary" onPress={reload} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
