import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { buttonOf, fieldOf, nextTask, typeIn } from '../../../../testing/dom';
import { EMPTY_FACTS } from '../../../domain/nutrition';
import { FoodForm, FoodFormValue } from './food-form';

describe('FoodForm', () => {
  async function setup(saveAction: (value: FoodFormValue) => Promise<void>) {
    const fixture = TestBed.createComponent(FoodForm);
    fixture.componentRef.setInput('saveAction', saveAction);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    const type = async (label: string, value: string) => {
      const input = fieldOf(element, label);
      typeIn(input, value);
      input.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
    };
    const submit = async () => {
      buttonOf(element, 'Save food').click();
      await nextTask();
      await fixture.whenStable();
    };
    return { fixture, element, type, submit };
  }

  it('sends numbers (not strings) for the nutrition facts', async () => {
    const saveAction = vi.fn().mockResolvedValue(undefined);
    const { type, submit } = await setup(saveAction);

    await type('Name', 'Rolled oats');
    await type('Energy (kcal)', '370');
    await type('Carbohydrates (g)', '60');
    await type('of which sugars (g)', '1');
    await submit();

    expect(saveAction).toHaveBeenCalledTimes(1);
    expect(saveAction).toHaveBeenCalledWith({
      name: 'Rolled oats',
      // What the user leaves alone is sent as 0.
      nutritionFacts: {
        kcal100G: 370,
        proteinG: 0,
        carbsG: 60,
        sugarG: 1,
        fatG: 0,
        saturatedFatG: 0,
        fiberG: 0,
        saltG: 0,
      },
    });
  });

  it('blocks the save when sugars exceed carbohydrates', async () => {
    const saveAction = vi.fn().mockResolvedValue(undefined);
    const { element, type, submit } = await setup(saveAction);

    await type('Name', 'Candy');
    await type('Carbohydrates (g)', '10');
    await type('of which sugars (g)', '20');
    await submit();

    expect(saveAction).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Sugars cannot exceed carbohydrates.');
  });

  it('shows the server message when the save fails, and can be sent again', async () => {
    const saveAction = vi
      .fn()
      .mockRejectedValueOnce(
        new HttpErrorResponse({ status: 400, error: { error: ['The name is already taken'] } }),
      )
      .mockResolvedValue(undefined);
    const { element, type, submit } = await setup(saveAction);

    await type('Name', 'Rice');
    await submit();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'The name is already taken',
    );

    await submit();
    expect(saveAction).toHaveBeenCalledTimes(2);
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('keeps the typed values when the edited food changes during a save', async () => {
    const { fixture, element, type } = await setup(vi.fn());
    const food = { id: '1', name: 'Oats', nutritionFacts: EMPTY_FACTS };
    fixture.componentRef.setInput('food', food);
    await fixture.whenStable();

    await type('Energy (kcal)', '370');
    await type('Protein (g)', '13');
    // The API saved the energy; the protein request is still pending.
    fixture.componentRef.setInput('food', {
      ...food,
      nutritionFacts: { ...EMPTY_FACTS, kcal100G: 370 },
    });
    await fixture.whenStable();

    const values = Array.from(element.querySelectorAll('input'), (input) => input.value);
    expect(values.slice(0, 2)).toEqual(['370', '13']);
  });

  it.each([
    ['of which saturated (g)', '5', 'Saturated fat cannot exceed fat.'],
    ['Protein (g)', '-1', 'Cannot be negative.'],
    ['Protein (g)', '101', 'Cannot exceed 100 g.'],
    ['Energy (kcal)', '901', 'Cannot exceed 900 kcal.'],
    ['Name', 'Jamón', 'Use letters without accents'],
    ['Name', '', 'Name is required.'],
    ['Name', 'A', 'Use at least 2 characters.'],
    ['Name', 'x'.repeat(31), 'Use at most 30 characters.'],
    ['Energy (kcal)', '', 'Enter a number (0 if none).'],
  ])('refuses %s = %s', async (label, value, message) => {
    const saveAction = vi.fn().mockResolvedValue(undefined);
    const { element, type, submit } = await setup(saveAction);
    await type('Name', 'Food');
    await type(label, value);
    await submit();
    expect(saveAction).not.toHaveBeenCalled();
    expect(element.textContent).toContain(message);
  });

  it.each([2, 30])('saves a name of %i characters, the limit', async (length) => {
    const saveAction = vi.fn().mockResolvedValue(undefined);
    const { type, submit } = await setup(saveAction);
    await type('Name', 'x'.repeat(length));
    await submit();
    expect((saveAction.mock.calls[0][0] as FoodFormValue).name).toBe('x'.repeat(length));
  });

  it('removes extra spaces from the name', async () => {
    const saveAction = vi.fn().mockResolvedValue(undefined);
    const { type, submit } = await setup(saveAction);
    await type('Name', ' Brown   rice ');
    await submit();
    expect((saveAction.mock.calls[0][0] as FoodFormValue).name).toBe('Brown rice');
  });

  it('is ready for another food after adding one', async () => {
    const { element, type, submit } = await setup(vi.fn().mockResolvedValue(undefined));
    await type('Name', 'Rice');
    await type('Energy (kcal)', '350');
    await submit();
    const values = Array.from(element.querySelectorAll('input'), (input) => input.value);
    expect(values.slice(0, 2)).toEqual(['', '0']);
    // Empty, but without errors: the user has not touched it yet.
    expect(element.querySelector('.errors li')).toBeNull();
  });
});
