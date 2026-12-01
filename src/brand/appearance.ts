import { useSyncExternalStore } from 'react'
import { hasReducedMotionListener, initPrefersReducedMotion, prefersReducedMotion } from 'motion/react'

import { CAN_BE_DARK, readTheme, routeThemeSwitch, setBaseTheme, type Theme } from './theme-mode'
import { DEFAULT_KEYS, onOrganisationChange, orgDefaultsNow, type AdminDefaults, type DefaultKey } from './organisation'
import {
  ACCENT_SEEDS,
  accentVars,
  baseVars,
  customSeed,
  hexToOklch,
  nearestFreeHue,
  sidebarVars,
  type AccentId,
  type BaseId,
  type Oklch,
  type SidebarId,
  type ThemeVars,
} from './appearance-color'
import { proposedOnly } from './console/proposed-only'

export type { AccentId, BaseId, SidebarId } from './appearance-color'

/* -----------------------------------------------------------------------------
   Appearance: how the console looks and behaves for one admin, in this browser (owner, 26 Nov 2026: "add some theming
   for the whole admin product … just like Discord … a futuristic, customizable theming option", then "think functionally
   … a good sweep for the entire customization part"). The page is Preferences, screens/AppearancePage.tsx: Theme,
   Display, Accessibility, Home and navigation, Dashboard, Tables, Sounds, and Region and time (region-time.ts).

   Modelled on Discord's User Settings → Appearance and Accessibility, GitHub's theme and accessibility settings and
   Linear's generated themes (research: the session note `appearance-research-26-nov.md`).

   One object, stored whole under `idp.appearance`, painted on <html> before the first render:

     data-theme       light | dark       theme-mode.ts still owns it; every dark rule in the product keys off it
     data-tone        ash | onyx         a lifted dark and a black one, on data-theme="dark" (Dark is dark-theme.css)
     data-accent      navy | denim | petrol | slate | graphite | custom     (absent: the console's blue)
     data-base        warm | tinted      the light greys (absent: the console's)
     data-sidebar     deep | accent | light   (absent: the console's navy rail)
     data-density     compact | spacious
     data-text        13 | 15 | 16 | 17 | 18 (absent: 14px, the console's content size)
     data-font        system | readable
     data-rows        stripes
     data-status      cvd                Allow and 2FA in a blue a red-green colour-blind eye tells from Deny, and marks
     data-contrast    more
     data-motion      reduce
     data-focus       bold
     data-spacing     wide
     data-links       underline
     data-saturation  0 … 90

   A theme's colours are generated (appearance-color.ts) and set as `--ap-*` properties on <html>; appearance.css maps
   them onto the console's own tokens. Start page, toast timing and the sidebar's first state are read where they act.

   Design only (rollout.ts `appearance`). Elsewhere nothing is read, nothing is painted and everything works as before.
   -------------------------------------------------------------------------- */

export const APPEARANCE: boolean = proposedOnly('appearance')

export const APPEARANCE_KEY = 'idp.appearance'
const LAST_SCREEN_KEY = 'idp.lastScreen'

export type Mode = 'light' | 'ash' | 'dark' | 'onyx' | 'system'
/** The three darks, as Discord has them: Ash (lifted), Dark (the console's, dark-theme.css), Onyx (black). The top
    bar's switch goes back to whichever was picked last. */
export type DarkTone = 'ash' | 'dark' | 'onyx'
export type Density = 'compact' | 'default' | 'spacious'
export type FontId = 'console' | 'system' | 'readable'
export type Rows = 'lines' | 'stripes'
export type StatusColours = 'standard' | 'cvd'
export type ContrastPref = 'standard' | 'more' | 'system'
/** Sync with computer, or reduced whatever the computer says: the console never animates against a computer that asks it not to. */
export type MotionPref = 'system' | 'reduce'
export type FocusRing = 'standard' | 'bold'
export type Spacing = 'standard' | 'wide'
export type ToastTiming = 'standard' | 'longer' | 'sticky'
export type StartPage = 'policies' | 'home' | 'sign-in-activity' | 'last'
export type DashRefresh = 'off' | '1m' | '5m'
export type PageSize = 10 | 25 | 50 | 100
/** Where a library page (Zones, Device profiles, Risk profiles) opens; each page's own pick still wins once made. */
export type LibStart = 'list' | 'table' | 'card'
export type TimesIn = 'relative' | 'exact'
/** The tenant's zone (as the console shows times today), this computer's, or one picked. */
export type ZonePref = 'tenant' | 'browser' | (string & {})
export type Clock = '24' | '12'
export type DateFormat = 'medium' | 'dmy' | 'mdy' | 'iso'
export type WeekStart = 'mon' | 'sun'

