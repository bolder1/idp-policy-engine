# Device step-up Implementation Plan

> Executed natively in this session (owner: "Approve, build it").

**Goal:** A Trusted device profile carries its own step-up (Medium / High risk device), and every rule that uses it shows and runs that step-up.

**Architecture:** One new model file (`src/brand/device-step-up.ts`) owns the type, defaults, words and the decision. The profile form (`EnrolmentFields`) edits it; the rule panel reads it; the engine (`simulate.ts` `decisionOf`) applies it. All behind `shows('deviceStepUp')`.

**Spec:** `docs/specs/2026-11-30-device-step-up-design.md`

## Global constraints

- `ROLLOUT.deviceStepUp = ['design']`; read once as `DEVICE_STEP_UP`. Off = today exactly.
- Copy: "Medium risk device", "High risk device", "Ask for MFA", "Deny", "Step-up from <profile>", "Edit in profile". Sentence case.
- Tokens only; one orange button per view (the card has none); new CSS scoped to `.bsu__*`.
- Trusted device (`mode === 'device'`) only.

## Review focus

1. Profile saved before this feature (no `stepUp`) → reads as defaults (Medium: Ask for MFA, High: Deny).
2. Rule whose own Then is Deny → Deny, whatever the level.
3. Rule naming two device profiles → the first Trusted device profile in the If is used.
4. Ask for MFA with a picked method that is later deactivated → words fall back to "Ask for MFA".
5. No risk level from the backend → the middle (Medium) step.

## Tasks

### Task 1: Model — `src/brand/device-step-up.ts` + test
- `type StepUpAction = 'mfa' | 'deny'`; `interface StepUp { medium: StepUpAction; high: StepUpAction; mediumMethod?: string; highMethod?: string }`
- `DEFAULT_STEP_UP: StepUp = { medium: 'mfa', high: 'deny' }`; `stepUpOf(p): StepUp`
- `stepUpWords(s, level): string` → "Allow" | "Ask for MFA" | "Ask for MFA · <method>" | "Deny"
- `stepUpProfile(rule, profiles): FingerprintProfile | null`
- `stepUpDecision(s, own, level): AccessDecision` — low → own; deny wins; mfa → '2fa' unless own is deny.
- Tests pin review-focus 1, 2, 3, 5.

### Task 2: Profile — `fingerprint.ts` field + change list; `EnrolmentFields` two pickers; wizard state/create/review; profile page passes `stepUp`.

### Task 3: Rule panel — `board/StepUpCard.tsx` read-only card in Then (replaces `RiskLadderBlock` when on), with "Edit in profile".

### Task 4: Engine — `decisionOf` applies the profile step-up (level = `riskBand(score)`); `PolicyTrace.stepUp`; engine-run line "Trusted device · Medium · Ask for MFA".

### Task 5: Gate + browser check on port 5186.
