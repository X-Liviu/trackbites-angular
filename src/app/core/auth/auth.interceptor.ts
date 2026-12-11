import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { isTokenError } from '../api/api-errors';
import { API_URL } from '../api/api-url';
import { AuthStore } from './auth.store';

/**
 * Adds the JWT to API requests. Ends the session only when the API rejects the
 * token itself: a 401 for a wrong current password must not log the user out.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const token = auth.token();
  // Only our own API gets the token; a third-party URL must never see it.
  const isApiRequest = req.url.startsWith(API_URL);

  const request =
    token && isApiRequest ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      // Only if it is still the same session: the user may have logged in again meanwhile.
      const sameSession = token !== null && auth.token() === token;
      if (isApiRequest && sameSession && isTokenError(error)) auth.expireSession();
      return throwError(() => error);
    }),
  );
};
