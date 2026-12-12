import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { form, FormField, FormRoot, max, min, required, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationStore } from '../../core/notifications/notification.store';
import { isoWeekOf, weeksInYear } from '../../domain/iso-week';
import { ZERO_TOTALS } from '../../domain/nutrition';
import { focusMain } from '../../shared/a11y/focus-main';
import { focusFirstInvalid } from '../../shared/forms/focus-first-invalid';
import { FormFieldBlock } from '../../shared/forms/form-field';
import { SubmitButton } from '../../shared/forms/submit-button';
import { EmptyState, ErrorState, LoadingState } from '../../shared/ui/async-states';
import { ConfirmService } from '../../shared/ui/confirm-dialog';
import { Week } from './data/tracker.models';
import { TrackerStore } from './data/tracker.store';
import { WeekCard } from './ui/week-card';

@Component({
  selector: 'app-weeks-page',
  imports: [
    FormField,
    FormRoot,
    FormFieldBlock,
    SubmitButton,
    WeekCard,
    LoadingState,
    ErrorState,
    EmptyState,
  ],
  template: `
    <section class="page">
      <header class="page-header">
        <div>
          <h1>My weeks</h1>
          <p>Pick a year, find a week, or start a new one.</p>
        </div>
      </header>

      <div class="toolbar card">
        <div class="field">
          <label for="year-select">Year</label>
          <select id="year-select" (change)="onYearChange($event)">
            @for (year of years(); track year) {
              <option [value]="year" [selected]="year === store.year()">{{ year }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="week-search">Find week number</label>
          <input
            id="week-search"
            type="search"
            inputmode="numeric"
            maxlength="2"
            autocomplete="off"
            [value]="query()"
            (input)="onSearch($event)"
            [attr.aria-controls]="store.weeks().length > 0 ? 'week-results' : null"
          />
        </div>
        <form class="new-week" [formRoot]="weekForm">
          <app-form-field label="New week number">
            <input
              id="new-week"
              type="number"
              inputmode="numeric"
              [formField]="weekForm.numberWeek"
            />
          </app-form-field>
          <app-submit-button
            label="Create week"
            busyLabel="Creating…"
            [busy]="weekForm().submitting()"
          />
        </form>
      </div>

      @if (store.errorMessage(); as message) {
        <app-error-state [message]="message" (retry)="store.reload()" />
      } @else if (store.isLoading() && store.weeks().length === 0) {
        <app-loading-state [label]="'Loading ' + store.year() + '…'" />
      } @else if (store.weeks().length === 0) {
        <app-empty-state [title]="'No weeks in ' + store.year() + ' yet'">
          <p>Create your first week with the form above.</p>
        </app-empty-state>
      } @else {
        <p class="muted" role="status">
          {{ filtered().length }} of {{ store.weeks().length }} weeks in {{ store.year() }}
        </p>
        <ul class="entry-list grid" id="week-results">
          @for (week of filtered(); track week.id) {
            <li>
              <app-week-card
                [week]="week"
                [totals]="store.totals().weeks.get(week.id) ?? zero"
                (deleted)="remove($event)"
              />
            </li>
          } @empty {
            <li><app-empty-state [title]="'No week number starts with ' + query()" /></li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .toolbar {
      display: grid;
      gap: var(--space-3);
      margin-bottom: var(--space-4);
      align-items: start;
    }
    @media (min-width: 48rem) {
      .toolbar {
        grid-template-columns: 8rem 12rem 1fr;
      }
    }
    .new-week {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--space-2);
    }
    .new-week app-form-field {
      flex: 1 1 10rem;
    }
    /* Lines the button up with the input, under the label. */
    .new-week app-submit-button {
      margin-top: 1.75rem;
    }
    .grid {
      grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    }
  `,
})
export class WeeksPage {
  protected readonly store = inject(TrackerStore);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationStore);
  private readonly confirmService = inject(ConfirmService);

  protected readonly zero = ZERO_TOTALS;
  protected readonly query = signal('');

  private readonly today = isoWeekOf(new Date());

  /** From the year the account was created to next year, newest first. */
  protected readonly years = computed(() => {
    // The stored year could be older than the account, or later than next year.
    const first = Math.min(this.auth.session()?.since ?? this.today.year, this.store.year());
    const last = Math.max(this.today.year + 1, this.store.year());
    return Array.from({ length: last - first + 1 }, (_, i) => last - i);
  });

  /** Weeks whose number starts with what the user typed: "4" finds 4 and 40 to 49. */
  protected readonly filtered = computed(() => {
    const query = this.query().trim();
    return query
      ? this.store.weeks().filter((week) => String(week.numberWeek).startsWith(query))
      : this.store.weeks();
  });

  /** Suggests this week if it is free, otherwise the next free one. */
  private readonly model = linkedSignal<{ numberWeek: number | null }>(() => {
    const year = this.store.year();
    const taken = new Set(this.store.weeks().map((week) => week.numberWeek));
    let numberWeek = year === this.today.year ? this.today.week : 1;
    while (taken.has(numberWeek) && numberWeek < weeksInYear(year)) numberWeek++;
    return { numberWeek };
  });

  protected readonly weekForm = form(
    this.model,
    (path) => {
      required(path.numberWeek, { message: 'Enter a week number.' });
      min(path.numberWeek, 1, { message: 'Weeks start at 1.' });
      // Some years have 53 ISO weeks, most have 52.
      max(path.numberWeek, () => weeksInYear(this.store.year()), {
        message: () => `${this.store.year()} has ${weeksInYear(this.store.year())} weeks.`,
      });
      // The API accepts 2.5, so the form has to stop it.
      validate(path.numberWeek, ({ value }) =>
        value() === null || Number.isInteger(value())
          ? null
          : { kind: 'integer', message: 'Enter a whole number.' },
      );
      validate(path.numberWeek, ({ value }) =>
        this.store.weeks().some((week) => week.numberWeek === value())
          ? { kind: 'exists', message: `Week ${value()} already exists.` }
          : null,
      );
    },
    {
      submission: {
        action: async (field) => {
          const { numberWeek } = field().value();
          if (numberWeek === null) return; // `required` already stops it; this is for TypeScript.
          // On error the store shows a message, and the user stays here.
          const id = await this.store.createWeek(numberWeek);
          if (id) await this.router.navigate(['/weeks', id]);
        },
        onInvalid: focusFirstInvalid,
      },
    },
  );

  protected onYearChange(event: Event): void {
    this.store.setYear(Number((event.target as HTMLSelectElement).value));
    this.query.set('');
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected async remove(week: Week): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: `Delete week ${week.numberWeek}?`,
      message: 'All its days, meals and logged foods will be deleted. This cannot be undone.',
      confirmText: 'Delete week',
      danger: true,
    });
    if (!confirmed) return;
    // The card and its Delete button disappear at once: without this, focus falls back to <body>.
    focusMain();
    if (await this.store.deleteWeek(week.id)) {
      this.notifications.success(`Week ${week.numberWeek} deleted.`);
    }
  }
}
