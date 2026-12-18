import { TestBed } from '@angular/core/testing';
import { NotificationStore } from './notification.store';

describe('NotificationStore', () => {
  let store: NotificationStore;
  const messages = () => store.toasts().map((toast) => toast.message);

  beforeEach(() => {
    vi.useFakeTimers();
    store = TestBed.inject(NotificationStore);
  });
  afterEach(() => vi.useRealTimers());

  it('closes the messages that are not errors by themselves, after a few seconds', () => {
    store.success('Saved');
    store.info('Log in again');
    vi.advanceTimersByTime(3499);
    expect(messages()).toEqual(['Saved', 'Log in again']);
    vi.advanceTimersByTime(1);
    expect(messages()).toEqual(['Log in again']);
    vi.advanceTimersByTime(500);
    expect(messages()).toEqual([]);
  });

  it('keeps an error until the user dismisses it', () => {
    store.error('Failed');
    vi.advanceTimersByTime(60_000);
    expect(messages()).toEqual(['Failed']);
    store.dismiss(store.toasts()[0].id);
    expect(messages()).toEqual([]);
  });

  it('does not show the same message twice', () => {
    store.error('No internet');
    store.error('Other');
    store.error('No internet');
    expect(messages()).toEqual(['Other', 'No internet']);
  });
});
