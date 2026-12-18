import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { axeViolations } from '../../../testing/axe';
import { textOf } from '../../../testing/dom';
import { AuthStore } from '../../core/auth/auth.store';
import { HomePage } from './home-page';

describe('HomePage', () => {
  async function setup(loggedIn: boolean) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: { isLoggedIn: () => loggedIn } },
      ],
    });
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const links = Array.from(element.querySelectorAll('a'), (a) => [
      textOf(a),
      a.getAttribute('href'),
    ]);
    return { element, links };
  }

  it('invites visitors to sign up or log in', async () => {
    const { links } = await setup(false);
    expect(links).toEqual([
      ['Create an account', '/signup'],
      ['Log in', '/login'],
    ]);
  });

  it('takes logged-in users to their weeks', async () => {
    const { links } = await setup(true);
    expect(links).toEqual([['Go to my weeks', '/weeks']]);
  });

  it('breaks no accessibility rule', async () => {
    const { element } = await setup(false);
    expect(await axeViolations(element)).toEqual([]);
  });
});
