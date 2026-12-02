# Patient portal grouped records and shared history

Date: 2026-12-02
Status: proposal awaiting owner approval; grouped-section approach selected by owner.

## Intent and decisions

Make Medical Record and My Profile easier for a patient to scan, especially on a phone. Give the existing fictional patient Isabel Geliz V. Ramos (`PT-99213`) a coherent record of prior visits, appointments and settled bills that staff and patient views read from the same stores.

Confirmed by the owner: add shared history for Isabel, including its effect on staff Appointments, Billing and Reports; use option 1, grouped sections. The amounts, disclosure defaults and detailed arrangement below are implementation proposals for review, not earlier owner decisions.

Keep the existing six portal destinations, blue/marble identity, typography, cards and spacing conventions. This is an organization change within the incumbent design. New group geometry is an Addition (not in Figma), ESTIMATED until verified in the rendered page. `docs/DESIGN-LOCK.md` remains the visual authority.

## Approaches considered

| Approach | Benefit | Trade-off | Decision |
|---|---|---|---|
| Grouped sections, section jumps and secondary disclosures | Current care and key details stay visible; preserves familiar navigation | Still scrolls when every detail is expanded | Selected by owner |
| Nested tabs inside Medical Record and My Profile | Shorter individual views | Adds navigation and hides information behind extra clicks | Not selected |

## Medical Record

One page, three clearly headed groups in this order:

```text
My medical record                      Isabel · patient ID
Blood type · recorded allergies
[Current care] [Health background] [Visit history]

Current care
  Latest recorded consultation · date · care team
  Diagnosis and recorded next step
  Treatment plan     Prescriptions
  Vital signs        Released laboratory results
  More consultation details / medication administration [expand]

Health background
  Medical and surgical history · family history
  Lifestyle, prevention and support [expand on phone]
  Reported home medicines (separate from prescriptions)

Visit history                           newest first
  Date · visit · doctor · Completed
  Patient-visible visit summary
  Invoice · Paid · View statement        when billing is allowed
  Additional episode / billing detail [expand]
```

- Keep the patient identity, allergy information, latest diagnosis/next step, prescription names/status and released result values visible. Do not imply that the latest recorded August care happened today.
- Reuse existing consultation, treatment, pharmacy, nursing and laboratory readers. Group and label them without dropping fields. Separate historical home-medicine reports from prescribed and administered medicines.
- Use semantic headings: page `h1`, three group `h2`s, content `h3`s. The section index targets the three group headings, not every nested heading. Jumping opens a containing disclosure if needed and places keyboard focus on the target without changing the route hash.
- On desktop, use the existing two-column card pattern for compatible detail panels; the visit timeline spans the content width. On phones, stack panels in the same reading order. The three section-jump controls wrap rather than scroll sideways or cover the content.
- Native `details`/`summary` holds secondary details. At 900px and below, initially collapse consultation detail, medication-administration detail, lifestyle/prevention/support and additional timeline detail. Keep these open by default above 900px. Never change a user's open/closed choice during a resize. Keep current care and essential safety information outside disclosures.
- The timeline joins shared encounters, appointments and invoices by explicit IDs. Existing summary text enriches its matching historical encounter; it is not rendered as a second visit. Unlinked existing encounters and summaries still appear honestly as separate records, without guessed links based on a similar date or doctor.
- Use encounter dates as the timeline date; summary-only legacy entries use their calendar date. Sort calendar dates newest first with stable tie ordering. Date-only values retain their date; instants use Asia/Manila.
- For Isabel, the current admission remains its existing encounter and the three old summaries become linked completed visits. Do not attach `APT-0001` to that admission merely because both concern Isabel: their dates differ and no link currently exists.
- A statement link opens the matching invoice in the existing Billing view and reveals/focuses it; it does not merely send the user to the top of Billing. Any download uses the existing PDF generation path with a fresh authorization check.

## My Profile

```text
My profile                             Isabel · patient ID
[Personal & contact] [Coverage] [Correction requests]

Personal & contact
  Identity and contact     Emergency contact
  Address                 Authorized people, where applicable

Coverage
  PhilHealth              HMO

Correction requests
  Existing request form   Request status/history
```

- Keep all existing profile fields. Label patient-record contact details separately from the signed-in account email, particularly when viewing a dependent.
- Put a visible “Request a correction” link beside Personal & contact and Coverage; each jumps to the existing form. The current request field choices, validation, success/error feedback and request history remain functional.
- Keep patient name, date of birth, primary contacts, emergency contact, coverage status and the correction form visible. On phones only the detailed address and supplementary coverage fields may initially collapse. The jump to Coverage still exposes provider and eligibility immediately.
- Authorized people remains an account-level selector, not a claim that every dependent is authorized for every type of data. Switching subject clears the previous subject's displayed details, pending statement target and disclosure state; do not carry an unsent request into another person's record.

