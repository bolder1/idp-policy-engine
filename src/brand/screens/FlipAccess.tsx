import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useMemo, useState } from 'react'
import { AppWindow, Clock, Laptop, Network, SlidersHorizontal, X } from 'lucide-react'

import { Badge, Button, Chip } from '../kit'
import { EmptyState } from '../empty'
import { AppLogo } from '../logos/AppLogo'
import { Picker } from '../picker'
import { useBrand } from '../store'
import { DECISION_BADGE_TONE } from '../decision-words'
import { Coverage } from './Coverage'
import { FilterTabs } from './page-bar'
import { useSimEnv } from './sim-env'
import { DEVICE_PRESETS, type DevicePresetId } from './testing/device-presets'
import { ORIGIN_PRESETS, type OriginPresetId } from './testing/sign-in-form'
import {
  NO_CONDITIONS,
  TIME_PRESETS,
  accessByApp,
  conditionsSet,
  dependsWords,
  factsOfConditions,
  outcomeWords,
  ruleWords,
  type AccessConditions,
  type AccessRow,
  type GroupAccess,
  type PersonAccess,
  type TimePresetId,
} from './flip-access'
import './flip-access.css'

/* -----------------------------------------------------------------------------
   Flip access: the All policies page's Access view (rollout `flipAccess`,
   owner 7 Dec 2026; plan docs/superpowers/plans/2026-12-07-flip-access.md).

   A standing overview, not a sign-in: for an application, who gets in and how.
   One flip, By application and All applications. By application stacks the
   answers (Allow with 2FA, Allow on 1 factor, Deny, Depends, Not covered),
   each with its policy and rule, and the groups whose members get it as chips.
   A chip opens to its people; Users lists people instead. All applications is
   the Coverage matrix, and a cell opens By application on that pair.

   The library page's grammar: the page bar's segments, pickers and pills. The
   engine under it is the evaluator's own (flip-access.ts).
   -------------------------------------------------------------------------- */

type Shape = 'app' | 'all'
type Lens = 'groups' | 'users'

const SHAPES: { value: Shape; label: string }[] = [
  { value: 'app', label: 'By application' },
  { value: 'all', label: 'All applications' },
]

const LENSES: { value: Lens; label: string }[] = [
  { value: 'groups', label: 'Groups' },
  { value: 'users', label: 'Users' },
]

const ANY = ''

/* By application is off (owner, 7 Dec 2026: "By application looks bad, can remove, keep All applications only"). Access is
   the All applications matrix alone, and a cell opens what it always opened. Kept behind this one value, not deleted. */
const BY_APPLICATION: boolean = false