export interface Appearance {
  mode: Mode
  dark: DarkTone
  accent: AccentId
  /** The custom accent's hue (OKLCH degrees) and intensity (40–100); used while `accent` is custom. */
  hue: number
  intensity: number
  base: BaseId
  sidebar: SidebarId
  density: Density
  /** Content size in px, 13–18. */
  text: number
  font: FontId
  rows: Rows
  status: StatusColours
  contrast: ContrastPref
  motion: MotionPref
  focus: FocusRing
  spacing: Spacing
  underline: boolean
  /** 0 to 100, in steps of `SATURATION_STEP`. */
  saturation: number
  toasts: ToastTiming
  start: StartPage
  railCollapsed: boolean
  /** Dashboard: how often the board reads its numbers again. */
  dashRefresh: DashRefresh
  /** Tables: rows per page every table starts at, the view library pages open in, and how times read. */
  pageSize: PageSize
  libView: LibStart
  times: TimesIn
  /** Sounds: the loudness (0–100) and which kinds play. Warnings and errors always play while sound is on. */
  volume: number
  soundConfirm: boolean
  soundSaves: boolean
  soundChecks: boolean
  soundSwitches: boolean
  /** Region and time: how times are shown. They never change what a policy stores. */
  timeZone: ZonePref
  clock: Clock
  dateFormat: DateFormat
  weekStart: WeekStart
}

export const MODES: readonly Mode[] = ['light', 'ash', 'dark', 'onyx', 'system']
/** The modes this line offers: the dark ones only where the console can be dark (theme-mode.ts `CAN_BE_DARK`: the top
    bar's theme switch and the dark sweep both show); elsewhere Light alone, and the page is light. */
export const OFFERED_MODES: readonly Mode[] = CAN_BE_DARK ? MODES : ['light']
export const DARK_TONES: readonly DarkTone[] = ['ash', 'dark', 'onyx']
export const ACCENTS: readonly AccentId[] = ['console', 'navy', 'denim', 'petrol', 'slate', 'graphite', 'custom']
export const BASES: readonly BaseId[] = ['console', 'warm', 'tinted']
export const SIDEBARS: readonly SidebarId[] = ['console', 'deep', 'accent', 'light']
export const DENSITIES: readonly Density[] = ['compact', 'default', 'spacious']
export const FONTS: readonly FontId[] = ['console', 'system', 'readable']
export const ROWS: readonly Rows[] = ['lines', 'stripes']
export const STATUS_COLOURS: readonly StatusColours[] = ['standard', 'cvd']
export const CONTRASTS: readonly ContrastPref[] = ['system', 'standard', 'more']
export const MOTION_PREFS: readonly MotionPref[] = ['system', 'reduce']
export const FOCUS_RINGS: readonly FocusRing[] = ['standard', 'bold']
export const SPACINGS: readonly Spacing[] = ['standard', 'wide']
export const TOAST_TIMINGS: readonly ToastTiming[] = ['standard', 'longer', 'sticky']
export const START_PAGES: readonly StartPage[] = ['policies', 'home', 'sign-in-activity', 'last']
export const DASH_REFRESHES: readonly DashRefresh[] = ['off', '1m', '5m']
export const PAGE_SIZE_CHOICES: readonly PageSize[] = [10, 25, 50, 100]
export const LIB_STARTS: readonly LibStart[] = ['list', 'table', 'card']
export const TIMES_IN: readonly TimesIn[] = ['relative', 'exact']
export const CLOCKS: readonly Clock[] = ['24', '12']
export const DATE_FORMATS: readonly DateFormat[] = ['medium', 'dmy', 'mdy', 'iso']
export const WEEK_STARTS: readonly WeekStart[] = ['mon', 'sun']
/** The zones on offer beside the tenant's and this computer's: one per region an admin is likely to work from. */
export const TIME_ZONES: readonly string[] = [
  'UTC',
  'America/Los_Angeles',
  'America/New_York',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
]
export const TEXT_MIN = 13
export const TEXT_MAX = 18
export const SATURATION_STEP = 10

