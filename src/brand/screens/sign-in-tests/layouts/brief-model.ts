import { CHECK_TRUTH } from '../../../check-truth'
import type { AccessDecision } from '../../../data'
import { DECISION_WORDS } from '../../../decision-words'
import { isNoPolicy } from '../../../no-global-default'
import type { Via } from '../conflicts'
import type { CheckRow, EngineRule, EngineRun } from '../engine-run'
import type { TokenValue } from '../../testing/sign-in-sentence'
import type { OneWhy } from './classic2-one-model'

/* -----------------------------------------------------------------------------
   The brief's model (BriefLayout.tsx), pure: the run said as ONE sentence,
   answer first, whose key phrases cite the evidence under it — and,
   for every part of it, the step it is written at, so the sentence is built
   as the engine reaches each thing. Every word comes from the plan.

     Maya Iyer [1] gets into AWS Console on one factor [5]: AWS for
     engineering teams [2] applies through Engineering [1], and rule 2 [3]
     matches because the Windows 11 laptop meets Compliant devices [4].

   The parts, in the engine's order: who (the person and the group that let
   them in), policy (the one that applies), rule (the rule that matched),
   check (the one that decided it), outcome (the factors, what they see).
   Each cited part lights its step in the panel's "How it was decided" and
   back (brief-evidence.ts, brief-panel.tsx); `num` orders them for the dock's ‹ ›.
   -------------------------------------------------------------------------- */

export type CiteId = 'who' | 'policy' | 'rule' | 'check' | 'outcome'
export const CITE_ORDER: readonly CiteId[] = ['who', 'policy', 'rule', 'check', 'outcome']
export const CITE_LABEL: Record<CiteId, string> = { who: 'Who', policy: 'Policy', rule: 'Rule', check: 'Check', outcome: 'Outcome' }

export type Tone = 'positive' | 'negative' | 'notice' | 'neutral'

/* What the admin picked in the Configure panel, named in the sentence. The
   words are ink (owner, 3 Oct 2026: "only icons are enough; you can add colour
   to the icons only"): the colour lives on the mark before them — the face and
   a group's people blue, the application its own logo, a condition's mark
   violet (brief.css). The answer's words keep the outcome's tone. */
export type Entity = 'person' | 'group' | 'app' | 'condition'

/** The mark drawn before a named thing, sized to the text. */
export type Glyph =
  | { kind: 'face'; name: string }
  | { kind: 'logo'; appId: string; name: string }
  | { kind: 'fact'; value: TokenValue }
  | { kind: 'group' }
  | { kind: 'place' }
  | { kind: 'policy' }
  | { kind: 'rule' }
  | { kind: 'outcome'; decision: AccessDecision | 'depends' }

/** A run of a part's words: plain, or a picked thing with its mark before it. */
export interface Seg {
  text: string
  entity?: Entity
  glyph?: Glyph
}

/** One piece of the sentence: glue text, or a phrase that cites a card. `at` is the step it is written at. */
export interface Part {
  key: string
  text: string
  /** The text, cut where it names a picked thing; its pieces join back to `text`. Absent: the text is one plain run. */
  segs?: Seg[]
  cite?: CiteId
  at: number
  /** The answer's own words: drawn in the outcome's tone once landed. */
  answer?: boolean
  /** A conflict's words: amber. */
  notice?: boolean
}

export interface Decisive {
  rule: number
  check: number
}

export interface BriefModel {
  parts: Part[]
  /** The conflict, said after the answer: its own sentence. Empty without one. */
  after: Part[]
  cites: CiteId[]
  num: Partial<Record<CiteId, number>>
  decisive: Decisive | null
  tone: Tone
  /** The step each part's evidence starts to arrive at (its note's first line). */
  cardAt: Record<CiteId, number>
  /** The step each part is PROVEN at: its evidence is written then. */
  provenAt: Record<CiteId, number>
}

