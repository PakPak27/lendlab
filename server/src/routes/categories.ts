import { Router } from 'express';
import type { CategoriesResponse } from '../contracts/catalog.js';
import { listCategories } from '../services/itemService.js';

// F-03 / AC-03-04: public category list (plain array). The Lab 5 smoke test reads it without signing in.
export const categoriesRouter = Router();

categoriesRouter.get('/categories', async (_req, res, next) => {
  try {
    res.json((await listCategories()) satisfies CategoriesResponse); // TD-3 shared contract
  } catch (err) {
    next(err);
  }
});
