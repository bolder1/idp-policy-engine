import { FALLBACK_NAME } from '../../data'
import { CANT_TELL, DECISION_WORDS } from '../../decision-words'
import type { CheckRow, EngineRule, EngineRun } from '../sign-in-tests/engine-run'
import { boardIdOf } from '../sign-in-tests/layouts/board-run-model'
import { stepLabel, type SignInScreens } from '../testing/screens-of'
import { aboveWords, decidedBy, missesOf, needsWords, valueOfRow, whyOf, type HeldRow } from './board-check-run'
import { SIMULATOR_BUILDER, liveWords, type BasicResult } from './check-basic'

/* What Test sign-in's result panel says of a run (CheckBoardResult.tsx), from the engine run only: the hero's facts and
   the reason's lines. Kept apart from the component file so it stays components-only. */

export type Tone = 'positive' | 'negative' | 'notice' | 'neutral'
export const toneOf = (d: BasicResult['decision']): Tone => (d === 'deny' ? 'negative' : d === 'cant-tell' ? 'notice' : d ? 'positive' : 'neutral')

/* A deny with no policy on the application meets the default deny page (CheckBasicResult.tsx's words). */
const NO_POLICY_DENY = 'You are not permitted to sign in. Please contact your administrator.'

/** One line of the reason: a fact of the run, said once. */
export type ReasonLine =
  | { kind: 'above'; key: string; text: string }
  | { kind: 'cond'; key: string; row: HeldRow }
  | { kind: 'fact'; key: string; label: string; text: string }
  | { kind: 'then'; key: string; text: string; methods: string[] }

export interface ResultModel {
  tone: Tone
  verdict: string
  /** The person's name, or "they". */
  who: string
  /** The deciding rule, one line ("Rule 3 · Finance, on a compliant device"), and its card; or the sentence that decided. */
  rule: { text: string; id: string | null }
  denyRef: string
  lines: ReasonLine[]
  screens: SignInScreens[]
  hasSee: boolean
  /** The run told as a short story, sentence by sentence: what the rules above did, which rule decided and what that
      means for the person; on Can't tell, what was not stated, what happens if it does not apply, and what settles it. */
  story: string[]
  /** The story, sentence by sentence, as runs with their marks: the panel draws each as a chunk, brief-style. */
  chunks: StorySeg[][]
  /** The Why card's one line, folded: the run's own reason, never another policy's or a group's. */
  gist: string
  /** The person's first name (or "They"), as the story says it. */
  first: string
  /** What the deciding rule asks for (empty on a refusal). */
  thenWords: string
  /** No policy covers the person on this application. */
  noPolicy: boolean
}

