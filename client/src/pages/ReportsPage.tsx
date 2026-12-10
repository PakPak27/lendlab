import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '../api/client';
import { formatDateTime } from '../lib/format';

// F-12 Inventory and loan reports (/custodian/reports): item counts by status for the custodian's locations,
// and a loan report for a date range (FR-16, FR-17, contract docs/sprints/sprint-3/F-12-reports.md). Read-only.

type CountStatus = 'AVAILABLE' | 'RESERVED' | 'ON_LOAN' | 'MAINTENANCE' | 'RETIRED';

export interface InventoryReport {
  locations: Array<{ id: number; code: string; name: string; counts: Record<CountStatus, number>; total: number }>;
}

export interface ReportLoan {
  id: number;
  item: { assetTag: string; name: string };
  borrower: { name: string };
  checkedOutAt: string;
  dueAt: string;
  returnedAt: string | null;
}

interface LoanList {
  count: number;
  loans: ReportLoan[];
}

export interface LoanReport {
  from: string;
  to: string;
  created: LoanList;
  returned: LoanList;
  overdue: LoanList;
}

const COLUMNS: Array<{ status: CountStatus; label: string }> = [
  { status: 'AVAILABLE', label: 'Available' },
  { status: 'RESERVED', label: 'Reserved' },
  { status: 'ON_LOAN', label: 'On loan' },
  { status: 'MAINTENANCE', label: 'Maintenance' },
  { status: 'RETIRED', label: 'Retired' },
];

const when = (iso: string) => formatDateTime(iso).replace(',', '');
const errorText = (err: unknown) =>
  err instanceof ApiError ? (err.details?.[0]?.message ?? err.message) : 'Cannot reach the server. Try again.';

// Today in Bangkok as YYYY-MM-DD (en-CA formats dates that way), and the same date n days earlier.
const bangkokToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
const daysBefore = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10);
};

function LoanTable({ title, list, empty }: { title: string; list: LoanList; empty: string }) {
  const headingId = useId();
  const heading = `${title} (${list.count})`;
  return (
    <section className="mb-4">
      <h2 id={headingId} className="h5 mb-2">
        {heading}
      </h2>
      {list.loans.length === 0 ? (
        <p className="text-secondary">{empty}</p>
      ) : (
        <div className="table-responsive">
          <table className="table align-middle table-cards" aria-labelledby={headingId}>
            <thead>
              <tr>
                <th>Asset tag</th>
                <th>Item</th>
                <th>Borrower</th>
                <th>Checked out</th>
                <th>Due</th>
                <th>Returned</th>
              </tr>
            </thead>
            <tbody>
              {list.loans.map((l) => (
                <tr key={l.id}>
                  <td data-label="Asset tag" className="font-monospace fw-semibold">
                    {l.item.assetTag}
                  </td>
                  <td data-label="Item">{l.item.name}</td>
                  <td data-label="Borrower">{l.borrower.name}</td>
                  <td data-label="Checked out">{when(l.checkedOutAt)}</td>
                  <td data-label="Due">{when(l.dueAt)}</td>
                  <td data-label="Returned">{l.returnedAt ? when(l.returnedAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function ReportsPage() {
  const [inventory, setInventory] = useState<InventoryReport | null>(null);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [to, setTo] = useState(bangkokToday);
  const [from, setFrom] = useState(() => daysBefore(bangkokToday(), 30));
  const [report, setReport] = useState<LoanReport | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadInventory = useCallback(async () => {
    setInventoryError(null);
    try {
      setInventory(await apiFetch<InventoryReport>('/api/custodian/reports/inventory'));
    } catch (err) {
      setInventoryError(errorText(err));
    }
  }, []);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  async function showReport(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setReportError(null);
    setReport(null);
    try {
      const query = new URLSearchParams({ from, to }).toString();
      setReport(await apiFetch<LoanReport>(`/api/custodian/reports/loans?${query}`));
    } catch (err) {
      setReportError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div data-testid="page-custodian-reports">
      <h1 className="h3 mb-1">Reports</h1>
      <p className="text-secondary mb-3">Item counts and loans for your locations.</p>

      <section className="mb-4">
        <h2 className="h5 mb-2">Inventory by location</h2>
        {inventoryError && (
          <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
            <span>{inventoryError}</span>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => void loadInventory()}>
              Retry
            </button>
          </div>
        )}
        {!inventoryError && !inventory && <p role="status">Loading inventory…</p>}
        {inventory && (
          <div className="table-responsive">
            <table className="table align-middle table-cards" aria-label="Inventory by location">
              <thead>
                <tr>
                  <th>Location</th>
                  {COLUMNS.map((c) => (
                    <th key={c.status} className="text-end">
                      {c.label}
                    </th>
                  ))}
                  <th className="text-end">Total</th>
                </tr>
              </thead>
              <tbody>
                {inventory.locations.map((loc) => (
                  <tr key={loc.id}>
                    <td data-label="Location">
                      <span className="font-monospace fw-semibold">{loc.code}</span> · <span>{loc.name}</span>
                    </td>
                    {COLUMNS.map((c) => (
                      <td key={c.status} data-label={c.label} className="text-end">
                        {loc.counts[c.status]}
                      </td>
                    ))}
                    <td data-label="Total" className="text-end fw-semibold">
                      {loc.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-4">
        <h2 className="h5 mb-2">Loan report</h2>
        <form className="card p-3 d-flex flex-row flex-wrap align-items-end gap-3" onSubmit={(e) => void showReport(e)}>
          <div>
            <label htmlFor="report-from" className="form-label">
              From
            </label>
            <input id="report-from" type="date" className="form-control" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="report-to" className="form-label">
              To
            </label>
            <input id="report-to" type="date" className="form-control" value={to} onChange={(e) => setTo(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            Show report
          </button>
        </form>
        <p className="small text-secondary mt-2 mb-0">Dates are whole days in Bangkok time, at most 366 days. Overdue shows every loan overdue now.</p>
      </section>

      {reportError && (
        <div className="alert alert-danger" role="alert">
          {reportError}
        </div>
      )}
      {loading && <p role="status">Loading report…</p>}

      {report && (
        <>
          <LoanTable title="Checked out" list={report.created} empty="No loans were checked out in this range." />
          <LoanTable title="Returned" list={report.returned} empty="No loans were returned in this range." />
          <LoanTable title="Overdue now" list={report.overdue} empty="No loans are overdue." />
        </>
      )}
    </div>
  );
}
