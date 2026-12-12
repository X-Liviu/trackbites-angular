import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { weekRange } from '../../../domain/iso-week';
import { Totals } from '../../../domain/nutrition';
import { Week } from '../data/tracker.models';

/** One week in the weeks list: its dates, how many days it has and its calories. */
@Component({
  selector: 'app-week-card',
  imports: [RouterLink, DatePipe, DecimalPipe],
  template: `
    <article class="card">
      <div class="top">
        <h2>
          <a [routerLink]="['/weeks', week().id]">Week {{ week().numberWeek }}</a>
        </h2>
        <button type="button" class="btn btn-small btn-danger" (click)="deleted.emit(week())">
          Delete<span class="visually-hidden"> week {{ week().numberWeek }}</span>
        </button>
      </div>
      <!-- The ISO week dates are UTC midnights, so they are shown in UTC too. -->
      <p class="muted range">
        {{ range().start | date: 'EEE d MMM' : 'UTC' }} –
        {{ range().end | date: 'EEE d MMM' : 'UTC' }}
      </p>
      <dl class="stats">
        <div>
          <dt>Days logged</dt>
          <dd>{{ week().dayIds.length }} / 7</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{{ totals().kcal | number: '1.0-0' }} kcal</dd>
        </div>
        <div>
          <dt>Daily average</dt>
          <dd>{{ average() | number: '1.0-0' }} kcal</dd>
        </div>
      </dl>
    </article>
  `,
  styles: `
    .top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--space-2);
    }
    h2 {
      margin: 0;
    }
    .range {
      margin: var(--space-1) 0 var(--space-3);
    }
    .stats {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-5);
      margin: 0;
    }
    dt {
      font-size: 0.8rem;
      color: var(--color-text-muted);
    }
    dd {
      margin: 0;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class WeekCard {
  readonly week = input.required<Week>();
  readonly totals = input.required<Totals>();
  readonly deleted = output<Week>();

  protected readonly range = computed(() => weekRange(this.week().year, this.week().numberWeek));
  /** Average of the logged days only: a week with two days is not divided by 7. */
  protected readonly average = computed(() => {
    const days = this.week().dayIds.length;
    return days ? this.totals().kcal / days : 0;
  });
}
