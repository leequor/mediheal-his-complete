# Patient portal information hierarchy cleanup

Date: 2026-12-02
Status: owner approved 2026-12-02; implementation authorized for local preview only

## Intent

Make the patient-facing Medical Record and My Profile easier to scan and understand. The current grouped layout still gives many cards equal weight, repeats some facts between the care summary and consultation, leaves short cards stranded beside large blank areas, and repeats the correction-request link.

## Approaches considered

| Approach | Benefit | Trade-off | Decision |
|---|---|---|---|
| Current-care-first with distinct clinical, background and visit-history layers | Makes the patient's immediate care and next step easiest to find; preserves a separate chronological archive | Some visit facts still appear in the compact current-care summary and as a concise timeline row | Selected by owner |
| One chronological stream for current and past visits | Makes date order the primary organizing principle | Mixes active care with historical context and can bury safety/next-step information | Not selected |

## Proposed Medical Record

```text
My medical record                         Patient · ID · blood type · allergy
[Current care] [Health background] [Visit history]

Current care
  Current visit: status · date · reason · diagnosis · next step · care team
  Critical/released results and allergy information remain prominent
  Treatment plan | Prescriptions | Observations and results
  Additional consultation fields / medication administration [details]

Health background
  Medical, surgical and family history
  Reported home medicines (clearly separate from prescriptions)
  Lifestyle, prevention and support [details]

Visit history — newest first
  Date | visit | provider | status | statement / amount due when authorized
  One concise summary per visit; invoice details remain secondary
```

- Establish a clear type hierarchy: one current-visit summary, grouped supporting care details, a visibly separate background section, and a consistent dated visit list. Do not render the same stored fact in two equally prominent blocks.
- Keep all unique existing facts and clinical fields available. Move secondary fields into labeled native disclosures rather than deleting or inventing information. Keep allergy warnings, critical validated results, current diagnosis and next step outside disclosures.
- Do not imply sample dates are today's care. Preserve newest-first ordering by Asia/Manila calendar date, using explicit linked appointment/encounter/invoice IDs only.
- Keep the patient and guardian scope rules: clinical content requires medical access; invoice identifiers, totals and statement actions additionally require billing access; downloads keep their existing document/category checks.

## Proposed My Profile

```text
My profile                              Patient · ID
[Personal & contact] [Coverage] [Correction requests]

Personal & contact
  Identity and primary contact | Emergency contact
  Address [details on phone]

Coverage
  PhilHealth | HMO

Correction requests
  One correction form | Existing request status/history
```

- Remove the duplicated correction links above both Personal & contact and Coverage. Keep one clear route into the existing correction form, with the form and request history together in the final section.
- Consolidate identity, contact and emergency-contact facts into a coherent section. Keep the detailed address available and preserve the signed-in account email distinction for dependents.
- Present PhilHealth and HMO as separate labeled categories so the desktop layout uses its space without leaving an isolated short card; stack them naturally on phones.
- Preserve request fields, validation, feedback, history, coverage visibility and all existing patient details.

## Constraints and non-goals

- Keep the current portal destinations, MediHeal blue/marble identity, typefaces, data sources and working interactions. New layout geometry remains an estimated local-preview addition under `docs/DESIGN-LOCK.md`.
- Do not change shared records, ledger calculations, authorization policy, staff screens or seed data. No new clinical claims, diagnoses, results or bills.
- No push or deployment as part of this cleanup. Local preview remains the review target.

## Acceptance

- At 1440px, the first view clearly distinguishes the current encounter summary from supporting details, and the profile has no orphaned correction links or short isolated coverage block.
- At 390px and 320px, data follows a predictable reading order without horizontal overflow, clipped labels, repeated high-priority facts or hidden allergy/critical-result/next-step information.
- Every unique existing fact remains reachable; disclosure state and keyboard focus work; dates and billing stay correct; patient/guardian scope behavior is unchanged.
- Capture and inspect both pages at desktop and phone widths, including expanded details, a new patient with empty history and a restricted guardian. Run the grouped-history, patient-history, portal, smoke and design-lint checks. Historical screenshot baselines are absent, so do not claim pixel equivalence.
