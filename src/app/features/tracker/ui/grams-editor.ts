import { Component, inject, input, linkedSignal } from '@angular/core';
import { form, FormField, FormRoot, max, required, validate } from '@angular/forms/signals';
import { focusFirstInvalid } from '../../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../../shared/forms/form-field';
import { CatalogEntry } from '../data/tracker.models';
import { TrackerStore } from '../data/tracker.store';

/**
 * The grams of a food from the catalog, editable in place. Saving is optimistic: the totals
 * change at once, before the server answers, and go back if it fails.
 */
@Component({
  selector: 'app-grams-editor',
  imports: [FormField, FormRoot, FormFieldBlock],
  template: `
    <form class="editor" [formRoot]="gramsForm">
      <app-form-field [label]="'Grams of ' + food().name" [hideLabel]="true">
        <input type="number" inputmode="decimal" [formField]="gramsForm.grams" />
      </app-form-field>
      <span class="unit" aria-hidden="true">g</span>
      <!-- Always there: a button that appears and disappears would lose the keyboard focus. -->
      <button type="submit" class="btn btn-small">
        Save<span class="visually-hidden"> grams of {{ food().name }}</span>
      </button>
    </form>
  `,
  styles: `
    .editor {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
    }
    input {
      width: 6.5rem;
      min-height: 2rem;
      padding: var(--space-1) var(--space-2);
    }
    .unit,
    button {
      margin-top: var(--space-1);
    }
  `,
})
export class GramsEditor {
  private readonly store = inject(TrackerStore);

  readonly food = input.required<CatalogEntry>();

  /** Follows the food: after a save (or its undo) the field shows the grams on screen. */
  private readonly model = linkedSignal<{ grams: number | null }>(() => ({
    grams: this.food().grams,
  }));

  protected readonly gramsForm = form(
    this.model,
    (path) => {
      required(path.grams, { message: 'Enter the grams.' });
      validate(path.grams, ({ value }) => {
        const grams = value();
        return grams !== null && grams <= 0
          ? { kind: 'positive', message: 'Enter more than 0 g.' }
          : null;
      });
      // The API does not accept bigger numbers.
      max(path.grams, 9999.99, { message: 'Use at most 9999.99 g.' });
    },
    {
      submission: {
        action: async (field) => {
          const { grams } = field().value();
          if (grams === null || grams === this.food().grams) return;
          // Not awaited: the change is already on screen, and the store reports errors itself.
          void this.store.setGrams(this.food().id, grams);
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );
}
