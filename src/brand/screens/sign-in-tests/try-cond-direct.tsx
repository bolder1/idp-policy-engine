/* -----------------------------------------------------------------------------
   Test sign-in's Additional conditions as raw values (rollout `tryCondLooks`,
   Design only).

   Owner, 9 Dec 2026:
     "only show the raw values directly: IP, location, device health and type,
     and an attribute to select or add… the user just wants to test directly";
     "keep Direct + fill";
     "only show those conditions which are added inside the policy, and an
     option for adding additional attributes"; "what about trusted devices?";
     "can add icons"; "call it something else" (Edit details); "treat these two
     buttons as the primary option: fetch from the zones created, or fill
     manually".

   So in the `fill` look each library-backed group starts with a zone or a
   profile (this policy's first) that fills the raw fields under it, which stay
   open to change by hand (owner: "don't hide the options… the form should be
   filled or updated"). A change by hand clears the pick.

   So a group shows only for what this policy's rules check:
     Network         IP address and place.
     Device health   a sample device and the checks the policy's profiles read,
                     shown open (no Edit details).
     Trusted device  whether the device is registered to the person, and how
                     many they already have.
     Sign-in time    a date, a time and the time zone.
     Attributes      the ones the rules read, and Add attribute for others.
   Each label carries its icon. In the `fill` look, Network and the two device
   groups also fill from a zone or a profile, this policy's first.

   Every change goes through `onPatch` with `added` naming what is stated, so
   the summary and the run read it as they read the rows.
   -------------------------------------------------------------------------- */
import { useMemo, useState, type ReactNode } from 'react'
import {
  BadgeCheck,
  Ban,
  CircleHelp,
  Grid3x3,
  Laptop,
  LockOpen,
  ScanFace,
  ShieldAlert,
  ShieldX,
  Tablet,
  Bot,
  Clock,
  Cpu,
  Fingerprint,
  Globe,
  Hash,
  KeyRound,
  Layers,
  ListOrdered,
  Lock,
  MapPin,
  MonitorSmartphone,
  Network,
  Plus,
  ShieldCheck,
  Smartphone,
  Tag,
  X,
  type LucideIcon,
} from 'lucide-react'

import { USER_ATTR_KEYS, CUSTOM_ATTR_KEYS, attrLabel, type Rule } from '../../data'
import { kindFrom, type ProfileKind } from '../../condition-trim'
import { Button } from '../../kit'
import { Picker, type PickerOption } from '../../picker'
import { leaves } from '../../predicate'
import { useBrand } from '../../store'
import { AddressRow, AttrRow, DeviceRows, PlaceRow, Row, WhenControls } from '../testing/SignInFields'
import { DEVICE_ROWS, type DeviceRowId, type RowsRead } from '../testing/rows-read'
import { DEVICE_ROW_LABEL } from '../testing/sign-in-fields'
import { FieldIconContext, OptionIconContext } from '../testing/field-icons'
import type { FingerprintProfile } from '../../fingerprint'
import { NO_DEVICE_TOGETHER, devicesTogether } from './try-cond-state'
import { factsOf, typedAddressPatch, type FormField, type SignInForm } from '../testing/sign-in-form'
import { inMenuOrder, zonePick } from './condition-picks'
import './try-cond-rows.css'

export type CondLook = 'rows' | 'direct' | 'fill'

const ATTR_KEYS: readonly string[] = [...USER_ATTR_KEYS, ...CUSTOM_ATTR_KEYS]
const attrType = (key: string) => ((USER_ATTR_KEYS as readonly string[]).includes(key) ? 'user-attr' : 'custom-attr')

const ROW_ICON: Record<DeviceRowId, LucideIcon> = {
  platform: Cpu,
  'os-version': Hash,
  'device-type': Smartphone,
  integrity: ShieldCheck,
  'screen-lock': Lock,
  authenticator: KeyRound,
  agent: Bot,
  registered: BadgeCheck,
  'registered-count': ListOrdered,
}
type Source = string | null
/* Each detail's answers with a mark (owner, 9 Dec 2026: "can add icons… here as well"). */
const OPTION_ICONS: Record<string, LucideIcon> = {
  'device-type:Mobile': Smartphone,
  'device-type:Tablet': Tablet,
  'device-type:Laptop': Laptop,
  'integrity:intact': ShieldCheck,
  'integrity:rooted': ShieldAlert,
  'integrity:tampered': ShieldX,
  'integrity:emulated': MonitorSmartphone,
  'integrity:unreported': CircleHelp,
  'screen-lock:none': LockOpen,
  'screen-lock:pattern': Grid3x3,
  'screen-lock:pin': KeyRound,
  'screen-lock:biometric': ScanFace,
  'screen-lock:unreported': CircleHelp,
  'authenticator:installed': BadgeCheck,
  'authenticator:absent': Ban,
  'agent:installed': BadgeCheck,
  'agent:absent': Ban,
  'registered:yes': BadgeCheck,
  'registered:no': Ban,
}
const LABEL_ICONS: Record<string, LucideIcon> = {
  Zone: Globe,
  'Fill from profiles': Layers,
  'IP address': Network,
  Place: MapPin,
  Device: MonitorSmartphone,
  When: Clock,
  ...Object.fromEntries(DEVICE_ROWS.map((r) => [DEVICE_ROW_LABEL[r], ROW_ICON[r]])),
  ...Object.fromEntries(ATTR_KEYS.map((k) => [attrLabel(k), Tag])),
}

