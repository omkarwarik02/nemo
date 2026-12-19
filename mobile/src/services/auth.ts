import { api } from '@/lib/api';

/** What Nemo may notify about. */
export type NotificationPrefs = {
  budget: boolean;
  goals: boolean;
  spending: boolean;
  weekly: boolean;
  reminder: boolean;
  reminderHour: number;
  reminderMinute: number;
};

export const DEFAULT_PREFS: NotificationPrefs = { budget: true, goals: true, spending: true, weekly: true, reminder: false, reminderHour: 21, reminderMinute: 0 };

/** Mirrors the server's PublicUser. */
export type User = {
  id: string;
  email: string;
  name: string;
  currency: string;
  onboarding: { status: 'not_started' | 'in_progress' | 'completed'; completedAt: string | null };
  notifications: NotificationPrefs;
  createdAt: string;
};

type AuthResponse = { token: string; user: User };

export const authService = {
  signUp: (input: { name: string; email: string; password: string }) =>
    api<AuthResponse>('/auth/signup', { method: 'POST', body: input, auth: false }),

  signIn: (input: { email: string; password: string }) =>
    api<AuthResponse>('/auth/login', { method: 'POST', body: input, auth: false }),

  me: () => api<{ user: User }>('/me').then((r) => r.user),

  updateMe: (patch: Partial<Pick<User, 'name' | 'currency'>>) =>
    api<{ user: User }>('/me', { method: 'PATCH', body: patch }).then((r) => r.user),

  updateNotifications: (patch: Partial<NotificationPrefs>) =>
    api<{ user: User }>('/me/notifications', { method: 'PATCH', body: patch }).then((r) => r.user),

  changePassword: (current: string, next: string) => api<{ ok: true }>('/me/password', { method: 'POST', body: { current, next } }),

  exportData: () => api<Record<string, unknown>>('/me/export'),

  deleteAccount: (password: string) => api<void>('/me', { method: 'DELETE', body: { password } }),
};
