import {
  afterRenderEffect,
  Component,
  computed,
  contentChild,
  inject,
  input,
  Renderer2,
} from '@angular/core';
import { FormField, ValidationError } from '@angular/forms/signals';

// Several forms can share a page: each field needs its own ids.
let nextId = 1;

/**
 * The block that every form field repeats: a label, the control and its error messages.
 *
 *   <app-form-field label="E-mail">
 *     <input id="login-email" type="email" [formField]="loginForm.email" />
 *   </app-form-field>
 *
 * It finds the control through its [formField] and connects the three parts for screen readers:
 * the label points to the control, and the control gets aria-invalid and aria-describedby, so
 * the errors are read together with the field.
 */
@Component({
  selector: 'app-form-field',
  template: `
    <label [for]="controlId()" [class.visually-hidden]="hideLabel()">{{ label() }}</label>
    <ng-content />
    <!-- Always in the page, even when empty, so that aria-describedby never points to nothing. -->
    <ul class="errors" [id]="errorsId">
      @if (showErrors()) {
        @for (error of control().state().errors(); track $index) {
          <li>{{ error.message ?? messageFor(error) }}</li>
        }
      }
    </ul>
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
  host: { class: 'field' },
})
export class FormFieldBlock {
  readonly label = input.required<string>();
  /** The label is still read by screen readers, for small forms where the context is visible. */
  readonly hideLabel = input(false);
  /** Ids of other elements that also describe the control, such as a list of rules. */
  readonly describedBy = input('');

  /** The Signal Forms directive of the control inside. */
  protected readonly control = contentChild.required(FormField);

  private readonly ownId = `form-field-${nextId++}`;
  protected readonly errorsId = `${this.ownId}-errors`;
  /** The control's own id if it has one (tests and autofill use it), or a new one. */
  protected readonly controlId = computed(() => this.control().element.id || this.ownId);
  /** Errors wait until the user leaves the field or sends the form: a new form is not all red. */
  protected readonly showErrors = computed(
    () => this.control().state().touched() && this.control().state().invalid(),
  );

  constructor() {
    const renderer = inject(Renderer2);
    // The control comes from the page, not from this template, so its attributes cannot be bound
    // here: they are written after each render instead.
    afterRenderEffect({
      write: () => {
        const element = this.control().element;
        renderer.setAttribute(element, 'id', this.controlId());
        renderer.setAttribute(element, 'aria-invalid', String(this.showErrors()));
        const ids = [this.describedBy(), this.errorsId].filter(Boolean).join(' ');
        renderer.setAttribute(element, 'aria-describedby', ids);
      },
    });
  }

  /** Angular sends the "parse" error, with no message, when a number box has "1e" or "-" in it. */
  protected messageFor(error: ValidationError): string {
    return error.kind === 'parse' ? 'Enter a valid number.' : 'Invalid value.';
  }
}
