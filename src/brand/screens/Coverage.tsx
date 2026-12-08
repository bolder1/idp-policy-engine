import { motion } from 'motion/react'
import { useCallback, useMemo, useState } from 'react'
import { AppWindow, Plus, Users, ArrowLeftRight } from 'lucide-react'

import { Button, DecisionChip } from '../kit'
import { EmptyState } from '../empty'
import { AppLogo } from '../logos/AppLogo'
import { coversEveryApp, enforces, type AccessDecision, type App, type Group, type Policy, type Rule, type User } from '../data'
import { isPostSignIn } from '../post-sign-in'
import { whoPasses } from '../rule-who'
import { useBrand } from '../store'
import { AppsArt, GroupsArt } from '../empty-art'
import { NEW_EMPTY_ART } from '../empty-art-phase'
import { shows } from '../rollout'
import { DECISION_WORDS } from '../decision-words'
import { FilterTabs } from './page-bar'
import { ownerOf } from './app-policies'
import { ACCESS_CELLS, cellStory } from './access-cell'
import { AccessCellPeek } from './access-cell-peek'

/* -----------------------------------------------------------------------------
   Coverage.

   The policy list answers "what have we built". It cannot answer "what is
   unprotected", which is the question an admin actually loses sleep over — a
   list of nine policies looks reassuring whether it covers six app-group pairs
   or fifty.

   So: apps across, groups down, one cell per pair. A filled cell is governed
   and shows the outcome a sign-in would get. An empty cell is a group that can
   reach an app with nothing watching. Gaps are the default reading, not
   something you have to go and compute.

   The outcome in each cell is resolved the way the engine resolves it — the
   policies attached to that app, their rules walked top to bottom, first match
   wins. Draft and inactive policies are not counted as cover, because they do
   not evaluate.
   -------------------------------------------------------------------------- */

interface Cell {
  policy: Policy
  /** The strictest rule that can apply to this pair. */
  rule: Rule
  /** How many rules can apply at all. */
  rules: number
  decision: AccessDecision
  /* True when nothing but the always-on global policy reaches this pair. It is
     a fallback, not cover — counting it would report 100% governed for a tenant
     that has written no policy at all, which is the exact false comfort this
     screen exists to remove. */
  fallback: boolean
}

/* Four steps, not three, and `warn` sits ABOVE a bare allow.

   It grants exactly the same access, so on the axis of "who gets in" it is
   `1fa`. That is not the axis this number measures. What it measures is how
   much a rule DOES about a sign-in, because that is what says whether a change
   loosened something — and a rule that stops recording has loosened, even
   though nobody's access widened. */
const STRICTNESS: Record<AccessDecision, number> = { '1fa': 0, '2fa': 1, deny: 2 }

/* Can this rule apply to anyone in the group?

   Its Who decides, not its conditions. Yes when the group is covered — by
   everyone, by the group itself, or by "everyone except" another group — or
   when a person it names is a member. A rule for Finance does not paint the
   Legal row. */
function reachesGroup(r: Rule, group: Group, directory: User[]): boolean {
  if (whoPasses(r.who, { id: '', groupId: group.id })) return true
  return (r.who?.userIds ?? []).some((id) => {
    const u = directory.find((x) => x.id === id)
    return !!u && u.groupId === group.id && whoPasses(r.who, u)
  })
}

function match(p: Policy, app: App, group: Group, directory: User[]): Cell | null {
  /* `enforces`, not `!== 'inactive'`: a draft decides nothing either. Nor
     does a post sign-in policy, live or not: it acts after sign-in, and is
     never cover (post-sign-in.ts). */
  if (!enforces(p) || isPostSignIn(p)) return null
  /* `includes`, so one policy legitimately fills several columns of this grid.
     That used to be the argument AGAINST a list — a policy drawn three times
     looked like three decisions. It is one decision shown where it lands, and
     the grid is the surface that makes multi-app policies legible rather than
     the one they break. */
  if (!coversEveryApp(p) && !p.appIds.includes(app.id)) return null

  // Every rule that could apply, not just the first. Which one wins depends on
  // conditions evaluated at sign-in, so the honest static answer is the range —
  // and the number an admin acts on is the strictest thing that can happen.
  /* The audience test moved up: it is the POLICY that governs a group now, so
     a policy either covers this column or it does not, and every one of its
     rules covers it equally. Named individuals do not appear on this matrix at
     all — see the footnote the table renders under it. Within the policy, a
     rule's own Who narrows it again. */
  if (!p.audience.everyone && !p.audience.groupIds.includes(group.id)) return null
  const applicable = p.rules.filter((r) => r.enabled && reachesGroup(r, group, directory))
  if (applicable.length === 0) return null

  const worst = applicable.reduce((a, b) => (STRICTNESS[b.decision] > STRICTNESS[a.decision] ? b : a))
  return {
    policy: p,
    rule: worst,
    rules: applicable.length,
    decision: worst.decision,
    fallback: !!p.isSystem,
  }
}

