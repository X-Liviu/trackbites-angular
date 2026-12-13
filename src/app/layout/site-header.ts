import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '../core/auth/auth.store';

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="header">
      <a class="brand" routerLink="/">TrackBites</a>
      <nav aria-label="Main">
        <ul>
          @if (auth.isLoggedIn()) {
            <li>
              <a routerLink="/weeks" routerLinkActive="active" ariaCurrentWhenActive="page"
                >Weeks</a
              >
            </li>
            <li>
              <a routerLink="/catalog" routerLinkActive="active" ariaCurrentWhenActive="page"
                >My foods</a
              >
            </li>
            <li>
              <a routerLink="/goals" routerLinkActive="active" ariaCurrentWhenActive="page"
                >Goals</a
              >
            </li>
            <li>
              <!-- Shows who is logged in. The hidden text says where the link goes. -->
              <a routerLink="/profile" routerLinkActive="active" ariaCurrentWhenActive="page"
                ><span class="visually-hidden">Profile: </span>{{ auth.session()?.username }}</a
              >
            </li>
            <li>
              <button type="button" class="btn btn-small" (click)="auth.logout()">Log out</button>
            </li>
          } @else {
            <li>
              <a routerLink="/login" routerLinkActive="active" ariaCurrentWhenActive="page"
                >Log in</a
              >
            </li>
            <li>
              <a routerLink="/signup" routerLinkActive="active" ariaCurrentWhenActive="page"
                >Sign up</a
              >
            </li>
          }
        </ul>
      </nav>
    </header>
  `,
  styles: `
    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2) var(--space-4);
      max-width: var(--content-width);
      margin: 0 auto;
      padding: var(--space-3) var(--space-4);
    }
    .brand {
      font-size: 1.25rem;
      font-weight: 800;
      color: var(--color-primary);
      text-decoration: none;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-1) var(--space-4);
      list-style: none;
      margin: 0;
      padding: 0;
    }
    nav a {
      color: var(--color-text);
      font-weight: 600;
      text-decoration: none;
      padding: var(--space-1) 0;
      border-bottom: 2px solid transparent;
    }
    nav a:hover,
    nav a.active {
      border-bottom-color: var(--color-primary);
    }
  `,
})
export class SiteHeader {
  protected readonly auth = inject(AuthStore);
}
