import { useCallback, useEffect, useRef, useState } from 'react';
import { itemsApi } from '../api/items.js';
import { SOON_DAYS } from '../utils/constants.js';
import { todayLocal } from '../utils/dates.js';

// Each dashboard tab maps to a query the API understands.
const TAB_QUERIES = {
  active: { status: 'active', sort: 'expiresOn' },
  soon: { view: 'expiring', sort: 'expiresOn' },
  expired: { view: 'expired', sort: 'expiresOn' },
  history: { status: 'closed', sort: '-closedAt' },
};

/**
 * Loads the item list for the current filters plus the summary stats, and exposes a
 * reload function for after mutations. Older responses are ignored if a newer request
 * has started, so fast typing in the search box can't show stale results.
 */
export function usePantry({ tab, search, category }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    const today = todayLocal();
    setLoading(true);
    try {
      const [list, summary] = await Promise.all([
        itemsApi.list({ ...TAB_QUERIES[tab], q: search, category, today, days: SOON_DAYS, limit: 100 }),
        itemsApi.stats({ today, days: SOON_DAYS }),
      ]);
      if (id !== requestId.current) return;
      setItems(list.items);
      setTotal(list.total);
      setStats(summary.stats);
      setError(null);
    } catch (err) {
      if (id === requestId.current) setError(err);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [tab, search, category]);

  useEffect(() => {
    load();
  }, [load]);

  return { items, total, stats, loading, error, reload: load };
}
