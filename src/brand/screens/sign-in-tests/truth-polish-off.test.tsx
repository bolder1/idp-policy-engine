import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

/* The Design line keeps the blacklist seed, so kavya-denied is still refused by the zone; CHECK_TRUTH off is what Dev
   handoff and Tester run (rollout `checkTruth: ['design']`). With no mock at all the seed would be off too, and this
   would prove nothing. truth-polish.test.tsx holds the same places with the flag on. */
vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../rollout', async (o) => {
  const actual = await o<typeof import('../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})
vi.mock('../../check-truth', () => ({ CHECK_TRUTH: false }))

import { CHECK_TRUTH } from '../../check-truth'
import { cond } from '../../data'
import { DECISION_WORDS } from '../../decision-words'
import type { FingerprintProfile } from '../../fingerprint'
import { showcaseTenant } from '../../fixtures'
import { Chip } from '../../kit'
import { showcaseProfiles } from '../../showcase-seed'
import { BrandProvider } from '../../store'
import type { SignInDevice } from '../sign-in-facts'
import { evalCondition } from '../simulate'
import { envOf, resolveSignIn } from '../tenant-resolver'
import type { Band } from '../testing/boundaries'
import { devicePreset, type DevicePresetId } from '../testing/device-presets'
import { rowsRead } from '../testing/rows-read'
import { TestingSessionProvider } from '../testing/session'
import { BandStrip } from '../testing/SignInFields'
import { factsOf } from '../testing/sign-in-form'
import { CHECK_CASES, caseForm } from './check-cases'
import { designEnv, designTenant } from './check-fixture'
import { CheckVersionOverride } from './check-version'
import { denyReasonOf } from './deny-reason'
import { engineRun, type EngineRun } from './engine-run'
import Focus2Layout from './layouts/Focus2Layout'
import { wordsOfPlan } from './layouts/assistant/what-if'
import { Classic2Card } from './layouts/classic2-chain'
import type { CardKey } from './layouts/classic2-model'
import { useChainRun } from './layouts/classic2-run'
import type { RunLayoutProps } from './layouts/types'

/* -----------------------------------------------------------------------------
   TRUTH AND POLISH OFF (spec 14.2, INT-2b): with CHECK_TRUTH off, every gated item reads as it did before.
   -------------------------------------------------------------------------- */

const T = designTenant()
const ENV = designEnv(T)
const noop = () => {}

function layoutProps(id: string, more: Partial<RunLayoutProps> = {}): RunLayoutProps {
  const c = CHECK_CASES.find((x) => x.id === id)
  const form = c ? caseForm(c, T.savedSignIns, T.zones) : null
  if (!form) throw new Error(`no form for ${id}`)
  const { facts } = factsOf(form, T.zones)
  const res = resolveSignIn(T.policies, facts, ENV)
  const rows = rowsRead(T.policies, null, form.appId, { zones: T.zones, fingerprints: T.fingerprints })
  const plan = engineRun({ res, policies: T.policies, form, facts, env: ENV, ctx: { people: T.directory.people, apps: T.apps, zones: T.zones, rows }, intro: 'collapse' })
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
    policies: T.policies,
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
    onAsGroup: noop,
    ...more,
  }
}

function OneCard({ p, card, onePolicy = false }: { p: RunLayoutProps; card: CardKey; onePolicy?: boolean }) {
  const data = useChainRun(p, { onePolicy })
  return <Classic2Card card={card} run={p} data={data} open onFold={noop} snap animate={false} />
}

const wrap = (node: ReactNode): string =>
  renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>{node}</TestingSessionProvider>
    </BrandProvider>,
  )

const DENIED = layoutProps('kavya-denied')
const ZONE = { zoneId: 'zone-x', zoneName: 'Corporate offices' }

describe('truth and polish off: the flag', () => {
  it('is off, and the run carries no blacklist', () => {
    expect(CHECK_TRUTH).toBe(false)
    expect(DENIED.plan.blacklist).toBeUndefined()
    expect(DENIED.plan.outcome).toMatchObject({ status: 'decided', decision: 'deny' })
  })
})

describe('1 off: the reason stays the default\'s', () => {
  it('a run that lands on the last row says default-deny, even with a blacklist on it', () => {
    expect(denyReasonOf(DENIED.plan)).toBe('default-deny')
    const named: EngineRun = { ...DENIED.plan, blacklist: ZONE }
    expect(denyReasonOf(named)).toBe('default-deny')
  })
})

