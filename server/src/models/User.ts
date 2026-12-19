import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

/**
 * A Nemo account. Kept small on purpose: the financial profile built during
 * onboarding (Module 3) lives in its own collection, linked by user id.
 */
const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    currency: { type: String, default: 'INR', uppercase: true, minlength: 3, maxlength: 3 },
    /** Where the user is in onboarding, so the app can resume it. */
    onboarding: {
      status: { type: String, enum: ['not_started', 'in_progress', 'completed'], default: 'not_started' },
      completedAt: { type: Date },
    },
    /** What Nemo may notify about. Notifications are scheduled on the phone. */
    notifications: {
      budget: { type: Boolean, default: true },
      goals: { type: Boolean, default: true },
      spending: { type: Boolean, default: true },
      weekly: { type: Boolean, default: true },
      reminder: { type: Boolean, default: false },
      reminderHour: { type: Number, default: 21, min: 0, max: 23 },
      reminderMinute: { type: Number, default: 0, min: 0, max: 59 },
    },
  },
  { timestamps: true },
);

export type User = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<User>;

export const UserModel = model('User', userSchema);

/** The shape the app receives. Never includes the password hash. */
export function toPublicUser(u: UserDoc) {
  return {
    id: u.id as string,
    email: u.email,
    name: u.name,
    currency: u.currency,
    onboarding: { status: u.onboarding?.status ?? 'not_started', completedAt: u.onboarding?.completedAt ?? null },
    notifications: {
      budget: u.notifications?.budget ?? true,
      goals: u.notifications?.goals ?? true,
      spending: u.notifications?.spending ?? true,
      weekly: u.notifications?.weekly ?? true,
      reminder: u.notifications?.reminder ?? false,
      reminderHour: u.notifications?.reminderHour ?? 21,
      reminderMinute: u.notifications?.reminderMinute ?? 0,
    },
    createdAt: u.createdAt,
  };
}

export type PublicUser = ReturnType<typeof toPublicUser>;
