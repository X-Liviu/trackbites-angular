import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ZERO_TOTALS } from '../../domain/nutrition';
import { focusMain } from '../../shared/a11y/focus-main';
import { EmptyState, ErrorState, LoadingState } from '../../shared/ui/async-states';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { MacroSummary } from '../../shared/ui/macro-summary';
import { LoggedFood } from './data/tracker.models';
import { TrackerStore } from './data/tracker.store';
import { AddFoodForm } from './ui/add-food-form';
import { GramsEditor } from './ui/grams-editor';

@Component({
  selector: 'app-meal-page',
  imports: [
    RouterLink,
    DecimalPipe,
    Breadcrumbs,
    MacroSummary,
    AddFoodForm,
    GramsEditor,
    LoadingState,
    ErrorState,
    EmptyState,
  ],
  template: `
    <section class="page">
      @if (meal(); as meal) {
        <app-breadcrumbs [crumbs]="crumbs()" />
        <header class="page-header">
          <div>
            <h1>
              {{ meal.name }}
              @if (meal.cheat) {
                <span class="badge badge-warning">cheat meal</span>
              }
            </h1>
            <app-macro-summary [totals]="mealTotals()" />
          </div>
          <label class="check">
            <input
              type="checkbox"
              [checked]="meal.cheat"
              (change)="store.setCheat(meal.id, isChecked($event))"
            />
            Cheat meal
          </label>
        </header>

        <section aria-labelledby="add-food-title" class="add">
          <h2 id="add-food-title">Add a food</h2>
          <app-add-food-form [mealId]="meal.id" />
        </section>

        <section aria-labelledby="foods-title">
          <h2 id="foods-title">Foods in this meal</h2>
          @if (foods().length === 0) {
            <app-empty-state title="Nothing logged yet">
              <p>Use the form above to add the first food.</p>
            </app-empty-state>
          } @else {
            <ul class="entry-list">
              @for (food of foods(); track food.id) {
                <li class="card food" [class.pending]="store.isPending(food.id)">
                  <div class="info">
                    <h3>{{ food.name }}</h3>
                    <span class="badge">{{
                      food.kind === 'catalog' ? 'from my foods' : 'one-off'
                    }}</span>
                  </div>
                  <!-- Only a catalog food has nutrition facts per 100 g, so only its grams count. -->
                  <div>
                    @if (food.kind === 'catalog') {
                      <app-grams-editor [food]="food" />
                    } @else if (food.grams > 0) {
                      <span class="muted">{{ food.grams | number: '1.0-1' }} g</span>
                    }
                  </div>
                  <app-macro-summary [totals]="store.totals().foods.get(food.id) ?? zero" />
                  <button type="button" class="btn btn-small btn-danger" (click)="remove(food)">
                    Delete<span class="visually-hidden"> {{ food.name }}</span>
                  </button>
                </li>
              }
            </ul>
          }
        </section>
      } @else if (store.errorMessage(); as message) {
        <h1>Meal</h1>
        <app-error-state [message]="message" (retry)="store.reload()" />
      } @else if (store.isLoading()) {
        <h1>Meal</h1>
        <app-loading-state label="Loading the meal…" />
      } @else {
        <h1>Meal not found</h1>
        <p>It may have been deleted, or it belongs to a year other than {{ store.year() }}.</p>
        <a routerLink="/weeks">Back to my weeks</a>
      }
    </section>
  `,
  styles: `
    h1 {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    .check {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      font-weight: 600;
    }
    .check input {
      width: auto;
      min-height: auto;
    }
    .add {
      margin-bottom: var(--space-5);
    }
    .food {
      display: grid;
      gap: var(--space-2) var(--space-4);
      align-items: center;
    }
    @media (min-width: 48rem) {
      .food {
        grid-template-columns: 1.2fr auto 1.5fr auto;
      }
    }
    .food.pending {
      opacity: 0.6;
    }
    .info {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }
    .info h3 {
      margin: 0;
    }
  `,
})
export class MealPage {
  protected readonly store = inject(TrackerStore);

  /** All three come from the URL (/weeks/:weekId/:dayId/:mealId). */
  readonly weekId = input.required<string>();
  readonly dayId = input.required<string>();
  readonly mealId = input.required<string>();

  protected readonly zero = ZERO_TOTALS;
  /** The meal, only if it belongs to the day and week in the URL. */
  protected readonly meal = computed(() => {
    const meal = this.store.state().meals[this.mealId()];
    const day = this.store.state().days[this.dayId()];
    return meal?.dayId === this.dayId() && day?.weekId === this.weekId() ? meal : undefined;
  });
  protected readonly foods = computed(() => this.store.foodsOf(this.mealId()));
  protected readonly mealTotals = computed(
    () => this.store.totals().meals.get(this.mealId()) ?? ZERO_TOTALS,
  );
  protected readonly crumbs = computed<Crumb[]>(() => {
    const week = this.store.state().weeks[this.weekId()];
    const day = this.store.state().days[this.dayId()];
    return [
      { label: 'Weeks', link: ['/weeks'] },
      { label: `Week ${week?.numberWeek ?? ''}`, link: ['/weeks', this.weekId()] },
      { label: day?.name ?? '', link: ['/weeks', this.weekId(), this.dayId()] },
      { label: this.meal()?.name ?? '' },
    ];
  });

  protected isChecked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected remove(food: LoggedFood): void {
    // The row and its Delete button disappear at once: without this, focus falls back to <body>.
    focusMain();
    void this.store.deleteFood(food.id);
  }
}
