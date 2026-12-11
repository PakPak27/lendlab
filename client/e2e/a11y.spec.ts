// SYS-03 (Sprint 3 part), NFR-10: TEST-S3-04 labels and headings, TEST-S3-05 keyboard journey, TEST-S3-06 axe.
// Spec docs/sprints/sprint-3/README.md §1, pages from docs/sprints/sprint-2/SYS-03-responsive.md §3 plus F-13.
// Needs E2E_PASSWORD (the seed password); the keyboard journey also needs E2E_DATABASE_URL to reset the data.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { canReset, disconnectDb, resetBorrowingData } from './helpers/db';

const PASSWORD = process.env.E2E_PASSWORD ?? '';
test.skip(!PASSWORD, 'Set E2E_PASSWORD to the DEMO_USER_PASSWORD used when seeding the database.');

const PAGES = [
  { role: 'none', path: '/login', heading: 'Sign in' },
  { role: 'borrower', path: '/catalog', heading: 'Catalog' },
  { role: 'borrower', path: '/catalog/1/request', heading: 'Request equipment' },
  { role: 'borrower', path: '/my', heading: 'My Borrowing' },
  { role: 'custodian', path: '/custodian/requests', heading: 'Requests' },
  { role: 'custodian', path: '/custodian/loans', heading: 'Loans' },
  { role: 'custodian', path: '/custodian/inventory', heading: 'Inventory' },
  { role: 'custodian', path: '/custodian/items/1/history', heading: /LAP-001/ },
  { role: 'custodian', path: '/custodian/reports', heading: 'Reports' }, // F-12 (#93)
  { role: 'borrower', path: '/no-such-page', heading: 'Page not found' },
] as const;

const EMAIL = { borrower: 'borrower1@lendlab.test', custodian: 'custodian.hw@lendlab.test' } as const;

async function signIn(page: Page, role: 'borrower' | 'custodian') {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(EMAIL[role]);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

async function open(page: Page, p: (typeof PAGES)[number]) {
  if (p.role !== 'none') await signIn(page, p.role);
  await page.goto(p.path);
  await expect(page.getByRole('heading', { level: 1, name: p.heading })).toBeVisible();
}

test.beforeAll(async () => {
  await resetBorrowingData();
});
test.afterAll(async () => {
  await resetBorrowingData();
  await disconnectDb();
});

// TEST-S3-04 / AC-S3-04: one h1 per page; every visible form field is named by a visible <label>.
test.describe('labels and headings (TEST-S3-04)', () => {
  for (const p of PAGES) {
    test(`${p.path}: one h1 and every field has a visible label`, async ({ page }) => {
      await open(page, p);
      if (p.path === '/custodian/inventory') await page.getByRole('button', { name: 'Add item' }).click(); // check the form too

      await expect(page.locator('h1')).toHaveCount(1);
      const unlabelled = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea')]
          .filter((el) => el.type !== 'hidden' && el.getClientRects().length > 0)
          .filter((el) => ![...(el.labels ?? [])].some((l) => l.getClientRects().length > 0 && (l.textContent ?? '').trim() !== ''))
          .map((el) => el.outerHTML.slice(0, 120)),
      );
      expect(unlabelled, 'fields without a visible <label>').toEqual([]);
    });
  }
});

// Moves the keyboard focus with Tab (or Shift+Tab) until `target` has it. No mouse.
async function tabTo(page: Page, target: Locator, { back = false, max = 80 } = {}) {
  await expect(target).toBeVisible();
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  throw new Error(`Could not reach ${target} with ${back ? 'Shift+Tab' : 'Tab'} in ${max} presses.`);
}

const focusIsInside = (dialog: Locator) => dialog.evaluate((el) => el.contains(document.activeElement));
const isFocused = (el: Locator) => el.evaluate((e) => e === document.activeElement);

async function keyboardSignIn(page: Page, role: 'borrower' | 'custodian') {
  await page.goto('/login');
  await tabTo(page, page.getByLabel('E-mail'));
  await page.keyboard.type(EMAIL[role]);
  await page.keyboard.press('Tab');
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL(/\/login$/);
}

