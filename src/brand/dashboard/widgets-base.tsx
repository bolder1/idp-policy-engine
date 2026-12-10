import { AppWindow, BadgeCheck, Clock, KeyRound, Lock, Monitor, UserCheck, UserX, Users, type LucideIcon } from 'lucide-react'
import { Badge } from '../kit'
import { useBrand } from '../store'
import type { AppType } from '../data'
import { identityProviders } from '../admin/seed3-idp'
import { trustedDevices } from '../admin/seed3-ops'
import { adminScreen } from '../admin/pages'
import { CategoryBar, type Part } from './charts'
import { RAMP } from './format'
import { USER_STATES } from './seed'
import { useTile } from './tile-context'
import { BASE } from './base'
import { Clear, Count, Fit, Head, Legend, Mark, More, Row } from './widget-kit'

/* -----------------------------------------------------------------------------
   The widgets the phase 1 base brought (owner's sheet, 10 Dec 2026; base.ts):

   · Apps by type         the apps, split by the console's App Type.
   · Users by status      every user record, and the registered, onboarded, dormant, locked and disabled among them.
   · Identity providers   the providers people can sign in with besides miniOrange's own, by type.
   · Trusted devices      devices enrolled as trusted, and the ones waiting.

   Each reads the same seed the console's own page reads, so a change there shows here.
   -------------------------------------------------------------------------- */

const APP_TYPES: AppType[] = ['SAML/WS-FED', 'OAuth/OpenID', 'Desktop']

export function AppTypes() {
  return BASE ? <AppTypeCards /> : <AppTypeBar />
}

const APP_TYPE_ICON: Record<AppType, LucideIcon> = { 'SAML/WS-FED': AppWindow, 'OAuth/OpenID': KeyRound, Desktop: Monitor }

/* Revamped on the base (owner's review, 10 Dec: "redo this in a better way"): a card a type, side by side, with its icon,
   count and its share of the apps as a bar in its own colour. */