/** What the slider says of a run: the hero's facts and the reason's lines, from the engine run only. */
export function resultModel(result: BasicResult, plan: EngineRun, walked: boolean): ResultModel {
  const tone = toneOf(result.decision)
  const see = result.see
  const who = see.who || see.first
  const verdict = result.decision === 'cant-tell' ? CANT_TELL : result.decision ? DECISION_WORDS[result.decision] : ''

  const land = walked && plan.landing !== null ? plan.rules[plan.landing] : undefined
  const by = walked ? decidedBy(plan) : ''
  const decidedSentence = /^Decided by\s+/.test(result.by)
  const byValue = result.by.replace(/^Decided by\s+/, '')
  /* No policy on the application: the sentence is the reason, and the hero's line. */
  const noPolicy = !decidedSentence && result.decision === 'deny' && !!byValue
  const rule: ResultModel['rule'] = land
    ? land.index === null
      ? { text: by.replace(/^Decided by /, ''), id: 'fallback' }
      : { text: `Rule ${land.index + 1} · ${land.name.trim() || 'Untitled rule'}`, id: land.id }
    : walked && plan.blacklist
      ? { text: by, id: null }
      : { text: byValue, id: null }

  const screens: SignInScreens[] =
    see.screens.some((x) => x.steps.length > 0) || !noPolicy ? see.screens : [{ decision: 'deny', policyName: '', ruleName: '', steps: [{ kind: 'deny', message: NO_POLICY_DENY }] }]
  const hasSee = screens.some((x) => x.steps.length > 0) && !!see.appId

  const lines: ReasonLine[] = []
  if (walked) {
    const above = aboveWords(missesOf(plan))
    if (above) lines.push({ kind: 'above', key: 'above', text: above })
    for (const h of whyOf(plan)) lines.push({ kind: 'cond', key: h.key, row: h })
  } else {
    if (result.whyKind === 'reason' && !noPolicy) result.why.forEach((w, i) => lines.push({ kind: 'fact', key: `why-${i}`, label: 'Reason', text: w }))
    if (result.whyKind === 'needs' && result.why.length > 0) lines.push({ kind: 'fact', key: 'needs', label: 'Not stated', text: result.why.join(', ') })
    const note = noPolicy ? '' : result.note && see.who ? result.note.replace(see.who, see.first) : result.note
    if (note) lines.push({ kind: 'fact', key: 'note', label: 'Note', text: note })
  }
  /* What each of the person's groups gets on their own (the form promises it for a person in two or more groups). */
  const groups = plan.asEachGroup && plan.asEachGroup.rows.length > 1 ? plan.asEachGroup : null
  groups?.rows.forEach((g) =>
    lines.push({ kind: 'fact', key: `group-${g.key}`, label: g.label, text: [g.words, g.ruleNumber !== null ? `rule ${g.ruleNumber}` : g.ruleName, g.policyName && !walked ? g.policyName : ''].filter(Boolean).join(' · ') }),
  )
  if (SIMULATOR_BUILDER && result.live) {
    const words = liveWords(result.live)
    const at = words.indexOf(': ')
    lines.push({ kind: 'fact', key: 'live', label: at < 0 ? result.live.label : words.slice(0, at), text: at < 0 ? words : words.slice(at + 2) })
  }

  /* The Then: what the person is asked for, from the deciding rule's pages (never on a refusal: the verdict says it). */
  const thenScreen = land ? (screens.find((x) => x.ruleName === land.name) ?? (screens.length === 1 ? screens[0] : undefined)) : screens.length === 1 ? screens[0] : undefined
  const thenSteps = thenScreen && thenScreen.decision !== 'deny' ? thenScreen.steps.map(stepLabel) : []
  const asked = result.whyKind === 'asked' ? result.why : []
  const thenWords = thenSteps.length > 0 ? thenSteps.join(', then ') : asked.join(', ')
  if (thenWords && result.decision !== 'deny') lines.push({ kind: 'then', key: 'then', text: thenWords, methods: thenSteps.length > 0 ? thenSteps : asked })

  const first = see.first && see.first !== 'them' ? see.first : 'They'
  const thenOf = thenOfScreens(screens)
  const told: Told = walked
    ? toldOf(plan, result.decision, first, result.decision === 'deny' ? '' : thenWords, thenOf)
    : noPolicy
      ? { story: [`No policy covers ${mk('person', first)} on ${see.appName ? mk('app', see.appName, see.appId) : 'this application'}, so ${mk('person', first)} ${mk('deny', 'is denied')}.`], gist: 'No policy on this application' }
      : toldElsewhere(plan, result, first, byValue, result.decision === 'deny' ? '' : thenWords, lines.find((l): l is Extract<ReasonLine, { kind: 'fact' }> => l.kind === 'fact' && l.key === 'note')?.text ?? '')

  return { tone, verdict, who, first, thenWords: result.decision === 'deny' ? '' : thenWords, noPolicy, rule: rule.text ? rule : { text: '', id: null }, denyRef: result.denyRef ?? '', lines, screens, hasSee, story: told.story.map(plainOf), chunks: told.story.map(segsOf), gist: plainOf(told.gist) }
}

interface Told {
  story: string[]
  gist: string
}
/* The story names things as it goes: a person, a rule, a group, the network… Each is tagged where it is written, so the
   same sentence yields its plain text (the gist, the tests) and its chunks with marks (the panel's brief-style story). */
export type StoryKind = 'person' | 'group' | 'app' | 'policy' | 'rule' | 'network' | 'device' | 'risk' | 'time' | 'cond' | 'allow' | 'twofa' | 'deny'
/** A run of a story sentence: plain words, or a named thing drawn with its mark (`ref`: an app's id for its logo). */
export interface StorySeg {
  text: string
  kind?: StoryKind
  ref?: string
}
const OPEN = '\u27e6'
const SHUT = '\u27e7'
const TAG = /\u27e6([a-z]+)(?:~([^|\u27e7]*))?\|([^\u27e7]*)\u27e7/g
const mk = (kind: StoryKind, text: string, ref = ''): string => (text ? `${OPEN}${kind}${ref ? `~${ref}` : ''}|${text}${SHUT}` : '')
/** A tagged sentence, as plain text. */
export const plainOf = (t: string): string => t.replace(TAG, (_m, _k, _r, text: string) => text)
/** A tagged sentence, as runs. */
export function segsOf(t: string): StorySeg[] {
  const out: StorySeg[] = []
  let at = 0
  for (const m of t.matchAll(TAG)) {
    if (m.index > at) out.push({ text: t.slice(at, m.index) })
    out.push({ text: m[3], kind: m[1] as StoryKind, ...(m[2] ? { ref: m[2] } : {}) })
    at = m.index + m[0].length
  }
  if (at < t.length) out.push({ text: t.slice(at) })
  return out
}
const lower = (t: string): string => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t)
/* Capitalise the first letter a reader sees, inside a tag when the sentence opens on one. */
const upper = (t: string): string => {
  if (!t) return t
  if (t.startsWith(OPEN)) {
    const bar = t.indexOf('|')
    return bar < 0 ? t : t.slice(0, bar + 1) + t.charAt(bar + 1).toUpperCase() + t.slice(bar + 2)
  }
  return t.charAt(0).toUpperCase() + t.slice(1)
}
const KIND_OF: Partial<Record<CheckRow['category'], StoryKind>> = { network: 'network', place: 'network', device: 'device', risk: 'risk', time: 'time', who: 'group' }
const kindOf = (c: Pick<CheckRow, 'category'>): StoryKind => KIND_OF[c.category] ?? 'cond'

