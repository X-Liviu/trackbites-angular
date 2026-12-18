import axe from 'axe-core';

/**
 * The accessibility rules that an element breaks, such as "label" or "button-name".
 * jsdom does not paint the page, so colour contrast is off here: it needs a real browser.
 */
export async function axeViolations(element: HTMLElement): Promise<string[]> {
  const result = await axe.run(element, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map((violation) => violation.id);
}
