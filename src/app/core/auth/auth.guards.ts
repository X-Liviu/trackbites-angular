import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/**
 * Lets logged-in users through; sends everyone else to the login page.
 * It returns a UrlTree (a URL that Angular can go to) instead of calling navigate(): this way the
 * router cancels the first navigation and starts the new one by itself.
 */
export const authGuard: CanActivateFn = () =>
  inject(AuthStore).isLoggedIn() || inject(Router).createUrlTree(['/login']);

/** Keeps logged-in users away from the login and sign-up pages. */
export const guestGuard: CanActivateFn = () =>
  !inject(AuthStore).isLoggedIn() || inject(Router).createUrlTree(['/']);
