import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, apiFetch } from '../api/client';
import type { RequestStatus } from '../api/requests';
import { formatDateTime } from '../lib/format';
import { STATUS, type InvStatus } from './InventoryPage';
import { borrowingStatus } from './MyBorrowingPage';

// F-13 Item loan history (/custodian/items/:id/history): every request for one item, newest first,
// with the borrower, the outcome and the loan dates (FR-18, contract docs/sprints/sprint-3/F-13-item-history.md v0.2).
// Read-only: status changes stay on the Inventory page.

export interface HistoryEntry {
  id: number;
  status: RequestStatus;
  purpose: string;
  requestedDays: number;
  createdAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
  borrower: { name: string; email: string };
  loan: null | {
    checkedOutAt: string;
    dueAt: string;
    returnedAt: string | null;
    status: 'ACTIVE' | 'RETURNED';
    isOverdue: boolean;
  };
}

export interface ItemHistory {
  item: { id: number; assetTag: string; name: string; status: InvStatus };
  requests: HistoryEntry[];
}

const when = (iso: string) => formatDateTime(iso).replace(',', '');

// The dot on the timeline uses the same colour as the outcome badge.
const DOT: Record<string, string> = {
  'text-bg-warning': 'bg-warning',
  'text-bg-primary': 'bg-primary',
  'text-bg-danger': 'bg-danger',
  'text-bg-secondary': 'bg-secondary',
};

function Dates({ r }: { r: HistoryEntry }) {
  const parts: string[] = [`Requested ${when(r.createdAt)} for ${r.requestedDays} day${r.requestedDays === 1 ? '' : 's'}`];
  if (r.loan) {
    parts.push(`Checked out ${when(r.loan.checkedOutAt)}`);
    parts.push(r.loan.returnedAt ? `Returned ${when(r.loan.returnedAt)}` : `Due ${when(r.loan.dueAt)}`);
  } else if (r.decidedAt && r.status === 'REJECTED') {
    parts.push(`Rejected ${when(r.decidedAt)}`);
  } else if (r.decidedAt && r.status === 'CANCELLED') {
    parts.push(`Cancelled ${when(r.decidedAt)}`);
  }
  return (
    <div className="history-dates small text-secondary">
      {parts.map((p) => (
        <span key={p}>{p}</span>
      ))}
    </div>
  );
}

export default function ItemHistoryPage() {
  const { id } = useParams();
  const [data, setData] = useState<ItemHistory | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      setData(await apiFetch<ItemHistory>(`/api/custodian/items/${encodeURIComponent(id ?? '')}/history`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot reach the server. Try again.');
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const itemStatus = data ? STATUS[data.item.status] : null;

  return (
    <div data-testid="page-item-history">
      <Link to="/custodian/inventory" className="link-secondary small text-decoration-none">
        ← Back to inventory
      </Link>

      {error && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center mt-3" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}
      {!error && !data && (
        <p role="status" className="mt-3">
          Loading history…
        </p>
      )}

      {data && (
        <>
          <div className="d-flex flex-wrap align-items-center gap-2 mt-2 mb-1">
            <h1 className="h3 mb-0">
              <span className="font-monospace">{data.item.assetTag}</span> · {data.item.name}
            </h1>
            {itemStatus && <span className={`badge status-badge ${itemStatus.className}`}>{itemStatus.label}</span>}
          </div>
          <p className="text-secondary mb-3">
            Loan history, newest first · {data.requests.length} request{data.requests.length === 1 ? '' : 's'}
          </p>

          {data.requests.length === 0 ? (
            <div className="card p-4 text-center text-secondary">This item has not been requested yet.</div>
          ) : (
            <ol className="history-timeline card list-unstyled" aria-label="Request history">
              {data.requests.map((r) => {
                const status = borrowingStatus(r);
                return (
                  <li key={r.id} className="history-entry">
                    <span className={`history-dot ${DOT[status.className] ?? 'bg-dark'}`} aria-hidden="true" />
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span data-testid="history-status" className={`badge status-badge ${status.className}`}>
                        {status.label}
                      </span>
                      {r.loan?.isOverdue && <span className="badge text-bg-danger">Overdue</span>}
                      <span className="fw-semibold">{r.borrower.name}</span>
                      <span className="text-secondary small">{r.borrower.email}</span>
                    </div>
                    <p className="mb-1 mt-1">{r.purpose}</p>
                    {r.status === 'REJECTED' && r.decisionNote && (
                      <p className="mb-1 small text-danger-emphasis">Reason: {r.decisionNote}</p>
                    )}
                    <Dates r={r} />
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
