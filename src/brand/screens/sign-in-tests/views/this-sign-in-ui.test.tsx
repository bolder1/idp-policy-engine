import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))
/* These scenes are the September showcase's (Compliant devices, the office readers, its saved sign-ins): pinned to the
   seed before the data sweep (rollout `seedSweep`), which seed-sweep.test.ts covers on its own. */
vi.mock('../../../rollout', async (o) => {
  const actual = await o<typeof import('../../../rollout')>()
  return { ...actual, shows: (c: Parameters<typeof actual.shows>[0]) => c !== 'seedSweep' && actual.shows(c) }
})

import type { DistanceTrackProps } from './tracks/DistanceTrack'

/* What This sign-in hands its distance track and Try a device, so a test can make the presses a person would: the
   real pieces still draw, and a press is the handler the block gave them. */
const seen = vi.hoisted(() => ({ tracks: [] as DistanceTrackProps[], pickers: [] as { label: string; onChange: (v: string) => void }[] }))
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

import type { ReactNode } from 'react'
import { BrandProvider } from '../../../store'
import type { SignInFacts } from '../../sign-in-facts'
import { resolveSignIn } from '../../tenant-resolver'
import { rowsRead } from '../../testing/rows-read'
import { factsOf, type FormField, type SignInForm } from '../../testing/sign-in-form'
import { CHECK_CASES, caseForm } from '../check-cases'
import { designEnv, designTenant } from '../check-fixture'
import { engineRun, type EngineRun } from '../engine-run'
import type { PeekTarget } from '../inspect-model'
import { InspectPanel } from '../InspectPanel'
import { PeekPage } from '../PeekViews'
import { CheckRows, CheckVerdict, NotRead, ThisSignIn } from './ThisSignIn'
import panelSrc from '../InspectPanel.tsx?raw'
import devicesSrc from './DevicesView.tsx?raw'
import thisSrc from './ThisSignIn.tsx?raw'
import zonesSrc from './ZonesView.tsx?raw'

/* -----------------------------------------------------------------------------
   The inspector's This sign-in (spec 5 Dec, 4.6) on the Design tenant, static markup only: a zone's or a device
   profile's page opens with the ran sign-in against it, only where the panel is handed the sign-in and a way to run;
   it previews in place and runs only on its Run press. The press itself is checked in the browser.
   -------------------------------------------------------------------------- */

