import { useId, useState } from 'react'
import { useAttrIconsShown } from '../attr-icons'
import { Apple, BadgeCheck, Bug, Check, CornerDownRight, Fingerprint, KeyRound, Laptop, Lock, Monitor, MonitorSmartphone, PackageCheck, ScanFace, ShieldOff, Smartphone, type LucideIcon } from 'lucide-react'
import { BrandMark, type Brand } from '../logos/BrandMark'
import { Picker } from '../picker'
import { Badge, TipMark } from '../kit'
import { shows } from '../rollout'
import type { AttrConfigValue, ProfileMode } from '../fingerprint'
import { HEALTH_OKTA_WORDS, HEALTH_OSES, healthChecksFor, savedRows, type HealthAttr, type HealthOs, type HealthSource } from '../device-health-v2'
import { LIST_COLUMNS, checkName, versionError, type Choice } from './device-profile-choices'
import { AttrControl, ChoiceTiles, VersionFloorNote } from './device-profile-parts'
import { InlineRow } from './device-profile-wizard'
import './device-health-v2.css'

/* -----------------------------------------------------------------------------
   Device health v2's own parts (owner, 4 Dec 2026; device-health-v2.ts).

   The checks are the wizard's own check row (tick, name, `?`, the value at the
   row end), with one pill saying who reports the check, and Play Integrity's
   "App recognized by Google Play" nested under it while it is ticked. Compact
   layout only: the dev's Two-column one is not built.
   -------------------------------------------------------------------------- */

const OS_ICON = { android: Smartphone, ios: Apple, windows: Monitor, macos: Laptop }
/* The real marks (owner, 4 Dec 2026: "add real logos for each OS"). iOS and macOS share Apple's. */
const OS_BRAND: Record<HealthOs, Brand> = { android: 'android', ios: 'apple', windows: 'windows', macos: 'apple' }
const OS_SUMMARY: Record<HealthOs, string> = {
  android: 'Phones and tablets, through the app',
  ios: 'iPhones and iPads, through the app',
  windows: 'Windows computers',
  macos: 'Mac computers',
}

const osChoices = (): Choice<HealthOs>[] =>
  HEALTH_OSES.map((o) => {
    const n = healthChecksFor(o.id).length
    return {
      id: o.id,
      label: o.label,
      icon: OS_ICON[o.id],
      brand: OS_BRAND[o.id],
      summary: OS_SUMMARY[o.id],
      tip: `A device health covers one operating system. It can't be changed after saving.`,
      meta: `${n} ${n === 1 ? 'check' : 'checks'}`,
    }
  })

/* A dropdown, each option the OS's mark and name and nothing under it (owner, 8 Dec 2026:
   "Make it a dropdown with no subheading"). Design only (rollout.ts `deviceHealthOkta`). */
const OS_DROPDOWN = HEALTH_OKTA_WORDS

/** A one-platform device health profile's platform: its mark and name, as a pill (rollout.ts `healthProfilePage`). */
export function PlatformPill({ os }: { os: HealthOs }) {
  return (
    <Badge className="dh4__pill">
      <BrandMark brand={OS_BRAND[os]} size={12} />
      {HEALTH_OSES.find((o) => o.id === os)?.label ?? os}
    </Badge>
  )
}

/** The operating system, beside the name on the Profile step. */
export function OsPick({ value, onPick }: { value: HealthOs; onPick: (os: HealthOs) => void }) {
  if (!OS_DROPDOWN) return <ChoiceTiles legend="Operating system" options={osChoices()} value={value} onPick={onPick} />
  return (
    <div className="bfp2__field dh2__os">
      <span>Operating system</span>
      <Picker
        label="Operating system"
        size="md"
        width="fill"
        value={value}
        options={HEALTH_OSES.map((o) => ({ value: o.id, label: o.label, art: <BrandMark brand={OS_BRAND[o.id]} size={16} /> }))}
        onChange={(v) => onPick(v as HealthOs)}
      />
    </div>
  )
}

