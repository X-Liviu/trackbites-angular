import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { axeViolations } from '../../../testing/axe';
import { textOf } from '../../../testing/dom';
import { NotFoundPage } from './not-found-page';

describe('NotFoundPage', () => {
  async function setup() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NotFoundPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('says the page does not exist, and links back to the start', async () => {
    const element = await setup();
    expect(textOf(element.querySelector('h1')!)).toBe('Page not found');
    expect(
      Array.from(element.querySelectorAll('a'), (a) => [textOf(a), a.getAttribute('href')]),
    ).toEqual([['Back to the start', '/']]);
  });

  it('breaks no accessibility rule', async () => {
    expect(await axeViolations(await setup())).toEqual([]);
  });
});
