import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { CatalogFood } from '../data/catalog.models';
import { FoodForm, FoodFormValue } from './food-form';

/** One catalog food: energy and macros per 100 g, with an edit form that opens in place. */
@Component({
  selector: 'app-catalog-item',
  imports: [DecimalPipe, FoodForm],
  template: `
    <article class="card">
      <div class="summary">
        <div>
          <!-- h2: items sit right under the page's h1, and axe flags skipped heading levels. -->
          <h2>{{ food().name }}</h2>
          <p class="facts">
            <strong>{{ food().nutritionFacts.kcal100G | number: '1.0-1' }} kcal</strong>
            <span>Protein {{ food().nutritionFacts.proteinG | number: '1.0-1' }} g</span>
            <span>Carbs {{ food().nutritionFacts.carbsG | number: '1.0-1' }} g</span>
            <span>Fat {{ food().nutritionFacts.fatG | number: '1.0-1' }} g</span>
            <span class="muted">per 100 g</span>
          </p>
        </div>
        <div class="buttons">
          <!-- The hidden name makes each button unique for screen readers ("Delete Oats"). -->
          <button
            #editButton
            type="button"
            class="btn btn-small"
            [attr.aria-expanded]="editing()"
            (click)="editing.set(!editing())"
          >
            {{ editing() ? 'Close' : 'Edit'
            }}<span class="visually-hidden"> {{ food().name }}</span>
          </button>
          <button type="button" class="btn btn-small btn-danger" (click)="deleted.emit(food())">
            Delete<span class="visually-hidden"> {{ food().name }}</span>
          </button>
        </div>
      </div>
      @if (editing()) {
        <app-food-form
          [food]="food()"
          submitLabel="Save changes"
          [saveAction]="saveAndClose"
          (cancelled)="closeForm()"
        />
      }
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
    app-food-form {
      display: block;
      margin-top: var(--space-4);
    }
  `,
})
export class CatalogItem {
  readonly food = input.required<CatalogFood>();
  readonly saveAction = input.required<(id: string, value: FoodFormValue) => Promise<void>>();
  /** The page asks for confirmation, so the item only reports the click. */
  readonly deleted = output<CatalogFood>();

  protected readonly editing = signal(false);
  private readonly editButton = viewChild.required<ElementRef<HTMLButtonElement>>('editButton');

  // Arrow function: it is passed to the form as a value, so it must keep its own `this`.
  protected readonly saveAndClose = async (value: FoodFormValue): Promise<void> => {
    await this.saveAction()(this.food().id, value);
    this.closeForm();
  };

  protected closeForm(): void {
    this.editing.set(false);
    // The focused button disappears with the form: without this, focus falls back to <body>.
    this.editButton().nativeElement.focus();
  }
}
