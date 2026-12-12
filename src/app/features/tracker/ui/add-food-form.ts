import { Component, computed, inject, input, signal } from '@angular/core';
import {
  applyWhen,
  form,
  FormField,
  FormRoot,
  max,
  required,
  SchemaPath,
  validate,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { NotificationStore } from '../../../core/notifications/notification.store';
import { totalsForPortion } from '../../../domain/nutrition';
import { cleanName } from '../../../shared/forms/clean-name';
import { focusFirstInvalid } from '../../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../../shared/forms/form-field';
import { SubmitButton } from '../../../shared/forms/submit-button';
import { MacroSummary } from '../../../shared/ui/macro-summary';
import { CatalogStore } from '../../catalog/data/catalog.store';
import { NewFood } from '../data/tracker.models';
import { TrackerStore } from '../data/tracker.store';

interface AddFoodModel {
  source: 'catalog' | 'custom';
  // From the catalog: which food and how much of it.
  catalogFoodId: string;
  grams: number | null;
  // One-off food: only its name and calories are known.
  name: string;
  kcal: number | null;
  customGrams: number | null;
}

const EMPTY: AddFoodModel = {
  source: 'catalog',
  catalogFoodId: '',
  grams: 100,
  name: '',
  kcal: null,
  customGrams: null,
};

/** The API does not accept bigger numbers. */
const MAX_VALUE = 9999.99;

/** Required, more than 0 and at most MAX_VALUE. */
function amount(path: SchemaPath<number | null>, what: string, unit: string): void {
  required(path, { message: `Enter the ${what}.` });
  validate(path, ({ value }) => {
    const current = value();
    return current !== null && current <= 0
      ? { kind: 'positive', message: `Enter more than 0 ${unit}.` }
      : null;
  });
  max(path, MAX_VALUE, { message: `Use at most ${MAX_VALUE} ${unit}.` });
}

/** Adds a food to a meal: one from the catalog (by grams) or a one-off food (by kcal). */
@Component({
  selector: 'app-add-food-form',
  imports: [FormField, FormRoot, FormFieldBlock, SubmitButton, MacroSummary, RouterLink],
  template: `
    <form class="form card" [formRoot]="addForm">
      <fieldset class="source">
        <legend>Where does the food come from?</legend>
        <label>
          <input type="radio" value="catalog" [formField]="addForm.source" />
          From my foods
        </label>
        <label>
          <input type="radio" value="custom" [formField]="addForm.source" />
          One-off food (only calories)
        </label>
      </fieldset>

      @if (!isCatalog()) {
        <div class="form-row">
          <app-form-field label="Name">
            <input id="add-name" autocomplete="off" [formField]="addForm.name" />
          </app-form-field>
          <app-form-field label="Calories (kcal)">
            <input id="add-kcal" type="number" inputmode="decimal" [formField]="addForm.kcal" />
          </app-form-field>
          <app-form-field label="Grams (optional)">
            <input
              id="add-custom-grams"
              type="number"
              inputmode="decimal"
              [formField]="addForm.customGrams"
            />
          </app-form-field>
        </div>
      } @else if (catalog.isLoading()) {
        <p class="muted">Loading your foods…</p>
      } @else if (catalog.foods().length === 0) {
        <p class="muted">
          Your catalog is empty. <a routerLink="/catalog">Add foods to My foods</a> or log a one-off
          food.
        </p>
      } @else {
        <div class="form-row">
          <app-form-field label="Food">
            <select id="add-catalog-food" [formField]="addForm.catalogFoodId">
              <option value="">Choose a food…</option>
              @for (food of catalog.foods(); track food.id) {
                <option [value]="food.id">{{ food.name }}</option>
              }
            </select>
          </app-form-field>
          <app-form-field label="Grams">
            <input id="add-grams" type="number" inputmode="decimal" [formField]="addForm.grams" />
          </app-form-field>
        </div>
        @if (preview(); as totals) {
          <p class="preview">This portion: <app-macro-summary [totals]="totals" /></p>
        }
      }

      <!-- Nothing to send while the catalog is loading or empty. -->
      @if (!isCatalog() || catalog.foods().length > 0) {
        <app-submit-button
          label="Add to meal"
          busyLabel="Adding…"
          [busy]="addForm().submitting()"
        />
      }
    </form>
  `,
  styles: `
    .source {
      border: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-5);
    }
    .source legend {
      font-weight: 700;
      margin-bottom: var(--space-2);
    }
    .source label {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
    }
    .source input {
      width: auto;
      min-height: auto;
    }
    .form-row {
      display: grid;
      gap: var(--space-3);
      grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
      align-items: start;
    }
    .preview {
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      color: var(--color-text-muted);
    }
    app-submit-button {
      justify-self: start;
    }
  `,
})
export class AddFoodForm {
  protected readonly catalog = inject(CatalogStore);
  private readonly store = inject(TrackerStore);
  private readonly notifications = inject(NotificationStore);

  readonly mealId = input.required<string>();

  private readonly model = signal<AddFoodModel>(EMPTY);

  protected readonly isCatalog = computed(() => this.model().source === 'catalog');

  /** Kcal and macros of the chosen portion, before adding it. */
  protected readonly preview = computed(() => {
    const { catalogFoodId, grams } = this.model();
    const food = this.catalog.byId().get(catalogFoodId);
    return food && grams !== null && grams > 0
      ? totalsForPortion(food.nutritionFacts, grams)
      : null;
  });

  protected readonly addForm = form(
    this.model,
    (path) => {
      // Each source checks only its own fields: the fields of the other one are not on screen.
      applyWhen(
        path,
        ({ value }) => value().source === 'catalog',
        (fields) => {
          required(fields.catalogFoodId, { message: 'Choose a food.' });
          validate(fields.catalogFoodId, ({ value }) => {
            const name = this.catalog.byId().get(value())?.name;
            return name && this.hasFood(name) ? this.repeated(name) : null;
          });
          amount(fields.grams, 'grams', 'g');
        },
      );
      applyWhen(
        path,
        ({ value }) => value().source === 'custom',
        (fields) => {
          required(fields.name, { message: 'Name the food.' });
          validate(fields.name, ({ value }) => {
            const name = cleanName(value());
            if (value() !== '' && name === '') return { kind: 'blank', message: 'Name the food.' };
            if (name.length > 30) return { kind: 'long', message: 'Use at most 30 characters.' };
            return this.hasFood(name) ? this.repeated(name) : null;
          });
          amount(fields.kcal, 'calories', 'kcal');
          validate(fields.customGrams, ({ value }) => {
            const grams = value();
            return grams !== null && grams < 0
              ? { kind: 'negative', message: 'Cannot be negative.' }
              : null;
          });
          max(fields.customGrams, MAX_VALUE, { message: `Use at most ${MAX_VALUE} g.` });
        },
      );
    },
    {
      submission: {
        action: async (field) => {
          const value = field().value();
          const food = this.toNewFood(value);
          if (!food || !(await this.store.addFood(this.mealId(), food))) return;
          this.notifications.success(`${food.name} added.`);
          // Ready for the next food, from the same source.
          field().reset({ ...EMPTY, source: value.source });
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );

  private toNewFood(value: AddFoodModel): NewFood | null {
    if (value.source === 'custom') {
      return {
        kind: 'custom',
        name: cleanName(value.name),
        grams: value.customGrams ?? 0, // The API needs a number.
        kcal: value.kcal ?? 0,
      };
    }
    const food = this.catalog.byId().get(value.catalogFoodId);
    return food
      ? { kind: 'catalog', catalogFoodId: food.id, name: food.name, grams: value.grams ?? 0 }
      : null;
  }

  /** The API allows each name once per meal. */
  private hasFood(name: string): boolean {
    return this.store
      .foodsOf(this.mealId())
      .some((food) => food.name.toLowerCase() === name.toLowerCase());
  }

  private repeated(name: string) {
    return { kind: 'exists', message: `This meal already has ${name}.` };
  }
}
