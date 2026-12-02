# Patient Portal Information Hierarchy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Medical Record and My Profile pages easier to scan by prioritizing current care, removing repeated facts/actions, and balancing profile content.

**Architecture:** Keep the existing static portal and shared store APIs. Recompose the `R.medical` and `R.me` renderers in `assets/js/portal.js`, then adjust only the grouped-record CSS in `assets/css/portal.css`. Extend the existing isolated browser suite to pin the new hierarchy and preserve its data, scopes and interactions.

**Tech Stack:** Plain JavaScript, HTML, CSS, Playwright browser harness. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-02-patient-portal-information-hierarchy-redesign.md` (owner approved; local only).

Execution record: completed locally on 2026-12-02; see session 60 addendum. Initial renderer edits preceded the new assertions during continuation, so strict test-first execution is not claimed. The prior committed renderer failed the summary assertion; candidate visit-date and statement-target regressions were observed failing before their fixes.

## Global Constraints

- Keep the current portal destinations, MediHeal blue/marble identity, typefaces, data sources and working interactions.
- Keep all unique existing clinical and profile facts available; do not change shared records, ledger calculations, authorization policy, staff screens or seed data.
- Keep allergy warnings, critical validated results, current diagnosis and next step outside disclosures.
- No push or deployment as part of this cleanup.

## Review Focus

- An active emergency/allergy or critical result must remain visible when secondary details are closed.
- A medical-only guardian must not see financial data after the timeline is recomposed.
- Empty new-patient content must remain honest and must not acquire sample clinical facts.
- Contact, address, emergency contact and coverage fields must remain reachable on narrow screens.
- Correction request selection, validation, feedback and history must survive moving to a single request area.

---

### Task 1: Recompose the portal record pages

**Files:**
- Modify: `assets/js/portal.js` (`R.medical`, `R.me`)
- Modify: `assets/css/portal.css` (grouped record section styles only)
- Test: `scripts/portal-grouped-history-check.mjs`

**Interfaces:** Keep the existing `HIS.patientHistory.get/visits`, `HIS.registry.portalAllows`, `HIS.ledger`, `block()`, `group()`, `index()` and `disclosure()` interfaces unchanged.

- [x] **Step 1: Write the failing hierarchy assertions.** Assert that Medical Record has one prominent `.pt-current-summary` with the visit date/status, diagnosis and next step; supporting visit fields are in a single disclosure; and the chronological timeline remains one row per linked visit. Assert My Profile has exactly one correction jump, one combined contact composition, and one PhilHealth/HMO coverage composition.
- [x] **Step 2: Run the grouped suite and confirm RED.** Run `node scripts/portal-grouped-history-check.mjs`. Expected: the existing layout fails the new selectors/counts; existing history and authorization checks still run until the first assertion failure.
- [x] **Step 3: Recompose Medical Record.** In `R.medical`, render a concise current-visit summary first from canonical chart/encounter fields. Remove those repeated fields from the equally prominent consultation block; place remaining unique consultation details and medication administration in labeled secondary disclosures. Arrange treatment, prescription, observation and validated-result content into a compact supporting-care area. Keep allergy and critical/released results exposed; retain every unique fact and existing authorization guard.
- [x] **Step 4: Recompose My Profile.** In `R.me`, combine patient/contact and emergency-contact fields into one responsive contact composition with address as secondary details on phones. Present PhilHealth and HMO in one balanced coverage composition. Keep one correction shortcut targeting the existing request area; put the existing form and request history together there.
- [x] **Step 5: Simplify the group CSS.** Create a clear distinction between the current-visit summary, supporting-care details and dated visit rows. Balance internal desktop columns and stack them in reading order at <=900px; preserve existing colors, focus styles and no-overflow behavior.
- [x] **Step 6: Run the grouped suite.** Run `node scripts/portal-grouped-history-check.mjs`. Expected: the new hierarchy assertions and existing import, finance, guardian, document, keyboard, empty-state and 320/390px checks all pass.

### Task 2: Verify and record the cleanup

**Files:**
- Modify: `docs/GITHUBPROGRESS-session60-addendum.md` (append outcome)
- Modify: `docs/PROJECT-STATUS.md` only via a clean additive session 60 entry if needed; preserve unrelated working changes

- [x] Run `node scripts/patient-history-check.mjs` and `node scripts/portal-check.mjs`.
- [x] Run `node scripts/design-lint.mjs` and `node scripts/smoke.mjs`; require 26 pages/0 findings and 28 pages clean.
- [x] Run `node scripts/visual-check.mjs --check`; explicitly record any missing-baseline skips.
- [x] Capture and inspect Medical Record/My Profile at 1440px, 390px and 320px, with details expanded and collapsed, plus empty and restricted states. Compare the saved before screenshots from `C:/Users/nekoc/AppData/Local/Temp/opencode/portal-grouped-history/`.
- [x] Record actual results and remaining gaps in the session 60 addendum. Commit the coherent portal page, suite and log locally; do not push or deploy.
