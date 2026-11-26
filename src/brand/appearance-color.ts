/* -----------------------------------------------------------------------------
   The colour maths behind Settings → Appearance's themes (appearance.ts). Pure: no DOM, no storage.

   Every theme is generated from one seed in OKLCH, the perceptual space, so a ramp keeps its hue end to end and its
   steps are even to the eye; the values come out as hex, the console's own notation. Contrast is measured, never
   assumed: every solid step is pushed darker (or lighter, in dark) until it clears 4.5:1 on the ground it is drawn on.

   The themes sit where they go with the brand orange (#EB5424, OKLCH hue about 37°): its complement and the blues on
   either side of it (about 190°–268°), and the warm and cool neutrals. Hues the console already gives a meaning to are
   reserved, at least 15° either side (one colour, one meaning): Allow, Allow with 2FA, Deny, the warning amber, the
   brand itself and the category pills. A custom accent can never land on one of them.
   -------------------------------------------------------------------------- */

export interface Oklch {
  l: number
  c: number
  h: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

function hexToRgb(hex: string): [number, number, number] {
  const n = hex.replace('#', '')
  const full = n.length === 3 ? [...n].map((ch) => ch + ch).join('') : n
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as [number, number, number]
}

/** OKLCH of a hex colour (Björn Ottosson's OKLab). */
export function hexToOklch(hex: string): Oklch {
  const [r, g, b] = hexToRgb(hex).map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: L, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 }
}

/** Linear sRGB of an OKLCH colour, possibly outside 0–1. */
function oklchToLinear({ l: L, c, h }: Oklch): [number, number, number] {
  const A = c * Math.cos((h * Math.PI) / 180)
  const B = c * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const inGamut = (rgb: number[]) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4)

/** The colour as hex, its chroma lowered until it fits sRGB: the hue and lightness hold, the vividness gives. */
export function oklchToHex(color: Oklch): string {
  let lo = 0
  let hi = color.c
  let rgb = oklchToLinear(color)
  if (!inGamut(rgb)) {
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (inGamut(oklchToLinear({ ...color, c: mid }))) lo = mid
      else hi = mid
    }
    rgb = oklchToLinear({ ...color, c: lo })
  }
  return `#${rgb
    .map((v) => Math.round(clamp01(toGamma(clamp01(v))) * 255).toString(16).padStart(2, '0'))
    .join('')}`
}

/** WCAG 2 relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio between two opaque colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** `rgb(r g b / alpha)`: a wash of a solid, for the dark grounds. */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex).map((v) => Math.round(v * 255))
  return `rgb(${r} ${g} ${b} / ${alpha})`
}

/** Shortest distance between two hues, in degrees. */
export const hueDistance = (a: number, b: number) => {
  const d = Math.abs(((a - b) % 360) + 360) % 360
  return Math.min(d, 360 - d)
}

/* ---- The grounds a theme is measured against ------------------------------------------------------------------------ */

/** The grounds an accent is drawn on: the light panel and its inset grey, Ash's lifted inset, the console's dark card
    (dark-theme.css, the night board's) and Onyx's black card. */
export const GROUNDS = { light: '#ffffff', lightInset: '#f1f3f5', ash: '#252c36', dark: '#0e1219', onyx: '#0b0c0f' } as const

/** Moves the lightness until `hex` clears `ratio` on every ground: darker on light grounds, lighter on dark ones. */
function clear(color: Oklch, grounds: string[], ratio: number, dir: 1 | -1): Oklch {
  let at = color
  for (let i = 0; i < 60 && grounds.some((g) => contrast(oklchToHex(at), g) < ratio); i++) at = { ...at, l: clamp01(at.l + dir * 0.01) }
  return at
}

/* ---- Reserved hues ------------------------------------------------------------------------------------------------- */

/** Hue on either side of a meaning colour that an accent may not take (one colour, one meaning). */
export const RESERVED_SPAN = 15

