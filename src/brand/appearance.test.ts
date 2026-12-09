/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

import {
  APPEARANCE,
  ATTRS,
  DEFAULT_APPEARANCE,
  OFFERED_MODES,
  THEMES,
  TAB_FIELDS,
  APPEARANCE_TABS,
  htmlAttributes,
  modeForSwitch,
  parseAppearance,
  parseHue,
  parseIntensity,
  parseSaturation,
  parseTextSize,
  parseVolume,
  parseZone,
  readAppearance,
  resetTab,
  resolveTheme,
  startScreen,
  tabAtDefault,
  themeOf,
  themeVars,
  toastMs,
  withMode,
  type Appearance,
} from './appearance'
import {
  ACCENT_SEEDS,
  FREE_BAND,
  GROUNDS,
  RESERVED,
  RESERVED_SPAN,
  accentVars,
  contrast,
  customSeed,
  hexToOklch,
  hueDistance,
  nearestFreeHue,
  oklchToHex,
  reservedBy,
} from './appearance-color'
import { ROLLOUT } from './rollout'
import appearanceCss from './appearance.css?raw'
import mainSrc from '../main.tsx?raw'

const all = (patch: Partial<Appearance> = {}): Appearance => ({ ...DEFAULT_APPEARANCE, ...patch })
const SYSTEM = { dark: false, moreContrast: false }

describe('reading the stored appearance', () => {
  it('reads every field back from the JSON it was stored as', () => {
    const stored: Appearance = {
      mode: 'onyx',
      dark: 'onyx',
      accent: 'custom',
      hue: 230,
      intensity: 90,
      base: 'warm',
      sidebar: 'light',
      density: 'compact',
      text: 17,
      font: 'readable',
      rows: 'stripes',
      status: 'cvd',
      contrast: 'system',
      motion: 'reduce',
      focus: 'bold',
      spacing: 'wide',
      underline: true,
      saturation: 40,
      toasts: 'sticky',
      start: 'last',
      railCollapsed: true,
      dashRefresh: '5m',
      pageSize: 50,
      libView: 'card',
      times: 'exact',
      volume: 40,
      soundConfirm: false,
      soundSaves: true,
      soundChecks: false,
      soundSwitches: true,
      timeZone: 'Europe/London',
      clock: '12',
      dateFormat: 'iso',
      weekStart: 'sun',
    }
    expect(parseAppearance(JSON.stringify(stored))).toEqual(stored)
    expect(parseAppearance(stored)).toEqual(stored)
  })

  it('gives every field its default when there is nothing, or junk, to read', () => {
    for (const raw of [null, undefined, '', 'not json', '[1,2]', '"dark"', 42, '{}', []]) {
      expect(parseAppearance(raw), String(raw)).toEqual(DEFAULT_APPEARANCE)
    }
  })

  it('keeps the good fields when one is bad', () => {
    const a = parseAppearance(JSON.stringify({ mode: 'dark', accent: 'neon', density: 'cozy', text: 'huge', underline: 'yes', railCollapsed: 1 }))
    expect(a.mode).toBe('dark')
    expect(a.accent).toBe('console')
    expect(a.density).toBe('default')
    expect(a.text).toBe(14)
    /* Only `true` turns a switch on, as `parseTheme` only turns dark on for 'dark'. */
    expect(a.underline).toBe(false)
    expect(a.railCollapsed).toBe(false)
  })

  it('takes the theme the top bar set before, until a mode is stored', () => {
    expect(parseAppearance(null, 'dark').mode).toBe('dark')
    expect(parseAppearance('{"accent":"navy"}', 'dark')).toEqual(all({ mode: 'dark', accent: 'navy' }))
    expect(parseAppearance('{"mode":"light"}', 'dark').mode).toBe('light')
  })

  it('remembers Ash or Onyx as the dark to go back to when only the mode says so', () => {
    expect(parseAppearance('{"mode":"onyx"}').dark).toBe('onyx')
    expect(parseAppearance('{"mode":"ash"}').dark).toBe('ash')
    expect(parseAppearance('{"mode":"light"}').dark).toBe('dark')
    expect(parseAppearance('{"mode":"light","dark":"onyx"}').dark).toBe('onyx')
  })

  it('falls back to the defaults where there is no storage to read', () => {
    expect(readAppearance()).toEqual(DEFAULT_APPEARANCE)
  })
})