/** The console as it is: every default changes nothing. */
export const DEFAULT_APPEARANCE: Appearance = {
  mode: 'light',
  dark: 'dark',
  accent: 'console',
  hue: 222,
  intensity: 70,
  base: 'console',
  sidebar: 'console',
  density: 'default',
  text: 14,
  font: 'console',
  rows: 'lines',
  status: 'standard',
  contrast: 'standard',
  motion: 'system',
  focus: 'standard',
  spacing: 'standard',
  underline: false,
  saturation: 100,
  toasts: 'standard',
  start: 'policies',
  railCollapsed: false,
  dashRefresh: 'off',
  pageSize: 10,
  libView: 'list',
  times: 'relative',
  volume: 100,
  soundConfirm: true,
  soundSaves: true,
  soundChecks: true,
  soundSwitches: true,
  timeZone: 'tenant',
  clock: '24',
  dateFormat: 'medium',
  weekStart: 'mon',
}

/* ---- Themes: an accent, a background and a sidebar, chosen together ------------------------------------------------- */

export type ThemeId = 'console' | 'navy' | 'petrol' | 'denim' | 'graphite' | 'paper'

export interface ThemePreset {
  id: ThemeId
  name: string
  accent: AccentId
  base: BaseId
  sidebar: SidebarId
}

/* Each goes with the orange: its complement and the blues beside it, or a neutral. Picking one sets the three parts; any
   of them can then be changed on its own. */
export const THEMES: readonly ThemePreset[] = [
  { id: 'console', name: 'Console', accent: 'console', base: 'console', sidebar: 'console' },
  { id: 'navy', name: 'Navy', accent: 'navy', base: 'console', sidebar: 'accent' },
  { id: 'petrol', name: 'Petrol', accent: 'petrol', base: 'tinted', sidebar: 'accent' },
  { id: 'denim', name: 'Denim', accent: 'denim', base: 'warm', sidebar: 'accent' },
  { id: 'graphite', name: 'Graphite', accent: 'graphite', base: 'warm', sidebar: 'deep' },
  { id: 'paper', name: 'Paper', accent: 'slate', base: 'warm', sidebar: 'light' },
]

/** The theme these three parts make, or null when they have been mixed by hand. */
export function themeOf(a: Pick<Appearance, 'accent' | 'base' | 'sidebar'>): ThemeId | null {
  return THEMES.find((t) => t.accent === a.accent && t.base === a.base && t.sidebar === a.sidebar)?.id ?? null
}

/** The console's own blue as a seed, for a tinted background or an accent rail while the accent is the console's. */
const CONSOLE_SEED: Oklch = hexToOklch('#0d6efd')

/** The seed an accent is generated from: its own, a custom hue's, or the console's blue. */
export function seedOf(a: Pick<Appearance, 'accent' | 'hue'> & { intensity?: number }): Oklch {
  if (a.accent === 'custom') return customSeed(a.hue, a.intensity)
  if (a.accent === 'console') return CONSOLE_SEED
  return ACCENT_SEEDS[a.accent]
}

/** Every `--ap-*` property these choices need on <html> (or on a theme card): nothing for the console's own parts. */
export function themeVars(a: Pick<Appearance, 'accent' | 'hue' | 'base' | 'sidebar'> & { intensity?: number }): ThemeVars {
  const seed = seedOf(a)
  return {
    ...(a.accent === 'console' ? {} : accentVars(seed)),
    ...(a.base === 'console' ? {} : baseVars(a.base, seed.h)),
    ...(a.sidebar === 'deep' || a.sidebar === 'accent' ? sidebarVars(a.sidebar, seed, a.base === 'warm' ? 70 : null) : {}),
  }
}

/* ---- Reading and writing ---------------------------------------------------------------------------------------- */

function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : fallback
}

function numberIn(value: unknown, min: number, max: number, step: number, fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n / step) * step))
}

/** A saturation from storage or a slider: clamped to 0–100 and rounded to the step. */
export const parseSaturation = (value: unknown): number => numberIn(value, 0, 100, SATURATION_STEP, DEFAULT_APPEARANCE.saturation)

/** A content size from storage or a slider: clamped to 13–18 px. */
export const parseTextSize = (value: unknown): number => numberIn(value, TEXT_MIN, TEXT_MAX, 1, DEFAULT_APPEARANCE.text)