/** What a rule asks the person for, by its own sign-in pages ("Password, then OTP over Email"), or '' when the run has
    none for it. Every rule a Can't tell could land on has its pages, so its outcome is said in its own methods. */
export const thenOfScreens =
  (screens: readonly SignInScreens[]) =>
  (r: Pick<EngineRule, 'name' | 'decision'>): string => {
    if (r.decision === 'deny') return ''
    const s = screens.find((x) => x.ruleName === r.name && x.decision !== 'deny')
    return s ? s.steps.map(stepLabel).join(', then ') : ''
  }
type ThenOf = (r: Pick<EngineRule, 'name' | 'decision'>) => string
const NO_THEN: ThenOf = () => ''

/* "Rule 2", "Rules 2 and 5", "Rules 1, 2 and 4", "Rules 1 to 6" (three or more in a row). */
const rulesWord = (ns: readonly number[]): string => {
  if (ns.length === 1) return mk('rule', `Rule ${ns[0]}`)
  const run = ns.length >= 3 && ns.every((n, i) => i === 0 || n === ns[i - 1] + 1)
  return mk('rule', run ? `Rules ${ns[0]} to ${ns[ns.length - 1]}` : `Rules ${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`)
}
/* "rule 2", "rule 1 or rule 2", "rules 1, 2 or 3" — inside a sentence. */
const orRules = (ns: readonly number[]): string =>
  ns.length === 1 ? mk('rule', `rule ${ns[0]}`) : ns.length === 2 ? `${mk('rule', `rule ${ns[0]}`)} or ${mk('rule', `rule ${ns[1]}`)}` : mk('rule', `rules ${ns.slice(0, -1).join(', ')} or ${ns[ns.length - 1]}`)
/* "device", "network and device". */
const andWords = (ws: readonly string[]): string => (ws.length <= 1 ? (ws[0] ?? '') : `${ws.slice(0, -1).join(', ')} and ${ws[ws.length - 1]}`)
/* "its only check", "both checks", "all 3 checks". */
const checksWord = (n: number): string => (n === 1 ? 'its only check' : n === 2 ? 'both checks' : `all ${n} checks`)
const numberOf = (r: Pick<EngineRule, 'index'>): number => (r.index ?? 0) + 1
/* "Rule 3" / "rule 3" / "the last row", tagged. */
const ruleW = (n: number, cap = true): string => mk('rule', `${cap ? 'Rule' : 'rule'} ${n}`)
const LAST = mk('rule', 'the last row')

/* The person's name off the front of the engine's who line: "Maya Iyer is not in Contractors" → "not in Contractors". */
function whoRest(plan: EngineRun, line: string): string {
  const person = plan.personName || plan.conflicts?.personName || ''
  return person && line.startsWith(`${person} is `) ? line.slice(person.length + 4) : ''
}

/* A list said by people ("Sales, Finance and HR", "Engineering or DevOps") as its names. */
const namesIn = (list: string): string[] =>
  list
    .split(/,\s*|\s+and\s+|\s+or\s+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)

/* Why a row did not hold, as a clause: "Maya isn’t in Contractors", "the device (Android 12 phone) isn’t in Compliant
   devices", "the network (Office network) is in Corporate offices, which this rule leaves out". */
