import { SOON_DAYS } from './constants.js';

const DAY_MS = 86400000;

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
export function todayLocal(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toUTCDay(dateOnly) {
  const [y, m, d] = dateOnly.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from `today` until `dateOnly`. Negative means it has passed. */
export function daysUntil(dateOnly, today = todayLocal()) {
  return Math.round((toUTCDay(dateOnly) - toUTCDay(today)) / DAY_MS);
}

export function addDaysTo(dateOnly, days) {
  return new Date(toUTCDay(dateOnly) + days * DAY_MS).toISOString().slice(0, 10);
}

/** "expired" | "soon" | "fresh" */
export function expiryState(days, soonDays = SOON_DAYS) {
  if (days < 0) return 'expired';
  if (days <= soonDays) return 'soon';
  return 'fresh';
}

export function describeExpiry(days) {
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires tomorrow';
  if (days === -1) return 'Expired yesterday';
  if (days < 0) return `Expired ${-days} days ago`;
  if (days < 14) return `${days} days left`;
  if (days < 60) return `${Math.round(days / 7)} weeks left`;
  return `${Math.round(days / 30)} months left`;
}

export function formatDate(dateOnly) {
  return new Date(toUTCDay(dateOnly)).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
