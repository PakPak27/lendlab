// TD-3 (#87): the real catalog API responses must have the same shape as the contract samples
// in src/contracts/catalog.ts. The client mocks use those samples and types, so if the API
// changes shape this test fails until the contract (and with it the client) is updated.
// This is the check that would have caught #77 (mock { categories } vs a plain array).
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { sampleCatalogPage, sampleCategories, sampleItemDetail, sampleLocations } from '../../src/contracts/catalog.js';
import { disconnect, resetDatabase, TEST_PASSWORD } from '../helpers/db.js';
import { shapeDiff } from '../helpers/shape.js';

const app = createApp();
let token: string;

beforeAll(async () => {
  await resetDatabase();
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'borrower1@lendlab.test', password: TEST_PASSWORD });
  token = res.body.token;
});

afterAll(async () => {
  await disconnect();
});

const get = (path: string) => request(app).get(path).set('Authorization', `Bearer ${token}`);

describe('catalog API responses match the shared contract (TD-3)', () => {
  it('GET /api/categories matches sampleCategories (a plain array)', async () => {
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(shapeDiff(res.body, sampleCategories)).toEqual([]);
  });

  it('GET /api/locations matches sampleLocations', async () => {
    const res = await get('/api/locations');
    expect(res.status).toBe(200);
    expect(res.body.locations.length).toBeGreaterThan(0);
    expect(shapeDiff(res.body, sampleLocations)).toEqual([]);
  });

  it('GET /api/items matches sampleCatalogPage', async () => {
    const res = await get('/api/items');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(shapeDiff(res.body, sampleCatalogPage)).toEqual([]);
  });

  it('GET /api/items/:id matches sampleItemDetail', async () => {
    const list = await get('/api/items');
    const res = await get(`/api/items/${list.body.items[0].id}`);
    expect(res.status).toBe(200);
    expect(shapeDiff(res.body, sampleItemDetail)).toEqual([]);
  });
});

describe('shapeDiff (TD-3)', () => {
  it('reports the #77 case: an object where the contract has a plain array', () => {
    expect(shapeDiff({ categories: [] }, sampleCategories)).toEqual(['$: expected array, got object']);
  });

  it('reports a renamed key on both sides', () => {
    const renamed = { locations: [{ id: 1, locationCode: 'HW-LAB', name: 'CPE Hardware Lab' }] };
    expect(shapeDiff(renamed, sampleLocations)).toEqual([
      '$.locations[0].code: missing in the response',
      '$.locations[0].locationCode: not in the contract sample',
    ]);
  });

  it('reports a wrong value type, and lets null stand for a nullable field', () => {
    const wrongType = { ...sampleItemDetail, item: { ...sampleItemDetail.item, id: '1', description: null } };
    expect(shapeDiff(wrongType, sampleItemDetail)).toEqual(['$.item.id: expected number, got string']);
  });
});
