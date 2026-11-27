import { useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { AppWindow, Dices, KeyRound, LayoutGrid, Pipette, Play, RotateCcw, Search, ShieldCheck, UserRound } from 'lucide-react'

import { Badge, Button, DecisionChip, IconButton, StatusPill, Tabs, Toggle } from '../kit'
import { Picker } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { RAIL_DEFAULT, isDefault as railIsDefault, useRail } from '../rail-custom'
import { RANGES, defaultPrefs, useDash, type DashPrefs, type Range } from '../dashboard/model'
import { previewCue, useSoundSetting, type Cue, type CueKind } from '../sound'
import { formatClock, formatDate, zoneOf } from '../region-time'
import { ACCESS_CHECK } from './sign-in-tests/names'
import { ACCENT_SEEDS, FREE_BAND, accentVars, customSeed, oklchToHex, type ThemeVars } from '../appearance-color'
import {
  ACCENTS,
  APPEARANCE_TABS,
  BASES,
  CLOCKS,
  CONTRASTS,
  DASH_REFRESHES,
  DATE_FORMATS,
  DENSITIES,
  LIB_STARTS,
  PAGE_SIZE_CHOICES,
  TIMES_IN,
  TIME_ZONES,
  WEEK_STARTS,
  parseVolume,
  parseZone,
  requestDashboardCustomize,
  FOCUS_RINGS,
  FONTS,
  MOTION_PREFS,
  OFFERED_MODES,
  ROWS,
  SATURATION_STEP,
  SIDEBARS,
  SPACINGS,
  START_PAGES,
  STATUS_COLOURS,
  TEXT_MAX,
  TEXT_MIN,
  THEMES,
  TOAST_TIMINGS,
  parseHue,
  parseIntensity,
  parseSaturation,
  parseTextSize,
  requestSidebarEdit,
  appearanceSnapshot,
  isLocked,
  resetAppearanceTab,
  restoreAppearance,
  tabAtReset,
  themeOf,
  themeVars,
  updateAppearance,
  useAppearance,
  useSystemContrast,
  useSystemReducedMotion,
  type AccentId,
  type Appearance,
  type AppearanceTab,
  type BaseId,
  type Mode,
  type SidebarId,
  type ThemePreset,
} from '../appearance'

/* -----------------------------------------------------------------------------
   Preferences (appearance.ts; rollout.ts `appearance`, Design only), opened from the account menu as Discord's User
   Settings are. Eight tabs (owner, 26 Nov 2026, chose tabs on one page over a separate Settings area, and the name
   Preferences once it held more than looks):

     Theme                 mode, a theme made for the orange, and its three parts: accent, background, sidebar
     Display               density, table rows, text size, font
     Accessibility         status colours, contrast, saturation, motion, toast timing, focus ring, text spacing, links
     Home and navigation   the page a load opens on, the sidebar's first state, its order
     Dashboard             its style, the board it opens on, the range, auto-refresh; Customize and Reset as doors
     Tables                rows per page, the view library pages open in, relative or exact times
     Sounds                on or off, volume, which kinds play (each with Play); warnings and errors always
     Region and time       time zone, clock, date format, first day of the week (region-time.ts)

   Every choice applies to the whole console the moment it is made and is remembered in this browser, so there is no
   save; each tab's Reset puts its own choices back, with Undo. Half form, half the console in miniature, drawn from
   the live tokens with the console's own pills.
   -------------------------------------------------------------------------- */

const TAB_NAMES: Record<AppearanceTab, string> = {
  theme: 'Theme',
  display: 'Display',
  accessibility: 'Accessibility',
  navigation: 'Home and navigation',
  dashboard: 'Dashboard',
  tables: 'Tables',
  sounds: 'Sounds',
  region: 'Region and time',
}
const REFRESH_NAMES = { off: 'Off', '1m': 'Every minute', '5m': 'Every 5 minutes' } as const
const LIB_START_NAMES = { list: 'List', table: 'Table', card: 'Cards' } as const
const TIMES_NAMES = { relative: 'Relative', exact: 'Exact' } as const
const CLOCK_NAMES = { '24': '24-hour', '12': '12-hour' } as const
const WEEK_NAMES = { mon: 'Monday', sun: 'Sunday' } as const
const DASH_STYLES = ['classic', 'new'] as const
const DASH_STYLE_NAMES = { classic: 'Classic', new: 'Customizable' } as const
const RANGE_NAMES = Object.fromEntries(RANGES.map((r) => [r.value, r.label])) as Record<Range, string>
const PAGE_SIZE_OPTIONS = PAGE_SIZE_CHOICES.map(String) as readonly string[]
const PAGE_SIZE_NAMES = Object.fromEntries(PAGE_SIZE_OPTIONS.map((s) => [s, s])) as Record<string, string>

/* The Sounds tab's kinds, each with the cue its Play button sounds. Warnings and errors have no switch. */
const SOUND_KINDS: { kind: CueKind; label: string; cue: Cue }[] = [
  { kind: 'soundConfirm', label: 'Confirmations', cue: 'success' },
  { kind: 'soundSaves', label: 'Saves and publishing', cue: 'publish' },
  { kind: 'soundChecks', label: `${ACCESS_CHECK} results`, cue: 'run-allow' },
  { kind: 'soundSwitches', label: 'Switches and copy', cue: 'toggle-on' },
]

/** The Dashboard tab's defaults, beside its Auto-refresh: Classic, 7 days, the first board. */
const dashAtDefault = (d: DashPrefs): boolean => {
  const base = defaultPrefs()
  return d.version === base.version && d.range === base.range && d.active === (d.boards[0]?.id ?? base.active)
}
const MODE_NAMES: Record<Mode, string> = { light: 'Light', ash: 'Ash', dark: 'Dark', onyx: 'Onyx', system: 'Sync with computer' }
const ACCENT_NAMES: Record<AccentId, string> = {
  console: 'Console',
  navy: 'Navy',
  denim: 'Denim',
  petrol: 'Petrol',
  slate: 'Slate',
  graphite: 'Graphite',
  custom: 'Custom',
}
const BASE_NAMES: Record<BaseId, string> = { console: 'Console', warm: 'Warm', tinted: 'Tinted' }
const SIDEBAR_NAMES: Record<SidebarId, string> = { console: 'Console', deep: 'Deep', accent: 'Accent', light: 'Light' }
const DENSITY_NAMES = { compact: 'Compact', default: 'Default', spacious: 'Spacious' } as const
const ROWS_NAMES = { lines: 'Lines', stripes: 'Stripes' } as const
const FONT_NAMES = { console: 'DM Sans', system: 'System', readable: 'Readable' } as const
const STATUS_NAMES = { standard: 'Standard', cvd: 'Colour-blind friendly' } as const
const CONTRAST_NAMES = { system: 'Sync with computer', standard: 'Standard', more: 'More' } as const
const MOTION_NAMES = { system: 'Sync with computer', reduce: 'On' } as const
const FOCUS_NAMES = { standard: 'Standard', bold: 'Bold' } as const
const SPACING_NAMES = { standard: 'Standard', wide: 'Wide' } as const
const TOAST_NAMES = { standard: 'Standard', longer: 'Longer', sticky: 'Until closed' } as const
const START_NAMES = { policies: 'Policies', home: 'Dashboard', 'sign-in-activity': 'Sign-in activity', last: 'Where I left off' } as const

/* Each theme's colours, generated once (appearance-color.ts): its cards never change. */
const THEME_CARD_VARS: Record<string, ThemeVars> = Object.fromEntries(THEMES.map((t) => [t.id, themeVars({ ...t, hue: 0 })]))
/* Each accent's solid, for its chip. The console's is its own token. */
const ACCENT_SOLID: Partial<Record<AccentId, string>> = Object.fromEntries(
  (Object.keys(ACCENT_SEEDS) as (keyof typeof ACCENT_SEEDS)[]).map((id) => [id, accentVars(ACCENT_SEEDS[id])['--ap-a']]),
)
/* The custom hue's track: the free band (the orange's complement, petrol round to blue), painted in its own colours. */
const HUE_TRACK = `linear-gradient(90deg, ${Array.from({ length: 9 }, (_, i) => {
  const h = FREE_BAND.from + ((FREE_BAND.to - FREE_BAND.from) * i) / 8
  return oklchToHex({ l: 0.55, c: 0.11, h })
}).join(', ')})`

/** Arrow keys move the choice in a radio group, as a native one does, and focus goes with it. Home and End go to the ends. */
function radioKeys<T>(options: readonly T[], value: T, pick: (v: T) => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const at = Math.max(0, options.indexOf(value))
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    const next = step ? (at + step + options.length) % options.length : e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : -1
    if (next < 0) return
    e.preventDefault()
    pick(options[next])
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
  }
}

