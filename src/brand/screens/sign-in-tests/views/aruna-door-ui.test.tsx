import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))

import { CHECK_TRUTH } from '../../../check-truth'
import { BrandProvider } from '../../../store'
import type { AppBreakInSummary } from '../../break-in-app'
import { resolveSignIn } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import type { SignInScreens } from '../../testing/screens-of'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf } from '../../testing/sign-in-form'
import { ARUNA_CHIPS, CHECK_CASES, caseForm } from '../check-cases'
import { designEnv, designTenant } from '../check-fixture'
import { CHECK_PHASES } from '../check-phase'
import { engineRun } from '../engine-run'
import JarvisLayout from '../layouts/JarvisLayout'
import jarvisCss from '../layouts/jarvis.css?raw'
import { HEAD_H } from '../layouts/jarvis1-geometry'
import { arunaGreeting } from '../layouts/jarvis-greeting'
import type { RunLayoutProps } from '../layouts/types'
import { noticedOf, noticedSamples } from '../noticed'
import { weekOf } from '../week'
import { ACCESS_CHECK } from '../names'
import { ArunaDoor, type ArunaDoorProps } from './ArunaDoor'
import doorSrc from './ArunaDoor.tsx?raw'
import css from './aruna-door.css?raw'

/* -----------------------------------------------------------------------------
   Aruna's door (spec 5 Dec, 2.3) on the Design tenant, static markup only: her four Run chips, what she noticed, the
   drafts' changes with "Sample", Leave Aruna, and Check access only while the form is closed. No free-text field and
   no orange button. The greeting's rings, the rise and the flips are checked in the browser; here only that reduced
   motion draws no rings and that a draft's mark has both faces.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const MONDAY = new Date('2026-12-07T09:00:00')
const noticed = noticedOf({ policies: t.policies, samples: noticedSamples(t.savedSignIns), env })
const drafts = weekOf(t.policies, env, MONDAY).rows
const noop = () => {}

/** The door's own markup, from its root on (the provider's wrappers left out). */
function render(over: Partial<ArunaDoorProps> = {}): string {
  const html = renderToStaticMarkup(
    <BrandProvider>
      <ArunaDoor
        chips={ARUNA_CHIPS}
        noticed={noticed}
        drafts={drafts}
        greeting={arunaGreeting(true)}
        panelOpen
        reduced
        onRunCase={noop}
        onRunFacts={noop}
        onLeave={noop}
        onOpenForm={noop}
        {...over}
      />
    </BrandProvider>,
  )
  const root = html.indexOf('<section class="chk-door"')
  expect(root).toBeGreaterThanOrEqual(0)
  return html.slice(root)
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
const rowsOf = (html: string) => [...html.matchAll(/<li class="chk-door__row"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1])

describe("Aruna's door", () => {
  it('has the Design tenant to draw: three Noticed lines and the drafts’ changes', () => {
    expect(noticed).toHaveLength(3)
    expect(drafts.length).toBeGreaterThan(0)
  })

  it('shows four chips that each start with "Run ", in the copy deck’s words', () => {
    const chips = [...render().matchAll(/<button type="button" class="chk-door__chip">([\s\S]*?)<\/button>/g)].map((m) => text(m[1]))
    expect(chips).toEqual(['Run Kavya Menon from a denied address', 'Run Devon Rao on an Android 12 phone', 'Run Emily Carter at score 86', 'Run Arun Patel from a Tor exit'])
    for (const c of chips) expect(c.startsWith('Run ')).toBe(true)
  })

  it('has no free-text field and no orange button, with the form open or closed', () => {
    for (const panelOpen of [true, false]) {
      const html = render({ panelOpen })
      expect(html).not.toMatch(/<input|<textarea/)
      expect(html).not.toContain('bx-btn--brand')
    }
  })

  it('leaves by "Leave Aruna", a secondary button, and offers Check access only while the form is closed', () => {
    const open = render({ panelOpen: true })
    expect(open).toMatch(/<button type="button" class="bx-btn bx-btn--neutral bx-btn--md ">Leave Aruna<\/button>/)
    expect(text(open)).not.toContain(ACCESS_CHECK)
    const closed = render({ panelOpen: false })
    expect(closed).toContain(`<button type="button" class="bx-btn bx-btn--ghost bx-btn--md ">${ACCESS_CHECK}</button>`)
    expect(closed.indexOf('Leave Aruna')).toBeLessThan(closed.indexOf(ACCESS_CHECK))
  })

  it('greets with her canvas’s empty-run line under her name, and names the view for a screen reader', () => {
    const html = render()
    expect(html).toContain('<h2 id=')
    expect(html).toMatch(/<h2 id="[^"]+" class="u-sr-only">Aruna<\/h2>/)
    expect(html).toContain('<span class="jv1-np__name">Aruna</span>')
    expect(text(html)).toContain('I\'m Aruna. Run a sign-in and I\'ll walk you through it.')
    expect(html).toMatch(/<svg class="ad__lead jv1-mark" data-state="greeting"/)
  })

  it('lists what she noticed: each finding with its policy under it, most serious first, each with a Run', () => {
    const html = render()
    expect(html).toMatch(/<h3 id="[^"]+" class="chk-door__subhead">Noticed<\/h3>/)
    const lines = rowsOf(html.slice(0, html.indexOf('>Drafts<')))
    expect(lines.map((r) => text(r))).toEqual([
      'Rule 2 also applies to Leo Fernandes · via Engineering AWS access',
      'Rule 5 also applies to Thomas Byrne · by name AWS access',
      'Rule 1 leaves Leo Fernandes out · Contractors is an exception Slack access',
    ])
    for (const r of lines) {
      expect(r).toContain('class="chk-door__mark is-notice"')
      expect(r).toContain('aria-label="Run this sign-in"')
    }
  })

  it('draws at most three Noticed lines, and no block without any', () => {
    expect(rowsOf(render({ noticed: [...noticed, ...noticed.map((n) => ({ ...n, key: `${n.key}:again` }))], drafts: [] }))).toHaveLength(3)
    const none = render({ noticed: [] })
    expect(text(none)).not.toContain('Noticed')
  })

  it('lists at most two drafts’ changes, with the "Sample" badge beside the head', () => {
    const html = render()
    expect(html).toMatch(/<h3 id="[^"]+" class="chk-door__subhead">Drafts<\/h3><span class="bx-badge bx-badge--neutral"><span class="bx-badge__label"[^>]*>Sample<\/span><\/span>/)
    const rows = rowsOf(html.slice(html.indexOf('>Drafts<')))
    expect(rows.map((r) => text(r))).toEqual(drafts.slice(0, 2).map((d) => `${d.word} · ${t.directory.people.find((p) => p.id === d.personId)?.name} · ${t.apps.find((a) => a.id === d.appId)?.name}`))
    expect(rows.map((r) => text(r))[0]).toBe('Newly allowed · Kavya Menon · Workday')
    for (const r of rows) expect(r).toContain('aria-label="Run this sign-in"')
  })

  it('hides the Drafts block when there are none', () => {
    const html = render({ drafts: [] })
    expect(text(html)).not.toContain('Drafts')
    expect(text(html)).not.toContain('Sample')
  })

  it('flips a newly allowed change from today’s Deny mark to the draft’s Allow mark; Can’t tell keeps one grey mark', () => {
    const allowed = drafts.find((d) => d.kind === 'newly-allowed')
    const unsure = drafts.find((d) => d.kind === 'cant-tell')
    expect(allowed && unsure).toBeTruthy()
    if (!allowed || !unsure) return
    const flip = rowsOf(render({ noticed: [], drafts: [allowed] }))[0]
    expect(flip).toMatch(/<span class="chk-door__flip" aria-hidden="true">/)
    expect(flip).toContain('class="chk-door__mark chk-door__face is-negative"')
    expect(flip).toContain('class="chk-door__mark chk-door__face is-back is-positive"')
    const still = rowsOf(render({ noticed: [], drafts: [unsure] }))[0]
    expect(still).not.toContain('chk-door__flip')
    expect(still).toContain('class="chk-door__mark is-quiet"')
    expect(still).toContain('<span class="bx-canttell">')
  })

  it('draws the greeting’s rings only when motion is not reduced', () => {
    expect(render({ reduced: true })).not.toContain('chk-door__wave')
    expect(render({ reduced: false }).match(/class="chk-door__wave"/g)).toHaveLength(2)
  })

  /* Round 1 (J1): a bordered box never sits empty while its rows wait their turn. Each block, its head and its box,
     comes in with its first row; reduced motion draws everything at once. */
  it('brings each block in with its first row, never an empty box; reduced motion draws them at once (round 1, J1)', () => {
    const blocks = (html: string) => [...html.matchAll(/<section class="chk-door__block"[^>]*>/g)].map((m) => m[0])
    const moving = render({ reduced: false })
    expect(blocks(moving)).toHaveLength(2)
    for (const b of blocks(moving)) expect(b).toContain('opacity:0')
    /* Its rows wait inside it, so the box and its first row arrive together. */
    expect(moving.match(/<li class="chk-door__row" style="opacity:0"/g)?.length).toBe(rowsOf(moving).length)
    const still = render({ reduced: true })
    expect(blocks(still)).toHaveLength(2)
    for (const b of blocks(still)) expect(b).not.toContain('opacity:0')
    expect(still).not.toMatch(/<li class="chk-door__row" style="opacity:0"/)
    /* The block's delay is its first row's: the Noticed block at the lines' start, the Drafts block at the rows'. */
    expect(doorSrc).toContain('noticed: staggered(LINE_STAGGER_S, linesAt),\n      noticedBlock: arriving(linesAt),')
    expect(doorSrc).toContain('drafts: staggered(LINE_STAGGER_S, draftsAt),\n      draftsBlock: arriving(draftsAt),')
    expect(doorSrc).toContain("variants={lists.noticedBlock} initial={from} animate=\"shown\"")
    expect(doorSrc).toContain("variants={lists.draftsBlock} initial={from} animate=\"shown\"")
  })
})

/* Aruna's canvas, where every door chip lands (spec 5 Dec, 2.3 States; WP7): on the Design line her voice is off,
   a zone's deny list is named on the last row in place of "Nothing else matched", and the sign-in no policy covers
   says so by name in place of "No policy". The run settled, as a chip leaves it. */
describe("Aruna's canvas on the Design line", { timeout: 60_000 }, () => {
  function settledCase(id: string): RunLayoutProps {
    const c = CHECK_CASES.find((x) => x.id === id)
    const form = c ? caseForm(c, t.savedSignIns, t.zones) : null
    if (!form) throw new Error(`no form for ${id}`)
    const { facts } = factsOf(form, t.zones)
    const res = resolveSignIn(t.policies, facts, env)
    const rows = rowsRead(t.policies, null, form.appId, { zones: t.zones, fingerprints: t.fingerprints })
    const plan = engineRun({ res, policies: t.policies, form, facts, env, ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows } })
    return {
      plan,
      s: plan.steps.length - 1,
      running: false,
      animate: false,
      reduced: true,
      jumped: true,
      runKey: 1,
      form,
      rows,
      asGroup: null,
      start: <div className="test-start" />,
      answer: <div className="test-answer" />,
      screens: [],
      columns: [],
      changed: null,
      expected: null,
      weaker: null,
      onPressPerson: noop,
      onAdd: noop,
      onOpenPolicy: noop,
      onOpenRule: noop,
      onAsGroup: noop,
    }
  }
  const canvas = (p: RunLayoutProps) =>
    renderToStaticMarkup(
      <BrandProvider>
        <TestingSessionProvider>
          <JarvisLayout {...p} />
        </TestingSessionProvider>
      </BrandProvider>,
    )

  it('runs with the phases and the truth fixes on', () => {
    expect(CHECK_PHASES).toBe(true)
    expect(CHECK_TRUTH).toBe(true)
  })

  it('names the deny list on the last row, never "Nothing else matched", and draws no Voice button (Run Kavya Menon from a denied address)', () => {
    const p = settledCase('kavya-denied')
    expect(p.plan.blacklist?.zoneName).toBe('Corporate offices')
    const html = canvas(p)
    expect(html).toContain('<span class="rl-jarvis__rulename" title="Denied by Corporate offices · Before any rule">Denied by Corporate offices · Before any rule</span>')
    expect(html).toContain('<span class="rl-jarvis__byrule">Denied by Corporate offices · Before any rule</span>')
    expect(html).not.toContain('Nothing else matched')
    expect(html).not.toMatch(/Voice<\/button>/)
  })

  /* Round 1 (J1): the refusal denies, so its row carries the deny mark in the deny tone, never the green Matches, and its
     words wrap rather than cut. */
  it('marks the refusal row as a deny, never "Matches", and lets its words wrap (round 1, J1)', () => {
    const html = canvas(settledCase('kavya-denied'))
    const row = rowOf(html, 'is-refusal')
    expect(row).toMatch(/^<div class="rl-jarvis__rule is-matched is-negative is-refusal"/)
    expect(row).toContain('<span class="rl-jarvis__mark is-fail" role="img" aria-label="Denied">')
    expect(row).not.toContain('aria-label="Matches"')
    expect(row).not.toContain('rl-jarvis__mark is-pass')
    expect(row).toContain('aria-label="Denied by Corporate offices · Before any rule: denied. Details"')
    expect(html.match(/is-refusal/g)).toHaveLength(1)
    const wrap = jarvisCss.split('\n').find((l) => l.startsWith('.rl-jarvis__rule.is-refusal .rl-jarvis__rulename'))
    expect(wrap).toContain('white-space: normal')
    expect(wrap).toContain('-webkit-line-clamp: 2')
    /* Two lines of 16 px sit inside the head's own height, so the row's geometry is unchanged. */
    expect(wrap).toContain('line-height: 16px')
    expect(2 * 16).toBeLessThanOrEqual(HEAD_H)
    /* A rule that matches still says Matches. */
    const allowed = canvas(settledCase('arun-registered'))
    expect(allowed).toContain('aria-label="Matches"')
    expect(allowed).not.toContain('is-refusal')
  })

  it('says whom no policy covers, by name, where "No policy" stood (IT admin on AWS)', () => {
    const html = canvas(settledCase('ravi-uncovered'))
    expect(html).toContain('No policy covers Ravi Menon on AWS Console')
    expect(html).not.toMatch(/Voice<\/button>/)
  })

  /* Round 1 (J1): no empty rules frame says "No policy decides" beside "Decided by No policy covers …", and what she
     noticed names the policy that leaves him out, ahead of the break-in attempts the verdict already has a row for. */
  it('draws no empty frame for the sign-in no policy covers, and notices which policy leaves him out (round 1, J1)', () => {
    const html = canvas({ ...settledCase('ravi-uncovered'), breakIn: BREAK_IN, onReviewBreakIn: noop })
    /* The rules frame (the verdict's own frame lines are another class). */
    expect(html).not.toMatch(/class="rl-jarvis__frame[ "]/)
    expect(html).not.toContain('rl-jarvis__framelabel')
    expect(html).not.toContain('No policy decides')
    expect(noticedIn(html)).toBe('Noticed AWS access does not cover Ravi Menon.')
    expect(pressesIn(html)).toEqual(['Open policy'])
    expect(html).toContain('<span>Break-in attempts</span>')
    expect(html).not.toContain('Review break-in attempts')
  })

  it('offers no "Review break-in attempts" beside the verdict’s own Break-in attempts row, on any case (round 1, J1)', () => {
    let said = 0
    for (const c of CHECK_CASES) {
      const html = canvas({ ...settledCase(c.id), breakIn: BREAK_IN, onReviewBreakIn: noop })
      expect(html, c.id).toContain('<span>Break-in attempts</span>')
      expect(html, c.id).not.toContain('Review break-in attempts')
      if (/^Noticed 3 break-in attempts got through on /.test(noticedIn(html))) {
        said++
        expect(pressesIn(html), c.id).toEqual([])
      }
    }
    /* At least one case falls through to the attempts, and says them with no press of its own. */
    expect(said).toBeGreaterThan(0)
  })

  /* Round 1 (J1): the step-up's row says what the verdict says, and a Deny draws no factor chip. */
  it('says the score and its step on the step-up row, as the verdict does: "Score 86 · Deny" (round 1, J1)', () => {
    const p = settledCase('emily-86')
    expect(p.plan.outcome.stepUp?.score).toBe(86)
    const html = canvas({ ...p, screens: [screen('deny', [{ kind: 'password', username: 'emily' }, { kind: 'deny', message: '' }])] })
    expect(html).toContain('<span class="rl-jarvis__thenword">Score 86 · Deny</span>')
    expect(html).not.toMatch(/<span class="rl-jarvis__thenword">Allow on 1 factor<\/span>/)
    const landing = rowOf(html, 'is-matched')
    expect(landing).toMatch(/^<div class="rl-jarvis__rule is-matched is-negative"/)
    expect(landing).toContain('<p class="rl-jarvis__then is-negative"')
    /* No factor chip on a Deny: "Password" is never drawn under "Deny". */
    expect(html).not.toContain('rl-jarvis__factors')
    expect(html).not.toContain('<span class="rl-jarvis__factor">Password</span>')
  })

  it('keeps the factor chips on an allow, and Rahul Verma at 48 reads "Score 48 · Ask for MFA" (round 1, J1)', () => {
    const p = settledCase('rahul-48')
    const html = canvas({ ...p, screens: [screen('2fa', [{ kind: 'password', username: 'rahul' }])] })
    expect(html).toContain('<span class="rl-jarvis__thenword">Score 48 · Ask for MFA</span>')
    expect(html).toContain('<span class="rl-jarvis__factor">Password</span>')
  })

  /* Round 1 (J1): a Tor exit leaves the place unstated, so the press asks for the place, never the device. */
  it('asks for the place on a Tor exit, never the device (round 1, J1)', () => {
    const html = canvas(settledCase('arun-tor'))
    expect(noticedIn(html)).toBe('Noticed Depends on the place — state it to see which rule decides.')
    /* The press only: the sign-in row's own facts are titled "Change the device" and so on. */
    expect(pressesIn(html)).toEqual(['Add the place'])
    for (const p of pressesIn(html)) expect(p).not.toMatch(/device/i)
  })
})

