import { TestBed } from '@angular/core/testing';
import { GoalProgress, goalPercent } from './goal-progress';

describe('GoalProgress', () => {
  it('rounds the percentage, and gives 0 when there is no goal', () => {
    expect(goalPercent(50, 200)).toBe(25);
    expect(goalPercent(1, 3)).toBe(33);
    expect(goalPercent(10, 0)).toBe(0);
  });

  it('marks a nutrient over its goal and stops its bar at full width', async () => {
    const fixture = TestBed.createComponent(GoalProgress);
    fixture.componentRef.setInput('totals', { kcal: 2500, protein: 60, carbs: 0, fat: 0 });
    fixture.componentRef.setInput('goals', { kcal: 2000, protein: 120, carbs: 230, fat: 70 });
    await fixture.whenStable();
    const rows = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('li'));

    expect(rows[0].classList).toContain('over');
    expect(rows[0].querySelector('.value')?.textContent).toContain('2,500 / 2,000 kcal (125%)');
    expect(rows[0].querySelector<HTMLElement>('.fill')?.style.width).toBe('100%');
    expect(rows[1].classList).not.toContain('over');
    expect(rows[1].querySelector<HTMLElement>('.fill')?.style.width).toBe('50%');
    // The bars are a picture: the numbers are in the text.
    expect(rows[0].querySelector('.bar')?.getAttribute('aria-hidden')).toBe('true');
  });
});
