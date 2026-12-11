import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, parseDateOnly, todayUTC } from '../src/utils/dates.js';

describe('date helpers', () => {
  it('parses real dates to UTC midnight', () => {
    expect(parseDateOnly('2026-12-10').toISOString()).toBe('2026-12-10T00:00:00.000Z');
    expect(parseDateOnly('2028-02-29')).not.toBeNull(); // leap year
  });

  it('rejects impossible or badly formatted dates', () => {
    for (const bad of ['2026-02-29', '2026-13-01', '2026-1-1', '10/12/2026', '', null, 20261210]) {
      expect(parseDateOnly(bad)).toBeNull();
    }
  });

  it('works out today and day differences in UTC', () => {
    const now = new Date('2026-12-10T23:30:00.000Z');
    expect(todayUTC(now).toISOString()).toBe('2026-12-10T00:00:00.000Z');
    expect(daysBetween(todayUTC(now), addDays(todayUTC(now), 3))).toBe(3);
  });
});