/* --- The checks as one list (owner, 8 Dec 2026: "very unbalanced and bland … add some colours, some icons or
   logos"). Design only (rollout.ts `deviceHealthOkta`).

   One bordered list with three fixed tracks, so every row lines up whatever its name's length: the check (its
   icon in a tinted tile, the tick, the name), who reports it (the real marks: the miniOrange app, Google,
   Apple), and the requirement at the row end. A row with nothing to set leaves its end empty, inside the box.
   The tile takes its family's colour while the check is ticked and goes grey when it is not; the tick itself
   stays the kit's blue. Families: tampering (amber), unlocking (blue), the OS (its own mark), attestation by
   Google or Apple (green). ------------------------------------------------------------------------------- */

type Family = 'tamper' | 'unlock' | 'os' | 'attest'

const CHECK_LOOK: Record<string, { icon: LucideIcon; family: Family }> = {
  block_root: { icon: ShieldOff, family: 'tamper' },
  block_jailbreak: { icon: ShieldOff, family: 'tamper' },
  block_emulator: { icon: MonitorSmartphone, family: 'tamper' },
  block_simulator: { icon: MonitorSmartphone, family: 'tamper' },
  block_debugger_attached: { icon: Bug, family: 'tamper' },
  require_screen_lock: { icon: Lock, family: 'unlock' },
  require_biometrics_enrolled: { icon: Fingerprint, family: 'unlock' },
  min_os_version: { icon: Smartphone, family: 'os' },
  require_hardware_keystore: { icon: KeyRound, family: 'attest' },
  android_integrity_level: { icon: BadgeCheck, family: 'attest' },
  require_play_recognized_app: { icon: PackageCheck, family: 'attest' },
  require_app_attest: { icon: PackageCheck, family: 'attest' },
}

/** Design only (healthV2Final): the check's icon alone, and Reported by as logos. */
const FINAL = shows('healthV2Final')

/** Design only (rollout.ts `osMarkInPicker`): the OS version row shows a plain device, and its logo moves into the version picker. */
const OS_IN_PICKER = shows('osMarkInPicker')
const OS_DEVICE: Record<HealthOs, LucideIcon> = { android: Smartphone, ios: Smartphone, windows: Monitor, macos: Laptop }

function CheckTile({ attr, os }: { attr: HealthAttr; os: HealthOs }) {
  const look = CHECK_LOOK[attr.dbName] ?? { icon: BadgeCheck, family: 'attest' as const }
  /* Face ID is a face on an iPhone. */
  const Ico =
    os === 'ios' && attr.dbName === 'require_biometrics_enrolled' ? ScanFace : look.family === 'os' ? OS_DEVICE[os] : look.icon
  /* The Icons switch (attr-icons.ts, Design only). */
  if (!useAttrIconsShown()) return null
  return (
    <span className={`dh3__tile is-${look.family}`} aria-hidden>
      {look.family === 'os' && !OS_IN_PICKER ? <BrandMark brand={OS_BRAND[os]} size={16} /> : <Ico size={16} strokeWidth={1.8} />}
    </span>
  )
}

/* Google's "G", in its own colours, as the OS marks keep theirs. */
function GoogleMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden focusable="false">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.92l-3.88-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.26v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.26a12 12 0 0 0 0 10.76l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.26 6.62l4.01 3.1C6.22 6.88 8.87 4.77 12 4.77Z" />
    </svg>
  )
}

const SOURCE_MARKS: Record<HealthSource, ('app' | 'google' | 'apple')[]> = {
  App: ['app'],
  Google: ['google'],
  Apple: ['apple'],
  'App / Google': ['app', 'google'],
}

/* Who reports a check, one pill each, its logo and its full name (owner, 9 Dec 2026: "two pills with full name,
   we have space"). Every line since 9 Dec (rollout.ts `profilesAlike`). */
const SOURCE_NAME = { app: 'miniOrange app', google: 'Google', apple: 'Apple' } as const
function SourcePills({ source }: { source: HealthSource }) {
  return (
    <span className="dh4__pills">
      {SOURCE_MARKS[source].map((m) => (
        <Badge key={m} className="dh4__pill">
          {m === 'app' ? <BrandMark brand="miniorange" size={12} /> : m === 'google' ? <GoogleMark /> : <BrandMark brand="apple" size={12} />}
          {SOURCE_NAME[m]}
        </Badge>
      ))}
    </span>
  )
}

