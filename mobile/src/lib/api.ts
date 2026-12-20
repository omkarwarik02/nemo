import Constants from 'expo-constants';

/**
 * Typed fetch wrapper for the Nemo API.
 * - Base URL: EXPO_PUBLIC_API_URL if set (APK builds), otherwise the computer
 *   running the Expo dev server, on port 4000 (so a phone on the same Wi-Fi works).
 * - Errors always come back as ApiError with a message that's safe to show.
 */
const API_PORT = 4000;
const TIMEOUT_MS = 15000;
/** Uploads (voice clips) get longer: transcription + AI take a few seconds. */
const UPLOAD_TIMEOUT_MS = 45000;

function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:${API_PORT}`;
}

export const API_URL = resolveBaseUrl();

export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status, or 0 when the server couldn't be reached. */
    public status: number,
    public code: string,
    /** Per-field messages for forms, e.g. { email: '…' }. */
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
  get isNetwork() {
    return this.status === 0;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Called when an authenticated request gets 401 (expired/revoked session). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown; auth?: boolean; signal?: AbortSignal };

const NETWORK_MESSAGE = "I can't reach Nemo's servers right now. Check your connection and try again.";

/** What we need from a response, whichever transport sent the request. */
type RawResponse = { ok: boolean; status: number; data: any };

/**
 * Multipart uploads go through XMLHttpRequest, not fetch.
 * Expo SDK 58 replaces the global fetch with expo/fetch, which can't send
 * React Native's `{ uri, name, type }` file parts (it throws before sending).
 * React Native's XHR still streams those files from disk natively.
 */
function sendForm(url: string, method: string, headers: Record<string, string>, form: FormData, signal: AbortSignal): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, data });
    };
    xhr.onerror = () => reject(new Error('network'));
    xhr.onabort = () => reject(new Error('aborted'));
    xhr.ontimeout = () => reject(new Error('timeout'));
    if (signal.aborted) return reject(new Error('aborted'));
    signal.addEventListener('abort', () => xhr.abort());
    xhr.send(form);
  });
}

export async function api<T>(path: string, { method = 'GET', body, auth = true, signal }: Options = {}): Promise<T> {
  const controller = new AbortController();
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const timer = setTimeout(() => controller.abort(), isForm ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS);
  signal?.addEventListener('abort', () => controller.abort());

  const url = `${API_URL}${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    // FormData sets its own multipart boundary header.
    ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
    ...(auth && authToken && { Authorization: `Bearer ${authToken}` }),
  };

  let res: RawResponse;
  try {
    if (isForm) {
      res = await sendForm(url, method, headers, body as FormData, controller.signal);
    } else {
      const r = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      res = { ok: r.ok, status: r.status, data: await r.json().catch(() => null) };
    }
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0, 'network');
  } finally {
    clearTimeout(timer);
  }

  const { data } = res;
  if (!res.ok) {
    const err = data?.error;
    const apiError = new ApiError(
      err?.message ?? 'Something went wrong. Please try again.',
      res.status,
      err?.code ?? 'unknown',
      err?.fields ?? {},
    );
    if (res.status === 401 && auth && authToken) onUnauthorized?.();
    throw apiError;
  }
  return data as T;
}
