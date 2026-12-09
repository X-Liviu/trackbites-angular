import { FieldTree } from '@angular/forms/signals';

/**
 * After a submit with errors, moves keyboard focus to the first invalid control
 * so keyboard and screen reader users land where the problem is.
 */
export function focusFirstInvalid<T>(field: FieldTree<T>): void {
  // An error's `formField` is optional, but its `fieldTree` is always set:
  // focusBoundControl() then finds the input bound to that field with [formField].
  field().errorSummary()[0]?.fieldTree().focusBoundControl();
}
