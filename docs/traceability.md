# LendLab — Requirements-to-Feature Traceability

Version v0.1 — 2026-11-05. Sources: [srs.md](srs.md), [features.md](features.md), Sprint 1 contracts in [sprints/sprint-1/](sprints/sprint-1/).

Sprint 1 rows link to acceptance criteria (AC) and tests (TEST). Later-sprint rows have a feature and sprint allocation now; their AC and tests are written in the Sprint 2/3 contracts.

### Version history

| Version | Date | Change |
|---|---|---|
| v0.1 | 2026-11-05 | Baseline matrix; Sprint 1 AC/TEST links added |
| v0.2 | 2026-11-26 | CHG-01 (Issue #50): BR-04 row and FR-05 links updated; change row added |
| v0.3 | 2026-11-28 | Deliverable 2: Sprint 2 and F-11 rows linked to their AC and tests; §6 verification status with actual test files and results |

## 1. Functional requirements

| Requirement | Statement (short) | Feature(s) | Sprint | AC / planned verification |
|---|---|---|---|---|
| FR-01 | Sign in | F-01 | 1 | AC-01-01, AC-01-02, AC-01-03, AC-01-07 / TEST-01-01…04, TEST-01-09, TEST-01-10 |
| FR-02 | Sign out | F-01 | 1 | AC-01-05 / TEST-01-06, TEST-01-10 |
| FR-03 | Show identity and role home | F-01, F-02 | 1 | AC-01-04, AC-01-08, AC-02-07 / TEST-01-05, TEST-01-10, TEST-02-08 |
| FR-04 | View catalog | F-03 | 1 | AC-03-01…05 / TEST-03-01…06 |
| FR-05 | Request an available item | F-04 | 1 | AC-04-01, AC-04-04, AC-04-07, AC-04-08, AC-04-09 / TEST-04-01, TEST-04-05…08, TEST-04-11…17 |
| FR-06 | View own requests and loans | F-04 | 1 | AC-04-05, AC-04-06 / TEST-04-09, TEST-04-10 |
| FR-07 | Custodian views pending requests | F-05 | 1 | AC-05-01 / TEST-05-01 |
| FR-08 | Custodian checks out | F-05 | 1 | AC-05-02, AC-05-06, AC-05-07 / TEST-05-02, TEST-05-07, TEST-05-08 |
| FR-09 | Custodian rejects with reason | F-06 | 2 | AC-06-01…04, AC-06-06, AC-06-07 / TEST-06-01…04, TEST-06-06…08 |
| FR-10 | Borrower cancels | F-06 | 2 | AC-06-03, AC-06-05, AC-06-07 / TEST-06-03, TEST-06-05, TEST-06-08 |
| FR-11 | Record return | F-07 | 2 | AC-07-02…07 / TEST-07-02…07 |
| FR-12 | Overdue display | F-08 | 2 | AC-08-01, AC-08-02, AC-08-06 / TEST-08-01, TEST-08-02, TEST-08-06 |
| FR-13 | Add / edit items | F-10 | 2 | AC-10-01…04, AC-10-08 / TEST-10-02…05, TEST-10-09 |
| FR-14 | Change item status | F-10 | 2 | AC-10-05, AC-10-06 / TEST-10-01, TEST-10-06, TEST-10-07 |
| FR-15 | Search and filter catalog | F-11 | 3 | AC-11-01…06 / TEST-11-01…06 |
| FR-16 | Inventory summary | F-12 | 3 | AC-12-01 / TEST-12-01 |
| FR-17 | Loan report | F-12 | 3 | AC-12-02…05 / TEST-12-02…06 |
| FR-18 | Item loan history | F-13 | 3 | AC-13-01…04 / TEST-13-01…04 |
| FR-19 | Custodian views active loans | F-07 | 2 | AC-07-01 / TEST-07-01, TEST-07-07 |

## 2. Business rules

| Rule | Statement (short) | Feature(s) | Sprint | AC / planned verification |
|---|---|---|---|---|
| BR-01 | Only Available items can be requested | F-04 | 1 | AC-04-02 / TEST-04-02 |
| BR-02 | One open commitment per item; request reserves item | F-04, F-05 | 1 | AC-04-01, AC-04-03, AC-05-04 / TEST-04-01, TEST-04-03, TEST-04-04, TEST-05-04, TEST-05-06 |
| BR-03 | Checkout only for Pending + Reserved; atomic; once | F-05 | 1 | AC-05-02, AC-05-03, AC-05-05 / TEST-05-02, TEST-05-03, TEST-05-05 |
| BR-04 | Loan length 1 to the category maximum (CHG-01); due date = checkout + days | F-03, F-04, F-05 | 1 | AC-04-04, AC-04-08, AC-04-09, AC-04-10, AC-05-02 / TEST-04-05, TEST-04-06, TEST-04-13…19, TEST-05-02, TEST-05-09 |
| BR-05 | Custodian acts only in assigned locations | F-02, F-05, F-06, F-07, F-10 | 1 (F-06/07/10 in 2) | AC-02-05, AC-02-06, AC-06-04, AC-07-05, AC-10-07 / TEST-02-05, TEST-02-06, TEST-06-04, TEST-07-05, TEST-10-08 |
| BR-06 | Borrower sees only own records | F-02, F-04 | 1 | AC-02-04, AC-04-05 / TEST-02-04, TEST-04-09 |
| BR-07 | Role restrictions on operations | F-02 | 1 | AC-02-02, AC-02-03 / TEST-02-02, TEST-02-03, TEST-02-07 |
| BR-08 | Max 3 open commitments per borrower | F-09 | 2 | AC-09-01…07 / TEST-09-01…07 |
| BR-09 | Rejection reason; release item | F-06 | 2 | AC-06-01…03, AC-06-05 / TEST-06-01…03, TEST-06-05, TEST-06-07 |
| BR-10 | Return sets loan Returned and item Available/Maintenance | F-07 | 2 | AC-07-02…04 / TEST-07-02…04 |
| BR-11 | Overdue definition | F-08 | 2 | AC-08-01, AC-08-02 / TEST-08-01, TEST-08-02 |
| BR-12 | Overdue borrowers cannot request | F-08 | 2 | AC-08-03…05 / TEST-08-03…05, SIT2-03 |
| BR-13 | Status change restrictions | F-10 | 2 | AC-10-05, AC-10-06 / TEST-10-01, TEST-10-06, TEST-10-07 |
| BR-14 | Purpose 5–200 characters | F-04 | 1 | AC-04-04 / TEST-04-07 |

## 3. Non-functional requirements

| NFR | Statement (short) | Feature / responsibility | Sprint | AC / planned verification |
|---|---|---|---|---|
| NFR-01 | bcrypt; never return hash | F-01 | 1 | AC-01-01, AC-01-06 / TEST-01-01, TEST-01-08 |
| NFR-02 | 401 without session, no data | F-01, F-02 | 1 | AC-01-04, AC-02-01 / TEST-01-05, TEST-02-01 |
| NFR-03 | Backend authorization; 403/404, no change | F-02 | 1 | AC-02-02…06 / TEST-02-02…06 |
| NFR-04 | 8 h expiry; logout revokes | F-01 | 1 | AC-01-04, AC-01-05 / TEST-01-05, TEST-01-06, TEST-01-07 |
| NFR-05 | No double reservation / loan under concurrency | F-04, F-05, F-06, F-07, F-09 | 1, 2 | AC-04-03, AC-05-04, AC-06-06, AC-07-04, AC-09-06 / TEST-04-03, TEST-04-04, TEST-05-04, TEST-05-06, TEST-06-06, TEST-07-04, TEST-09-06 |
| NFR-06 | Data survives restart and redeploy | SYS-01, SYS-02 | 1 / Lab 5 | SIT-02 (manual, Sprint 1); Lab 5 C-05 |
| NFR-07 | Catalog p95 < 500 ms at 200 items | F-11 | 3 | TEST-11-07 |
| NFR-08 | Usable at 375 px and 1280 px | SYS-03 | 2 / 3 | AC-S3-01…03 / TEST-S3-01…03 |
| NFR-09 | Settings from environment; no secrets in Git | SYS-01, SYS-02 | 1 / Lab 5 | SDS §8 review; `.env.example`; Lab 5 C-03 |
| NFR-10 | Keyboard and contrast | SYS-03 | 3 | AC-S3-04…06 / TEST-S3-04…06 |
| NFR-11 | Standard JSON error shape | SYS-01 | 1 | Asserted in every negative API test (e.g. TEST-01-02, TEST-04-02) |
| NFR-12 | Docker image on Cloud Run + Cloud SQL | SYS-02 | Lab 5 | Lab 5 evidence |

## 4. Coverage check

| Check | Result (v0.1) |
|---|---|
| Every FR (19), BR (14), and NFR (12) is mapped to at least one feature or system responsibility | ✅ Yes |
| Every Sprint 1 requirement has at least one AC and one planned automated test | ✅ Yes (NFR-06 and NFR-09 are also checked manually / by review in Sprint 1) |
| Requirements without a feature | None |
| Approved changes since baseline | CHG-01 (below) |

## 5. Approved changes

| Change | Date | Requirement | Old → new | Reason | Issue / impact |
|---|---|---|---|---|---|
| CHG-01 | 2026-11-26 | BR-04 | 1–14 days for every item → 1 to the category maximum (Laptop 7, Camera 3, Projector 3, Microcontroller Kit 14) | Cameras and projectors are scarce and needed for short events | #50 / [labs/lab07/impact.md](labs/lab07/impact.md) |

## 6. Verification status at Deliverable 2 (2026-11-28)

Status words: **Planned** (contract and tests specified, not implemented), **Implemented** (code merged to `staging`), **Tested** (its automated tests exist, ran and passed in CI on the stated commit), **Checked** (verified by a recorded local run or manual check, not in CI; the evidence is named). An unexecuted test is never counted as Tested or Checked.

| Requirement(s) | Feature | Sprint | Actual test files (level) | Status | Result and version |
|---|---|---|---|---|---|
| FR-01…08, BR-01…07, BR-14, NFR-01…05, NFR-11 | F-01…F-05 | 1 | `server/tests/unit/*`, `server/tests/api/{auth,access,items,categories,requests,checkout,constraints}.test.ts`, `client/src/**/*.test.tsx` | Tested | Pass in CI on every Sprint 2 PR (#67–#73); the release-candidate run is planned after the `staging` → `main` merge |
| BR-04 (CHG-01) | F-04 | Lab 7 | `loanLength.test.ts`, `requests.test.ts`, `items.test.ts`, `checkout.test.ts`, `constraints.test.ts`, `RequestPage.test.tsx` | Tested | Pass; released in `v0.1.1` |
| FR-09, FR-10, BR-09 | F-06 | 2 | `rejectCancel.test.ts` (API), `requestInput.test.ts` (unit), `CustodianRequestsPage.test.tsx`, `MyBorrowingPage.test.tsx` | Tested | PR #67 CI 46137677125 pass |
| FR-11, FR-19, BR-10 | F-07 | 2 | `returns.test.ts`, `CustodianLoansPage.test.tsx` | Tested | PR #68 CI 46138115785 pass |
| FR-12, BR-11, BR-12 | F-08 | 2 | `overdue.test.ts` (unit + API), `MyBorrowingPage.test.tsx`, `RequestPage.test.tsx` | Tested | PR #69 CI 46138578909 pass |
| BR-08 | F-09 | 2 | `borrowingLimit.test.ts` (unit + API), `MyBorrowingPage.test.tsx`, `RequestPage.test.tsx` | Tested | PR #70 CI 46138977559 pass |
| FR-13, FR-14, BR-13, BR-05 | F-10 | 2 | `itemStatus.test.ts` (unit), `inventory.test.ts` (API), `InventoryPage.test.tsx` | Tested | PR #71 CI 46139536222 pass |
| NFR-08 | SYS-03 | 2 | `client/e2e/responsive.spec.ts` (Playwright, 17 checks) | Tested (E2E in CI, `e2e` job, #85) | 17/17 on the dev servers, commit `7390a49` |
| FR-15 | F-11 | 3 | `search.test.ts` (API), `CatalogPage.test.tsx` | Tested | PR #72 CI 46140036141 pass |
| NFR-07 | F-11 | 3 | `server/tests/perf/catalog.perf.ts` (`npm run test:perf`, 200 items, 200 GETs over HTTP) | Tested (local + CI step) | Local 10 Dec: p95 7.6 ms, max 15.4 ms (limit 500 ms); issue #83 |
| FR-16, FR-17 | F-12 | 3 | `server/tests/api/reports.test.ts` (API, 7), `server/tests/unit/reportRange.test.ts` (unit, 14), `client/src/pages/ReportsPage.test.tsx` (component, 4); `/custodian/reports` in `client/e2e/responsive.spec.ts` | Tested | PR #93 CI 48831125239 pass (E2E 32 passed, 0 skipped) |
| FR-18 | F-13 | 3 | `history.test.ts` (API), `ItemHistoryPage.test.tsx`, `InventoryPage.test.tsx` | Tested | PR #81 CI 47199519646 pass |
| NFR-10 | SYS-03 | 3 | `client/e2e/a11y.spec.ts` (E2E, 21: TEST-S3-04 labels and headings on 10 pages, TEST-S3-05 keyboard journey, TEST-S3-06 axe WCAG 2.1 A/AA on 10 pages, `/custodian/reports` included) | Tested | PR #94 CI 48845726912 pass (E2E 49 passed, 0 skipped); axe found no serious or critical violations; dialogs fixed for focus and Esc |
| NFR-06, NFR-09, NFR-12 | SYS-01, SYS-02 | 1 / Lab 5 | Post-deploy checks, pipeline, `.env.example` review | Checked (manual + pipeline) | Lab 5 evidence (C-03, C-05); a re-check is planned after the Deliverable 2 release is deployed |

**Coverage gaps at this checkpoint:** none of the planned Sprint 3 items are left once PR #94 is merged (F-12 and NFR-10 are tested). E2E tests (Sprint 1 journey, SYS-03 and the rest of `client/e2e`) run in CI in the `e2e` job (TD-1, #85).