describe('the dashboard, tables, sounds and region choices', () => {
  it('falls back field by field', () => {
    const a = parseAppearance(JSON.stringify({ pageSize: 30, libView: 'grid', timeZone: 'Mars/Olympus', clock: '48', volume: 'loud', dashRefresh: '10s' }))
    expect(a.pageSize).toBe(10)
    expect(a.libView).toBe('list')
    expect(a.timeZone).toBe('tenant')
    expect(a.clock).toBe('24')
    expect(a.volume).toBe(100)
    expect(a.dashRefresh).toBe('off')
  })

  it('keeps a kind of sound on unless it was stored off', () => {
    const a = parseAppearance(JSON.stringify({ soundSaves: false, soundChecks: 'no' }))
    expect([a.soundConfirm, a.soundSaves, a.soundChecks, a.soundSwitches]).toEqual([true, false, true, true])
  })

  it('reads the zones on offer, the tenant and this computer', () => {
    expect(parseZone('browser')).toBe('browser')
    expect(parseZone('Asia/Tokyo')).toBe('Asia/Tokyo')
    expect(parseZone('Etc/GMT+3')).toBe('tenant')
  })

  it('clamps the volume to 0–100 in tens', () => {
    expect([0, 100, 44, -5, 130, '60'].map(parseVolume)).toEqual([0, 100, 40, 0, 100, 60])
  })
})

describe('numbers from a slider or storage', () => {
  it('clamps saturation to 0–100 in tens, and reads anything else as full', () => {
    expect([100, 0, 44, 45, -20, 180, '70'].map(parseSaturation)).toEqual([100, 0, 40, 50, 0, 100, 70])
    for (const v of [null, undefined, '', ' ', 'grey', Number.NaN, {}]) expect(parseSaturation(v), String(v)).toBe(100)
  })

  it('clamps the text size to 13–18px, and keeps the 12px floor below it', () => {
    expect([13, 18, 12, 30, 15.4, '16'].map(parseTextSize)).toEqual([13, 18, 13, 18, 15, 16])
    expect(parseTextSize('big')).toBe(14)
  })

  it('never lets a custom hue sit on a meaning colour', () => {
    for (let h = 0; h < 360; h += 1) expect(reservedBy(parseHue(h)), `hue ${h}`).toBeNull()
    expect(parseHue(222)).toBe(222)
  })
})

describe('the attributes on <html>', () => {
  it('sets nothing for the defaults, so a default console is the console as it was', () => {
    const attrs = htmlAttributes(DEFAULT_APPEARANCE, SYSTEM)
    expect(Object.keys(attrs).sort()).toEqual([...ATTRS].sort())
    expect(Object.values(attrs).every((v) => v === null)).toBe(true)
    expect(themeVars(DEFAULT_APPEARANCE)).toEqual({})
  })

  it('names every choice that is not the default', () => {
    expect(
      htmlAttributes(
        all({
          mode: 'onyx',
          accent: 'petrol',
          base: 'tinted',
          sidebar: 'accent',
          density: 'spacious',
          text: 16,
          font: 'system',
          rows: 'stripes',
          status: 'cvd',
          contrast: 'more',
          motion: 'reduce',
          focus: 'bold',
          spacing: 'wide',
          saturation: 30,
          underline: true,
        }),
        SYSTEM,
      ),
    ).toEqual({
      'data-tone': 'onyx',
      'data-accent': 'petrol',
      'data-base': 'tinted',
      'data-sidebar': 'accent',
      'data-density': 'spacious',
      'data-text': '16',
      'data-font': 'system',
      'data-rows': 'stripes',
      'data-status': 'cvd',
      'data-contrast': 'more',
      'data-motion': 'reduce',
      'data-focus': 'bold',
      'data-spacing': 'wide',
      'data-links': 'underline',
      'data-saturation': '30',
    })
  })

  it('follows the computer for contrast only on Sync with computer', () => {
    expect(htmlAttributes(all({ contrast: 'system' }), { dark: false, moreContrast: true })['data-contrast']).toBe('more')
    expect(htmlAttributes(all({ contrast: 'system' }), SYSTEM)['data-contrast']).toBeNull()
    expect(htmlAttributes(all({ contrast: 'standard' }), { dark: false, moreContrast: true })['data-contrast']).toBeNull()
  })

  it('marks Ash and Onyx only for their own modes, never Dark or Sync with computer at night', () => {
    expect(htmlAttributes(all({ mode: 'onyx' }), SYSTEM)['data-tone']).toBe('onyx')
    expect(htmlAttributes(all({ mode: 'ash' }), SYSTEM)['data-tone']).toBe('ash')
    expect(htmlAttributes(all({ mode: 'dark' }), SYSTEM)['data-tone']).toBeNull()
    expect(htmlAttributes(all({ mode: 'dark', dark: 'onyx' }), SYSTEM)['data-tone']).toBeNull()
    expect(htmlAttributes(all({ mode: 'system', dark: 'onyx' }), { dark: true, moreContrast: false })['data-tone']).toBeNull()
  })

  it('has a stylesheet value for every text size and saturation step it can name', () => {
    for (let t = 13; t <= 18; t++) {
      const v = htmlAttributes(all({ text: t }), SYSTEM)['data-text']
      if (v) expect(appearanceCss).toContain(`:root[data-text='${v}'] { --ap-fs: ${v}px; }`)
    }
    for (let s = 0; s < 100; s += 10) {
      expect(htmlAttributes(all({ saturation: s }), SYSTEM)['data-saturation']).toBe(String(s))
      expect(appearanceCss).toContain(`:root[data-saturation='${s}'] { --ap-saturation: `)
    }
  })
})