export interface BriefInput {
  /** "Maya Iyer", or "A member of Finance". */
  person: string
  /** "Maya", or "them". */
  first: string
  app: string
  /** How the deciding policy covers the person (its audience). */
  via: Via | null
  /** The second factor's name, for "with 2FA (miniOrange Push)". */
  second: string
  /** The person's own name ('' when signed in as a group's member), for their face. */
  name?: string
  /** The person's groups (or the group chosen), by name: their mark wherever named. */
  groups?: readonly string[]
  /** The application's id, for its logo. */
  appId?: string | null
  /** The sign-in's stated facts, as the row on top says them: their marks. */
  facts?: readonly TokenValue[]
  /* ONE POLICY, ONE CARD (phase.ts ONE_POLICY_CARD, 20 Oct 2026): why the card is the policy it is (classic2-one-model.ts
     `oneWhy`). Set, the policy clause says it as the card does — the application's own policy applies, and the rule
     that matched says how the person got in; or why the Global Default applies instead. Absent, as it was. */
  one?: { why: OneWhy }
}

/* Cut `text` where it names one of `picks` — each at its first place, the
   longest first where two start together — into runs that join back to it. */
export function splitBy(text: string, picks: readonly Seg[]): Seg[] {
  const hits: { at: number; seg: Seg }[] = []
  for (const p of picks) {
    if (!p.text) continue
    const at = text.indexOf(p.text)
    if (at < 0) continue
    if (hits.some((h) => at < h.at + h.seg.text.length && h.at < at + p.text.length)) continue
    hits.push({ at, seg: p })
  }
  hits.sort((a, b) => a.at - b.at)
  const out: Seg[] = []
  let i = 0
  for (const h of hits) {
    if (h.at > i) out.push({ text: text.slice(i, h.at) })
    out.push({ ...h.seg })
    i = h.at + h.seg.text.length
  }
  if (i < text.length) out.push({ text: text.slice(i) })
  return out
}

/* The picked things a check's words name: the person and their groups for a
   who; the device, the network, the time, the place, the risk score — the
   fact the sign-in stated — for the rest. Never what the rule asks for. */
const FACT_OF: Partial<Record<CheckRow['category'], TokenValue['token']>> = { network: 'from', device: 'device', time: 'when', risk: 'risk' }

export function checkPicks(c: CheckRow, inp: Pick<BriefInput, 'name' | 'groups' | 'facts'>): Seg[] {
  if (c.category === 'who') return [...whoPicks(inp, true)]
  if (c.missing || c.value === 'Not stated' || c.category === 'app' || c.category === 'other') return []
  const tok = FACT_OF[c.category]
  const fact = tok ? inp.facts?.find((f) => f.token === tok && !f.unset) : undefined
  const glyph: Glyph | undefined = fact ? { kind: 'fact', value: fact } : c.category === 'place' ? { kind: 'place' } : undefined
  if (c.category === 'device') {
    const v = c.value.split(' · ')[0]
    return [{ text: `the ${v}`, entity: 'condition', glyph }, { text: v, entity: 'condition', glyph }]
  }
  if (c.category === 'risk') return [{ text: `Risk score ${c.value}`, entity: 'condition', glyph }, { text: c.value, entity: 'condition', glyph }]
  return [{ text: c.value, entity: 'condition', glyph }]
}

/** The person (their face) and their groups, as picks; `marks` false for the words alone. */
function whoPicks(inp: Pick<BriefInput, 'name' | 'groups'>, marks: boolean): Seg[] {
  const out: Seg[] = []
  if (inp.name) out.push({ text: inp.name, entity: 'person', glyph: marks ? { kind: 'face', name: inp.name } : undefined })
  for (const g of inp.groups ?? []) out.push({ text: g, entity: 'group', glyph: marks ? { kind: 'group' } : undefined })
  return out
}

export function toneOf(plan: Pick<EngineRun, 'outcome'>): Tone {
  const o = plan.outcome
  if (o.status === 'decided' && o.decision) return o.decision === 'deny' ? 'negative' : 'positive'
  return o.status === 'depends' ? 'notice' : 'neutral'
}

/* The check that decided it: in a rule that matched, the last condition
   past its who (the who alone, when that is all it asks); in a rule that
   could not be told, its first unknown; with nothing matching, the check the
   last rule read failed on. */