/* One rule row's markup, from its opening tag to its head's end: the first row whose class names `cls`. */
function rowOf(html: string, cls: string): string {
  const m = html.match(new RegExp(`<div class="rl-jarvis__rule [^"]*\\b${cls}\\b[^"]*"[\\s\\S]*?</button>[\\s\\S]*?(?=<div class="rl-jarvis__rule |</div></div></section>|$)`))
  expect(m, cls).not.toBeNull()
  return m ? m[0] : ''
}
/** The verdict's Noticed line, as read. */
function noticedIn(html: string): string {
  const m = html.match(/<p class="rl-jarvis__ntext">([\s\S]*?)<\/p>/)
  return m ? text(m[1]) : ''
}
/** The Noticed line's presses, by their words. */
function pressesIn(html: string): string[] {
  const block = html.match(/<div class="rl-jarvis__npresses">([\s\S]*?)<\/div>/)
  return block ? [...block[1].matchAll(/<button[^>]*class="rl-jarvis__npress"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => text(m[1])) : []
}
/** One page of what the person would see, for the verdict's factors. */
function screen(decision: SignInScreens['decision'], steps: SignInScreens['steps']): SignInScreens {
  return { decision, policyName: 'Policy', ruleName: 'Rule', steps }
}
/* The application's break-in attempts, three of them through: the verdict draws its Break-in attempts row. */
const BREAK_IN = { summary: { appId: 'app', appName: 'App', counts: {} as AppBreakInSummary['counts'], holes: 3 }, open: false }

describe('the door’s sheet', () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '')

  it('scopes every rule to the door', () => {
    const selectors = [...rules.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim())
    expect(selectors.length).toBeGreaterThan(10)
    for (const s of selectors) for (const part of s.split(',')) expect(part, s).toContain('.chk-door')
  })

  it('restates no value of Aruna’s stage, and writes type and space through the theme', () => {
    expect(rules).not.toContain('--jx-')
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
    for (const m of rules.matchAll(/font-size:\s*([^;]+);/g)) expect(m[1]).toMatch(/^var\(--fs-/)
    /* The only lengths written out are the two named constants. */
    expect([...rules.matchAll(/\b\d+px\b/g)].map((m) => m[0])).toEqual(['720px', '48px'])
  })
})
