# Session 60 — Patient portal organization and longitudinal activity

2026-12-02 Asia/Manila — Start: owner asks to make the patient-facing Medical Record and My Profile easier to navigate and to enrich the linked patient with prior appointments, billing and related history. Preserve the existing patient POV, synthetic-only data policy, authorization boundaries, source-store ownership, ledger calculations and locked visual identity. Existing portal views already read appointments, invoices, transactions and clinical records through their domain APIs; confirm how new past activity should be represented before implementation.

## Discovery — 2026-12-02

- The sample portal login is linked to Isabel Ramos (`PT-99213`). Its shared appointment source currently has one confirmed appointment and its billing source one inpatient invoice (`BL-8801`, Aug 29, 2026) with itemized charges and a ledger-derived partial balance. The patient-history module has three synthetic past-visit summaries, but they are not appointment or invoice records.
- The Medical Record renders seven sequential content groups; My Profile renders six groups, with correction requests after demographics, address and coverage. The common `information.js` already adds section-jump links. Browser captures at 1440px and 390px showed long vertical pages (medical 3,142px/5,088px; profile 2,031px/2,750px) but no horizontal overflow.
- Real past activity must be added through its owning shared stores to stay consistent with staff Appointments, Billing and Reports; this would change shared demo totals. A portal-only copy would drift from those records. No application code has been changed. Awaiting scope confirmation before the design proposal.

## Scope confirmation — 2026-12-02

- Owner confirmed synthetic past appointments and billing records should be added to shared demo stores for the linked patient, so patient and staff views/reporting remain consistent.
- UI approach is still undecided. Next: propose two layout structures for Medical Record and My Profile, then write a design document for approval before implementation.
