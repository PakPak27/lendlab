import type { ItemStatus, Prisma } from '@prisma/client';
import { bangkokDayBounds } from '../lib/reportRange.js';
import { prisma } from '../lib/prisma.js';
import type { AuthUser } from './authService.js';

// F-12 Inventory and loan reports (contract docs/sprints/sprint-3/F-12-reports.md). Read-only.
// BR-05: everything is limited to the custodian's own locations.

const STATUSES: ItemStatus[] = ['AVAILABLE', 'RESERVED', 'ON_LOAN', 'MAINTENANCE', 'RETIRED'];

// FR-16: item counts per status for each of the custodian's locations. Every status key is present (0 when empty);
// Retired has its own column; total is every item in the location.
export async function inventoryReport(user: AuthUser) {
  const [locations, groups] = await Promise.all([
    prisma.location.findMany({
      where: { id: { in: user.locationIds } },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    }),
    prisma.item.groupBy({
      by: ['locationId', 'status'],
      where: { locationId: { in: user.locationIds } },
      _count: { _all: true },
    }),
  ]);

  return {
    locations: locations.map((loc) => {
      const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<ItemStatus, number>;
      for (const g of groups) if (g.locationId === loc.id) counts[g.status] = g._count._all;
      return { ...loc, counts, total: STATUSES.reduce((sum, s) => sum + counts[s], 0) };
    }),
  };
}

// Contract §5 loan row: no borrower e-mail and no internal ids of other users.
const loanRow = {
  id: true,
  item: { select: { assetTag: true, name: true } },
  borrower: { select: { name: true } },
  checkedOutAt: true,
  dueAt: true,
  returnedAt: true,
} satisfies Prisma.LoanSelect;

// FR-17: loans created (checked out) and returned in the Bangkok-day range, and loans overdue now (BR-11,
// Active and past the due date), which is not limited by the range.
export async function loanReport(user: AuthUser, from: string, to: string) {
  const { start, end } = bangkokDayBounds(from, to);
  const inScope: Prisma.LoanWhereInput = { item: { locationId: { in: user.locationIds } } };
  const now = new Date();

  const created = await prisma.loan.findMany({
    where: { ...inScope, checkedOutAt: { gte: start, lte: end } },
    select: loanRow,
    orderBy: [{ checkedOutAt: 'asc' }, { id: 'asc' }],
  });
  const returned = await prisma.loan.findMany({
    where: { ...inScope, returnedAt: { gte: start, lte: end } },
    select: loanRow,
    orderBy: [{ returnedAt: 'asc' }, { id: 'asc' }],
  });
  const overdue = await prisma.loan.findMany({
    where: { ...inScope, status: 'ACTIVE', dueAt: { lt: now } },
    select: loanRow,
    orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
  });

  return {
    from,
    to,
    created: { count: created.length, loans: created },
    returned: { count: returned.length, loans: returned },
    overdue: { count: overdue.length, loans: overdue },
  };
}