/** A question: its label over its control. `extra` sits at the label's end (a value, or what the computer says). */
function Field({ label, extra, children }: { label: string; extra?: ReactNode; children: (labelId: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="bap__field">
      <div className="bap__label">
        <span id={id}>{label}</span>
        {extra}
      </div>
      {children(id)}
    </div>
  )
}

/** One of a few words, side by side: the console's segmented control, as a radio group. */
function Segments<T extends string>({
  labelId,
  options,
  names,
  value,
  onPick,
  disabled,
}: {
  labelId: string
  options: readonly T[]
  names: Record<T, string>
  value: T
  onPick: (v: T) => void
  disabled?: boolean
}) {
  return (
    <div
      className="bap__seg"
      role="radiogroup"
      aria-labelledby={labelId}
      aria-disabled={disabled || undefined}
      onKeyDown={disabled ? undefined : radioKeys(options, value, onPick)}
    >
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={o === value}
          tabIndex={o === value ? 0 : -1}
          className={o === value ? 'is-on' : undefined}
          disabled={disabled}
          onClick={() => onPick(o)}
        >
          {names[o]}
        </button>
      ))}
    </div>
  )
}

/** What a setting the organisation has locked says beside its label (Customization → Admin console). */
const LockedMark = () => <Badge tone="neutral">Set by your organisation</Badge>

