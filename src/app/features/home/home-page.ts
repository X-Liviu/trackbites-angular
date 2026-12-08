import { Component } from '@angular/core';

@Component({
  selector: 'app-home-page',
  template: `
    <section class="page">
      <div class="hero card">
        <h1>Know what you eat, week by week</h1>
        <p class="lead">
          Log foods into meals, see calories and macros add up for each day and week, and compare
          them with your own goals.
        </p>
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
export class HomePage {}
