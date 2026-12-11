import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage, apiErrorMessages, isTokenError } from './api-errors';

function httpError(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('apiErrorMessages', () => {
  it('returns the messages of the backend error array', () => {
    const error = httpError(400, { error: ['The name is already taken', 'Grams too high'] });
    expect(apiErrorMessages(error)).toEqual(['The name is already taken', 'Grams too high']);
  });

  it('accepts a plain string error body', () => {
    expect(apiErrorMessages(httpError(404, { error: 'unknown endpoint' }))).toEqual([
      'unknown endpoint',
    ]);
  });

  it.each([0, 502, 503, 504])('explains that the API cannot be reached (status %i)', (status) => {
    expect(apiErrorMessage(httpError(status, '<html>'))).toContain('Cannot reach the server');
  });

  it('falls back when the body has no usable message', () => {
    expect(apiErrorMessages(httpError(500, '<html>'), 'Fallback')).toEqual(['Fallback']);
    expect(apiErrorMessages(new Error('boom'), 'Fallback')).toEqual(['Fallback']);
  });
});

describe('isTokenError', () => {
  it('is true only for 401 errors about the token', () => {
    expect(isTokenError(httpError(401, { error: ['token expired'] }))).toBe(true);
    expect(isTokenError(httpError(401, { error: ['Current password is incorrect'] }))).toBe(false);
    expect(isTokenError(httpError(400, { error: ['token missing'] }))).toBe(false);
  });
});