/** A custom hue: 0–359, moved off any hue the console gives a meaning to. */
export const parseHue = (value: unknown): number => nearestFreeHue(numberIn(value, 0, 359, 1, DEFAULT_APPEARANCE.hue))

/** A custom intensity: 40–100, in tens. */
export const parseIntensity = (value: unknown): number => numberIn(value, 40, 100, 10, DEFAULT_APPEARANCE.intensity)

/**
 * The choices, from whatever storage holds: JSON text, an object, or junk. Each field that is missing or not one of
 * its values takes its default, so one bad field never costs the others. With no mode stored, the mode is
 * `fallbackMode`: the light or dark the top bar's switch set before this page existed.
 */
export function parseAppearance(raw: unknown, fallbackMode: Mode = DEFAULT_APPEARANCE.mode): Appearance {
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      value = null
    }
  }
  const o = (value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, unknown>
  const d = DEFAULT_APPEARANCE
  const mode = oneOf(MODES, o.mode, fallbackMode)
  return {
    mode,
    dark: oneOf(DARK_TONES, o.dark, mode === 'ash' || mode === 'onyx' ? mode : d.dark),
    accent: oneOf(ACCENTS, o.accent, d.accent),
    hue: o.hue === undefined ? d.hue : parseHue(o.hue),
    intensity: o.intensity === undefined ? d.intensity : parseIntensity(o.intensity),
    base: oneOf(BASES, o.base, d.base),
    sidebar: oneOf(SIDEBARS, o.sidebar, d.sidebar),
    density: oneOf(DENSITIES, o.density, d.density),
    text: o.text === undefined ? d.text : parseTextSize(o.text),
    font: oneOf(FONTS, o.font, d.font),
    rows: oneOf(ROWS, o.rows, d.rows),
    status: oneOf(STATUS_COLOURS, o.status, d.status),
    contrast: oneOf(CONTRASTS, o.contrast, d.contrast),
    motion: oneOf(MOTION_PREFS, o.motion, d.motion),
    focus: oneOf(FOCUS_RINGS, o.focus, d.focus),
    spacing: oneOf(SPACINGS, o.spacing, d.spacing),
    underline: o.underline === true,
    saturation: o.saturation === undefined ? d.saturation : parseSaturation(o.saturation),
    toasts: oneOf(TOAST_TIMINGS, o.toasts, d.toasts),
    start: oneOf(START_PAGES, o.start, d.start),
    railCollapsed: o.railCollapsed === true,
    dashRefresh: oneOf(DASH_REFRESHES, o.dashRefresh, d.dashRefresh),
    pageSize: (PAGE_SIZE_CHOICES as readonly unknown[]).includes(o.pageSize) ? (o.pageSize as PageSize) : d.pageSize,
    libView: oneOf(LIB_STARTS, o.libView, d.libView),
    times: oneOf(TIMES_IN, o.times, d.times),
    volume: o.volume === undefined ? d.volume : parseVolume(o.volume),
    /* A kind of sound is off only when stored off: a missing field keeps it on. */
    soundConfirm: o.soundConfirm !== false,
    soundSaves: o.soundSaves !== false,
    soundChecks: o.soundChecks !== false,
    soundSwitches: o.soundSwitches !== false,
    timeZone: parseZone(o.timeZone),
    clock: oneOf(CLOCKS, o.clock, d.clock),
    dateFormat: oneOf(DATE_FORMATS, o.dateFormat, d.dateFormat),
    weekStart: oneOf(WEEK_STARTS, o.weekStart, d.weekStart),
  }
}

/** A volume from storage or a slider: clamped to 0–100, in tens. */
export const parseVolume = (value: unknown): number => numberIn(value, 0, 100, 10, DEFAULT_APPEARANCE.volume)

/** A time zone: the tenant's, this computer's, or one of the zones on offer; anything else is the tenant's. */
export function parseZone(value: unknown): ZonePref {
  if (value === 'tenant' || value === 'browser') return value
  return typeof value === 'string' && TIME_ZONES.includes(value) ? value : DEFAULT_APPEARANCE.timeZone
}

/** The stored choices. A first visit keeps the theme the top bar's switch set. */
export function readAppearance(): Appearance {
  let stored: string | null = null
  try {
    stored = window.localStorage.getItem(APPEARANCE_KEY)
  } catch {
    /* No window (tests), a private window, or storage blocked by policy. */
  }
  return parseAppearance(stored, readTheme())
}

