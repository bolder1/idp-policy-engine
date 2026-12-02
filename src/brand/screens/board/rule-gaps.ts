import { createContext, useContext, useSyncExternalStore } from 'react'

import { conditionType, type Condition, type Policy, type Rule } from '../../data'
import { whoCoversNobody } from '../../rule-who'
import { shows } from '../../rollout'
import { scheduleGap } from '../../schedule'
import { EMAIL_ON_THEN, badAddresses, ruleEmailOf } from '../../policy-email'
import type { Part } from './model'
import './rule-gaps.css'

/* -----------------------------------------------------------------------------
   RULE GAPS: what a rule still leaves empty (owner, 23 Nov 2026: "rules that can't be saved because things cannot be
   empty … if I just add a rule and press Save, you let me save the rule. I didn't choose any Allow or anything").
   Every line (rollout.ts `ruleGaps`), in Today and Fix alike.

   A gap is a question on the rule nobody has answered. Save policy (and ⌘↵) and Save rule refuse while one is
   left: the rule is chosen and opened, and each reason stands under the field it is about, worded after that field,
   until it is answered (the 26 Sep ruling: reasons in the form, never in a footer, and never a disabled button). Save
   draft is never refused: a draft is allowed to be unfinished (unfinished-means-draft).

   Only what the rule itself leaves empty. A value that names something deleted from a library (a zone, a device
   profile) is the diagnostics' business (diagnostics.ts PE103), not a gap.

   PURE but for the context at the foot, which carries the gaps being shown to the panel and the cards.
   -------------------------------------------------------------------------- */

export const RULE_GAPS: boolean = shows('ruleGaps')

export type GapField = 'outcome' | 'first-factor' | 'methods' | 'chain' | 'condition' | 'group' | 'name' | 'who' | 'alerts' | 'alert-email'

export interface RuleGap {
  /** The rule's id, or 'fallback' for "Nothing else matched". */
  at: string
  field: GapField
  /** The condition or group it is about, for 'condition' and 'group'. */
  part?: string
  /** One line, worded after the question it is under. */
  text: string
}

export const GAP_TEXT: Record<GapField, string> = {
  outcome: 'Choose Allow or Deny.',
  'first-factor': 'Choose a first factor.',
  methods: 'Choose at least one method.',
  chain: 'Add at least one step.',
  condition: 'Choose a value.',
  group: 'Add a condition to this group, or remove it.',
  name: 'Name this rule.',
  who: 'This rule applies to nobody.',
  alerts: 'Choose at least one event.',
  'alert-email': 'Enter a valid email address.',
}

/* WHY A RULE CANNOT BE SAVED, ON ITS CARD (rollout `cardGapNote`; owner, 1 Dec 2026: "add a note with a card at the
   bottom of the card: that this thing is empty, why this cannot be saved or activated, and what the user has to fill
   as a minimum. In this state, I cannot distinguish why this cannot be saved. The red thing is not enough").

   The reasons under each field are in the panel, which only the open rule has. A card whose edge has turned red says
   nothing about why, so it now says it in words: that it cannot be saved or activated, and the least it needs. */
export const CARD_GAP_NOTE: boolean = shows('cardGapNote')

/* ONE PLACE FOR THE REASON, BY WHETHER THE PANEL IS OPEN (rollout.ts `gapsByPanel`; owner, 2 Dec 2026).

   A refused save used to say why twice: it opened the rule panel on the first unfinished rule and put the reasons under
   its fields, and the cards wore a red edge, a pill and a note as well. Now the panel being open decides:

     panel open     the reasons are under the panel's fields, and the cards say nothing;
     panel closed   each unfinished card says its own, and the panel is not opened for the admin.

   `gapsForCards` is that rule, kept apart from the builder so it can be read and tested on its own. */
export const GAPS_BY_PANEL: boolean = shows('gapsByPanel')

/* An empty part asks for attention where it is (rollout.ts `gapsLoud`): the panel's section turns red (rule-gaps.css
   `.is-gaps-loud`), and a card says it in one red line at its foot in place of the head's second pill. */
export const GAPS_LOUD: boolean = shows('gapsLoud')
/** The card's one line once its note has folded: the reason, said for any rule. */
export const GAP_LINE_TEXT = 'Required fields are empty, so this rule cannot be saved or activated.'

const NONE: readonly RuleGap[] = []

