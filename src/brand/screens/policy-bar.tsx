import { FaceGlyph } from '../faces'
import { useEffect, useSyncExternalStore } from 'react'
import { AppWindow, ArrowLeft, Pencil, Users } from 'lucide-react'

import { appsLabel, appsOf, audienceSummary, type Policy } from '../data'
import { ChangeState } from '../leave-guard'
import { AppLogo } from '../logos/AppLogo'
import type { RuleSet } from '../policy-draft'
import { useBrand } from '../store'
import { Peek } from './peek'
import { StatusControl } from './status-control'

import './policy-bar.css'

/* The trail's unsaved edits, for the pill beside the status and for the status
   control, which says they are not included when it switches to monitoring —
   the same as the board's (Spec C §2.1).

   The bar and the builder are siblings in `BuilderPage` and the edits live in
   the builder's local draft, so the builder reports them through
   `<ReportUnsaved/>` and the bar subscribes. Which policy is unsaved, not bare
   edits, so a stale report cannot light another policy's bar. */
interface UnsavedReport {
  policyId: string
  edits: RuleSet
}

let unsavedReport: UnsavedReport | null = null
const unsavedListeners = new Set<() => void>()

const subscribeUnsaved = (l: () => void) => {
  unsavedListeners.add(l)
  return () => {
    unsavedListeners.delete(l)
  }
}

function setUnsaved(next: UnsavedReport | null) {
  if (next === unsavedReport) return
  unsavedReport = next
  unsavedListeners.forEach((l) => l())
}

/** Renders nothing; tells the policy bar the edits `policyId` holds unsaved, or
    undefined when it holds none. Keep `edits` by identity, so the bar hears of
    each change once. */
export function ReportUnsaved({ policyId, edits }: { policyId: string; edits: RuleSet | undefined }) {
  useEffect(() => {
    if (!edits) return
    const report = { policyId, edits }
    setUnsaved(report)
    return () => {
      if (unsavedReport === report) setUnsaved(null)
    }
  }, [policyId, edits])
  return null
}

/* -----------------------------------------------------------------------------
   The policy, above the builder.

   Its three facts — the name, the applications it covers, the people it governs
   — were scattered across three surfaces, and one of them was disguised as
   something else: the audience sat as a numbered card at the top of the rules
   list, which made the frame the rules are written inside look like the first
   step of writing them.

   It is not a step. It is the standing description of the policy, so it is one
   strip above the work with one way to change any of it.

   Both facts are now a NAME with a list behind it, not a measurement.

   "Protects: 1 application" answered a question nobody has. Which application
   is the question, and the answer was one click away in Edit details — so the
   applications are named and shown with their marks, and the audience is one
   count you can look inside rather than a row of chips that grows the strip
   every time somebody adds a group.
   -------------------------------------------------------------------------- */