function AppTypeCards() {
  const store = useBrand()
  const { preview } = useTile()
  const total = store.apps.length
  return (
    <>
      <Head caption={`${total} apps`} />
      <div className="bdw-body">
        <ul className="bdw-tiles is-three">
          {APP_TYPES.map((t, i) => {
            const n = store.apps.filter((a) => a.type === t).length
            return (
              <li key={t}>
                <button type="button" onClick={preview ? undefined : () => store.go({ name: 'applications' })}>
                  <Mark icon={APP_TYPE_ICON[t]} tone="info" />
                  <b>
                    <Count value={n} />
                  </b>
                  <span>{t}</span>
                  <span className="bdw-tiles__share" aria-hidden>
                    <i style={{ width: `${total ? (n / total) * 100 : 0}%`, background: RAMP[i * 2] }} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}

function AppTypeBar() {
  const store = useBrand()
  const parts: Part[] = APP_TYPES.map((t, i) => ({ key: t, label: t, value: store.apps.filter((a) => a.type === t).length, color: RAMP[i * 2] }))
  return (
    <>
      <Head caption={`${store.apps.length} apps`} />
      <div className="bdw-body bdw-catbox">
        <CategoryBar parts={parts} label="Apps by type" />
        <Legend parts={parts} as="count" columns />
      </div>
    </>
  )
}

/* One row a state, its icon kept at every size (owner's review, 10 Dec: "add the icon in the minimum view"). No scrolling in
   a widget (his next review, same day): the six rows fit the tile, and a shorter tile shows the whole rows it has room for. */
export function UserStatus() {
  return BASE ? <UserStatusCards /> : <UserStatusRows />
}

function UserStatusCards() {
  const store = useBrand()
  const { preview } = useTile()
  const s = USER_STATES
  const rows: { key: string; label: string; value: number; icon: LucideIcon; tone: 'plain' | 'good' | 'warn' | 'bad' | 'info' }[] = [
    { key: 'total', label: 'All users', value: s.total, icon: Users, tone: 'info' },
    { key: 'registered', label: 'Registered', value: s.registered, icon: UserCheck, tone: 'good' },
    { key: 'onboarded', label: 'Onboarded', value: s.onboarded, icon: BadgeCheck, tone: 'good' },
    { key: 'dormant', label: 'Dormant', value: s.dormant, icon: Clock, tone: 'warn' },
    { key: 'locked', label: 'Locked', value: s.locked, icon: Lock, tone: 'bad' },
    { key: 'disabled', label: 'Disabled', value: s.disabled, icon: UserX, tone: 'plain' },
  ]
  /* Revamped on the base (owner's review, 10 Dec: "this is also bad … just revamp this widget"): all users as the tile's big number, then
     each state as a card with its icon, count and name. A grid, not a sideways scroll, because no widget scrolls (his
     ruling the same day); a short tile keeps the cards' first row. */
  const [all, ...states] = rows
  return (
    <>
      <Head />
      <div className="bdw-body bdw-people">
        <button type="button" className="bdw-people__all" onClick={preview ? undefined : () => store.go({ name: 'users' })}>
          <span className="bdw-people__count">
            <Count value={all.value} />
          </span>
          <span className="bdw-people__label">{all.label}</span>
        </button>
        <ul className="bdw-tiles">
          {states.map((r) => (
            <li key={r.key}>
              <button type="button" onClick={preview ? undefined : () => store.go({ name: 'users' })}>
                <Mark icon={r.icon} tone={r.tone} />
                <b>
                  <Count value={r.value} />
                </b>
                <span>{r.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <More onClick={() => store.go({ name: 'users' })}>Users</More>
    </>
  )
}

/* Design keeps the rows until the owner moves the revamp there. */
function UserStatusRows() {
  const store = useBrand()
  const { preview } = useTile()
  const s = USER_STATES
  const rows: { key: string; label: string; value: number; icon: LucideIcon; tone: 'plain' | 'good' | 'warn' | 'bad' | 'info' }[] = [
    { key: 'total', label: 'All users', value: s.total, icon: Users, tone: 'info' },
    { key: 'registered', label: 'Registered', value: s.registered, icon: UserCheck, tone: 'good' },
    { key: 'onboarded', label: 'Onboarded', value: s.onboarded, icon: BadgeCheck, tone: 'good' },
    { key: 'dormant', label: 'Dormant', value: s.dormant, icon: Clock, tone: 'warn' },
    { key: 'locked', label: 'Locked', value: s.locked, icon: Lock, tone: 'bad' },
    { key: 'disabled', label: 'Disabled', value: s.disabled, icon: UserX, tone: 'plain' },
  ]
  return (
    <>
      <Head />
      <div className="bdw-body">
        <Fit items={rows} pitch={40} className="bdw-status">
          {(r) => (
            <li key={r.key}>
              <button type="button" onClick={preview ? undefined : () => store.go({ name: 'users' })}>
                <Mark icon={r.icon} tone={r.tone} />
                <span className="bdw-status__label">{r.label}</span>
                <b>
                  <Count value={r.value} />
                </b>
              </button>
            </li>
          )}
        </Fit>
      </div>
      <More onClick={() => store.go({ name: 'users' })}>Users</More>
    </>
  )
}

export function Idps() {
  const store = useBrand()
  const page = adminScreen('identity-providers')
  /* miniOrange's own row is not one the admin configured. */
  const idps = identityProviders.use().filter((p) => !p.builtIn)
  return (
    <>
      <Head caption={`${idps.length} configured`} />
      <div className="bdw-body">
        {idps.length ? (
          <Fit items={idps} pitch={52}>
            {(p) => <Row key={p.id} title={p.name} sub={p.kind} trail={p.isDefault ? <Badge tone="neutral">Default</Badge> : undefined} />}
          </Fit>
        ) : (
          <Clear>No identity providers yet</Clear>
        )}
      </div>
      {page && <More onClick={() => store.go(page)}>Identity providers</More>}
    </>
  )
}

export function TrustedDevices() {
  const store = useBrand()
  const page = adminScreen('trusted-devices')
  const devices = trustedDevices.use()
  const enrolled = devices.filter((d) => d.enrolled).length
  /* Waiting first: they are the ones to act on. */
  const ordered = [...devices.filter((d) => !d.enrolled), ...devices.filter((d) => d.enrolled)]
  return (
    <>
      <Head caption={`${enrolled} enrolled, ${devices.length - enrolled} waiting`} />
      <div className="bdw-body">
        {devices.length ? (
          <Fit items={ordered} pitch={52}>
            {(d) => <Row key={d.id} title={d.name} sub={d.email} trail={<Badge tone={d.enrolled ? 'positive' : 'notice'}>{d.enrolled ? 'Enrolled' : 'Waiting'}</Badge>} />}
          </Fit>
        ) : (
          <Clear>No trusted devices yet</Clear>
        )}
      </div>
      {page && <More onClick={() => store.go(page)}>Trusted devices</More>}
    </>
  )
}
