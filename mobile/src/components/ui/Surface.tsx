import { View, type ViewProps } from 'react-native';
import { colors, radius, shadow, space, themed } from '@/theme';

export type SurfaceProps = ViewProps & {
  /**
   * raised: white card with soft shadow (use sparingly, for key content)
   * flat: bordered, no shadow (secondary lists)
   * sunken: tinted inset (inputs, grouped settings)
   * ink: dark, for the single most important block on a screen
   * accent: persimmon tint, for calls to action
   * nemo: mint tint, for Nemo's tips and insights
   */
  tone?: 'raised' | 'flat' | 'sunken' | 'ink' | 'accent' | 'nemo';
  padded?: boolean;
};

export function Surface({ tone = 'raised', padded = true, style, ...rest }: SurfaceProps) {
  return <View style={[styles.base, styles[tone], padded && styles.padded, style]} {...rest} />;
}

const styles = themed(() => ({
  base: { borderRadius: radius.lg },
  padded: { padding: space.lg + 4 },
  raised: { backgroundColor: colors.surface, ...shadow.raised },
  flat: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  sunken: { backgroundColor: colors.surfaceSunken },
  ink: { backgroundColor: colors.ink, borderRadius: radius.xl },
  accent: { backgroundColor: colors.accentSoft },
  nemo: { backgroundColor: colors.nemoSoft },
}));