export function PolicyBar({ policy }: { policy: Policy }) {
  const store = useBrand()
  const edits = useSyncExternalStore(
    subscribeUnsaved,
    () => (unsavedReport?.policyId === policy.id ? unsavedReport.edits : undefined),
    () => undefined,
  )
  const unsaved = edits !== undefined

  const { everyone, groupIds, userIds } = policy.audience
  /* One phrase for the selection, one number for its size. Two groups and a
     named person is "2 groups · 1 person", and how many people that actually
     reaches is the muted half — the count is context for the selection, not the
     other way round.

     Derived in `data.ts` rather than here, because the board's own bar prints
     the same four facts and the rules for them are exactly the kind of thing
     that drifts when it is copied. */
  const { label: audienceLabel, total, showTotal, nobody } = audienceSummary(policy.audience, store.groups, store.users)

  /* The system policy is the one that names no application and covers all of
     them. Every other policy names a list; this bar shows the first and counts
     the rest, which is what `appsLabel` spells. */
  const named = appsOf(policy, store.apps)
  const app = named[0] ?? null

  return (
    /* The trail's header, and only the trail's.

       It carried `floating` and `away` for the board, which lifted it out of
       the column, laid it over the canvas and slid it off the top in focus
       mode. The board has its own 48px row now — see `board/BoardBar.tsx` for
       why a shared component could not become one — so this is a plain strip
       above a scrolling column again, which is all it ever was here. */
    <header className="bpbar">
      <div className="bpbar__id">
        {/* With the heading, not in a toolbar of its own. The builder's top bar
            is about the rules; leaving `back` there meant a bar that existed
            for one arrow on any policy that had none. */}
        <button type="button" className="bpbar__back" aria-label="Back to policies" onClick={() => store.go({ name: 'policies' })}>
          <ArrowLeft size={16} strokeWidth={1.9} aria-hidden />
        </button>
        <h1>{policy.name}</h1>
        <StatusControl policyId={policy.id} edits={edits} />
        <ChangeState unsaved={unsaved} draft={!!policy.pendingDraft} />
        <span className="bpbar__type">{policy.type}</span>
      </div>

      <dl className="bpbar__facts">
        <div className={`bpbar__fact ${!app && !policy.isSystem ? 'is-empty' : ''}`}>
          <dt>
            <AppWindow size={12} strokeWidth={1.9} aria-hidden />
            Applications
          </dt>
          <dd>
            {policy.isSystem ? (
              <span className="bpbar__app">Every application</span>
            ) : app ? (
              /* Named, with its mark. A count answered a question nobody has —
                 WHICH application is the question, and the answer used to be a
                 click away in Edit details. */
              <span className="bpbar__app">
                <AppLogo appId={app.id} size={16} />
                {appsLabel(named)}
              </span>
            ) : (
              <em>None</em>
            )}
          </dd>
        </div>

        <div className={`bpbar__fact ${nobody ? 'is-empty' : ''}`} data-tour="audience">
          <dt>
            <Users size={12} strokeWidth={1.9} aria-hidden />
            Governs
          </dt>
          <dd>
            {nobody ? (
              <em>Nobody — these rules cannot run</em>
            ) : everyone ? (
              /* Nothing to look inside. "Everyone" has no list behind it, so it
                 does not pretend to be a control. */
              <span className="bpbar__app">
                Everyone
                <span className="bpbar__count">{total.toLocaleString()} people</span>
              </span>
            ) : (
              <Peek
                className="bpbar__peek"
                label={
                  <>
                    {audienceLabel}
                    {showTotal && <span className="bpbar__count">{total.toLocaleString()} people</span>}
                  </>
                }
              >
                {groupIds.length > 0 && (
                  <>
                    <p className="brpk__head">Groups</p>
                    <ul className="bpbar__alist">
                      {groupIds.map((id) => {
                        const g = store.groupById(id)
                        return (
                          <li key={id}>
                            <span className="bpbar__ai" aria-hidden>
                              <Users size={11} strokeWidth={2} />
                            </span>
                            <strong>{g.name}</strong>
                            <em>{g.memberCount.toLocaleString()}</em>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}

                {userIds.length > 0 && (
                  <>
                    <p className="brpk__head">Named people</p>
                    <ul className="bpbar__alist">
                      {userIds.map((id) => {
                        const u = store.userById(id)
                        return (
                          <li key={id}>
                            <span className="bpbar__ai is-person" aria-hidden>
                              <FaceGlyph name={u?.name ?? id} />
                            </span>
                            <strong>{u?.name ?? id}</strong>
                            {u && <em>{store.groupById(u.groupId).name}</em>}
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
              </Peek>
            )}
          </dd>
        </div>
      </dl>

      <div className="bpbar__acts">
        {/* The Board / Trail switch stood here and is hidden, not deleted.

            Two builders over one policy is a real thing this prototype argues
            for, and the trail still works — `BuilderPage` is mounted, the route
            resolves, and `/policies`' row menu still has "Open in trail" for
            anybody who needs to see it. What has gone is the switch that
            offered the choice on every policy, because offering it makes the
            second shape look like a setting somebody has to have an opinion
            about before they can start.

            Board is the one way in now, which it already was everywhere except
            here. Restoring the switch is uncommenting this block. */}

        {/* One button for all three facts. Three separate affordances — rename
            here, apps behind a dialog, audience in a drawer — was three places
            to remember for one idea: what this policy IS, as opposed to what
            its rules do. */}
        {/* The trail is the only builder that renders this bar now, so the
            ternary that asked which one you were in has gone with the caller
            it was asking about. */}
        <button
          type="button"
          className="bpbar__edit"
          onClick={() => store.go({ name: 'policy-details', policyId: policy.id, from: 'builder' })}
        >
          <Pencil size={12} strokeWidth={2} aria-hidden />
          Edit details
        </button>
      </div>
    </header>
  )
}