function missClause(plan: EngineRun, r: Pick<EngineRule, 'via' | 'checks'>, c: Pick<CheckRow, 'category' | 'word' | 'requirement' | 'line' | 'value'>, first: string): string {
  const value = valueOfRow(plan, r, c)
  if (c.category === 'who') {
    const rest = whoRest(plan, c.line)
    if (/^not in the rule$/i.test(rest)) return `this rule is only for ${mk('group', c.requirement || 'someone else')}`
    if (/^an exception$/.test(rest)) return `${first} is named as an exception in this rule`
    if (/, an exception$/.test(rest)) {
      /* The engine names the exception first. It is the reason only when the person is also in a group the rule lets in
         (Leo, in Engineering and Contractors); a person in none of them (Devon, in Contractors only) is simply not in. */
      const included = namesIn(c.requirement.replace(/\s+except\b.*$/i, ''))
      const theirs = namesIn(value)
      const alsoIn = /^everyone\b/i.test(c.requirement) || theirs.some((g) => included.includes(g))
      if (!alsoIn && c.requirement) return `${first} isn’t in ${mk('group', c.requirement.replace(/\s+except\b.*$/i, ''))}`
      return `${first} is in ${mk('group', rest.replace(/^in /, '').replace(/, an exception$/, ''))}, which this rule leaves out`
    }
    if (rest.startsWith('not in ')) return `${first} isn’t in ${mk('group', rest.slice(7))}`
    if (rest.startsWith('not ')) return `${first} isn’t ${rest.slice(4)}`
    if (rest.startsWith('in ')) return `${first} is in ${mk('group', rest.slice(3))}`
    if (rest) return `${first} is ${rest}`
    return c.requirement ? `${first} isn’t in ${mk('group', c.requirement)}` : `${first} isn’t covered`
  }
  const word = c.word.toLowerCase() || 'check'
  if (!c.requirement) return `the ${word} didn’t hold`
  const k = kindOf(c)
  if (/^Not\b/.test(c.requirement)) return `the ${word} ${mk(k, value)} is in ${mk(k, c.requirement.replace(/^Not (in )?/, ''))}, which this rule leaves out`
  return `the ${word} ${mk(k, value)} isn’t in ${mk(k, c.requirement)}`
}

/* What a decision means for the person: "Maya signs in with Password, then Google Authenticator", "Maya is denied". */
function outcomeClause(decision: EngineRule['decision'], first: string, thenWords: string): string {
  const k: StoryKind = decision === 'deny' ? 'deny' : decision === '2fa' ? 'twofa' : 'allow'
  if (decision === 'deny') return `${first} ${mk(k, 'is denied')}`
  if (thenWords) return `${first} ${mk(k, `signs in with ${thenWords}`)}`
  return `${first} ${mk(k, decision === '2fa' ? 'signs in with a second step' : 'signs in with one step')}`
}

/* What a run could not read, split by why: a field the test leaves empty ("device"), or a network that is stated but has
   no place a country or zone could be read from ("Tor exit"). */
interface Unread {
  empty: string[]
  placeless: string[]
}
const PLACE: ReadonlySet<CheckRow['category']> = new Set(['network', 'place'])
function unreadOf(rules: readonly EngineRule[]): Unread {
  const empty = new Set<string>()
  const placeless = new Set<string>()
  for (const r of rules) {
    for (const c of r.checks.slice(0, r.checked || r.checks.length)) {
      if (c.status !== 'unknown') continue
      const stated = !c.missing && c.value && c.value !== 'Not stated'
      if (stated && PLACE.has(c.category)) placeless.add(c.value)
      else if (c.word) empty.add(c.word.toLowerCase())
    }
  }
  return { empty: [...empty], placeless: [...placeless] }
}
/* "the device", "the place", "the device and the place". */
function unreadWhat(u: Unread): string {
  const parts = u.empty.map((w) => `the ${w}`)
  if (u.placeless.length > 0) parts.push('the place')
  return andWords(parts) || 'one more fact'
}
/* What the test left out, said after "check …": "which this test doesn’t include", "and the network (Tor exit) has none". */
function unreadWhy(u: Unread): string {
  const net = `the network ${mk('network', u.placeless.join(', '))}`
  if (u.empty.length > 0 && u.placeless.length > 0) return `This test leaves out the ${andWords(u.empty)}, and ${net} has no place.`
  if (u.placeless.length > 0) return `${upper(net)} has no place to read.`
  return `This test doesn’t include ${u.empty.length > 1 ? 'them' : 'it'}.`
}
/* What settles it: "Pick the device and run it again." */
function unreadAsk(u: Unread): string {
  if (u.empty.length > 0 && u.placeless.length > 0) return `Pick the ${andWords(u.empty)} and a network with a known place, then run it again.`
  if (u.placeless.length > 0) return 'Pick a network with a known place and run it again.'
  return `Pick the ${andWords(u.empty)} and run it again.`
}
const unreadGist = (u: Unread): string => `Needs ${unreadWhat(u)}`

