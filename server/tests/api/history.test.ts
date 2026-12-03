// F-13 Item loan history (TEST-13-01 .. TEST-13-03), contract docs/sprints/sprint-3/F-13-item-history.md v0.2.
// The history is built with the real endpoints (return, reject, cancel), so it shows what those workflows store.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnect, prisma, resetDatabase, TEST_PASSWORD } from '../helpers/db.js';
import { createActiveLoan, createPendingRequest } from '../helpers/requests.js';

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
const itemId = async (assetTag: string) => (await prisma.item.findUniqueOrThrow({ where: { assetTag } })).id;
const history = async (email: string, id: number | string) =>
  request(app).get(`/api/custodian/items/${id}/history`).set(bearer(await tokenFor(email)));

describe('GET /api/custodian/items/:id/history (F-13)', () => {
  it('lists requests and loans newest first with outcomes, borrowers and dates (TEST-13-01 / AC-13-01)', async () => {
    const hw = await tokenFor('custodian.hw@lendlab.test');

    // 1 (oldest): fulfilled, then returned through F-07.
    const { loan, request: fulfilled } = await createActiveLoan({ assetTag: 'LAP-001', dueAt: new Date(Date.now() + 86_400_000) });
    await prisma.borrowRequest.update({ where: { id: fulfilled.id }, data: { createdAt: new Date(Date.now() - 3_000) } });
    expect((await request(app).post(`/api/custodian/loans/${loan.id}/return`).set(bearer(hw)).send({})).status).toBe(200);

    // 2: rejected with a reason through F-06.
    const { request: rejected } = await createPendingRequest({ assetTag: 'LAP-001', createdAt: new Date(Date.now() - 2_000) });
    const reason = 'Reserved for the robotics workshop';
    expect((await request(app).post(`/api/custodian/requests/${rejected.id}/reject`).set(bearer(hw)).send({ reason })).status).toBe(200);

    // 3 (newest): cancelled by borrower2 through F-06.
    const { request: cancelled } = await createPendingRequest({
      assetTag: 'LAP-001',
      borrowerEmail: 'borrower2@lendlab.test',
      createdAt: new Date(Date.now() - 1_000),
    });
    const b2 = await tokenFor('borrower2@lendlab.test');
    expect((await request(app).post(`/api/requests/${cancelled.id}/cancel`).set(bearer(b2)).send({})).status).toBe(200);

    const res = await history('custodian.hw@lendlab.test', await itemId('LAP-001'));

    expect(res.status).toBe(200);
    expect(res.body.item).toMatchObject({ assetTag: 'LAP-001', name: 'Dell Latitude 5440', status: 'AVAILABLE' });
    expect(res.body.requests.map((r: { id: number }) => r.id)).toEqual([cancelled.id, rejected.id, fulfilled.id]);

    const [c, r, f] = res.body.requests;
    expect(c).toMatchObject({ status: 'CANCELLED', borrower: { name: 'Borrower Two', email: 'borrower2@lendlab.test' }, loan: null });
    expect(r).toMatchObject({ status: 'REJECTED', decisionNote: reason, borrower: { name: 'Borrower One' }, loan: null });
    expect(r.decidedAt).toEqual(expect.any(String));
    expect(f).toMatchObject({ status: 'FULFILLED', requestedDays: 7, loan: { status: 'RETURNED', isOverdue: false } });
    expect(f.loan.checkedOutAt).toEqual(expect.any(String));
    expect(f.loan.dueAt).toEqual(expect.any(String));
    expect(f.loan.returnedAt).toEqual(expect.any(String));
    // Only the fields in the contract: no password hash or internal ids of other users.
    expect(Object.keys(f.borrower).sort()).toEqual(['email', 'name']);
  });

  it('flags an active loan past its due date as overdue (TEST-13-01 / AC-13-01, F-08)', async () => {
    await createActiveLoan({ assetTag: 'LAP-002', dueAt: new Date(Date.now() - 60_000) });

    const res = await history('custodian.hw@lendlab.test', await itemId('LAP-002'));

    expect(res.status).toBe(200);
    expect(res.body.requests).toHaveLength(1);
    expect(res.body.requests[0].loan).toMatchObject({ status: 'ACTIVE', returnedAt: null, isOverdue: true });
  });

  it('returns an empty list for an item that was never requested (TEST-13-02 / AC-13-02)', async () => {
    const res = await history('custodian.hw@lendlab.test', await itemId('ARD-003'));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ item: { assetTag: 'ARD-003', status: 'MAINTENANCE' }, requests: [] });
  });

  it('is 404 for another location, 403 for a borrower, 401 without a session, 400 for a bad id (TEST-13-03 / AC-13-03)', async () => {
    await createActiveLoan({ assetTag: 'LAP-001' });
    const lap = await itemId('LAP-001');

    const media = await history('custodian.media@lendlab.test', lap);
    const borrower = await history('borrower1@lendlab.test', lap);
    const anonymous = await request(app).get(`/api/custodian/items/${lap}/history`);
    const badId = await history('custodian.hw@lendlab.test', 'abc');
    const missing = await history('custodian.hw@lendlab.test', 999_999);

    expect(media.status).toBe(404);
    expect(media.body.error.code).toBe('NOT_FOUND'); // same as F-10 for another location (BR-05)
    expect(borrower.status).toBe(403);
    expect(anonymous.status).toBe(401);
    expect(badId.status).toBe(400);
    expect(missing.status).toBe(404);
  });
});
