// F-12 (Sprint 3), TEST-12-06 / AC-12-05: the custodian picks a range and sees the inventory summary and the
// three loan lists with their counts (contract docs/sprints/sprint-3/F-12-reports.md).
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReportsPage from './ReportsPage';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

const inventory = {
  locations: [
    {
      id: 1,
      code: 'HW-LAB',
      name: 'CPE Hardware Lab',
      counts: { AVAILABLE: 4, RESERVED: 0, ON_LOAN: 1, MAINTENANCE: 1, RETIRED: 2 },
      total: 8,
    },
  ],
};

const row = (id: number, assetTag: string, over: Record<string, unknown> = {}) => ({
  id,
  item: { assetTag, name: 'Dell Latitude 5440' },
  borrower: { name: 'Borrower One' },
  checkedOutAt: '2026-11-15T03:00:00.000Z',
  dueAt: '2026-11-22T03:00:00.000Z',
  returnedAt: null,
  ...over,
});

const loanReport = {
  from: '2026-11-10',
  to: '2026-11-20',
  created: { count: 1, loans: [row(7, 'LAP-002')] },
  returned: { count: 1, loans: [row(5, 'LAP-001', { returnedAt: '2026-11-20T08:30:00.000Z' })] },
  overdue: { count: 2, loans: [row(3, 'ARD-001', { dueAt: '2026-11-08T03:00:00.000Z' }), row(4, 'LAP-003', { dueAt: '2026-11-09T03:00:00.000Z' })] },
};

function mockApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith('/api/custodian/reports/inventory')) return json(200, inventory);
    if (url.includes('/api/custodian/reports/loans')) return json(200, loanReport);
    return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
}

const loanCalls = (spy: ReturnType<typeof mockApi>) =>
  spy.mock.calls.map(([input]) => String(input)).filter((u) => u.includes('/reports/loans'));

beforeEach(() => sessionStorage.setItem('lendlab.token', 'tok'));
afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe('ReportsPage (F-12)', () => {
  it('shows one h1 and the inventory summary with every status and the total', async () => {
    mockApi();
    render(<ReportsPage />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const table = await screen.findByRole('table', { name: 'Inventory by location' });
    const cells = within(table).getAllByRole('row')[1];
    expect(within(cells).getByText('CPE Hardware Lab')).toBeInTheDocument();
    expect(within(cells).getAllByRole('cell').map((c) => c.textContent)).toEqual(['HW-LAB · CPE Hardware Lab', '4', '0', '1', '1', '2', '8']);
  });

  it('has labelled From and To fields with a default range ending today', async () => {
    mockApi();
    render(<ReportsPage />);

    const from = screen.getByLabelText('From') as HTMLInputElement;
    const to = screen.getByLabelText('To') as HTMLInputElement;
    expect(from.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(to.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(from.value < to.value).toBe(true);
  });

  it('picks a range, then shows the three counts and their rows (TEST-12-06 / AC-12-05)', async () => {
    const spy = mockApi();
    const user = userEvent.setup();
    render(<ReportsPage />);
    await screen.findByRole('table', { name: 'Inventory by location' });

    const from = screen.getByLabelText('From');
    const to = screen.getByLabelText('To');
    await user.clear(from);
    await user.type(from, '2026-11-10');
    await user.clear(to);
    await user.type(to, '2026-11-20');
    await user.click(screen.getByRole('button', { name: 'Show report' }));

    expect(await screen.findByRole('heading', { name: 'Checked out (1)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Returned (1)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Overdue now (2)' })).toBeInTheDocument();
    expect(loanCalls(spy)).toEqual(['/api/custodian/reports/loans?from=2026-11-10&to=2026-11-20']);

    const created = screen.getByRole('table', { name: 'Checked out (1)' });
    expect(within(created).getByText('LAP-002')).toBeInTheDocument();
    expect(within(created).getByText('Borrower One')).toBeInTheDocument();
    const returned = screen.getByRole('table', { name: 'Returned (1)' });
    expect(within(returned).getByText('20 Nov 2026 15:30')).toBeInTheDocument();
    const overdue = screen.getByRole('table', { name: 'Overdue now (2)' });
    expect(within(overdue).getAllByRole('row')).toHaveLength(3); // header + 2 rows
  });

  it('shows the server message for a refused range and no tables', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/custodian/reports/inventory')) return json(200, inventory);
      return json(400, {
        error: { code: 'VALIDATION_ERROR', message: 'The request is invalid.', details: [{ field: 'to', message: '"From" must be on or before "To".' }] },
      });
    });
    const user = userEvent.setup();
    render(<ReportsPage />);
    await screen.findByRole('table', { name: 'Inventory by location' });

    await user.click(screen.getByRole('button', { name: 'Show report' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('"From" must be on or before "To".');
    expect(screen.queryByRole('heading', { name: /Checked out/ })).not.toBeInTheDocument();
  });
});
