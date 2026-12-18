import {
  dateOfWeekday,
  isoWeekOf,
  isoWeekStart,
  weekdayIndex,
  weekRange,
  weeksInYear,
} from './iso-week';

const iso = (date: Date) => date.toISOString().slice(0, 10);

describe('ISO week helpers', () => {
  // Week 1 starts in December or in January, depending on the weekday of January 4th.
  it.each([
    [2024, 1, '2024-01-01'],
    [2025, 1, '2024-12-30'],
    [2026, 1, '2025-12-29'],
    [2026, 48, '2026-11-23'],
    [2027, 1, '2027-01-04'],
  ])('finds the Monday of week %i/%i: %s', (year, week, monday) => {
    expect(iso(isoWeekStart(year, week))).toBe(monday);
  });

  it('gives the first and the last day of a week', () => {
    const { start, end } = weekRange(2026, 1);
    expect([iso(start), iso(end)]).toEqual(['2025-12-29', '2026-01-04']);
  });

  it('assigns early January days to the previous ISO year when needed', () => {
    expect(isoWeekOf(new Date(2027, 0, 1))).toEqual({ year: 2026, week: 53 });
    expect(isoWeekOf(new Date(2024, 11, 30))).toEqual({ year: 2025, week: 1 });
    expect(isoWeekOf(new Date(2026, 10, 29))).toEqual({ year: 2026, week: 48 });
  });

  it('knows which years have 53 weeks', () => {
    expect(weeksInYear(2026)).toBe(53);
    expect(weeksInYear(2025)).toBe(52);
    expect(weeksInYear(2020)).toBe(53);
  });

  it('maps weekday names to dates and ignores custom names', () => {
    expect(weekdayIndex(' sunday ')).toBe(6);
    expect(iso(dateOfWeekday(2026, 48, 'Wednesday') as Date)).toBe('2026-11-25');
    expect(dateOfWeekday(2026, 48, 'Rest day')).toBeNull();
  });
});