/* What the form states, as the rows name it. */
function addedOf(f: SignInForm, keys: readonly string[], kinds: { health: boolean; trusted: boolean }): string[] {
  const rows: string[] = []
  if (f.address.trim() || f.place.kind === 'custom') rows.push('zone')
  if (f.device.kind !== 'none') {
    if (kinds.health || !kinds.trusted) rows.push('fingerprint:health')
    if (kinds.trusted) rows.push('fingerprint:trusted')
  }
  if (f.date) rows.push('schedule')
  for (const k of keys) rows.push(`${attrType(k)}:${k}`)
  return inMenuOrder(rows)
}

function Group({ icon: Icon, title, aside, children }: { icon: LucideIcon; title: string; aside?: ReactNode; children?: ReactNode }) {
  return (
    <section className="tcd__group" aria-label={title}>
      <header className="tcd__head">
        <span className="tcd__title">
          <Icon size={14} strokeWidth={1.9} aria-hidden />
          {title}
        </span>
        {aside}
      </header>
      {children && <div className="tfields tcd__fields">{children}</div>}
    </section>
  )
}

/* A typed value, committed on leaving the box or Enter. */
function AttrValue({ label, value, disabled, onCommit }: { label: string; value: string; disabled?: boolean; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value)
  const flush = () => text !== value && onCommit(text.trim())
  return (
    <input
      type="text"
      className="tcd__value"
      aria-label={label}
      placeholder="Enter a value"
      autoComplete="off"
      spellCheck={false}
      disabled={disabled}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={flush}
      onKeyDown={(e) => e.key === 'Enter' && flush()}
    />
  )
}

