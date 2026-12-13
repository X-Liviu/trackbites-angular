import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { NotificationStore } from '../../core/notifications/notification.store';
import { dateOfWeekday, WEEKDAYS, weekRange } from '../../domain/iso-week';
import { ZERO_TOTALS } from '../../domain/nutrition';
import { focusMain } from '../../shared/a11y/focus-main';
import { FormFieldBlock } from '../../shared/forms/form-field';
import { SubmitButton } from '../../shared/forms/submit-button';
import { EmptyState, ErrorState, LoadingState } from '../../shared/ui/async-states';
import { Breadcrumbs } from '../../shared/ui/breadcrumbs';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { GoalProgress } from '../../shared/ui/goal-progress';
import { GoalsStore } from '../goals/data/goals.store';
import { Day } from './data/tracker.models';
import { TrackerStore } from './data/tracker.store';
import { DayCard } from './ui/day-card';
import { WeekCharts } from './ui/week-charts';

@Component({
  selector: 'app-week-page',
  imports: [
    FormField,
    FormRoot,
    FormFieldBlock,
    SubmitButton,
    RouterLink,
    DatePipe,
    DecimalPipe,
    Breadcrumbs,
    GoalProgress,
    DayCard,
    WeekCharts,
    LoadingState,
    ErrorState,
    EmptyState,
  ],
  template: `
    <section class="page">
      @if (week(); as week) {
        <app-breadcrumbs
          [crumbs]="[{ label: 'Weeks', link: ['/weeks'] }, { label: 'Week ' + week.numberWeek }]"
        />
        <header class="page-header">
          <div>
            <h1>Week {{ week.numberWeek }}, {{ week.year }}</h1>
            <!-- The ISO week dates are UTC midnights, so they are shown in UTC too. -->
            <p>
              {{ range()?.start | date: 'EEEE d MMM' : 'UTC' }} –
              {{ range()?.end | date: 'EEEE d MMM' : 'UTC' }}
            </p>
          </div>
          <button type="button" class="btn btn-danger" (click)="removeWeek()">Delete week</button>
        </header>

        <section class="card summary" aria-labelledby="week-total">
          <h2 id="week-total">Week so far</h2>
          @if (days().length > 0) {
            <p class="muted">
              Goals for {{ days().length }} logged {{ days().length === 1 ? 'day' : 'days' }} ·
              average {{ weekTotals().kcal / days().length | number: '1.0-0' }} kcal per day
            </p>
            <app-goal-progress [totals]="weekTotals()" [goals]="weekGoals()" />
          } @else {
            <p class="muted">Add a day to start logging this week.</p>
          }
          <p class="goals-link"><a routerLink="/goals">Change my daily goals</a></p>
        </section>

        <section aria-labelledby="days-title">
          <div class="section-header">
            <h2 id="days-title">Days</h2>
            @if (freeWeekdays().length > 0) {
              <form class="add-day" [formRoot]="dayForm">
                <app-form-field label="Day to add" [hideLabel]="true">
                  <select [formField]="dayForm.name">
                    @for (name of freeWeekdays(); track name) {
                      <option [value]="name">{{ name }}</option>
                    }
                  </select>
                </app-form-field>
                <app-submit-button
                  label="Add day"
                  busyLabel="Adding…"
                  [busy]="dayForm().submitting()"
                />
              </form>
            } @else {
              <p class="muted">All 7 days are logged.</p>
            }
          </div>
          @if (days().length === 0) {
            <app-empty-state title="No days yet">
              <p>Pick a weekday above to add it to this week.</p>
            </app-empty-state>
          } @else {
            <ul class="entry-list grid">
              @for (day of days(); track day.id) {
                <li>
                  <app-day-card
                    [day]="day"
                    [date]="dateOf(day)"
                    [totals]="store.totals().days.get(day.id) ?? zero"
                    [hasCheatMeal]="hasCheatMeal(day)"
                    (deleted)="removeDay($event)"
                  />
                </li>
              }
            </ul>
          }
        </section>

        @if (days().length > 0) {
          <section class="charts" aria-labelledby="charts-title">
            <h2 id="charts-title">Charts</h2>
            <app-week-charts [days]="chartDays()" [goalKcal]="goals.goals().kcal" />
          </section>
        }
      } @else if (store.errorMessage(); as message) {
        <!-- Every page has an h1, so screen reader users know where they are. -->
        <h1>Week</h1>
        <app-error-state [message]="message" (retry)="store.reload()" />
      } @else if (store.isLoading()) {
        <h1>Week</h1>
        <app-loading-state label="Loading the week…" />
      } @else {
        <h1>Week not found</h1>
        <p>It may have been deleted, or it belongs to a year other than {{ store.year() }}.</p>
        <a routerLink="/weeks">Back to my weeks</a>
      }
    </section>
  `,
  styles: `
    .summary {
      margin-bottom: var(--space-5);
    }
    .goals-link {
      margin: var(--space-3) 0 0;
      font-size: 0.9rem;
    }
    .summary h2 {
      margin-top: 0;
    }
    .section-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: var(--space-3);
      margin-bottom: var(--space-3);
    }
    .section-header h2 {
      margin: 0;
    }
    .add-day {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
    }
    .charts {
      margin-top: var(--space-5);
    }
    .grid {
      grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    }
  `,
})
export class WeekPage {
  protected readonly store = inject(TrackerStore);
  protected readonly goals = inject(GoalsStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationStore);
  private readonly confirmService = inject(ConfirmService);

