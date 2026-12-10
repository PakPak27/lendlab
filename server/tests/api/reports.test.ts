// F-12 Inventory and loan reports (TEST-12-01 .. TEST-12-04), contract docs/sprints/sprint-3/F-12-reports.md.
// Loans are built directly in the database with fixed dates, so the date-range rules can be checked exactly.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnect, prisma, resetDatabase, TEST_PASSWORD } from '../helpers/db.js';
import { createActiveLoan } from '../helpers/requests.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnect();
});

async function tokenFor(email: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password: TEST_PASSWORD });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const HW = 'custodian.hw@lendlab.test';
const inventory = async (email: string) => request(app).get('/api/custodian/reports/inventory').set(bearer(await tokenFor(email)));
const loans = async (email: string, query: string) =>
  request(app).get(`/api/custodian/reports/loans${query}`).set(bearer(await tokenFor(email)));

// Noon in Bangkok (05:00 UTC) on the given day of November 2026.
const nov = (day: number) => new Date(Date.UTC(2026, 10, day, 5, 0, 0));
const tags = (list: { loans: Array<{ item: { assetTag: string } }> }) => list.loans.map((l) => l.item.assetTag);

describe('GET /api/custodian/reports/inventory (F-12, FR-16)', () => {
  it('inventory summary: counts per status for HW-LAB with a total, MEDIA absent (TEST-12-01 / AC-12-01)', async () => {
    const res = await inventory(HW);

    expect(res.status).toBe(200);
    expect(res.body.locations).toHaveLength(1);
    const [hw] = res.body.locations;
    expect(hw).toMatchObject({ code: 'HW-LAB', name: 'CPE Hardware Lab' });
    // Seed: LAP-001..003 and ARD-001..002 Available, ARD-003 Maintenance. Every status key is present.
    expect(hw.counts).toEqual({ AVAILABLE: 5, RESERVED: 0, ON_LOAN: 0, MAINTENANCE: 1, RETIRED: 0 });
    expect(hw.total).toBe(6);
  });

  it('counts Retired separately and follows status changes (TEST-12-01 / AC-12-01)', async () => {
    await prisma.item.update({ where: { assetTag: 'LAP-003' }, data: { status: 'RETIRED' } });
    await createActiveLoan({ assetTag: 'LAP-001' });

    const res = await inventory(HW);

    expect(res.status).toBe(200);
    expect(res.body.locations[0].counts).toEqual({ AVAILABLE: 3, RESERVED: 0, ON_LOAN: 1, MAINTENANCE: 1, RETIRED: 1 });
    expect(res.body.locations[0].total).toBe(6);
  });

  it('shows only the MEDIA location to custodian.media (BR-05)', async () => {
    const res = await inventory('custodian.media@lendlab.test');

    expect(res.status).toBe(200);
    expect(res.body.locations.map((l: { code: string }) => l.code)).toEqual(['MEDIA']);
    expect(res.body.locations[0].counts).toEqual({ AVAILABLE: 4, RESERVED: 0, ON_LOAN: 0, MAINTENANCE: 0, RETIRED: 0 });
  });
});