export function decisiveOf(plan: Pick<EngineRun, 'rules' | 'landing'>): Decisive | null {
  if (plan.landing === null) return null
  const land = plan.rules[plan.landing]
  if (!land) return null
  const unknownRule = plan.rules.findIndex((r) => r.index !== null && r.state === 'unknown')
  if (unknownRule >= 0) {
    const r = plan.rules[unknownRule]
    const k = r.checks.findIndex((c) => c.status === 'unknown')
    return { rule: unknownRule, check: Math.max(0, k) }
  }
  if (land.index !== null && land.checks.length > 0) {
    let k = -1
    land.checks.forEach((c, i) => {
      if (c.category !== 'who' && c.status !== 'fail') k = i
    })
    return { rule: plan.landing, check: k >= 0 ? k : 0 }
  }
  for (let i = plan.landing - 1; i >= 0; i--) {
    const r = plan.rules[i]
    if (r.visited && r.failing !== null && r.checks[r.failing]) return { rule: i, check: r.failing }
  }
  return null
}

/* The kind word after a name, so each thing in the sentence says what it is (owner, 6 Oct 2026: "it is hard to locate
   the policy for this group — add each item's name next to it"): "the AWS for engineering teams policy", "the
   Engineering group", "the AWS Console app". Nothing where the name already ends in it ("Global Default Policy"). */
export function kindAfter(name: string, kind: string): string {
  return new RegExp(`\\b${kind}s?$`, 'i').test(name.trim()) ? '' : ` ${kind}`
}

/** The check, said as the sign-in's finding: "the Windows 11 laptop meets the Compliant devices profile". */
export function checkWords(c: CheckRow, mid = true): string {
  if (c.missing) return `${mid ? 'the ' : ''}${c.word.toLowerCase()} is not stated`
  const line = c.line || c.say || `${c.word} · ${c.value}`
  /* A device is held to device profiles: said as one, as the policy and the group are. */
  const said =
    c.category === 'device'
      ? line.replace(/^(.*? (?:meets|does not meet) )(.+)$/, (_, head: string, core: string) => `${head}the ${core}${core.includes(' and ') ? ' profiles' : kindAfter(core, 'profile')}`)
      : line
  return c.category === 'device' && mid ? `the ${said}` : said
}

/** "through the Engineering group", "by name", "for everyone"; '' when it does not say. */
export function viaWords(via: Via | null | undefined): string {
  if (!via || !via.matches) return ''
  if (via.kind === 'groups' && via.label) return `through the ${via.label}${via.groups.length > 1 ? ' groups' : kindAfter(via.label, 'group')}`
  if (via.kind === 'person') return 'by name'
  if (via.kind === 'everyone') return 'to everyone'
  return ''
}

/** A refusal by a zone's deny list, said in a sentence (CHECK_TRUTH): "Corporate offices denies this address". Never the address. */
export const deniesAddress = (zone: string): string => `${zone} denies this address`

/** The merged card's status words, said in the sentence: "the HRMS access from corporate offices policy is inactive". */
const ONE_IS: Record<'inactive' | 'draft' | 'monitoring', string> = { inactive: 'is inactive', draft: 'is a draft', monitoring: 'is monitoring' }

/** A no-break space: "rule 2" never splits over two lines. */
export const NB = String.fromCharCode(160)

// --- Pronouns -------------------------------------------------------------------------------

export type Pronoun = 'he' | 'she' | 'they'

export interface PronounWords {
  /** "he" */
  subj: string
  /** "him" */
  obj: string
  /** "his" */
  poss: string
  /** "he’s" */
  is: string
}

export const PRONOUN: Record<Pronoun, PronounWords> = {
  he: { subj: 'he', obj: 'him', poss: 'his', is: 'he’s' },
  she: { subj: 'she', obj: 'her', poss: 'her', is: 'she’s' },
  they: { subj: 'they', obj: 'them', poss: 'their', is: 'they’re' },
}

/* The prototype's seed people (data.ts, showcase-seed.ts), by their name as
   stored. A name not here — and Devon, Sam, Jaspreet — is "their". */
const SEED: Record<string, Pronoun> = {
  'Maya Iyer': 'she',
  'Arun Patel': 'he',
  'Priya Sharma': 'she',
  'Ravi Menon': 'he',
  'Aisha Khan': 'she',
  'Kavya Menon': 'she',
  'Neha Kapoor': 'she',
  'James Whitfield': 'he',
  'Rahul Verma': 'he',
  'Emily Carter': 'she',
  'Leo Fernandes': 'he',
  'Ishita Banerjee': 'she',
  'Marcus Bell': 'he',
  'Tanmay Joshi': 'he',
  'Rohan Kulkarni': 'he',
  'Anita Desai': 'she',
  'Thomas Byrne': 'he',
  'Leena Iyer': 'she',
  'Sofia Marchetti': 'she',
  'Kenji Watanabe': 'he',
  'Grace Oyelaran': 'she',
  'Daniel Fischer': 'he',
  'Mehak Garg': 'she',
  'Vikram Nair': 'he',
  'Helen Osei': 'she',
  'Marco Silveira': 'he',
  'Ivy Zhang': 'she',
  'Peter Ahlgren': 'he',
  'Nadia Haddad': 'she',
  'Clara Boucher': 'she',
  'Yusuf Demir': 'he',
  'Bethany Cole': 'she',
  'Omar Haddadi': 'he',
}