/** The colours the console already gives a meaning to (tokens.css, rebrand.css), what each means, and how far either
    side is kept free: at least 15°, and more where the hues between two of them would read as one of them. The warm
    arc from Deny round to the warning amber is all reds, oranges and golds, and selection is never orange (owner,
    26 Nov 2026: a gold accent beside the orange button read as a second orange; "only those colors which go well with
    the orange"). What stays free is the orange's complement, petrol round to blue. */
export const RESERVED: { name: string; hex: string; span: number }[] = [
  { name: 'the brand orange', hex: '#eb5424', span: 30 },
  { name: 'Deny', hex: '#dc3545', span: 30 },
  { name: 'Deny', hex: '#d01243', span: 30 },
  { name: 'Warning', hex: '#e0a800', span: 25 },
  { name: 'Category', hex: '#6b9c14', span: 20 },
  { name: 'Allow', hex: '#198754', span: RESERVED_SPAN },
  { name: 'Allow with 2FA', hex: '#0f7a65', span: RESERVED_SPAN },
  { name: 'Category', hex: '#6d4ae0', span: 20 },
  { name: 'Category', hex: '#b52aa8', span: 25 },
]

const RESERVED_HUES = RESERVED.map((r) => ({ name: r.name, h: hexToOklch(r.hex).h, span: r.span }))

/** What a hue would be mistaken for, or null when it is free. */
export function reservedBy(hue: number): string | null {
  return RESERVED_HUES.find((r) => hueDistance(r.h, hue) < r.span)?.name ?? null
}

/** The widest run of free hues, in whole degrees: where a custom accent can be. */
export const FREE_BAND: { from: number; to: number } = (() => {
  let best = { from: 0, to: -1 }
  let start: number | null = null
  for (let i = 0; i <= 720; i++) {
    const free = !reservedBy(i % 360)
    if (free && start === null) start = i
    if ((!free || i === 720) && start !== null) {
      if (i - 1 - start > best.to - best.from) best = { from: start, to: i - 1 }
      start = null
    }
  }
  return { from: best.from % 360, to: best.to % 360 }
})()

/** The free hue nearest to `hue` (itself when free). */
export function nearestFreeHue(hue: number): number {
  const h = ((Math.round(hue) % 360) + 360) % 360
  for (let d = 0; d <= 180; d++) {
    for (const t of [h + d, h - d]) {
      const c = ((t % 360) + 360) % 360
      if (!reservedBy(c)) return c
    }
  }
  return h
}

/* ---- Theme parts --------------------------------------------------------------------------------------------------- */

export type AccentId = 'console' | 'navy' | 'denim' | 'petrol' | 'slate' | 'graphite' | 'custom'
export type BaseId = 'console' | 'warm' | 'tinted'
export type SidebarId = 'console' | 'deep' | 'accent' | 'light'

/** Each accent's seed: hue and chroma in OKLCH, and the lightness its solid starts from. Console is the console's own
    blue and is never generated: choosing it changes nothing. */
export const ACCENT_SEEDS: Record<Exclude<AccentId, 'console' | 'custom'>, Oklch> = {
  /* Orange's classic partner: a deep, quiet blue. */
  navy: { l: 0.42, c: 0.11, h: 262 },
  /* The dusty blue of the builder's inherit card (tokens.css `--_denim-600`). */
  denim: { l: 0.49, c: 0.075, h: 258 },
  /* Orange's complement, a blue-green kept clear of Allow with 2FA. */
  petrol: { l: 0.5, c: 0.085, h: 222 },
  /* The console's first selection ramp: cool grey. */
  slate: { l: 0.45, c: 0.025, h: 250 },
  /* Warm ink, for a neutral console. */
  graphite: { l: 0.33, c: 0.012, h: 60 },
}

/** A custom accent's seed: a free hue, and an intensity from 40 (muted, near slate) to 100 (vivid, never neon). */
export const customSeed = (hue: number, intensity = 70): Oklch => ({
  l: 0.52,
  c: 0.05 + (0.11 * (Math.min(100, Math.max(40, intensity)) - 40)) / 60,
  h: nearestFreeHue(hue),
})

export type ThemeVars = Record<string, string>

