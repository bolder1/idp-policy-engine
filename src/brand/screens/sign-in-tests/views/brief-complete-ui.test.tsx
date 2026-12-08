import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))
vi.mock('react-dom', async (o) => ({ ...(await o<typeof import('react-dom')>()), createPortal: (node: ReactNode) => node }))

import { CANT_TELL } from '../../../decision-words'
import { BrandProvider } from '../../../store'
import { resolveSignIn } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { screensOf } from '../../testing/screens-of'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf, formOf } from '../../testing/sign-in-form'
import { CHECK_CASES, caseFactsOf } from '../check-cases'
import { designEnv, designTenant } from '../check-fixture'
import { engineRun } from '../engine-run'
import BriefView from './BriefView'
import { evidenceOf } from '../layouts/brief-evidence'
import { textOf } from '../layouts/brief-text'
import { briefFactsOf, MAX_FACTS } from './brief-facts'
import css from './brief-view.css?raw'
import type { PhaseViewProps } from './types'

/* (fixture copied from brief-view-ui.test.tsx)
   Brief (spec 5 Dec, 4.1) on the Design tenant, static markup only: the headline, at most two change rows that each
   answer otherwise, How it was decided in the dock and, open, the brief's HowPanel with the run's true words; Can't
   tell's grey reply and its Add place row. The previews, the blur and the panel's opening are checked in the browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}
const closed = { open: false, slot: null, onOpen: noop }

/** The view after a run of a case (check-cases.ts), settled at its last step. */
function propsFor(caseId: string, more: Partial<PhaseViewProps> = {}): PhaseViewProps {
  const c = CHECK_CASES.find((x) => x.id === caseId)
  const raw = c ? caseFactsOf(c, t.savedSignIns) : null
  if (!raw) throw new Error(`no case ${caseId}`)
  const form = formOf(raw, t.zones)
  const { facts } = factsOf(form, t.zones)
  const rows = rowsRead(t.policies, null, form.appId, lib)
  const res = resolveSignIn(t.policies, facts, env)
  const plan = engineRun({ res, policies: t.policies, form, facts, env, ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows }, intro: 'collapse' })
  const person = t.directory.people.find((u) => u.id === form.personId) ?? null
  const screens = screensOf(res, { policies: t.policies, methods: t.methods, defaultMethodId: undefined, person })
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
    policies: t.policies,
    start: null,
    answer: null,
    screens,
    columns: [],
    changed: null,
    expected: null,
    weaker: null,
    onPressPerson: noop,
    onAdd: noop,
    onOpenPolicy: noop,
    onOpenRule: noop,
    onRunWith: noop,
    why: closed,
    extras: { phase: 2, panelOpen: false, onClosePanel: noop, onExplore: noop, onCheckPerson: noop, reviewedAt: () => null },
    ...more,
  }
}

/** The view's own markup, from its root on (the providers' wrappers left out). */
function render(p: PhaseViewProps): string {
  const html = renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>
        <BriefView {...p} />
      </TestingSessionProvider>
    </BrandProvider>,
  )
  const root = html.indexOf('<div class="chk-brief">')
  expect(root).toBeGreaterThanOrEqual(0)
  return html.slice(root)
}

const facts = (html: string) =>
  [...html.matchAll(/<dt class="chk-bfacts__label">([^<]*)<\/dt><dd class="chk-bfacts__value">(.*?)<\/dd>/g)].map((m) => ({
    label: m[1],
    value: m[2].replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(),
  }))

/** The model alone, for a case: the text and the evidence as BriefView builds them. */
function modelFor(caseId: string, shown: string) {
  const p = propsFor(caseId)
  const person = t.directory.people.find((u) => u.id === p.form.personId)
  const app = t.apps.find((a) => a.id === p.form.appId)
  const name = person?.name ?? ''
  const first = name.split(' ')[0] ?? ''
  const text = textOf(p.plan, { person: first, name, first, app: app?.name ?? '', appId: app?.id } as never, { provenAt: { who: 0, policy: 0, rule: 0, check: 0 }, decisive: null } as never)
  const ev = evidenceOf(p.plan, { cites: [], decisive: null, provenAt: { who: 0, policy: 0, rule: 0, check: 0 } } as never, { first, asGroup: null, name, groups: [], via: null, appName: app?.name ?? '', screens: p.screens })
  return briefFactsOf(p.plan, text, ev, { shown })
}

