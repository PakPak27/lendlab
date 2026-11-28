// F-11 Catalog search, filter and paging (TEST-11-01 .. TEST-11-05), contract docs/sprints/sprint-3/F-11-search-filter.md.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnect, prisma, resetDatabase, TEST_PASSWORD } from '../helpers/db.js';

const app = createApp();
let token: string;


beforeEach(async () => {
  await resetDatabase();
  const res = await request(app).post('/api/auth/login').send({ email: 'borrower1@lendlab.test', password: TEST_PASSWORD });
  token = res.body.token;
});

afterAll(async () => {
  await disconnect();
});

const get = (query: string) => request(app).get(`/api/items${query}`).set('Authorization', `Bearer ${token}`);
const tags = (res: request.Response) => res.body.items.map((i: { assetTag: string }) => i.assetTag);
const id = async (model: 'category' | 'location', key: string) =>
  model === 'category'
    ? (await prisma.category.findUniqueOrThrow({ where: { name: key } })).id
    : (await prisma.location.findUniqueOrThrow({ where: { code: key } })).id;

describe('GET /api/items search and filters (F-11)', () => {
  it('searches name or asset tag, case-insensitive (TEST-11-01 / AC-11-01)', async () => {
    const lap = await get('?q=lap');
    const mixed = await get('?q=LaP');
    const exact = await get('?q=LAP-002');
    const byName = await get('?q=canon');

    expect(lap.status).toBe(200);
    expect(tags(lap)).toEqual(['LAP-001', 'LAP-002', 'LAP-003']);
    expect(tags(mixed)).toEqual(tags(lap));
    expect(tags(exact)).toEqual(['LAP-002']);
    expect(tags(byName)).toEqual(['CAM-001']);
    expect(lap.body).toMatchObject({ page: 1, pageSize: 20, total: 3 });
  });

  it('combines category, location and status with AND (TEST-11-02 / AC-11-02)', async () => {
    const camera = await id('category', 'Camera');
    const media = await id('location', 'MEDIA');

    const byCategory = await get(`?categoryId=${camera}`);
    const byLocation = await get(`?locationId=${media}`);
    const combined = await get(`?locationId=${media}&status=AVAILABLE&q=epson`);

    expect(tags(byCategory)).toEqual(['CAM-001', 'CAM-002']);
    expect(tags(byLocation).sort()).toEqual(['CAM-001', 'CAM-002', 'PRJ-001', 'PRJ-002']);
    expect(tags(combined)).toEqual(['PRJ-001']);
  });

  it('pages 20 at a time with the right total (TEST-11-03 / AC-11-03)', async () => {
    const laptop = await id('category', 'Laptop');
    const hw = await id('location', 'HW-LAB');
    await prisma.item.createMany({
      data: Array.from({ length: 22 }, (_, i) => ({
        assetTag: `LAP-${String(100 + i)}`,
        name: `Lab laptop ${String(100 + i)}`,
        categoryId: laptop,
        locationId: hw,
      })),
    });

    const p1 = await get('?q=lap&page=1');
    const p2 = await get('?q=lap&page=2');
    const p3 = await get('?q=lap&page=3');

    expect([p1.body.items.length, p2.body.items.length, p3.body.items.length]).toEqual([20, 5, 0]);
    expect([p1.body.total, p2.body.total, p3.body.total]).toEqual([25, 25, 25]);
    expect(new Set([...tags(p1), ...tags(p2)]).size).toBe(25);
  });

  it.each([
    ['q of 51 characters', `?q=${'a'.repeat(51)}`, 'q'],
    ['page 0', '?page=0', 'page'],
    ['pageSize 51', '?pageSize=51', 'pageSize'],
    ['status RETIRED', '?status=RETIRED', 'status'],
    ['categoryId abc', '?categoryId=abc', 'categoryId'],
  ])('refuses %s with 400 (TEST-11-04 / AC-11-04)', async (_name, query, field) => {
    const res = await get(query);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('never lists retired items (TEST-11-05 / AC-11-05)', async () => {
    await prisma.item.update({ where: { assetTag: 'LAP-003' }, data: { status: 'RETIRED' } });

    const res = await get('?q=LAP');

    expect(tags(res)).toEqual(['LAP-001', 'LAP-002']);
    expect(res.body.total).toBe(2);
  });

  it('lists locations for the filter (F-11 section 5)', async () => {
    const res = await request(app).get('/api/locations').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.locations.map((l: { code: string }) => l.code)).toEqual(['HW-LAB', 'MEDIA']);
  });
});
