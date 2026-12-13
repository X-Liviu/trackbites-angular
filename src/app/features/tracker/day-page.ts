import { CdkDragDrop, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NotificationStore } from '../../core/notifications/notification.store';
import { dateOfWeekday } from '../../domain/iso-week';
import { ZERO_TOTALS } from '../../domain/nutrition';
import { focusMain } from '../../shared/a11y/focus-main';
import { cleanName } from '../../shared/forms/clean-name';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../shared/forms/form-field';
import { SubmitButton } from '../../shared/forms/submit-button';
import { EmptyState, ErrorState, LoadingState } from '../../shared/ui/async-states';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { GoalProgress } from '../../shared/ui/goal-progress';
import { GoalsStore } from '../goals/data/goals.store';
import { Meal } from './data/tracker.models';
import { TrackerStore } from './data/tracker.store';
import { FoodMove, MealCard, MealCopy } from './ui/meal-card';

const MEAL_SUGGESTIONS = ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner'];

@Component({
  selector: 'app-day-page',
  imports: [
    CdkDropListGroup,
    FormField,
    FormRoot,
    FormFieldBlock,
    SubmitButton,
    RouterLink,
    DatePipe,
    Breadcrumbs,
    GoalProgress,
    MealCard,
    LoadingState,
    ErrorState,
    EmptyState,
  ],
  template: `
    <section class="page">
      @if (day(); as day) {
        <app-breadcrumbs [crumbs]="crumbs()" />
        <header class="page-header">
          <div>
            <h1>{{ day.name }}</h1>
            <!-- The ISO week dates are UTC midnights, so they are shown in UTC too. -->
            @if (date(); as value) {
              <p>{{ value | date: 'EEEE d MMMM y' : 'UTC' }}</p>
            }
          </div>
          <button type="button" class="btn btn-danger" (click)="removeDay()">Delete day</button>
        </header>

        <section class="card summary" aria-labelledby="day-total">
          <h2 id="day-total">Day against your goals</h2>
          <app-goal-progress [totals]="dayTotals()" [goals]="goals.goals()" />
        </section>

        <section aria-labelledby="meals-title">
          <div class="section-header">
            <h2 id="meals-title">Meals</h2>
            <form class="add-meal" [formRoot]="mealForm">
              <app-form-field label="New meal">
                <input id="new-meal" list="meal-suggestions" [formField]="mealForm.name" />
              </app-form-field>
              <datalist id="meal-suggestions">
                @for (name of suggestions(); track name) {
                  <option [value]="name"></option>
                }
              </datalist>
              <app-submit-button
                label="Add meal"
                busyLabel="Adding…"
                [busy]="mealForm().submitting()"
              />
            </form>
          </div>

          @if (meals().length === 0) {
            <app-empty-state title="No meals yet">
              <p>Add breakfast, lunch or any meal you like with the form above.</p>
            </app-empty-state>
          } @else {
            <p class="muted hint">
              Drag a food onto another meal to move it, or use its Move button.
            </p>
            <!-- cdkDropListGroup: a food can be dropped on any meal of this group. -->
            <ul class="entry-list board" cdkDropListGroup>
              @for (meal of meals(); track meal.id) {
                <li>
                  <app-meal-card
                    [meal]="meal"
                    [weekId]="weekId()"
                    [foods]="store.foodsOf(meal.id)"
                    [totals]="store.totals()"
                    [moveOptions]="moveOptions()"
                    [otherDays]="otherDays()"
                    [isPending]="isPending"
                    (dropped)="onDrop($event)"
                    (moved)="onMove($event)"
                    (copied)="onCopy($event)"
                    (cheatChanged)="store.setCheat($event.mealId, $event.cheat)"
                    (deleted)="removeMeal($event)"
                  />
                </li>
              }
            </ul>
          }
          <!-- Dragging says nothing to screen readers: this line tells them what moved. -->
          <p class="visually-hidden" role="status">{{ announcement() }}</p>
        </section>
      } @else if (store.errorMessage(); as message) {
        <h1>Day</h1>
        <app-error-state [message]="message" (retry)="store.reload()" />
      } @else if (store.isLoading()) {
        <h1>Day</h1>
        <app-loading-state label="Loading the day…" />
      } @else {
        <h1>Day not found</h1>
        <p>It may have been deleted, or it belongs to a year other than {{ store.year() }}.</p>
        <a routerLink="/weeks">Back to my weeks</a>
      }
    </section>
  `,
  styles: `
    .summary {
      margin-bottom: var(--space-5);
    }
    .summary h2 {
      margin-top: 0;
    }
    .section-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: var(--space-3);
      margin-bottom: var(--space-3);
    }
    .section-header h2 {
      margin: 0;
    }
    .add-meal {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--space-2);
    }
    /* Lines the button up with the input, under the label. */
    .add-meal app-submit-button {
      margin-top: 1.75rem;
    }
    .hint {
      font-size: 0.9rem;
    }
    .board {
      grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
      align-items: start;
    }
  `,
})
export class DayPage {
  protected readonly store = inject(TrackerStore);
  protected readonly goals = inject(GoalsStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationStore);
  private readonly confirmService = inject(ConfirmService);

  /** Both come from the URL (/weeks/:weekId/:dayId), thanks to withComponentInputBinding. */
  readonly weekId = input.required<string>();
  readonly dayId = input.required<string>();

