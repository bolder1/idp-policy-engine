import type { Policy } from '../../data'
import { CANT_TELL } from '../../decision-words'
import { storedVersions } from '../board/read-as-text'
import type { SignInFacts } from '../sign-in-facts'
import type { SimEnv } from '../simulate'
import type { TenantResolution } from '../tenant-resolver'
import { pastReport, type PastRow } from '../testing/test-dock'

/* -----------------------------------------------------------------------------
   This week (spec 5 Dec, 4.5 and 5.8): what the stored drafts would change over a modelled week of sign-ins.

   For every sign-in policy with a stored draft and an application, the week the panel's Past sign-ins tab models
   (test-dock.ts `pastReport`: the Monitoring page's twelve modelled sign-ins, each weighted to stand for its share of
   the week) is resolved across the tenant twice, today and with the draft in place. A policy that is only a draft is
   asked as though it were on. Post sign-in drafts and drafts with no application change no sign-in, so they are
   left out, and so are moved policies still waiting for review: the move's, not the admin's.

   A sign-in is its person, application, day and time. Two drafts that cover one application replay the same
   sign-ins, and each counts once, in the tiles, the days and the rows: the first replay that moves it, else the
   first. What moved is counted four ways, each sign-in by its weight:

     Newly blocked   refused with the drafts, not refused today
     Newly allowed   refused today, let in with the drafts
     MFA changes     1 factor today and 2FA with the drafts, or the other way round
     Can't tell      either side can't tell, and the two differ

   The sign-ins are MODELLED (monitor-sample.ts), so wherever the week is drawn it carries the "Sample" badge. Each
   row carries its weight, so a kind's rows add up to its tile (WeekView says every row's share, so a lone row and
   its tile visibly agree); the days are a line over a quiet scale. Pure: the tenant and the day come in through the arguments, so a test pins a fixed day.
   -------------------------------------------------------------------------- */

export type WeekKind = 'newly-blocked' | 'newly-allowed' | 'mfa-changes' | 'cant-tell'

export interface WeekTile {
  kind: WeekKind
  word: string
  /** The sign-ins it stands for, weighted (PastRow.weight). */
  n: number
}

export interface WeekDay {
  /** 'Mon' */
  day: string
  /** Refused sign-ins that day as the policies are now (weighted). */
  today: number
  /** Refused sign-ins that day with the drafts (weighted). */
  drafts: number
}

export interface WeekRow {
  /** The sign-in: person, application, day and time ("u-hr-1|workday|2026-12-06 09:30"), one row however many drafts
   *  replay it. */
  key: string
  kind: WeekKind
  word: string
  personId: string
  appId: string
  policyName: string
  /** "Sun 09:30". */
  when: string
  /** "Office network", "Frankfurt, Germany". */
  from: string
  /** The week's sign-ins this one stands for (PastRow.weight): a kind's rows add up to its tile. */
  weight: number
  facts: SignInFacts
}

export interface WeekReport {
  tiles: readonly [WeekTile, WeekTile, WeekTile, WeekTile]
  /** The seven days before `today`, oldest first. */
  days: WeekDay[]
  /** Every sign-in that moved, by kind in the tiles' order, newest first within a kind. */
  rows: WeekRow[]
}

/** The tiles' order, which is also the rows'. */
export const WEEK_KINDS: readonly WeekKind[] = ['newly-blocked', 'newly-allowed', 'mfa-changes', 'cant-tell']