/** A choice among a few words, for a field with its own label. `locked`: the organisation set it; it cannot change. */
function SegmentField<T extends string>(props: {
  label: string
  extra?: ReactNode
  options: readonly T[]
  names: Record<T, string>
  value: T
  onPick: (v: T) => void
  locked?: boolean
}) {
  const { label, extra, locked, ...rest } = props
  return (
    <Field label={label} extra={locked ? <LockedMark /> : extra}>
      {(id) => <Segments labelId={id} disabled={locked} {...rest} />}
    </Field>
  )
}

/** A yes-or-no: the label, and the switch at the row's end. */
function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="bap__row">
      <span className="bap__label">{label}</span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

/** A number on a track, with its value at the label's end. */
function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  disabled,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  disabled?: boolean
  onChange: (raw: string) => void
}) {
  return (
    <Field label={label} extra={<span className="bap__value">{`${value}${unit}`}</span>}>
      {(id) => (
        <input
          type="range"
          className="bap__range"
          disabled={disabled}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-labelledby={id}
          aria-valuetext={`${value}${unit}`}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  )
}

/** A console in miniature: the rail, the top bar and a panel with a chosen row and the orange button. `vars` paints it in
    a theme's colours; without them it is the console's own, in one mode's colours. */
function Mini({ look, vars, sidebar }: { look: 'light' | 'ash' | 'dark' | 'onyx'; vars?: ThemeVars; sidebar?: SidebarId }) {
  return (
    <span className="bap__mini" data-look={look} data-sidebar={sidebar} style={vars as CSSProperties | undefined}>
      <span className="bap__mini-rail">
        <span className="bap__mini-item" />
        <span className="bap__mini-item is-on" />
        <span className="bap__mini-item" />
      </span>
      <span className="bap__mini-main">
        <span className="bap__mini-bar" />
        <span className="bap__mini-card">
          <span className="bap__mini-line is-title" />
          <span className="bap__mini-pick" />
          <span className="bap__mini-line" />
          <span className="bap__mini-cta" />
        </span>
      </span>
    </span>
  )
}

function ModeCard({ mode, on, disabled, onPick }: { mode: Mode; on: boolean; disabled?: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      tabIndex={on ? 0 : -1}
      disabled={disabled}
      className={`bap__card${on ? ' is-on' : ''}`}
      onClick={onPick}
    >
      <span className="bap__pic" aria-hidden>
        {mode === 'system' ? (
          <>
            <Mini look="light" />
            <span className="bap__pic-half">
              <Mini look="dark" />
            </span>
          </>
        ) : (
          <Mini look={mode} />
        )}
      </span>
      <span className="bap__name">{MODE_NAMES[mode]}</span>
    </button>
  )
}

function ThemeCard({ theme, on, onPick }: { theme: ThemePreset; on: boolean; onPick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} className={`bap__card${on ? ' is-on' : ''}`} onClick={onPick}>
      <span className="bap__pic" aria-hidden>
        <Mini look="light" vars={THEME_CARD_VARS[theme.id]} sidebar={theme.sidebar} />
      </span>
      <span className="bap__name">{theme.name}</span>
    </button>
  )
}

/** The accent's chips: the console's blue, five made for the orange, and a custom hue. */
function AccentPicker({ a, labelId }: { a: Appearance; labelId: string }) {
  const customColour = a.accent === 'custom' ? accentVars(customSeed(a.hue, a.intensity))['--ap-a'] : undefined
  return (
    <div
      className="bap__chips"
      role="radiogroup"
      aria-labelledby={labelId}
      onKeyDown={radioKeys(ACCENTS, a.accent, (accent) => updateAppearance({ accent }))}
    >
      {ACCENTS.map((id) => {
        const on = a.accent === id
        const colour = id === 'custom' ? customColour : ACCENT_SOLID[id]
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            className={`bap__swatch${on ? ' is-on' : ''}`}
            data-accent={id}
            onClick={() => updateAppearance({ accent: id })}
          >
            <span className="bap__dot" aria-hidden style={colour ? ({ '--sw': colour } as CSSProperties) : undefined}>
              {id === 'custom' && !customColour && <Pipette size={14} strokeWidth={2} />}
            </span>
            <span className="bap__name">{ACCENT_NAMES[id]}</span>
          </button>
        )
      })}
    </div>
  )
}

