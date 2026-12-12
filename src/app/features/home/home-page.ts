import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  template: `
    <section class="page">
      <div class="hero card">
        <h1>Know what you eat, week by week</h1>
        <p class="lead">
          Log foods into meals, see calories and macros add up for each day and week, and compare
          them with your own goals.
        </p>
        <div class="actions">
          @if (auth.isLoggedIn()) {
            <a class="btn btn-primary" routerLink="/weeks">Go to my weeks</a>
          } @else {
            <a class="btn btn-primary" routerLink="/signup">Create an account</a>
            <a class="btn" routerLink="/login">Log in</a>
          }
        </div>
      </div>
      <ul class="features">
        <li class="card">
          <h2>Your own food catalog</h2>
          <p>Save the foods you eat often with their nutrition facts per 100 g.</p>
        </li>
        <li class="card">
          <h2>Weeks, days and meals</h2>
          <p>Every food lives in a meal, every meal in a day, every day in a week.</p>
        </li>
        <li class="card">
          <h2>Goals and charts</h2>
          <p>Set daily targets and see how each day and week compares.</p>
        </li>
      </ul>
    </section>
  `,
  styles: `
    .hero {
      padding: var(--space-6) var(--space-5);
      margin-bottom: var(--space-5);
    }
    .lead {
      font-size: 1.125rem;
      max-width: 40rem;
      color: var(--color-text-muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
    }
    .features {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: var(--space-4);
      grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
    }
  `,
})
export class HomePage {
  protected readonly auth = inject(AuthStore);
}