/* The rules above the landing that could not tell, in order. */
function unknownAbove(plan: EngineRun): EngineRule[] {
  const stop = plan.landing ?? plan.rules.length
  return plan.rules.filter((r, at) => at < stop && r.index !== null && r.state === 'unknown')
}

/* A risk step that changed the deciding rule's answer: the clause that leads into the outcome, and its gist. A step that
   only allows (or asks for a second step the rule already asks for) changed nothing, so it is not said. */
interface RiskTurn {
  /** Follows "matched both checks": ", but device risk is 85, which is too high, so" / ", but device risk is 50, so a
      second step is asked:". */
  join: string
  gist: string
}
function riskTurn(plan: EngineRun, land: EngineRule | undefined): RiskTurn | null {
  const su = plan.outcome.stepUp
  if (!su || !land) return null
  const deny = /deny|block|refuse/i.test(su.step)
  const asks = /mfa|2fa|second|step/i.test(su.step) && !deny
  const said = mk('risk', `device risk ${su.score === null ? 'isn’t stated' : `is ${su.score}`}`)
  if (deny && land.decision !== 'deny')
    return { join: `, but ${said}, which ${su.score === null ? 'this rule refuses' : 'is too high'}, so`, gist: su.score === null ? 'Device risk not stated: refused' : `Device risk ${su.score} is too high` }
  if (asks && land.decision === '1fa')
    return { join: `, but ${said}, so a second step is asked:`, gist: su.score === null ? 'Device risk not stated: second step' : `Device risk ${su.score} asks a second step` }
  return null
}

/** The run told for the result card, and the Why card's one line, from the engine run only. `decision` is what the run
    landed on (after a risk step); `thenWords` what the person is asked for (empty on a refusal); `thenOf` each rule's own
    methods, for the rules a Can't tell could land on. */
