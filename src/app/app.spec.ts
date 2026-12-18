import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { axeViolations } from '../testing/axe';
import { buttonOf, textOf } from '../testing/dom';
import { App } from './app';
import { NotificationStore } from './core/notifications/notification.store';

@Component({ template: '<h1>A page</h1>' })
class AnyPage {}

describe('App shell', () => {
  /** Opens the app. `username` is the logged-in user, if any. */
  async function setup(username?: string) {
    localStorage.clear();
    if (username) {
      const session = { token: 't', username, name: 'Me', since: 2025 };
      localStorage.setItem('trackbites.session', JSON.stringify(session));
    }
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: AnyPage }]), provideHttpClient()],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const links = () => Array.from(element.querySelectorAll('nav a'), (a) => textOf(a));
    return { fixture, router, element, links };
  }

  it('the skip link moves the focus to the content without leaving the page', async () => {
    const { element } = await setup();
    const skipLink = element.querySelector<HTMLAnchorElement>('a[href="#main"]')!;
    expect(textOf(skipLink)).toBe('Skip to main content');

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    skipLink.dispatchEvent(click);
    expect(document.activeElement).toBe(element.querySelector('main'));
    // With <base href="/">, following the link would open "/#main".
    expect(click.defaultPrevented).toBe(true);
  });

  it('shows log in and sign up links to logged-out visitors', async () => {
    const { links } = await setup();
    expect(links()).toEqual(['Log in', 'Sign up']);
  });

  it('shows the pages of the app to logged-in users', async () => {
    const { element, links } = await setup('ana_92');
    // The profile link shows the username; screen readers also hear where it goes.
    expect(links()).toEqual(['Weeks', 'My foods', 'Goals', 'Profile: ana_92']);
    const profile = element.querySelector('nav a[href="/profile"]');
    expect(profile?.querySelector('.visually-hidden')?.textContent).toBe('Profile: ');
  });

  it('logs out with the button in the header', async () => {
    const { fixture, element, links } = await setup('ana_92');
    buttonOf(element, 'Log out').click();
    await fixture.whenStable();
    expect(links()).toEqual(['Log in', 'Sign up']);
    expect(localStorage.getItem('trackbites.session')).toBeNull();
  });

  it('moves the focus to the content on a new page, but not on the first one', async () => {
    const { fixture, router, element } = await setup();
    await router.navigateByUrl('/first');
    expect(document.activeElement).toBe(document.body);
    await router.navigateByUrl('/second');
    await fixture.whenStable();
    expect(document.activeElement).toBe(element.querySelector('main'));
  });

  it('breaks no accessibility rule, with a message on the screen', async () => {
    const { fixture, router, element } = await setup('ana_92');
    await router.navigateByUrl('/any');
    TestBed.inject(NotificationStore).error('Could not save.');
    await fixture.whenStable();
    expect(textOf(element.querySelector('app-toast-list')!)).toContain('Could not save.');
    expect(await axeViolations(element)).toEqual([]);
  });
});
