/** 4-pt spacing scale. Use names, never raw numbers, in layouts. */
export const space = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  huge: 64,
} as const;

/** Mixed radii on purpose: not everything is the same rounded card. */
export const radius = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 22,
  xl: 32,
  pill: 999,
} as const;

/** Standard horizontal page gutter. */
export const gutter = space.xl;

export const shadow = {
  // Soft, warm-tinted shadow (not pure black) for raised surfaces.
  raised: {
    shadowColor: '#5A3A1E',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  none: {},
} as const;

export type Space = keyof typeof space;