  /** Read by screen readers after a move. */
  protected readonly announcement = signal('');

  protected readonly week = computed(() => this.store.state().weeks[this.weekId()]);
  /** The day, only if it belongs to the week in the URL. */
  protected readonly day = computed(() => {
    const day = this.store.state().days[this.dayId()];
    return day?.weekId === this.weekId() ? day : undefined;
  });
  protected readonly date = computed(() => {
    const week = this.week();
    const day = this.day();
    return week && day ? dateOfWeekday(week.year, week.numberWeek, day.name) : null;
  });
  protected readonly meals = computed(() => this.store.mealsOf(this.dayId()));
  protected readonly dayTotals = computed(
    () => this.store.totals().days.get(this.dayId()) ?? ZERO_TOTALS,
  );
  protected readonly moveOptions = computed(() => this.store.mealOptionsIn(this.weekId()));
  protected readonly otherDays = computed(() =>
    this.store.daysOf(this.weekId()).filter((day) => day.id !== this.dayId()),
  );
  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: 'Weeks', link: ['/weeks'] },
    { label: `Week ${this.week()?.numberWeek ?? ''}`, link: ['/weeks', this.weekId()] },
    { label: this.day()?.name ?? '' },
  ]);
  /** The usual meal names that this day does not have yet. */
  protected readonly suggestions = computed(() =>
    MEAL_SUGGESTIONS.filter((name) => !this.hasMeal(name)),
  );

  protected readonly isPending = (id: string) => this.store.isPending(id);

  private readonly mealModel = signal({ name: '' });
  protected readonly mealForm = form(
    this.mealModel,
    (path) => {
      required(path.name, { message: 'Give the meal a name.' });
      // Only spaces: `required` lets it through.
      validate(path.name, ({ value }) =>
        value() !== '' && cleanName(value()) === ''
          ? { kind: 'blank', message: 'Give the meal a name.' }
          : null,
      );
      maxLength(path.name, 30, { message: 'Use at most 30 characters.' });
      validate(path.name, ({ value }) =>
        this.hasMeal(cleanName(value()))
          ? { kind: 'exists', message: 'This day already has a meal with that name.' }
          : null,
      );
    },
    {
      submission: {
        action: async (field) => {
          const mealId = await this.store.createMeal(this.dayId(), cleanName(field().value().name));
          // On error the store shows a message, and the name stays to try again.
          if (mealId) field().reset({ name: '' });
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );

  /** A food dropped with the mouse. */
  protected onDrop(event: CdkDragDrop<string>): void {
    // Each drop list holds the id of its meal: dropped on its own meal, the food stays.
    if (event.previousContainer.data === event.container.data) return;
    this.move({ foodId: event.item.data as string, targetMealId: event.container.data });
  }

  /** A food moved with its Move button. */
  protected onMove(move: FoodMove): void {
    if (!this.move(move)) return;
    // The food and its button leave this meal. The focus goes to the meal it went to, or to the
    // page if that meal is on another day.
    const heading = document.getElementById(`meal-${move.targetMealId}`);
    if (heading) heading.focus();
    else focusMain();
  }

  protected async onCopy({ mealId, targetDayId }: MealCopy): Promise<void> {
    const meal = this.store.state().meals[mealId];
    const day = this.store.state().days[targetDayId];
    if (!meal || !day) return;
    if (await this.store.copyMeal(mealId, targetDayId)) {
      this.notifications.success(`${meal.name} copied to ${day.name}.`);
    }
  }

  protected async removeMeal(meal: Meal): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: `Delete ${meal.name}?`,
      message: 'Its logged foods will be deleted too. This cannot be undone.',
      confirmText: 'Delete meal',
      danger: true,
    });
    if (!confirmed) return;
    // The card and its Delete button disappear at once: without this, focus falls back to <body>.
    focusMain();
    if (await this.store.deleteMeal(meal.id)) {
      this.notifications.success(`${meal.name} deleted.`);
    }
  }

  protected async removeDay(): Promise<void> {
    const day = this.day();
    if (!day) return;
    const confirmed = await this.confirmService.confirm({
      title: `Delete ${day.name}?`,
      message: 'Its meals and logged foods will be deleted. This cannot be undone.',
      confirmText: 'Delete day',
      danger: true,
    });
    if (!confirmed) return;
    // Leave first: the day disappears at once, and this page would say "Day not found".
    void this.router.navigate(['/weeks', this.weekId()]);
    if (await this.store.deleteDay(day.id)) {
      this.notifications.success(`${day.name} deleted.`);
    }
  }

  /** Returns whether the food moved. The store refuses if the target has a food with its name. */
  private move({ foodId, targetMealId }: FoodMove): boolean {
    const food = this.store.state().foods[foodId];
    const target = this.store.state().meals[targetMealId];
    if (!food || !target) return false;
    void this.store.moveFood(foodId, targetMealId);
    // The move shows at once (before the server answers), so the state already says if it worked.
    const moved = this.store.state().foods[foodId]?.mealId === targetMealId;
    if (moved) this.announcement.set(`${food.name} moved to ${target.name}.`);
    return moved;
  }

  private hasMeal(name: string): boolean {
    return this.meals().some((meal) => meal.name.toLowerCase() === name.toLowerCase());
  }
}