/** The custom accent: a hue from the orange's complement (petrol round to blue, the only hues the console gives no
    meaning to), and how vivid it is, after Discord's colour intensity. */
function CustomAccent({ a }: { a: Appearance }) {
  return (
    <>
      <Field label="Hue" extra={<span className="bap__value">{`${a.hue}°`}</span>}>
        {(id) => (
          <div className="bap__hue">
            <span className="bap__hue-track" aria-hidden style={{ background: HUE_TRACK }} />
            <input
              type="range"
              className="bap__hue-input"
              min={FREE_BAND.from}
              max={FREE_BAND.to}
              step={1}
              value={a.hue}
              aria-labelledby={id}
              aria-valuetext={`${a.hue}°`}
              onChange={(e) => updateAppearance({ accent: 'custom', hue: parseHue(e.target.value) })}
            />
          </div>
        )}
      </Field>
      <SliderField
        label="Intensity"
        value={a.intensity}
        min={40}
        max={100}
        step={10}
        unit="%"
        onChange={(v) => updateAppearance({ accent: 'custom', intensity: parseIntensity(v) })}
      />
    </>
  )
}

/* The console as it is now, small: a table with the console's own status pills, a decision, a selected filter, a
   switch, the orange button. A picture: nothing in it can be focused or pressed. `still`: motion is reduced, here or
   by the computer, read live so the sweep stops the moment Reduce motion is picked. */