export const WEEK_WORDS: Record<WeekKind, string> = {
  'newly-blocked': 'Newly blocked',
  'newly-allowed': 'Newly allowed',
  'mfa-changes': 'MFA changes',
  'cant-tell': CANT_TELL,
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_MS = 86_400_000

const refused = (r: TenantResolution) => r.status === 'decided' && r.decision === 'deny'
const allowed = (r: TenantResolution) => r.status === 'decided' && (r.decision === '1fa' || r.decision === '2fa')

/* A resolution as one comparable word: the decision, or what it could be when it depends. */
function answerOf(r: TenantResolution): string {
  if (r.status === 'decided') return r.decision ?? 'none'
  if (r.status === 'depends') return `depends:${[...new Set(r.possible.map((o) => o.decision))].sort().join(',')}`
  return 'incomplete'
}

/** What moved for one modelled sign-in, or null when nothing did. */
function kindOf(row: Pick<PastRow, 'today' | 'edits' | 'newlyBlocked'>): WeekKind | null {
  const { today, edits } = row
  if (row.newlyBlocked) return 'newly-blocked'
  if (refused(today) && allowed(edits)) return 'newly-allowed'
  if (allowed(today) && allowed(edits) && today.decision !== edits.decision) return 'mfa-changes'
  if ((today.status === 'depends' || edits.status === 'depends') && answerOf(today) !== answerOf(edits)) return 'cant-tell'
  return null
}

/* A moved policy still waiting for review (the project's convention: Policies.tsx `waitingMoved`). The move made it
   from the old console's rows, and the old policies still decide its application, so it is not a draft of the
   admin's: replaying each of the dozens the on-load move makes would list hundreds of sign-ins no stored draft moves. */
const waitingMoved = (p: Policy) => !!p.movedFrom?.length && p.status === 'draft'

/** The sign-in policies whose stored draft would change a sign-in: a draft on an application, not a moved policy
 *  still waiting for review. */
const replayed = (p: Policy) => p.type === 'App Access' && p.appIds.length > 0 && (!!p.pendingDraft || p.status === 'draft') && !waitingMoved(p)

/** The modelled week, today and with every stored draft (always shown under the "Sample" badge). */
export function weekOf(policies: readonly Policy[], env: SimEnv, today: Date): WeekReport {
  /* The seven calendar days the modelled sign-ins fall on (monitor-sample.ts: one to seven days before `today`, read
     in UTC), oldest first. */
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => ({ day: WEEKDAYS[new Date(start - (7 - i) * DAY_MS).getUTCDay()], today: 0, drafts: 0 }))
  const n: Record<WeekKind, number> = { 'newly-blocked': 0, 'newly-allowed': 0, 'mfa-changes': 0, 'cant-tell': 0 }
  const moved: { row: WeekRow; at: string }[] = []

  /* Each sign-in once, by its key: the first replay that moves it, else the first (a Map keeps the first's place). */
  const signIns = new Map<string, { r: PastRow; kind: WeekKind | null; policyName: string; at: string }>()
  for (const p of policies) {
    if (!replayed(p)) continue
    const report = pastReport(p, policies, env, storedVersions(p).draft, today)
    for (const r of report.rows) {
      const { facts } = r.sample
      const at = `${facts.when?.date ?? ''} ${r.sample.time}`
      const key = `${facts.personId ?? ''}|${facts.appId ?? ''}|${at}`
      const kind = kindOf(r)
      const had = signIns.get(key)
      if (had && (had.kind || !kind)) continue
      signIns.set(key, { r, kind, policyName: p.name, at })
    }
  }

  for (const [key, { r, kind, policyName, at }] of signIns) {
    const day = days.find((d) => d.day === r.when.slice(0, 3))
    if (day) {
      if (refused(r.today)) day.today += r.weight
      if (refused(r.edits)) day.drafts += r.weight
    }
    if (!kind) continue
    n[kind] += r.weight
    moved.push({
      row: {
        key,
        kind,
        word: WEEK_WORDS[kind],
        personId: r.sample.facts.personId ?? '',
        appId: r.sample.facts.appId ?? '',
        policyName,
        when: r.when,
        from: r.from,
        weight: r.weight,
        facts: r.sample.facts,
      },
      at,
    })
  }

  const rows = moved
    .map((m, i) => ({ ...m, i }))
    .sort((a, b) => WEEK_KINDS.indexOf(a.row.kind) - WEEK_KINDS.indexOf(b.row.kind) || b.at.localeCompare(a.at) || a.i - b.i)
    .map((m) => m.row)
  const tile = (kind: WeekKind): WeekTile => ({ kind, word: WEEK_WORDS[kind], n: n[kind] })
  return { tiles: [tile('newly-blocked'), tile('newly-allowed'), tile('mfa-changes'), tile('cant-tell')], days, rows }
}