function SourceCell({ source }: { source: HealthSource }) {
  const marks = SOURCE_MARKS[source]
  if (FINAL && marks.length > 1) {
    /* Two sources, two logos and no names (as the policy table shows several applications); named on hover. */
    return (
      <span className="dh3__src is-logos" title={source} aria-label={source}>
        {marks.map((m) => (
          <span key={m} className="dh3__srclogo" aria-hidden>
            {m === 'app' ? <BrandMark brand="miniorange" size={14} /> : m === 'google' ? <GoogleMark /> : <BrandMark brand="apple" size={14} />}
          </span>
        ))}
      </span>
    )
  }
  return (
    <span className="dh3__src">
      <span className="dh3__srcmarks" aria-hidden>
        {SOURCE_MARKS[source].map((m) =>
          m === 'app' ? (
            <BrandMark key={m} brand="miniorange" size={14} />
          ) : m === 'google' ? (
            <GoogleMark key={m} />
          ) : (
            <BrandMark key={m} brand="apple" size={14} />
          ),
        )}
      </span>
      {source}
    </span>
  )
}

function CheckRow({
  attr,
  os,
  on,
  config,
  onToggle,
  onConfig,
}: {
  attr: HealthAttr
  os: HealthOs
  on: boolean
  config: Record<string, AttrConfigValue>
  onToggle: () => void
  onConfig: (id: string, v: AttrConfigValue) => void
}) {
  const descId = useId()
  const name = checkName(attr, config)
  const error = on ? versionError(attr, config) : null
  return (
    <li className={`dh3__row${on ? ' is-on' : ''}${attr.parent ? ' is-child' : ''}`}>
      <span className="dh3__check">
        {attr.parent && <CornerDownRight className="dh3__elbow" size={14} strokeWidth={1.8} aria-hidden />}
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          aria-describedby={descId}
          className={`dh3__tick${on ? ' is-on' : ''}`}
          onClick={onToggle}
        >
          <span className="bx-tick" aria-hidden>
            <Check size={11} strokeWidth={3.2} />
          </span>
          <CheckTile attr={attr} os={os} />
          <span className="dh3__name">{name}</span>
        </button>
        <TipMark text={attr.purpose} />
        <span id={descId} hidden>
          {attr.purpose}
        </span>
      </span>
      <SourceCell source={attr.source} />
      <span className="dh3__req">
        {attr.config && (
          <span className={on ? undefined : 'dh3__off'}>
            <AttrControl attr={attr} values={config} onChange={onConfig} />
          </span>
        )}
        {error && <span className="bfp2__fielderror">{error}</span>}
      </span>
    </li>
  )
}

function HealthCheckTable({
  os,
  picked,
  config,
  onToggle,
  onConfig,
}: {
  os: HealthOs
  picked: string[]
  config: Record<string, AttrConfigValue>
  onToggle: (id: string) => void
  onConfig: (id: string, v: AttrConfigValue) => void
}) {
  const checks = healthChecksFor(os)
  return (
    <div className={`dh3${FINAL ? ' is-final' : ''}`}>
      <ul className="dh3__list">
        <li className="dh3__row dh3__head" aria-hidden>
          <span>{LIST_COLUMNS.os.left}</span>
          <span>Reported by</span>
          <span>{LIST_COLUMNS.os.right}</span>
        </li>
        {checks
          .filter((a) => !a.parent || picked.includes(a.parent))
          .map((a) => (
            <CheckRow
              key={a.id}
              attr={a}
              os={os}
              on={picked.includes(a.id)}
              config={config}
              onToggle={() => onToggle(a.id)}
              onConfig={onConfig}
            />
          ))}
      </ul>
    </div>
  )
}

