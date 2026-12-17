import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))

import { BrandProvider } from '../../../store'
import type { SignInFacts } from '../../sign-in-facts'
import { resolveSignIn } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf, formOf } from '../../testing/sign-in-form'
import { designEnv, designTenant } from '../check-fixture'
import { engineRun } from '../engine-run'
import { WhoList } from '../WhoList'
import { ACCESS_CHECK } from '../names'
import EveryoneView from './EveryoneView'
import type { PhaseExtras, PhaseViewProps } from './types'
import css from './everyone.css?raw'
import whoCss from '../who-list.css?raw'

/* -----------------------------------------------------------------------------
   Everyone (spec 5 Dec, 4.4) on the Design tenant, static markup only: the groups stack, Allow and Deny never share
   a line, and Mark as reviewed is orange only while the form is shut. The motion and the presses are checked in the
   browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}

/** The view after a settled run of a saved sign-in. */
function propsFor(savedId: string, extras: Partial<PhaseExtras> = {}): PhaseViewProps {
  return propsOfFacts(t.savedSignIns.find((s) => s.id === savedId)!.facts, extras)
}

/** The view after a settled run of these facts. */
function propsOfFacts(raw: SignInFacts, extras: Partial<PhaseExtras> = {}): PhaseViewProps {
  const form = formOf(raw, t.zones)
  const { facts } = factsOf(form, t.zones)
  const rows = rowsRead(t.policies, null, form.appId, lib)
  const res = resolveSignIn(t.policies, facts, env)
  const ctx = { people: t.directory.people, apps: t.apps, zones: t.zones, rows }
  const plan = engineRun({ res, policies: t.policies, form, facts, env, ctx, intro: 'collapse' })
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
    screens: [],
    columns: [],
    changed: null,
    expected: null,
    weaker: null,
    onPressPerson: noop,
    onAdd: noop,
    onOpenPolicy: noop,
    onOpenRule: noop,
    extras: { phase: 3, panelOpen: false, onClosePanel: noop, onExplore: noop, onCheckPerson: noop, onMarkReviewed: noop, reviewedAt: () => null, ...extras },
  }
}

/** The view's own markup, from its root on (the providers' wrappers left out). */
function render(p: PhaseViewProps): string {
  const html = renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>
        <EveryoneView {...p} />
      </TestingSessionProvider>
    </BrandProvider>,
  )
  const root = html.indexOf('<div class="chk-every">')
  expect(root).toBeGreaterThanOrEqual(0)
  return html.slice(root)
}

interface El {
  tag: string
  cls: string
  text: string
}

/** Every element of the markup with its classes and all the text inside it. */
function elements(html: string): El[] {
  const all: El[] = []
  const open: El[] = []
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    const [, close, tag, attrs, self, text] = m
    if (text !== undefined) {
      for (const el of open) el.text += text
    } else if (close) {
      open.pop()
    } else {
      const el = { tag, cls: /class="([^"]*)"/.exec(attrs)?.[1] ?? '', text: '' }
      all.push(el)
      if (!self) open.push(el)
    }
  }
  return all
}

/** The Mark as reviewed button's classes, or null when it is not drawn. */
const markButton = (html: string) => elements(html).find((e) => e.tag === 'button' && e.text.includes('Mark as reviewed'))?.cls ?? null

/** Every person chip: the words it is read by, the name, and the second detail it shows (null when none). */
const chipsOf = (html: string) =>
  [...html.matchAll(/<button type="button" class="chk-who__person" aria-label="([^"]*)">([\s\S]*?)<\/button>/g)].map((m) => ({
    label: m[1],
    name: /<span class="chk-who__name">([^<]*)<\/span>/.exec(m[2])?.[1] ?? '',
    detail: /<span class="chk-who__detail">([^<]*)<\/span>/.exec(m[2])?.[1] ?? null,
  }))