function resolve(policies: Policy[], app: App, group: Group, directory: User[]): Cell | null {
  for (const p of policies) {
    if (p.isSystem) continue
    const hit = match(p, app, group, directory)
    if (hit) return hit
  }
  for (const p of policies) {
    if (!p.isSystem) continue
    const hit = match(p, app, group, directory)
    if (hit) return hit
  }
  return null
}

/* The tooltip on a cell. The rule count lives here rather than in the cell,
   which carries the outcome only. */
function cellTitle(c: Cell | null) {
  if (!c) return 'No policy covers this pair. Click to create one.'
  if (c.fallback) return `Only the ${c.policy.name} covers this pair.`
  const rules = `${c.rules} rule${c.rules === 1 ? '' : 's'}`
  return `${c.policy.name}: ${rules} can apply. Strictest: ${c.rule.name}.`
}

/* The cell's name for a screen reader under `accessCells`, where the press opens a peek instead of a title. */
function cellLabel(c: Cell | null, app: string, group: string, owned: boolean) {
  if (!c) return owned ? `${app}, ${group}: not covered. Show why.` : `${app}, ${group}: no policy. Create one.`
  if (c.fallback) return `${app}, ${group}: default policy only. Show details.`
  return `${app}, ${group}: ${DECISION_WORDS[c.decision]}. Show details.`
}

/* Apps as rows carry their logo too, as the app columns do (owner, 7 Dec 2026: "add the logos for each app here as well").
   Design only, with the Access view (rollout `flipAccess`). */
const ROW_LOGOS: boolean = shows('flipAccess')

