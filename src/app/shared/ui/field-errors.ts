import { Component, input } from '@angular/core';
import { ValidationError } from '@angular/forms/signals';

/**
 * Lists the validation messages of one form field. The input it describes points
 * here with `aria-describedby`, so the messages are read with the field.
 */
@Component({
  selector: 'app-field-errors',
  template: `
    @if (show() && errors().length > 0) {
      <ul class="errors">
        @for (error of errors(); track $index) {
          <li>{{ error.message ?? messageFor(error) }}</li>
        }
      </ul>
    }
  `,
  styles: `
    .errors {
      margin: 0;
      padding: 0;
      list-style: none;
      color: var(--color-danger);
      font-size: 0.875rem;
      font-weight: 600;
    }
  `,
  host: { '[id]': 'id()' },
})
export class FieldErrors {
  readonly id = input.required<string>();
  readonly errors = input.required<readonly ValidationError[]>();
  /** Pages pass `touched()`, so a form does not open already full of errors. */
  readonly show = input(true);

  /** Angular sends the "parse" error, with no message, when a number box has "1e" or "-" in it. */
  protected messageFor(error: ValidationError): string {
    return error.kind === 'parse' ? 'Enter a valid number.' : 'Invalid value.';
  }
}
