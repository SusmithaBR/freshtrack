import { describe, expect, it } from 'vitest';
import { addDaysTo, daysUntil, describeExpiry, expiryState, todayLocal } from './dates.js';

describe('date helpers', () => {
  it('formats the local date, not the UTC one', () => {
    // 23:30 local time on 10 Dec must still be the 10th, whatever the UTC date is.
    expect(todayLocal(new Date(2026, 11, 10, 23, 30))).toBe('2026-12-10');
  });

  it('counts whole days across month and DST boundaries', () => {
    expect(daysUntil('2026-12-10', '2026-12-10')).toBe(0);
    expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3);
    expect(daysUntil('2026-03-30', '2026-03-28')).toBe(2);
    expect(daysUntil('2026-12-08', '2026-12-10')).toBe(-2);
  });

  it('adds days to a date string', () => {
    expect(addDaysTo('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('classifies expiry state using the soon window', () => {
    expect(expiryState(-1)).toBe('expired');
    expect(expiryState(0)).toBe('soon');
    expect(expiryState(3)).toBe('soon');
    expect(expiryState(4)).toBe('fresh');
  });

  it('describes expiry in plain words', () => {
    expect(describeExpiry(0)).toBe('Expires today');
    expect(describeExpiry(1)).toBe('Expires tomorrow');
    expect(describeExpiry(-1)).toBe('Expired yesterday');
    expect(describeExpiry(-5)).toBe('Expired 5 days ago');
    expect(describeExpiry(9)).toBe('9 days left');
    expect(describeExpiry(21)).toBe('3 weeks left');
    expect(describeExpiry(180)).toBe('6 months left');
  });
});