/** Every line since 9 Dec (rollout.ts `profilesAlike`): the checks in the trusted device signals' own row. */
const ALIKE = shows('profilesAlike')
/** Design only (rollout `healthLockLook`): a set answer is a dimmed field, its lock at the row's end as a trusted device's. */
const LOCK_LOOK = shows('healthLockLook')
/** Design only (rollout `healthTidy`): no source pills on the rows (the side note says who reports what), no lock, and a
    check with nothing to set says Enabled or Disabled. */
const TIDY = shows('healthTidy')

/* --- The checks as the signals list (owner, 9 Dec 2026: "the same UI as we have in trusted device… one for
   attribute, one for requirement"). Two columns: the check (tick, its icon, its name, its `?`, then who reports
   it, quiet), and the requirement at the row end. A check that only works with another ("App must be recognized by
   Google Play" with the integrity level) sits inside that one's row, as a smaller tick under its name, dimmed
   until that one is ticked (owner, 9 Dec 2026: as a row of its own it "can't be distinguished"; nested with an
   elbow it was "not clear"). Unticking the parent unticks it. --- */
/* What a check with nothing to set does, said once beside its name (owner, 9 Dec 2026: the name again was "useless,
   same content on both sides"): a check that blocks something blocks it when the app detects it; any other is required. */
const fixedAnswer = (a: HealthAttr) => (a.dbName.startsWith('block_') ? 'Block if detected' : 'Required')

function HealthCheckList({
  os,
  picked,
  config,
  onToggle,
  onConfig,
}: {
  os: HealthOs
  picked: string[]
  config: Record<string, AttrConfigValue>
  onToggle: (id: string) => void
  onConfig: (id: string, v: AttrConfigValue) => void
}) {
  const checks = healthChecksFor(os)
  /* Each call toggles against the latest ticks, so a pair in one press is two calls. */
  const toggle = (a: HealthAttr) => {
    const on = picked.includes(a.id)
    onToggle(a.id)
    if (on) for (const c of checks) if (c.parent === a.id && picked.includes(c.id)) onToggle(c.id)
  }
  const sub = (c: HealthAttr, parentOn: boolean) => {
    const on = parentOn && picked.includes(c.id)
    return (
      <span key={c.id} className={`dh4__sub${parentOn ? '' : ' is-off'}`}>
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          disabled={!parentOn}
          title={parentOn ? undefined : 'Tick the check above to set this'}
          className={`dh4__subtick${on ? ' is-on' : ''}`}
          onClick={() => onToggle(c.id)}
        >
          <span className="bx-tick" aria-hidden>
            <Check size={11} strokeWidth={3.2} />
          </span>
          <span>{checkName(c, config)}</span>
        </button>
        <TipMark text={c.purpose} />
        {!TIDY && <SourcePills source={c.source} />}
      </span>
    )
  }
  return (
    <div className="bfp2__checks dh4">
      <ul className={`bfp2__checklist bdpw__list${LOCK_LOOK && !TIDY ? '' : ' no-lock'}`}>
        <li className="bfp2__checkrow bdpw__colhead" aria-hidden>
          <span className="bdpw__colhead__left">{LIST_COLUMNS.os.left}</span>
          <span className="bdpw__colhead__right">{LIST_COLUMNS.os.right}</span>
        </li>
        {checks.filter((a) => !a.parent).map((a) => {
          const kids = checks.filter((c) => c.parent === a.id)
          return (
          <InlineRow
            key={a.id}
            attr={a}
            mode="os"
            on={picked.includes(a.id)}
            config={config}
            weights={{}}
            onToggle={() => toggle(a)}
            onConfig={onConfig}
            onWeight={() => {}}
            mark={<CheckTile attr={a} os={os} />}
            after={TIDY ? undefined : <SourcePills source={a.source} />}
            lockEnd={LOCK_LOOK && !TIDY && !a.config ? `${checkName(a, config)}: ${fixedAnswer(a)}, can't be changed` : undefined}
            fixed={
              a.config ? undefined : TIDY ? (
                <Badge tone={picked.includes(a.id) ? 'positive' : 'neutral'} className="dh4__state">
                  {picked.includes(a.id) ? 'Enabled' : 'Disabled'}
                </Badge>
              ) : (
                <span className={`dh4__fixed${LOCK_LOOK ? ' is-locked' : ''}`} aria-label={`${checkName(a, config)}: ${fixedAnswer(a)}`}>
                  <span>{fixedAnswer(a)}</span>
                  {!LOCK_LOOK && <Lock size={13} strokeWidth={2} aria-hidden />}
                </span>
              )
            }
            below={kids.length > 0 ? kids.map((c) => sub(c, picked.includes(a.id))) : undefined}
          />
          )
        })}
      </ul>
    </div>
  )
}

