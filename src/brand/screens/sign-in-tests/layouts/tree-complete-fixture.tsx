import { renderToStaticMarkup } from 'react-dom/server'

/* Test fixture (tree-complete-*.test.tsx): the showcase tenant's sign-ins as settled Tree props. */
import { showcaseTenant } from '../../../fixtures'
import { NO_GLOBAL_DEFAULT } from '../../../no-global-default'
import { BrandProvider } from '../../../store'
import { columnView, runColumns, type ColumnSpec } from '../../board/try-sign-in'
import { envOf } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { screensOf } from '../../testing/screens-of'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf, type SignInForm } from '../../testing/sign-in-form'
import { CHECK_CASES, caseForm } from '../check-cases'
import { engineRun } from '../engine-run'
import { emptyDraft, forRun, withDefaults } from '../sign-in-card'
import TreeLayout from './TreeLayout'
import type { RunLayoutProps } from './types'

export const TODAY = '2026-10-02'
/* As the store seeds it on a line with no global default (store.tsx): no system policy. */
const raw = showcaseTenant()
export const t = NO_GLOBAL_DEFAULT ? { ...raw, policies: raw.policies.filter((p) => !p.isSystem) } : raw
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const AS_IT_STANDS: ColumnSpec = { id: 'live', label: 'As the tenant stands', tip: 'Every policy as saved' }
const noop = () => {}

export function asRun(f: SignInForm): SignInForm {
  const rows = rowsRead(t.policies, null, f.appId, lib)
  return forRun(withDefaults(f, rows, [], TODAY, '09:30'), rows)
}

export function propsFor(form: SignInForm): RunLayoutProps {
  const rows = rowsRead(t.policies, null, form.appId, lib)
  const { facts } = factsOf(form, t.zones)
  const cols = runColumns([AS_IT_STANDS], t.policies, facts, env)
  const res = cols[0].resolution
  const ctx = { people: t.directory.people, apps: t.apps, zones: t.zones, rows }
  const plan = engineRun({ res, policies: t.policies, form, facts, env, ctx, intro: 'none' })
  return {
    plan,
    s: plan.steps.length - 1,
    running: false,
    animate: false,
    reduced: true,
    jumped: true,
    runKey: 2,
    form,
    rows,
    asGroup: null,
    start: <div />,
    answer: <div />,
    screens: screensOf(res, { policies: t.policies, methods: t.methods, defaultMethodId: undefined, person: t.directory.people.find((p) => p.id === form.personId) ?? null }),
    columns: cols.map((c) => columnView(c, '', t.policies, (id) => t.apps.find((a) => a.id === id)?.name ?? id)),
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

export const render = (p: RunLayoutProps) =>
  renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>
        <TreeLayout {...p} />
      </TestingSessionProvider>
    </BrandProvider>,
  )

export const allRuns = (): RunLayoutProps[] => t.apps.flatMap((a) => t.directory.people.slice(0, 8).map((u) => propsFor(asRun({ ...emptyDraft(TODAY, '09:30'), personId: u.id, appId: a.id }))))

/** One of the Simulator's ready-made sign-ins (check-cases.ts), settled: 'kavya-office', 'arun-tor', 'ravi-uncovered'. */
export function caseProps(id: string): RunLayoutProps {
  const c = CHECK_CASES.find((x) => x.id === id)
  const f = c ? caseForm(c, t.savedSignIns, t.zones) : null
  if (!f) throw new Error(`No case ${id}`)
  return propsFor(asRun(f))
}