describe('3 off: Classic v2\'s cards keep the last row as before', { timeout: 60_000 }, () => {
  it('a blacklist on the run changes nothing: the Asterisk tile, the last row a button, no still row', () => {
    for (const p of [DENIED, { ...DENIED, plan: { ...DENIED.plan, blacklist: ZONE } }]) {
      const html = wrap(<OneCard p={p} card="rule" />)
      expect(html).toContain('bb__idx is-home rl-c2__idx')
      expect(html).toContain('lucide-asterisk')
      expect(html).not.toContain('is-still')
      expect(html).not.toContain('Details of Corporate offices')
    }
  })

  it('with the page\'s panel, the last row\'s Details are there as before', () => {
    const html = wrap(<OneCard p={{ ...DENIED, plan: { ...DENIED.plan, blacklist: ZONE }, onInspect: noop }} card="rule" />)
    expect(html).toContain('aria-label="Details of the last row"')
    expect(html).not.toContain('Details of Corporate offices')
  })

  it('the last row\'s fold says what the default does, as before', () => {
    for (const p of [DENIED, { ...DENIED, plan: { ...DENIED.plan, blacklist: ZONE } }]) {
      const html = wrap(<OneCard p={p} card="rule" />)
      expect(html).toContain('aria-label="Hide what the default does"')
      expect(html).toContain('title="Fold this rule"')
      expect(html).not.toContain('the rules"')
    }
  })
})

describe('2 off: Focus\'s camera finds the outcome as before', { timeout: 60_000 }, () => {
  it('on v3 there is no refusal card, so the plain selector finds the outcome at the end', () => {
    const html = renderToStaticMarkup(
      <CheckVersionOverride.Provider value="v3">
        <BrandProvider>
          <TestingSessionProvider>
            <Focus2Layout {...DENIED} running s={DENIED.plan.steps.length - 1} jumped={false} />
          </TestingSessionProvider>
        </BrandProvider>
      </CheckVersionOverride.Provider>,
    )
    expect(html).not.toContain('bbr__refusal')
    const end = html.indexOf('class="bbr__out"')
    expect(end).toBeGreaterThan(0)
    expect(html.indexOf('data-card="outcome"')).toBeGreaterThan(end)
  })
})

describe('5 off: a Can\'t tell preview says Depends, as before', () => {
  it('wordsOfPlan', () => {
    const plan = layoutProps('arun-tor').plan
    expect(plan.outcome.status).toBe('depends')
    expect(wordsOfPlan(plan)).toBe('Depends')
  })
})

describe('6 off: a device health says what it said before', () => {
  const compliant = showcaseProfiles.find((p) => p.id === 'fp-compliant')!
  const t = showcaseTenant()
  const device = (id: DevicePresetId, over: Partial<SignInDevice> = {}): SignInDevice => ({ ...devicePreset(id).facts, ...over })

  it('a profile\'s sentences are today\'s: an empty report as the catalogue reads it, a missing fact "was not stated"', () => {
    const env = envOf(t)
    const detail = (d: SignInDevice) => evalCondition(cond('fingerprint', 'matches', [compliant.id]), { device: d }, env).detail
    expect(detail(device('android-14', { integrity: null }))).toBe('Compliant devices: Device integrity is not reported, and it needs not rooted, jailbroken or tampered')
    expect(detail(device('android-14', { osVersion: undefined }))).toMatch(/^Compliant devices: .* was not stated, so this is undecided$/)
  })

  it('a v2 flag never reads "this device is …"', () => {
    const V2A: FingerprintProfile = {
      ...compliant,
      os: 'android',
      enabled: ['android:min_os_version', 'android:block_root', 'android:block_emulator', 'android:require_screen_lock'],
      config: { 'android:min_os_version': { op: 'gte', value: '13' } },
    }
    const env = envOf({ ...t, fingerprints: t.fingerprints.map((p) => (p.id === V2A.id ? V2A : p)) })
    const r = evalCondition(cond('fingerprint', 'matches', [V2A.id]), { device: device('android-14', { integrity: { rooted: true, tampered: false, emulated: false } }) }, env)
    expect(r.detail ?? '').not.toContain('this device is')
  })
})

describe('7 off: the band strips say every band, as before', () => {
  it('neighbouring bands with one decision stay apart', () => {
    const bands: Band[] = [
      { from: 0, to: 39, decision: 'deny' },
      { from: 40, to: 69, decision: 'deny' },
      { from: 70, to: 100, decision: '2fa' },
    ]
    const html = renderToStaticMarkup(<BandStrip bands={bands} max={100} ticks={[{ at: 40, label: '40' }]} />)
    const labels = [...html.matchAll(/<span class="tband__label[^"]*"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1])
    expect(labels).toEqual([DECISION_WORDS.deny, DECISION_WORDS.deny, DECISION_WORDS['2fa']])
    expect(html.match(/class="tband__seg /g)).toHaveLength(3)
  })
})

describe('8 on every line: a Chip without pressed draws as before', () => {
  it('no aria-pressed unless it is given', () => {
    expect(renderToStaticMarkup(<Chip onClick={noop}>All</Chip>)).toBe('<span class="bx-chip  is-clickable"><button type="button" class="bx-chip__main">All</button></span>')
    expect(renderToStaticMarkup(<Chip active>All</Chip>)).toBe('<span class="bx-chip is-on "><button type="button" disabled="" class="bx-chip__main">All</button></span>')
    expect(renderToStaticMarkup(<Chip pressed onClick={noop}>All</Chip>)).toContain('aria-pressed="true"')
  })
})