/** The gaps the cards may say: all of them, or none while the panel is the place they are said. */
export function gapsForCards(shown: readonly RuleGap[], panelOpen: boolean, on: boolean = GAPS_BY_PANEL): readonly RuleGap[] {
  return on && panelOpen ? NONE : shown
}

/** Which gap the open panel speaks to first: one of the rule it already shows, or else the first left. */
export function gapForPanel(left: readonly RuleGap[], showing: string | null, on: boolean = GAPS_BY_PANEL): RuleGap | undefined {
  return (on && showing ? left.find((g) => g.at === showing) : undefined) ?? left[0]
}

/* A NEW RULE'S WHO STARTS EMPTY (rollout `whoStartsEmpty`; owner, 1 Dec 2026: "by default, make this empty … we are
   planning to remove choosing a default value by default … not like by default we are assuming", then: "only the if
   part can be empty. The rest of the part has to be filled, and the user will fill it by himself").

   Until then a new rule arrived holding the Default group, which is "everyone the policy covers": an answer nobody had
   given. Now it arrives with `Rule.whoOpen`, the panel asks who it is for, and a save is refused until the admin has
   answered, with Default one of the answers. If stays optional; Then was already asked (`outcomeOpen`). */
export const WHO_STARTS_EMPTY: boolean = shows('whoStartsEmpty')

/* What each gap asks for, as a card says it: a clause, and where on the rule it is. */
const CARD_NEED: Record<GapField, string> = {
  outcome: 'choose Allow or Deny in Then',
  'first-factor': 'choose a first factor in Then',
  methods: 'choose at least one method in Then',
  chain: 'add at least one step in Then',
  condition: 'give every condition in If a value',
  group: 'fill or remove the empty group in If',
  name: 'name the rule',
  who: 'pick who it applies to in Who',
  alerts: 'choose when its email is sent',
  'alert-email': 'enter a valid email address',
}

/* The same, as few words as a pill holds: what a FOLDED card says on its head (owner, 1 Dec 2026, of the note at the
   foot of a folded card: "this can be shown while open … while close, think something clever and subtle"). */
const CARD_SHORT: Record<GapField, string> = {
  outcome: 'Needs Allow or Deny',
  'first-factor': 'Needs a first factor',
  methods: 'Needs a method',
  chain: 'Needs a step',
  condition: 'A condition needs a value',
  group: 'A group is empty',
  name: 'Needs a name',
  who: 'Applies to nobody',
  alerts: 'Needs an email event',
  'alert-email': 'Needs a valid email address',
}