/** his / her / their, for a person by their name as stored; '' (a group's member) is "they". */
export function pronounOf(name: string | null | undefined): Pronoun {
  return (name && SEED[name.trim()]) || 'they'
}

// --- A step-up's because ----------------------------------------------------------------------

/* A STEP-UP DECIDED IT (CHECK_TRUTH, round 1 of 5 Dec, "Score 86"): the deciding rule matched — its device met the
   profile — but the device risk score passed the profile's step, so the step, not the rule's own Then, is what the
   person got ("Score 86 · Deny" on the rule card). The because is the score past the rule's step, never the profile
   check the device passed; the number stays on the rule card (numbers once). `stated` false: no score was stated, and
   the middle step applied (device-step-up.ts `levelWhenUnknown`). Null for any other run, a step that changed nothing
   among them. */
export function stepUpBecause(plan: Pick<EngineRun, 'outcome' | 'landing' | 'rules'>): { step: string; stated: boolean } | null {
  const o = plan.outcome
  if (!CHECK_TRUTH || !o.stepUp || o.status !== 'decided' || !o.decision || plan.landing === null) return null
  const land = plan.rules[plan.landing]
  if (!land || land.index === null || land.decision === o.decision) return null
  return { step: o.decision === 'deny' ? 'Deny' : 'MFA', stated: o.stepUp.score !== null }
}

/** The step-up's because, said: "the device risk score is past the rule’s Deny step"; `whose` names whose score ("her"). */
export function stepUpBecauseWords(b: { step: string; stated: boolean }, whose = 'the'): string {
  return b.stated ? `${whose} device risk score is past the rule’s ${b.step} step` : `${whose} device risk score is not stated`
}

/** The words "device risk score" marked with the score's own fact mark, where the sign-in stated one. */
export function riskSegs(text: string, inp: Pick<BriefInput, 'facts'>): Seg[] {
  const fact = inp.facts?.find((f) => f.token === 'risk' && !f.unset)
  return fact ? splitBy(text, [{ text: 'device risk score', entity: 'condition', glyph: { kind: 'fact', value: fact } }]) : [{ text }]
}

const ruleNo = (r: EngineRule): string => (r.index === null ? 'Nothing else matched' : `rule${NB}${r.index + 1}`)

function listNos(rs: readonly EngineRule[]): string {
  const n = rs.map((r) => (r.index ?? 0) + 1)
  if (n.length === 1) return `rule${NB}${n[0]}`
  return `rules${NB}${n.slice(0, -1).join(', ')} and${NB}${n.at(-1)}`
}

const orList = (ds: readonly AccessDecision[]): string => {
  const w = [...new Set(ds)].map((d) => DECISION_WORDS[d])
  return w.length <= 1 ? (w[0] ?? '') : `${w.slice(0, -1).join(', ')} or ${w.at(-1)}`
}

