import { CATEGORIES, LOCATIONS, labelFor } from '../utils/constants.js';
import { daysUntil, describeExpiry, expiryState, formatDate } from '../utils/dates.js';

const STATUS_LABEL = { used: 'Used', discarded: 'Tossed' };

export function ItemCard({ item, busy, onUse, onDiscard, onRestore, onEdit, onDelete }) {
  const days = daysUntil(item.expiresOn);
  const closed = item.status !== 'active';
  const state = closed ? item.status : expiryState(days);

  return (
    <li className={`item item--${state}`} aria-busy={busy}>
      <div className="item__main">
        <div className="item__title">
          <h3>{item.name}</h3>
          <span className="item__qty">
            {item.quantity} {item.unit}
          </span>
        </div>
        <p className="item__meta">
          {labelFor(CATEGORIES, item.category)} · {labelFor(LOCATIONS, item.location)} · {formatDate(item.expiresOn)}
        </p>
        {item.notes && <p className="item__notes">{item.notes}</p>}
      </div>

      <span className={`badge badge--${state}`}>{closed ? STATUS_LABEL[item.status] : describeExpiry(days)}</span>

      <div className="item__actions">
        {closed ? (
          <button type="button" className="btn btn--small btn--ghost" onClick={onRestore} disabled={busy}>
            Put back
          </button>
        ) : (
          <>
            <button type="button" className="btn btn--small btn--use" onClick={onUse} disabled={busy}>
              Used it
            </button>
            <button type="button" className="btn btn--small btn--toss" onClick={onDiscard} disabled={busy}>
              Tossed
            </button>
            <button type="button" className="btn btn--small btn--ghost" onClick={onEdit} disabled={busy}>
              Edit
            </button>
          </>
        )}
        <button
          type="button"
          className="btn btn--small btn--icon"
          onClick={onDelete}
          disabled={busy}
          aria-label={`Delete ${item.name}`}
          title="Delete"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </li>
  );
}
