import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { CatalogFood } from '../data/catalog.models';

/** One catalog food: energy and macros per 100 g, plus its actions. */
@Component({
  selector: 'app-catalog-item',
  imports: [DecimalPipe],
  template: `
    <article class="card">
      <div class="summary">
        <div>
          <!-- h2: items sit right under the page's h1, and axe flags skipped heading levels. -->
          <h2>{{ food().name }}</h2>
          <p class="facts">
            <strong>{{ food().nutritionFacts.kcal100G | number: '1.0-1' }} kcal</strong>
            <span>P {{ food().nutritionFacts.proteinG | number: '1.0-1' }} g</span>
            <span>C {{ food().nutritionFacts.carbsG | number: '1.0-1' }} g</span>
            <span>F {{ food().nutritionFacts.fatG | number: '1.0-1' }} g</span>
            <span class="muted">per 100 g</span>
          </p>
        </div>
        <div class="buttons">
          <!-- The hidden name makes each button unique for screen readers ("Delete Oats"). -->
          <button type="button" class="btn btn-small btn-danger" (click)="deleted.emit(food())">
            Delete<span class="visually-hidden"> {{ food().name }}</span>
          </button>
        </div>
      </div>
    </article>
  `,
  styles: `
    .summary {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: var(--space-3);
    }
    h2 {
      font-size: 1.05rem;
      margin-bottom: var(--space-1);
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      margin: 0;
    }
    .buttons {
      display: flex;
      gap: var(--space-2);
      align-items: flex-start;
    }
  `,
})
export class CatalogItem {
  readonly food = input.required<CatalogFood>();
  /** The page asks for confirmation, so the item only reports the click. */
  readonly deleted = output<CatalogFood>();
}
