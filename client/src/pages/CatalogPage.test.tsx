// F-03 UI behavior (AC-03-05, TEST-03-06): catalog states, status badges, Request button rules, status filter.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { AuthProvider } from '../auth/AuthContext';
import type { CatalogItem, CatalogListResponse, CategoriesResponse, LocationRef, LocationsResponse } from '@contracts/catalog';

const borrower = { id: 3, email: 'borrower1@lendlab.test', name: 'Borrower One', role: 'BORROWER', locationIds: [] };
const custodian = { id: 5, email: 'custodian.hw@lendlab.test', name: 'Hardware Lab Custodian', role: 'CUSTODIAN', locationIds: [1] };

const hwLab: LocationRef = { id: 1, code: 'HW-LAB', name: 'CPE Hardware Lab' };
// TD-3 (#87): mock data is typed with the contract shared with the server, so it cannot drift from the API.
const items: CatalogItem[] = [
  { id: 1, assetTag: 'LAP-001', name: 'Dell Latitude 5440', category: { id: 2, name: 'Laptop' }, location: hwLab, status: 'AVAILABLE' },
  { id: 6, assetTag: 'ARD-003', name: 'ESP32 DevKit Set', category: { id: 3, name: 'Microcontroller Kit' }, location: hwLab, status: 'MAINTENANCE' },
  { id: 2, assetTag: 'LAP-002', name: 'Dell Latitude 5440', category: { id: 2, name: 'Laptop' }, location: hwLab, status: 'RESERVED' },
];

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const page = (list: CatalogItem[]): CatalogListResponse => ({ items: list, page: 1, pageSize: 20, total: list.length });

type ItemsReply = () => Response | Promise<Response>;

// Answers /api/auth/me with the given user and /api/items with `itemsReply`.
function mockApi(user: typeof borrower | typeof custodian, itemsReply: ItemsReply) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/api/auth/me')) return json(200, { user });
    if (url.includes('/api/items')) return itemsReply();
    return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
}

