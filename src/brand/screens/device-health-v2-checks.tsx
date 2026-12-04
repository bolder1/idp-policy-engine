import { Apple, Laptop, Monitor, Smartphone } from 'lucide-react'
import type { Brand } from '../logos/BrandMark'
import { Badge } from '../kit'
import type { AttrConfigValue, ProfileMode } from '../fingerprint'
import { HEALTH_OSES, healthChecksFor, savedRows, type HealthOs } from '../device-health-v2'
import { LIST_COLUMNS, type Choice } from './device-profile-choices'
import { ChoiceTiles, VersionFloorNote } from './device-profile-parts'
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

/** The operating system, beside the name on the Profile step. */
export function OsPick({ value, onPick }: { value: HealthOs; onPick: (os: HealthOs) => void }) {
  return <ChoiceTiles legend="Operating system" options={osChoices()} value={value} onPick={onPick} />
}

export function HealthV2Checks({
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
            {checks.some((a) => a.config?.kind === 'version') && <VersionFloorNote />}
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