export function TryCondDirect({
  look,
  form,
  rows: read,
  rules,
  onPatch,
}: {
  look: 'direct' | 'fill'
  form: SignInForm
  /** What this policy's rules check (rows-read.ts): which groups and device checks show. */
  rows: RowsRead
  rules?: readonly Rule[]
  onPatch: (p: Partial<SignInForm>, field: FormField) => void
}) {
  const { zones, fingerprints } = useBrand()

  /* What the rules check, and the library values they name (first in the fill pickers). */
  const checks = useMemo(() => {
    const modeOf = (id: string) => fingerprints.find((p) => p.id === id)?.mode
    const z = new Set<string>()
    const kinds: Record<ProfileKind, Set<string>> = {
      health: new Set(),
      trusted: new Set(),
    }
    let network = false
    for (const r of rules ?? [])
      for (const l of leaves(r.when)) {
        if (l.typeId === 'zone' || l.typeId === 'country' || l.typeId === 'state' || l.typeId === 'city') network = true
        if (l.typeId === 'zone') l.values.forEach((v) => z.add(v))
        if (l.typeId === 'fingerprint') l.values.forEach((v) => kinds[kindFrom(l, modeOf) ?? 'health'].add(v))
      }
    const anyKind = (k: ProfileKind) => kinds[k].size > 0 || (read.kinds?.has(k) ?? false)
    return {
      network: network || read.rows.has('place'),
      z,
      kinds,
      health: anyKind('health'),
      trusted: anyKind('trusted'),
    }
  }, [rules, fingerprints, read])

  const policyAttrs = useMemo(() => (read.attrs ?? []).map((a) => a.key), [read])
  /* Rows added by Add attribute: an attribute picked in the row (empty until then) and its value. */
  const [rowsAdded, setRowsAdded] = useState<readonly { id: number; key: string }[]>(() =>
    Object.keys(form.attributes ?? {})
      .filter((k) => !policyAttrs.includes(k))
      .map((key, i) => ({ id: i, key })),
  )
  /* The form taken back from outside (Reset): what was stated goes to nothing, and the rows and picks go with it. A row
     whose attribute is picked but not yet given a value states nothing, so that alone is not a reset. */
  const statedNow = form.added?.length ?? 0
  const [statedBefore, setStatedBefore] = useState(statedNow)
  const reset = statedBefore > 0 && statedNow === 0
  if (statedBefore !== statedNow) setStatedBefore(statedNow)
  if (reset && rowsAdded.length > 0) setRowsAdded([])
  const extra = rowsAdded.map((x) => x.key).filter(Boolean)
  const keys = [...policyAttrs, ...extra]
  /* The zone, and the device profiles, the fields were last filled from in the `fill` look. */
  const [src, setSrc] = useState<{ zone: Source }>({ zone: null })
  const [picked, setPicked] = useState<readonly string[]>([])
  /* The picked profiles have no one sample device that meets them all: the first is met, and the row says so. */
  const [apart, setApart] = useState(false)
  if (reset && (src.zone || picked.length > 0)) {
    setSrc({ zone: null })
    setPicked([])
    setApart(false)
  }
  /* A change by hand: the fields no longer say what the picked zone or profiles did. */
  const byHand = (k?: 'zone') => {
    if (k === 'zone') return src.zone !== null && setSrc({ zone: null })
    if (picked.length > 0) setPicked([])
    if (apart) setApart(false)
  }

  const write = (p: Partial<SignInForm>, field: FormField, nextExtra: readonly string[] = extra) => {
    const stated = [...policyAttrs, ...nextExtra].filter((k) => (p.attributes ?? form.attributes)?.[k]?.trim())
    onPatch(
      {
        ...p,
        added: addedOf({ ...form, ...p }, stated, checks),
      },
      field,
    )
  }

  const ordered = (xs: readonly { id: string; name: string }[], on: Set<string>): PickerOption[] =>
    [...xs]
      .sort((a, b) => Number(on.has(b.id)) - Number(on.has(a.id)))
      .map((x) => ({
        value: x.id,
        label: x.name,
        ...(on.has(x.id) ? { meta: 'In this policy' } : null),
      }))
  /* The group's first field in the `fill` look: Enter manually, then the library, this policy's first. */
  const sourcePick = (k: 'zone', label: string, list: readonly { id: string; name: string }[], on: Set<string>, onPick: (id: string) => void) => (
    <Row label={label}>
      <Picker
        label={label}
        placeholder={`Choose a ${label.toLowerCase()}`}
        searchable
        width="fill"
        size="sm"
        noun={`${label.toLowerCase()}s`}
        value={src[k] ?? null}
        options={ordered(list, on)}
        onChange={(id) => {
          setSrc((x) => ({ ...x, [k]: id }))
          onPick(id)
        }}
      />
    </Row>
  )
  const facts = factsOf(form, zones)
  const addressIssue = facts.issues.find((i) => i.field === 'address')?.message
  /* Every check and signal the policy's profiles read, both kinds; a trusted-device check always asks about registration. */
  const deviceRows = new Set(DEVICE_ROWS.filter((r) => read.device.has(r) || (checks.trusted && r === 'registered')))
  /* Both kinds in one list, this policy's first, each saying which kind it is. */
  const profileOptions: PickerOption[] = [...fingerprints]
    .filter((p) => (p.mode === 'device' ? checks.trusted : checks.health) || checks.kinds.health.has(p.id) || checks.kinds.trusted.has(p.id))
    .sort((a, b) => {
      const on = (p: FingerprintProfile) => Number(checks.kinds.health.has(p.id) || checks.kinds.trusted.has(p.id))
      return on(b) - on(a)
    })
    .map((p) => {
      const on = checks.kinds.health.has(p.id) || checks.kinds.trusted.has(p.id)
      const kind = p.mode === 'device' ? 'Trusted device' : 'Device health'
      return { value: p.id, label: p.name, meta: on ? `${kind} · In this policy` : kind, icon: p.mode === 'device' ? Fingerprint : MonitorSmartphone }
    })

  return (
    <FieldIconContext.Provider value={LABEL_ICONS}>
      <OptionIconContext.Provider value={OPTION_ICONS}>
        <div className="tcd">
          {checks.network && (
            <Group icon={Globe} title="Network">
              {look === 'fill' &&
                sourcePick('zone', 'Zone', zones, checks.z, (id) => {
                  const z = zones.find((x) => x.id === id)
                  const pick = z && zonePick(z)
                  if (pick) write(pick.patch, 'address')
                })}
              <AddressRow
                id="tcd-ip"
                form={form}
                error={addressIssue}
                onCommit={(v) => {
                  byHand('zone')
                  write(typedAddressPatch(v), 'address')
                }}
              />
              <PlaceRow
                id="tcd-place"
                form={form}
                facts={facts.facts}
                size="sm"
                onPatch={(p) => {
                  byHand('zone')
                  write({ place: p.place }, 'address')
                }}
              />
            </Group>
          )}

          {/* Device health and Trusted device are one device (owner, 9 Dec 2026: "merge both together… get everything done with one
              click or do things manually"): one Fill from profiles, both kinds, several at once, then every check and signal the
              policy reads, registration included. */}
          {(checks.health || checks.trusted) && (
            <Group icon={MonitorSmartphone} title="Device">
              {look === 'fill' && (
                <Row label="Fill from profiles">
                  <Picker
                    label="Fill from profiles"
                    placeholder="Choose device profiles"
                    searchable
                    multiple
                    width="fill"
                    size="sm"
                    noun="device profiles"
                    value={[...picked]}
                    options={profileOptions}
                    onChange={(id) => {
                      const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
                      setPicked(next)
                      const ps = next.map((x) => fingerprints.find((p) => p.id === x)).filter((p): p is FingerprintProfile => !!p)
                      const at = devicesTogether(ps)
                      setApart(!!at && !at.together)
                      write({ device: at ? at.device : { kind: 'none' } }, 'device')
                    }}
                  />
                  {apart && <span className="tfields__sub">{NO_DEVICE_TOGETHER}</span>}
                </Row>
              )}
              <DeviceRows
                id="tcd-device"
                form={form}
                rows={deviceRows}
                size="sm"
                alwaysOpen
                platformFirst
                /* The checks once there is a device to check: a profile filled it, or a platform or device was chosen (owner,
                   9 Dec 2026: "only show the rest when the user selects something from the parent"). */
                detailsShown={form.device.kind !== 'none'}
                toggle={['Show device checks', 'Hide device checks']}
                onPatch={(p) => {
                  if (!p.device) return
                  byHand()
                  write({ device: p.device }, 'device')
                }}
              />
            </Group>
          )}

          {read.rows.has('when') && (
            <Group icon={Clock} title="Sign-in time">
              <Row label="When">
                <WhenControls form={form} size="sm" onPatch={(p) => write(p, 'when')} />
              </Row>
            </Group>
          )}

          {/* The policy's attributes by name; others in rows of their own, the attribute picked in the row (owner, 9 Dec
            2026: "in Add attribute add a row where the user selects the attribute, and can add more"). */}
          <Group icon={Tag} title="Attributes">
            {policyAttrs.map((k) => (
              <AttrRow
                key={k}
                id={`tcd-attr-${k}`}
                label={attrLabel(k)}
                value={form.attributes?.[k] ?? ''}
                placeholder="Enter a value"
                onCommit={(v) => write({ attributes: { ...form.attributes, [k]: v } }, 'device')}
              />
            ))}
            {rowsAdded.map((row) => (
              <div key={row.id} className="tcd__pair">
                <Picker
                  label="Attribute"
                  placeholder="Attribute"
                  searchable
                  size="sm"
                  width="fill"
                  noun="attributes"
                  value={row.key || null}
                  options={ATTR_KEYS.filter((k) => k === row.key || !keys.includes(k)).map((k) => ({ value: k, label: attrLabel(k), icon: Tag }))}
                  onChange={(k) => {
                    const rest = { ...form.attributes }
                    const was = row.key ? rest[row.key] : undefined
                    if (row.key) delete rest[row.key]
                    if (was) rest[k] = was
                    const next = rowsAdded.map((x) => (x.id === row.id ? { ...x, key: k } : x))
                    setRowsAdded(next)
                    write({ attributes: rest }, 'device', next.map((x) => x.key).filter(Boolean))
                  }}
                />
                <AttrValue
                  key={row.key}
                  label={row.key ? `${attrLabel(row.key)} value` : 'Value'}
                  disabled={!row.key}
                  value={row.key ? (form.attributes?.[row.key] ?? '') : ''}
                  onCommit={(v) => row.key && write({ attributes: { ...form.attributes, [row.key]: v } }, 'device')}
                />
                <button
                  type="button"
                  className="tcd__remove"
                  aria-label={row.key ? `Remove ${attrLabel(row.key)}` : 'Remove this row'}
                  title="Remove"
                  onClick={() => {
                    const rest = { ...form.attributes }
                    if (row.key) delete rest[row.key]
                    const next = rowsAdded.filter((x) => x.id !== row.id)
                    setRowsAdded(next)
                    write({ attributes: rest }, 'device', next.map((x) => x.key).filter(Boolean))
                  }}
                >
                  <X size={14} strokeWidth={2} aria-hidden />
                </button>
              </div>
            ))}
            {keys.length < ATTR_KEYS.length && (
              <div className="tcd__more">
                <Button variant="ghost" size="sm" icon={Plus} onClick={() => setRowsAdded((x) => [...x, { id: Date.now(), key: '' }])}>
                  Add attribute
                </Button>
              </div>
            )}
          </Group>
        </div>
      </OptionIconContext.Provider>
    </FieldIconContext.Provider>
  )
}
