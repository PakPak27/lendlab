// TD-3 (#87): the catalog API readers work on the contract samples that the server's
// contracts.test.ts checks against the real API. A mock built from these samples cannot
// drift from the API without that server test failing first (the cause of #77).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sampleCatalogPage, sampleCategories, sampleItemDetail, sampleLocations } from '@contracts/catalog';
import { fetchCatalog, fetchCategories, fetchFilterOptions, fetchItem } from './items';

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

function mockApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith('/api/categories')) return json(sampleCategories);
    if (url.endsWith('/api/locations')) return json(sampleLocations);
    if (/\/api\/items\/\d+$/.test(url)) return json(sampleItemDetail);
    if (url.includes('/api/items')) return json(sampleCatalogPage);
    return new Response(null, { status: 404 });
  });
}

afterEach(() => vi.restoreAllMocks());

describe('catalog API readers on the shared contract samples (TD-3)', () => {
  it('fetchCategories reads the plain array', async () => {
    mockApi();
    await expect(fetchCategories()).resolves.toEqual(sampleCategories);
  });

  it('fetchFilterOptions reads locations and categories', async () => {
    mockApi();
    await expect(fetchFilterOptions()).resolves.toEqual({
      locations: sampleLocations.locations,
      categories: sampleCategories,
    });
  });

  it('fetchCatalog reads the page', async () => {
    mockApi();
    await expect(fetchCatalog()).resolves.toEqual(sampleCatalogPage);
  });

  it('fetchItem reads the item detail', async () => {
    mockApi();
    await expect(fetchItem(sampleItemDetail.item.id)).resolves.toEqual(sampleItemDetail.item);
  });
});