export function Coverage({ onNew, onCell, onNewFor }: {
  /* Opening the naming form is the LIST's job, not this grid's.

     An uncovered cell used to navigate to a create SCREEN, which no longer
     exists — the form opens in place now, and the state that opens it lives on
     the screen that renders both this and the button. Passed down rather than
     duplicated here, so there is one form and one place it is opened from. */
  onNew: () => void
  /* Flip access's All applications (rollout `flipAccess`): a press opens that pair in By application instead of the
     builder. Left out, a press does what it always did. */
  onCell?: (appId: string, groupId: string) => void
  /* Access cells (rollout `accessCells`): a `+` on an application with no policy starts one with that application and
     group filled in. Left out, `+` opens the blank form as before. */
  onNewFor?: (appId: string, groupId: string) => void
}) {
  const store = useBrand()
  const [flipped, setFlipped] = useState(false)
  const [hover, setHover] = useState<{ a: number; g: number } | null>(null)
  /* The pressed cell, by app and group id (so a flip or a filter keeps it pointing at the same pair), and its button. */
  const [peek, setPeek] = useState<{ appId: string; groupId: string; el: HTMLElement; keyboard: boolean } | null>(null)
  const closePeek = useCallback(() => setPeek(null), [])

  const grid = useMemo(() => {
    const rows = store.groups.map((g) => ({
      group: g,
      cells: store.apps.map((a) => resolve(store.policies, a, g, store.users)),
    }))
    const all = rows.flatMap((r) => r.cells)
    const real = all.filter((c) => c && !c.fallback)
    return {
      rows,
      total: all.length,
      governed: real.length,
      mfa: real.filter((c) => c?.decision === '2fa').length,
      deny: real.filter((c) => c?.decision === 'deny').length,
    }
  }, [store.policies, store.apps, store.groups, store.users])

  const gaps = grid.total - grid.governed

  /* The applications drawn, by their index in `store.apps` (the grid's columns). The Covered applications filter that
     narrowed this went (owner, 7 Dec 2026: "covered application also bad, no use"). */
  const appIdx = useMemo(() => store.apps.map((_, i) => i), [store.apps])

  // Apps across and groups down, or the transpose. Same data either way; which
  // one reads better depends on whether you are auditing an app or a team.
  const shownApps = appIdx.map((i) => store.apps[i])
  const colHeads = flipped ? store.groups.map((g) => g.name) : shownApps.map((a) => a.name)
  const rowHeads = flipped ? shownApps : store.groups

  const appAt = (r: number, c: number) => appIdx[flipped ? r : c]
  const groupAt = (r: number, c: number) => (flipped ? c : r)
  const cellAt = (r: number, c: number) => grid.rows[groupAt(r, c)].cells[appAt(r, c)]

  function open(cell: Cell | null, r: number, c: number, el: HTMLElement, keyboard = false) {
    const app = store.apps[appAt(r, c)]
    const group = store.groups[groupAt(r, c)]
    if (onCell) {
      onCell(app.id, group.id)
      return
    }
    if (ACCESS_CELLS) {
      /* A `+` on an application with no policy starts one at once, as the owner asked; anything else peeks. */
      if (!cell && onNewFor && !ownerOf(app.id, store.policies)) {
        setPeek(null)
        onNewFor(app.id, group.id)
        return
      }
      setPeek((p) => (p && p.appId === app.id && p.groupId === group.id ? null : { appId: app.id, groupId: group.id, el, keyboard }))
      return
    }
    if (cell) store.go({ name: 'board', policyId: cell.policy.id })
    else onNew()
  }

  const peekStory = useMemo(() => {
    if (!peek) return null
    const ai = store.apps.findIndex((a) => a.id === peek.appId)
    const gi = store.groups.findIndex((g) => g.id === peek.groupId)
    if (ai < 0 || gi < 0) return null
    const cell = grid.rows[gi].cells[ai]
    return cellStory(store.apps[ai], store.groups[gi], cell?.policy ?? null, store.policies, store.users)
  }, [peek, grid, store.apps, store.groups, store.policies, store.users])

  /* A grid needs both axes. With no applications or no groups there is no pair
     to show, and an empty table would read as a glitch. */
  if (store.apps.length === 0 || store.groups.length === 0) {
    const noApps = store.apps.length === 0
    return (
      <EmptyState
        art={NEW_EMPTY_ART && (noApps ? <AppsArt /> : <GroupsArt />)} icon={noApps ? AppWindow : Users}
        title={noApps ? 'No applications yet' : 'No groups yet'}
        blurb={noApps ? 'Coverage shows each application against each group.' : 'Coverage shows each group against each application.'}
        action={
          noApps ? (
            <Button variant="secondary" onClick={() => store.go({ name: 'applications' })}>
              Go to applications
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <div className="bcov__stats">
        <Stat label="Pairs governed" value={grid.governed} of={grid.total} />
        <Stat label="MFA required" value={grid.mfa} tone="mfa" />
        <Stat label="Denied" value={grid.deny} tone="deny" />
        <Stat label="Uncovered pairs" value={gaps} warn={gaps > 0} />
      </div>

      {ACCESS_CELLS && (
        /* What runs down the side, said in words (owner, 7 Dec 2026, of the corner's Flip button: "don't like the flip
           option"). Same data either way; groups down for auditing a team, applications down for auditing an app. */
        <div className="bcov__tools">
          <FilterTabs
            label="Rows"
            value={flipped ? 'apps' : 'groups'}
            options={[
              { value: 'groups', label: 'Groups as rows' },
              { value: 'apps', label: 'Applications as rows' },
            ]}
            onChange={(v) => {
              setPeek(null)
              setFlipped(v === 'apps')
            }}
          />
        </div>
      )}

      <div className="bcov__wrap">
        <table className={`bcov${ROW_LOGOS ? ' is-centred' : ''}${ACCESS_CELLS ? ' has-cells' : ''}`} style={{ ['--cols' as string]: colHeads.length }}>
          <thead>
            <tr>
              <th className={`bcov__corner${ROW_LOGOS ? ' has-flip' : ''}`}>
                {/* Under `accessCells` the corner names the rows alone; the switch above the table turns them. */}
                {ACCESS_CELLS ? (
                  <span>{flipped ? 'Applications' : 'Groups'}</span>
                ) : (
                  <>
                    <span>{flipped ? 'Apps' : 'Groups'}</span>
                    <em>{flipped ? 'Groups' : 'Apps'}</em>
                  </>
                )}
                {/* Where the two axes meet (owner, 7 Dec 2026: "very easy to miss" at the foot): Flip axes, as a button. */}
                {ROW_LOGOS && !ACCESS_CELLS && (
                  <button type="button" className="bcov__flipbtn" title="Flip axes" aria-label="Flip axes" onClick={() => setFlipped((f) => !f)}>
                    <ArrowLeftRight size={13} strokeWidth={2} aria-hidden />
                    Flip
                  </button>
                )}
              </th>
              {colHeads.map((name, i) => (
                <th key={name} className={`bcov__colhead ${hover?.a === i ? 'is-hot' : ''}`}>
                  <span>
                    {!flipped && <AppLogo appId={shownApps[i].id} name={name} size={16} />}
                    {name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowHeads.map((row, r) => (
              <tr key={row.id}>
                <th className={`bcov__rowhead ${hover?.g === r ? 'is-hot' : ''}`}>
                  {ROW_LOGOS && flipped ? (
                    <span className="bcov__rowapp">
                      <AppLogo appId={row.id} name={row.name} size={16} />
                      {row.name}
                    </span>
                  ) : (
                    <span>{row.name}</span>
                  )}
                  {'memberCount' in row && <em>{row.memberCount.toLocaleString()} people</em>}
                </th>
                {colHeads.map((_, c) => {
                  const cell = cellAt(r, c)
                  const app = store.apps[appAt(r, c)]
                  const group = store.groups[groupAt(r, c)]
                  const peeked = !!peek && peek.appId === app.id && peek.groupId === group.id
                  const label = ACCESS_CELLS ? cellLabel(cell, app.name, group.name, !!ownerOf(app.id, store.policies)) : cellTitle(cell)
                  return (
                    <td key={c} className={hover && (hover.g === r || hover.a === c) ? 'is-cross' : undefined}>
                      <button
                        type="button"
                        className={`bcov__cell ${!cell ? 'is-empty' : cell.fallback ? 'is-fallback' : ''}${peeked ? ' is-peeked' : ''}`}
                        onMouseEnter={() => setHover({ a: c, g: r })}
                        onMouseLeave={() => setHover(null)}
                        /* `detail` is 0 for a click made with Enter or Space. */
                        onClick={(e) => open(cell, r, c, e.currentTarget, e.detail === 0)}
                        title={ACCESS_CELLS ? undefined : cellTitle(cell)}
                        aria-label={label}
                        aria-haspopup={ACCESS_CELLS && (cell || onNewFor === undefined || ownerOf(app.id, store.policies)) ? 'dialog' : undefined}
                        aria-expanded={ACCESS_CELLS ? peeked : undefined}
                      >
                        {!cell ? (
                          <Plus size={14} strokeWidth={2} aria-hidden />
                        ) : cell.fallback ? (
                          <span className="bcov__tag">Default</span>
                        ) : (
                          <DecisionChip decision={cell.decision} size="sm" />
                        )}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bcov__foot">
        <div className="bcov__legend">
          {ACCESS_CELLS ? (
            /* Worded: the cell's short chip, then what it means (rollout `accessCells`). */
            (['1fa', '2fa', 'deny'] as const).map((d) => (
              <span key={d}>
                <DecisionChip decision={d} size="sm" />
                {DECISION_WORDS[d]}
              </span>
            ))
          ) : (
            <span>
              <DecisionChip decision="1fa" size="sm" />
              <DecisionChip decision="2fa" size="sm" />
              <DecisionChip decision="deny" size="sm" />
            </span>
          )}
          <span>
            <span className="bcov__tag">Default</span>
            Default policy only
          </span>
          <span>
            <Plus size={14} strokeWidth={2} aria-hidden />
            No policy
          </span>
        </div>
        <p className="bcov__note">
          Each cell shows the strictest outcome a rule can give that pair. Draft and inactive
          policies and the default policy don't count as cover.
        </p>
      </div>

      {!ROW_LOGOS && (
        <button type="button" className="bcov__flip" onClick={() => setFlipped((f) => !f)}>
          Flip axes
        </button>
      )}

      {peek && peekStory && (
        <AccessCellPeek
          key={`${peek.appId}:${peek.groupId}`}
          story={peekStory}
          anchor={peek.el}
          onClose={closePeek}
          focusIn={peek.keyboard}
          onOpenPolicy={(policyId, rule) => {
            setPeek(null)
            store.go({ name: 'board', policyId, ...(rule ? { rule } : {}) })
          }}
          onCreate={() => {
            setPeek(null)
            if (onNewFor) onNewFor(peek.appId, peek.groupId)
            else onNew()
          }}
        />
      )}
    </motion.div>
  )
}

function Stat({
  label,
  value,
  of,
  tone,
  warn,
}: {
  label: string
  value: number
  of?: number
  tone?: string
  warn?: boolean
}) {
  return (
    <div className={`bcov__stat ${warn ? 'is-warn' : ''}`}>
      <span className="bcov__statlabel">{label}</span>
      <span className={`bcov__statvalue ${tone ? `is-${tone}` : ''}`}>
        {value}
        {of !== undefined && <em> / {of}</em>}
      </span>
    </div>
  )
}