export function HealthV2Checks(props: {
  os: HealthOs
  picked: string[]
  config: Record<string, AttrConfigValue>
  /** Ticks or unticks one check, against the latest ticks. */
  onToggle: (id: string) => void
  onConfig: (id: string, v: AttrConfigValue) => void
}) {
  if (FORM) return <HealthCheckForm {...props} />
  if (ALIKE) return <HealthCheckList {...props} />
  return HEALTH_OKTA_WORDS ? <HealthCheckTable {...props} /> : <HealthV2ChecksStable {...props} />
}

/* --- The checks as a form (rollout `healthChecksForm`, Design only; owner, 17 Dec 2026: "we don't need the right side
   requirement part so we can treat it as a form only … move the dropdowns and select with the bigger text in the list").
   One column: each check is a tick and its name; a check with a value to set has its control under the name, lined up
   with the name's text; a check that works with another sits under that one. No column heads, no Enabled pills. --- */
const FORM = shows('healthChecksForm')
/** Two looks of the form (owner, 17 Dec 2026: "the dropdown where we have the 2 versions"): Vertical puts the value
    under the name, Horizontal beside it with every value lined up. A Look picker over the list (rollout
    `healthChecksLooks`, Design only). */
/** The Look picker is off on every line (owner, 17 Dec 2026: "remove this again"); Vertical stays. Kept, not dead. */
const LOOKS_PICKER: boolean = false
const LOOKS = LOOKS_PICKER && shows('healthChecksLooks')
/** A check that works with another hangs off it on a guide line, closer in (rollout `healthKidsLine`; owner, 17 Dec 2026). */
const KIDS_LINE = shows('healthKidsLine')
type FormLook = 'stacked' | 'inline'
const FORM_LOOKS: { value: FormLook; label: string }[] = [
  { value: 'stacked', label: 'Vertical' },
  { value: 'inline', label: 'Horizontal' },
]
const LOOK_KEY = 'health-checks-look'
const readLook = (): FormLook => {
  try {
    return localStorage.getItem(LOOK_KEY) === 'inline' ? 'inline' : 'stacked'
  } catch {
    return 'stacked'
  }
}

