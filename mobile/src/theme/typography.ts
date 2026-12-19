import type { TextStyle } from 'react-native';
import {
  BricolageGrotesque_500Medium,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';

/** Passed to useFonts() in the root layout. Keys become fontFamily names. */
export const fontAssets = {
  BricolageGrotesque_500Medium,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
};

/**
 * Display: Bricolage Grotesque — quirky, warm, gives Nemo a voice.
 * Body + numbers: Manrope — clean, highly legible, has tabular figures.
 * On Android each weight is its own family, so we never rely on fontWeight.
 */
export const fonts = {
  display: 'BricolageGrotesque_700Bold',
  displayMedium: 'BricolageGrotesque_500Medium',
  displayHeavy: 'BricolageGrotesque_800ExtraBold',
  body: 'Manrope_400Regular',
  bodyMedium: 'Manrope_500Medium',
  bodySemibold: 'Manrope_600SemiBold',
  bodyBold: 'Manrope_700Bold',
} as const;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

export const type = {
  // Display — headlines and Nemo's speech.
  hero: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 44, letterSpacing: -1.2 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  heading: { fontFamily: fonts.display, fontSize: 21, lineHeight: 27, letterSpacing: -0.3 },
  subheading: { fontFamily: fonts.displayMedium, fontSize: 17, lineHeight: 23 },

  // Body.
  bodyLarge: { fontFamily: fonts.body, fontSize: 17, lineHeight: 26 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemibold, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  button: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 20, letterSpacing: 0.2 },

  // Money — always tabular so digits line up in lists.
  moneyHero: { fontFamily: fonts.bodyBold, fontSize: 44, lineHeight: 50, letterSpacing: -1.5, fontVariant: tabular },
  moneyLarge: { fontFamily: fonts.bodyBold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6, fontVariant: tabular },
  money: { fontFamily: fonts.bodySemibold, fontSize: 16, lineHeight: 22, fontVariant: tabular },
  moneySmall: { fontFamily: fonts.bodySemibold, fontSize: 13, lineHeight: 18, fontVariant: tabular },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
