import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchCatalog, fetchFilterOptions, type CatalogFilters, type CatalogItem, type ItemStatus } from '../api/items';
import { useAuth } from '../auth/AuthContext';
import StatusBadge, { statusLabel } from '../components/StatusBadge';

// F-03 Equipment Catalog (contract docs/sprints/sprint-1/F-03-catalog.md).
// Borrowers can request Available items; other statuses show a disabled button.
// Custodians see the catalog without Request controls. The server enforces all rules.

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'loaded'; items: CatalogItem[]; total: number; page: number; pageSize: number };

const FILTERS: Array<{ value: ItemStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'ON_LOAN', label: 'On Loan' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
];

function RequestControl({ item }: { item: CatalogItem }) {
  const label = `Request ${item.assetTag}`;
  if (item.status === 'AVAILABLE') {
    return (
      <Link to={`/catalog/${item.id}/request`} className="btn btn-sm btn-primary" aria-label={label}>
        Request
      </Link>
    );
  }
  return (
    <button type="button" className="btn btn-sm btn-outline-secondary" disabled aria-label={label} title={statusLabel(item.status)}>
      Request
    </button>
  );
}

export default function CatalogPage() {
  const { user } = useAuth();
  const isBorrower = user?.role === 'BORROWER';
  // F-11: the filters live in the URL query, so Back and a reload keep them.
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? '') as ItemStatus | '';
  const q = params.get('q') ?? '';
  const categoryId = params.get('categoryId') ?? '';
  const locationId = params.get('locationId') ?? '';
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
  const [text, setText] = useState(q);
  const [options, setOptions] = useState<Awaited<ReturnType<typeof fetchFilterOptions>>>({ locations: [], categories: [] });
  const [state, setState] = useState<State>({ kind: 'loading' });

  const setFilter = useCallback(
    (key: string, value: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          if (key !== 'page') next.delete('page'); // a new filter starts on page 1
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const load = useCallback(async (filters: CatalogFilters) => {
    setState({ kind: 'loading' });
    try {
      const res = await fetchCatalog(filters);
      setState({ kind: 'loaded', ...res });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : 'An unexpected error occurred.' });
    }
  }, []);

  useEffect(() => {
    void fetchFilterOptions().then(setOptions);
  }, []);

  // 300 ms after typing stops, the search text goes into the URL (and triggers the load below).
  useEffect(() => {
    if (text.trim() === q) return;
    const timer = setTimeout(() => setFilter('q', text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text, q, setFilter]);

  useEffect(() => {
    void load({ status, q, categoryId, locationId, page });
  }, [load, status, q, categoryId, locationId, page]);

  const searching = Boolean(q || categoryId || locationId);
  const clearFilters = () => {
    setText('');
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div data-testid="page-catalog">
      <h1 className="h3 mb-1">Catalog</h1>
      <p className="text-secondary mb-3">Find equipment by name or asset tag and narrow the list with the filters.</p>

      <div className="row g-2 align-items-end mb-3 catalog-filters">
        <div className="col-12 col-lg-4">
          <label htmlFor="catalog-search" className="form-label mb-1 small">
            Search
          </label>
          <input
            id="catalog-search"
            type="search"
            className="form-control form-control-sm"
            placeholder="Name or asset tag"
            maxLength={50}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="col-6 col-lg-2">
          <label htmlFor="category-filter" className="form-label mb-1 small">
            Category
          </label>
          <select id="category-filter" className="form-select form-select-sm" value={categoryId} onChange={(e) => setFilter('categoryId', e.target.value)}>
            <option value="">All</option>
            {options.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-6 col-lg-2">
          <label htmlFor="location-filter" className="form-label mb-1 small">
            Location
          </label>
          <select id="location-filter" className="form-select form-select-sm" value={locationId} onChange={(e) => setFilter('locationId', e.target.value)}>
            <option value="">All</option>
            {options.locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-6 col-lg-2">
          <label htmlFor="status-filter" className="form-label mb-1 small">
            Status
          </label>
          <select
            id="status-filter"
            className="form-select form-select-sm"
            value={status}
            onChange={(e) => setFilter('status', e.target.value)}
          >
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-6 col-lg-2">
          <button type="button" className="btn btn-outline-secondary btn-sm w-100" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      </div>

      {state.kind === 'loaded' && state.total > 0 && (
        <p className="small text-secondary mb-2" aria-live="polite">
          Showing {(state.page - 1) * state.pageSize + 1}–{(state.page - 1) * state.pageSize + state.items.length} of {state.total}
        </p>
      )}

      {state.kind === 'loading' && (
        <div className="d-flex align-items-center gap-2 py-4" role="status">
          <span className="spinner-border spinner-border-sm" aria-hidden="true" />
          <span>Loading catalog…</span>
        </div>
      )}

      {state.kind === 'error' && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
          <span>{state.message}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => void load({ status, q, categoryId, locationId, page })}>
            Retry
          </button>
        </div>
      )}

      {state.kind === 'loaded' && state.items.length === 0 && (
        <p className="text-secondary py-4">{searching ? 'No items match your search.' : 'No items match this filter.'}</p>
      )}

      {state.kind === 'loaded' && state.items.length > 0 && (
        <div className="catalog-list">
          <div className="catalog-head text-secondary small fw-semibold border-bottom pb-2">
            <span className="catalog-tag">Asset tag</span>
            <span className="catalog-name">Item</span>
            <span className="catalog-cat">Category</span>
            <span className="catalog-loc">Location</span>
            <span className="catalog-status">Status</span>
            {isBorrower && <span className="catalog-action visually-hidden">Action</span>}
          </div>
          {state.items.map((item) => (
            <div key={item.id} data-testid="catalog-item" className="catalog-row border-bottom py-2">
              <span className="catalog-tag fw-semibold font-monospace">{item.assetTag}</span>
              <span className="catalog-name">{item.name}</span>
              <span className="catalog-cat text-secondary">{item.category.name}</span>
              <span className="catalog-loc text-secondary">{item.location.name}</span>
              <span className="catalog-status">
                <StatusBadge status={item.status} />
              </span>
              {isBorrower && (
                <span className="catalog-action">
                  <RequestControl item={item} />
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {state.kind === 'loaded' && state.total > state.pageSize && (
        <nav className="d-flex justify-content-between align-items-center mt-3" aria-label="Catalog pages">
          <button type="button" className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setFilter('page', String(page - 1))}>
            Previous
          </button>
          <span className="small text-secondary">
            Page {page} of {Math.ceil(state.total / state.pageSize)}
          </span>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            disabled={page * state.pageSize >= state.total}
            onClick={() => setFilter('page', String(page + 1))}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
