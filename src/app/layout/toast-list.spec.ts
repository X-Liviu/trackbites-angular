import { TestBed } from '@angular/core/testing';
import { axeViolations } from '../../testing/axe';
import { buttonOf, textOf } from '../../testing/dom';
import { NotificationStore } from '../core/notifications/notification.store';
import { ToastList } from './toast-list';

describe('ToastList', () => {
  afterEach(() => document.getElementById('main')?.remove());

  it('lets errors interrupt the screen reader, and other messages wait their turn', async () => {
    const fixture = TestBed.createComponent(ToastList);
    const store = TestBed.inject(NotificationStore);
    store.error('Could not save.');
    store.success('Saved.');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(textOf(element.querySelector('[role="alert"]')!)).toBe(
      'Could not save. Dismiss message',
    );
    expect(textOf(element.querySelector('[role="status"]')!)).toBe('Saved. Dismiss message');
    expect(await axeViolations(element)).toEqual([]);
  });

  // Errors and the other messages are in different lists, each with its own button.
  it.each(['error', 'success'] as const)(
    'closes the %s message with Dismiss, and moves the focus to the page',
    async (kind) => {
      // focusMain() looks for the <main> of the app shell, which is not part of this test.
      const main = document.createElement('main');
      main.id = 'main';
      main.tabIndex = -1;
      document.body.append(main);
      const fixture = TestBed.createComponent(ToastList);
      const store = TestBed.inject(NotificationStore);
      store[kind]('A message');
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;

      buttonOf(element, 'Dismiss message').click();
      await fixture.whenStable();
      expect(store.toasts()).toEqual([]);
      expect(document.activeElement).toBe(main);
    },
  );
});
