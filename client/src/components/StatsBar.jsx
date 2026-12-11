import { SOON_DAYS } from '../utils/constants.js';

function Stat({ label, value, tone, sub }) {
  return (
    <div className={`stat stat--${tone}`}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
      {sub && <span className="stat__sub">{sub}</span>}
    </div>
  );
}

export function StatsBar({ stats }) {
  if (!stats) return <div className="stats stats--loading" aria-hidden="true" />;

  return (
    <section className="stats" aria-label="Pantry summary">
      <Stat label="In stock" value={stats.active} tone="neutral" />
      <Stat label={`Use within ${SOON_DAYS} days`} value={stats.expiringSoon} tone="soon" />
      <Stat label="Past their date" value={stats.expired} tone="expired" />
      <Stat
        label="Waste rate"
        value={stats.wasteRate === null ? 'n/a' : `${stats.wasteRate}%`}
        tone="fresh"
        sub={`${stats.used} used, ${stats.discarded} tossed`}
      />
    </section>
  );
}
