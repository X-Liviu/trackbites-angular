/**
 * Moves the focus to the page content. For buttons that disappear when they are pressed:
 * without this, keyboard users would be sent back to the top of the page.
 */
export function focusMain(): void {
  document.getElementById('main')?.focus({ preventScroll: true });
}
