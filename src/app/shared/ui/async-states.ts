import { Component, input, output } from '@angular/core';
import { focusMain } from '../a11y/focus-main';

/** Shown while data loads. `role="status"` makes screen readers announce it once. */
@Component({
  selector: 'app-loading-state',
  template: `
    <div class="state" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>{{ label() }}</span>
    </div>
  `,
  styles: `
    .state {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-5);
      color: var(--color-text-muted);
    }
    .spinner {
      width: 1.25rem;
      height: 1.25rem;
      border: 3px solid var(--color-border);
      border-top-color: var(--color-primary);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class LoadingState {
  readonly label = input('Loading…');
}

/** Shown when a request failed, with a way to try again. */
@Component({
  selector: 'app-error-state',
  template: `
    <div class="state card" role="alert">
      <p class="message">{{ message() }}</p>
      <button type="button" class="btn" (click)="tryAgain()">Try again</button>
    </div>
  `,
  styles: `
    .state {
      display: grid;
      justify-items: start;
      gap: var(--space-2);
      border-color: var(--color-danger);
    }
    .message {
      color: var(--color-danger);
      font-weight: 600;
      margin: 0;
    }
  `,
})
export class ErrorState {
  readonly message = input.required<string>();
  readonly retry = output();

  protected tryAgain(): void {
    focusMain();
    this.retry.emit();
  }
}

/** Shown when a list has nothing to display yet. Projects a call to action. */
@Component({
  selector: 'app-empty-state',
  template: `
    <div class="state">
      <p class="title">{{ title() }}</p>
      <ng-content />
    </div>
  `,
  styles: `
    .state {
      padding: var(--space-5);
      border: 2px dashed var(--color-border);
      border-radius: var(--radius);
      text-align: center;
      color: var(--color-text-muted);
    }
    .title {
      font-weight: 600;
      color: var(--color-text);
    }
  `,
})
export class EmptyState {
  readonly title = input.required<string>();
}
