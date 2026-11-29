import type { ItemStatus, Prisma } from '@prisma/client';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

// F-03 Equipment Catalog. Read-only; visible to every signed-in user.
// Privacy (contract section 3): only the item's own status is returned, never who requested or borrowed it.

// Statuses that may be used as a catalog filter. RETIRED items never appear in the catalog.
export const CATALOG_STATUSES = ['AVAILABLE', 'RESERVED', 'ON_LOAN', 'MAINTENANCE'] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

const catalogSelect = {
  id: true,
  assetTag: true,
  name: true,
  status: true,
  category: { select: { id: true, name: true } },
  location: { select: { id: true, code: true, name: true } },
} satisfies Prisma.ItemSelect;

const notRetired: Prisma.ItemWhereInput = { status: { not: 'RETIRED' satisfies ItemStatus } };

// F-11 (Sprint 3): text search on name or asset tag, filters joined with AND, and pages.
export interface CatalogQuery {
  status?: CatalogStatus;
  q?: string;
  categoryId?: number;
  locationId?: number;
  page?: number;
  pageSize?: number;
}

export async function listCatalogItems(query: CatalogQuery = {}) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const text = query.q?.trim();
  const where: Prisma.ItemWhereInput = {
    AND: [
      query.status ? { status: query.status } : notRetired, // RETIRED is never listed (F-03)
      text
        ? {
            OR: [
              { name: { contains: text, mode: 'insensitive' } },
              { assetTag: { contains: text, mode: 'insensitive' } },
            ],
          }
        : {},
      query.categoryId ? { categoryId: query.categoryId } : {},
      query.locationId ? { locationId: query.locationId } : {},
    ],
  };
  const [rows, total] = await Promise.all([
    prisma.item.findMany({
      where,
      select: catalogSelect,
      orderBy: [{ name: 'asc' }, { assetTag: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.item.count({ where }),
  ]);
  // Fixed key order in each item: id, assetTag, name, category, location, status.
  const items = rows.map(({ id, assetTag, name, category, location, status: s }) => ({
    id,
    assetTag,
    name,
    category,
    location,
    status: s,
  }));
  return { items, page, pageSize, total };
}

// F-11: locations for the catalog's Location filter.
export async function listLocations() {
  return prisma.location.findMany({ select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } });
}

export async function getCatalogItem(id: number) {
  const item = await prisma.item.findFirst({
    where: { id, ...notRetired },
    // CHG-01: the detail also returns the category's maximum loan length for the request form.
    // The list keeps category { id, name } (F-03 contract v0.3).
    select: { ...catalogSelect, category: { select: { id: true, name: true, maxLoanDays: true } }, description: true },
  });
  if (!item) {
    throw new AppError(404, 'ITEM_NOT_FOUND', 'The requested item was not found.');
  }
  return item;
}

export async function listCategories() {
  return prisma.category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
}
