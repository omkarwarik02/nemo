import { StyleSheet } from 'react-native';
import { colors, darkColors, lightColors } from './colors';

/**
 * Light / dark switching without threading a theme hook through every
 * component: `colors` is swapped in place, and each themed() stylesheet
 * rebuilds itself the next time it's read. ThemeProvider then remounts the
 * screens so everything renders again with the new values.
 */
export type Scheme = 'light' | 'dark';

let current: Scheme = 'light';
let version = 0;

export const currentScheme = () => current;

/** Returns true when the scheme actually changed. */
export function applyScheme(next: Scheme): boolean {
  if (next === current) return false;
  Object.assign(colors, next === 'dark' ? darkColors : lightColors);
  current = next;
  version += 1;
  return true;
}

/**
 * Like StyleSheet.create, but takes a function so the styles are rebuilt
 * from the current colours whenever the scheme changes.
 */
type Styles = Parameters<typeof StyleSheet.create>[0];

export function themed<S extends Styles>(factory: () => S & Styles): Readonly<S> {
  let builtFor = -1;
  let sheet = {} as Readonly<S>;
  return new Proxy(sheet, {
    get(_target, key) {
      if (builtFor !== version) {
        sheet = StyleSheet.create(factory());
        builtFor = version;
      }
      return sheet[key as keyof S];
    },
  });
}