  /** Comes from the URL (/weeks/:weekId), thanks to withComponentInputBinding. */
  readonly weekId = input.required<string>();

  protected readonly zero = ZERO_TOTALS;
  protected readonly week = computed(() => this.store.state().weeks[this.weekId()]);
  protected readonly days = computed(() => this.store.daysOf(this.weekId()));
  protected readonly range = computed(() => {
    const week = this.week();
    return week ? weekRange(week.year, week.numberWeek) : null;
  });
  protected readonly weekTotals = computed(
    () => this.store.totals().weeks.get(this.weekId()) ?? ZERO_TOTALS,
  );
  /** The daily goals times the logged days: a week with 3 days is not compared with 7. */
  protected readonly weekGoals = computed(() => {
    const { kcal, protein, carbs, fat } = this.goals.goals();
    const days = this.days().length;
    return { kcal: kcal * days, protein: protein * days, carbs: carbs * days, fat: fat * days };
  });
  /** One point per logged day for the charts, labelled Mon, Tue… */
  protected readonly chartDays = computed(() =>
    this.days().map((day) => ({
      label: day.name.slice(0, 3),
      totals: this.store.totals().days.get(day.id) ?? ZERO_TOTALS,
    })),
  );
  /** A week has each weekday once: these are the ones still free. */
  protected readonly freeWeekdays = computed(() => {
    const used = new Set(this.days().map((day) => day.name.toLowerCase()));
    return WEEKDAYS.filter((name) => !used.has(name.toLowerCase()));
  });

  /** Starts on the first free weekday, and moves on when that day is added. */
  private readonly dayModel = linkedSignal(() => ({ name: this.freeWeekdays()[0] ?? '' }));
  protected readonly dayForm = form(this.dayModel, {
    submission: {
      action: async (field) => {
        // Read before waiting: once the day exists, the model moves on to the next free day.
        const { name } = field().value();
        if (!(await this.store.createDay(this.weekId(), name))) return;
        this.notifications.success(`${name} added.`);
        // With all 7 days added the form goes away, and the focused button with it.
        if (this.freeWeekdays().length === 0) focusMain();
      },
    },
  });

  protected dateOf(day: Day): Date | null {
    const week = this.week();
    return week ? dateOfWeekday(week.year, week.numberWeek, day.name) : null;
  }

  protected hasCheatMeal(day: Day): boolean {
    return this.store.mealsOf(day.id).some((meal) => meal.cheat);
  }

  protected async removeWeek(): Promise<void> {
    const week = this.week();
    if (!week) return;
    const confirmed = await this.confirmService.confirm({
      title: `Delete week ${week.numberWeek}?`,
      message: 'All its days, meals and logged foods will be deleted. This cannot be undone.',
      confirmText: 'Delete week',
      danger: true,
    });
    if (!confirmed) return;
    // Leave first: the week disappears at once, and this page would say "Week not found".
    void this.router.navigate(['/weeks']);
    if (await this.store.deleteWeek(week.id)) {
      this.notifications.success(`Week ${week.numberWeek} deleted.`);
    }
  }

  protected async removeDay(day: Day): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: `Delete ${day.name}?`,
      message: 'Its meals and logged foods will be deleted. This cannot be undone.',
      confirmText: 'Delete day',
      danger: true,
    });
    if (!confirmed) return;
    // The card and its Delete button disappear at once: without this, focus falls back to <body>.
    focusMain();
    if (await this.store.deleteDay(day.id)) {
      this.notifications.success(`${day.name} deleted.`);
    }
  }
}
