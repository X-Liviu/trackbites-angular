import { Component, input } from '@angular/core';

/**
 * The send button of a form. While the form is being sent, it shows `busyLabel` and is marked as
 * disabled for screen readers.
 *
 * It is never really disabled: a disabled button loses the keyboard focus, which jumps back to the
 * top of the page. Pressing it again while sending does nothing anyway, because Signal Forms
 * ignores a second submit while the first one is running.
 */
@Component({
  selector: 'app-submit-button',
  template: `
    <button type="submit" class="btn btn-primary" [attr.aria-disabled]="busy() || null">
      {{ busy() ? busyLabel() : label() }}
    </button>
  `,
})
export class SubmitButton {
  readonly label = input.required<string>();
  readonly busyLabel = input('Saving…');
  /** Pass the form's `submitting()`. */
  readonly busy = input.required<boolean>();
}