function HealthCheckForm({
  os,
  picked,
  config,
  onToggle,
  onConfig,
}: {
  os: HealthOs
  picked: string[]
  config: Record<string, AttrConfigValue>
  onToggle: (id: string) => void
  onConfig: (id: string, v: AttrConfigValue) => void
}) {
  const checks = healthChecksFor(os)
  const [look, setLook] = useState<FormLook>(() => (LOOKS ? readLook() : 'stacked'))
  const pickLook = (v: FormLook) => {
    setLook(v)
    try {
      localStorage.setItem(LOOK_KEY, v)
    } catch {
      /* storage off: the pick lasts the visit */
    }
  }
  /* Each call toggles against the latest ticks, so unticking a check unticks the ones that need it, one call each. */
  const toggle = (a: HealthAttr) => {
    const on = picked.includes(a.id)
    onToggle(a.id)
    if (on) for (const c of checks) if (c.parent === a.id && picked.includes(c.id)) onToggle(c.id)
  }
  const row = (a: HealthAttr, parentOn = true) => {
    const on = parentOn && picked.includes(a.id)
    const error = on ? versionError(a, config) : null
    const kids = checks.filter((c) => c.parent === a.id)
    return (
      <li key={a.id} className={`dh5__row${a.parent ? ' is-sub' : ''}${parentOn ? '' : ' is-off'}`}>
        <span className="dh5__line">
          <button
            type="button"
            role="checkbox"
            aria-checked={on}
            disabled={!parentOn}
            title={parentOn ? undefined : 'Tick the check above to set this'}
            className={`dh5__tick${on ? ' is-on' : ''}`}
            onClick={() => (a.parent ? onToggle(a.id) : toggle(a))}
          >
            <span className="bx-tick" aria-hidden>
              <Check size={11} strokeWidth={3.2} />
            </span>
            <span className="dh5__name">{checkName(a, config)}</span>
          </button>
          <TipMark text={a.purpose} />
        </span>
        {a.config && (
          <fieldset className="dh5__ctl" disabled={!on} title={on ? undefined : `Tick ${a.name} to set it`}>
            <AttrControl attr={a} values={config} onChange={onConfig} />
          </fieldset>
        )}
        {error && <span className="bfp2__checkerror dh5__error">{error}</span>}
        {kids.length > 0 && <ul className={`dh5__kids${KIDS_LINE ? ' is-lined' : ''}`}>{kids.map((c) => row(c, on))}</ul>}
      </li>
    )
  }
  return (
    /* Stacked, the look the owner kept (17 Dec 2026); the Inline try-out and its Look picker are gone. */
    <div className={`bfp2__checks dh5 is-${look}`}>
      {LOOKS && (
        <div className="dh5__look">
          <Picker size="sm" prefix="Look" label="Checks look" value={look} options={FORM_LOOKS} onChange={(v) => pickLook(v as FormLook)} />
        </div>
      )}
      <ul className="dh5__list">{checks.filter((a) => !a.parent).map((a) => row(a))}</ul>
    </div>
  )
}

function HealthV2ChecksStable({
  os,
  picked,
  config,
  onToggle,
  onConfig,
}: {
  os: HealthOs
  picked: string[]
  config: Record<string, AttrConfigValue>
  /** Ticks or unticks one check, against the latest ticks. */
  onToggle: (id: string) => void
  onConfig: (id: string, v: AttrConfigValue) => void
}) {
  const checks = healthChecksFor(os)
  const mode: ProfileMode = 'os'

  return (
    <div className="bfp2__checks dh2">
      <ul className="bfp2__checklist bdpw__list no-lock">
        <li className="bfp2__checkrow bdpw__colhead" aria-hidden>
          <span className="bdpw__colhead__left">{LIST_COLUMNS.os.left}</span>
          <span className="bdpw__colhead__right">
            {LIST_COLUMNS.os.right}
            {/* Okta's "OS version must be at least" says the floor on the row itself. */}
            {!HEALTH_OKTA_WORDS && checks.some((a) => a.config?.kind === 'version') && <VersionFloorNote />}
          </span>
        </li>
        {checks
          .filter((a) => !a.parent || picked.includes(a.parent))
          .map((a) => (
            <InlineRow
              key={a.id}
              attr={a}
              mode={mode}
              on={picked.includes(a.id)}
              config={config}
              weights={{}}
              onToggle={() => onToggle(a.id)}
              onConfig={onConfig}
              onWeight={() => {}}
              className={a.parent ? 'dh2__child' : undefined}
              after={<Badge className="dh2__src">{a.source}</Badge>}
            />
          ))}
      </ul>
    </div>
  )
}

/** The rows `device_assurance_posture_config` gets, for the dev team. Folded on Review. */
export function SavedRows({ os, enabled, config }: { os: HealthOs; enabled: string[]; config: Record<string, AttrConfigValue> }) {
  const rows = savedRows(os, enabled, config)
  return (
    <details className="dh2__rows">
      <summary>Saved rows</summary>
      <div className="dh2__tablewrap">
        <table className="dh2__table">
          <thead>
            <tr>
              <th>attribute_name</th>
              <th>attribute_value_type</th>
              <th>allowed_values</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.attribute_name}>
                <td>
                  <code>{r.attribute_name}</code>
                </td>
                <td>{r.attribute_value_type}</td>
                <td>
                  <code>{r.allowed_values}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
