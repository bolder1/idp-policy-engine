import { Database, KeyRound, Mail, MessageSquare, Radio, Server, ShieldCheck, type LucideIcon } from 'lucide-react'
import { Badge } from '../kit'
import { Face } from '../faces'
import { useBrand } from '../store'
import { HIDE_CHECKS } from '../tester'
import { fmt } from './format'
import { agoWord } from './seed'
import { personAt } from './sources'
import { useTile } from './tile-context'
import { BarList, Clear, Fit, Head, Mark, Row } from './widget-kit'
import { forRange } from './week'

/* -----------------------------------------------------------------------------
   Three widgets the team asked for (owner, 15 Dec 2026: "Service health (for on-premise), Most signed-in users,
   Suspicious sign-in activity"; rollout.ts dashboardOpsWidgets). On the phase 1 base's board (base.ts), and in
   Design's Add widgets on no board.

   · Service health               an on-premise install's own parts, up, slow or down now.
   · Most signed-in users         the people who signed in most across the range.
   · Suspicious sign-in activity  the sign-ins the signals flagged: who, from where and why.

   FABRICATED: the prototype models no servers and no per-person sign-in counts, so the figures are seed only.
   -------------------------------------------------------------------------- */

/* ---- service health ---------------------------------------------------------------------------------------------- */

type Health = 'down' | 'slow' | 'up'

const SERVICES: { id: string; name: string; detail: string; state: Health; checked: number; icon: LucideIcon }[] = [
  { id: 'sms', name: 'SMS gateway', detail: 'No reply since 09:40', state: 'down', checked: 1, icon: MessageSquare },
  { id: 'agent', name: 'Directory agent', detail: 'Replies in 1.8 s, usually 0.2 s', state: 'slow', checked: 1, icon: Radio },
  { id: 'idp', name: 'IdP server', detail: '3 of 3 nodes', state: 'up', checked: 1, icon: Server },
  { id: 'db', name: 'Database', detail: 'Primary and replica in step', state: 'up', checked: 2, icon: Database },
  { id: 'radius', name: 'RADIUS server', detail: 'Port 1812', state: 'up', checked: 2, icon: ShieldCheck },
  { id: 'smtp', name: 'Email (SMTP) relay', detail: 'Queue empty', state: 'up', checked: 3, icon: Mail },
  { id: 'license', name: 'License server', detail: 'Valid until 31 Mar 2027', state: 'up', checked: 5, icon: KeyRound },
]

const HEALTH: Record<Health, { word: string; badge: 'negative' | 'notice' | 'positive'; mark: 'bad' | 'warn' | 'good' }> = {
  down: { word: 'Down', badge: 'negative', mark: 'bad' },
  slow: { word: 'Slow', badge: 'notice', mark: 'warn' },
  up: { word: 'Up', badge: 'positive', mark: 'good' },
}

export function ServiceHealth() {
  const up = SERVICES.filter((s) => s.state === 'up').length
  return (
    <>
      <Head caption={`${up} of ${SERVICES.length} up`} />
      <div className="bdw-body">
        {/* Down first, then slow: the ones to act on. */}
        <Fit items={SERVICES} pitch={52}>
          {(s) => (
            <Row
              key={s.id}
              lead={<Mark icon={s.icon} tone={HEALTH[s.state].mark} />}
              title={s.name}
              sub={`${s.detail} · checked ${agoWord(s.checked)}`}
              trail={<Badge tone={HEALTH[s.state].badge}>{HEALTH[s.state].word}</Badge>}
            />
          )}
        </Fit>
      </div>
    </>
  )
}

/* ---- most signed-in users ---------------------------------------------------------------------------------------- */

/** Positions in the directory and their sign-ins in a week. */
const BUSIEST: { person: number; week: number }[] = [
  { person: 2, week: 184 },
  { person: 11, week: 152 },
  { person: 5, week: 131 },
  { person: 20, week: 117 },
  { person: 8, week: 96 },
  { person: 15, week: 88 },
  { person: 27, week: 71 },
]

export function TopUsers() {
  const store = useBrand()
  const { range, preview } = useTile()
  const items = BUSIEST.flatMap((b) => {
    const who = personAt(store.users, b.person)
    return who
      ? [
          {
            key: `${who.id}-${b.person}`,
            label: who.name,
            value: Math.max(1, forRange(b.week, range)),
            lead: <Face kind="user" name={who.name} decorative />,
            onClick: preview ? undefined : () => store.go({ name: 'users', q: who.name }),
          },
        ]
      : []
  })
  return (
    <>
      <Head caption="Sign-ins in the range" />
      <div className="bdw-body">{items.length ? <BarList items={items} format={fmt} /> : <Clear>No sign-ins yet</Clear>}</div>
    </>
  )
}

/* ---- suspicious sign-in activity --------------------------------------------------------------------------------- */

type Outcome = 'Blocked' | 'Asked for MFA' | 'Allowed'

const FLAGGED: { person: number; why: string; where: string; ago: number; outcome: Outcome }[] = [
  { person: 6, why: 'Impossible travel', where: 'Lagos, after Mumbai', ago: 14, outcome: 'Blocked' },
  { person: 19, why: 'Many failed tries, then a success', where: 'Frankfurt', ago: 52, outcome: 'Asked for MFA' },
  { person: 3, why: 'Anonymous network (Tor)', where: 'Unknown', ago: 95, outcome: 'Blocked' },
  { person: 24, why: 'New device and new country', where: 'São Paulo', ago: 210, outcome: 'Asked for MFA' },
  { person: 12, why: 'Outside usual hours', where: 'Austin, 03:12', ago: 480, outcome: 'Allowed' },
]

const OUTCOME_TONE: Record<Outcome, 'negative' | 'notice' | 'neutral'> = { Blocked: 'negative', 'Asked for MFA': 'notice', Allowed: 'neutral' }

export function Suspicious() {
  const store = useBrand()
  const { preview } = useTile()
  const rows = FLAGGED.flatMap((f) => {
    const who = personAt(store.users, f.person)
    return who ? [{ ...f, who }] : []
  })
  return (
    <>
      <Head caption="Flagged by sign-in signals" />
      <div className="bdw-body">
        {rows.length ? (
          <Fit items={rows} pitch={52}>
            {(r) => (
              <Row
                key={`${r.who.id}-${r.person}`}
                lead={<Face kind="user" name={r.who.name} decorative />}
                title={r.who.name}
                sub={`${r.why} · ${r.where} · ${agoWord(r.ago)}`}
                trail={<Badge tone={OUTCOME_TONE[r.outcome]}>{r.outcome}</Badge>}
                /* Dev handoff has no Sign-in activity (HIDE_CHECKS): the row leads to the person instead. */
                onClick={
                  preview
                    ? undefined
                    : HIDE_CHECKS
                      ? () => store.go({ name: 'users', q: r.who.name })
                      : () => store.go({ name: 'sign-in-activity', view: 'sign-ins', q: r.who.name })
                }
              />
            )}
          </Fit>
        ) : (
          <Clear>Nothing suspicious in the range</Clear>
        )}
      </div>
    </>
  )
}
