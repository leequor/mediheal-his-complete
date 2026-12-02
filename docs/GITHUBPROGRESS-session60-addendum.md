# Session 60 — Patient portal organization and longitudinal activity

2026-12-02 Asia/Manila — Start: owner asks to make the patient-facing Medical Record and My Profile easier to navigate and to enrich the linked patient with prior appointments, billing and related history. Preserve the existing patient POV, synthetic-only data policy, authorization boundaries, source-store ownership, ledger calculations and locked visual identity. Existing portal views already read appointments, invoices, transactions and clinical records through their domain APIs; confirm how new past activity should be represented before implementation.

## Discovery — 2026-12-02

- The sample portal login is linked to Isabel Ramos (`PT-99213`). Its shared appointment source currently has one confirmed appointment and its billing source one inpatient invoice (`BL-8801`, Aug 29, 2026) with itemized charges and a ledger-derived partial balance. The patient-history module has three synthetic past-visit summaries, but they are not appointment or invoice records.
- The Medical Record renders seven sequential content groups; My Profile renders six groups, with correction requests after demographics, address and coverage. The common `information.js` already adds section-jump links. Browser captures at 1440px and 390px showed long vertical pages (medical 3,142px/5,088px; profile 2,031px/2,750px) but no horizontal overflow.
- Real past activity must be added through its owning shared stores to stay consistent with staff Appointments, Billing and Reports; this would change shared demo totals. A portal-only copy would drift from those records. No application code has been changed. Awaiting scope confirmation before the design proposal.

## Scope confirmation — 2026-12-02

- Owner confirmed synthetic past appointments and billing records should be added to shared demo stores for the linked patient, so patient and staff views/reporting remain consistent.
- UI approach is still undecided. Next: propose two layout structures for Medical Record and My Profile, then write a design document for approval before implementation.

## Layout approaches — 2026-12-02

- Recommended: keep the existing top-level portal navigation, group the Medical Record around current care, background and a shared chronological visit/billing timeline, and group My Profile into identity/contact, care coverage and requests. Preserve the existing in-page section index and use native disclosure only for secondary detail on narrow screens.
- Alternative: add nested tabs/sub-views within Medical Record and My Profile. This reduces page length but adds another navigation layer and hides content behind extra interactions.
- Asked the owner to select the page-structure approach. No product code has been changed; implementation waits for the design approval gate.

2026-12-02 Asia/Manila — Turn 2 start: continue the pending page-structure decision. Preserve the existing portal navigation and design tokens; no product code or layout changes before owner selection and design approval.

## Turn 2 outcome — 2026-12-02

- Rechecked the current Medical Record, My Profile and common section-index implementation against the discovery notes. The two options remain grouped sections with selective disclosure (recommended) or nested tabs with shorter individual views.
- Presenting the two approaches for selection; no application files, patient records or shared totals changed. No runtime tests required for this documentation-only turn. No push or deployment performed.
- Next: owner selects a layout, then prepare the concrete design proposal covering the page organization and additive shared-history migration.

2026-12-02 Asia/Manila — Turn 3 start: owner selected option 1, grouped sections. Prepare a concrete design proposal for Medical Record, My Profile and Isabel's additive shared history; retain existing visual identity and access boundaries. Selection approves the approach; the written proposal is the next review artifact.