export function toldOf(plan: EngineRun, decision: BasicResult['decision'], name: string, thenWords: string, thenOf: ThenOf = NO_THEN): Told {
  const first = mk('person', name)
  if (plan.blacklist) {
    const zone = plan.blacklist.zoneName
    return { story: [`This sign-in comes from ${mk('network', zone)}, which this policy blocks, so ${first} ${mk('deny', 'is denied')} before any rule is checked.`], gist: `Blocked by ${zone}` }
  }
  const land = plan.landing !== null ? plan.rules[plan.landing] : undefined
  const ruled = plan.rules.filter((r) => r.index !== null)
  const final = decision && decision !== 'cant-tell' ? decision : (land?.decision ?? 'deny')
  if (ruled.length === 0) return { story: [`This policy has no rules yet, so ${outcomeClause(final, first, thenWords)}.`], gist: 'No rules yet' }

  const misses = missesOf(plan)
  const missed = misses.filter((m) => m.kind === 'miss')
  const off = misses.filter((m) => m.kind === 'off')
  const story: string[] = []
  const landPhrase = (l: EngineRule | undefined): string => (!l || l.index === null ? LAST : ruleW(numberOf(l), false))

  if (decision === 'cant-tell') {
    const unknown = unknownAbove(plan)
    const ownUnknown = land && land.index !== null && land.state === 'unknown' ? [land] : []
    const u = unreadOf([...unknown, ...ownUnknown])
    const landOutcome = land ? outcomeClause(land.decision, first, thenWords || thenOf(land)) : outcomeClause('deny', first, '')
    if (unknown.length > 0) {
      const ns = unknown.map(numberOf)
      story.push(`${rulesWord(ns)} ${unknown.length === 1 ? 'checks' : 'check'} ${unreadWhat(u)}. ${unreadWhy(u)}`)
      const outs = unknown.map((r) => outcomeClause(r.decision, first, thenOf(r)))
      const rest = `${landPhrase(land)} decides and ${landOutcome}`
      /* Each way it could go is its own chunk: one line per branch, the fallback last. */
      if (unknown.length === 1) story.push(`If ${ruleW(ns[0], false)} matches, ${outs[0]}.`, `If not, ${rest}.`)
      else if (outs.every((o) => o === outs[0])) story.push(`If ${orRules(ns)} matches, ${outs[0]}.`, `If ${unknown.length === 2 ? 'neither does' : 'none does'}, ${rest}.`)
      else story.push(...ns.map((n, i) => `If ${ruleW(n, false)} matches, ${outs[i]}.`), `If ${unknown.length === 2 ? 'neither does' : 'none does'}, ${rest}.`)
    } else if (land) {
      story.push(`${upper(landPhrase(land))} checks ${unreadWhat(u)}. ${unreadWhy(u)}`)
      story.push(`If it matches, ${landOutcome}.`, 'If not, a later rule decides.')
    }
    story.push(unreadAsk(u))
    return { story, gist: unreadGist(u) }
  }

  /* What the rules above did, in rule order: the misses with their reasons, the rules switched off. */
  const reason = (m: (typeof missed)[number]): string => {
    const r = plan.rules.find((x) => x.index === m.n - 1)
    const c = r && r.failing !== null ? r.checks[r.failing] : undefined
    return r && c ? missClause(plan, r, c, first) : 'a check didn’t hold'
  }
  const why = missed.map(reason)
  const ns = missed.map((m) => m.n)
  let missSaid = ''
  if (missed.length === 1) missSaid = `${ruleW(ns[0])} didn’t match: ${why[0]}.`
  else if (missed.length > 1 && why.every((w) => w === why[0])) missSaid = `${rulesWord(ns)} didn’t match: ${why[0]}.`
  else if (missed.length === 2) missSaid = `${ruleW(ns[0])} didn’t match because ${why[0]}, and ${ruleW(ns[1], false)} because ${why[1]}.`
  else if (missed.length > 2) missSaid = `${rulesWord(ns)} didn’t match. ${ruleW(ns[0])}, for one: ${why[0]}.`
  const offSaid = off.length > 0 ? `${rulesWord(off.map((m) => m.n))} ${off.length === 1 ? 'is' : 'are'} switched off.` : ''
  const offFirst = off.length > 0 && (missed.length === 0 || off[0].n < missed[0].n)
  for (const s of offFirst ? [offSaid, missSaid] : [missSaid, offSaid]) if (s) story.push(s)

  if (!land) return { story, gist: story.length > 0 ? 'No rule decided' : '' }
  const outcome = outcomeClause(final, first, thenWords)
  if (land.index === null) {
    if (missed.length === 0 && off.length > 0) {
      story.push(`No rule is on, so ${LAST} decides: ${outcome}.`)
      return { story, gist: 'No rule is on' }
    }
    story.push(missed.length > 0 ? `So ${LAST} decides: ${outcome}.` : `No rule matched, so ${LAST} decides: ${outcome}.`)
    return { story, gist: 'No rule matched' }
  }
  const n = land.checks.length
  const turn = riskTurn(plan, land)
  const held = n === 0 ? `applies to ${mk('group', 'everyone')}` : `matched ${checksWord(n)}`
  story.push(turn ? `${ruleW(numberOf(land))} ${held}${turn.join} ${outcome}.` : `${ruleW(numberOf(land))} ${held}, so ${outcome}.`)
  const met = n === 0 ? 'Applies to everyone' : n === 1 ? 'One check met' : n === 2 ? 'Both checks met' : `All ${n} checks met`
  return { story, gist: turn ? turn.gist : final === 'deny' ? `Rule ${numberOf(land)} denies` : met }
}

/* A run another policy decided (the person is outside this one), or a refusal told by its reason: said from the result,
   since the board has no walk of that policy. */