function renderCatalog() {
  sessionStorage.setItem('lendlab.token', 'tok');
  return render(
    <MemoryRouter initialEntries={['/catalog']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

const rowFor = (assetTag: string) => screen.getByText(assetTag).closest('[data-testid="catalog-item"]') as HTMLElement;

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('catalog states (TEST-03-06)', () => {
  it('shows "Loading catalog…" while the request is pending', async () => {
    mockApi(borrower, () => new Promise<Response>(() => {}));
    renderCatalog();
    expect(await screen.findByText('Loading catalog…')).toBeInTheDocument();
  });

  it('shows the empty message when no item matches', async () => {
    mockApi(borrower, () => json(200, page([])));
    renderCatalog();
    expect(await screen.findByText('No items match this filter.')).toBeInTheDocument();
  });

  it('shows the server message and a Retry button on error, and Retry loads again', async () => {
    let calls = 0;
    mockApi(borrower, () => {
      calls += 1;
      return calls === 1
        ? json(500, { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } })
        : json(200, page(items));
    });
    renderCatalog();

    expect(await screen.findByText('An unexpected error occurred.')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('LAP-001')).toBeInTheDocument();
  });
});

describe('catalog list for a borrower (AC-03-05)', () => {
  it('shows asset tag, name, category, location and the status as text', async () => {
    mockApi(borrower, () => json(200, page(items)));
    renderCatalog();

    const row = within(await waitFor(() => rowFor('LAP-001')));
    expect(row.getByText('Dell Latitude 5440')).toBeInTheDocument();
    expect(row.getByText('Laptop')).toBeInTheDocument();
    expect(row.getByText('CPE Hardware Lab')).toBeInTheDocument();
    expect(row.getByText('Available')).toBeInTheDocument();
    expect(within(rowFor('ARD-003')).getByText('Maintenance')).toBeInTheDocument();
    expect(within(rowFor('LAP-002')).getByText('Reserved')).toBeInTheDocument();
  });

  it('enables Request only for Available items and links it to the request form', async () => {
    mockApi(borrower, () => json(200, page(items)));
    renderCatalog();
    await screen.findByText('LAP-001');

    const available = within(rowFor('LAP-001')).getByRole('link', { name: 'Request LAP-001' });
    expect(available).toHaveAttribute('href', '/catalog/1/request');

    for (const tag of ['ARD-003', 'LAP-002']) {
      const button = within(rowFor(tag)).getByRole('button', { name: `Request ${tag}` });
      expect(button).toBeDisabled();
    }
  });
});

describe('catalog for a custodian', () => {
  it('shows the items but no Request controls', async () => {
    mockApi(custodian, () => json(200, page(items)));
    renderCatalog();

    await screen.findByText('LAP-001');
    expect(screen.queryByRole('link', { name: /^Request / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Request / })).not.toBeInTheDocument();
  });
});

describe('status filter (AC-03-02 in the UI)', () => {
  it('reloads with ?status= when a status is chosen, and without it for "All"', async () => {
    const fetchSpy = mockApi(borrower, () => json(200, page(items)));
    renderCatalog();
    await screen.findByText('LAP-001');
    const user = userEvent.setup();

    await user.selectOptions(screen.getByLabelText('Status'), 'AVAILABLE');
    await waitFor(() =>
      expect(fetchSpy.mock.calls.some(([u]) => String(u).endsWith('/api/items?status=AVAILABLE'))).toBe(true),
    );

    await user.selectOptions(screen.getByLabelText('Status'), '');
    await waitFor(() => expect(String(fetchSpy.mock.calls.at(-1)?.[0])).toMatch(/\/api\/items$/));
  });
});

// F-11 (Sprint 3), TEST-11-06 / AC-11-06: search box, Category and Location filters, count text, Clear filters.
describe('catalog search and filters (F-11)', () => {
  const media: LocationRef = { id: 2, code: 'MEDIA', name: 'CPE Media Room' };
  const cam: CatalogItem = { id: 7, assetTag: 'CAM-001', name: 'Canon EOS M50', category: { id: 1, name: 'Camera' }, location: media, status: 'AVAILABLE' };

  function mockSearch() {
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/me')) return json(200, { user: borrower });
      // Plain array, as the real API returns it (F-03 contract; #77).
      if (url.endsWith('/api/categories')) return json(200, [{ id: 1, name: 'Camera' }, { id: 2, name: 'Laptop' }] satisfies CategoriesResponse);
      if (url.endsWith('/api/locations')) return json(200, { locations: [hwLab, media] } satisfies LocationsResponse);
      if (url.includes('/api/items')) {
        const q = new URL(url, 'http://x').searchParams;
        let list = [...items, cam];
        if (q.get('q')) list = list.filter((i) => i.name.toLowerCase().includes(q.get('q')!.toLowerCase()));
        if (q.get('locationId')) list = list.filter((i) => String(i.location.id) === q.get('locationId'));
        return json(200, page(list));
      }
      return json(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
    });
  }

  it('searches, filters by location, shows the count and clears the filters', async () => {
    const spy = mockSearch();
    renderCatalog();
    await screen.findByText('LAP-001');
    const user = userEvent.setup();
    expect(screen.getByText('Showing 1–4 of 4')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Search'), 'canon');
    await waitFor(() => expect(spy.mock.calls.some(([u]) => String(u).includes('/api/items?q=canon'))).toBe(true));
    expect(await screen.findByText('Showing 1–1 of 1')).toBeInTheDocument();
    expect(screen.getByText('CAM-001')).toBeInTheDocument();
    expect(screen.queryByText('LAP-001')).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Search'));
    await user.selectOptions(screen.getByLabelText('Location'), 'CPE Hardware Lab');
    await waitFor(() => expect(spy.mock.calls.some(([u]) => String(u).endsWith('/api/items?locationId=1'))).toBe(true));
    expect(await screen.findByText('Showing 1–3 of 3')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Category'), 'Camera');
    await waitFor(() => expect(spy.mock.calls.some(([u]) => String(u).includes('categoryId=1'))).toBe(true));

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(String(spy.mock.calls.at(-1)?.[0])).toMatch(/\/api\/items$/));
    expect(screen.getByLabelText('Location')).toHaveValue('');
    expect(screen.getByLabelText('Category')).toHaveValue('');
  });

  it('shows the no-match message for a search with no results', async () => {
    mockSearch();
    renderCatalog();
    await screen.findByText('LAP-001');
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Search'), 'zzz');

    expect(await screen.findByText('No items match your search.')).toBeInTheDocument();
  });
});