function Preview({ still }: { still: boolean }) {
  return (
    <div className="bap__shot" aria-hidden>
      <div className="bap__shot-top">
        <span className="bap__shot-logo" />
        <span className="bap__shot-search">
          <Search size={13} strokeWidth={2} />
          Search
        </span>
        <span className="bap__shot-avatar" />
      </div>
      <div className="bap__shot-body">
        <div className="bap__shot-rail">
          <span className="bap__shot-item">
            <LayoutGrid size={14} strokeWidth={1.8} />
            Dashboard
          </span>
          <span className="bap__shot-item">
            <AppWindow size={14} strokeWidth={1.8} />
            Apps
          </span>
          <span className="bap__shot-item is-active">
            <ShieldCheck size={14} strokeWidth={1.8} />
            Policies
          </span>
          <span className="bap__shot-item">
            <KeyRound size={14} strokeWidth={1.8} />
            Authentication methods
          </span>
          <span className="bap__shot-item">
            <UserRound size={14} strokeWidth={1.8} />
            Users
          </span>
        </div>
        <div className="bap__shot-main">
          <div className="bap__shot-title">Policies</div>
          <div className="bap__shot-caption">Every sign-in is checked against these policies.</div>
          <div className="bap__shot-bar">
            <span className="bap__shot-field">
              <Search size={13} strokeWidth={2} />
              Search policies
            </span>
            <span className="bap__shot-chip">Active</span>
            <span className="bap__shot-cta">New policy</span>
          </div>
          <div className="bap__shot-table">
            <div className="bap__shot-row is-head">
              <span>Policy name</span>
              <span>Status</span>
            </div>
            <div className="bap__shot-row is-picked">
              <span className="bap__shot-link">HRMS from the offices</span>
              <StatusPill status="active" />
            </div>
            <div className="bap__shot-row">
              <span className="bap__shot-link">Corporate devices</span>
              <StatusPill status="inactive" />
            </div>
            <div className="bap__shot-row">
              <span className="bap__shot-link">Developer tools</span>
              <StatusPill status="draft" />
            </div>
          </div>
          <div className="bap__shot-rules">
            <div className="bap__shot-rule">
              <span>From the offices, on a trusted device</span>
              <DecisionChip decision="1fa" size="sm" />
            </div>
            <div className="bap__shot-rule">
              <span>From anywhere else</span>
              <DecisionChip decision="2fa" size="sm" />
            </div>
            <div className="bap__shot-rule">
              <span>From a blocked country</span>
              <DecisionChip decision="deny" size="sm" />
            </div>
          </div>
          <div className="bap__shot-setting">
            <span>Email alerts</span>
            <span className="bap__shot-switch is-on" />
          </div>
          <div className="bap__shot-run">
            <span>Checking access</span>
            <span className="bap__shot-track">
              <motion.span
                className="bap__shot-sweep"
                animate={still ? { x: '0%', width: '100%' } : { x: ['-100%', '250%'], width: '40%' }}
                transition={still ? { duration: 0 } : { duration: 1.6, ease: 'easeInOut', repeat: Infinity }}
              />
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function ThemeTab({ a }: { a: Appearance }) {
  const theme = themeOf(a)
  const surprise = () => {
    const pickOf = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]
    updateAppearance({
      accent: 'custom',
      hue: parseHue(FREE_BAND.from + Math.random() * (FREE_BAND.to - FREE_BAND.from)),
      intensity: parseIntensity(40 + Math.random() * 60),
      base: pickOf(BASES),
      sidebar: pickOf(SIDEBARS),
    })
  }
  return (
    <>
      {/* Only where the console can be dark (theme-mode.ts `CAN_BE_DARK`); a line that is light only has nothing to pick. */}
      {OFFERED_MODES.length > 1 && (
        <section className="bap__section" aria-labelledby="bap-mode">
          <div className="bap__sechead">
            <h2 id="bap-mode">Mode</h2>
            {isLocked('mode') && <LockedMark />}
          </div>
          <div
            className="bap__cards bap__cards--modes"
            role="radiogroup"
            aria-labelledby="bap-mode"
            aria-disabled={isLocked('mode') || undefined}
            onKeyDown={isLocked('mode') ? undefined : radioKeys(OFFERED_MODES, a.mode, (mode) => updateAppearance({ mode }))}
          >
            {OFFERED_MODES.map((m) => (
              <ModeCard key={m} mode={m} on={a.mode === m} disabled={isLocked('mode')} onPick={() => updateAppearance({ mode: m })} />
            ))}
          </div>
        </section>
      )}

      <section className="bap__section" aria-labelledby="bap-themes">
        <div className="bap__sechead">
          <h2 id="bap-themes">Theme</h2>
          <Button variant="ghost" size="sm" icon={Dices} onClick={surprise}>
            Surprise me
          </Button>
        </div>
        <div
          className="bap__cards bap__cards--3"
          role="radiogroup"
          aria-labelledby="bap-themes"
          onKeyDown={radioKeys(THEMES, THEMES.find((t) => t.id === theme) ?? THEMES[0], (t) => updateAppearance({ accent: t.accent, base: t.base, sidebar: t.sidebar }))}
        >
          {THEMES.map((t) => (
            <ThemeCard key={t.id} theme={t} on={theme === t.id} onPick={() => updateAppearance({ accent: t.accent, base: t.base, sidebar: t.sidebar })} />
          ))}
        </div>
      </section>

      <section className="bap__section" aria-labelledby="bap-custom">
        <div className="bap__sechead">
          <h2 id="bap-custom">Customize</h2>
          {theme === null && <Badge tone="neutral">Your own mix</Badge>}
        </div>
        <Field label="Accent">{(id) => <AccentPicker a={a} labelId={id} />}</Field>
        {a.accent === 'custom' && <CustomAccent a={a} />}
        <SegmentField label="Background" options={BASES} names={BASE_NAMES} value={a.base} onPick={(base) => updateAppearance({ base })} />
        <SegmentField label="Sidebar" options={SIDEBARS} names={SIDEBAR_NAMES} value={a.sidebar} onPick={(sidebar) => updateAppearance({ sidebar })} />
      </section>
    </>
  )
}

function DisplayTab({ a }: { a: Appearance }) {
  return (
    <>
      <section className="bap__section" aria-labelledby="bap-layout">
        <h2 id="bap-layout">Layout</h2>
        <SegmentField
          label="Density"
          locked={isLocked('density')}
          options={DENSITIES}
          names={DENSITY_NAMES}
          value={a.density}
          onPick={(density) => updateAppearance({ density })}
        />
        <SegmentField label="Table rows" options={ROWS} names={ROWS_NAMES} value={a.rows} onPick={(rows) => updateAppearance({ rows })} />
      </section>
      <section className="bap__section" aria-labelledby="bap-text">
        <h2 id="bap-text">Text</h2>
        <SliderField label="Text size" value={a.text} min={TEXT_MIN} max={TEXT_MAX} step={1} unit=" px" onChange={(v) => updateAppearance({ text: parseTextSize(v) })} />
        <SegmentField label="Font" options={FONTS} names={FONT_NAMES} value={a.font} onPick={(font) => updateAppearance({ font })} />
      </section>
    </>
  )
}

function AccessibilityTab({ a }: { a: Appearance }) {
  const systemReduce = useSystemReducedMotion()
  const systemContrast = useSystemContrast()
  return (
    <>
      <section className="bap__section" aria-labelledby="bap-colour">
        <h2 id="bap-colour">Colour</h2>
        <SegmentField label="Status colours" options={STATUS_COLOURS} names={STATUS_NAMES} value={a.status} onPick={(status) => updateAppearance({ status })} />
        <SegmentField
          label="Contrast"
          extra={a.contrast === 'system' && systemContrast ? <Badge tone="neutral">More from this computer</Badge> : null}
          options={CONTRASTS}
          names={CONTRAST_NAMES}
          value={a.contrast}
          onPick={(contrast) => updateAppearance({ contrast })}
        />
        <SliderField label="Saturation" value={a.saturation} min={0} max={100} step={SATURATION_STEP} unit="%" onChange={(v) => updateAppearance({ saturation: parseSaturation(v) })} />
      </section>
      <section className="bap__section" aria-labelledby="bap-motion">
        <h2 id="bap-motion">Motion and timing</h2>
        <SegmentField
          label="Reduce motion"
          extra={a.motion === 'system' && systemReduce ? <Badge tone="neutral">On from this computer</Badge> : null}
          options={MOTION_PREFS}
          names={MOTION_NAMES}
          value={a.motion}
          onPick={(motion) => updateAppearance({ motion })}
        />
        <SegmentField label="Toast timing" options={TOAST_TIMINGS} names={TOAST_NAMES} value={a.toasts} onPick={(toasts) => updateAppearance({ toasts })} />
      </section>
      <section className="bap__section" aria-labelledby="bap-reading">
        <h2 id="bap-reading">Reading</h2>
        <SegmentField label="Focus ring" options={FOCUS_RINGS} names={FOCUS_NAMES} value={a.focus} onPick={(focus) => updateAppearance({ focus })} />
        <SegmentField label="Text spacing" options={SPACINGS} names={SPACING_NAMES} value={a.spacing} onPick={(spacing) => updateAppearance({ spacing })} />
        <SwitchRow label="Underline links" checked={a.underline} onChange={(underline) => updateAppearance({ underline })} />
      </section>
    </>
  )
}

function NavigationTab({ a }: { a: Appearance }) {
  const { showToast } = useBrand()
  const [rail, setRail] = useRail()
  const resetRail = () => {
    const before = rail
    setRail(RAIL_DEFAULT)
    showToast('Sidebar reset', { label: 'Undo', run: () => setRail(before) })
  }
  return (
    <>
      <section className="bap__section" aria-labelledby="bap-start">
        <div className="bap__sechead">
          <h2 id="bap-start">Start page</h2>
          {isLocked('start') && <LockedMark />}
        </div>
        <div
          className="bap__list"
          role="radiogroup"
          aria-labelledby="bap-start"
          aria-disabled={isLocked('start') || undefined}
          onKeyDown={isLocked('start') ? undefined : radioKeys(START_PAGES, a.start, (start) => updateAppearance({ start }))}
        >
          {START_PAGES.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={a.start === p}
              tabIndex={a.start === p ? 0 : -1}
              disabled={isLocked('start')}
              className={`bap__option${a.start === p ? ' is-on' : ''}`}
              onClick={() => updateAppearance({ start: p })}
            >
              <span className="bap__radio" aria-hidden />
              {START_NAMES[p]}
            </button>
          ))}
        </div>
      </section>
      <section className="bap__section" aria-labelledby="bap-sidebar">
        <h2 id="bap-sidebar">Sidebar</h2>
        <SwitchRow label="Start collapsed" checked={a.railCollapsed} onChange={(railCollapsed) => updateAppearance({ railCollapsed })} />
        <div className="bap__row">
          <span className="bap__label">Order and pages</span>
          <span className="bap__actions">
            <Button variant="neutral" size="sm" disabled={railIsDefault(rail)} onClick={resetRail}>
              Reset sidebar
            </Button>
            <Button variant="neutral" size="sm" onClick={requestSidebarEdit}>
              Customize sidebar
            </Button>
          </span>
        </div>
      </section>
    </>
  )
}

