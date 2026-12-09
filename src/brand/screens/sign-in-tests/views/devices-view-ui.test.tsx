import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../../rollout', async (o) => {
  const actual = await o<typeof import('../../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})

import type { OsFloorTrackProps } from './tracks/OsFloorTrack'
import type { RiskTrackProps } from './tracks/RiskTrack'
import type { Variation } from '../layouts/assistant/what-if'

/* What the view hands its tracks, Try a device and its chips, so a test can make the presses a person would: the
   real pieces still draw, and a press is the handler the view gave them. */
const seen = vi.hoisted(() => ({
  os: [] as OsFloorTrackProps[],
  risk: [] as RiskTrackProps[],
  pickers: [] as { label: string; onChange: (v: string) => void }[],
  chips: [] as { list: readonly Variation[]; onToggle: (v: Variation) => void }[],
}))
vi.mock('./tracks/OsFloorTrack', async (o) => {
  const real = await o<typeof import('./tracks/OsFloorTrack')>()
  return {
    ...real,
    OsFloorTrack: (p: OsFloorTrackProps) => {
      seen.os.push(p)
      return real.OsFloorTrack(p)
    },
  }
})
vi.mock('./tracks/RiskTrack', async (o) => {
  const real = await o<typeof import('./tracks/RiskTrack')>()
  return {
    ...real,
    RiskTrack: (p: RiskTrackProps) => {
      seen.risk.push(p)
      return real.RiskTrack(p)
    },
  }
})
vi.mock('../../../picker', async (o) => {
  const real = await o<typeof import('../../../picker')>()
  return {
    ...real,
    Picker: (p: Parameters<typeof real.Picker>[0]) => {
      seen.pickers.push(p)
      return real.Picker(p)
    },
  }
})
vi.mock('./WhatIfStrip', async (o) => {
  const real = await o<typeof import('./WhatIfStrip')>()
  return {
    ...real,
    WhatIfChips: (p: Parameters<typeof real.WhatIfChips>[0]) => {
      seen.chips.push(p)
      return real.WhatIfChips(p)
    },
  }
})

import { BrandProvider } from '../../../store'
import { resolveSignIn } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { TestingSessionProvider } from '../../testing/session'
import { factsOf, type FormField, type SignInForm } from '../../testing/sign-in-form'
import { CHECK_CASES, caseForm } from '../check-cases'
import { designEnv, designTenant } from '../check-fixture'
import { engineRun } from '../engine-run'
import DevicesView from './DevicesView'
import type { PhaseViewProps } from './types'

/* -----------------------------------------------------------------------------
   Devices (spec 5 Dec, 4.3) on the Design tenant's cases, static markup only: each profile's card says its word in
   the spec's row names, the OS floor and the risk score each say their numbers once on their track, no rung is
   called Low, Medium or High, and nothing here runs but a Run press. The drag and the spring are checked in the
   browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}
type RunWith = (patch: Partial<SignInForm>, field: FormField) => void

/** The view after a settled run of one of the cases (check-cases.ts), its form changed first by `edit` if given. */
function propsFor(caseId: string, onRunWith: RunWith = vi.fn(), edit?: (f: SignInForm) => SignInForm): PhaseViewProps {
  const c = CHECK_CASES.find((x) => x.id === caseId)
  const given = c ? caseForm(c, t.savedSignIns, t.zones) : null
  if (!given) throw new Error(`no case ${caseId}`)
  const form = edit ? edit(given) : given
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
    onRunWith,
    extras: { phase: 2, panelOpen: false, onClosePanel: noop, onExplore: noop, onCheckPerson: noop, reviewedAt: () => null },
  }
}

