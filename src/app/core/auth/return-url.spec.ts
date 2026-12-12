import { safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it.each(['/catalog', '/weeks/abc', '/catalog?q=oats'])('accepts a page of the app: %s', (url) => {
    expect(safeReturnUrl(url)).toBe(url);
  });

  it.each([
    undefined,
    '',
    'catalog',
    'https://other.example',
    '//other.example',
    '/\\other.example',
    'javascript:alert(1)',
  ])('opens the weeks for anything else: %s', (url) => {
    expect(safeReturnUrl(url)).toBe('/weeks');
  });
});
