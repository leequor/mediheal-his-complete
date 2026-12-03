# Project status - MediHeal HIS

> **2026-12-03 final design audit published (session 61):** Audit fix `5774145` is live through release `ac0c3ff` on `leequor/mediheal-his-complete` main. [Pages run 46902127009](https://github.com/leequor/mediheal-his-complete/actions/runs/46902127009) succeeded on December 2, 2026; verification resumed after a server restart on December 3. All 16 changed runtime files match committed hashes. Fresh release checks passed 487 assertions, design lint across 26 pages and smoke across 28 routes; live verification passed 109 focused, 29 general and two resumed-flow error assertions. Live desktop/phone/tablet/landscape screenshots were inspected. The portal intermediate-width table clipping is now resolved on the published site. Historical baseline PNGs remain unavailable; full browser/device/accessibility conformance is unverified. See `GITHUBPROGRESS-session61-addendum.md` for evidence and test limits. This supersedes the audit's local-only status below.

> **2026-12-02 final design audit (session 61, local):** Repaired truncated Charges/Configuration labels, directory-initial centering, intermediate-width portal laboratory tables, narrow appointment fields, Claims/Personnel dialog containment, missing shared modal styles on eight module pages, and raw claim/payroll dates. Post-fix scans cover 377 route/view/role samples and 215 dialog/viewport states with zero detected layout issues; numeric alignment passed 98 samples/148 column checks. All 824 focused/domain/interaction assertions passed, design lint found 0 issues across 26 pages, and smoke passed 28 routes. Desktop/phone/lower-section/dialog screenshots were inspected. Historical baseline PNG comparisons still skip; full browser/device and accessibility conformance are unverified. These audit fixes are local and have not been pushed or deployed; published portal status below is unchanged. See `GITHUBPROGRESS-session61-addendum.md` for exact scope and evidence.

> **2026-12-02 portal release (session 60):** The approved grouped/shared-history feature and current-care-first cleanup (`f15fe5f`, `ec1bba5`) are published on `leequor/mediheal-his-complete` main through release `e9fe0e0`. [GitHub Pages run 46864627688](https://github.com/leequor/mediheal-his-complete/actions/runs/46864627688) succeeded. All 18 changed runtime files match committed bytes at https://leequor.github.io/mediheal-his-complete/. Fresh release checks passed 528 assertions, 28 smoke routes and design lint; live checks passed 37 focused portal assertions plus 29 general deployed assertions with explicit content-readiness waits. Desktop/390px/320px portal screenshots were inspected. Historical pixel baselines are absent; inherited intermediate-width lab-table clipping and browser-local fictional-data limitations remain. This entry supersedes earlier local-only statements for this portal feature. Evidence and test-wait limitations: `GITHUBPROGRESS-session60-addendum.md`, Turn 7 publication.

> **2026-12-02 patient-history release:** Commit `d9d30b8` is deployed to https://leequor.github.io/mediheal-his-complete/. GitHub Pages workflow `46819766727` succeeded; all 9 changed runtime files match the live bytes and the deployed-browser suite passed 29/29. The patient profile and portal history were verified in-browser at desktop and phone widths; 390px profile showed no horizontal overflow or page errors. Local feature checks: patient history 39/0, portal 40/0, clinical 53/0, profile actions 41/0; design lint 26 pages/0 findings and smoke 28 pages clean. Historical pixel baselines are unavailable. This remains a fictional-data, browser-local demo. See `GITHUBPROGRESS-session59-addendum.md` for evidence.

> **2026-12-02 published demo update:** The approved Philippine interface and workflow refinements are deployed from runtime commit `78b3902` to https://leequor.github.io/mediheal-his-complete/. The Pages workflow succeeded, all 95 changed runtime files match the committed bytes on the live site, and 29 deployed-browser checks passed. Registration, appointment entry, Laboratory, Billing and Reports were captured at 1440px and 390px with no document overflow, script errors or failed responses; selected screenshots were visually inspected. Current domain checks passed. Historical pixel baselines remain absent, and this remains a synthetic-data, browser-local demonstration. See `GITHUBPROGRESS-session58-addendum.md`; earlier local-only entries below are historical.

**As of:** 2026-11-25, independent audit fixes (session 46).
**Branch:** `main`; audited fixes `54d4f21` and responsive follow-up `927acc9` are published and verified on GitHub Pages. See [AUDIT-RELEASE.md](AUDIT-RELEASE.md).
**Surface:** 28 static pages, 68 JavaScript modules.
**Data:** fictitious only, persisted in `localStorage` across reloads, tabs and sign-out. No server database.

This document describes what the code actually does. It is written from the repository, not from
earlier progress reports. Where a capability is simulated, it says so.

---

## 1. What the system is

A desktop-first demonstration of a Philippine hospital information system, built as a static site
with no build step. It runs from any static host and from `file://`-equivalent local serving.

Every screen is a page; every workflow is a JavaScript store plus a page script. There is no
framework, no bundler and no server. Persistence is `localStorage`, so two browser profiles are two
hospitals and a cleared cache is a new one. That is a demonstration property, not a defect to fix
inside this architecture.

## 2. Verified working

The following were exercised end to end by the test harnesses in this repository (§6) and by
inspection of rendered screenshots.

### Identity and access
- 12 roles, one seeded demo account each, email + password sign-in, session persistence (30-day
  "keep me signed in", 12-hour tab session otherwise), sign-out, audit of sign-in and failure.
  (Session 43 merged Hospital Administrator into Super Administrator, Receptionist into Front Desk &
  Registration, and Cashier into Billing & Finance. See `GITHUBPROGRESS-session43-addendum.md`.)
  HR and Payroll were split again into **HR Officer** (verify & submit attendance) and
  **Accounting / Payroll** (compute & release payslips), following the instructor's hand-off process.
- Page-level and navigation-level role scope. A role that is not allowed a page is redirected to its
  home before render.
- Account administration: create, edit, deactivate, reset password. The last active Super
  Administrator cannot be demoted or deactivated.

### Patient identity
- One patient registry (`mh_patients`) that `HIS.patients` is re-pointed at, so no module can see a
  different list. 13 seeded identities, including the clinical sample patients previously missing from the registry.
- Registration with duplicate detection (same surname + date of birth = probable; same full name or
  same mobile = possible). Nothing merges automatically.
- Portal accounts link through `account.patientId`; guardian links live in their own table with an
  authorisation scope. Surname and phone number are explicitly not authorisation.

### Clinical
- Appointments: book, confirm, reschedule, cancel.
- Consultation: queue, patient summary, diagnosis dialog, saved diagnosis persisted per patient.
- Treatment plans and nursing care records.
- Laboratory: order → collect → process → result → validate → release, with mechanical
  abnormal/critical flagging, critical acknowledgement, cancellation with a stated billing policy,
  and corrected results that archive the released value.
- Pharmacy: batch-level stock, first-expiry-first-out, prescription verify/reject/dispense, partial
  dispensing, returns that reverse one dispensing event, expired-batch disposal, stock movements.

### Inpatient (M12)
- Admission with diagnosis, attending, payer and bed assignment; one active admission per patient.
- 172 configured beds across six wards; occupancy derived from the active admission.
- Transfer with history; discharge with final accrual, bed release and encounter completion;
  discharge reversal when the bed is still free.
- Room-and-board and nursing accrual per billable day, idempotent, at the bed rate in force at the
  noon cutoff.

### Revenue (M11 + M12)
- Charge master with effective dates for consultation, room and nursing; laboratory prices in the
  laboratory catalogue with the same date field.
- Every charge names an encounter, carries a price snapshot, and is either assigned to an invoice or
  in the unbilled queue.
- Assignment and unassignment are audited and require a reason; assignment to another patient's
  invoice is refused; double assignment is refused.
- Invoices are persistent and can be opened for an episode.
- Payments, partial payments, electronic intents awaiting confirmation, refunds, credits, coverage
  and discounts — each its own transaction kind, never conflated.
- One invoice total definition (`ledger.invoiceAmount`) read by Billing, Reports, Claims and the
  portal.

### Claims (M10)
- 13-state lifecycle with role-gated transitions, document checklist, follow-up dates, partial
  approval, denial and appeal.
- Settlement posts coverage once, keyed by claim id, capped at the outstanding balance, with the
  excess recorded as unapplied.

### Workforce (M8–M10.4)
- Salary master with pay basis, schedule and effective-dated policy.
- Attendance register with day types, overtime, night differential, timesheet approval and
  corrections that reopen the timesheet.
- Payroll runs: draft → reviewed → approved → released, version history, blocked list, printable
  payslips, off-cycle correction runs linked to a released run.
- Statutory tables with a cited source and an effective date for every rule.

### Reporting and portal
- Reports derive every figure from the owning module: invoices and collections from the ledger,
  unbilled value from charges, occupancy from admissions.
- Patient portal: six views, own records only, released laboratory results only, no staff notes, no
  audit rows.

### Administration
- Accounts, departments, laboratory catalogue, pharmacy stock, tariffs, beds.
- **Configuration screen** (`settings.html`): the charge master, and a read-only inventory of what is
  seeded from code.

#### What an administrator can actually do

The Configuration screen administers **one** thing: service tariffs. Everything else on it is
reported, not editable. This table is the contract; the screen states the same boundary in its
subtitle and its card headings.

| Setting | Create | Edit | Deactivate | View | Where |
|---|---|---|---|---|---|
| **Service tariff price** | append a new effective-dated row | ✗ — a row is never edited | ✗ — a price is superseded, never deleted | ✓ current price + full per-code history | Configuration |
| **Tariff code** | ✗ from the screen (`tariffs.setPrice()` accepts one; the dialog only offers existing codes) | ✗ | ✗ | ✓ | — |
| Laboratory catalogue | ✗ | ✗ | ✗ | ✓ count, read-only | `assets/js/lab.js` `CATALOG` |
| Bed inventory | ✗ | ✗ | ✗ | ✓ count, read-only | `assets/js/admissions.js` `WARDS` |
| Payroll policy | ✗ | ✗ | ✗ | ✓ count, read-only | `assets/js/payroll-calc.js` `POLICIES` |
| Departments | ✗ | ✗ | ✗ | ✓ count, read-only | `assets/js/data-departments.js` |
| User accounts | ✓ | ✓ | ✓ deactivate (never delete) | ✓ | Accounts |
| Patient records | ✓ | ✓ | ✗ | ✓ | Registration |
| Pharmacy stock | ✓ receive a batch | ✓ adjust | ✓ dispose an expired batch | ✓ | Pharmacy |
| Bed state | n/a | ✓ cleaning / maintenance / available | n/a | ✓ | Admissions |
| Bed assignment | ✓ admit | ✓ transfer | ✓ discharge | ✓ | Admissions |

**Why the catalogue and the beds are not editable here.** Adding a laboratory test or a bed is a
change to a fixed property of this demonstration facility, not a routine operational setting. Making
them editable would require a catalogue editor, validation, and a decision about what happens to
orders already placed against a retired test — none of which exists. Rather than half-build it, the
screen lists them with their counts and names the file each one lives in, so the boundary between
"administrable" and "compiled in" is visible instead of implied. This is recorded as the top item in
`docs/COMPLETION-ROADMAP.md` §2.1.

**Tariff changes are effective-dated and never rewrite history.** A price change appends a row with
an `effectiveFrom` date. `priceFor(code, date)` returns the latest row in force on that date, and
every charge copies the resolved price into its own `priceSnapshot`. `revenue-check.mjs` §9 proves
all four properties after a change through the real dialog: the earlier price is unchanged, the new
price applies from its date, an existing charge keeps its snapshot, and a charge raised afterwards
uses the new price.

### Presentation and copy

Every screen was audited for wording that exposed the build rather than the product. Removed:

- **Milestone labels in the UI** — invoice lines read "from Consultation (M2)" and "from Ward / bed
  assignment (M3)"; they now read "Consultation — Dr. L. Laureta", "Room and board — private, 3 days".
- **Source paths on screen** — the Configuration screen printed `assets/js/lab.js · CATALOG` against
  each read-only row; it now describes what the setting is.
- **"Figma" in user-facing text** — the invoice fallback said "not in the main Figma frame", the
  Departments and Profile buttons carried tooltips reading "Opens a state frame in Figma; not built
  yet" (both buttons do work), and a consultation tooltip said "not drawn in Figma".
- **Developer notes in dialogs** — the appointment editor's subtitle read "Temporary form. Figma has
  no edit screen yet."
- **"Demo" / "synthetic" / "seeded"** — replaced throughout with "sample" and, where a disclosure is
  genuinely needed, a plain sentence: *"Sample data · all records fictitious"*.
- **An implementation note on Accounts** that described the password digest and pointed at
  `docs/AUTH.md`, rewritten as a product note about deactivation and the audit log.

Two labels were aligned with their pages: the navigation item **Staff** became **Attendance** (the
page heading and title already said Attendance), and the page title of `staff.html` no longer reads
"Staff – MediHeal HIS".

Internal documentation, source comments and test scripts were left intact — the audit applies to what
a visitor sees.

## 3. Simulated, and labelled as such

| Capability | What actually happens |
|---|---|
| Authentication | FNV-1a digest compared in the browser. A session can be forged from devtools. |
| Authorisation | A JavaScript allowlist. Not a security boundary. |
| Insurer submission | A claim state machine. Nothing reaches PhilHealth eClaims. |
| Payments | Rows in `localStorage`. No bank, no gateway, no settlement file. |
| Payroll | Reproducible from published rules; not reviewed by a Philippine practitioner; not a compliance claim. |
| Laboratory results | Typed by a person. The flag is a comparison against a printed range, not an interpretation. |
| Stock | A local batch table. No procurement, no supplier feed. |

## 4. Not implemented

These are honest gaps, not bugs:

- **Payroll proration** for new hires and separations — no hire/separation date on the record.
- **Article 83 sixth-day premium** — undetermined; the employer's city population is not on record.
- **15 regional wage orders** — registered but refused as `unverified`.
- **Pag-IBIG Circulars 274/460** — primary sources unread (the site is behind a reCAPTCHA).
- **Partial pharmacy returns** — refused rather than approximated.
- **Charge credit notes** — reversal is a void, not a negative line.
- **VAT per charge line** — the invoice's opening VAT is unchanged by charges.
- **Payer-specific price tiers** — one price per code.
- **Bed reservation, housekeeping workflow, inter-facility transfer.**
- **Real-time multi-user concurrency** — impossible in `localStorage`.

## 5. Known defects and limitations

| Item | Effect | Status |
|---|---|---|
| Client-side auth | Anyone can forge a session | Documented, not fixable in a static demo |
| `localStorage` | Browser-profile data, limited quota, no cross-tab write lock | Architectural; see sections 5.1 and 5.2 |
| Admin tables below 1440px | Stack into unlabelled blocks | Shared with Laboratory, Pharmacy, Claims, Accounts, Audit, Reports, Admissions, Configuration |
| Laboratory tariff lives in `lab.js` | Not in the charge master | Deliberate: the catalogue already holds a price per test |
| Two seeded admissions | Room and board already inside their invoice opening amount | Marked `legacyBilledThrough`; accrual skips those dates |
| Demo clock | `HIS.today` = 31 Aug 2026, pinned 14:00 for admissions | Real timestamps are still used for event `at` fields elsewhere |

### 5.1 Concurrency — what this store cannot do

Browser records are shared between tabs in the same profile. Domain operations stage related writes and restore prior bytes on an ordinary storage-write failure. They do not provide a cross-tab lock, a server transaction or recovery from a browser/process crash midway through a commit. Sequential edits to different nursing patients merge into the latest store; simultaneous writers can still race.

A production system requires a server database, transactional constraints and server authorization. See [ARCHITECTURE.md](ARCHITECTURE.md).

### 5.2 Where the data lives, and what survives

| Moment | What happens |
|---|---|
| First visit | Missing stores seed their synthetic records |
| Navigation, refresh, closing/reopening a tab | Records persist in this browser profile |
| Sign out | Authentication ends; patient, clinical, workforce and financial records persist |
| Reset sample data | Demo stores reset; owner registrations, bookings, self-registered patients and matching patient accounts are preserved |
| Full reset with includeOwner | Every registered record store clears |
| Clear browser storage / another browser profile | Separate or empty dataset |

Authentication is separate: remembered sessions use localStorage for 30 days; other sessions use sessionStorage for 12 hours. Clinical and financial records use localStorage in both cases.

## 6. Verification

Run with `PW=<path to playwright-core>` set (see `README.md`). Counts are the actual output.

| Harness | Assertions | Proves |
|---|---|---|
| `smoke.mjs` | 28 pages | No console errors, no overflow, no dead controls |
| `roles-check.mjs` | 110 | Every role reaches its allowlist, blocked elsewhere |
| `auth-check.mjs` | 25 | Sign-in, session, expiry, audit |
| `clinical-check.mjs` | 53 | Laboratory and pharmacy rules, integration with treatment |
| `finance-check.mjs` | 31 | One money chain across Billing, Reports and the portal |
| `portal-check.mjs` | 40 | Patient identity, guardians, documents |
| `payroll-check.mjs` | 89 | Payroll arithmetic against hand-calculated figures |
| `claims-check.mjs` | 43 | Claim machine, role gates, settlement boundary |
| `ledger-check.mjs` | 46 | Payments, refunds, coverage, idempotency, invariants |
| `charges-check.mjs` | 44 | Clinical activity becomes a charge, once; unbilled persistence |
| `revenue-check.mjs` | 81 | Charge master, consultation billing, ADT, accrual, queue, returns, tariff change |
| `adt-boundary-check.mjs` | 64 |
| `qa-check.mjs` | 91 | Sign-in routes, appointment counts, avatars, role notifications, dashboard sources, bed dialog, payslip modal, build-text sweep |
| `qa-final-check.mjs` | 73 | Payslip archive inspected byte-for-byte, duplicate submit, notification read/read-all/switch, fresh-session isolation, Departments as dept head, both sign-in routes |
| `qa-nav-check.mjs` | 115 |
| `exhaustive-controls-check.mjs` | 36 |
| `claims-modal-stack-check.mjs` | 76 | Nested modal layering, real clicks and hit tests, validation contract, stack cleanup | Control census, row-action targeting, claim dialog geometry and outcomes, repeat and permission guards | Avatar ink-centroid centring, per-account profile identity, notification destination and read-versus-done, role scoping | Noon cutoff edges, transfer pricing, idempotency, reopen, reload, derived occupancy, two-tab lost update |
| `acceptance-audit.mjs` | 181 | Independent M10 acceptance |
| `m10-1-audit.mjs` | 77 | Pag-IBIG tiers, wage floor, corrections, negative balances |
| `m10-2-audit.mjs` | 78 | Wage conversion factors and boundaries |
| `m10-3-audit.mjs` | 75 | Divisor per purpose, compensation types, regional orders |
| `m10-4-audit.mjs` | 54 | Hour classification, absence basis, Article 83 |
| `a11y-check.mjs` | 27 pages | 0 axe violations |
| `responsive-check.mjs` | 140 | 28 pages × 5 widths, no overflow |
| `visual-check.mjs` | 28 pages | Pixel diff against `qa/baseline` at 1440 and 1366 |
| `buttons.mjs` | all pages | 0 dead controls |

Historical harness totals above are not a current release result. Session 46 results, test commands and limitations are recorded in [AUDIT-RELEASE.md](AUDIT-RELEASE.md).

## 7. Where to start reading

| Document | Contents |
|---|---|
| `docs/ARCHITECTURE.md` | How the modules fit together, load order, the money chain |
| `docs/FEATURE-MATRIX.md` | Every feature and its real state |
| `docs/COMPLETION-ROADMAP.md` | What remains, in priority order |
| `docs/CHARGES.md` | Charge model, encounter association, unbilled queue |
| `docs/ADMISSIONS.md` | Admission, beds, transfers, discharge, the noon cutoff |
| `docs/CLAIMS.md` | Claim lifecycle and the financial boundary |
| `docs/PAYROLL.md` | Statutory tables, divisor policy, hour classification |
| `docs/DATA-MODEL.md` | Every store, record shape and invariant |
| `docs/DESIGN-LOCK.md` | The visual contract |
| `docs/AUTH.md` | What the demo's auth is and is not |

## Patient history enrichment — 2026-12-02

Thirteen fictional patients now have explicit background history and dated prior visits; profiles, Consultation history, patient portal and profile PDF read an access-scoped projection of current owner-module records. New patients get no invented diagnoses or observations. Active guardian chart access requires the `medical` scope; revocation and billing-only scope are denied. Patient-history checks 39/0 (including PDF export), portal 40/0, clinical 53/0 and profile actions 41/0 pass; design lint 26 pages/zero findings, smoke 28 routes clean. See `PATIENT-HISTORY-2026-12-02.md` and `GITHUBPROGRESS-session59-addendum.md`. PDF handoff copy: `C:/Users/nekoc/OneDrive/Desktop/MediHeal_HIS_System_Design_Case_Study.pdf`. Feature code and local verification are ready; publication and live verification are pending.

## 2026-12-02 session 60 implementation completion (local)

This entry supersedes the earlier proposal-only statement at the top for this feature. The owner-approved grouped Medical Record/My Profile and three linked paid historical visits for Isabel are implemented in the philippines-preview worktree. Shared records add PHP 4,300 billed/collected and zero outstanding to an unmodified baseline. Guardian scopes, matching-invoice navigation, correction requests, empty histories and safe migration/retry behavior are verified.

510 domain/interaction assertions passed across ten suites; smoke covered 28 clean routes and design lint reported 26 pages/0 findings. The independent review's stale retry display and Manila-date sort defects have failing-then-passing regression proof. Desktop/phone/expanded/empty/restricted screenshots were inspected; 320px reflow passes. Historical visual comparisons were skipped for absent baseline images. A transient five-second profile-actions readiness timeout remains an intermittent test-harness limitation; the complete private-server rerun passed 41/41.

Preview: http://127.0.0.1:8770/ (portal.js verified against worktree bytes). No push or deployment; the published release entries above remain the live-release authority. This remains a fictional-data, browser-local demonstration. Details: GITHUBPROGRESS-session60-addendum.md.

## Patient portal hierarchy cleanup — 2026-12-02 (local)

The owner's approved current-care-first redesign is implemented locally. Medical Record now has one highlighted visit/diagnosis/next-step summary, exposed allergy severity/critical results, quieter supporting rows and separate background/history. My Profile has consolidated contacts, labeled PhilHealth/HMO coverage and one correction shortcut. Existing displayed information and guardian/document scopes are preserved.

Fresh verification: grouped history **107/107**, patient history **40/40**, portal **41/41** (188 assertions); smoke **28 routes clean**; design lint **26 pages/0 findings**. Desktop/390px/320px, expanded, empty and restricted screenshots were inspected; independent review found no introduced defects and compared displayed values across 13 patients. Historical pixel comparisons all skipped for missing PNG baselines. Existing intermediate-width laboratory-table clipping remains; full accessibility conformance and human acceptance are unverified.

Preview `http://127.0.0.1:8770/` serves JS/CSS identical to this worktree. Local commit only, no push or deployment. Published-release entries above remain the live authority. This entry supersedes proposal/awaiting-implementation wording for the hierarchy cleanup only; details and evidence are in `GITHUBPROGRESS-session60-addendum.md`.