describe('brief view, complete (BRIEF_COMPLETE, Design)', () => {
  const sheet = css.replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '')

  it('marks the page complete, and keeps the root the view it was', () => {
    const html = render(propsFor('neha-home'))
    expect(html.startsWith('<div class="chk-brief">')).toBe(true)
    expect(html).toContain('class="chk-brief__page is-complete"')
  })

  it('a deny by a rule says what decided it and why, under the answer and before What would change it', () => {
    const html = render(propsFor('neha-home'))
    const rows = facts(html)
    expect(rows.map((r) => r.label).slice(0, 2)).toEqual(['Decided by', 'Because'])
    expect(rows.find((r) => r.label === 'Decided by')?.value).toMatch(/^HRMS access from corporate offices · Nothing else matched Open policy$/)
    expect(rows.find((r) => r.label === 'Because')?.value).toMatch(/^[A-Z]/)
    expect(html.indexOf('class="chk-bfacts"')).toBeGreaterThan(html.indexOf('class="chk-brief__top"'))
    expect(html.indexOf('class="chk-bfacts"')).toBeLessThan(html.indexOf('class="chk-brief__col"'))
    expect(rows.length).toBeLessThanOrEqual(MAX_FACTS)
    expect(html).not.toContain('bx-btn--brand')
  })

  it('no policy covers them: who they are, never the stand-in decider by name', () => {
    const html = render(propsFor('ravi-uncovered'))
    const rows = facts(html)
    expect(rows[0]).toEqual({ label: 'Who', value: expect.stringMatching(/^Ravi is in /) })
    expect(rows.some((r) => r.label === 'Decided by')).toBe(false)
    /* The app's own policies, none of which covers him; the stand-in is never among them. */
    expect(rows.find((r) => r.label === 'Not covered by')?.value).toBeTruthy()
    expect(said(html)).not.toMatch(/No policy covers Ravi[^<]*Open/)
  })

  it('a zone’s deny list: decided before any rule, and no Because that repeats the zone', () => {
    const rows = facts(render(propsFor('kavya-denied')))
    expect(rows[0]?.label).toBe('Decided by')
    expect(rows[0]?.value).toMatch(/, before any rule Open policy$/)
    expect(rows.some((r) => r.label === 'Because')).toBe(false)
  })

  it('can’t tell keeps the grey word, and says what it needs and what it could be', () => {
    const html = render(propsFor('arun-tor'))
    expect(html).toMatch(/class="chk-brief__reply"[^>]*><span class="bx-canttell">/)
    const rows = facts(html)
    expect(rows.find((r) => r.label === 'Needs')?.value).toBe('Place')
    expect(rows.some((r) => r.label === 'Could be')).toBe(true)
    expect(said(html)).toContain(CANT_TELL)
  })

  it('an allow says who decided it and what the person is asked for', () => {
    const rows = facts(render(propsFor('kavya-office')))
    expect(rows[0]?.label).toBe('Decided by')
    expect(rows.some((r) => r.label === 'Asked for')).toBe(true)
  })

  it('a step-up deny drops the Because the reply already says', () => {
    const rows = facts(render(propsFor('emily-86')))
    expect(rows.some((r) => r.label === 'Because')).toBe(false)
  })

  it('the model leaves out a row that repeats the reply, and never throws', () => {
    expect(modelFor('neha-home', 'No, access is denied').length).toBeGreaterThan(0)
    expect(() => briefFactsOf({} as never, {} as never, {} as never, { shown: '' })).not.toThrow()
    expect(briefFactsOf({} as never, {} as never, {} as never, { shown: '' })).toEqual([])
  })

  it('sizes the marks from the type, scoped to the complete page, the face’s initials at the 12px floor', () => {
    expect(sheet).toMatch(/\.chk-brief__page\.is-complete \.chk-brief__question \.rl-brief__g\.is-face \.bx-face \{[^}]*font-size: var\(--fs-xs\);/)
    expect(sheet).toMatch(/\.chk-brief__page\.is-complete \.chk-brief__reply \.rl-brief__g > svg \{[^}]*width: 0\.82em;/)
    expect(sheet).toMatch(/\.chk-brief__page\.is-complete \.chk-brief__reply \.rl-brief__g \{[^}]*vertical-align: middle;/)
    /* Every new rule hangs off the complete page or the new list's own classes. */
    const block = sheet.slice(sheet.indexOf('.chk-brief__page.is-complete {'))
    for (const sel of block.match(/^[^\s{}][^{}]*\{/gm) ?? []) expect(sel).toMatch(/^\.(chk-brief__page\.is-complete|chk-bfacts)/)
  })
})

const said = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
