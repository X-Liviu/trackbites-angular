import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';
import { HOME_AFTER_LOGIN } from './return-url';

/**
 * Lets logged-in users through; sends everyone else to the login page, which brings them back
 * here (`returnUrl`) after logging in.
 * It returns a UrlTree (a URL that Angular can go to) instead of calling navigate(): this way the
 * router cancels the first navigation and starts the new one by itself.
 */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(AuthStore).isLoggedIn() ||
  inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

/** Keeps logged-in users away from the login and sign-up pages. */
export const guestGuard: CanActivateFn = () =>
  !inject(AuthStore).isLoggedIn() || inject(Router).createUrlTree([HOME_AFTER_LOGIN]);