/** The whole brief, from the plan. Never throws: a plan it was not shaped for gets the plainest sentence. */
export function briefOf(plan: EngineRun, inp: BriefInput): BriefModel {
  const last = Math.max(0, plan.steps.length - 1)
  const at = plan.at
  const atOut = at.outcome >= 0 ? at.outcome : last
  const deciderIx = plan.policies.findIndex((p) => p.decides)
  const decider = deciderIx >= 0 ? plan.policies[deciderIx] : undefined
  const atPol = decider ? Math.min(atOut, decider.settleAt) : atOut
  const land = plan.landing !== null ? plan.rules[plan.landing] : undefined
  const decisive = decisiveOf(plan)
  const dRule = decisive ? plan.rules[decisive.rule] : undefined
  const dCheck = decisive && dRule ? dRule.checks[decisive.check] : undefined
  const atRule = land ? Math.min(atOut, land.index === null ? Math.max(land.startAt, atPol) : land.endAt >= 0 ? land.endAt : atOut) : atOut
  const atCheck = dRule && decisive ? Math.min(atOut, dRule.markAt[decisive.check] ?? atRule) : atRule
  const tone = toneOf(plan)
  const o = plan.outcome
  const parts: Part[] = []
  let k = 0
  const t = (text: string, when: number, extra: Partial<Part> = {}) => parts.push({ key: `p${k++}`, text, at: when, ...extra })

  /* The picked things, with their marks. */
  const whoSegs = (text: string): Seg[] =>
    inp.name ? splitBy(text, [{ text: inp.name, entity: 'person', glyph: { kind: 'face', name: inp.name } }]) : splitBy(text, whoPicks({ groups: inp.groups }, true))
  const appSegs = (): Seg[] => [{ text: inp.app, entity: 'app', glyph: inp.appId ? { kind: 'logo', appId: inp.appId, name: inp.app } : undefined }]
  const marked = (text: string, glyph: Glyph): Seg[] => [{ text, glyph }]
  /* What each named thing is, after its name: "the AWS Console app", "the … policy". */
  const appKind = kindAfter(inp.app, 'app')
  const policyKind = (name: string) => kindAfter(name, 'policy')

  const cites: CiteId[] = ['who']
  if (plan.policies.length > 0) cites.push('policy')
  if (plan.decider && plan.rules.length > 0) cites.push('rule')
  if (dCheck) cites.push('check')
  cites.push('outcome')
  const num: Partial<Record<CiteId, number>> = {}
  cites.forEach((c, i) => (num[c] = i + 1))
  const cardAt: Record<CiteId, number> = {
    who: 0,
    policy: Math.max(0, at.which),
    rule: decider?.expandAt ?? atOut,
    check: dRule && decisive ? Math.min(atOut, dRule.checkAt[decisive.check] ?? atCheck) : atOut,
    outcome: atOut,
  }
  const provenAt: Record<CiteId, number> = { who: atPol, policy: atPol, rule: atRule, check: atCheck, outcome: atOut }

  /* The answer first. */
  const decided = o.status === 'decided' && o.decision ? o.decision : null
  if (decided === 'deny') {
    t(inp.person, 0, { cite: 'who', segs: whoSegs(inp.person) })
    t(' ', atOut)
    t('is denied', atOut, { cite: 'outcome', answer: true, segs: marked('is denied', { kind: 'outcome', decision: 'deny' }) })
    t(' the ', atOut)
    t(inp.app, 0, { segs: appSegs() })
    t(appKind, 0)
  } else if (decided) {
    const said = decided === '1fa' ? 'on one factor' : inp.second ? `with 2FA (${inp.second})` : 'with 2FA'
    t(inp.person, 0, { cite: 'who', segs: whoSegs(inp.person) })
    t(' gets into the ', atOut)
    t(inp.app, 0, { segs: appSegs() })
    t(appKind, 0)
    t(' ', atOut)
    t(said, atOut, { cite: 'outcome', answer: true, segs: marked(said, { kind: 'outcome', decision: decided }) })
  } else if (o.status === 'depends') {
    const needs = o.view.needs.map((n) => n.toLowerCase())
    const said = needs.length > 0 ? `depends on the ${needs.join(' and the ')}` : 'depends on a fact not stated'
    t(inp.person, 0, { cite: 'who', segs: whoSegs(inp.person) })
    t(' on the ', 0)
    t(inp.app, 0, { segs: appSegs() })
    t(appKind, 0)
    t(' ', atOut)
    t(said, atOut, { cite: 'outcome', answer: true, segs: marked(said, { kind: 'outcome', decision: 'depends' }) })
  } else {
    t(inp.person, 0, { cite: 'who', segs: whoSegs(inp.person) })
    t(' on the ', 0)
    t(inp.app, 0, { segs: appSegs() })
    t(appKind, 0)
    t(': ', atOut)
    t(o.view.line || 'no policy decides', atOut, { cite: 'outcome', answer: true })
    t('.', atOut)
    return { parts, after: [], cites, num, decisive, tone, cardAt, provenAt }
  }

  /* Then the policy, and how it covers them. */
  const why = inp.one?.why ?? null
  if (decider && why && why.kind !== 'own' && why.kind !== 'none') {
    /* The merged card's reason line, said: why the Global Default applies (classic2-one-model.ts `oneReasonWords`). */
    t(': ', atPol)
    if (why.kind === 'no-policy') {
      t('the ', atPol)
      t(inp.app, atPol, { segs: appSegs() })
      t(`${appKind} has no sign-in policy`, atPol)
    } else if (why.kind === 'outside') {
      t(inp.first, atPol, { cite: 'who', segs: inp.name ? splitBy(inp.first, [{ text: inp.first, entity: 'person', glyph: { kind: 'face', name: inp.name } }]) : undefined })
      t(` is outside the ${why.name ?? ''}${policyKind(why.name ?? '')}`, atPol)
    } else {
      t(`the ${why.name ?? ''}${policyKind(why.name ?? '')} ${ONE_IS[why.kind]}`, atPol)
    }
    t(', so the ', atPol)
    t(decider.name, atPol, { cite: 'policy', segs: marked(decider.name, { kind: 'policy' }) })
    t(`${policyKind(decider.name)} applies`, atPol)
  } else if (decider && why) {
    /* The application's own policy (or the builder's): it applies, and how the person got in is the rule's to say. */
    t(': the ', atPol)
    t(decider.name, atPol, { cite: 'policy', segs: marked(decider.name, { kind: 'policy' }) })
    t(`${policyKind(decider.name)} applies`, atPol)
  } else if (decider) {
    if (decider.isGlobalDefault && plan.policies.length > 1) {
      t(': no policy on the ', atPol)
      t(inp.app, atPol, { segs: appSegs() })
      t(`${appKind} `, atPol)
      t(`covers ${inp.first}`, atPol, { cite: 'who', segs: inp.name ? splitBy(`covers ${inp.first}`, [{ text: inp.first, entity: 'person', glyph: { kind: 'face', name: inp.name } }]) : undefined })
      t(', so the ', atPol)
      t(decider.name, atPol, { cite: 'policy', segs: marked(decider.name, { kind: 'policy' }) })
      t(`${policyKind(decider.name)} applies`, atPol)
    } else {
      t(': the ', atPol)
      t(decider.name, atPol, { cite: 'policy', segs: marked(decider.name, { kind: 'policy' }) })
      t(`${policyKind(decider.name)} applies`, atPol)
      const v = decider.isGlobalDefault ? '' : viaWords(inp.via)
      if (v) {
        const named = inp.via?.groups.map((g): Seg => ({ text: g.name, entity: 'group', glyph: { kind: 'group' } })) ?? []
        t(' ', atPol)
        t(v, atPol, { cite: 'who', segs: splitBy(v, named) })
      }
    }
  }

  /* Then the rule, and the check that decided it. */
  const real = plan.rules.filter((r) => r.index !== null)
  if (land && o.status === 'depends') {
    const unk = real.filter((r) => r.state === 'unknown')
    t(', and ', atRule)
    const nos = unk.length > 0 ? listNos(unk) : 'its rules'
    t(nos, atRule, { cite: 'rule', segs: unk.length > 0 ? marked(nos, { kind: 'rule' }) : undefined })
    t(unk.length === 1 ? ' can’t tell without it' : ' can’t tell without it', atRule)
    if (o.possible.length > 0) {
      t(' — it could be ', atOut)
      t(orList(o.possible), atOut, { cite: 'outcome' })
    }
  } else if (land && land.index !== null) {
    t(', and ', atRule)
    t(ruleNo(land), atRule, { cite: 'rule', segs: marked(ruleNo(land), { kind: 'rule' }) })
    t(' matches', atRule)
    /* Merged card, the application's own policy: how the person got in is the rule's ("through the Sales group"). */
    const by = why?.kind === 'own' && !decider?.isGlobalDefault ? viaWords(land.via) : ''
    if (by) {
      const named = land.via?.groups.map((g): Seg => ({ text: g.name, entity: 'group', glyph: { kind: 'group' } })) ?? []
      t(' ', atRule)
      t(by, atRule, { cite: 'who', segs: splitBy(by, named) })
    }
    /* A step-up decided it (CHECK_TRUTH): the score past the rule's step is the because, not the check the device passed. */
    const stepped = stepUpBecause(plan)
    if (stepped) {
      const w = stepUpBecauseWords(stepped)
      t(' because ', atCheck)
      t(w, atCheck, { ...(dCheck ? { cite: 'check' as const } : {}), segs: riskSegs(w, inp) })
    } else if (dCheck) {
      const w = checkWords(dCheck)
      t(' because ', atCheck)
      t(w, atCheck, { cite: 'check', segs: splitBy(w, checkPicks(dCheck, inp)) })
    }
  } else if (land && CHECK_TRUTH && plan.blacklist) {
    /* A zone's deny list refused it before any rule (CHECK_TRUTH): no rule was read, so none "doesn't match". */
    t(', but ', atRule)
    t(`${deniesAddress(plan.blacklist.zoneName)} before any rule`, atRule, { cite: 'rule' })
  } else if (land && CHECK_TRUTH && plan.decider && isNoPolicy(plan.decider.id) && plan.personName) {
    /* The stand-in decides (CHECK_TRUTH): it has no rules to speak of — no policy covers the person. The sentence has
       named them and the application already (round 1 of 5 Dec: the name once), so the clause says "him": "Ravi Menon is
       denied the AWS Console app: no policy covers him." */
    const said = `no policy covers ${PRONOUN[pronounOf(inp.name || plan.personName)].obj}`
    t(': ', atRule)
    t(said, atRule, cites.includes('policy') ? { cite: 'policy' } : {})
  } else if (land) {
    t(real.length > 0 ? ', but ' : ', and ', atRule)
    t(real.length === 0 ? 'it has no rules' : real.length === 1 ? 'its one rule doesn’t match' : `none of its ${real.length} rules match`, atRule, { cite: 'rule' })
    t(', so Nothing else matched decides', atRule)
    if (dCheck && dRule) {
      t(' — ', atCheck)
      const w = `${ruleNo(dRule)}: ${checkWords(dCheck, false)}`
      t(w, atCheck, { cite: 'check', segs: splitBy(w, checkPicks(dCheck, inp)) })
    }
  }
  t('.', atOut)

  /* A conflict, plainly: its own sentence, after. */
  const after: Part[] = []
  const f = plan.conflicts?.findings.find((x) => x.tone === 'conflict')
  if (f && f.line) {
    const cite: CiteId = f.target.ruleId ? 'rule' : 'policy'
    const line = kindedLine(f.line, inp.groups ?? [], decider?.name)
    after.push({ key: 'a0', text: line, segs: splitBy(line, whoPicks({ groups: inp.groups }, false)), at: atOut, cite: cites.includes(cite) ? cite : undefined, notice: true })
    after.push({ key: 'a1', text: '.', at: atOut })
  }
  return { parts, after, cites, num, decisive, tone, cardAt, provenAt }
}

