import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'tester' }))
vi.mock('react-dom', async (o) => ({ ...(await o<typeof import('react-dom')>()), createPortal: (node: ReactNode) => node }))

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

describe('brief view, flag off (another line)', () => {
  it('draws the page as it was: no complete modifier, no facts', () => {
    for (const id of ['neha-home', 'ravi-uncovered', 'arun-tor', 'kavya-denied']) {
      const html = render(propsFor(id))
      expect(html).toContain('<div class="chk-brief__page">')
      expect(html).not.toContain('is-complete')
      expect(html).not.toContain('chk-bfacts')
    }
  })
})