function toldElsewhere(plan: EngineRun, result: BasicResult, name: string, byValue: string, thenWords: string, note: string): Told {
  const first = mk('person', name)
  /* "Global Default Policy · Rule 1" → "rule 1 of Global Default Policy". */
  const m = /^(.*?)\s*·\s*Rule\s+(\d+)$/i.exec(byValue)
  const last = /^(.*?)\s*·\s*(last row|nothing else matched)$/i.exec(byValue)
  const decider = m ? `${mk('rule', `rule ${m[2]}`)} of ${mk('policy', m[1])}` : last ? `${LAST} of ${mk('policy', last[1])}` : byValue ? mk('policy', byValue) : ''
  const noteSaid = note ? (name && note.startsWith(name) ? first + note.slice(name.length) : note).replace(/\.$/, '') : ''
  const lead = noteSaid ? `${noteSaid}, so ${decider || 'another policy'} decides.` : ''
  const said = (s: string[]): string[] => (lead ? [lead, ...s] : s)

  if (result.decision === 'deny') {
    const reason = result.whyKind === 'reason' ? (result.why[0] ?? '') : ''
    const zone = /^Denied by (.+)$/i.exec(reason)
    if (zone) return { story: said([`This sign-in comes from ${mk('network', zone[1])}, which ${note ? 'that' : 'this'} policy blocks, so ${first} ${mk('deny', 'is denied')} before any rule is checked.`]), gist: `Blocked by ${zone[1]}` }
    if (/no rule let/i.test(reason)) return { story: said([`No rule matched, so ${LAST} decides: ${first} ${mk('deny', 'is denied')}.`]), gist: 'No rule matched' }
    const su = plan.outcome.stepUp
    if (su && /risk/i.test(reason))
      return { story: said([`${upper(decider || 'The rule')} matched, but ${mk('risk', `device risk ${su.score === null ? 'isn’t stated' : `is ${su.score}`}`)}, which is too high, so ${first} ${mk('deny', 'is denied')}.`]), gist: su.score === null ? 'Device risk not stated: refused' : `Device risk ${su.score} is too high` }
    if (decider) return { story: said([`${upper(decider)} matched, so ${first} ${mk('deny', 'is denied')}.`]), gist: m ? `Rule ${m[2]} denies` : 'Denied' }
    return reason ? { story: said([`${first} ${mk('deny', 'is denied')}: ${lower(reason)}.`]), gist: reason } : { story: said([]), gist: '' }
  }
  if (result.decision === 'cant-tell') {
    const needs = result.whyKind === 'needs' ? result.why.map((w) => w.toLowerCase()) : []
    const what = needs.length > 0 ? andWords(needs.map((w) => `the ${w}`)) : 'one more fact'
    const ask = needs.length > 0 && needs.every((w) => w === 'place') ? 'Pick a network with a known place and run it again.' : needs.length > 0 ? `Pick ${what} and run it again.` : ''
    return { story: said([`It can’t tell which way ${decider || 'that policy'} goes without ${what}.`, ask].filter(Boolean)), gist: `Needs ${what}` }
  }
  if (!result.decision) return { story: [], gist: '' }
  const outcome = outcomeClause(result.decision, first, thenWords)
  if (!decider) return { story: [`${upper(outcome)}.`], gist: '' }
  return note
    ? { story: [`${noteSaid}, so ${decider} decides: ${outcome}.`], gist: 'Another policy decides' }
    : { story: [`${upper(decider)} decides: ${outcome}.`], gist: `${upper(plainOf(decider))} decides` }
}

/** One rule of the run, as the panel says it when the rule is opened on the canvas. */
export interface RuleRead {
  id: string
  /** "3", or "*" for the last row. */
  n: string
  name: string
  state: 'match' | 'miss' | 'unknown' | 'off' | 'not-reached' | 'possible'
  /** "Matched", "Not matched", "Can't tell", "Switched off", "Not reached". */
  label: string
  /** One or two sentences: why it went as it did. */
  said: string
  /** The same, as runs with their marks. */
  segs: StorySeg[]
  /** Each check: what the sign-in had, what the rule needs, and how it went ('skip': not checked). */
  rows: { key: string; word: string; has: string; needs: string; status: 'pass' | 'fail' | 'unknown' | 'skip' }[]
}

const RULE_LABEL: Record<RuleRead['state'], string> = {
  match: 'Matched',
  miss: 'Not matched',
  unknown: CANT_TELL,
  possible: CANT_TELL,
  off: 'Switched off',
  'not-reached': 'Not reached',
}

export interface RuleReadOptions {
  /** Each rule's own methods (`thenOfScreens`), when `thenWords` is not the rule's. */
  thenOf?: ThenOf
  /** No policy covers the person on this application: none of this policy's rules is checked. Said as the reason. */
  uncovered?: string
}