/** The view's own markup, from its root on (the providers' wrappers left out). */
function render(p: PhaseViewProps): string {
  const html = renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>
        <DevicesView {...p} />
      </TestingSessionProvider>
    </BrandProvider>,
  )
  const root = html.indexOf('<div class="chk-checks">')
  expect(root).toBeGreaterThanOrEqual(0)
  return html.slice(root)
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const decode = (s: string) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
/** The words a person sees: the tags out, and what only a screen reader hears (`u-sr`, `u-sr-only`) left out. */
const shown = (html: string) =>
  decode(html.replace(/<(\w+)[^>]*class="u-sr(?:-only)?"[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()

/** A profile's card, from its section to the section's end (cards never nest). */
function cardOf(html: string, name: string): string | null {
  return new RegExp(`<section class="chk-check[^"]*" aria-label="${esc(name)}">[\\s\\S]*?</section>`).exec(html)?.[0] ?? null
}

/** A card's row: the words beside a label. */
function rowOf(card: string, label: string): string | null {
  const m = new RegExp(`<dt>${esc(label)}</dt><dd[^>]*>([\\s\\S]*?)</dd>`).exec(card)
  return m ? shown(m[1]) : null
}

/** The track a card draws under its rows, named by what it measures (each track is one `.chk-check__part`). */
function trackOf(card: string, name: string): string | null {
  for (const m of card.matchAll(/<div class="chk-check__part">([\s\S]*?)(?=<div class="chk-check__part">|<\/section>)/g)) {
    if (m[1].includes(`<span class="chk-track__name">${esc(name)}</span>`)) return m[1]
  }
  return null
}

/** How many times a whole number stands on its own in a text ("12" in "12 km", not in "120" or "1.12"). */
const timesSaid = (text: string, n: string) => text.match(new RegExp(`(?<![\\d.])${esc(n)}(?![\\d.])`, 'g'))?.length ?? 0

beforeEach(() => {
  seen.os.length = 0
  seen.risk.length = 0
  seen.pickers.length = 0
  seen.chips.length = 0
})

describe('devices view', () => {
  it('devon-android: Compliant devices fails, its operating system below the floor', () => {
    const card = cardOf(render(propsFor('devon-android')), 'Compliant devices')
    expect(card).not.toBeNull()
    expect(card).toMatch(/class="chk-verdict is-negative"[\s\S]*?<span class="chk-verdict__word">Fails<\/span>/)
    expect(rowOf(card!, 'Operating system')).toBe('Below the floor')
    expect(rowOf(card!, 'Integrity')).toBe('Passes')
    expect(rowOf(card!, 'Screen lock')).toBe('Passes')
    expect(rowOf(card!, 'Authenticator')).toBe('Passes')
    expect(card).toMatch(/<dt>Read by<\/dt><dd><ul class="chk-rows__lines"><li class="is-here">Device compliance for Outlook and Dropbox · Rule 1<\/li>/)
  })

  it('the OS track says the device’s version on its marker and the floor on its tick, 12 and 13 once each', () => {
    const card = cardOf(render(propsFor('devon-android')), 'Compliant devices')!
    const track = trackOf(card, 'Android version')
    expect(track).not.toBeNull()
    const said = shown(track!)
    expect(timesSaid(said, '12')).toBe(1)
    expect(timesSaid(said, '13')).toBe(1)
    expect(track).toMatch(/<span class="chk-track__val">12<\/span>/)
    expect(track).toMatch(/<span class="tband__tick" style="[^"]*">13<\/span>/)
    /* What this sign-in gets under the floor and at it, as the evaluator answers. */
    expect([...track!.matchAll(/<span class="tband__label[^"]*"[^>]*>([^<]+)<\/span>/g)].map((m) => m[1])).toEqual(['Deny', 'Allow on first factor'])
    expect(track).toMatch(/role="slider"[^>]*aria-label="Android version" aria-valuemin="9" aria-valuemax="16" aria-valuenow="12" aria-valuetext="12, Deny"/)
    expect(track).not.toContain('Run on this version')
  })

  it('emily-86: the score is said once, on the risk marker, and no rung is Low, Medium or High', () => {
    const html = render(propsFor('emily-86'))
    expect(timesSaid(shown(html), '86')).toBe(1)
    expect(html).not.toMatch(/\b(Low|Medium|High)\b/)
    const track = trackOf(cardOf(html, 'Corporate devices')!, 'Device risk score')
    expect(track).not.toBeNull()
    expect(track).toMatch(/<span class="chk-track__val">86<\/span>/)
    expect([...track!.matchAll(/<span class="tband__tick" style="[^"]*">(\d+)<\/span>/g)].map((m) => m[1])).toEqual(['40', '70'])
    expect([...track!.matchAll(/<span class="tband__label[^"]*"[^>]*>([^<]+)<\/span>/g)].map((m) => m[1])).toEqual(['Allow on first factor', 'Allow with 2FA', 'Deny'])
    expect(track).toMatch(/aria-valuenow="86" aria-valuetext="86, Deny"/)
  })

  it('emily-86, a Deny its step-up gave: Corporate devices’ Passes is drawn neutral, and the track marks the marker and its Deny rung', () => {
    const html = render(propsFor('emily-86'))
    const card = cardOf(html, 'Corporate devices')!
    /* The profile passes, but its score decided: the Passes is context, never green on a Deny. */
    expect(card).toMatch(/<span class="chk-verdict is-neutral"><svg[^>]*>[\s\S]*?<\/svg><span class="chk-verdict__word">Passes<\/span><\/span>/)
    expect(card).not.toContain('chk-verdict is-positive')
    /* The track says what decided: the marker and the third band (Deny), in the answer's tone; 86 still said once. */
    const track = trackOf(card, 'Device risk score')!
    expect(track).toMatch(/^<div class="chk-track is-decided is-negative" data-rung="2">/)
    expect(timesSaid(shown(html), '86')).toBe(1)
    expect(seen.risk.at(-1)?.decided).toBe('deny')
  })

  it('on every case, only the profile whose step-up gave the answer is marked; every other card keeps its tone', () => {
    let marked = 0
    for (const c of CHECK_CASES) {
      const p = propsFor(c.id)
      const html = render(p)
      const by = p.plan.outcome.stepUp?.profile ?? null
      for (const [card, name] of html.matchAll(/<section class="chk-check[^"]*" aria-label="([^"]+)">[\s\S]*?<\/section>/g)) {
        const decided = name === by && card.includes('<span class="chk-track__name">Device risk score</span>')
        if (decided) marked += 1
        expect(card.includes('class="chk-track is-decided'), `${c.id} · ${name}`).toBe(decided)
        if (name !== by) expect(card, `${c.id} · ${name}`).not.toContain('chk-verdict is-neutral')
      }
    }
    /* Score 48 (2FA) and Score 86 (Deny) both get their answer from Corporate devices' step-up. */
    expect(marked).toBeGreaterThanOrEqual(2)
  })

  it('a run that did not come from a step-up marks nothing (devon-android: the OS floor decided)', () => {
    const html = render(propsFor('devon-android'))
    expect(html).not.toContain('is-decided')
    expect(html).not.toContain('data-rung')
    expect(html).not.toContain('chk-verdict is-neutral')
  })

  it('no score stated (arun-tor): the risk track reads "Risk · not stated", with no marker', () => {
    const html = render(propsFor('arun-tor'))
    const track = trackOf(cardOf(html, 'Corporate devices')!, 'Risk · not stated')
    expect(track).not.toBeNull()
    expect(track).toContain('<div class="chk-track__vals" aria-hidden="true"></div>')
    expect(track).not.toMatch(/class="chk-track__val[ "]/)
    expect(track).toMatch(/class="chk-track__thumb is-empty" aria-label="Device risk score" aria-valuemin="0" aria-valuemax="100" aria-valuetext="Not stated"/)
    expect(track).not.toContain('aria-valuenow')
    expect(html).not.toMatch(/\b(Low|Medium|High)\b/)
  })

  it('draws no orange button: the form’s Run is the page’s one', () => {
    for (const id of ['devon-android', 'emily-86', 'arun-tor', 'ravi-uncovered', 'kavya-denied']) expect(render(propsFor(id))).not.toContain('bx-btn--brand')
  })

  it('Try a device names the ran device, and offers no Run until another is tried', () => {
    const html = render(propsFor('devon-android'))
    expect(html).toMatch(/<div class="chk-checks__try"><span class="bx-picker[^"]*"><button type="button" role="combobox"[^>]*aria-label="Try a device"[\s\S]*?<span class="bx-picker__prefix">Device<\/span><span class="bx-picker__value">Android 12 phone<\/span>/)
    expect(html).not.toContain('Run on this device')
  })

  it('no device stated where the policy reads a profile (devon-android, its device taken off): the profile can’t tell and says it needs the device; no check rows', () => {
    const html = render(propsFor('devon-android', vi.fn(), (f) => ({ ...f, device: { kind: 'none' } })))
    expect(html).toContain('<span class="bx-picker__value">Not stated</span>')
    const card = cardOf(html, 'Compliant devices')
    expect(card).not.toBeNull()
    expect(card).toMatch(/<span class="bx-canttell__word">Can&#x27;t tell<\/span><\/span><span class="chk-verdict__needs">· needs the device<\/span>/)
    expect(card).not.toContain('<dt>Operating system</dt>')
    expect(card).not.toContain('<dt>Device Agent</dt>')
    expect(card).toContain('<dt>Read by</dt>')
  })

  it('HRMS reads no device profile (kavya-office, kavya-denied): every profile is a folded card under Other profiles, open — its name and a quiet Not read, no rows, no Can’t tell', () => {
    for (const id of ['kavya-office', 'kavya-denied']) {
      const html = render(propsFor(id))
      expect(html, id).toMatch(/class="chk-checks__more" aria-expanded="true"/)
      const cards = [...html.matchAll(/<section class="(chk-check[^"]*)" aria-label="([^"]+)">([\s\S]*?)<\/section>/g)]
      expect(cards.length, id).toBeGreaterThanOrEqual(2)
      for (const [, cls, name, body] of cards) {
        expect(cls, `${id} · ${name}`).toBe('chk-check is-folded')
        expect(body).toMatch(/<h3 class="chk-check__name">[^<]+<\/h3><span class="chk-notread">Not read<\/span><\/header>$/)
        expect(body).not.toContain('<dl')
        expect(body).not.toContain('chk-verdict')
        expect(body).not.toContain('bx-canttell')
        expect(body).not.toContain('chk-track')
      }
      expect(shown(html), id).not.toContain("Can't tell")
      expect(seen.os).toHaveLength(0)
      expect(seen.risk).toHaveLength(0)
    }
  })

  it('the profiles the policy does not read fold under Other profiles; with no policy, all of them, open and untracked', () => {
    const devon = render(propsFor('devon-android'))
    expect(devon).toMatch(/class="chk-checks__more" aria-expanded="false"[^>]*><svg[\s\S]*?<\/svg>Other profiles<\/button>/)
    expect(cardOf(devon, 'Corporate devices')).toBeNull()
    seen.os.length = 0
    seen.risk.length = 0
    const ravi = render(propsFor('ravi-uncovered'))
    expect(ravi).toMatch(/class="chk-checks__more" aria-expanded="true"/)
    for (const name of ['Compliant devices', 'Corporate devices']) expect(cardOf(ravi, name)).not.toBeNull()
    expect(seen.os).toHaveLength(0)
    expect(seen.risk).toHaveLength(0)
    expect(ravi).not.toContain('class="is-here"')
  })

  it('a device what-if is a chip; risk what-ifs stay off the chips, on the risk track', () => {
    /* Each chip is a toggle that says whether it is on (kit Chip `pressed`, spec 14.2.8); none is previewed yet. */
    const chips = (html: string) => [...html.matchAll(/<button type="button" class="bx-chip__main" aria-pressed="false">([^<]+)<\/button>/g)].map((m) => m[1])
    expect(chips(render(propsFor('devon-android')))).toEqual(['On Android 14 phone', 'On Windows 10 laptop'])
    expect(chips(render(propsFor('emily-86')))).toEqual(['On Android 12 phone'])
  })

  it('moving the OS marker, trying a device or pressing a chip previews and runs nothing; only Run on this version runs', () => {
    const onRunWith = vi.fn<RunWith>()
    render(propsFor('devon-android', onRunWith))
    const os = seen.os.at(-1)!
    const picker = seen.pickers.find((p) => p.label === 'Try a device')!
    const chips = seen.chips.at(-1)!
    os.onPreview('14')
    os.onBack?.()
    picker.onChange('android-14')
    chips.onToggle(chips.list[0])
    expect(onRunWith).not.toHaveBeenCalled()
    os.onRun('14')
    expect(onRunWith).toHaveBeenCalledTimes(1)
    const [patch, field] = onRunWith.mock.calls[0]
    expect(field).toBe('device')
    expect(patch.device?.kind).toBe('custom')
    expect(patch.device?.kind === 'custom' ? [patch.device.facts.platform, patch.device.facts.osVersion] : null).toEqual(['android', '14'])
  })

  it('moving the risk marker previews and runs nothing; only Run at this score runs', () => {
    const onRunWith = vi.fn<RunWith>()
    render(propsFor('emily-86', onRunWith))
    const risk = seen.risk.at(-1)!
    risk.onPreview(48)
    risk.onBack?.()
    expect(onRunWith).not.toHaveBeenCalled()
    risk.onRun(48)
    expect(onRunWith).toHaveBeenCalledTimes(1)
    expect(onRunWith).toHaveBeenCalledWith({ risk: '48' }, 'risk')
  })
})