/** Light or dark for `data-theme`: Ash and Onyx are darks, and Sync with computer asks the computer. */
export function resolveTheme(mode: Mode, systemDark: boolean): Theme {
  if (mode === 'system') return systemDark ? 'dark' : 'light'
  return mode === 'light' ? 'light' : 'dark'
}

export const ATTRS = [
  'data-tone',
  'data-accent',
  'data-base',
  'data-sidebar',
  'data-density',
  'data-text',
  'data-font',
  'data-rows',
  'data-status',
  'data-contrast',
  'data-motion',
  'data-focus',
  'data-spacing',
  'data-links',
  'data-saturation',
] as const
export type AttrName = (typeof ATTRS)[number]

/** What the computer asks for, where the page can follow it. */
export interface SystemPrefs {
  dark: boolean
  moreContrast: boolean
}

/** The attributes these choices put on <html> beside `data-theme`. Null removes one: a default sets nothing. */
export function htmlAttributes(a: Appearance, system: SystemPrefs): Record<AttrName, string | null> {
  const not = <T,>(value: T, base: T): T | null => (value === base ? null : value)
  const more = a.contrast === 'more' || (a.contrast === 'system' && system.moreContrast)
  return {
    'data-tone': a.mode === 'ash' || a.mode === 'onyx' ? a.mode : null,
    'data-accent': not(a.accent, 'console'),
    'data-base': not(a.base, 'console'),
    'data-sidebar': not(a.sidebar, 'console'),
    'data-density': not(a.density, 'default'),
    'data-text': a.text === DEFAULT_APPEARANCE.text ? null : String(a.text),
    'data-font': not(a.font, 'console'),
    'data-rows': not(a.rows, 'lines'),
    'data-status': not(a.status, 'standard'),
    'data-contrast': more ? 'more' : null,
    'data-motion': a.motion === 'reduce' ? 'reduce' : null,
    'data-focus': not(a.focus, 'standard'),
    'data-spacing': not(a.spacing, 'standard'),
    'data-links': a.underline ? 'underline' : null,
    'data-saturation': a.saturation >= 100 ? null : String(a.saturation),
  }
}

/** A new mode, remembering which dark the top bar's switch goes back to. */
export function withMode(a: Appearance, mode: Mode): Appearance {
  return { ...a, mode, dark: mode === 'ash' || mode === 'dark' || mode === 'onyx' ? mode : a.dark }
}

/** The mode a theme switch's press means: Light, or the dark picked last (Ash, Dark or Onyx). */
export function modeForSwitch(theme: Theme, a: Appearance): Mode {
  return theme === 'light' ? 'light' : a.dark
}

/** The fields each tab of the page sets, for its own Reset. */
export const TAB_FIELDS = {
  theme: ['mode', 'accent', 'hue', 'intensity', 'base', 'sidebar'],
  display: ['density', 'text', 'font', 'rows'],
  accessibility: ['status', 'contrast', 'motion', 'focus', 'spacing', 'underline', 'saturation', 'toasts'],
  navigation: ['start', 'railCollapsed'],
  dashboard: ['dashRefresh'],
  tables: ['pageSize', 'libView', 'times'],
  sounds: ['volume', 'soundConfirm', 'soundSaves', 'soundChecks', 'soundSwitches'],
  region: ['timeZone', 'clock', 'dateFormat', 'weekStart'],
} as const satisfies Record<string, readonly (keyof Appearance)[]>

export type AppearanceTab = keyof typeof TAB_FIELDS
export const APPEARANCE_TABS = Object.keys(TAB_FIELDS) as AppearanceTab[]

/** Whether a tab's choices are all the default ones. The custom hue and intensity only count while in use. */
export function tabAtDefault(a: Appearance, tab: AppearanceTab): boolean {
  return (TAB_FIELDS[tab] as readonly (keyof Appearance)[]).every(
    (k) => ((k === 'hue' || k === 'intensity') && a.accent !== 'custom') || a[k] === DEFAULT_APPEARANCE[k],
  )
}

/** A tab's choices back to the defaults; the rest, and the remembered dark, untouched. */
export function resetTab(a: Appearance, tab: AppearanceTab): Appearance {
  const next = { ...a } as Record<keyof Appearance, unknown>
  for (const k of TAB_FIELDS[tab] as readonly (keyof Appearance)[]) next[k] = DEFAULT_APPEARANCE[k]
  return next as unknown as Appearance
}