/** The read of the rule whose canvas card is `cardId`, or null. `decision` and `thenWords` as `toldOf` takes them. */
export function ruleReadOf(plan: EngineRun, cardId: string, name: string, decision: BasicResult['decision'] = null, thenWords = '', opts: RuleReadOptions = {}): RuleRead | null {
  const r = plan.rules.find((x) => boardIdOf(x) === cardId)
  if (!r) return null
  const first = mk('person', name)
  const thenOf = opts.thenOf ?? NO_THEN
  const n = r.index === null ? '*' : String(r.index + 1)
  const ruleName = r.index === null ? FALLBACK_NAME : r.name.trim() || 'Untitled rule'
  const land = plan.landing !== null ? plan.rules[plan.landing] : undefined
  const isLand = !!land && land === r
  const unknown = unknownAbove(plan)
  const unknownNs = unknown.map(numberOf)
  const cantTell = decision === 'cant-tell'
  const self = r.index === null ? 'the last row' : 'this rule'
  const at = plan.rules.indexOf(r)

  let state: RuleRead['state'] = r.state === 'no-match' ? 'miss' : r.state
  if (plan.blacklist || opts.uncovered) state = 'not-reached'
  else if (isLand && cantTell && unknown.length > 0) state = 'possible'
  const read = state === 'off' || state === 'not-reached' ? 0 : r.checked || r.checks.length
  const rows = r.checks.map((c, i) => ({
    key: c.key,
    word: c.word,
    has: valueOfRow(plan, r, c),
    needs: c.requirement ? needsWords(c.requirement) : '',
    status: i < read ? c.status : ('skip' as const),
  }))

  const outcome = (d: EngineRule['decision'], words: string) => outcomeClause(d, first, d === 'deny' ? '' : words)
  let said = ''
  if (opts.uncovered) said = `${opts.uncovered.replace(/\.$/, '')}, so none of this policy’s rules is checked.`
  else if (plan.blacklist) said = `This sign-in comes from ${mk('network', plan.blacklist.zoneName)}, which this policy blocks, so no rule is checked.`
  else if (state === 'match') {
    const d = isLand && decision && decision !== 'cant-tell' ? decision : r.decision
    const words = isLand ? thenWords || thenOf(r) : thenOf(r)
    const turn = isLand ? riskTurn(plan, r) : null
    const lead = r.index === null ? 'No rule above matched' : r.checks.length === 0 ? 'It applies to everyone' : 'Every check held'
    said = turn ? `${lead}${turn.join} ${outcome(d, words)}.` : `${lead}, so ${outcome(d, words)}.`
  } else if (state === 'possible' && isLand) {
    said = `It decides only if ${orRules(unknownNs)} ${unknown.length === 1 ? 'doesn’t' : 'don’t'} match. Then ${outcome(r.decision, thenWords || thenOf(r))}.`
  } else if (state === 'miss') {
    const c = r.failing !== null ? r.checks[r.failing] : undefined
    const why = c ? missClause(plan, r, c, first) : 'a check didn’t hold'
    said = `${upper(why)}.${rows.some((x) => x.status === 'skip') ? ' The rest of this rule is skipped.' : ''}`
  } else if (state === 'unknown') {
    const u = unreadOf([r])
    said =
      u.placeless.length > 0 && u.empty.length === 0
        ? `The network ${mk('network', u.placeless.join(', '))} has no place to read, so it can’t tell whether this rule matches.`
        : u.empty.length > 0
          ? `This test doesn’t include the ${andWords(u.empty)}, so it can’t tell whether this rule matches.`
          : 'It can’t tell whether this rule matches.'
  } else if (state === 'off') said = 'This rule is switched off, so it is skipped.'
  else if (cantTell && land && plan.landing !== null && at > plan.landing && land.state !== 'unknown') {
    /* Below a landing whose own checks held: one of the rules above decides either way. */
    said = `${upper(orRules([...unknownNs, ...(land.index === null ? [] : [numberOf(land)])]))} decides first, so ${self} isn’t used.`
  } else if (state === 'possible' || cantTell) said = `${upper(self)} is used only if no rule above matches.`
  else said = `${!land ? 'A rule above' : land.index === null ? upper(LAST) : ruleW(numberOf(land))} decided first, so ${self} isn’t used.`
  return { id: cardId, n, name: ruleName, state, label: RULE_LABEL[state], said: plainOf(said), segs: segsOf(said), rows }
}

/** The story said one sentence to a line (owner, 8 Dec 2026: "after one line is done the next line should start"): each
    chunk is cut after every full stop that ends a sentence. Tags are never cut. */
export function storyLines(chunks: readonly (readonly StorySeg[])[]): StorySeg[][] {
  const out: StorySeg[][] = []
  for (const chunk of chunks) {
    let line: StorySeg[] = []
    for (const seg of chunk) {
      if (seg.kind) {
        line.push(seg)
        continue
      }
      seg.text.split(/(?<=\.)\s+/).forEach((text, i) => {
        if (i > 0) {
          out.push(line)
          line = []
        }
        if (text) line.push({ text })
      })
    }
    out.push(line)
  }
  return out
    .map((l) => (l[0] && !l[0].kind ? [{ text: l[0].text.trimStart() }, ...l.slice(1)] : l))
    .filter((l) => l.some((seg) => seg.text.trim() !== ''))
}

/** The card a story's rule points at, on this run's board: "Rule 4" by its number, "the last row" by itself. Null when
    the words name no card here. */
export function storyCardOf(plan: EngineRun): (seg: StorySeg) => string | null {
  return (seg) => {
    if (seg.kind !== 'rule') return null
    const n = /\d+/.exec(seg.text)
    const r = /last row/i.test(seg.text) ? plan.rules.find((x) => x.index === null) : n ? plan.rules.find((x) => x.index === Number(n[0]) - 1) : undefined
    return r ? boardIdOf(r) : null
  }
}
