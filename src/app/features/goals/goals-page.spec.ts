import { TestBed } from '@angular/core/testing';
import { NotificationStore } from '../../core/notifications/notification.store';
import { DEFAULT_GOALS, Goals, GoalsStore } from './data/goals.store';
import { GoalsPage } from './goals-page';

describe('GoalsPage', () => {
  async function setup(saved: Goals = DEFAULT_GOALS) {
    const save = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: GoalsStore, useValue: { goals: () => saved, save } }],
    });
    const fixture = TestBed.createComponent(GoalsPage);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const input = (key: keyof Goals) => element.querySelector<HTMLInputElement>(`#goal-${key}`)!;
    const type = async (key: keyof Goals, value: string) => {
      input(key).value = value;
      input(key).dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const submit = async () => {
      element.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    };
    const text = (selector: string) =>
      element.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
    const errors = () => Array.from(element.querySelectorAll('.errors li'), (li) => li.textContent);
    return { fixture, element, input, type, submit, text, errors, save };
  }

  it('starts with the saved goals', async () => {
    const { input } = await setup({ kcal: 1800, protein: 100, carbs: 200, fat: 60 });
    expect(input('kcal').value).toBe('1800');
    expect(input('fat').value).toBe('60');
  });

  it('says how the macros compare with the energy goal', async () => {
    const { type, text } = await setup();
    // 120 × 4 + 230 × 4 + 70 × 9 = 2030
    expect(text('.hint')).toBe(
      'Your macros add up to 2,030 kcal (30 kcal above your energy goal).',
    );
    await type('kcal', '2100');
    expect(text('.hint')).toBe(
      'Your macros add up to 2,030 kcal (70 kcal below your energy goal).',
    );
    await type('kcal', '2030');
    expect(text('.hint')).toBe('Your macros add up to 2,030 kcal');
  });

  it('saves valid goals', async () => {
    const { type, submit, save } = await setup();
    await type('protein', '150');
    await submit();
    expect(save).toHaveBeenCalledWith({ ...DEFAULT_GOALS, protein: 150 });
    expect(TestBed.inject(NotificationStore).toasts()[0]?.message).toBe('Goals saved.');
  });

  it('does not save empty, negative or too big goals', async () => {
    const { type, submit, errors, save } = await setup();
    await type('kcal', '');
    await type('protein', '-1');
    await type('fat', '1001');
    await submit();
    expect(errors()).toEqual(['Enter a number.', 'Cannot be negative.', 'Use at most 1000.']);
    expect(document.activeElement?.id).toBe('goal-kcal');
    expect(save).not.toHaveBeenCalled();
  });

  it('fills in the suggested goals without saving them', async () => {
    const { input, element, fixture, save } = await setup({
      kcal: 1,
      protein: 1,
      carbs: 1,
      fat: 1,
    });
    Array.from(element.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('suggested'))
      ?.click();
    await fixture.whenStable();
    expect(input('kcal').value).toBe('2000');
    expect(save).not.toHaveBeenCalled();
  });
});
