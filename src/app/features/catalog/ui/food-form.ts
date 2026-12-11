import { Component, computed, input, linkedSignal, output, untracked } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  max,
  maxLength,
  min,
  minLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { apiErrorMessage } from '../../../core/api/api-errors';
import { EMPTY_FACTS, NUTRIENT_FIELDS, NutritionFacts } from '../../../domain/nutrition';
import { focusFirstInvalid } from '../../../shared/forms/focus-first-invalid';
import { FieldErrors } from '../../../shared/ui/field-errors';
import { CatalogFood } from '../data/catalog.models';

export interface FoodFormValue {
  name: string;
  nutritionFacts: NutritionFacts;
}

// Same rule as the backend, so most mistakes are caught before the request.
const CATALOG_NAME = /^[a-zA-Z0-9\s\-.,()%]+$/;

// 100 g of food cannot have more than 100 g of anything, and pure fat has about 900 kcal.
const MAX_GRAMS = 100;
const MAX_KCAL = 900;

// The add form and several edit forms can share a page: each needs its own element ids.
let nextFormId = 1;

/** Create or edit a catalog food. In edit mode the name is fixed (the API cannot rename). */
@Component({
  selector: 'app-food-form',
  imports: [FormField, FormRoot, FieldErrors],
  template: `
    <form class="form" [formRoot]="foodForm">
      @if (!food()) {
        <div class="field">
          <label [for]="uid + '-name'">Name</label>
          <input
            [id]="uid + '-name'"
            [formField]="foodForm.name"
            [attr.aria-invalid]="foodForm.name().touched() && foodForm.name().invalid()"
            [attr.aria-describedby]="uid + '-name-errors'"
          />
          <app-field-errors
            [id]="uid + '-name-errors'"
            [errors]="foodForm.name().errors()"
            [show]="foodForm.name().touched()"
          />
        </div>
      }
      <fieldset>
        <legend>Nutrition facts per 100 g</legend>
        <div class="facts">
          @for (nutrient of nutrients; track nutrient.key) {
            <div class="field">
              <label [for]="uid + '-' + nutrient.key"
                >{{ nutrient.label }} ({{ nutrient.unit }})</label
              >
              <input
                [id]="uid + '-' + nutrient.key"
                type="number"
                inputmode="decimal"
                step="any"
                [formField]="foodForm.nutritionFacts[nutrient.key]"
                [attr.aria-invalid]="
                  foodForm.nutritionFacts[nutrient.key]().touched() &&
                  foodForm.nutritionFacts[nutrient.key]().invalid()
                "
                [attr.aria-describedby]="uid + '-' + nutrient.key + '-errors'"
              />
              <app-field-errors
                [id]="uid + '-' + nutrient.key + '-errors'"
                [errors]="foodForm.nutritionFacts[nutrient.key]().errors()"
                [show]="foodForm.nutritionFacts[nutrient.key]().touched()"
              />
            </div>
          }
        </div>
      </fieldset>
      @if (serverError(); as message) {
        <p class="form-error" role="alert">{{ message }}</p>
      }
      <div class="actions">
        <!-- Not disabled, which would drop keyboard focus; a second submit is ignored anyway. -->
        <button
          type="submit"
          class="btn btn-primary"
          [attr.aria-disabled]="foodForm().submitting() || null"
        >
          {{ foodForm().submitting() ? 'Saving…' : submitLabel() }}
        </button>
        @if (food()) {
          <button type="button" class="btn" (click)="cancelled.emit()">Cancel</button>
        }
      </div>
    </form>
  `,
  styles: `
    fieldset {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-small);
      padding: var(--space-3);
      margin: 0;
    }
    legend {
      font-weight: 700;
      padding: 0 var(--space-1);
    }
    .facts {
      display: grid;
      gap: var(--space-3);
      grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class FoodForm {
  /** When set, the form edits this food; otherwise it creates a new one. */
  readonly food = input<CatalogFood | null>(null);
  readonly submitLabel = input('Save food');
  /** Performs the save; a rejected promise becomes a form error. */
  readonly saveAction = input.required<(value: FoodFormValue) => Promise<void>>();
  readonly cancelled = output();

  protected readonly uid = `food-form-${nextFormId++}`;
  protected readonly nutrients = NUTRIENT_FIELDS;

  private readonly foodId = computed(() => this.food()?.id);

  // Restarts for another food id, not for a new object with the same id: each nutrient saved
  // replaces the food in the store, which would wipe the values still waiting to be sent.
  private readonly model = linkedSignal<string | undefined, FoodFormValue>({
    source: this.foodId,
    computation: () => {
      const food = untracked(this.food);
      return {
        name: food?.name ?? '',
        nutritionFacts: { ...(food?.nutritionFacts ?? EMPTY_FACTS) },
      };
    },
  });

  // Not returned from the submit action: Signal Forms would count it as a validation error and
  // block a second try until a field changes. Editing a field clears it.
  protected readonly serverError = linkedSignal<unknown, string | null>({
    source: this.model,
    computation: () => null,
  });

  protected readonly foodForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Name is required.' });
      minLength(path.name, 2, { message: 'Use at least 2 characters.' });
      maxLength(path.name, 30, { message: 'Use at most 30 characters.' });
      pattern(path.name, CATALOG_NAME, {
        message: 'Use letters without accents, numbers, spaces and - . , ( ) % only.',
      });
      for (const { key, unit } of NUTRIENT_FIELDS) {
        const limit = unit === 'kcal' ? MAX_KCAL : MAX_GRAMS;
        required(path.nutritionFacts[key], { message: 'Enter a number (0 if none).' });
        min(path.nutritionFacts[key], 0, { message: 'Cannot be negative.' });
        max(path.nutritionFacts[key], limit, { message: `Cannot exceed ${limit} ${unit}.` });
      }
      // The API does not check these two; on a food label the "of which" part cannot exceed its whole.
      validate(path.nutritionFacts.sugarG, ({ value, valueOf }) =>
        value() > valueOf(path.nutritionFacts.carbsG)
          ? { kind: 'sugar', message: 'Sugars cannot exceed carbohydrates.' }
          : null,
      );
      validate(path.nutritionFacts.saturatedFatG, ({ value, valueOf }) =>
        value() > valueOf(path.nutritionFacts.fatG)
          ? { kind: 'saturated', message: 'Saturated fat cannot exceed fat.' }
          : null,
      );
    },
    {
      submission: {
        action: async (field) => {
          this.serverError.set(null);
          const { name, nutritionFacts } = field().value();
          try {
            // The API refuses names with two spaces in a row when the food is added to a meal.
            await this.saveAction()({ name: name.trim().replace(/\s+/g, ' '), nutritionFacts });
          } catch (error) {
            this.serverError.set(apiErrorMessage(error));
            return;
          }
          // After adding a food, leave the form ready for the next one.
          if (!this.food()) field().reset({ name: '', nutritionFacts: { ...EMPTY_FACTS } });
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );
}
