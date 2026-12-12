import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ZERO_TOTALS } from '../../../domain/nutrition';
import { MacroSummary } from '../../../shared/ui/macro-summary';
import { TrackerTotals } from '../data/tracker-totals';
import { Day, LoggedFood, Meal } from '../data/tracker.models';
import { MealOption } from '../data/tracker.store';

export interface FoodMove {
  foodId: string;
  targetMealId: string;
}

export interface MealCopy {
  mealId: string;
  targetDayId: string;
}

/**
 * A meal with its foods. The list of foods is a drop zone: with the mouse, a food can be dragged
 * to another meal. CDK drag and drop does not work with the keyboard, so each food also has a
 * "Move" select and button.
 *
 * The selects never act on their own: on Windows, the arrow keys change a closed select and fire
 * "change" at once, so a keyboard user would move the food without wanting to. The button acts.
 */
@Component({
  selector: 'app-meal-card',
  imports: [CdkDropList, CdkDrag, CdkDragHandle, RouterLink, DecimalPipe, MacroSummary],
  template: `
    <article class="card meal" [class.cheat]="meal().cheat">
      <header class="head">
        <!-- tabindex="-1": the day page moves the focus here after a food is moved in. -->
        <h3 [id]="'meal-' + meal().id" tabindex="-1">
          <a [routerLink]="link()">{{ meal().name }}</a>
          @if (meal().cheat) {
            <span class="badge badge-warning">cheat meal</span>
          }
        </h3>
        <app-macro-summary [totals]="totals().meals.get(meal().id) ?? zero" />
      </header>

      <ul
        class="foods"
        cdkDropList
        cdkDropListSortingDisabled
        [cdkDropListData]="meal().id"
        (cdkDropListDropped)="dropped.emit($event)"
        [attr.aria-label]="'Foods in ' + meal().name"
      >
        @for (food of foods(); track food.id) {
          <li
            class="food"
            cdkDrag
            [cdkDragData]="food.id"
            [cdkDragDisabled]="isPending()(food.id)"
            [class.pending]="isPending()(food.id)"
          >
            <span class="handle" cdkDragHandle aria-hidden="true" title="Drag to another meal"
              >⠿</span
            >
            <span class="name">{{ food.name }}</span>
            <span class="amount">
              @if (food.kind === 'catalog') {
                {{ food.grams | number: '1.0-1' }} g ·
              }
              {{ totals().foods.get(food.id)?.kcal ?? 0 | number: '1.0-0' }} kcal
            </span>
            @if (targets().length > 0) {
              <div class="pick">
                <label class="visually-hidden" [for]="'move-' + food.id"
                  >Move {{ food.name }} to</label
                >
                <select [id]="'move-' + food.id" #target>
                  @for (option of targets(); track option.mealId) {
                    <option [value]="option.mealId">{{ option.label }}</option>
                  }
                </select>
                <button
                  type="button"
                  class="btn btn-small"
                  (click)="moved.emit({ foodId: food.id, targetMealId: target.value })"
                >
                  Move<span class="visually-hidden"> {{ food.name }}</span>
                </button>
              </div>
            }
          </li>
        } @empty {
          <li class="empty">No foods yet. Add some, or drag one here from another meal.</li>
        }
      </ul>

      <footer class="actions">
        <a class="btn btn-small" [routerLink]="link()"
          >Add foods<span class="visually-hidden"> to {{ meal().name }}</span></a
        >
        <label class="check">
          <input
            type="checkbox"
            [checked]="meal().cheat"
            (change)="cheatChanged.emit({ mealId: meal().id, cheat: isChecked($event) })"
          />
          Cheat meal
        </label>
        @if (otherDays().length > 0) {
          <div class="pick">
            <label class="visually-hidden" [for]="'copy-' + meal().id"
              >Copy {{ meal().name }} to</label
            >
            <select [id]="'copy-' + meal().id" #day>
              @for (day of otherDays(); track day.id) {
                <option [value]="day.id">{{ day.name }}</option>
              }
            </select>
            <button
              type="button"
              class="btn btn-small"
              (click)="copied.emit({ mealId: meal().id, targetDayId: day.value })"
            >
              Copy<span class="visually-hidden"> {{ meal().name }}</span>
            </button>
          </div>
        }
        <button type="button" class="btn btn-small btn-danger" (click)="deleted.emit(meal())">
          Delete<span class="visually-hidden"> {{ meal().name }}</span>
        </button>
      </footer>
    </article>
  `,
  styles: `
    .meal.cheat {
      border-color: var(--color-warning);
    }
    .head {
      display: grid;
      gap: var(--space-1);
      margin-bottom: var(--space-3);
    }
    h3 {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin: 0;
    }
    .foods {
      list-style: none;
      margin: 0 0 var(--space-3);
      padding: var(--space-2);
      min-height: 3.5rem;
      border: 1px dashed var(--color-border-strong);
      border-radius: var(--radius-small);
      display: grid;
      gap: var(--space-2);
    }
    .food {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: var(--space-1) var(--space-2);
      padding: var(--space-2);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-small);
    }
    .food .pick {
      grid-column: 1 / -1;
    }
    .food.pending {
      opacity: 0.6;
    }
    .handle {
      cursor: grab;
      color: var(--color-text-muted);
      font-size: 1.1rem;
      user-select: none;
    }
    .amount {
      font-variant-numeric: tabular-nums;
      color: var(--color-text-muted);
      font-size: 0.9rem;
    }
    .empty {
      color: var(--color-text-muted);
      font-size: 0.9rem;
      padding: var(--space-2);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .check {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }
    .check input {
      width: auto;
      min-height: auto;
    }
    /* A small select with its button. */
    .pick {
      display: flex;
      gap: var(--space-1);
    }
    .pick select {
      flex: 1;
      min-width: 0;
      min-height: 2rem;
      padding: var(--space-1) var(--space-2);
      font-size: 0.875rem;
    }
    .cdk-drag-preview {
      box-shadow: 0 6px 18px rgb(0 0 0 / 25%);
    }
    .cdk-drag-placeholder {
      opacity: 0.4;
    }
    .cdk-drop-list-receiving {
      border-color: var(--color-primary);
      background: var(--color-primary-soft);
    }
  `,
})
export class MealCard {
  readonly meal = input.required<Meal>();
  readonly weekId = input.required<string>();
  readonly foods = input.required<readonly LoggedFood[]>();
  readonly totals = input.required<TrackerTotals>();
  /** Every meal of the week, as "Tuesday · Dinner". */
  readonly moveOptions = input.required<readonly MealOption[]>();
  readonly otherDays = input.required<readonly Day[]>();
  readonly isPending = input.required<(id: string) => boolean>();

  readonly dropped = output<CdkDragDrop<string>>();
  readonly moved = output<FoodMove>();
  readonly copied = output<MealCopy>();
  readonly cheatChanged = output<{ mealId: string; cheat: boolean }>();
  readonly deleted = output<Meal>();

  protected readonly zero = ZERO_TOTALS;
  /** The meal page, where its foods are added and their grams changed. */
  protected readonly link = computed(() => [
    '/weeks',
    this.weekId(),
    this.meal().dayId,
    this.meal().id,
  ]);
  /** Where a food of this meal can go: every other meal of the week. */
  protected readonly targets = computed(() =>
    this.moveOptions().filter((option) => option.mealId !== this.meal().id),
  );

  protected isChecked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