describe('GET /api/custodian/reports/loans (F-12, FR-17)', () => {
  it('loan report range: 10–20 Nov returns the loan created on 15 Nov and the one returned on 20 Nov (TEST-12-02 / AC-12-02)', async () => {
    await createActiveLoan({ assetTag: 'LAP-001', checkedOutAt: nov(5), dueAt: nov(30) });
    const { loan: mid } = await createActiveLoan({ assetTag: 'LAP-002', checkedOutAt: nov(15), dueAt: nov(30) });
    await createActiveLoan({ assetTag: 'LAP-003', checkedOutAt: nov(25), dueAt: new Date(Date.now() + 86_400_000) });
    await prisma.loan.update({ where: { id: mid.id }, data: { status: 'RETURNED', returnedAt: nov(20) } });
    // Another location in the same range must not appear (BR-05).
    await createActiveLoan({ assetTag: 'CAM-001', custodianEmail: 'custodian.media@lendlab.test', checkedOutAt: nov(15), dueAt: nov(30) });

    const res = await loans(HW, '?from=2026-11-10&to=2026-11-20');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ from: '2026-11-10', to: '2026-11-20' });
    expect(res.body.created.count).toBe(1);
    expect(tags(res.body.created)).toEqual(['LAP-002']);
    expect(res.body.returned.count).toBe(1);
    expect(tags(res.body.returned)).toEqual(['LAP-002']);

    const row = res.body.created.loans[0];
    expect(row).toEqual({
      id: mid.id,
      item: { assetTag: 'LAP-002', name: 'Dell Latitude 5440' },
      borrower: { name: 'Borrower One' },
      checkedOutAt: nov(15).toISOString(),
      dueAt: nov(30).toISOString(),
      returnedAt: nov(20).toISOString(),
    });
  });

  it('uses whole Bangkok days at both ends of the range (FR-17)', async () => {
    await createActiveLoan({ assetTag: 'LAP-001', checkedOutAt: new Date('2026-11-09T17:00:00.000Z') }); // 10 Nov 00:00 BKK
    await createActiveLoan({ assetTag: 'LAP-002', checkedOutAt: new Date('2026-11-20T16:59:59.999Z') }); // 20 Nov 23:59:59.999 BKK
    await createActiveLoan({ assetTag: 'LAP-003', checkedOutAt: new Date('2026-11-09T16:59:59.999Z') }); // 9 Nov, outside
    await createActiveLoan({ assetTag: 'ARD-001', checkedOutAt: new Date('2026-11-20T17:00:00.000Z') }); // 21 Nov, outside

    const res = await loans(HW, '?from=2026-11-10&to=2026-11-20');

    expect(res.status).toBe(200);
    expect(tags(res.body.created).sort()).toEqual(['LAP-001', 'LAP-002']);
  });

  it('overdue in any range: an Active loan past its due date is listed whatever the range (TEST-12-03 / AC-12-03)', async () => {
    await createActiveLoan({ assetTag: 'LAP-001', checkedOutAt: nov(1), dueAt: nov(8) }); // overdue
    await createActiveLoan({ assetTag: 'LAP-002', dueAt: new Date(Date.now() + 86_400_000) }); // active, not overdue
    const { loan: back } = await createActiveLoan({ assetTag: 'LAP-003', checkedOutAt: nov(1), dueAt: nov(8) });
    await prisma.loan.update({ where: { id: back.id }, data: { status: 'RETURNED', returnedAt: nov(9) } }); // returned, not overdue
    await createActiveLoan({ assetTag: 'CAM-001', custodianEmail: 'custodian.media@lendlab.test', checkedOutAt: nov(1), dueAt: nov(8) }); // other location

    const res = await loans(HW, '?from=2025-01-01&to=2025-01-31');

    expect(res.status).toBe(200);
    expect(res.body.created.count).toBe(0);
    expect(res.body.returned.count).toBe(0);
    expect(res.body.overdue.count).toBe(1);
    expect(tags(res.body.overdue)).toEqual(['LAP-001']);
    // Rows carry the borrower's name only, never the e-mail (contract §5).
    expect(Object.keys(res.body.overdue.loans[0].borrower)).toEqual(['name']);
  });

  it('validation and role: bad ranges are 400, borrowers 403, no session 401 (TEST-12-04 / AC-12-04)', async () => {
    const badRanges = [
      '?from=2026-11-20&to=2026-11-10', // from > to
      '?from=2026-02-30&to=2026-03-10', // not a real date
      '?from=2026-11-1&to=2026-11-20', // not YYYY-MM-DD
      '?from=2026-01-01&to=2027-01-02', // 367 days
      '?to=2026-11-20', // missing from
      '',
    ];
    for (const query of badRanges) {
      const res = await loans(HW, query);
      expect(res.status, query).toBe(400);
      expect(res.body.error.code, query).toBe('VALIDATION_ERROR');
    }

    const borrowerToken = await tokenFor('borrower1@lendlab.test');
    expect((await request(app).get('/api/custodian/reports/inventory').set(bearer(borrowerToken))).status).toBe(403);
    expect((await request(app).get('/api/custodian/reports/loans?from=2026-11-10&to=2026-11-20').set(bearer(borrowerToken))).status).toBe(403);
    expect((await request(app).get('/api/custodian/reports/inventory')).status).toBe(401);
    expect((await request(app).get('/api/custodian/reports/loans?from=2026-11-10&to=2026-11-20')).status).toBe(401);
  });
});
