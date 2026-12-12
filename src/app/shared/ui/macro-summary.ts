import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { Totals } from '../../domain/nutrition';

/** One short line: "520 kcal · P 30 g · C 60 g · F 12 g". */
@Component({
  selector: 'app-macro-summary',
  imports: [DecimalPipe],
  template: `
    <strong>{{ totals().kcal | number: '1.0-0' }} kcal</strong>
    <span><abbr title="Protein">P</abbr> {{ totals().protein | number: '1.0-1' }} g</span>
    <span><abbr title="Carbohydrates">C</abbr> {{ totals().carbs | number: '1.0-1' }} g</span>
    <span><abbr title="Fat">F</abbr> {{ totals().fat | number: '1.0-1' }} g</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      font-variant-numeric: tabular-nums;
    }
    abbr {
      text-decoration: none;
      font-weight: 700;
    }
  `,
})
export class MacroSummary {
  readonly totals = input.required<Totals>();
}
