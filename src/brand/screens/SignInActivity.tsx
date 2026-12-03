import { Download, History, ListChecks, ListFilter, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { CantTell, DecisionBadge } from '../decision-badge'
import { EmptyState } from '../empty'
import { Badge, Button, SearchBox, Tabs, TipDot } from '../kit'
import { AppLogo } from '../logos/AppLogo'
import { Picker, type PickerOption } from '../picker'
import { PageHead } from '../Shell'
import { useBrand } from '../store'
import { SAMPLE_DAY } from './monitor-sample'
import { PageBar } from './page-bar'
import { useSimEnv } from './sim-env'
import { NO_FILTER, activityCsv, changesCsv, filterActivity, reasonCounts, signInActivity, type ActivityFilter, type ActivityRow } from './sign-in-tests/activity'
import { SignInRow } from './sign-in-tests/activity-row'
/* Preferences → Region and time and Tables' Time in tables (Design only): the screens' own words at the defaults. */
import { changeTime, signInTime } from '../region-time'
import { DENY_REASON_WORD, type DenyReason } from './testing/deny-reason'
import { formatCount } from './testing/test-dock'
import { useTestingSession } from './testing/session-state'
import { formOf } from './testing/sign-in-form'
import { ActivityArt } from '../empty-art'
import { NEW_EMPTY_ART } from '../empty-art-phase'
import './sign-in-tests/sign-in-activity.css'
import { Pager } from '../pager'
import { shows } from '../rollout'
import { useConsoleVersion } from '../console/version'
import { ReportBanner } from '../user-dash/ReportBanner'

/* The Dashboard's one story (rollout.ts dashboardOneStory): the page says the week's weighted totals, the numbers the
   Dashboard prints, beside the sample it lists, and opens on a reason the Dashboard sends. Design only. */
const ONE_STORY: boolean = shows('dashboardOneStory')
/* rollout.ts oldPoliciesDecide: apps still on their old policy are not in the week, so the caption does not say "every
   application". Design only. */
const CAPTION = shows('oldPoliciesDecide') ? 'The week’s sign-ins your policies decide, and why any were refused.' : 'The week’s sign-ins across every application, and why any were refused.'
/* The proposed User Dashboard's report line (user-dash/). Design only. */
const USER_DASH: boolean = proposedOnly('userDashboard')
/* The Proposed console's rail follows the page's own view tab, so there the tab opens the route (console/). Design only. */
const CONSOLE_PROPOSED: boolean = shows('consoleProposed')
import { PAGE_SIZES, PAGINATION, usePaged } from '../pager-state'
import { proposedOnly } from '../console/proposed-only'

/* -----------------------------------------------------------------------------
   Sign-in activity: the week's sign-ins across every application, and why any
   were refused (the design repo's "investigate a failed sign-in", Journey 4).

     HEAD   the title, a way back to Policies.
     BAR    search, Result, Reason, Application.
     TABLE  when, person, application, from, result, reason, decided by.
     DETAIL a row opens in place: what decided it, the reason with its
            reference, Open in Access checks (the same sign-in in the form,
            for Run to play) and Copy summary for a ticket.

   A sample, and it says so: the sign-ins are modelled (test-dock.ts), not read
   from a log this prototype does not have. The reason is admin and help desk
   only (owner, 5 Oct 2026) — this page is theirs.
   -------------------------------------------------------------------------- */

const RESULTS: PickerOption[] = [
  { value: 'all', label: 'All results' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'allowed', label: 'Allowed' },
]

/** Save text as a file: a link to a blob, pressed and let go. */
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

type View = 'sign-ins' | 'changes'
const VIEWS: { value: View; label: string; icon: LucideIcon }[] = [
  { value: 'sign-ins', label: 'Sign-ins', icon: ListChecks },
  { value: 'changes', label: 'Policy changes', icon: History },
]

/* The route's way in (spec APP-POLICY-TAB.md §8.1): an application's Policies tab opens it narrowed to that
   application with every result, or on Policy changes searched for its policy. Read once, on arrival; from there
   the filters are the page's own. Opened anywhere else, it starts on the blocked sign-ins, as it always has. */
export function SignInActivity({ appId, view: startView, q, from, reason }: { appId?: string; view?: View; q?: string; from?: { appId: string }; reason?: DenyReason } = {}) {
  const { policies, apps, zones, go, changeLog } = useBrand()
  /* Opened from an application's Policies tab: the crumb goes back there while the application exists, else to Policies. */
  const fromApp = from ? apps.find((a) => a.id === from.appId) : undefined
  const crumb = fromApp
    ? { label: fromApp.name, onClick: () => go({ name: 'application', appId: fromApp.id, tab: 'policies' }) }
    : { label: 'Policies', onClick: () => go({ name: 'policies' }) }
  const [view, setView] = useState<View>(startView ?? 'sign-ins')
  const [consoleVersion] = useConsoleVersion()
  const proposed = CONSOLE_PROPOSED && consoleVersion === 'proposed'
  /* In Proposed the view is the route's: the tab navigates, the rail follows, and the page stays mounted. */
  useEffect(() => {
    if (proposed) setView(startView ?? 'sign-ins')
  }, [proposed, startView])
  const env = useSimEnv()
  const session = useTestingSession()
  const rows = useMemo(() => signInActivity(policies, env, SAMPLE_DAY, apps), [policies, env, apps])
  const [filter, setFilter] = useState<ActivityFilter>({
    ...NO_FILTER,
    q: q ?? '',
    appId: appId ?? 'all',
    result: appId && !(ONE_STORY && reason) ? 'all' : 'blocked',
    reason: ONE_STORY && reason ? reason : 'all',
  })
  const [open, setOpen] = useState<string | null>(null)
  const shown = useMemo(() => filterActivity(rows, filter), [rows, filter])
  /* Counted over the sign-ins the application and the search leave — the rows a chip narrows — so a page opened on one
     application says that application's reasons, not the tenant's. */
  const why = useMemo(() => {
    const left = filterActivity(rows, { ...NO_FILTER, appId: filter.appId, q: filter.q })
    return ONE_STORY ? weightedReasons(left) : reasonCounts(left)
  }, [rows, filter.appId, filter.q])
  /* The sign-ins the sample stands for: the week's, and the ones the filters leave (dashboardOneStory). */
  const weekTotal = useMemo(() => weightOf(rows), [rows])
  const shownTotal = useMemo(() => weightOf(shown), [shown])
  const changes = useMemo(() => {
    const needle = filter.q.trim().toLowerCase()
    return changeLog.filter((c) => !needle || `${c.policyName} ${c.by} ${c.lines.join(' ')}`.toLowerCase().includes(needle))
  }, [changeLog, filter.q])
  const set = (p: Partial<ActivityFilter>) => setFilter((f) => ({ ...f, ...p }))
  /* Both tabs page (pager.tsx, Design only); a new search or filter starts at page 1. */
  const pagedSignIns = usePaged(shown, PAGE_SIZES[0], filter)
  const pagedChanges = usePaged(changes, PAGE_SIZES[0], filter.q)

  const appOptions: PickerOption[] = useMemo(
    () => [{ value: 'all', label: 'All applications' }, ...apps.filter((a) => rows.some((r) => r.appId === a.id)).map((a) => ({ value: a.id, label: a.name }))],
    [apps, rows],
  )

  const openInChecks = (r: ActivityRow) => {
    session.load(formOf(r.facts, zones))
    go({ name: 'sign-in-tests' })
  }

  /* Nothing of the tenant's own yet, only the system policy: no application is being decided by a policy, so there are
     no sign-ins and no changes to list. The modelled sample belongs to a tenant that has policies. */
  if (policies.every((p) => p.isSystem)) {
    return (
      <div className="bpage sia">
        <PageHead title="Sign-in activity" caption={CAPTION} crumb={crumb} />
        <div className="btable-wrap">
          <EmptyState
            art={NEW_EMPTY_ART && <ActivityArt />} icon={ListChecks}
            title="No sign-ins to show yet"
            blurb="Sign-ins and policy changes appear here once a policy is deciding sign-ins to an application."
            action={
              <Button variant="secondary" onClick={() => go({ name: 'policies' })}>
                Go to policies
              </Button>
            }
          />
        </div>
      </div>
    )
  }

  return (
    <div className="bpage sia">
      <PageHead
        title="Sign-in activity"
        caption={CAPTION}
        crumb={crumb}
      />
      {USER_DASH && <ReportBanner />}
      <Tabs<View> className="bx-tabs--line sia__tabs" name="View" value={view} onChange={(v) => (proposed ? go({ name: 'sign-in-activity', appId, view: v, q, from }) : setView(v))} options={VIEWS} />
      <PageBar
        left={
          <>
            <SearchBox value={filter.q} onChange={(q) => set({ q })} placeholder={view === 'sign-ins' ? 'Search by person, application or place…' : 'Search by policy, person or change…'} label="Search sign-in activity" />
            {view === 'sign-ins' && (
              <span className={`btoolbar__filter bbar__filter ${filter.result !== 'all' ? 'is-set' : ''}`}>
                <Picker label="Filter by result" size="md" icon={ListFilter} prefix="Result" value={filter.result} options={RESULTS} onChange={(v) => set({ result: v as ActivityFilter['result'] })} />
              </span>
            )}
            {view === 'sign-ins' && (
            <span className={`btoolbar__filter bbar__filter ${filter.appId !== 'all' ? 'is-set' : ''}`}>
              <Picker label="Filter by application" size="md" prefix="Application" value={filter.appId} options={appOptions} onChange={(v) => set({ appId: v })} searchable />
            </span>
            )}
          </>
        }
        right={
          <>
            <Button variant="secondary" icon={Download} onClick={() => (view === 'sign-ins' ? download('sign-in-activity.csv', activityCsv(shown)) : download('policy-changes.csv', changesCsv(changes)))}>
              Export
            </Button>
            <Badge tone="neutral">Sample</Badge>
            <TipDot text="Modelled sign-ins on every application, from eight places. Nothing is read from real sign-ins." label="About the sample" />
          </>
        }
      />

      {view === 'sign-ins' && why.length > 0 && (
        <div className="sia__why" role="group" aria-label="Why they were blocked">
          <span className="sia__whylabel">Why they were blocked</span>
          {why.map((w) => (
            <button key={w.reason} type="button" className="sia__chip" aria-pressed={filter.reason === w.reason} onClick={() => set({ reason: filter.reason === w.reason ? 'all' : w.reason, result: 'blocked' })}>
              {DENY_REASON_WORD[w.reason]}
              <span className="sia__chipn">{ONE_STORY ? formatCount(w.count) : w.count}</span>
            </button>
          ))}
        </div>
      )}

      {view === 'changes' && (
        <div className="btable-wrap">
          {changes.length > 0 ? (
            <div className="btable__scroll">
              <table className="btable sia__table">
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">Policy</th>
                    <th scope="col">By</th>
                    <th scope="col">What changed</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedChanges.items.map((c) => (
                    <tr key={c.id}>
                      <td className="sia__when">{changeTime(c.at, new Date())}</td>
                      <td>{c.policyName}</td>
                      <td>{c.by}</td>
                      <td className="sia__muted">{c.lines.join(' · ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState compact icon={History} title="No changes yet" />
          )}
          {changes.length > 0 && <Pager paged={pagedChanges} label="Change pages" />}
        </div>
      )}

      {view === 'sign-ins' && (
      <div className="btable-wrap">
        {shown.length > 0 ? (
          <div className="btable__scroll">
            <table className="btable sia__table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Person</th>
                  <th scope="col">Application</th>
                  <th scope="col">From</th>
                  <th scope="col">Result</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {pagedSignIns.items.map((r) => {
                  const on = open === r.id
                  return (
                    <SignInRow
                      key={r.id}
                      row={r}
                      open={on}
                      onToggle={() => setOpen(on ? null : r.id)}
                      when={signInTime(r.when, r.facts.when)}
                      colSpan={6}
                      onOpenInChecks={openInChecks}
                      cells={(toggle) => (
                        <>
                          <td className="sia__when">{toggle}</td>
                          <td>{r.who}</td>
                          <td>
                            <span className="sia__app">
                              <AppLogo appId={r.appId} name={r.app} size={16} />
                              {r.app}
                            </span>
                          </td>
                          <td className="sia__muted">{r.from}</td>
                          <td>{r.decision ? <DecisionBadge decision={r.decision} /> : <CantTell />}</td>
                          <td className="sia__muted">{r.reason ? DENY_REASON_WORD[r.reason] : ''}</td>
                        </>
                      )}
                    />
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState compact icon={History} title="No sign-ins match" />
        )}
        {/* With paging the range says how many match, so the footer's own line says only the week's total, and only
            when a filter has narrowed it: each number once. */}
        <Pager paged={pagedSignIns} label="Sign-in pages">
          {ONE_STORY
            ? shown.length !== rows.length
              ? `${formatCount(shownTotal)} of ${formatCount(weekTotal)} sign-ins this week`
              : `${formatCount(weekTotal)} sign-ins this week`
            : PAGINATION
            ? shown.length !== rows.length && `${rows.length} sign-ins this week`
            : shown.length === rows.length
              ? `${rows.length} sign-ins`
              : `${shown.length} of ${rows.length} sign-ins`}
        </Pager>
      </div>
      )}
    </div>
  )
}

/** The sign-ins a set of modelled rows stands for (each row's `weight`). */
const weightOf = (rows: readonly ActivityRow[]): number => rows.reduce((n, r) => n + r.weight, 0)

/** Why the refusals were refused, weighted: each reason and the sign-ins it stands for, most first. */
function weightedReasons(rows: readonly ActivityRow[]): { reason: DenyReason; count: number }[] {
  const n = new Map<DenyReason, number>()
  for (const r of rows) if (r.reason) n.set(r.reason, (n.get(r.reason) ?? 0) + r.weight)
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([reason, count]) => ({ reason, count }))
}