const t = designTenant()
const env = designEnv(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const noop = () => {}
type RunWith = (patch: Partial<SignInForm>, field: FormField) => void

/** A case run as the page runs it: the run, and the sign-in's facts the panel is handed. */
function runOf(caseId: string): { plan: EngineRun; facts: SignInFacts } {
  const c = CHECK_CASES.find((x) => x.id === caseId)
  const form = c ? caseForm(c, t.savedSignIns, t.zones) : null
  if (!form) throw new Error(`no case ${caseId}`)
  const { facts } = factsOf(form, t.zones)
  const rows = rowsRead(t.policies, null, form.appId, lib)
  const res = resolveSignIn(t.policies, facts, env)
  const ctx = { people: t.directory.people, apps: t.apps, zones: t.zones, rows }
  return { plan: engineRun({ res, policies: t.policies, form, facts, env, ctx, intro: 'collapse' }), facts }
}

const html = (node: ReactNode) => renderToStaticMarkup(<BrandProvider>{node}</BrandProvider>)
const decode = (s: string) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const BLOCK = '<section class="insp__block" aria-label="This sign-in">'

/** The This sign-in block, from its section to the section's end (it holds no section), or null when not drawn. */
function blockOf(out: string): string | null {
  const at = out.indexOf(BLOCK)
  return at < 0 ? null : out.slice(at, out.indexOf('</section>', at) + '</section>'.length)
}

/** A row's words beside its label. */
function rowOf(out: string, label: string): string | null {
  const m = new RegExp(`<dt>${esc(label)}</dt><dd[^>]*>([\\s\\S]*?)</dd>`).exec(out)
  return m ? decode(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() : null
}

const kavya = runOf('kavya-office')
const devon = runOf('devon-android')
const ZONE: PeekTarget = { kind: 'zone', id: 'corp-offices' }
const COMPLIANT: PeekTarget = { kind: 'device', id: 'fp-compliant' }

beforeEach(() => {
  seen.tracks.length = 0
  seen.pickers.length = 0
})

describe('This sign-in, on the inspector’s page', () => {
  it('a zone’s page opens with it: the verdict, the zone’s halves and the distance track, above the zone’s own card', () => {
    const out = html(<PeekPage target={ZONE} plan={kavya.plan} facts={kavya.facts} onRunWith={noop} />)
    expect(out.startsWith(`${BLOCK}<div class="insp__blockhead"><h3>This sign-in</h3></div><div class="chk-tsi">`)).toBe(true)
    expect(out.indexOf(BLOCK)).toBeLessThan(out.indexOf('<section class="insp__hero"'))
    const block = blockOf(out)!
    expect(block).toMatch(/<div class="chk-tsi"><span class="chk-verdict is-positive"><svg[\s\S]*?<\/svg><span class="chk-verdict__word">Inside<\/span><\/span>/)
    expect(rowOf(block, 'Network')).toBe('Inside')
    expect(rowOf(block, 'Location')).toBe('Inside · Pune range')
    expect(rowOf(block, 'Deny list')).toBe('Not on it')
    /* Who reads the zone is the page's own Used by, under it: the block does not say it again. */
    expect(block).not.toContain('Read by')
    expect(out).toContain('aria-label="Used by"')
    expect(block).toContain('<span class="chk-track__name">Distance from Pune</span>')
    expect(block).toContain('<span class="chk-track__val is-start">0 km</span>')
    expect(block).not.toContain('Run at this distance')
    expect(out).not.toContain('bx-btn--brand')
  })

  it('a device profile’s page opens with it: the verdict, the profile’s checks and Try a device', () => {
    const out = html(<PeekPage target={COMPLIANT} plan={devon.plan} facts={devon.facts} onRunWith={noop} />)
    const block = blockOf(out)
    expect(block).not.toBeNull()
    expect(out.indexOf(BLOCK)).toBeLessThan(out.indexOf('<section class="insp__hero"'))
    expect(block).toMatch(/<span class="chk-verdict is-negative"><svg[\s\S]*?<\/svg><span class="chk-verdict__word">Fails<\/span><\/span>/)
    expect(rowOf(block!, 'Operating system')).toBe('Below the floor')
    expect(block).not.toContain('Read by')
    expect(block).toMatch(/<div class="chk-tsi__try"><span class="bx-picker[^"]*"><button type="button" role="combobox"[^>]*aria-label="Try a device"[\s\S]*?<span class="bx-picker__prefix">Device<\/span><span class="bx-picker__value">Android 12 phone<\/span>/)
    expect(block).not.toContain('Run on this device')
    expect(out).not.toContain('bx-btn--brand')
  })

  it('no facts, no way to run, or a page of another kind: no block, and the page as it was', () => {
    const bare = html(<PeekPage target={ZONE} plan={kavya.plan} />)
    expect(bare).not.toContain('This sign-in')
    expect(bare.startsWith('<section class="insp__hero"')).toBe(true)
    expect(html(<PeekPage target={ZONE} plan={kavya.plan} facts={null} onRunWith={noop} />)).toBe(bare)
    expect(html(<PeekPage target={ZONE} plan={kavya.plan} facts={kavya.facts} />)).toBe(bare)
    for (const other of [{ kind: 'app', id: 'hrms' }, { kind: 'person', id: kavya.facts.personId ?? '' }] as PeekTarget[]) {
      const page = html(<PeekPage target={other} plan={kavya.plan} facts={kavya.facts} onRunWith={noop} />)
      expect(page, other.kind).not.toContain('This sign-in')
      expect(page).toBe(html(<PeekPage target={other} plan={kavya.plan} />))
    }
  })

  it('the panel passes the sign-in through to a zone’s page, and never shows Save or Delete', () => {
    const panel = (extra: { facts?: SignInFacts | null; onRunWith?: RunWith }) =>
      html(<InspectPanel target={ZONE} plan={kavya.plan} reduced wide={false} onToggleWidth={noop} onClose={noop} onEdit={noop} {...extra} />)
    const withIt = panel({ facts: kavya.facts, onRunWith: noop })
    expect(withIt).toMatch(/<div class="bb__inspbody insp__body"><section class="insp__block" aria-label="This sign-in">/)
    expect(panel({})).not.toContain('This sign-in')
    expect(panel({ facts: kavya.facts })).not.toContain('This sign-in')
    expect(withIt).not.toMatch(/>\s*(Save|Delete)\s*</)
    expect(panelSrc).not.toMatch(/>\s*(Save|Delete)\s*</)
  })

  it('a preview in place: the word grey with the kit Preview badge, and only the rows it changes grey', () => {
    expect(html(<CheckVerdict word="Inside" />)).toMatch(/^<span class="chk-verdict is-positive"><svg[^>]*class="lucide[^"]*\bchk-verdict__icon\b[^"]*"[\s\S]*?<\/svg><span class="chk-verdict__word">Inside<\/span><\/span>/)
    expect(html(<CheckVerdict word="Outside" preview />)).toMatch(
      /^<span class="chk-verdict is-neutral is-preview"><svg[\s\S]*?<\/svg><span class="chk-verdict__word">Outside<\/span> <span class="bx-badge bx-badge--neutral[^"]*"><span class="bx-badge__label"[^>]*>Preview<\/span><\/span><\/span>/,
    )
    /* Can't tell is the grey words, never a badge, and says what would settle it. */
    expect(html(<CheckVerdict word="Can't tell" missing={['location', 'location.city']} />)).toMatch(/<span class="bx-canttell"><span class="bx-canttell__word">Can&#x27;t tell<\/span><\/span><span class="chk-verdict__needs">· needs place<\/span><\/span>/)
    const was = [
      { id: 'network', label: 'Network', word: 'Inside' },
      { id: 'location', label: 'Location', word: 'Inside · Pune range' },
    ]
    const rows = html(<CheckRows rows={was} next={[was[0], { id: 'location', label: 'Location', word: 'Outside' }]} />)
    expect(rows).toContain('<dt>Network</dt><dd>Inside</dd>')
    expect(rows).toContain('<dt>Location</dt><dd class="is-preview">Outside</dd>')
  })

  it('what decided: a verdict can be drawn in another tone, a row can be the deciding one or context, and Not read is quiet words', () => {
    /* A Passes beside an answer its score gave is context: neutral, the same word and icon. */
    expect(html(<CheckVerdict word="Passes" tone="neutral" />)).toMatch(/^<span class="chk-verdict is-neutral"><svg[\s\S]*?<\/svg><span class="chk-verdict__word">Passes<\/span><\/span>$/)
    expect(html(<CheckVerdict word="Passes" />)).toMatch(/^<span class="chk-verdict is-positive">/)
    const rows = html(
      <CheckRows
        rows={[
          { id: 'deny', label: 'Deny list', word: 'On it', tone: 'deny' },
          { id: 'network', label: 'Network', word: 'Inside', tone: 'quiet' },
          { id: 'readBy', label: 'Read by', word: 'HRMS access from corporate offices · Rule 1' },
        ]}
      />,
    )
    expect(rows).toContain('<div class="insp__fact is-deny"><dt>Deny list</dt><dd>On it</dd></div>')
    expect(rows).toContain('<div class="insp__fact is-quiet"><dt>Network</dt><dd>Inside</dd></div>')
    expect(rows).toContain('<div class="insp__fact"><dt>Read by</dt>')
    expect(html(<NotRead />)).toBe('<span class="chk-notread">Not read</span>')
  })

  it('moving the marker or trying a device previews in place and runs nothing; only the Run press runs', () => {
    const onRunWith = vi.fn<RunWith>()
    html(<PeekPage target={ZONE} plan={kavya.plan} facts={kavya.facts} onRunWith={onRunWith} />)
    const track = seen.tracks.at(-1)!
    track.onPreview(30)
    track.onBack?.()
    expect(onRunWith).not.toHaveBeenCalled()
    track.onRun(30)
    expect(onRunWith).toHaveBeenCalledTimes(1)
    expect(onRunWith).toHaveBeenCalledWith({ place: { kind: 'distance', zoneId: 'corp-offices', rangeIndex: 0, km: 30 } }, 'place')

    const onDevice = vi.fn<RunWith>()
    html(<PeekPage target={COMPLIANT} plan={devon.plan} facts={devon.facts} onRunWith={onDevice} />)
    seen.pickers.find((p) => p.label === 'Try a device')!.onChange('android-14')
    expect(onDevice).not.toHaveBeenCalled()
  })

  it('a preview stays with its page and its run: another page, or a new run, starts the block afresh', () => {
    /* React keeps a block's preview (the moved marker, the tried device) while its key holds, and drops it when the
       key changes. */
    const keyOf = (target: PeekTarget, facts: SignInFacts) => ThisSignIn({ target, facts, onRunWith: noop })?.key ?? null
    const zone = keyOf(ZONE, kavya.facts)
    expect(zone).not.toBeNull()
    /* A fresh copy of the same run keeps it. */
    expect(keyOf(ZONE, structuredClone(kavya.facts))).toBe(zone)
    /* Another zone's page, or the same page after another run, does not. */
    expect(keyOf({ kind: 'zone', id: 'india' }, kavya.facts)).not.toBe(zone)
    expect(keyOf(ZONE, devon.facts)).not.toBe(zone)
    const device = keyOf(COMPLIANT, devon.facts)
    expect(keyOf({ kind: 'device', id: 'fp-corp-devices' }, devon.facts)).not.toBe(device)
    expect(keyOf(COMPLIANT, kavya.facts)).not.toBe(device)
  })

  it('in every view of WP5, the sign-in runs only from a Run press: never from a preview, a pick or a move', () => {
    for (const [name, src] of [
      ['ThisSignIn', thisSrc],
      ['ZonesView', zonesSrc],
      ['DevicesView', devicesSrc],
    ] as const) {
      /* The code alone: comments blanked to the same length, so positions hold. */
      const code = src.replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length)).replace(/\/\/[^\n]*/g, (c) => ' '.repeat(c.length))
      const presses = [...spansOf(code, 'onRun'), ...spansOf(code, 'onClick')]
      const helper = /const run = onRunWith\s*\?[\s\S]*?:\s*undefined/.exec(code)
      const calls = [...code.matchAll(/\b(?:onRunWith|run)(?:\?\.)?\(/g)].map((m) => m.index)
      expect(calls.length, name).toBeGreaterThan(0)
      for (const at of calls) {
        const inHelper = helper !== null && at >= helper.index && at < helper.index + helper[0].length
        expect(inHelper || presses.some(([a, b]) => at > a && at < b), `${name}: ${code.slice(at, at + 40)}`).toBe(true)
      }
      /* A press that runs is a Run press: its words are a RUN… constant. */
      for (const [a, b] of spansOf(code, 'onClick')) {
        if (/\b(?:onRunWith|run)(?:\?\.)?\(/.test(code.slice(a, b))) expect(code.slice(b, b + 120), name).toMatch(/\{RUN[A-Z_]*\}/)
      }
      /* Previews, picks, moves and Back reach neither the helper nor onRunWith. */
      for (const prop of ['onPreview', 'onChange', 'onToggle', 'onBack', 'onMove']) {
        for (const [a, b] of spansOf(code, prop)) expect(code.slice(a, b), `${name} ${prop}`).not.toMatch(/\b(?:onRunWith|run)(?:\?\.)?\(/)
      }
    }
  })

  it('off the Design line (checkPhases off), no block, even with the sign-in handed in', async () => {
    vi.resetModules()
    vi.doMock('../check-phase', async (o) => ({ ...(await o<typeof import('../check-phase')>()), CHECK_PHASES: false }))
    const { PeekPage: Page } = await import('../PeekViews')
    const { BrandProvider: Brand } = await import('../../../store')
    const out = renderToStaticMarkup(
      <Brand>
        <Page target={ZONE} plan={kavya.plan} facts={kavya.facts} onRunWith={noop} />
      </Brand>,
    )
    expect(out).toContain('<section class="insp__hero"')
    expect(out).not.toContain('This sign-in')
    vi.doUnmock('../check-phase')
  })
})

/** Each `prop={…}` in a source, as the positions of its braces. */
function spansOf(code: string, prop: string): [number, number][] {
  const out: [number, number][] = []
  for (const m of code.matchAll(new RegExp(`\\b${prop}=\\{`, 'g'))) {
    const open = m.index + m[0].length - 1
    let depth = 0
    for (let i = open; i < code.length; i++) {
      if (code[i] === '{') depth++
      else if (code[i] === '}' && --depth === 0) {
        out.push([open, i])
        break
      }
    }
  }
  return out
}