/* The Dashboard's own choices (dashboard/model.ts, the one place they are kept) and Auto-refresh. The editor stays on
   the Dashboard: Customize dashboard opens it there. */
function DashboardTab({ a, dash, setDash }: { a: Appearance; dash: DashPrefs; setDash: ReturnType<typeof useDash>[1] }) {
  const { go, showToast } = useBrand()
  const customize = () => {
    setDash((p) => ({ ...p, version: 'new' }))
    requestDashboardCustomize()
    go({ name: 'home' })
  }
  const resetBoards = () => {
    const before = dash
    setDash((p) => ({ ...defaultPrefs(), version: p.version, seen: p.seen, hinted: p.hinted }))
    showToast('Dashboard reset', { label: 'Undo', run: () => setDash(before) })
  }
  const boardsAtDefault = dash.boards.length === 1 && dash.own.length === 0 && dash.boards[0]?.id === defaultPrefs().boards[0].id
  return (
    <>
      <section className="bap__section" aria-labelledby="bap-dash">
        <h2 id="bap-dash">Dashboard</h2>
        <SegmentField
          label="Dashboard style"
          options={DASH_STYLES}
          names={DASH_STYLE_NAMES}
          value={dash.version}
          onPick={(version) => setDash((p) => ({ ...p, version }))}
        />
        {dash.version === 'new' && dash.boards.length > 1 && (
          <Field label="Open on">
            {(id) => (
              <div
                className="bap__list"
                role="radiogroup"
                aria-labelledby={id}
                onKeyDown={radioKeys(
                  dash.boards.map((b) => b.id),
                  dash.active,
                  (active) => setDash((p) => ({ ...p, active })),
                )}
              >
                {dash.boards.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={dash.active === b.id}
                    tabIndex={dash.active === b.id ? 0 : -1}
                    className={`bap__option${dash.active === b.id ? ' is-on' : ''}`}
                    onClick={() => setDash((p) => ({ ...p, active: b.id }))}
                  >
                    <span className="bap__radio" aria-hidden />
                    {b.name}
                  </button>
                ))}
              </div>
            )}
          </Field>
        )}
        <SegmentField
          label="Default range"
          options={RANGES.map((r) => r.value)}
          names={RANGE_NAMES}
          value={dash.range}
          onPick={(range) => setDash((p) => ({ ...p, range }))}
        />
        <SegmentField label="Auto-refresh" options={DASH_REFRESHES} names={REFRESH_NAMES} value={a.dashRefresh} onPick={(dashRefresh) => updateAppearance({ dashRefresh })} />
      </section>
      <section className="bap__section" aria-labelledby="bap-boards">
        <h2 id="bap-boards">Boards</h2>
        <div className="bap__row">
          <span className="bap__label">Widgets and layout</span>
          <span className="bap__actions">
            <Button variant="neutral" size="sm" disabled={boardsAtDefault} onClick={resetBoards}>
              Reset dashboard
            </Button>
            <Button variant="neutral" size="sm" onClick={customize}>
              Customize dashboard
            </Button>
          </span>
        </div>
      </section>
    </>
  )
}