/** How long a toast stays: the console's own time, twice it, or until it is closed (a day, in practice). */
export function toastMs(base: number, timing: ToastTiming): number {
  return timing === 'sticky' ? 86_400_000 : timing === 'longer' ? base * 2 : base
}

/* ---- The page ---------------------------------------------------------------------------------------------------- */

const DARK_QUERY = '(prefers-color-scheme: dark)'
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'
const CONTRAST_QUERY = '(prefers-contrast: more)'
const READABLE_FONT_HREF = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;500;700&display=swap'

function media(query: string): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null
}

const systemPrefs = (): SystemPrefs => ({ dark: media(DARK_QUERY)?.matches ?? false, moreContrast: media(CONTRAST_QUERY)?.matches ?? false })

/** Whether the computer asks for reduced motion. */
export const systemReducesMotion = (): boolean => media(REDUCE_QUERY)?.matches ?? false

/** Whether the computer asks for more contrast. */
export const systemWantsContrast = (): boolean => media(CONTRAST_QUERY)?.matches ?? false

/* Where the console cannot be dark, a stored dark mode reads as Light (and stays stored, for a line that can). */
const offered = (a: Appearance): Appearance => (CAN_BE_DARK ? a : { ...a, mode: 'light' })

/* ---- What the admin chose, and what the organisation sets over it (organisation.ts) -------------------------------- */

/**
 * The admin's own choices with the organisation's defaults over them. A default reaches a setting the admin has not
 * touched (apply "unset"), or only an admin who has no Preferences yet (apply "new"); a locked setting always takes the
 * organisation's value. Values are checked as any stored Preference is, so a bad one falls back to the console's.
 */
export function withOrgDefaults(own: Appearance, touched: readonly string[], isNew: boolean, org: AdminDefaults): Appearance {
  const over: Record<string, unknown> = {}
  for (const k of DEFAULT_KEYS) {
    if (org.values[k] === undefined) continue
    if (org.locked.includes(k) || (org.apply === 'new' ? isNew : !touched.includes(k))) over[k] = org.values[k]
  }
  if (Object.keys(over).length === 0) return own
  const merged = parseAppearance({ ...own, ...over })
  return over.mode === undefined ? merged : withMode(merged, merged.mode)
}

/** Whether the organisation has locked a setting, so Preferences shows it as "Set by your organisation". */
export const isLocked = (key: DefaultKey): boolean => {
  const org = orgDefaultsNow()
  return org.locked.includes(key) && org.values[key] !== undefined
}

function readStored(): { own: Appearance; touched: string[]; isNew: boolean } {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(APPEARANCE_KEY)
  } catch {
    /* No storage: a new admin, for this visit. */
  }
  let touched: string[] = []
  try {
    const o: unknown = raw ? JSON.parse(raw) : null
    if (o && typeof o === 'object' && Array.isArray((o as { touched?: unknown }).touched))
      touched = ((o as { touched: unknown[] }).touched).filter((k): k is string => typeof k === 'string')
  } catch {
    /* Unreadable: nothing touched. */
  }
  return { own: parseAppearance(raw, readTheme()), touched, isNew: raw === null }
}

const stored = APPEARANCE ? readStored() : { own: DEFAULT_APPEARANCE, touched: [] as string[], isNew: false }
/** What this admin chose. */
let own: Appearance = stored.own
/** The settings this admin has changed: an organisation default ("unset") no longer reaches them. */
let touched: string[] = stored.touched
/** An admin with no Preferences stored yet: the organisation's "new admins" defaults reach them. */
let isNew = stored.isNew
const effective = (): Appearance => offered(withOrgDefaults(own, touched, isNew, orgDefaultsNow()))

let current: Appearance = APPEARANCE ? effective() : DEFAULT_APPEARANCE
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

/* Motion reads the computer's setting once per element and per `useReducedMotion()` (motion-dom
   `prefersReducedMotion`). Setting it here makes every hook and element mounted from now on reduce too; BrandApp's
   MotionConfig (`useMotionConfig`) does the same for every element through context. Elements already on screen keep
   what they had until they next mount. */
