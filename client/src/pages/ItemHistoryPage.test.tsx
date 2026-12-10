// F-13 (Sprint 3), TEST-13-04 / AC-13-04: item loan history timeline (contract docs/sprints/sprint-3/F-13-item-history.md v0.2).
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ItemHistoryPage from './ItemHistoryPage';

const item = { id: 1, assetTag: 'LAP-001', name: 'Dell Latitude 5440', status: 'AVAILABLE' };
const b1 = { name: 'Borrower One', email: 'borrower1@lendlab.test' };
const b2 = { name: 'Borrower Two', email: 'borrower2@lendlab.test' };

// Newest first, as the API returns it (AC-13-01).
const requests = [
  { id: 13, status: 'PENDING', purpose: 'Demo day', requestedDays: 3, createdAt: '2026-12-03T02:00:00.000Z', decidedAt: null, decisionNote: null, borrower: b1, loan: null },
  {
    id: 12,
    status: 'FULFILLED',
    purpose: 'Capstone testing',
    requestedDays: 7,
    createdAt: '2026-11-25T02:00:00.000Z',
    decidedAt: '2026-11-25T03:00:00.000Z',
    decisionNote: null,
    borrower: b2,
    loan: { checkedOutAt: '2026-11-25T03:00:00.000Z', dueAt: '2026-12-02T03:00:00.000Z', returnedAt: null, status: 'ACTIVE', isOverdue: true },
  },
  { id: 11, status: 'REJECTED', purpose: 'Hackathon', requestedDays: 2, createdAt: '2026-11-20T02:00:00.000Z', decidedAt: '2026-11-20T04:00:00.000Z', decisionNote: 'Reserved for the robotics workshop', borrower: b1, loan: null },
  { id: 10, status: 'CANCELLED', purpose: 'Lab report', requestedDays: 1, createdAt: '2026-11-18T02:00:00.000Z', decidedAt: '2026-11-18T05:00:00.000Z', decisionNote: null, borrower: b2, loan: null },
  {
    id: 9,
    status: 'FULFILLED',
    purpose: 'Project work',
    requestedDays: 7,
    createdAt: '2026-11-10T02:00:00.000Z',
    decidedAt: '2026-11-10T03:00:00.000Z',
    decisionNote: null,
    borrower: b1,
    loan: { checkedOutAt: '2026-11-10T03:00:00.000Z', dueAt: '2026-11-17T03:00:00.000Z', returnedAt: '2026-11-16T08:30:00.000Z', status: 'RETURNED', isOverdue: false },
  },
];

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function renderAt(id: number | string) {
  return render(
    <MemoryRouter initialEntries={[`/custodian/items/${id}/history`]}>
      <Routes>
        <Route path="/custodian/items/:id/history" element={<ItemHistoryPage />} />
        <Route path="/custodian/inventory" element={<p>Inventory page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => sessionStorage.setItem('lendlab.token', 'tok'));
afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe('ItemHistoryPage (F-13)', () => {
  it('shows the item and one timeline row per request, newest first, with outcome badges', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { item, requests }));
    renderAt(1);

    expect(await screen.findByRole('heading', { name: /LAP-001/ })).toHaveTextContent('Dell Latitude 5440');
    expect(String(spy.mock.calls[0][0])).toContain('/api/custodian/items/1/history');

    const rows = within(screen.getByRole('list', { name: 'Request history' })).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => within(r).getByTestId('history-status').textContent)).toEqual([
      'Pending',
      'On loan',
      'Rejected',
      'Cancelled',
      'Returned',
    ]);

    // Borrower, purpose and the dates of each outcome.
    expect(rows[0]).toHaveTextContent('Borrower One');
    expect(rows[0]).toHaveTextContent('Demo day');
    expect(rows[1]).toHaveTextContent('Borrower Two');
    expect(rows[1]).toHaveTextContent('Due 2 Dec 2026 10:00');
    expect(within(rows[1]).getByText('Overdue')).toBeInTheDocument(); // F-08
    expect(rows[2]).toHaveTextContent('Reason: Reserved for the robotics workshop');
    expect(rows[4]).toHaveTextContent('Checked out 10 Nov 2026 10:00');
    expect(rows[4]).toHaveTextContent('Returned 16 Nov 2026 15:30');
    expect(within(rows[4]).queryByText('Overdue')).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: /Back to inventory/ })).toHaveAttribute('href', '/custodian/inventory');
  });

  it('shows the empty state for an item that was never requested (AC-13-02)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(200, { item: { ...item, assetTag: 'ARD-003', status: 'MAINTENANCE' }, requests: [] }));
    renderAt(6);

    expect(await screen.findByText('This item has not been requested yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Request history' })).not.toBeInTheDocument();
  });

  it('shows the server message for an item outside the custodian locations (AC-13-03)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(404, { error: { code: 'NOT_FOUND', message: 'Item not found.' } }));
    renderAt(2);

    expect(await screen.findByRole('alert')).toHaveTextContent('Item not found.');
  });
});
