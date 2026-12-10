// NFR-07 / TEST-11-07: the catalog list API responds in under 500 ms (p95) with 200 seeded items.
// Contract docs/sprints/sprint-3/F-11-search-filter.md §3 and §9. Run with `npm run test:perf` (test database only).
//
// The app listens on a real port and the calls go over HTTP one at a time, so each time includes
// Express, authentication, validation, the Prisma queries and JSON encoding, as a browser would see it.
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnect, prisma, resetDatabase, TEST_PASSWORD } from '../helpers/db.js';

const TARGET_ITEMS = 200;
const CALLS = 200;
const WARM_UP = 10; // not measured: first-call costs (JIT, Prisma connection pool) are not what NFR-07 is about
const P95_LIMIT_MS = 500;
const STATUSES = ['AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'ON_LOAN', 'MAINTENANCE', 'RESERVED'] as const;

let server: Server;
let base: string;
let token: string;

// Fills the catalog up to 200 items, spread over every category, location and listable status.
async function seedCatalog() {
  const [categories, locations, existing] = await Promise.all([
    prisma.category.findMany({ select: { id: true } }),
    prisma.location.findMany({ select: { id: true } }),
    prisma.item.count(),
  ]);
  const extra = TARGET_ITEMS - existing;
  await prisma.item.createMany({
    data: Array.from({ length: extra }, (_, i) => ({
      assetTag: `PERF-${String(i + 1).padStart(3, '0')}`,
      name: `Perf test item ${String(i + 1).padStart(3, '0')}`,
      categoryId: categories[i % categories.length].id,
      locationId: locations[i % locations.length].id,
      status: STATUSES[i % STATUSES.length],
    })),
  });
  return { categories, locations };
}

// The query mix a catalog user produces: the first page, searches, filters, combinations and later pages.
function queries(categoryIds: number[], locationIds: number[]) {
  return [
    '',
    '?q=perf',
    '?q=lap',
    '?q=PERF-1',
    `?categoryId=${categoryIds[0]}`,
    `?locationId=${locationIds[0]}`,
    '?status=AVAILABLE',
    `?q=item&locationId=${locationIds[1] ?? locationIds[0]}&status=AVAILABLE`,
    '?page=5',
    '?pageSize=50&page=2',
  ];
}

const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
const round = (ms: number) => Math.round(ms * 10) / 10;

beforeAll(async () => {
  await resetDatabase();
  await new Promise<void>((resolve) => {
    server = createApp().listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'borrower1@lendlab.test', password: TEST_PASSWORD }),
  });
  token = ((await login.json()) as { token: string }).token;
});

afterAll(async () => {
  await new Promise((resolve) => server?.close(resolve));
  await disconnect();
});

describe('GET /api/items performance (NFR-07)', () => {
  it(`p95 < ${P95_LIMIT_MS} ms over ${CALLS} calls with ${TARGET_ITEMS} items (TEST-11-07)`, async () => {
    const { categories, locations } = await seedCatalog();
    expect(await prisma.item.count()).toBe(TARGET_ITEMS);

    const mix = queries(categories.map((c) => c.id), locations.map((l) => l.id));
    const call = async (query: string) => {
      const start = performance.now();
      const res = await fetch(`${base}/api/items${query}`, { headers: { Authorization: `Bearer ${token}` } });
      const body = (await res.json()) as { items: unknown[]; total: number };
      const ms = performance.now() - start;
      expect(res.status, query).toBe(200);
      expect(Array.isArray(body.items), query).toBe(true);
      return ms;
    };

    for (let i = 0; i < WARM_UP; i += 1) await call(mix[i % mix.length]);

    const times: number[] = [];
    for (let i = 0; i < CALLS; i += 1) times.push(await call(mix[i % mix.length])); // one at a time, as in the SRS

    const sorted = [...times].sort((a, b) => a - b);
    const result = {
      test: 'TEST-11-07',
      requirement: 'NFR-07',
      items: TARGET_ITEMS,
      calls: CALLS,
      warmUpCalls: WARM_UP,
      queries: mix,
      ms: {
        min: round(sorted[0]),
        median: round(percentile(sorted, 50)),
        p95: round(percentile(sorted, 95)),
        max: round(sorted[sorted.length - 1]),
      },
      limitP95Ms: P95_LIMIT_MS,
      node: process.version,
      platform: `${process.platform} ${process.arch}`,
      measuredAt: new Date().toISOString(),
    };
    console.log(`NFR-07 catalog timing: ${JSON.stringify(result.ms)} (limit p95 < ${P95_LIMIT_MS} ms)`);
    // Kept as evidence for the report and the CI artifact.
    mkdirSync('perf-results', { recursive: true });
    writeFileSync('perf-results/catalog.json', `${JSON.stringify(result, null, 2)}\n`);

    expect(times).toHaveLength(CALLS);
    expect(result.ms.p95).toBeLessThan(P95_LIMIT_MS);
  });
});