describe('everyone view', () => {
  it('stacks a group per answer, each head saying its decision once', () => {
    /* Leo on AWS: some people are let in on 1 factor or with 2FA, some refused, the rest not covered. */
    const html = render(propsFor('ssi-leo-aws'))
    expect([...html.matchAll(/class="chk-who__group is-([a-z0-9-]+)"/g)].map((m) => m[1])).toEqual(['1fa', '2fa', 'deny', 'not-covered'])
    expect(elements(html).filter((e) => e.tag === 'h3').map((e) => e.text)).toEqual(['Allow on first factor', 'Allow with 2FA', 'Deny', 'Not covered'])
    expect(html).toContain('Everyone on AWS')
  })

  it('no element holds both Allow and Deny, save the column that stacks them', () => {
    const html = render(propsFor('ssi-leo-aws'))
    const both = elements(html).filter((e) => e.text.includes('Allow') && e.text.includes('Deny'))
    expect(both.length).toBeGreaterThan(0)
    for (const e of both) expect(['chk-every', 'chk-every__page', 'chk-who']).toContain(e.cls)
  })

  it('Mark as reviewed is the orange button only while the form is shut', () => {
    expect(markButton(render(propsFor('ssi-kavya-office', { panelOpen: false })))).toMatch(/\bbx-btn--brand\b/)
    const open = render(propsFor('ssi-kavya-office', { panelOpen: true }))
    expect(markButton(open)).toMatch(/\bbx-btn--neutral\b/)
    expect(open).not.toContain('bx-btn--brand')
  })

  it('a policy already reviewed shows the Reviewed badge in the button’s place', () => {
    const html = render(propsFor('ssi-kavya-office', { reviewedAt: () => '2026-12-05T06:00:00.000Z' }))
    expect(markButton(html)).toBeNull()
    expect(html).toMatch(/class="bx-badge bx-badge--neutral chk-every__end"><span class="bx-badge__label"[^>]*>Reviewed<\/span>/)
  })

  it('without a way to record a review, there is no button', () => {
    expect(markButton(render(propsFor('ssi-kavya-office', { onMarkReviewed: undefined })))).toBeNull()
  })

  it('No policy: only Not covered lists people, and there is nothing to review', () => {
    /* Workday for HR is only a draft, so no policy covers Workday for anyone. */
    const html = render(propsFor('ssi-james-austin'))
    expect([...html.matchAll(/class="chk-who__group is-([a-z0-9-]+)"/g)].map((m) => m[1])).toEqual(['not-covered'])
    expect(html).toContain('No policy covers')
    expect(markButton(html)).toBeNull()
  })

  it('a person is a chip that names what pressing it does, with the face beside the name', () => {
    const html = render(propsFor('ssi-kavya-office'))
    /* The face is the person icon on Design (rollout `userIconFaces`), the initials elsewhere. */
    const chip = new RegExp(`<button type="button" class="chk-who__person" aria-label="${ACCESS_CHECK} for Kavya Menon"><span class="bx-face is-user is-sm" aria-hidden="true">(KM|<svg[^>]*lucide-user[^>]*>.*?</svg>)</span><span class="chk-who__name">Kavya Menon</span></button>`)
    expect(html).toMatch(chip)
    expect(html).not.toContain('wgl__')
    expect(html).not.toContain('Depends')
  })

  it('two people of one name read apart: each chip adds the first group, and so do the words it is read by', () => {
    /* data.ts has two Nadia Haddads, one in Contractors and one in DevOps; no policy covers either on HRMS. */
    const html = render(propsFor('ssi-kavya-office'))
    const notCovered = /<section class="chk-who__group is-not-covered"[^>]*>([\s\S]*?)<\/section>/.exec(html)?.[1] ?? ''
    expect(chipsOf(notCovered).filter((c) => c.name === 'Nadia Haddad')).toHaveLength(2)
    const nadias = chipsOf(html).filter((c) => c.name === 'Nadia Haddad')
    expect(nadias.map((c) => [c.label, c.detail]).sort()).toEqual([
      [`${ACCESS_CHECK} for Nadia Haddad, Contractors`, 'Contractors'],
      [`${ACCESS_CHECK} for Nadia Haddad, DevOps`, 'DevOps'],
    ])
    /* Everyone else's chip is the name alone, read as "Check access for <name>". */
    for (const c of chipsOf(html).filter((x) => x.name !== 'Nadia Haddad')) expect([c.label, c.detail]).toEqual([`${ACCESS_CHECK} for ${c.name}`, null])
  })

  it('a shared name reads apart under two answers too, and a namesake with no group shows the name alone', () => {
    const person = (id: string, name: string, groups: string[]) => ({ id, name, groups, decision: null, sure: false })
    const html = renderToStaticMarkup(
      <BrandProvider>
        <WhoList
          groups={[
            { key: 'deny', people: [person('u-1', 'Nadia Haddad', ['Contractors', 'Partners']), person('u-2', 'Priya Shah', ['HR'])] },
            { key: 'not-covered', people: [person('u-3', 'Nadia Haddad', ['DevOps']), person('u-4', 'Nadia Haddad', [])] },
          ]}
          onCheck={noop}
          reduced
        />
      </BrandProvider>,
    )
    expect(chipsOf(html).map((c) => [c.name, c.detail, c.label])).toEqual([
      ['Nadia Haddad', 'Contractors', `${ACCESS_CHECK} for Nadia Haddad, Contractors`],
      ['Priya Shah', null, `${ACCESS_CHECK} for Priya Shah`],
      ['Nadia Haddad', 'DevOps', `${ACCESS_CHECK} for Nadia Haddad, DevOps`],
      ['Nadia Haddad', null, `${ACCESS_CHECK} for Nadia Haddad`],
    ])
  })

  it('says the facts used in nouns, never the address', () => {
    const html = render(propsFor('ssi-kavya-office'))
    const line = elements(html).find((e) => e.cls === 'chk-every__facts')?.text ?? ''
    expect(line.startsWith('Office network · ')).toBe(true)
    expect(line).not.toMatch(/\d+\.\d+\.\d+\.\d+/)
  })

  it('says "no device" mid-line, and "No device" when nothing else is stated, in sentence case', () => {
    const facts = (raw: SignInFacts) => elements(render(propsOfFacts(raw))).find((e) => e.cls === 'chk-every__facts')?.text ?? ''
    expect(facts({ appId: 'hrms', personId: 'u-hr-1', network: { address: '203.0.113.24', source: 'stated' } })).toBe('Office network · no device')
    expect(facts({ appId: 'hrms', personId: 'u-hr-1' })).toBe('No device')
  })

  it('its sheets are scoped to the view, in tokens, and move nothing with a CSS transform', () => {
    for (const raw of [css, whoCss]) {
      const sheet = raw.replace(/\/\*[\s\S]*?\*\//g, '')
      const selectors = [...sheet.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith('@'))
      expect(selectors.length).toBeGreaterThan(0)
      for (const s of selectors) expect(s).toMatch(/\.chk-(every|who)/)
      expect(sheet).not.toMatch(/transform/)
      expect(sheet).not.toMatch(/font-size:\s*\d/)
      expect(sheet).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    }
  })
})