/** Selection, focus, links and the info tone, in light and in dark, from one seed. */
export function accentVars(seed: Oklch): ThemeVars {
  const solid = clear(seed, [GROUNDS.light, GROUNDS.lightInset], 4.6, -1)
  const at = (dl: number, dc = 1): string => oklchToHex({ ...solid, l: clamp01(solid.l + dl), c: solid.c * dc })
  const strong = clear({ ...solid, l: solid.l - 0.08 }, [oklchToHex({ ...solid, l: 0.965, c: Math.min(solid.c * 0.2, 0.025) })], 4.6, -1)
  const night = clear({ ...solid, l: 0.74, c: solid.c * 0.8 }, [GROUNDS.ash, GROUNDS.dark, GROUNDS.onyx], 4.6, 1)
  const nightHex = oklchToHex(night)
  const n = (dl: number): string => oklchToHex({ ...night, l: clamp01(night.l + dl) })
  return {
    '--ap-a': oklchToHex(solid),
    '--ap-a-hover': at(-0.05),
    '--ap-a-strong': oklchToHex(strong),
    '--ap-a-soft': oklchToHex({ ...solid, l: 0.965, c: Math.min(solid.c * 0.2, 0.025) }),
    '--ap-a-soft-hover': oklchToHex({ ...solid, l: 0.935, c: Math.min(solid.c * 0.3, 0.04) }),
    '--ap-a-line': oklchToHex({ ...solid, l: 0.85, c: solid.c * 0.45 }),
    '--ap-a-ring': at(0.06),
    '--ap-a-halo': withAlpha(at(0.06), 0.22),
    '--ap-a-field': oklchToHex({ ...solid, l: 0.74, c: solid.c * 0.6 }),
    '--ap-a-dot': at(0.08),
    '--ap-ad': nightHex,
    '--ap-ad-hover': n(0.06),
    '--ap-ad-strong': n(0.13),
    '--ap-ad-soft': withAlpha(nightHex, 0.16),
    '--ap-ad-soft-hover': withAlpha(nightHex, 0.24),
    '--ap-ad-line': withAlpha(nightHex, 0.42),
    '--ap-ad-halo': withAlpha(nightHex, 0.28),
    '--ap-ad-wash': withAlpha(nightHex, 0.12),
    '--ap-ad-edge': withAlpha(nightHex, 0.32),
  }
}

/** The light greys a breath towards a hue: the console's own lightness steps, warm or tinted. */
export function baseVars(base: Exclude<BaseId, 'console'>, accentHue: number): ThemeVars {
  const h = base === 'warm' ? 70 : accentHue
  const k = base === 'warm' ? 1 : 1.25
  const g = (l: number, c: number) => oklchToHex({ l, c: c * k, h })
  return {
    '--ap-s-sunken': g(0.983, 0.004),
    '--ap-s-inset': g(0.962, 0.007),
    '--ap-s-hover': g(0.968, 0.006),
    '--ap-s-press': g(0.942, 0.009),
    '--ap-s-line': g(0.94, 0.008),
    '--ap-s-edge': g(0.905, 0.01),
    '--ap-s-strong': g(0.85, 0.012),
  }
}

/** The rail, in light and in dark: deep near-black, or a deep shade of the accent. */
export function sidebarVars(sidebar: 'deep' | 'accent', seed: Oklch | null, baseHue: number | null): ThemeVars {
  const h = sidebar === 'accent' && seed ? seed.h : (baseHue ?? 255)
  const c = sidebar === 'accent' && seed ? Math.min(seed.c * 0.45, 0.055) : 0.01
  const r = (l: number, cc = c) => oklchToHex({ l, c: cc, h })
  return sidebar === 'accent'
    ? { '--ap-r': r(0.27), '--ap-r-deep': r(0.23), '--ap-r-raised': r(0.34), '--ap-rd': r(0.2), '--ap-rd-raised': r(0.27) }
    : { '--ap-r': r(0.2), '--ap-r-deep': r(0.17), '--ap-r-raised': r(0.28), '--ap-rd': r(0.13), '--ap-rd-raised': r(0.21) }
}
