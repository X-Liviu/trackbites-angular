import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal } from '@angular/core';
import { form, FormField, FormRoot, max, min, required } from '@angular/forms/signals';
import { NotificationStore } from '../../core/notifications/notification.store';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../shared/forms/form-field';
import { SubmitButton } from '../../shared/forms/submit-button';
import { DEFAULT_GOALS, Goals, GoalsStore } from './data/goals.store';

const FIELDS: readonly { key: keyof Goals; label: string; limit: number }[] = [
  { key: 'kcal', label: 'Energy (kcal)', limit: 10000 },
  { key: 'protein', label: 'Protein (g)', limit: 1000 },
  { key: 'carbs', label: 'Carbohydrates (g)', limit: 1000 },
  { key: 'fat', label: 'Fat (g)', limit: 1000 },
];

/** The form keeps empty fields as null until they are checked. */
type GoalsModel = { [key in keyof Goals]: number | null };

@Component({
  selector: 'app-goals-page',
  imports: [FormField, FormRoot, FormFieldBlock, SubmitButton, DecimalPipe],
  template: `
    <section class="page narrow">
      <header class="page-header">
        <div>
          <h1>Daily goals</h1>
          <p>Targets for one day. The week view multiplies them by the days you logged.</p>
        </div>
      </header>
      <form class="form card" [formRoot]="goalsForm">
        <div class="form-row">
          @for (field of fields; track field.key) {
            <app-form-field [label]="field.label">
              <input
                [id]="'goal-' + field.key"
                type="number"
                inputmode="decimal"
                [formField]="goalsForm[field.key]"
              />
            </app-form-field>
          }
        </div>
        <!-- Not a live region: it changes with every key pressed. -->
        <p class="hint">
          Your macros add up to {{ macroKcal() | number: '1.0-0' }} kcal
          @if (gap() > 0) {
            ({{ gap() }} kcal above your energy goal).
          } @else if (gap() < 0) {
            ({{ -gap() }} kcal below your energy goal).
          }
        </p>
        <div class="actions">
          <app-submit-button label="Save goals" [busy]="goalsForm().submitting()" />
          <button type="button" class="btn" (click)="useSuggested()">Use suggested values</button>
        </div>
      </form>
    </section>
  `,
  styles: `
    .narrow {
      max-width: 44rem;
    }
    .form-row {
      display: grid;
      gap: var(--space-3);
      grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
      align-items: start;
    }
    .hint {
      color: var(--color-text-muted);
      margin: 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class GoalsPage {
  private readonly store = inject(GoalsStore);
  private readonly notifications = inject(NotificationStore);

  protected readonly fields = FIELDS;
  /** Starts from the saved goals, and follows them if another user logs in. */
  private readonly model = linkedSignal<GoalsModel>(() => ({ ...this.store.goals() }));

  protected readonly goalsForm = form(
    this.model,
    (path) => {
      for (const { key, limit } of FIELDS) {
        required(path[key], { message: 'Enter a number.' });
        min(path[key], 0, { message: 'Cannot be negative.' });
        max(path[key], limit, { message: `Use at most ${limit}.` });
      }
    },
    {
      submission: {
        action: async (field) => {
          const { kcal, protein, carbs, fat } = field().value();
          // `required` already stops nulls; `?? 0` is for TypeScript.
          this.store.save({
            kcal: kcal ?? 0,
            protein: protein ?? 0,
            carbs: carbs ?? 0,
            fat: fat ?? 0,
          });
          this.notifications.success('Goals saved.');
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );

  /** 4 kcal per gram of protein and of carbs, 9 per gram of fat. */
  protected readonly macroKcal = computed(() => {
    const { protein, carbs, fat } = this.model();
    return (protein ?? 0) * 4 + (carbs ?? 0) * 4 + (fat ?? 0) * 9;
  });
  protected readonly gap = computed(() => Math.round(this.macroKcal() - (this.model().kcal ?? 0)));

  /** Fills the form only: the user still decides whether to save. */
  protected useSuggested(): void {
    this.goalsForm().reset({ ...DEFAULT_GOALS });
  }
}