## Shared historical records

Use the three already published fictional visit summaries, without adding new diagnoses, laboratory results, drugs or admissions. Dates, titles, doctors and summaries stay consistent with `patient-history.js`.

| Visit date | Visit / doctor | Shared appointment and encounter | Proposed settled amount |
|---|---|---|---|
| 2026-08-12 | Cardiology follow-up / Dr. Laurice Laureta | Completed outpatient | PHP 1,500.00 |
| 2026-05-19 | Diabetes review / Dr. Elsie Chen | Completed outpatient, General Medicine | PHP 1,600.00 |
| 2025-11-06 | Annual health review / Dr. Yumie Pasiol | Completed outpatient, General Medicine | PHP 1,200.00 |

These are fictional imported historical invoice amounts, not claims about real hospital fees. The 2026 examples align with existing consultation seed amounts; the 2025 amount is an explicit sample historical opening charge, not a backdated tariff. Assign each a same-day appointment, completion and posted Cash payment in Asia/Manila; exact plausible morning times are left to the builder. Preserve the original clinical summary verbatim.

Each visit has one appointment, one completed encounter, one linked itemized invoice and one posted payment. The invoice holds its imported opening amount, with the itemized line documenting that amount. **Do not also seed the same service into `mh_charges`:** invoice total equals opening amount plus assigned active charges. No new charge rows are needed for these imported bills. There is no invented coverage, discount, claim or refund.

For an unmodified baseline this adds PHP 4,300.00 billed and PHP 4,300.00 collected, with zero change to outstanding balance. The date-filtered report deltas are PHP 1,500.00 in August 2026, PHP 1,600.00 in May 2026 and PHP 1,200.00 in November 2025. These are historical payments; today's cashier collections must not increase. `BL-8801`, the current admission, other patients and existing owner edits stay intact.

Appointments, Billing and Documents acquire their history through existing shared APIs. Past appointments show the three completed visits; documents include the new statements and payment receipts. No portal-only historical appointment, invoice, balance or payment collection is introduced.

## Ownership and migration contract

- `registry.js` / `HIS.appointmentStore` owns appointments; `encounters.js` owns episodes; `data-billing.js` owns invoice records; `ledger.js` owns payments, totals, balance and status; `audit.js` owns mutation history. `patient-history.js` continues to own only fictional background/summary text and read-only presentation.
- Add bounded internal import helpers to these owning modules if needed. These are seed initialization paths, not public patient commands to post money or bypass role checks. The initializer orchestrates domain helpers and never writes another module's keys directly.
- Invoke shared initialization after the required stores and registry exist, before rendering portal/staff consumers. All relevant entry pages must initialize the same graph even when Appointments, Billing or Reports is visited first. Choose the smallest shared boot location after checking actual script order; no dependency or framework change is required.
- Resolve Isabel only by the registry's explicit fictional identity, including an existing legacy-ID mapping where applicable. Require the expected seeded name and exclude owner-entered identities. An MRN collision, renamed/replaced identity or missing patient skips the import without attaching history to another person. Do not infer by surname, email or telephone.
- Tag imports with a stable versioned source key for each visit, used to find the existing imported row. Allocate actual IDs through the owning stores' ID rules, then persist explicit appointment/encounter/invoice links. Do not reserve `APT-0007`, `BL-8802`, `ENC-0007` or sequential transaction IDs that may already belong to owner records.
- Returning browsers need additive imports, not just edits to first-run seed arrays. First materialize existing invoice, encounter and ledger seeds through their owners. Then stage all missing historical rows and audit entries in one `HIS.store.transaction` inside the existing `HIS.store.exclusive` write boundary, and render after completion. This avoids legacy opening-payment seeding the new imported invoices a second time.
- The source key makes repeated initialization a no-op. Existing imported rows, edited invoice values, voided/reversed payments, cancelled appointments and current patient data are never overwritten or reset. A source key with contradictory identity/links fails the import and surfaces the existing storage/error feedback rather than guessing a repair.
- For a partially imported graph, resolve existing rows by source key and preserve their allocated IDs; append only absent nodes when all existing links agree. Never recreate a payment merely because a bill is now unpaid: a reversal/void is user work, not a missing import. Import payments use the actual historical instant, integer centavos, explicit patient/invoice IDs and no attribution to the currently signed-in cashier.
- Normal write failures roll back the staged graph. If the existing store reports failed rollback/partial persistence, surface that failure and re-read on retry. Never claim durable success or record a completed import before the owners' writes succeed. Repeated reads must not duplicate audit rows.
- Reset behavior remains the existing contract; preserve owner appointment rows. Test reseeding after reset and preserve source keys so preserved imported appointments do not duplicate.

