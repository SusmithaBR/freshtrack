import { useState } from 'react';
import { itemsApi } from '../api/items.js';
import { Filters, TABS } from '../components/Filters.jsx';
import { ItemCard } from '../components/ItemCard.jsx';
import { ItemForm } from '../components/ItemForm.jsx';
import { Logo } from '../components/Logo.jsx';
import { Modal } from '../components/Modal.jsx';
import { StatsBar } from '../components/StatsBar.jsx';
import { useAuth } from '../context/auth-context.js';
import { useToast } from '../context/toast-context.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { usePantry } from '../hooks/usePantry.js';
import { SOON_DAYS } from '../utils/constants.js';

const EMPTY_TEXT = {
  active: 'Nothing in stock yet. Add your first item to get started.',
  soon: `Nothing expires in the next ${SOON_DAYS} days. Nice.`,
  expired: 'Nothing past its date. Keep it up.',
  history: 'Items you mark as used or tossed will show up here.',
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('active');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const debouncedSearch = useDebouncedValue(search.trim());

  const { items, stats, loading, error, reload } = usePantry({ tab, search: debouncedSearch, category });

  // Runs a change against one item, then refreshes the list and the stats.
  async function mutate(id, action, successMessage, undo) {
    setBusyId(id);
    try {
      await action();
      await reload();
      if (successMessage) toast.success(successMessage, undo ? { action: { label: 'Undo', onClick: undo } } : {});
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const setStatus = (item, status, message) =>
    mutate(item.id, () => itemsApi.update(item.id, { status }), message, () =>
      mutate(item.id, () => itemsApi.update(item.id, { status: item.status })),
    );

  async function handleCreate(body) {
    const { item } = await itemsApi.create(body);
    toast.success(`Added ${item.name}`);
    await reload();
  }

  async function handleEdit(body) {
    await itemsApi.update(editing.id, body);
    setEditing(null);
    toast.success('Changes saved');
    await reload();
  }

  function handleDelete(item) {
    if (!window.confirm(`Delete "${item.name}" for good? This can't be undone.`)) return;
    mutate(item.id, () => itemsApi.remove(item.id), `Deleted ${item.name}`);
  }

  const counts = stats && {
    active: stats.active,
    soon: stats.expiringSoon,
    expired: stats.expired,
    history: stats.used + stats.discarded,
  };

  function summaryText() {
    if (!stats) return null;
    if (stats.active === 0) return 'Your pantry list is empty. Add what you have to start tracking it.';
    if (stats.expiringSoon + stats.expired === 0) return 'Everything in stock is good for now.';
    const expired = stats.expired ? `, ${stats.expired} already past its date` : '';
    return `${stats.expiringSoon} to use in the next ${SOON_DAYS} days${expired}.`;
  }
  const summary = summaryText();

  return (
    <div className="app">
      <header className="topbar">
        <Logo />
        <div className="topbar__user">
          <span className="topbar__name">{user.name}</span>
          <button type="button" className="btn btn--ghost btn--small" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className="dashboard">
        <section className="hero">
          <h1>
            {greeting()}, {user.name.split(' ')[0]}.
          </h1>
          <p className="hero__summary">{summary ?? ' '}</p>
        </section>

        <StatsBar stats={stats} />

        <div className="layout">
          <aside className="panel panel--form" aria-labelledby="add-heading">
            <h2 id="add-heading">Add an item</h2>
            <ItemForm onSubmit={handleCreate} />
          </aside>

          <section className="panel panel--list" aria-label="Your items">
            <Filters
              tab={tab}
              onTab={setTab}
              search={search}
              onSearch={setSearch}
              category={category}
              onCategory={setCategory}
              counts={counts}
            />

            {error ? (
              <div className="state state--error" role="alert">
                <p>{error.message}</p>
                <button type="button" className="btn btn--ghost btn--small" onClick={reload}>
                  Try again
                </button>
              </div>
            ) : items.length === 0 && !loading ? (
              <p className="state">
                {debouncedSearch || category ? 'No items match these filters.' : EMPTY_TEXT[tab]}
              </p>
            ) : (
              <ul className={`items ${loading ? 'items--loading' : ''}`} aria-label={TABS.find((t) => t.value === tab).label}>
                {items.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    busy={busyId === item.id}
                    onUse={() => setStatus(item, 'used', `Marked ${item.name} as used`)}
                    onDiscard={() => setStatus(item, 'discarded', `Marked ${item.name} as tossed`)}
                    onRestore={() => setStatus(item, 'active', `${item.name} is back in stock`)}
                    onEdit={() => setEditing(item)}
                    onDelete={() => handleDelete(item)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      <Modal title={editing ? `Edit ${editing.name}` : ''} open={Boolean(editing)} onClose={() => setEditing(null)}>
        {editing && (
          <ItemForm
            key={editing.id}
            initial={editing}
            onSubmit={handleEdit}
            onCancel={() => setEditing(null)}
            submitLabel="Save changes"
          />
        )}
      </Modal>
    </div>
  );
}
