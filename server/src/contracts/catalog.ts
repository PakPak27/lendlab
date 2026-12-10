// TD-3 (#87): the one definition of the catalog API responses, shared by server and client.
//
// - The server routes return values that must satisfy these types (`satisfies`).
// - tests/api/contracts.test.ts checks that each real response has the same shape as its sample.
// - The client imports this file as `@contracts/catalog` (see client/vite.config.ts) for its
//   API readers and for the page test mocks, so a mock can no longer drift from the API (#77).
//
// Keep this file free of imports: it is compiled by both the server and the client.

// Statuses that may appear in the catalog and be used as a filter. RETIRED is never listed (F-03).
export const CATALOG_STATUSES = ['AVAILABLE', 'RESERVED', 'ON_LOAN', 'MAINTENANCE'] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export interface CategoryRef {
  id: number;
  name: string;
}

export interface LocationRef {
  id: number;
  code: string;
  name: string;
}

export interface CatalogItem {
  id: number;
  assetTag: string;
  name: string;
  category: CategoryRef;
  location: LocationRef;
  status: CatalogStatus;
}

export interface CatalogItemDetail extends Omit<CatalogItem, 'category'> {
  // CHG-01: the detail also has the category's maximum loan length, for the request form.
  category: CategoryRef & { maxLoanDays: number };
  description: string | null;
}

// GET /api/categories: a plain array, public (F-03, AC-03-04).
export type CategoriesResponse = CategoryRef[];
// GET /api/locations (F-11).
export interface LocationsResponse {
  locations: LocationRef[];
}
// GET /api/items (F-03, F-11).
export interface CatalogListResponse {
  items: CatalogItem[];
  page: number;
  pageSize: number;
  total: number;
}
// GET /api/items/:id (F-03).
export interface CatalogItemDetailResponse {
  item: CatalogItemDetail;
}

// One sample response per endpoint, taken from the seed data. The server test checks the
// real responses against them; the client tests use them as mock replies.
const hwLab: LocationRef = { id: 1, code: 'HW-LAB', name: 'CPE Hardware Lab' };

export const sampleCategories: CategoriesResponse = [
  { id: 1, name: 'Camera' },
  { id: 2, name: 'Laptop' },
  { id: 3, name: 'Microcontroller Kit' },
];

export const sampleLocations: LocationsResponse = {
  locations: [hwLab, { id: 2, code: 'MEDIA', name: 'CPE Media Room' }],
};

export const sampleCatalogPage: CatalogListResponse = {
  items: [
    {
      id: 1,
      assetTag: 'LAP-001',
      name: 'Dell Latitude 5440',
      category: { id: 2, name: 'Laptop' },
      location: hwLab,
      status: 'AVAILABLE',
    },
  ],
  page: 1,
  pageSize: 20,
  total: 1,
};

export const sampleItemDetail: CatalogItemDetailResponse = {
  item: {
    id: 1,
    assetTag: 'LAP-001',
    name: 'Dell Latitude 5440',
    category: { id: 2, name: 'Laptop', maxLoanDays: 7 },
    location: hwLab,
    status: 'AVAILABLE',
    description: '14-inch laptop',
  },
};
