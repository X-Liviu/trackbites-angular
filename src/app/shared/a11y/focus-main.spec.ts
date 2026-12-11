import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NotificationStore } from '../../core/notifications/notification.store';
import { ToastList } from '../../layout/toast-list';
import { ErrorState } from '../ui/async-states';

@Component({
  imports: [ErrorState, ToastList],
  template: `
    <main id="main" tabindex="-1">
      @if (failed()) {
        <app-error-state message="Failed" (retry)="failed.set(false)" />
      }
    </main>
    <app-toast-list />
  `,
})
class TestPage {
  readonly failed = signal(true);

  constructor() {
    inject(NotificationStore).error('Oops');
  }
}

describe('focus when a button disappears', () => {
  it.each(['app-error-state button', 'app-toast-list button'])(
    'goes to the page content after pressing: %s',
    async (selector) => {
      const fixture = TestBed.createComponent(TestPage);
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const button = element.querySelector<HTMLButtonElement>(selector);
      button?.focus();
      button?.click();
      await fixture.whenStable();
      expect(element.querySelector(selector)).toBeNull();
      expect(document.activeElement?.id).toBe('main');
    },
  );
});
