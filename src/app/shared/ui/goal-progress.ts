import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { Totals } from '../../domain/nutrition';

const ROWS: readonly { key: keyof Totals; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Energy', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
];

/** Percentage of a goal reached, or 0 when there is no goal. */
export function goalPercent(actual: number, goal: number): number {
  return goal > 0 ? Math.round((actual / goal) * 100) : 0;
}

/**
 * One bar per nutrient, comparing what was eaten with the goal. The bars are only a picture
 * (aria-hidden): the text next to them has the same numbers for screen readers.
 */
@Component({
  selector: 'app-goal-progress',
  imports: [DecimalPipe],
  template: `
    <ul class="rows">
      @for (row of rows(); track row.key) {
        <li class="row" [class.over]="row.percent > 100">
          <span class="label">{{ row.label }}</span>
          <span class="bar" aria-hidden="true">
            <span [class]="'fill fill-' + row.key" [style.width.%]="row.width"></span>
          </span>
          <span class="value">
            {{ row.actual | number: '1.0-0' }} / {{ row.goal | number: '1.0-0' }} {{ row.unit }}
            <span class="percent">({{ row.percent }}%)</span>
          </span>
        </li>
      }
    </ul>
  `,
  styles: `
    .rows {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--space-2);
    }
    /* Narrow screens: label and numbers on one line, the bar below. */
    .row {
      display: grid;
      grid-template-columns: 4.5rem 1fr;
      grid-template-areas: 'label value' 'bar bar';
      gap: var(--space-1) var(--space-2);
      align-items: center;
    }
    @media (min-width: 40rem) {
      .row {
        grid-template-columns: 5rem 1fr 13rem;
        grid-template-areas: 'label bar value';
      }
    }
    .label {
      grid-area: label;
      font-weight: 600;
    }
    .bar {
      grid-area: bar;
      height: 0.6rem;
      border-radius: 999px;
      background: var(--color-surface-muted);
      overflow: hidden;
    }
    .fill {
      display: block;
      height: 100%;
      border-radius: inherit;
    }
    .fill-kcal {
      background: var(--color-primary);
    }
    .fill-protein {
      background: var(--color-protein);
    }
    .fill-carbs {
      background: var(--color-carbs);
    }
    .fill-fat {
      background: var(--color-fat);
    }
    .value {
      grid-area: value;
      font-variant-numeric: tabular-nums;
      font-size: 0.9rem;
    }
    /* Over the goal: the numbers turn red and bold, not only the colour of a bar. */
    .over .value {
      color: var(--color-danger);
      font-weight: 600;
    }
    .percent {
      color: var(--color-text-muted);
    }
    .over .percent {
      color: inherit;
    }
  `,
})
export class GoalProgress {
  readonly totals = input.required<Totals>();
  readonly goals = input.required<Totals>();

  protected readonly rows = computed(() =>
    ROWS.map(({ key, label, unit }) => {
      const percent = goalPercent(this.totals()[key], this.goals()[key]);
      // A bar over 100% would leave its track: it stops full, and the text gives the real number.
      return {
        key,
        label,
        unit,
        actual: this.totals()[key],
        goal: this.goals()[key],
        percent,
        width: Math.min(percent, 100),
      };
    }),
  );
}
