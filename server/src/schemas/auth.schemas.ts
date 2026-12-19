import { z } from 'zod';

const email = z
  .string({ error: 'Enter your email.' })
  .trim()
  .toLowerCase()
  .min(1, 'Enter your email.')
  .pipe(z.email({ error: "That email doesn't look right." }));

const name = z
  .string({ error: 'Tell us your name.' })
  .trim()
  .min(1, 'Tell us your name.')
  .max(60, 'Keep it under 60 characters.');

export const signupSchema = z.object({
  name,
  email,
  password: z
    .string({ error: 'Choose a password.' })
    .min(8, 'Use at least 8 characters.')
    .max(128, 'Keep it under 128 characters.'),
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.'),
});

export const updateProfileSchema = z
  .object({
    name: name.optional(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code, like INR.')
      .optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' });

export const notificationPrefsSchema = z
  .object({
    budget: z.boolean(),
    goals: z.boolean(),
    spending: z.boolean(),
    weekly: z.boolean(),
    reminder: z.boolean(),
    reminderHour: z.number().int().min(0).max(23),
    reminderMinute: z.number().int().min(0).max(59),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' });

export const changePasswordSchema = z.object({
  current: z.string({ error: 'Enter your current password.' }).min(1, 'Enter your current password.'),
  next: z.string({ error: 'Choose a new password.' }).min(8, 'Use at least 8 characters.').max(128, 'Keep it under 128 characters.'),
});

export const deleteAccountSchema = z.object({
  password: z.string({ error: 'Enter your password to confirm.' }).min(1, 'Enter your password to confirm.'),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
