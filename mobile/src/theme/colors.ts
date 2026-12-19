/**
 * Nemo colour palette.
 *
 * Identity: warm "paper" neutrals + ONE action accent (persimmon), and Nemo's
 * own mint, used only for Nemo himself and the things he says (tips, bubbles).
 * Persimmon complements the mint and stays clearly apart from income green.
 * Money colours (gain / loss) are deliberately separate from the accent so
 * a red-ish button is never confused with "you lost money".
 */

const lightPalette = {
  // Warm neutrals — think recycled paper and ink, not cold greys.
  paper: '#F5EFE6', // app background
  paperDeep: '#EDE5D8', // pressed / sunken areas, skeletons
  card: '#FFFCF7', // raised surfaces
  line: '#E2D8C9', // hairlines and borders
  stone: '#A79C8C', // disabled text, placeholders
  bark: '#6E6457', // secondary text
  ink: '#211D18', // dark surfaces: hero cards, selected chips, the tab bar

  // The one accent.
  persimmon: '#E2572B',
  persimmonDeep: '#B8411C', // pressed state
  persimmonSoft: '#FBE3D7', // tinted backgrounds

  // Nemo's mint, sampled from the official character art.
  mint: '#8DEBD3',
  mintDeep: '#1A8F7B', // text/icons on mint tints
  mintSoft: '#DDF6EE', // Nemo's tip bubbles

  // Money semantics.
  moss: '#2E7A4F', // income / under budget / positive
  mossSoft: '#DCEDE1',
  claret: '#B3263E', // expense over budget / negative
  claretSoft: '#F6DCE0',
  ochre: '#B7801A', // warnings, estimates
  ochreSoft: '#F6EACB',
};

/**
 * Dark mode: the same warm identity at night. Backgrounds are a deep
 * roasted brown (not pure black or cold grey), text is the paper colour,
 * and every accent is lifted a step so it keeps its contrast.
 */
const darkPalette: typeof lightPalette = {
  paper: '#15120F',
  paperDeep: '#26211C',
  card: '#1F1B17',
  line: '#352E27',
  stone: '#81776B',
  bark: '#B4A999',
  ink: '#3A322A',

  persimmon: '#EE6A3F',
  persimmonDeep: '#D4542B',
  persimmonSoft: '#3B2219',

  mint: '#8DEBD3',
  mintDeep: '#86E3CB',
  mintSoft: '#173530',

  moss: '#64BF8A',
  mossSoft: '#1B3324',
  claret: '#F0758A',
  claretSoft: '#3E1D24',
  ochre: '#E2B04E',
  ochreSoft: '#3A2F17',
};

function semantic(p: typeof lightPalette, dark: boolean) {
  return {
    ...p,

    bg: p.paper,
    surface: p.card,
    surfaceSunken: p.paperDeep,
    border: p.line,

    text: dark ? '#F2EBE0' : p.ink,
    textMuted: p.bark,
    textFaint: p.stone,
    textOnAccent: '#FFFFFF',
    textOnInk: '#F5EFE6',
    /** Selected chips and toggles: strongest contrast against the page. */
    selected: dark ? '#F2EBE0' : p.ink,
    textOnSelected: dark ? p.paper : '#F5EFE6',
    /** Text and icons sitting on Nemo's bright mint. */
    textOnNemo: dark ? '#10261F' : p.ink,

    accent: p.persimmon,
    accentPressed: p.persimmonDeep,
    accentSoft: p.persimmonSoft,

    positive: p.moss,
    positiveSoft: p.mossSoft,
    negative: p.claret,
    negativeSoft: p.claretSoft,
    estimate: p.ochre,
    estimateSoft: p.ochreSoft,

    nemo: p.mint,
    nemoDeep: p.mintDeep,
    nemoSoft: p.mintSoft,

    /** Recessive chart bars: a neutral step, not a series colour. */
    barRest: dark ? '#3B342C' : '#D9CEC0',
    /** Dimmed backdrop behind sheets and overlays. */
    scrim: dark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(28, 24, 20, 0.45)',
  };
}

export const lightColors = semantic(lightPalette, false);
export const darkColors = semantic(darkPalette, true);

export type ColorName = keyof typeof lightColors;

/**
 * The live colour set. Its values are swapped in place when the theme
 * changes (see theme/scheme.ts), so always read from it at render time
 * or inside themed() styles, never copy a value into a module constant.
 */
export const colors: Record<ColorName, string> = { ...lightColors };

/** Chart / category colours: muted and warm so charts sit inside the palette. */
export const categoryColors = [
  '#E2572B', // persimmon
  '#2E7A4F', // moss
  '#C99A2E', // mustard
  '#3D6B7A', // slate teal
  '#9C5B7B', // plum
  '#8A7457', // clay
  '#D98E73', // peach
  '#5B5F3A', // olive
] as const;

