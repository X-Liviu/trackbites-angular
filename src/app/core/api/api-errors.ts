import { HttpErrorResponse } from '@angular/common/http';

const DEFAULT_MESSAGE = 'Something went wrong. Please try again.';
const OFFLINE_MESSAGE = 'Cannot reach the server. It may be waking up, so try again in a minute.';

// 0: no answer at all (no internet, or the browser blocked the request). 502, 503 and 504: the
// host answered instead of our API, because the API is down or still waking up.
const UNREACHABLE_STATUSES = [0, 502, 503, 504];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Turns any error thrown by an API call into user-facing messages.
 * The backend answers errors as `{ error: string[] }` (sometimes a plain string).
 */
export function apiErrorMessages(error: unknown, fallback = DEFAULT_MESSAGE): string[] {
  if (!(error instanceof HttpErrorResponse)) return [fallback];
  if (UNREACHABLE_STATUSES.includes(error.status)) return [OFFLINE_MESSAGE];

  const body: unknown = error.error;
  if (isRecord(body)) {
    const raw = body['error'];
    if (Array.isArray(raw)) {
      const messages = raw.filter((m): m is string => typeof m === 'string' && m.length > 0);
      if (messages.length > 0) return messages;
    }
    if (typeof raw === 'string' && raw.length > 0) return [raw];
  }
  return [fallback];
}

export function apiErrorMessage(error: unknown, fallback = DEFAULT_MESSAGE): string {
  return apiErrorMessages(error, fallback).join(' ');
}

/** True when a 401 was caused by the JWT itself (missing, invalid or expired). */
export function isTokenError(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse) || error.status !== 401) return false;
  return apiErrorMessages(error, '').some((message) => message.toLowerCase().startsWith('token'));
}
