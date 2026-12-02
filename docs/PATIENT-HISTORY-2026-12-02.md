# Rich patient records — 2026-12-02

## Scope and design

The owner requested hospital-like patient information covering past and present history. Enrich all 13 existing fictional identities rather than adding unconnected names. A shared read-only patient-history module will supply distinct synthetic intake backgrounds and three dated previous visits per patient. Current observations, diagnoses, encounters, prescriptions and laboratory status will be read from the existing owning modules, never recreated as a second clinical store.

Patient profiles will show current-visit context, medical/surgical/family/social history, home medicines, allergies, prevention and care-support information, previous visits and current recorded care. Consultation's existing View history action will expose the same chart. The signed-in patient's medical portal will show only that patient's permitted content; staff nursing notes and unreleased laboratory results stay excluded. New registrations receive an honest not-recorded state, never another patient's seed history. Reported home medicines remain explicitly separate from pharmacy orders.

Use the existing blue/marble identity, fonts, card and key/value patterns. New chart content is an addition, not a new Figma measurement. Preserve all existing edits, IDs, registrations, balances, clinical mutations and role rules. Correct profile demographic display to read the registry rather than contradictory historical Figma text. All background entries carry a synthetic sample-history label and sample date; do not imply a live clinical record or actual treatment guidance.

Alternatives considered: repeating history in each page would cause cross-screen drift; generating random history on page load would attach invented facts to new patients. A single explicit fixture source plus live reads fits the existing static demo.

## Implementation and verification

1. `scripts/patient-history-check.mjs` was added first and observed red because the chart did not exist.
2. Added explicit histories for the 13 known identities and an access-scoped read-only projection over existing clinical stores.
3. Integrated profile, consultation and patient portal content with local chart styling; included the chart in profile PDF export.
4. Final local checks passed: patient history 39/0, including profile PDF content; portal 40/0; clinical 53/0; profile actions 41/0; design lint zero findings; smoke 28 pages clean. Profile screenshots at desktop and phone sizes and the patient portal at 390px were inspected. Historical pixel baselines are absent, so pixel-diff verification is unavailable.
5. Implementation is ready for commit and deployment to the existing synthetic-data demo. Preserve unrelated dirty report/document files.
