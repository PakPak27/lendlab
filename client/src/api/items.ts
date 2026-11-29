import { apiFetch } from './client';

export type ItemStatus = 'AVAILABLE' | 'RESERVED' | 'ON_LOAN' | 'MAINTENANCE';

export interface CatalogItem {
  id: number;
  assetTag: string;
  name: string;
  category: { id: number; name: string; maxLoanDays?: number };
  location: { id: number; code: string; name: string };
  status: ItemStatus;
}

// GET /api/items (F-03, F-11). Empty filters are left out, so "no filters" is plain /api/items.
export interface CatalogFilters {
  status?: ItemStatus | '';
  q?: string;
  categoryId?: string;
  locationId?: string;
  page?: number;
}
export interface CatalogPage {
  items: CatalogItem[];
  page: number;
  pageSize: number;
  total: number;
}

export function catalogQuery(f: CatalogFilters): string {
  const params = new URLSearchParams();
  if (f.q?.trim()) params.set('q', f.q.trim());
  if (f.categoryId) params.set('categoryId', f.categoryId);
  if (f.locationId) params.set('locationId', f.locationId);
  if (f.status) params.set('status', f.status);
  if (f.page && f.page > 1) params.set('page', String(f.page));
  const s = params.toString();
  return s ? `?${s}` : '';
}

export async function fetchCatalog(filters: CatalogFilters = {}): Promise<CatalogPage> {
  const res = await apiFetch<Partial<CatalogPage>>(`/api/items${catalogQuery(filters)}`);
  if (!res || !Array.isArray(res.items)) {
    throw new Error('Unexpected response from the server.');
  }
  return { items: res.items, page: res.page ?? 1, pageSize: res.pageSize ?? res.items.length, total: res.total ?? res.items.length };
}

// GET /api/categories returns a plain array [{ id, name }] (F-03 contract, AC-03-04). #77: one reader for every page.
export interface CategoryRef {
  id: number;
  name: string;
}
export async function fetchCategories(): Promise<CategoryRef[]> {
  const res = await apiFetch<unknown>('/api/categories');
  if (!Array.isArray(res)) throw new Error('Unexpected response from the server.');
  return res as CategoryRef[];
}

// GET /api/locations and GET /api/categories (F-11 filter options). Failures leave the selects empty.
export async function fetchFilterOptions() {
  const [locs, cats] = await Promise.allSettled([
    apiFetch<{ locations: Array<{ id: number; code: string; name: string }> }>('/api/locations'),
    fetchCategories(),
  ]);
  return {
    locations: locs.status === 'fulfilled' ? locs.value?.locations ?? [] : [],
    categories: cats.status === 'fulfilled' ? cats.value : [],
  };
}

export interface CatalogItemDetail extends CatalogItem {
  description: string | null;
}

// GET /api/items/:id (F-03). Throws ApiError 404 ITEM_NOT_FOUND for unknown or retired items.
export async function fetchItem(id: number): Promise<CatalogItemDetail> {
  const res = await apiFetch<{ item: CatalogItemDetail }>(`/api/items/${id}`);
  if (!res || !res.item) {
    throw new Error('Unexpected response from the server.');
  }
  return res.item;
}
