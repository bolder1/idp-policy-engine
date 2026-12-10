import type { ProfileMode } from '../fingerprint'
import { shows } from '../rollout'

/* -----------------------------------------------------------------------------
   What the side column of a device profile says — as fixed copy.

   Owner, 18 Sep 2026: "make sure all of this is static, there's no need to add
   dynamic values here… just basic text based on steps or based on situations",
   pointing at the zone page's "What you can add" panel as the experience to
   match. So a panel explains the STEP the way a form's help does, and never
   mirrors the answers beside it.

   What it replaces: the panel read every check off the draft ("Laptops only.",
   "Windows 10 or later.", "Chrome 120 or later.", …). On a full health profile
   that was fifteen lines restating the list it sat next to, and it moved under
   the reader on every edit. The enrolment panel did the same with the answers
   and the device cap.

   Two shapes, both the zone panel's: short paragraphs, and — where the reader
   is choosing between named options — the option and one line on what it
   means, with a closing note under a rule.
   -------------------------------------------------------------------------- */

export interface ProfileNote {
  title: string
  /** One short paragraph each. */
  lines?: string[]
  /** A named option, and what choosing it means. */
  terms?: { term: string; note: string }[]
  /** One closing line, under a rule. */
  foot?: string
}

/* The Profile step and the type tiles: both types, so the panel reads the same
   before and after a choice is made. */
const TYPE_NOTE_TODAY: ProfileNote = {
  title: 'The two profile types',
  terms: [
    { term: 'Device health', note: 'Checks the OS, browser, integrity and app versions at every sign-in.' },
    { term: 'Trusted device', note: 'Recognises a machine it has seen before, by prioritised signals.' },
  ],
  foot: 'The type can’t be changed once the profile is created.',
}

/* How device profiles work, in place of the two types side by side (rollout `healthTidy`, Design only; owner, 10 Dec
   2026: "the whole left side content should be updated based on how device profile works"). */
const TYPE_NOTE_TIDY: ProfileNote = {
  title: 'How device profiles work',
  lines: ['A profile is a set of device checks. A policy rule picks it in its If part, and one profile can serve many policies.'],
  terms: [
    { term: 'Device health', note: 'Checks one platform at every sign-in: OS version, integrity, screen lock and the app. A device must pass every check.' },
    { term: 'Trusted device', note: 'Recognises devices that signed in before, and scores what changed since by prioritised signals.' },
  ],
  foot: 'The type can’t be changed once the profile is created.',
}

/* The Devices step, and the Basic details tab it becomes. */
/* The registration terms are the live console's names for them (21 Sep 2026). */
export const DEVICES_NOTE: ProfileNote = {
  title: 'Device restriction',
  terms: [
    { term: 'Agentless', note: 'Reads the browser, network and location of each sign-in. Nothing to install.' },
    { term: 'Agent-based', note: 'Adds hardware identifiers, and needs the miniOrange Device Agent on each device.' },
    { term: 'Self registration by user', note: 'Each user registers their own devices, up to the limit you set.' },
    {
      term: 'Pre-approved trusted devices only',
      note: 'Only devices on the roster you upload can sign in, matched on MAC address.',
    },
  ],
  foot: 'Without auto-registration, a new device is challenged on its first sign-in before it is registered.',
}

export const CHECKS_NOTE: ProfileNote = {
  title: 'How checks work',
  lines: [
    'A device must pass every check you tick before it can sign in.',
    'A check’s value unlocks when you tick it.',
    'Integrity and screen lock are reported by the miniOrange app. A device without it fails those checks.',
  ],
}

/** The remediation step: what the user sees when a device fails a check (owner, 10 Nov 2026: "why is the right side empty"). */
export const REMEDIATION_NOTE: ProfileNote = {
  title: 'How remediation works',
  lines: [
    'When a device fails a check, the user can be told what to fix instead of only being denied.',
    'A grace period lets a device keep signing in while it is brought into line.',
  ],
  foot: 'After the due date, a device that still fails is denied.',
}

export const SIGNALS_NOTE: ProfileNote = {
  title: 'How signals work',
  lines: ['What changed since the last sign-in adds up to a score, and the score picks the outcome.'],
  terms: [
    { term: 'High priority', note: 'Rarely changes, so a change counts for a lot.' },
    { term: 'Medium priority', note: 'Changes now and then.' },
    { term: 'Low priority', note: 'Changes often, so it counts for little.' },
  ],
  foot: 'Always-on signals can’t be removed.',
}

/* How device health works (rollout `healthTidy`, Design only; owner, 10 Dec 2026): who reports each check said once
   here, in place of a pill on every row; the same panel on the wizard's checks and on the profile page. */
const HEALTH_TIDY: boolean = shows('healthTidy')
export const TYPE_NOTE: ProfileNote = HEALTH_TIDY ? TYPE_NOTE_TIDY : TYPE_NOTE_TODAY
export const HEALTH_NOTE: ProfileNote = {
  title: 'How device health works',
  lines: [
    'A profile checks one platform. Devices on any other platform don’t match it.',
    'A device must pass every check you turn on before it can sign in.',
  ],
  terms: [
    { term: 'miniOrange app', note: 'Reports root or jailbreak, emulators, debuggers, screen lock and biometrics. A phone without the app fails these checks.' },
    { term: 'Google', note: 'Play Integrity and Google Play recognition, on Android.' },
    { term: 'Apple', note: 'App Attest, on iPhone.' },
  ],
  foot: 'A version you set passes that version or newer.',
}

/** The checks step, in the words of the profile's own type. */
export const itemsNote = (mode: ProfileMode): ProfileNote => (mode === 'os' ? (HEALTH_TIDY ? HEALTH_NOTE : CHECKS_NOTE) : SIGNALS_NOTE)

/* The risk signal profile page's panel, in the list shape. */
/* Not SIGNALS_NOTE's words. That panel explains a TRUSTED DEVICE profile, where
   a weight says how often an attribute changes and a change is the evidence.
   A risk signal does not change — it fires or it does not ("Emulator", "Rooted
   device", "Tor exit node"), and its weight says how much that firing proves. */
export const RISK_SIGNALS_NOTE: ProfileNote = {
  title: 'How the score is made',
  lines: [
    'Every signal that fires on a sign-in adds to the score by its priority, and the score decides which band the sign-in lands in.',
  ],
  terms: [
    { term: 'High priority', note: 'Decisive on its own — the device or its runtime is not trustworthy.' },
    { term: 'Medium priority', note: 'Strong evidence, but not conclusive by itself.' },
    { term: 'Low priority', note: 'Counts for a little; it takes several to move the score.' },
  ],
  foot: 'A signal switched off is not collected at all. Only the mobile SDKs report these.',
}

/* The application page's Basic panel moved to app-page-model.ts (13 Oct 2026)
   when "App secret" became "Client secret" and the client ID joined it. */
