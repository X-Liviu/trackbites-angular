import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Totals } from '../../../domain/nutrition';
import { MacroSummary } from '../../../shared/ui/macro-summary';
import { Day } from '../data/tracker.models';

/** One day in the week view: its date, totals and number of meals. */
@Component({
  selector: 'app-day-card',
  imports: [RouterLink, DatePipe, MacroSummary],
  template: `
    <article class="card">
      <div class="top">
        <h3>
          <a [routerLink]="['/weeks', day().weekId, day().id]">{{ day().name }}</a>
        </h3>
        <button type="button" class="btn btn-small btn-danger" (click)="deleted.emit(day())">
          Delete<span class="visually-hidden"> {{ day().name }}</span>
        </button>
      </div>
      @if (date(); as value) {
        <p class="muted date">{{ value | date: 'd MMMM' : 'UTC' }}</p>
      }
      <app-macro-summary [totals]="totals()" />
      <p class="meta muted">
        {{ day().mealIds.length }} {{ day().mealIds.length === 1 ? 'meal' : 'meals' }}
        @if (hasCheatMeal()) {
          <span class="badge badge-warning">cheat meal</span>
        }
      </p>
    </article>
  `,
  styles: `
    .top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--space-2);
    }
    h3 {
      margin: 0;
    }
    .date {
      margin: 0 0 var(--space-2);
    }
    .meta {
      margin: var(--space-2) 0 0;
      display: flex;
      gap: var(--space-2);
      align-items: center;
    }
  `,
})
export class DayCard {
  readonly day = input.required<Day>();
  /** Null for old days with a free-text name, which have no date. */
  readonly date = input<Date | null>(null);
  readonly totals = input.required<Totals>();
  readonly hasCheatMeal = input(false);
  readonly deleted = output<Day>();
}