## Patient and guardian boundaries

All content resolves against the authenticated account and selected authorized subject. The patient's own link allows their own record. An active guardian link additionally requires the relevant named scope: `medical`, `appointments`, `billing` or `documents`; unknown or missing scopes grant nothing. Parse arrays and comma/space-separated strings consistently. Revocation takes effect on the next render/action.

The Medical Record timeline requires `medical` for clinical content. Its billing amount, paid status, invoice identifiers and statement action additionally require `billing`; a medical-only guardian sees the clinical visit without financial fields. An appointments-only guardian sees appointments through Appointments, not Medical Record. Billing-only access cannot reveal diagnoses or clinical summaries through invoice links or documents.

Apply these checks to actual render/action paths, including Overview summaries and Documents, so a hidden navigation item or direct hash cannot bypass the boundary. Statement downloads require billing access; receipts require billing access; appointment slips require appointments access; treatment summaries require medical access; all downloads additionally require documents access for guardians. Owners retain their existing document access. Never expose staff notes or audit rows. Only validated/released results are patient-visible.

My Profile's patient-specific personal/contact details and correction request controls require medical access for guardians, consistent with their clinical-record access; coverage fields additionally require billing access. The account-level list of authorized people discloses only identities already linked to that account. Requests continue to identify the selected patient and requesting account, and staff remain responsible for applying a correction.

## Empty, loading and error states

New patients retain honest empty history, with no generated sample visits. A restricted view explains that this account is not authorized for that category and offers an allowed destination. No patient linked retains the existing linking guidance. During shared initialization use a brief loading state; an import error leaves existing records readable, reports that sample history could not be loaded and offers retry. No fake success or silently partial timeline.

## Acceptance and verification

1. At 1440px and 390px, look at screenshots of both pages, including expanded details, a new empty patient and a restricted guardian. Confirm legible dates, focus rings, visible safety details, wrapped navigation and no clipping/overflow. Add a 320px reflow check. Compare unrelated regions against fresh before captures; historical baseline PNGs are currently absent.
2. Exercise all three section jumps, keyboard disclosures, correction validation/submission/history, subject switching and invoice-target navigation. Restore any owner-browser test records; prefer isolated browser contexts.
3. Fresh and returning browser states both contain exactly the three historical visits once. Repeated reloads, staff-first entry, two concurrent initializations, partial prior import, reset, sequential-ID collisions, owner edits and storage failure do not duplicate or mislink records. Verify replays after void/refund/cancel preserve those actions.
4. Assert the imported opening amounts, posted-centavo payments, zero historical balances, unchanged current invoice and exact report deltas with/without date filters. `HIS.ledger.invariants()` passes; no duplicated active charges, current encounters or cashier-day collections arise.
5. Verify owner, full guardian, medical-only, billing-only, appointments-only, revoked and unrelated identities, including direct routes and every downloadable document category. New history never leaks another patient's data or bypasses a scope.
6. Update seed-sensitive expectations in `scripts/portal-check.mjs` (currently expects Isabel to have exactly one appointment and empty Past) to assert real upcoming/past filtering and exact patient ownership. Keep existing behavioral checks, rather than merely increasing counts.
7. Run `portal-check`, `patient-history-check`, `finance-check`, `ledger-check`, `charges-check`, `revenue-check` and `claims-check` because shared invoice/payment fixtures affect downstream consumers. Run `clinical-check` if the shared clinical/history renderer changes. Run `roles-check` only if role/page lists change.
8. Run `node scripts/visual-check.mjs --check` and `node scripts/smoke.mjs`, report baseline skips accurately, and visually inspect captured screens. A passing DOM measurement alone does not establish visual safety.

## Scope and handoff

No backend, cross-device sync, real patient information, new real-world billing integrations, invented test results or blanket history for all patients. Do not restyle staff pages or alter unrelated uncommitted renovation/report work. A small shared scope check is justified by the new combined timeline; a wider authorization redesign is out of scope.

After owner approval, write the implementation plan and build/test the coherent change. Publication, if performed under the owner's release instructions, must be followed by deployed asset and browser verification and an explicit statement of what was and was not checked. This proposal itself does not change or deploy application code.
