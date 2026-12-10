// SYS-03 (Sprint 2 part), NFR-08: TEST-S3-01 no horizontal scrolling at 375 px and 1280 px on every page,
// TEST-S3-02 the mobile Menu reaches every link. Contract docs/sprints/sprint-2/SYS-03-responsive.md.
// Needs E2E_PASSWORD (the seed password) and both dev servers running (see README, "End-to-end tests").
import { expect, test, type Page } from '@playwright/test';

const PASSWORD = process.env.E2E_PASSWORD ?? '';
test.skip(!PASSWORD, 'Set E2E_PASSWORD to the DEMO_USER_PASSWORD used when seeding the database.');

const VIEWPORTS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'laptop', width: 1280, height: 800 },
];

const PAGES = [
  { role: 'none', path: '/login', heading: 'Sign in' },
  { role: 'borrower', path: '/catalog', heading: 'Catalog' },
  { role: 'borrower', path: '/catalog/1/request', heading: 'Request equipment' },
  { role: 'borrower', path: '/my', heading: 'My Borrowing' },
  { role: 'custodian', path: '/custodian/requests', heading: 'Requests' },
  { role: 'custodian', path: '/custodian/loans', heading: 'Loans' },
  { role: 'custodian', path: '/custodian/inventory', heading: 'Inventory' },
  { role: 'custodian', path: '/custodian/reports', heading: 'Reports' }, // F-12
  { role: 'borrower', path: '/no-such-page', heading: 'Page not found' },
] as const;

async function signIn(page: Page, role: 'borrower' | 'custodian') {
  const email = role === 'borrower' ? 'borrower1@lendlab.test' : 'custodian.hw@lendlab.test';
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} ${vp.width} px`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const p of PAGES) {
      test(`no horizontal scroll on ${p.path} (TEST-S3-01 / AC-S3-01)`, async ({ page }) => {
        if (p.role !== 'none') await signIn(page, p.role);
        await page.goto(p.path);
        await expect(page.getByRole('heading', { level: 1, name: p.heading })).toBeVisible();
        await page.waitForTimeout(500); // let lists finish loading (no networkidle: the Vite dev server keeps a socket open)
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        const dir = process.env.E2E_EVIDENCE_DIR;
        if (dir) await page.screenshot({ path: `${dir}/S3-${vp.width}-${p.path.replace(/\W+/g, '_')}.png`, fullPage: true });
      });
    }
  });
}

test.describe('phone menu', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the Menu button opens every custodian link (TEST-S3-02 / AC-S3-02)', async ({ page }) => {
    await signIn(page, 'custodian');
    for (const [link, heading] of [
      ['Requests', 'Requests'],
      ['Loans', 'Loans'],
      ['Inventory', 'Inventory'],
    ]) {
      const nav = page.getByRole('navigation');
      await expect(nav.getByRole('link', { name: link })).toBeHidden();
      await page.getByRole('button', { name: 'Menu' }).click();
      await nav.getByRole('link', { name: link }).click();
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
  });
});
