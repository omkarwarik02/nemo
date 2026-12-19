import { Easing } from 'react-native-reanimated';

/** Shared animation timings so the whole app moves with one rhythm. */
export const duration = {
  instant: 120,
  fast: 200,
  base: 320,
  slow: 520,
} as const;

export const springs = {
  /** Buttons, chips: quick and tight. */
  press: { damping: 18, stiffness: 320, mass: 0.6 },
  /** Cards and sheets entering. */
  gentle: { damping: 20, stiffness: 160, mass: 1 },
  /** Nemo reactions: a little bounce, he has personality. */
  bouncy: { damping: 9, stiffness: 180, mass: 0.8 },
} as const;

export const easing = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  out: Easing.out(Easing.cubic),
  inOut: Easing.inOut(Easing.sin),
} as const;
