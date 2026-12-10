import { BadgeCheck, Clock, Lock, UserCheck, UserX, Users, type LucideIcon } from 'lucide-react'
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