function syncMotion(a: Appearance): void {
  if (typeof window === 'undefined') return
  if (!hasReducedMotionListener.current) initPrefersReducedMotion()
  prefersReducedMotion.current = a.motion === 'reduce' || systemReducesMotion()
}

/* The readable face is loaded only when it is picked: nobody else pays for it. */
function loadFont(font: FontId): void {
  if (font !== 'readable' || typeof document === 'undefined' || document.getElementById('ap-readable-font')) return
  const link = document.createElement('link')
  link.id = 'ap-readable-font'
  link.rel = 'stylesheet'
  link.href = READABLE_FONT_HREF
  document.head.appendChild(link)
}

let painted: string[] = []

function paint(a: Appearance): void {
  if (typeof document === 'undefined') return
  const system = systemPrefs()
  const root = document.documentElement
  const attrs = htmlAttributes(a, system)
  for (const name of ATTRS) {
    const v = attrs[name]
    if (v === null) root.removeAttribute(name)
    else root.setAttribute(name, v)
  }
  const vars = themeVars(a)
  for (const name of painted) if (!(name in vars)) root.style.removeProperty(name)
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value)
  painted = Object.keys(vars)
  loadFont(a.font)
  /* data-theme last, through theme-mode, so the Dashboard's night board and both theme switches hear it. */
  setBaseTheme(resolveTheme(a.mode, system.dark))
  syncMotion(a)
}

/* The choices as the page now draws them: painted, remembered (the admin's own and what they touched), announced. */
function commit(): void {
  current = effective()
  paint(current)
  try {
    window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ ...own, touched }))
  } catch {
    /* It still applies for this session; it just will not be remembered. */
  }
  notify()
}

/* A new admin's first change keeps the organisation's starting defaults as their own, as Google's defaults do. */
function settle(): void {
  if (!isNew) return
  own = current
  isNew = false
}

/** The admin's choices replaced whole (a reset's Undo, a test): every setting that changes becomes their own. */
export function setAppearance(next: Appearance): void {
  settle()
  const changed = (Object.keys(next) as (keyof Appearance)[]).filter((k) => next[k] !== own[k])
  own = next
  touched = [...new Set([...touched, ...changed])]
  commit()
}

/** One or more choices changed by the admin, and now theirs; a new mode also remembers its dark. */
export function updateAppearance(patch: Partial<Appearance>): void {
  settle()
  const next = { ...own, ...patch }
  own = patch.mode ? withMode(next, patch.mode) : next
  touched = [...new Set([...touched, ...Object.keys(patch)])]
  commit()
}

/** The admin's choices as they stand, to put back with Undo. */
export interface AppearanceSnapshot {
  own: Appearance
  touched: string[]
}
export const appearanceSnapshot = (): AppearanceSnapshot => ({ own, touched })
export function restoreAppearance(s: AppearanceSnapshot): void {
  own = s.own
  touched = s.touched
  isNew = false
  commit()
}

/** A tab back to the console's defaults. Its settings are no longer the admin's own, so the organisation's defaults
    reach them again. */
export function resetAppearanceTab(tab: AppearanceTab): void {
  settle()
  own = resetTab(own, tab)
  touched = touched.filter((k) => !(TAB_FIELDS[tab] as readonly string[]).includes(k))
  commit()
}

/** Whether a tab already shows what its Reset would give: the console's defaults, or the organisation's where it sets
    one. A Reset that would change nothing is not offered. */
export function tabAtReset(tab: AppearanceTab): boolean {
  const fields = TAB_FIELDS[tab] as readonly (keyof Appearance)[]
  const base = offered(withOrgDefaults(resetTab(own, tab), touched.filter((k) => !(fields as readonly string[]).includes(k)), isNew, orgDefaultsNow()))
  return fields.every((k) => ((k === 'hue' || k === 'intensity') && current.accent !== 'custom') || current[k] === base[k])
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** The choices now, for the Appearance page. */
export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, () => current, () => DEFAULT_APPEARANCE)
}

/** For BrandApp's MotionConfig: reduced for every element while Reduce motion is on, otherwise the computer decides. */
export function useMotionConfig(): 'always' | 'user' {
  return useSyncExternalStore(
    subscribe,
    () => (current.motion === 'reduce' ? 'always' : 'user'),
    () => 'user' as const,
  )
}

/** Whether the computer asks for reduced motion, kept current, for the page to say so. */
export function useSystemReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, systemReducesMotion, () => false)
}

