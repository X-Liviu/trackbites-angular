import { linkedSignal, Signal, WritableSignal } from '@angular/core';

/**
 * Holds the message of the last failed send, such as "The name is already taken". It goes back to
 * null when the user edits any field of `model`.
 *
 * The submit action sets it instead of returning the error. A returned error counts as a
 * validation error in Signal Forms, which blocks sending again until a field changes, and many
 * server errors (no connection, too many attempts) go away by just trying again.
 */
export function serverError(model: Signal<unknown>): WritableSignal<string | null> {
  return linkedSignal<unknown, string | null>({ source: model, computation: () => null });
}
