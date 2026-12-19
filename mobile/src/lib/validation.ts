/**
 * Client-side checks that mirror the server's rules (server/src/schemas),
 * so most mistakes are caught instantly. The server stays the source of truth.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const validate = {
  name(v: string) {
    const t = v.trim();
    if (!t) return 'Tell us your name.';
    if (t.length > 60) return 'Keep it under 60 characters.';
    return undefined;
  },
  email(v: string) {
    const t = v.trim();
    if (!t) return 'Enter your email.';
    if (!EMAIL.test(t)) return "That email doesn't look right.";
    return undefined;
  },
  newPassword(v: string) {
    if (!v) return 'Choose a password.';
    if (v.length < 8) return 'Use at least 8 characters.';
    if (v.length > 128) return 'Keep it under 128 characters.';
    return undefined;
  },
  password(v: string) {
    return v ? undefined : 'Enter your password.';
  },
};

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** Runs the given checks; returns only the failing fields. */
export function check<K extends string>(rules: Record<K, () => string | undefined>): FieldErrors<K> {
  const out: FieldErrors<K> = {};
  for (const key of Object.keys(rules) as K[]) {
    const msg = rules[key]();
    if (msg) out[key] = msg;
  }
  return out;
}