function TablesTab({ a }: { a: Appearance }) {
  /* The two ways a change in the log reads, two hours ago, as examples beside the choice. */
  const now = new Date()
  const sample = new Date(now.getTime() - 2 * 3_600_000)
  const zone = zoneOf(a.timeZone)
  const example = a.times === 'exact' ? `${formatDate(sample, zone, a.dateFormat)}, ${formatClock(sample, zone, a.clock)}` : '2 h ago'
  return (
    <section className="bap__section" aria-labelledby="bap-tables">
      <h2 id="bap-tables">Tables</h2>
      <SegmentField
        label="Rows per page"
        locked={isLocked('pageSize')}
        options={PAGE_SIZE_OPTIONS}
        names={PAGE_SIZE_NAMES}
        value={String(a.pageSize)}
        onPick={(v) => updateAppearance({ pageSize: Number(v) as Appearance['pageSize'] })}
      />
      <SegmentField label="Library pages open as" options={LIB_STARTS} names={LIB_START_NAMES} value={a.libView} onPick={(libView) => updateAppearance({ libView })} />
      <SegmentField
        label="Time in tables"
        extra={<span className="bap__value">{example}</span>}
        options={TIMES_IN}
        names={TIMES_NAMES}
        value={a.times}
        onPick={(times) => updateAppearance({ times })}
      />
    </section>
  )
}

function SoundsTab({ a }: { a: Appearance }) {
  const [on, setOn] = useSoundSetting()
  return (
    <>
      <section className="bap__section" aria-labelledby="bap-sound">
        <h2 id="bap-sound">Sound</h2>
        <SwitchRow label="Sounds" checked={on} onChange={setOn} />
        <SliderField label="Volume" value={a.volume} min={0} max={100} step={10} unit="%" disabled={!on} onChange={(v) => updateAppearance({ volume: parseVolume(v) })} />
      </section>
      <section className="bap__section" aria-labelledby="bap-kinds">
        <h2 id="bap-kinds">What plays</h2>
        {SOUND_KINDS.map(({ kind, label, cue }) => (
          <div className="bap__row" key={kind}>
            <span className="bap__label">{label}</span>
            <span className="bap__actions">
              <IconButton icon={Play} label={`Play ${label.toLowerCase()}`} tone="ghost" disabled={!on} onClick={() => previewCue(cue)} />
              <Toggle checked={a[kind]} disabled={!on} onChange={(v) => updateAppearance({ [kind]: v } as Partial<Appearance>)} label={label} />
            </span>
          </div>
        ))}
        <div className="bap__row">
          <span className="bap__label">Warnings and errors</span>
          <span className="bap__actions">
            <IconButton icon={Play} label="Play warnings and errors" tone="ghost" disabled={!on} onClick={() => previewCue('warning')} />
            <Badge tone="neutral">Always on</Badge>
          </span>
        </div>
      </section>
    </>
  )
}

