import { Router } from 'express';
import { z } from 'zod';
import type { CatalogItemDetailResponse, CatalogListResponse, LocationsResponse } from '../contracts/catalog.js';
import { validate } from '../middleware/validate.js';
import { CATALOG_STATUSES, getCatalogItem, listCatalogItems, listLocations } from '../services/itemService.js';

// F-03 Equipment Catalog. Mounted under /api/items, which app.ts already guards with `authenticate` (F-02).
export const itemsRouter = Router();

// Query numbers arrive as text: digits only, then converted (same rule as ids).
const queryInt = (label: string, min: number, max: number) =>
  z
    .string()
    .regex(/^\d+$/, `${label} must be a whole number.`)
    .transform(Number)
    .refine((n) => n >= min && n <= max, `${label} must be ${min}–${max}.`);

const listQuery = z.object({
  status: z
    .enum(CATALOG_STATUSES, {
      errorMap: () => ({ message: `Status must be one of ${CATALOG_STATUSES.join(', ')}.` }),
    })
    .optional(),
  // F-11 (Sprint 3)
  q: z.string().trim().max(50, 'Search text must be at most 50 characters.').optional(),
  categoryId: queryInt('Category', 1, 2_147_483_647).optional(),
  locationId: queryInt('Location', 1, 2_147_483_647).optional(),
  page: queryInt('Page', 1, 100_000).optional(),
  pageSize: queryInt('Page size', 1, 50).optional(),
});

const idParams = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'Item id must be a positive whole number.')
    .transform(Number)
    // Must fit the database INT column, otherwise a huge id is a 500 instead of a 400.
    .refine((n) => n <= 2_147_483_647, 'Item id is too large.'),
});

itemsRouter.get('/', validate(listQuery, 'query'), async (req, res, next) => {
  try {
    // TD-3: every response below must satisfy the shared contract in src/contracts/catalog.ts.
    res.json((await listCatalogItems(req.query as z.infer<typeof listQuery>)) satisfies CatalogListResponse);
  } catch (err) {
    next(err);
  }
});

itemsRouter.get('/:id', validate(idParams, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as z.infer<typeof idParams>;
    res.json({ item: await getCatalogItem(id) } satisfies CatalogItemDetailResponse);
  } catch (err) {
    next(err);
  }
});

// F-11: GET /api/locations, for the catalog's Location filter (every signed-in user).
export const locationsRouter = Router();

locationsRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ locations: await listLocations() } satisfies LocationsResponse);
  } catch (err) {
    next(err);
  }
});
