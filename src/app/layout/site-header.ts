import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../core/auth/auth.store';

@Component({
  selector: 'app-site-header',
  imports: [RouterLink],
  template: `
    <header class="header">
      <a class="brand" routerLink="/">TrackBites</a>
      @if (auth.isLoggedIn()) {
        <nav aria-label="Main">
          <ul>
            <li>
              <button type="button" class="btn btn-small" (click)="auth.logout()">Log out</button>
            </li>
          </ul>
        </nav>
      }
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
  `,
})
export class SiteHeader {
  protected readonly auth = inject(AuthStore);
}
