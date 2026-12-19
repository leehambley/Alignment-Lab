import { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const colors = {
  background: '#0d1117',
  card: '#171e28',
  cardBorder: '#2b3746',
  text: '#f3f6fa',
  muted: '#9aa7b8',
  accent: '#f4a261',
  accentDark: '#3b2b1d',
  good: '#70c1b3',
  warning: '#e9c46a',
  bad: '#ef767a',
};

export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: { children: ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warning' | 'bad' | 'accent' }) {
  return (
    <View style={[styles.badge, badgeTones[tone]]}>
      <Text style={[styles.badgeText, textTones[tone]]}>{children}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        buttonVariants[variant],
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={[styles.buttonText, variant === 'primary' && styles.primaryButtonText]}>{title}</Text>
    </Pressable>
  );
}

export function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      {detail ? <Text style={styles.metricDetail}>{detail}</Text> : null}
    </View>
  );
}

const badgeTones: Record<string, ViewStyle> = {
  neutral: { backgroundColor: '#253140' },
  good: { backgroundColor: '#173b35' },
  warning: { backgroundColor: '#403719' },
  bad: { backgroundColor: '#482328' },
  accent: { backgroundColor: colors.accentDark },
};

const textTones: Record<string, StyleProp<TextStyle>> = {
  neutral: { color: colors.muted },
  good: { color: colors.good },
  warning: { color: colors.warning },
  bad: { color: colors.bad },
  accent: { color: colors.accent },
};

const buttonVariants: Record<'primary' | 'secondary' | 'danger', ViewStyle> = {
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: '#253140', borderColor: colors.cardBorder, borderWidth: 1 },
  danger: { backgroundColor: '#482328', borderColor: colors.bad, borderWidth: 1 },
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 20, paddingBottom: 40, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 16, padding: 18, gap: 12 },
  title: { color: colors.text, fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { color: colors.accent, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { color: colors.text, fontSize: 16, lineHeight: 23 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  badge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { fontSize: 12, lineHeight: 16, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  button: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  buttonDisabled: { opacity: 0.4 },
  buttonPressed: { opacity: 0.75 },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  primaryButtonText: { color: '#1b160f' },
  metric: { flex: 1, minWidth: 130, gap: 4 },
  metricLabel: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  metricValue: { color: colors.text, fontSize: 25, lineHeight: 31, fontWeight: '700', fontVariant: ['tabular-nums'] },
  metricDetail: { color: colors.muted, fontSize: 12, lineHeight: 17 },
});
