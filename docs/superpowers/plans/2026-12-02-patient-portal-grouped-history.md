# Patient Portal Grouped History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Implement the approved grouped portal and three shared, paid historical visits for Isabel.

**Architecture:** Preserve plain-script domain ownership. Owner modules expose bounded sample import helpers, coordinated under the existing transaction/write lock at shared registry initialization. Portal rendering groups existing fields and checks the selected subject's scopes before rendering or downloading.

**Tech Stack:** Plain HTML/CSS/JavaScript, localStorage via HIS.store, Playwright browser harnesses; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-02-patient-portal-grouped-history-design.md` (approved by “go”).

## Global Constraints

- Fictional existing identity only; never enrich owner-entered patients.
- PHP 1,500.00, PHP 1,600.00 and PHP 1,200.00 historical opening amounts, each fully paid; no duplicate charge rows.
- Existing visual identity and fields remain; new group geometry is Addition (not in Figma), ESTIMATED.
- Domain owners write their own keys; financial totals/status come from HIS.ledger.
- Preserve unrelated modified/untracked work; no new external service or dependency.

## Review Focus

- Existing sequential-ID collisions and preserved appointments after reset must not relink history to owner work (task 1 tests).
- Reversed/voided imported payments must never be posted again (task 1 tests).
- Concurrent/failed imports must preserve one coherent graph and permit retry (task 1 tests).
- Guardian category grants must hold on direct hashes, Overview and downloads after revocation (task 2 tests).
- Mobile disclosures must retain key clinical facts, keyboard focus and subject separation (task 2/3 tests).

### Task 1: Shared sample activity

**Files:** `assets/js/registry.js`, `assets/js/data-billing.js`, `assets/js/encounters.js`, `assets/js/ledger.js`; create `scripts/portal-grouped-history-check.mjs`.

**Interfaces:** Domain sample helpers accept the fixed visit descriptor plus explicit links, return `{ok, row, created}` and enforce the versioned source key. `HIS.sampleActivity.ready` resolves `{ok, changed, error?}`; `HIS.sampleActivity.ensure()` retries through `HIS.store.exclusive` and `transaction`. Source keys identify the three fixed dates, while actual IDs are allocated from existing rows.

- [x] Add failing browser assertions for exactly three completed visits, stable repeated/concurrent initialization, collision-safe links, zero historical balance and PHP 4,300 billed/collected delta. Include no-owner-enrichment, partial import, reset, reversal and storage failure cases.
- [x] Run `node scripts/portal-grouped-history-check.mjs`; confirm the missing history/API fails.
- [x] Add fixed sample descriptors and owner-module imports. Initialize legacy stores before staging new records, retain returned IDs, audit once, and expose the ready promise; reject contradictory links without repairing user data.
- [x] Await initialization before affected page render, including staff-first Appointments, Billing, Reports and Profile; preserve existing global appointment handlers.
- [x] Rerun the new harness and relevant ledger/finance/charge/revenue/claims checks. Keep seeds' existing IDs and opening balances intact.

### Task 2: Grouped portal, shared timeline and access

**Files:** `assets/js/portal.js`, `assets/js/patient-history.js`, `assets/js/information.js`, `assets/css/portal.css`; seed-sensitive expectations in `scripts/portal-check.mjs`; task 1 browser suite.

**Interfaces:** `HIS.registry.portalAllows(patientId, scope)` resolves the current account and live guardian grant. `HIS.patientHistory.visits(patientId)` joins explicit shared links to read-only background summaries. Portal helpers produce group headings/index/disclosures and guarded document actions.

- [x] Add assertions for three group headings, one timeline entry per historical visit, matching invoice navigation, real Past/Upcoming filtering, honest empty new patients and category-restricted guardians including direct routes and downloads.
- [x] Group existing content under Current care / Health background / Visit history and Personal & contact / Coverage / Correction requests. Keep prescribed/reported medicines distinct; retain every field and the working correction flow.
- [x] Add wrapping section jumps, keyboard-operable secondary disclosures, desktop two-column/phone stacked panels and target-invoice focus. Default secondary disclosures closed at <=900px, without resize resets.
- [x] Guard Overview/Medical/Appointments/Billing/Documents/Profile and actual document/request actions against live selected-subject scopes, including medical-only and billing-only links. Do not reveal nursing notes/audit rows.
- [x] Run portal and history harnesses, then the new suite; fix failures without weakening ownership or access assertions.

### Task 3: Verification and reviewable delivery

**Files:** design/status/data-model notes and session60 addendum (append only), implementation plan checkboxes; targeted runtime files as needed for verified fixes.

- [x] Run specified domain checks and smoke/visual-check. Identify unavailable pixel baselines explicitly.
- [x] Capture and inspect 1440px/390px screens plus 320px reflow, expanded details and restricted/empty views. Check keyboard navigation, correction request persistence and statement/receipt PDF behavior in isolated browser contexts.
- [x] Perform a defect-first review of the final change; address findings and rerun only affected verification.
- [x] Update factual status/log notes and Obsidian entry, commit the coherent application change, and report verified preview behavior and any release limitation. Do not fold unrelated existing documentation/report artifacts into the commit.
