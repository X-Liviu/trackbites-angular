import { TestBed } from '@angular/core/testing';
import { axeViolations } from '../../../testing/axe';
import { buttonOf, fieldOf, nextTask, textOf, typeIn } from '../../../testing/dom';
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
    const field = (label: string) => fieldOf(element, label);
    const type = async (label: string, value: string) => {
      typeIn(field(label), value);
      await fixture.whenStable();
    };
    const submit = async () => {
      buttonOf(element, 'Save goals').click();
      await nextTask();
      await fixture.whenStable();
    };
    const hint = () => textOf(element.querySelector('.hint')!);
    const errors = () => Array.from(element.querySelectorAll('.errors li'), (li) => li.textContent);
    return { fixture, element, field, type, submit, hint, errors, save };
  }

  it('starts with the saved goals', async () => {
    const { field } = await setup({ kcal: 1800, protein: 100, carbs: 200, fat: 60 });
    expect(field('Energy (kcal)').value).toBe('1800');
    expect(field('Protein (g)').value).toBe('100');
    expect(field('Carbohydrates (g)').value).toBe('200');
    expect(field('Fat (g)').value).toBe('60');
  });

  it('says how the macros compare with the energy goal', async () => {
    const { type, hint } = await setup();
    // 120 × 4 + 230 × 4 + 70 × 9 = 2030
    expect(hint()).toBe('Your macros add up to 2,030 kcal (30 kcal above your energy goal).');
    await type('Energy (kcal)', '2100');
    expect(hint()).toBe('Your macros add up to 2,030 kcal (70 kcal below your energy goal).');
    await type('Energy (kcal)', '2030');
    expect(hint()).toBe('Your macros add up to 2,030 kcal');
    // An empty field counts 0: 230 × 4 + 70 × 9 = 1550.
    await type('Protein (g)', '');
    expect(hint()).toBe('Your macros add up to 1,550 kcal (480 kcal below your energy goal).');
  });

  it('saves valid goals', async () => {
    const { type, submit, save } = await setup();
    await type('Protein (g)', '150');
    await type('Fat (g)', '0');
    await submit();
    expect(save).toHaveBeenCalledWith({ kcal: 2000, protein: 150, carbs: 230, fat: 0 });
    expect(TestBed.inject(NotificationStore).toasts()[0]?.message).toBe('Goals saved.');
  });

  it('does not save empty, negative or too big goals', async () => {
    const { field, type, submit, errors, save } = await setup();
    await type('Energy (kcal)', '');
    await type('Protein (g)', '-1');
    await type('Fat (g)', '1001');
    await submit();
    expect(errors()).toEqual(['Enter a number.', 'Cannot be negative.', 'Use at most 1000.']);
    expect(document.activeElement).toBe(field('Energy (kcal)'));
    expect(save).not.toHaveBeenCalled();
  });

  it('does not save an energy goal above 10000 kcal', async () => {
    const { type, submit, errors, save } = await setup();
    await type('Energy (kcal)', '10001');
    await submit();
    expect(errors()).toEqual(['Use at most 10000.']);
    expect(save).not.toHaveBeenCalled();
  });

  it('fills in the suggested goals without saving them', async () => {
    const saved = { kcal: 1, protein: 1, carbs: 1, fat: 1 };
    const { field, element, fixture, save } = await setup(saved);
    buttonOf(element, 'Use suggested values').click();
    await fixture.whenStable();
    expect(field('Energy (kcal)').value).toBe('2000');
    expect(field('Fat (g)').value).toBe('70');
    expect(save).not.toHaveBeenCalled();
  });

  it('breaks no accessibility rule, with and without errors', async () => {
    const { element, type, submit } = await setup();
    expect(await axeViolations(element)).toEqual([]);
    await type('Energy (kcal)', '');
    await submit();
    expect(await axeViolations(element)).toEqual([]);
  });
});
