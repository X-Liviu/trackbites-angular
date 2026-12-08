import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'TrackBites',
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  {
    path: '**',
    title: 'Page not found · TrackBites',
    loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
