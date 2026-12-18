/* Finds and uses the page as a person would: by the visible text, not by ids or CSS classes. */

/** The text of a node without the line breaks and extra spaces of the template. */
export function textOf(node: Element): string {
  return node.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

/** Finds a field by its label. So a test also fails if the field loses its label. */
export function fieldOf<E extends HTMLElement = HTMLInputElement>(root: Element, label: string): E {
  const labels = Array.from(root.querySelectorAll('label'));
  const control = labels.find((node) => textOf(node) === label)?.control;
  if (!control) throw new Error(`No field with the label "${label}"`);
  return control as E;
}

/** Finds a button by its whole text, with the part that only screen readers get. */
export function buttonOf(root: Element, name: string): HTMLButtonElement {
  const found = Array.from(root.querySelectorAll('button')).find((node) => textOf(node) === name);
  if (!found) throw new Error(`No button "${name}"`);
  return found;
}

/** Types in a field: the browser fires "input" each time the text changes. */
export function typeIn(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

/** Lets the code after an `await` run: whenStable() does not wait for it. */
export function nextTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}
