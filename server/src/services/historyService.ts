import { notFound } from '../lib/errors.js';
import { withOverdue } from '../lib/overdue.js';
import { prisma } from '../lib/prisma.js';
import type { AuthUser } from './authService.js';

// F-13 Item loan history (contract docs/sprints/sprint-3/F-13-item-history.md v0.2). Read-only.

// FR-18: the item and every request for it, newest first, with the borrower, the outcome and the loan dates.
// BR-05: only an item in the custodian's locations; any other id is 404 (same as F-10).
export async function itemHistory(user: AuthUser, itemId: number) {
  const item = await prisma.item.findFirst({
    where: { id: itemId, locationId: { in: user.locationIds } },
    select: { id: true, assetTag: true, name: true, status: true },
  });
  if (!item) throw notFound();

  const requests = await prisma.borrowRequest.findMany({
    where: { itemId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      status: true,
      purpose: true,
      requestedDays: true,
      createdAt: true,
      decidedAt: true,
      decisionNote: true,
      borrower: { select: { name: true, email: true } },
      loan: { select: { checkedOutAt: true, dueAt: true, returnedAt: true, status: true } },
    },
  });

  const now = new Date();
  return {
    item,
    requests: requests.map((r) => ({
      ...r,
      loan: r.loan ? withOverdue(r.loan, now) : null, // F-08: overdue is calculated when read
    })),
  };
}
