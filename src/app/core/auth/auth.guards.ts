import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from './auth.store';

/**
 * Lets logged-in users through; sends everyone else to the login page.
 * Returning a UrlTree, rather than calling navigate() and returning false, lets the router
 * cancel this navigation and redirect in one step, so two navigations never race.
 */
export const authGuard: CanActivateFn = () =>
  inject(AuthStore).isLoggedIn() || inject(Router).createUrlTree(['/login']);

/** Keeps logged-in users away from the login and sign-up pages. */
export const guestGuard: CanActivateFn = () =>
  !inject(AuthStore).isLoggedIn() || inject(Router).createUrlTree(['/']);