/* The conflict's line (conflicts.ts) with its groups and its policy said as what they are: "Maya Iyer is in the
   Engineering and Finance groups — the AWS for engineering teams policy applies first". Only where the words are the
   person's own groups and the deciding policy's own name; anything else is left as conflicts.ts said it. */
export function kindedLine(line: string, groups: readonly string[], decider?: string): string {
  let out = line
  const m = out.match(/ is in (.+?) — /)
  if (m) {
    const named = m[1].split(/, | and /)
    if (named.every((n) => groups.includes(n))) out = out.replace(m[0], ` is in the ${m[1]}${named.length > 1 ? ' groups' : kindAfter(m[1], 'group')} — `)
  }
  const tail = `— ${decider} applies first`
  if (decider && out.endsWith(tail)) out = `${out.slice(0, -tail.length)}— the ${decider}${kindAfter(decider, 'policy')} applies first`
  return out
}

/** What the engine is working on at step `s`, as a part: blue there, and only there. */
export function workingCite(plan: EngineRun, s: number, decisive: Decisive | null): CiteId | null {
  const step = plan.steps[s]
  if (!step || s >= plan.steps.length - 1) return null
  switch (step.kind) {
    case 'find':
    case 'scan':
    case 'found':
    case 'decides':
      return 'policy'
    case 'expand':
    case 'rule':
    case 'rule-end':
    case 'compact':
      return 'rule'
    case 'check':
    case 'checked':
      return decisive && step.rule === decisive.rule && step.check === decisive.check ? 'check' : 'rule'
    case 'deciding':
      return 'outcome'
    default:
      return null
  }
}
