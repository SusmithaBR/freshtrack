import { CATEGORIES } from '../utils/constants.js';

export const TABS = [
  { value: 'active', label: 'In stock' },
  { value: 'soon', label: 'Use soon' },
  { value: 'expired', label: 'Expired' },
  { value: 'history', label: 'History' },
];

export function Filters({ tab, onTab, search, onSearch, category, onCategory, counts }) {
  return (
    <div className="filters">
      <div className="tabs" role="tablist" aria-label="Item views">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            className={`tab ${tab === t.value ? 'tab--active' : ''}`}
            onClick={() => onTab(t.value)}
          >
            {t.label}
            {counts?.[t.value] > 0 && <span className={`tab__count tab__count--${t.value}`}>{counts[t.value]}</span>}
          </button>
        ))}
      </div>

      <div className="filters__row">
        <input
          type="search"
          className="input input--search"
          placeholder="Search items"
          aria-label="Search items by name"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
        <select
          className="input input--compact"
          aria-label="Filter by category"
          value={category}
          onChange={(e) => onCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
