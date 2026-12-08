import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, skip } from 'rxjs';
import { SiteHeader } from './layout/site-header';
import { ToastList } from './layout/toast-list';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, ToastList],
  template: `
    <a class="skip-link" href="#main" (click)="focusMain($event)">Skip to main content</a>
    <app-site-header />
    <main id="main" tabindex="-1" #main>
      <router-outlet />
    </main>
    <footer class="footer">
      <p>TrackBites · calories and macros, week by week</p>
    </footer>
    <app-toast-list />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }
    main {
      flex: 1;
    }
    main:focus {
      outline: none;
    }
    .skip-link {
      position: absolute;
      left: var(--space-4);
      top: -3rem;
      padding: var(--space-2) var(--space-3);
      background: var(--color-primary);
      color: var(--color-on-primary);
      border-radius: var(--radius-small);
      z-index: 1100;
    }
    .skip-link:focus {
      top: var(--space-2);
    }
    .footer {
      text-align: center;
      font-size: 0.875rem;
      color: var(--color-text-muted);
      padding: var(--space-4);
    }
  `,
})
export class App {
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    // After client-side navigation, move focus to the new page like a full page load would.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        // The first navigation is the page load itself: focus stays where the browser puts it.
        skip(1),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.main().nativeElement.focus({ preventScroll: true }));
  }

  protected focusMain(event: Event): void {
    // With <base href="/">, following "#main" would load "/#main" and leave the current page.
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
