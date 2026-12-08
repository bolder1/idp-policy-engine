import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))

import type { DistanceTrackProps } from './tracks/DistanceTrack'
import type { Variation } from '../layouts/assistant/what-if'

/* What the view hands its distance track and its chips, so a test can make the presses a person would: the real
   pieces still draw, and a press is the handler the view gave them. */
const seen = vi.hoisted(() => ({ tracks: [] as DistanceTrackProps[], chips: [] as { list: readonly Variation[]; onToggle: (v: Variation) => void }[] }))
vi.mock('./tracks/DistanceTrack', async (o) => {
  const real = await o<typeof import('./tracks/DistanceTrack')>()
  return {
    ...real,
    DistanceTrack: (p: DistanceTrackProps) => {
      seen.tracks.push(p)
      return real.DistanceTrack(p)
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
import type { PhaseViewProps } from './types'
import ZonesView from './ZonesView'
import css from './checks.css?raw'

/* -----------------------------------------------------------------------------
   Zones (spec 5 Dec, 4.2) on the Design tenant's cases, static markup only: each zone's card says its word and who
   reads it, the distance track says one distance and one edge, no address ever shows, and nothing here runs but a Run
   press. The drag, the spring and the banner's slide are checked in the browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}
type RunWith = (patch: Partial<SignInForm>, field: FormField) => void

/** The view after a settled run of one of the cases (check-cases.ts). */
function propsFor(caseId: string, onRunWith: RunWith = vi.fn()): PhaseViewProps {
  const c = CHECK_CASES.find((x) => x.id === caseId)
  const form = c ? caseForm(c, t.savedSignIns, t.zones) : null
  if (!form) throw new Error(`no case ${caseId}`)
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
        <ZonesView {...p} />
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

interface El {
  tag: string
  cls: string
  attrs: string
  text: string
}

/** Every element of the markup with its classes, its attributes and all the text inside it. */
function elements(html: string): El[] {
  const all: El[] = []
  const open: El[] = []
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    const [, close, tag, attrs, self, text] = m
    if (text !== undefined) {
      for (const el of open) el.text += decode(text)
    } else if (close) {
      open.pop()
    } else {
      const el = { tag, cls: /class="([^"]*)"/.exec(attrs)?.[1] ?? '', attrs, text: '' }
      all.push(el)
      if (!self) open.push(el)
    }
  }
  return all
}
const hasClass = (e: El, c: string) => e.cls.split(/\s+/).includes(c)

/** A zone's card, from its section to the section's end (cards never nest). */
function cardOf(html: string, name: string): string | null {
  return new RegExp(`<section class="chk-check[^"]*" aria-label="${esc(name)}">[\\s\\S]*?</section>`).exec(html)?.[0] ?? null
}

/** A card's row: the words beside a label. */
function rowOf(card: string, label: string): string | null {
  const m = new RegExp(`<dt>${esc(label)}</dt><dd[^>]*>([\\s\\S]*?)</dd>`).exec(card)
  return m ? shown(m[1]) : null
}

beforeEach(() => {
  seen.tracks.length = 0
  seen.chips.length = 0
})

describe('zones view', () => {
  it('kavya-office: Corporate offices says Inside, and the application’s own policy reads it first', () => {
    const html = render(propsFor('kavya-office'))
    const card = cardOf(html, 'Corporate offices')
    expect(card).not.toBeNull()
    expect(card).toMatch(/<span class="chk-verdict is-positive"><svg[^>]*>[\s\S]*?<\/svg><span class="chk-verdict__word">Inside<\/span><\/span>/)
    expect(rowOf(card!, 'Network')).toBe('Inside')
    expect(rowOf(card!, 'Location')).toBe('Inside · Pune range')
    expect(rowOf(card!, 'Deny list')).toBe('Not on it')
    /* Read by: HRMS's own rule first, in ink; the other policies that read the zone after it. */
    expect(card).toMatch(/<dt>Read by<\/dt><dd><ul class="chk-rows__lines"><li class="is-here">HRMS access from corporate offices · Rule 1<\/li><li>/)
    expect(rowOf(card!, 'Read by')).toContain('AWS access · Rule 1')
  })

  it('the distance track says one distance on its marker and one edge, each once', () => {
    const html = render(propsFor('kavya-office'))
    const card = cardOf(html, 'Corporate offices')!
    const els = elements(card)
    expect(els.filter((e) => hasClass(e, 'chk-track__val')).map((e) => e.text)).toEqual(['0 km'])
    expect(els.filter((e) => hasClass(e, 'tband__tick')).map((e) => e.text)).toEqual(['25 km'])
    expect(els.filter((e) => hasClass(e, 'tband__label')).map((e) => e.text)).toEqual(['Allow with 2FA', 'Deny'])
    expect(card).toMatch(/role="slider"[^>]*aria-label="Distance from Pune"[^>]*aria-valuetext="0 km from Pune, Allow with 2FA"/)
    const said = shown(html)
    expect(said.match(/(?<![\d.])0 km/g)).toHaveLength(1)
    expect(said.match(/25 km/g)).toHaveLength(1)
    /* At the ran distance there is nothing to run: the same sign-in would run again. */
    expect(card).not.toContain('Run at this distance')
  })

  it('never shows an address: no 203.0.113 anywhere in the markup', () => {
    for (const id of ['kavya-office', 'kavya-denied', 'arun-tor', 'ravi-uncovered']) expect(render(propsFor(id))).not.toContain('203.0.113')
  })

  it('draws no orange button: the form’s Run is the page’s one', () => {
    for (const id of ['kavya-office', 'kavya-denied', 'arun-tor', 'ravi-uncovered']) expect(render(propsFor(id))).not.toContain('bx-btn--brand')
  })

  it('the zones the policy does not read fold under Other zones, shut while one is read here', () => {
    const html = render(propsFor('kavya-office'))
    expect(html).toMatch(/<button type="button" class="chk-checks__more" aria-expanded="false" aria-controls="[^"]+"><svg[\s\S]*?<\/svg>Other zones<\/button>/)
    expect(cardOf(html, 'India')).toBeNull()
    expect(cardOf(html, 'Operating countries')).toBeNull()
  })

  it('a deny-list refusal says Denied, its row On it', () => {
    const card = cardOf(render(propsFor('kavya-denied')), 'Corporate offices')!
    expect(card).toMatch(/class="chk-verdict is-negative"[\s\S]*?<span class="chk-verdict__word">Denied<\/span>/)
    expect(rowOf(card, 'Deny list')).toBe('On it')
  })

  it('a deny-list refusal leads with Deny list · On it in the deny tone; the zone’s Inside halves go quiet', () => {
    const card = cardOf(render(propsFor('kavya-denied')), 'Corporate offices')!
    const facts = [...card.matchAll(/<div class="(insp__fact[^"]*)"><dt>([^<]+)<\/dt>/g)].map((m) => [m[2], m[1]])
    expect(facts[0]).toEqual(['Deny list', 'insp__fact is-deny'])
    for (const label of ['Network', 'Location']) {
      const row = facts.find(([l]) => l === label)
      if (row) expect(row[1], label).toBe('insp__fact is-quiet')
    }
    expect(facts.some(([l]) => l === 'Network' || l === 'Location')).toBe(true)
    /* Read by keeps its own look. */
    expect(facts.find(([l]) => l === 'Read by')?.[1]).toBe('insp__fact')
  })

  it('without a refusal the rows keep their order and look: Network, Location, then Deny list, none toned', () => {
    const card = cardOf(render(propsFor('kavya-office')), 'Corporate offices')!
    const facts = [...card.matchAll(/<div class="(insp__fact[^"]*)"><dt>([^<]+)<\/dt>/g)].map((m) => [m[2], m[1]])
    expect(facts.map(([l]) => l)).toEqual(['Network', 'Location', 'Deny list', 'Read by'])
    expect(facts.every(([, c]) => c === 'insp__fact')).toBe(true)
  })

  it('no policy (ravi-uncovered): every zone sits under Other zones, open, with no track', () => {
    const html = render(propsFor('ravi-uncovered'))
    expect(html).toContain('No policy covers Ravi Menon on AWS Console')
    expect(html).toMatch(/class="chk-checks__more" aria-expanded="true"/)
    const others = html.slice(html.indexOf('class="chk-checks__more"'))
    for (const name of ['Corporate offices', 'India', 'Operating countries']) expect(cardOf(others, name)).not.toBeNull()
    expect(seen.tracks).toHaveLength(0)
    expect(html).not.toContain('chk-track')
    /* Nothing read it, so nobody's rule is in ink. */
    expect(html).not.toContain('class="is-here"')
  })

  it('Can’t tell on a zone the policy reads (arun-tor): it says what it needs, and Add place opens the form', () => {
    const card = cardOf(render(propsFor('arun-tor')), 'Operating countries')!
    expect(card).toMatch(/class="chk-verdict is-notice"[\s\S]*?<span class="bx-canttell__word">Can&#x27;t tell<\/span><\/span><span class="chk-verdict__needs">· needs place<\/span>/)
    expect(card).toMatch(/<button type="button" class="bx-btn bx-btn--neutral bx-btn--sm[^"]*">Add place<\/button>/)
  })

  it('what-ifs are the tenant’s address and place changes, as chips with no counts', () => {
    const html = render(propsFor('kavya-office'))
    const chips = elements(html).filter((e) => hasClass(e, 'bx-chip__main')).map((e) => e.text)
    expect(chips).toEqual(['From a denied address', 'From Branch office', 'From Home broadband', 'From a Tor exit', 'Just inside the range', 'Just past the range'])
    expect(html).toMatch(/<div class="chk-whatif" role="group" aria-labelledby="([^"]+)"><span id="\1" class="chk-whatif__label">What if<\/span>/)
    /* Nothing is previewed at rest: no banner, no grey card. */
    expect(html).not.toContain('chk-banner')
    expect(html).not.toContain('is-preview')
  })

  it('a move of the marker or a chip previews and runs nothing; only Run at this distance runs', () => {
    const onRunWith = vi.fn<RunWith>()
    render(propsFor('kavya-office', onRunWith))
    const track = seen.tracks.at(-1)!
    const chips = seen.chips.at(-1)!
    track.onPreview(30)
    track.onBack?.()
    chips.onToggle(chips.list[0])
    expect(onRunWith).not.toHaveBeenCalled()
    track.onRun(30)
    expect(onRunWith).toHaveBeenCalledTimes(1)
    expect(onRunWith).toHaveBeenCalledWith({ place: { kind: 'distance', zoneId: 'corp-offices', rangeIndex: 0, km: 30 } }, 'place')
  })

  it('the marker stays round when focused: the kit’s focus ring squares a control’s corners (kit.css), so it says its own', () => {
    const sheet = css.replace(/\/\*[\s\S]*?\*\//g, '')
    const rule = (selector: string) => new RegExp(`(?:^|\\})\\s*${esc(selector)}\\s*\\{([^}]*)\\}`).exec(sheet)?.[1] ?? ''
    expect(rule('.chk-track__rail > .chk-track__thumb')).toMatch(/border-radius:\s*var\(--radius-full\)/)
    expect(rule('.chk-track__rail > .chk-track__thumb:focus-visible')).toMatch(/border-radius:\s*var\(--radius-full\)/)
    /* "What if" keeps its place before the chips, however many rows they wrap to. */
    expect(rule('.chk-whatif')).not.toMatch(/flex-wrap/)
    expect(rule('.chk-whatif__chips')).toMatch(/flex-wrap:\s*wrap/)
  })

  it('its sheet is scoped to .chk-*, in tokens, and moves nothing with a CSS transform', () => {
    const sheet = css.replace(/\/\*[\s\S]*?\*\//g, '')
    const selectors = [...sheet.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith('@'))
    expect(selectors.length).toBeGreaterThan(0)
    for (const s of selectors) for (const one of s.split(',')) expect(one).toMatch(/\.chk-/)
    expect(sheet).not.toMatch(/transform/)
    expect(sheet).not.toMatch(/font-size:\s*\d/)
    expect(sheet).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(sheet).not.toMatch(/rgba?\(/)
  })
})