/* The part of the rule each gap is in, for the pill when several are missing. */
const CARD_PART: Record<GapField, string> = {
  name: 'a name',
  who: 'Who',
  condition: 'If',
  group: 'If',
  outcome: 'Then',
  'first-factor': 'Then',
  methods: 'Then',
  chain: 'Then',
  alerts: 'Then',
  'alert-email': 'Then',
}
const listWords = (w: string[]) => (w.length < 3 ? w.join(' and ') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`)

/** The note for a rule's card: why it cannot be saved, and the least it needs. Null when nothing is left empty.
    `short` is the folded card's pill: the one thing missing, or that several are. */
export function cardGapNote(gaps: readonly RuleGap[], empty: boolean): { title: string; need: string; short: string } | null {
  if (gaps.length === 0) return null
  const needs = [...new Set(gaps.map((g) => CARD_NEED[g.field]))]
  const list = needs.length === 1 ? needs[0] : `${needs.slice(0, -1).join(', ')} and ${needs[needs.length - 1]}`
  return {
    title: empty ? 'This rule is empty, so it cannot be saved or activated.' : 'This rule cannot be saved or activated yet.',
    need: `At a minimum, ${list}.`,
    /* One thing missing is named; several are named by the part of the rule they are in: "Needs Who and Then". */
    short: needs.length === 1 ? CARD_SHORT[gaps[0].field] : `Needs ${listWords([...new Set(gaps.map((g) => CARD_PART[g.field]))])}`,
  }
}

/** An address the alert can be sent to: the same test the field's own help line uses (WhatEditor). */
export const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* What a condition with a value can still leave unanswered, worded after its own field (23 Nov 2026 audit): a time
   window needs both ends; a number compared above or below must be a number; a risk score is 0 to 100. */
function conditionGapText(c: Condition): string | null {
  const vals = c.values.map((v) => v.trim())
  /* A window with an end left out: the engine fills it with midnight, so 'before 17:00' would run as 17:00 to 23:59. */
  if (conditionType(c.typeId).valueKind === 'time' && (!vals[0] || !vals[1])) return 'Choose both times.'
  /* Sign-in time: a day, both ends of each day's hours, and an end that is not the start (schedule.ts). */
  if (conditionType(c.typeId).valueKind === 'schedule') return scheduleGap(vals.filter(Boolean))
  if (vals.every((v) => !v)) return GAP_TEXT.condition
  if ((c.typeId === 'user-attr' || c.typeId === 'custom-attr') && (c.operator === 'above' || c.operator === 'below') && !Number.isFinite(Number(vals[0])))
    return 'Enter a number.'
  if (c.typeId === 'device-risk') {
    const n = Number(vals[0])
    if (!Number.isFinite(n) || n < 0 || n > 100) return 'Enter a score from 0 to 100.'
  }
  return null
}

const gap = (at: string, field: GapField, part?: string, text: string = GAP_TEXT[field]): RuleGap => ({ at, field, ...(part ? { part } : null), text })

/* A number compared twice where both must hold (testers' sheet, 28 Nov 2026: "Device risk score above 70 AND above 69"
   was marked Complete). The same comparison twice is one too many; above and below make a band, and a band no number
   fits ("above 70 and below 30") never matches. The later condition carries the reason. Design only. */
export const NUMBER_TWICE: boolean = shows('numberTwiceGap')

const isNumberKind = (c: Condition) => {
  const kind = conditionType(c.typeId).valueKind
  return kind === 'range' || kind === 'number'
}

/** The AND-runs of a rule's If: each card joined by AND, or every card at once when the cards themselves are joined by AND. */
function andRuns(when: Rule['when']): Condition[][] {
  const anded = when.cards.filter((k) => (k.join ?? 'and') === 'and')
  if ((when.join ?? 'or') === 'and' && anded.length === when.cards.length) return [anded.flatMap((k) => k.conditions)]
  return anded.map((k) => k.conditions)
}

/** The reason under each number condition that repeats or empties an earlier one in the same AND-run, by condition id. */
export function numberClashes(when: Rule['when']): Map<string, string> {
  const out = new Map<string, string>()
  for (const run of andRuns(when)) {
    const seen: Condition[] = []
    for (const c of run) {
      const n = Number(c.values[0]?.trim())
      if (!isNumberKind(c) || (c.operator !== 'above' && c.operator !== 'below') || !c.values[0]?.trim() || !Number.isFinite(n)) continue
      const label = conditionType(c.typeId).label
      const same = seen.find((s) => s.typeId === c.typeId && s.operator === c.operator)
      const other = seen.find((s) => s.typeId === c.typeId && s.operator !== c.operator)
      if (same) {
        out.set(c.id, `${label} is already ${same.operator} ${same.values[0].trim()}. Keep one.`)
      } else if (other) {
        const lo = c.operator === 'above' ? n : Number(other.values[0])
        const hi = c.operator === 'below' ? n : Number(other.values[0])
        if (lo >= hi) out.set(c.id, `No ${label.toLowerCase()} is above ${lo} and below ${hi}.`)
      }
      seen.push(c)
    }
  }
  return out
}

/** What one rule leaves empty, in the order the panel asks: name, conditions, then the outcome and its factors. */
/* `post`: a post sign-in rule (post-board.ts). Its Then is its action, which has a refusal of its own, so only the name,
   the who and the conditions are asked here. */
export function gapsOf(rule: Rule, at: string = rule.id, terminal = false, post = false): RuleGap[] {
  const out: RuleGap[] = []
  if (!terminal && !rule.name.trim()) out.push(gap(at, 'name'))
  /* Every included group or person is also an exception: the rule decides nobody's sign-in. */
  if (!terminal && whoCoversNobody(rule.who)) out.push(gap(at, 'who'))
  /* Nobody has said who it is for yet (`whoOpen`). */
  else if (!terminal && rule.whoOpen) out.push(gap(at, 'who', undefined, 'Choose who this rule applies to.'))
  if (!terminal) {
    const clashes = NUMBER_TWICE ? numberClashes(rule.when) : null
    for (const card of rule.when.cards) {
      if (card.conditions.length === 0) out.push(gap(at, 'group', card.id))
      for (const c of card.conditions) {
        const text = conditionGapText(c) ?? clashes?.get(c.id) ?? null
        if (text) out.push(gap(at, 'condition', c.id, text))
      }
    }
  }
  if (post) return out
  /* The rule's email (rollout `emailOnThen`): an administrator address that is not one. Events cannot be emptied there. */
  if (EMAIL_ON_THEN && !rule.outcomeOpen) {
    const to = ruleEmailOf(rule)?.adminTo ?? []
    if (badAddresses(to).length) out.push(gap(at, 'alert-email'))
  } else if (rule.decision === 'deny' && !rule.outcomeOpen) {
    /* A Deny's email alerts: switched on with nothing that sends them, or to an address that is not one. */
    if ((rule.denyAlertAdmins || rule.denyAlertUsers) && !(rule.denyAlertOn?.length)) out.push(gap(at, 'alerts'))
    const email = rule.denyAlertEmail?.trim()
    if (rule.denyAlertAdmins && email && !EMAIL_SHAPE.test(email)) out.push(gap(at, 'alert-email'))
  }
  /* Nobody pressed Allow or Deny on a new rule: the Allow it holds is the blank's default, not an answer. */
  if (rule.outcomeOpen && !terminal) {
    out.push(gap(at, 'outcome'))
    return out
  }
  if (rule.decision !== 'deny' && rule.firstFactor === 'Specific' && !rule.firstFactorMethod) out.push(gap(at, 'first-factor'))
  if (rule.decision === '2fa' && rule.secondFactor === 'specific' && (rule.secondFactorMethods?.length ?? 0) === 0) out.push(gap(at, 'methods'))
  if (rule.decision === '2fa' && rule.secondFactor === 'chain' && (rule.methodChain?.length ?? 0) === 0) out.push(gap(at, 'chain'))
  return out
}

/** Every gap in a policy: its rules top to bottom, then "Nothing else matched". */
export function policyGaps(p: Pick<Policy, 'rules' | 'fallback'>, post = false): RuleGap[] {
  return [...p.rules.flatMap((r) => gapsOf(r, r.id, false, post)), ...(p.fallback ? gapsOf(p.fallback, 'fallback', true, post) : [])]
}

/** The panel part a gap opens on. The panel draws Then below If whichever is chosen, and focus goes to the reason. */
export const gapPart = (g: RuleGap): Part => (g.field === 'name' || g.field === 'who' ? 'who' : 'when')

/* The gaps being shown: empty until a save was refused, then every gap left, until none is. */
/* EACH REFUSED SAVE, COUNTED (owner, 1 Dec 2026, of the card's note standing on every new rule: "this shouldn't have
   happened. It's very awkward. Every time, I can see this thing … add it while only activate policy. It will showcase
   for a few times and then can hide").

   A new rule says nothing about being unfinished: of course it is. The card's note belongs to the moment a save or an
   activate is refused over it, so the builder counts those here, and a card shows its note for `GAP_NOTE_MS` after
   each one, then folds it away. What stays until the rule is fixed is the card's red edge and its one small pill. */
/* Four seconds, down from seven (owner, 1 Dec 2026: "reduce the duration"): long enough to read two lines once. */
export const GAP_NOTE_MS = 4000
let refusedSaves = 0
const refusedListeners = new Set<() => void>()
/** Called by the builder each time a save or an activate is refused over unfinished rules. */
export function noteRefusedSave(): void {
  refusedSaves += 1
  refusedListeners.forEach((l) => l())
}
const subscribeRefused = (l: () => void) => {
  refusedListeners.add(l)
  return () => {
    refusedListeners.delete(l)
  }
}
const readRefused = () => refusedSaves
/** How many saves have been refused so far: a card re-shows its note when this moves. */
export const useRefusedSaves = (): number => useSyncExternalStore(subscribeRefused, readRefused, readRefused)

export const RuleGapsContext = createContext<readonly RuleGap[]>([])
export const useRuleGaps = (): readonly RuleGap[] => useContext(RuleGapsContext)

/** The reason under one field, or null: `at` is the rule's id or 'fallback'. */
export function gapText(shown: readonly RuleGap[], at: string, field: GapField, part?: string): string | null {
  return shown.find((g) => g.at === at && g.field === field && (part === undefined || g.part === part))?.text ?? null
}