function RegionTab({ a }: { a: Appearance }) {
  const now = new Date()
  const zone = zoneOf(a.timeZone)
  const browser = zoneOf('browser')
  const zoneOptions = [
    { value: 'tenant', label: `Tenant (${zoneOf('tenant')})` },
    { value: 'browser', label: `This computer (${browser})` },
    ...TIME_ZONES.map((z) => ({ value: z, label: z })),
  ]
  const dateNames = Object.fromEntries(DATE_FORMATS.map((f) => [f, formatDate(now, zone, f)])) as Record<(typeof DATE_FORMATS)[number], string>
  return (
    <section className="bap__section" aria-labelledby="bap-region">
      <h2 id="bap-region">Region and time</h2>
      <Field
        label="Time zone"
        extra={isLocked('timeZone') ? <LockedMark /> : <span className="bap__value">{`${formatDate(now, zone, a.dateFormat)}, ${formatClock(now, zone, a.clock)}`}</span>}
      >
        {() => (
          <Picker
            label="Time zone"
            size="md"
            width="fill"
            disabled={isLocked('timeZone')}
            value={a.timeZone}
            options={zoneOptions}
            onChange={(v) => updateAppearance({ timeZone: parseZone(v) })}
          />
        )}
      </Field>
      <SegmentField label="Clock" locked={isLocked('clock')} options={CLOCKS} names={CLOCK_NAMES} value={a.clock} onPick={(clock) => updateAppearance({ clock })} />
      <SegmentField
        label="Date format"
        locked={isLocked('dateFormat')}
        options={DATE_FORMATS}
        names={dateNames}
        value={a.dateFormat}
        onPick={(dateFormat) => updateAppearance({ dateFormat })}
      />
      <SegmentField
        label="First day of week"
        locked={isLocked('weekStart')}
        options={WEEK_STARTS}
        names={WEEK_NAMES}
        value={a.weekStart}
        onPick={(weekStart) => updateAppearance({ weekStart })}
      />
    </section>
  )
}

export function AppearancePage({ tab: firstTab }: { tab?: AppearanceTab }) {
  const a = useAppearance()
  const systemReduce = useSystemReducedMotion()
  const { showToast } = useBrand()
  const [dash, setDash] = useDash()
  const [tab, setTab] = useState<AppearanceTab>(firstTab ?? 'theme')
  const panelId = useId()

  /* The console in miniature shows what the look tabs change; the others change pages it does not draw. */
  const picture = tab === 'theme' || tab === 'display' || tab === 'accessibility'
  /* The Dashboard tab's own choices live with the Dashboard (dashboard/model.ts): its Reset puts them back too. */
  const atDefault = tabAtReset(tab) && (tab !== 'dashboard' || dashAtDefault(dash))
  const reset = () => {
    const before = appearanceSnapshot()
    const dashBefore = dash
    resetAppearanceTab(tab)
    if (tab === 'dashboard') {
      const base = defaultPrefs()
      setDash((p) => ({ ...p, version: base.version, range: base.range, active: p.boards[0]?.id ?? base.active }))
    }
    showToast(`${TAB_NAMES[tab]} reset`, {
      label: 'Undo',
      run: () => {
        restoreAppearance(before)
        if (tab === 'dashboard') setDash(dashBefore)
      },
    })
  }

  return (
    <div className="bpage bap">
      <PageHead title="Preferences" caption="Only you see these, in this browser." />

      <Tabs
        name="Preferences"
        value={tab}
        options={APPEARANCE_TABS.map((t) => ({ value: t, label: TAB_NAMES[t] }))}
        onChange={setTab}
        panelId={panelId}
      />

      <div className="bap__cols">
        <div className="bap__form" id={panelId} role="tabpanel" aria-label={TAB_NAMES[tab]}>
          {tab === 'theme' && <ThemeTab a={a} />}
          {tab === 'display' && <DisplayTab a={a} />}
          {tab === 'accessibility' && <AccessibilityTab a={a} />}
          {tab === 'navigation' && <NavigationTab a={a} />}
          {tab === 'dashboard' && <DashboardTab a={a} dash={dash} setDash={setDash} />}
          {tab === 'tables' && <TablesTab a={a} />}
          {tab === 'sounds' && <SoundsTab a={a} />}
          {tab === 'region' && <RegionTab a={a} />}

          <div className="bap__foot">
            <Button variant="neutral" icon={RotateCcw} disabled={atDefault} onClick={reset}>
              Reset to default
            </Button>
          </div>
        </div>

        {picture && (
          <aside className="bap__preview" aria-label="Preview">
            <Preview still={a.motion === 'reduce' || systemReduce} />
          </aside>
        )}
      </div>
    </div>
  )
}