describe('themes made for the orange', () => {
  const orange = hexToOklch('#eb5424').h

  it('keeps every coloured accent off the hues the console gives a meaning to', () => {
    /* Graphite and Slate are greys (chroma under 0.03): a hue there is not a colour anyone reads. */
    for (const [id, seed] of Object.entries(ACCENT_SEEDS).filter(([, s]) => s.c >= 0.03)) {
      expect(reservedBy(seed.h), id).toBeNull()
      for (const r of RESERVED) expect(hueDistance(seed.h, hexToOklch(r.hex).h), `${id} vs ${r.name}`).toBeGreaterThanOrEqual(r.span)
    }
    expect(hueDistance(nearestFreeHue(orange), orange)).toBeGreaterThanOrEqual(RESERVED_SPAN)
  })

  it('leaves a custom accent only the orange’s complement, petrol round to blue', () => {
    /* A gold accent beside the orange button read as a second orange (owner, 26 Nov 2026): "only those colors which go
       well with the orange". */
    expect(FREE_BAND.from).toBeGreaterThanOrEqual(185)
    expect(FREE_BAND.to).toBeLessThanOrEqual(275)
    expect(hueDistance((FREE_BAND.from + FREE_BAND.to) / 2, orange + 180)).toBeLessThan(25)
    for (let h = 0; h < 360; h++) if (h < FREE_BAND.from || h > FREE_BAND.to) expect(reservedBy(h), `hue ${h}`).not.toBeNull()
    for (const h of [0, 60, 120, 300]) {
      const free = nearestFreeHue(h)
      expect(free >= FREE_BAND.from && free <= FREE_BAND.to, `${h} → ${free}`).toBe(true)
    }
  })

  it('reads intensity from muted to vivid, and clamps it', () => {
    expect(customSeed(220, 40).c).toBeLessThan(customSeed(220, 100).c)
    expect(customSeed(220, 10).c).toBe(customSeed(220, 40).c)
    expect([40, 100, 65, 30, 'x'].map(parseIntensity)).toEqual([40, 100, 70, 40, 70])
  })

  it('measures every accent at 4.5:1 or more where it is drawn, in light and all three darks', () => {
    const seeds = [...Object.values(ACCENT_SEEDS), ...[200, 230, 260, 300, 0, 100].map(customSeed)]
    for (const seed of seeds) {
      const v = accentVars(seed)
      const label = `hue ${seed.h.toFixed(0)}`
      expect(contrast(v['--ap-a'], GROUNDS.light), `${label} solid on white`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(v['--ap-a'], GROUNDS.lightInset), `${label} solid on the inset grey`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(v['--ap-a-strong'], v['--ap-a-soft']), `${label} words on its wash`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(v['--ap-ad'], GROUNDS.ash), `${label} on Ash`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(v['--ap-ad'], GROUNDS.dark), `${label} on the dark panel`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(v['--ap-ad'], GROUNDS.onyx), `${label} on Onyx`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the rail readable and the orange edge visible on every generated rail', () => {
    for (const t of THEMES) {
      const rail = themeVars({ ...t, hue: 0 })['--ap-r']
      if (!rail) continue
      expect(contrast('#ffffff', rail), `${t.id} rail words`).toBeGreaterThanOrEqual(4.5)
      expect(contrast('#eb5424', rail), `${t.id} orange edge`).toBeGreaterThanOrEqual(3)
    }
  })

  it('names the theme its three parts make, and none for a mix', () => {
    for (const t of THEMES) expect(themeOf(t)).toBe(t.id)
    expect(themeOf({ accent: 'navy', base: 'warm', sidebar: 'light' })).toBeNull()
  })

  it('round-trips colours through OKLCH', () => {
    for (const hex of ['#eb5424', '#0d6efd', '#1e2c38', '#ffffff', '#000000']) expect(oklchToHex(hexToOklch(hex))).toBe(hex)
  })
})

describe('modes and the top bar switch', () => {
  it('follows the mode, and the computer for Sync with computer', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('onyx', false)).toBe('dark')
    expect(resolveTheme('ash', false)).toBe('dark')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('sends the switch back to the dark picked last', () => {
    expect(modeForSwitch('light', all({ mode: 'onyx', dark: 'onyx' }))).toBe('light')
    expect(modeForSwitch('dark', all({ mode: 'light', dark: 'onyx' }))).toBe('onyx')
    expect(modeForSwitch('dark', all({ mode: 'light', dark: 'dark' }))).toBe('dark')
    expect(modeForSwitch('dark', all({ mode: 'light', dark: 'ash' }))).toBe('ash')
  })

  it('offers only Light where the console cannot be dark, as on a line without the dark sweep', () => {
    /* No line is signed in during this run, so theme-mode.ts `CAN_BE_DARK` is false. */
    expect(OFFERED_MODES).toEqual(['light'])
  })

  it('remembers a dark when one is picked, and keeps it through Light and Sync with computer', () => {
    expect(withMode(all({ dark: 'dark' }), 'onyx').dark).toBe('onyx')
    expect(withMode(all({ dark: 'onyx' }), 'dark').dark).toBe('dark')
    expect(withMode(all({ dark: 'onyx' }), 'light')).toEqual(all({ mode: 'light', dark: 'onyx' }))
    expect(withMode(all({ dark: 'onyx' }), 'system').dark).toBe('onyx')
  })
})

describe('the tabs and their resets', () => {
  it('gives every choice to exactly one tab', () => {
    const fields = APPEARANCE_TABS.flatMap((t) => [...TAB_FIELDS[t]])
    expect(new Set(fields).size).toBe(fields.length)
    expect([...fields, 'dark'].sort()).toEqual(Object.keys(DEFAULT_APPEARANCE).sort())
  })

  it('resets one tab and leaves the others', () => {
    const mixed = all({ accent: 'navy', density: 'compact', status: 'cvd', start: 'home', dark: 'onyx' })
    const back = resetTab(mixed, 'theme')
    expect(back).toEqual(all({ density: 'compact', status: 'cvd', start: 'home', dark: 'onyx' }))
    expect(tabAtDefault(back, 'theme')).toBe(true)
    expect(tabAtDefault(back, 'display')).toBe(false)
  })

  it('does not count a custom hue that is not in use', () => {
    expect(tabAtDefault(all({ hue: 300 }), 'theme')).toBe(true)
    expect(tabAtDefault(all({ accent: 'custom', hue: 300 }), 'theme')).toBe(false)
  })
})

describe('where the choices act', () => {
  it('keeps toasts up twice as long, or until closed', () => {
    expect(toastMs(3200, 'standard')).toBe(3200)
    expect(toastMs(3200, 'longer')).toBe(6400)
    expect(toastMs(6000, 'sticky')).toBeGreaterThanOrEqual(3_600_000)
  })

  it('opens on the policies where no line is signed in, as in this test run', () => {
    expect(APPEARANCE).toBe(false)
    expect(startScreen('policies')).toBe('policies')
  })
})

describe('rollout and load order', () => {
  it('ships to Design only', () => {
    expect(ROLLOUT.appearance).toEqual(['design', 'handoff', 'tester'])
  })

  it('loads its looks after the rebrand, every area partial and the console’s dark', () => {
    const at = (path: string) => mainSrc.indexOf(`import './brand/${path}'`)
    expect(at('dark-theme.css')).toBeGreaterThan(0)
    expect(at('appearance.css')).toBeGreaterThan(at('dark-theme.css'))
    expect(at('appearance.css')).toBeGreaterThan(at('rebrand.css'))
    expect(at('appearance.css')).toBeGreaterThan(at('rebrand/create.css'))
    expect(at('appearance.css')).toBeGreaterThan(at('console-theme.css'))
  })
})