// Opens a dialog from `trigger` with Enter, checks focus moves into it, closes it with Esc and checks
// that focus returns to the trigger (AC-S3-05).
async function escapeClosesAndRefocuses(page: Page, trigger: Locator) {
  await tabTo(page, trigger);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await focusIsInside(dialog), 'focus moves into the dialog').toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await isFocused(trigger), 'focus returns to the button that opened the dialog').toBe(true);
}

// TEST-S3-05 / AC-S3-05: the Sprint 1 journey with the keyboard only (Tab, Shift+Tab, Enter, Space, Esc).
test('keyboard journey (TEST-S3-05): borrower requests, custodian checks out and records the return', async ({ browser }) => {
  test.skip(!canReset, 'Set E2E_DATABASE_URL so the journey starts from the seeded data.');
  await resetBorrowingData();

  // Borrower: sign in, open an item, submit a request, see it on My Borrowing.
  const borrower = await browser.newPage();
  await keyboardSignIn(borrower, 'borrower');
  await expect(borrower.getByRole('heading', { level: 1, name: 'Catalog' })).toBeVisible();
  await tabTo(borrower, borrower.getByRole('link', { name: 'Request LAP-001' }));
  await borrower.keyboard.press('Enter');
  await expect(borrower.getByRole('heading', { level: 1, name: 'Request equipment' })).toBeVisible();
  await tabTo(borrower, borrower.getByLabel(/Purpose/));
  await borrower.keyboard.type('Keyboard-only accessibility check');
  await tabTo(borrower, borrower.getByRole('button', { name: 'Submit request' }));
  await borrower.keyboard.press('Enter');
  await expect(borrower.getByRole('heading', { level: 1, name: 'My Borrowing' })).toBeVisible();
  await expect(borrower.getByText('Request submitted for LAP-001.')).toBeVisible();
  await expect(borrower.getByTestId('borrow-row').filter({ hasText: 'LAP-001' })).toContainText('Pending');
  await borrower.close();

  // Custodian: Esc closes the dialogs and focus returns; then check out and record the return.
  const custodian = await browser.newPage();
  await keyboardSignIn(custodian, 'custodian');
  await expect(custodian.getByRole('heading', { level: 1, name: 'Requests' })).toBeVisible();
  const row = custodian.getByRole('row').filter({ hasText: 'LAP-001' });
  await escapeClosesAndRefocuses(custodian, row.getByRole('button', { name: 'Reject' }));
  await escapeClosesAndRefocuses(custodian, row.getByRole('button', { name: 'Check out' }));

  await tabTo(custodian, row.getByRole('button', { name: 'Check out' }), { back: true });
  await custodian.keyboard.press('Enter');
  await expect(custodian.getByRole('dialog')).toBeVisible();
  await tabTo(custodian, custodian.getByRole('dialog').getByRole('button', { name: 'Confirm' }));
  await custodian.keyboard.press('Space');
  await expect(custodian.getByText(/Checked out — due/)).toBeVisible();

  await tabTo(custodian, custodian.getByRole('link', { name: 'Loans' }), { back: true });
  await custodian.keyboard.press('Enter');
  await expect(custodian.getByRole('heading', { level: 1, name: 'Loans' })).toBeVisible();
  const loan = custodian.getByRole('row').filter({ hasText: 'LAP-001' });
  await escapeClosesAndRefocuses(custodian, loan.getByRole('button', { name: 'Return' }));
  await custodian.keyboard.press('Enter'); // focus is back on Return
  await expect(custodian.getByRole('dialog')).toBeVisible();
  await tabTo(custodian, custodian.getByRole('dialog').getByRole('button', { name: 'Record return' }));
  await custodian.keyboard.press('Enter');
  await expect(custodian.getByText('Return recorded — LAP-001 is Available.')).toBeVisible();
  await custodian.close();
});

// TEST-S3-06 / AC-S3-06: axe finds no serious or critical WCAG 2.1 A/AA violations on any page.
test.describe('axe (TEST-S3-06)', () => {
  for (const p of PAGES) {
    test(`${p.path}: no serious or critical violations`, async ({ page }) => {
      await open(page, p);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const blocking = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(blocking, blocking.join('\n')).toEqual([]);
    });
  }
});
