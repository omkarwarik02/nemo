/**
 * Light / dark / follow the phone. Each option shows a tiny preview of the
 * app in that mode, drawn from the real palettes.
 */
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Icon, Screen, Text, type IconName } from '@/components/ui';
import { SettingsHeader } from '@/components/settings/parts';
import { useTheme, type ThemePreference } from '@/providers/ThemeProvider';
import { haptics } from '@/lib/haptics';
import { colors, darkColors, lightColors, radius, space, themed } from '@/theme';

const OPTIONS: { id: ThemePreference; label: string; detail: string; icon: IconName }[] = [
  { id: 'system', label: 'Match my phone', detail: 'Switches with your phone’s light or dark setting', icon: 'phone' },
  { id: 'light', label: 'Light', detail: 'Warm paper, easy in daylight', icon: 'sun' },
  { id: 'dark', label: 'Dark', detail: 'Easier on the eyes at night', icon: 'moon' },
];

export default function Appearance() {
  const { preference, setPreference } = useTheme();

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <SettingsHeader title="Appearance" subtitle="Choose how Nemo looks. Your numbers keep the same colours for money in and out." />
      <View style={styles.list}>
        {OPTIONS.map((o, i) => {
          const on = preference === o.id;
          return (
            <Animated.View key={o.id} entering={FadeInDown.delay(i * 60).duration(360)}>
              <Pressable
                onPress={() => {
                  if (on) return;
                  haptics.select();
                  setPreference(o.id);
                }}
                style={[styles.option, on && styles.optionOn]}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${o.label}. ${o.detail}`}
              >
                <Preview mode={o.id} />
                <View style={styles.flex}>
                  <View style={styles.labelRow}>
                    <Icon name={o.icon} size={18} />
                    <Text variant="bodyStrong">{o.label}</Text>
                  </View>
                  <Text variant="caption" color="textMuted">
                    {o.detail}
                  </Text>
                </View>
                <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </Screen>
  );
}

/** A miniature screen: background, hero card, a bar and a mint tip. */
function Preview({ mode }: { mode: ThemePreference }) {
  const half = (c: typeof lightColors) => (
    <View style={[styles.half, { backgroundColor: c.bg }]}>
      <View style={[styles.miniHero, { backgroundColor: c.ink }]}>
        <View style={[styles.miniLine, { backgroundColor: c.textOnInk, width: '60%' }]} />
        <View style={[styles.miniLine, { backgroundColor: c.nemo, width: '35%' }]} />
      </View>
      <View style={[styles.miniCard, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={[styles.miniLine, { backgroundColor: c.text, width: '70%' }]} />
        <View style={[styles.miniLine, { backgroundColor: c.textFaint, width: '45%' }]} />
      </View>
      <View style={[styles.miniTip, { backgroundColor: c.nemoSoft }]} />
    </View>
  );
  return (
    <View style={styles.preview}>
      {mode === 'dark' ? half(darkColors) : half(lightColors)}
      {mode === 'system' && half(darkColors)}
    </View>
  );
}

const styles = themed(() => ({
  flex: { flex: 1, gap: 4 },
  list: { gap: space.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  optionOn: { borderColor: colors.text },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.textFaint, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  preview: { width: 76, height: 92, borderRadius: radius.md, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: colors.border },
  half: { flex: 1, padding: 5, gap: 4 },
  miniHero: { borderRadius: 5, padding: 5, gap: 3, height: 30, justifyContent: 'center' },
  miniCard: { borderRadius: 5, padding: 5, gap: 3, borderWidth: 1 },
  miniLine: { height: 3, borderRadius: 2 },
  miniTip: { height: 12, borderRadius: 5 },
}));