export function FlipAccess({ onNew, onNewFor }: { onNew: () => void; onNewFor?: (appId: string, groupId: string) => void }) {
  const store = useBrand()
  const reduce = useReducedMotion()
  const [shape, setShape] = useState<Shape>('app')
  const [appId, setAppId] = useState<string | null>(store.apps[0]?.id ?? null)
  const [hot, setHot] = useState<string | null>(null)

  if (store.apps.length === 0) {
    return (
      <EmptyState
        icon={AppWindow}
        title="No applications yet"
        blurb="Access lists who gets in to each application."
        action={
          <Button variant="secondary" onClick={() => store.go({ name: 'applications' })}>
            Go to applications
          </Button>
        }
      />
    )
  }

  if (!BY_APPLICATION) {
    return (
      <div className="bfa">
        <Coverage onNew={onNew} onNewFor={onNewFor} />
      </div>
    )
  }

  return (
    <div className="bfa">
      <div className="bfa__flip">
        <FilterTabs label="Access by" value={shape} options={SHAPES} onChange={setShape} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={shape}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.16 }}
        >
          {shape === 'app' ? (
            <ByApplication appId={appId ?? store.apps[0].id} onApp={(id) => { setAppId(id); setHot(null) }} hot={hot} />
          ) : (
            <Coverage
              onNew={onNew}
              onCell={(a, g) => {
                setAppId(a)
                setHot(g)
                setShape('app')
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function ByApplication({ appId, onApp, hot }: { appId: string; onApp: (id: string) => void; hot: string | null }) {
  const store = useBrand()
  const env = useSimEnv()
  const reduce = useReducedMotion()
  const [lens, setLens] = useState<Lens>('groups')
  const [condsOpen, setCondsOpen] = useState(false)
  const [conds, setConds] = useState<AccessConditions>(NO_CONDITIONS)
  /* The chip that is open, by row and group; the matrix's group arrives open. */
  const [open, setOpen] = useState<string | null>(null)

  const facts = useMemo(() => factsOfConditions(conds, store.zones), [conds, store.zones])
  const access = useMemo(
    () => accessByApp(store.policies, appId, store.users, store.groups, env, facts),
    [store.policies, appId, store.users, store.groups, env, facts],
  )

  const isOpen = (row: AccessRow, g: GroupAccess) => open === `${row.key}:${g.groupId}` || (open === null && hot === g.groupId)
  const toggle = (row: AccessRow, g: GroupAccess) => setOpen(isOpen(row, g) ? '' : `${row.key}:${g.groupId}`)
  const set = (patch: Partial<AccessConditions>) => setConds((c) => ({ ...c, ...patch }))
  const fold = { duration: reduce ? 0 : 0.18 }

  const appOptions = store.apps.map((a) => ({ value: a.id, label: a.name, art: <AppLogo appId={a.id} name={a.name} size={16} /> }))
  const rows = lens === 'groups' ? access.rows.filter((r) => r.groups.length > 0) : access.rows

  return (
    <div className="bfa__app">
      <div className="bfa__bar">
        <Picker label="Application" size="md" value={appId} options={appOptions} onChange={onApp} searchable />
        <FilterTabs label="List by" value={lens} options={LENSES} onChange={setLens} />
        <span className="bfa__barend">
          <Button variant="secondary" icon={SlidersHorizontal} pressed={condsOpen} expanded={condsOpen} onClick={() => setCondsOpen((o) => !o)}>
            Conditions
          </Button>
        </span>
      </div>

      <AnimatePresence initial={false}>
        {condsOpen && (
          <motion.div
            className="bfa__conds"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={fold}
          >
            <div className="bfa__condsrow">
              <Picker
                label="Network zone"
                prefix="Network zone"
                icon={Network}
                value={conds.origin ?? ANY}
                options={[{ value: ANY, label: 'Any' }, ...ORIGIN_PRESETS.map((o) => ({ value: o.id, label: o.label }))]}
                onChange={(v) => set({ origin: (v || null) as OriginPresetId | null })}
              />
              <Picker
                label="Device"
                prefix="Device"
                icon={Laptop}
                value={conds.device ?? ANY}
                options={[{ value: ANY, label: 'Any' }, ...DEVICE_PRESETS.map((d) => ({ value: d.id, label: d.label }))]}
                onChange={(v) => set({ device: (v || null) as DevicePresetId | null })}
              />
              <Picker
                label="Sign-in time"
                prefix="Sign-in time"
                icon={Clock}
                value={conds.time ?? ANY}
                options={[{ value: ANY, label: 'Any' }, ...TIME_PRESETS.map((t) => ({ value: t.id, label: t.label }))]}
                onChange={(v) => set({ time: (v || null) as TimePresetId | null })}
              />
              {conditionsSet(conds) && (
                <Button variant="ghost" icon={X} onClick={() => setConds(NO_CONDITIONS)}>
                  Clear
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bfa__rows" role="list" aria-label="Access">
        {rows.map((row) => (
          <section key={row.key} className="bfa__row" role="listitem">
            <RowHead row={row} />
            {lens === 'groups' ? (
              <>
                <div className="bfa__chips">
                  {row.groups.map((g) => (
                    <span key={g.groupId} className={`bfa__chip${hot === g.groupId ? ' is-hot' : ''}`}>
                      <Chip active={isOpen(row, g)} pressed={isOpen(row, g)} onClick={() => toggle(row, g)}>
                        {g.name}
                        {g.differs.length > 0 && <span className="bfa__mixed">Mixed</span>}
                      </Chip>
                    </span>
                  ))}
                </div>
                <AnimatePresence initial={false}>
                  {row.groups
                    .filter((g) => isOpen(row, g))
                    .map((g) => (
                      <motion.div
                        key={g.groupId}
                        className="bfa__fold"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={fold}
                      >
                        <People people={g.members} differs={g.differs} label={g.name} />
                      </motion.div>
                    ))}
                </AnimatePresence>
              </>
            ) : (
              <People people={row.people} differs={[]} label={row.policy?.policyName ?? 'Not covered'} showGroups />
            )}
          </section>
        ))}
        {access.empty.length > 0 && lens === 'groups' && (
          <p className="bfa__empty">No members: {access.empty.map((g) => g.name).join(', ')}</p>
        )}
      </div>
    </div>
  )
}

function RowHead({ row }: { row: AccessRow }) {
  const store = useBrand()
  const policy = row.policy
  return (
    <div className="bfa__rowhead">
      {row.outcome === 'depends' ? (
        <span className="bfa__depends">{dependsWords(row)}</span>
      ) : row.outcome === 'not-covered' ? (
        <Badge tone="neutral">Not covered</Badge>
      ) : (
        <Badge tone={DECISION_BADGE_TONE[row.outcome]}>{outcomeWords(row)}</Badge>
      )}
      {policy && (
        <span className="bfa__rule">
          <button
            type="button"
            className="bfa__link"
            onClick={() => store.go({ name: 'board', policyId: policy.policyId, ...(row.rule ? { rule: row.rule.id } : {}) })}
          >
            {policy.policyName}
            {row.rule && <span className="bfa__rulename"> · {ruleWords(row.rule)}</span>}
          </button>
        </span>
      )}
    </div>
  )
}

function People({ people, differs, label, showGroups = false }: { people: PersonAccess[]; differs: PersonAccess[]; label: string; showGroups?: boolean }) {
  const store = useBrand()
  const groupName = (id: string) => store.groups.find((g) => g.id === id)?.name ?? id
  const differing = new Set(differs.map((p) => p.id))
  return (
    <ul className="bfa__people" aria-label={label}>
      {people.map((p) => (
        <li key={p.id} className={`bfa__person${differing.has(p.id) ? ' is-differs' : ''}`}>
          <span className="bfa__name">{p.name}</span>
          {showGroups && <span className="bfa__groups">{p.groupIds.map(groupName).join(', ')}</span>}
          {differing.has(p.id) &&
            (p.outcome === '1fa' || p.outcome === '2fa' || p.outcome === 'deny' ? (
              <Badge tone={DECISION_BADGE_TONE[p.outcome]}>{outcomeWords(p)}</Badge>
            ) : p.outcome === 'not-covered' ? (
              <Badge tone="neutral">Not covered</Badge>
            ) : (
              <span className="bfa__depends">{outcomeWords(p)}</span>
            ))}
          {differing.has(p.id) && p.rule && <span className="bfa__groups">{ruleWords(p.rule)}</span>}
        </li>
      ))}
    </ul>
  )
}