/** Whether the computer asks for more contrast, kept current. */
export function useSystemContrast(): boolean {
  return useSyncExternalStore(subscribe, systemWantsContrast, () => false)
}

/* ---- Where the choices act ----------------------------------------------------------------------------------------- */

/** A toast's time on screen under Toast timing (store.tsx `showToast`). */
export const appearanceToastMs = (base: number): number => (APPEARANCE ? toastMs(base, current.toasts) : base)

/** Whether the sidebar starts as icons (Shell.tsx). */
export const railStartsCollapsed = (): boolean => APPEARANCE && current.railCollapsed

/** The choices now, for code that reads them outside React (sound.ts, region-time.ts). The defaults off Design. */
export const appearanceNow = (): Appearance => current

/** The rows per page a table starts at (pager-state.ts). */
export const preferredPageSize = (): PageSize => current.pageSize

/** The view a library page opens in until its own pick is made (library-view-state.ts). */
export const preferredLibView = (): LibStart => current.libView

/** How often the Dashboard reads its numbers again, in ms; 0 for never. */
export const dashRefreshMs = (): number => (current.dashRefresh === '1m' ? 60_000 : current.dashRefresh === '5m' ? 300_000 : 0)

/* The Home and navigation and Dashboard tabs' doors into editors that live on their own pages: a one-shot request the
   page reads when it next mounts. */
let dashboardCustomize = false
/** Asks the Dashboard to open in Customize the next time it mounts. */
export function requestDashboardCustomize(): void {
  dashboardCustomize = true
}
/** Whether the Dashboard was asked to open in Customize; asking again needs another request. */
export function takeDashboardCustomize(): boolean {
  const asked = dashboardCustomize
  dashboardCustomize = false
  return asked
}

/* Pages a load can open on, by name: the ones that need nothing else in their route. */
const RESUMABLE = ['home', 'policies', 'applications', 'zones', 'fingerprint', 'risk-signals', 'hooks', 'methods', 'users', 'user-roles', 'groups', 'sign-in-activity', 'templates', 'settings'] as const
export type ResumableScreen = (typeof RESUMABLE)[number]
const isResumable = (v: unknown): v is ResumableScreen => typeof v === 'string' && (RESUMABLE as readonly string[]).includes(v)

/** The page a load opens on (store.tsx), given the one it would open otherwise. Only the policies are replaced: a load
    that starts elsewhere (the migration's old policies) keeps its own start. */
export function startScreen(fallback: 'policies'): ResumableScreen {
  if (!APPEARANCE) return fallback
  if (current.start === 'last') {
    try {
      const last = window.localStorage.getItem(LAST_SCREEN_KEY)
      return isResumable(last) ? last : fallback
    } catch {
      return fallback
    }
  }
  return current.start
}

/** Remembers the page open now, for Where I left off. Pages that need more than a name are not remembered. */
export function rememberScreen(name: string): void {
  if (!APPEARANCE || !isResumable(name)) return
  try {
    window.localStorage.setItem(LAST_SCREEN_KEY, name)
  } catch {
    /* Not remembered; the next load opens on the policies. */
  }
}

/* The Home and navigation tab's door into the sidebar's own editor (Shell.tsx `startEditing`). */
const railEditors = new Set<() => void>()
/** Shell listens; the page asks. */
export function onSidebarEditRequest(start: () => void): () => void {
  railEditors.add(start)
  return () => {
    railEditors.delete(start)
  }
}
export function requestSidebarEdit(): void {
  railEditors.forEach((start) => start())
}

if (APPEARANCE) {
  /* The top bar's Moon / Sun and the end-user site's switch pick a mode here, so this page and the switch agree. */
  routeThemeSwitch((theme) => updateAppearance({ mode: modeForSwitch(theme, current) }))
  paint(current)
  const repaint = () => {
    paint(current)
    notify()
  }
  /* An organisation default or lock saved (Customization → Admin console) reaches this admin at once. */
  onOrganisationChange(() => {
    current = effective()
    repaint()
  })
  media(DARK_QUERY)?.addEventListener('change', () => {
    if (current.mode === 'system') repaint()
  })
  media(CONTRAST_QUERY)?.addEventListener('change', repaint)
  /* After Motion's own listener has reset its value to the computer's, put ours back on top of it. */
  media(REDUCE_QUERY)?.addEventListener('change', () => queueMicrotask(repaint))
}
