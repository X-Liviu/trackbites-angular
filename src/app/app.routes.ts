import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: '',
    title: 'TrackBites',
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'login',
    title: 'Log in · TrackBites',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'signup',
    title: 'Sign up · TrackBites',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/signup-page').then((m) => m.SignupPage),
  },
  {
    path: 'weeks',
    canActivate: [authGuard],
    children: [
      {
        path: '',
        title: 'My weeks · TrackBites',
        loadComponent: () => import('./features/tracker/weeks-page').then((m) => m.WeeksPage),
      },
      {
        path: ':weekId',
        title: 'Week · TrackBites',
        loadComponent: () => import('./features/tracker/week-page').then((m) => m.WeekPage),
      },
      {
        path: ':weekId/:dayId',
        title: 'Day · TrackBites',
        loadComponent: () => import('./features/tracker/day-page').then((m) => m.DayPage),
      },
      {
        path: ':weekId/:dayId/:mealId',
        title: 'Meal · TrackBites',
        loadComponent: () => import('./features/tracker/meal-page').then((m) => m.MealPage),
      },
    ],
  },
  {
    path: 'goals',
    title: 'Goals · TrackBites',
    canActivate: [authGuard],
    loadComponent: () => import('./features/goals/goals-page').then((m) => m.GoalsPage),
  },
  {
    path: 'profile',
    title: 'Profile · TrackBites',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage),
  },
  {
    path: 'catalog',
    title: 'My foods · TrackBites',
    canActivate: [authGuard],
    loadComponent: () => import('./features/catalog/catalog-page').then((m) => m.CatalogPage),
  },
  {
    path: '**',
    title: 'Page not found · TrackBites',
    loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
