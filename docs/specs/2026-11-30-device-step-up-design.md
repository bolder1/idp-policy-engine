# Device step-up on the Trusted device profile — design (30 Nov 2026)

## Intent

An admin sets up a device's step-up **once**, inside the Trusted device profile.
Every policy rule that uses that profile picks it up and says so. Today the
registration MFA lives on the profile but the risk response lives per rule
(the 0–100 Device risk card in Then), so the same setup is repeated per policy.

## Decided with the owner

- **Where in the profile (revised 30 Nov):** NOT a new step. The step-up rows sit
  right under "Registration MFA method" in the enrolment fields (`EnrolmentFields`,
  `device-profile-parts.tsx`), which both the wizard's Devices step and the
  profile page's Basic details render. The wizard stays four steps.
- **Triggers:** a new device (registration) **and** the backend's risk level for a
  known device. The UI shows only Low / Medium / High; no score, no scoring logic.
- **In the policy:** read-only. When a rule's If uses a Trusted device profile, the
  rule panel's Then shows a "Step-up from <profile>" card listing the rows, with
  "Edit in profile". Rules cannot override.
- **Device risk slider:** replaced. The 0–100 card in Then is hidden for this
  line (kept in code behind its flag).

## The step-up fields (under Registration MFA method)

| Field | Choices | Default |
|---|---|---|
| Registration MFA method (exists) | User's active MFA method · Select an MFA method | User's active MFA method |
| Medium risk device (new) | Ask for MFA (active method · pick one) · Deny | Ask for MFA |
| High risk device (new) | Deny · Ask for MFA | Deny |

- Low risk has no field: it continues to the rule's Then.
- "Registration MFA method" stays where it is, unchanged, for every line.
- New fields on `FingerprintProfile` (device mode only), absent = defaults:
  `stepUp?: { medium: { mfa: RegistrationMfa; method?: string }, high: 'deny' | 'mfa', highMethod?: string }`.
- Device health and OS profiles get no Step-up step.

## Order at sign-in

1. Device is new → registration MFA (or Deny if over the limit / not on the roster).
2. Backend level → Low continue · Medium MFA · High Deny/MFA.
3. Then the rule's own Then. Any Deny wins.

Access checks gets a "Device risk" pick (Low / Medium / High, stated, as from the
backend) and the run line says e.g. "Trusted device · Medium · Ask for MFA".

## Gating (Design only)

- New `ROLLOUT` entry `deviceStepUp: ['design']`, read once as a module constant.
- Off: enrolment fields, rule panel and the risk card are exactly as today.
- Stylesheet rules scoped to the new classes.

## Non-goals

- No scoring, weights or score ranges in the UI.
- No per-rule override, no separate reusable "step-up policy" object.
- No change for Device health / OS profiles.

## Left to the builder (my calls, flagged)

- Copy: field labels "Medium risk device" / "High risk device", card title "Step-up from Trusted device", link "Edit in profile".
- Rule card sits as an add-on card in Then, in the Email card's shape, no switch.
- A profile with no `stepUp` yet reads as the defaults (so seeds work unchanged).
- Served on its own port from this worktree (5186), not the owner's :5173.
