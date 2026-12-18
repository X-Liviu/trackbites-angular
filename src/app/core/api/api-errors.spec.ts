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

  it('keeps only the messages that can be read', () => {
    const error = httpError(400, { error: ['', 7, null, 'Grams too high'] });
    expect(apiErrorMessages(error)).toEqual(['Grams too high']);
  });

  it.each([
    httpError(500, '<html>'),
    httpError(500, { error: [] }),
    httpError(500, { error: '' }),
    httpError(500, { error: 7 }),
    new Error('boom'),
    undefined,
  ])('falls back when there is no usable message: %o', (error) => {
    expect(apiErrorMessages(error, 'Fallback')).toEqual(['Fallback']);
    expect(apiErrorMessage(error)).toBe('Something went wrong. Please try again.');
  });
});

describe('isTokenError', () => {
  it('is true only for 401 errors about the token', () => {
    expect(isTokenError(httpError(401, { error: ['token expired'] }))).toBe(true);
    expect(isTokenError(httpError(401, { error: ['Token missing'] }))).toBe(true);
    expect(isTokenError(httpError(401, { error: ['Current password is incorrect'] }))).toBe(false);
    expect(isTokenError(httpError(400, { error: ['token missing'] }))).toBe(false);
  });
});
