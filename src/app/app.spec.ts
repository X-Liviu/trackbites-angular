import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';

describe('App shell', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient()],
    }).compileComponents();
  });

  it('offers a skip link to the main landmark', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const skipLink = element.querySelector<HTMLAnchorElement>('.skip-link');
    expect(skipLink?.getAttribute('href')).toBe('#main');
    expect(element.querySelector('main#main')).not.toBeNull();
  });

  it('shows log in and sign up links to logged-out visitors', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav a'),
      (a) => a.textContent?.trim(),
    );
    expect(links).toEqual(['Log in', 'Sign up']);
  });

  it('shows the pages of the app to logged-in users', async () => {
    const session = { token: 't', username: 'me', name: 'Me', since: 2025 };
    localStorage.setItem('trackbites.session', JSON.stringify(session));
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav a'),
      (a) => a.textContent?.trim(),
    );
    // The profile link shows the username; screen readers also hear where it goes.
    expect(links).toEqual(['Weeks', 'My foods', 'Goals', 'Profile: me']);
    const profile = (fixture.nativeElement as HTMLElement).querySelector('nav a[href="/profile"]');
    expect(profile?.querySelector('.visually-hidden')?.textContent).toBe('Profile: ');
  });

  it('moves the focus to the content on a new page, but not on the first one', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/first');
    expect(document.activeElement).toBe(document.body);
    await router.navigateByUrl('/second');
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('main');
  });
});
