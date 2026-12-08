import { useRef, type JSX, type KeyboardEvent } from 'react'

import { Tabs } from '../../../kit'
import { CHECK_VIEW_WORD, type CheckView } from '../check-view'
import { ACCESS_CHECK } from '../names'
import { SIMULATOR_TABS_NAME } from './simulator-tabs'
import './simulator.css'

/* -----------------------------------------------------------------------------
   THE VIEW SWITCH (spec 5 Dec, 2.2 and 5.7): what the stage is about — Cases · Answer · Zones · Devices in Explore,
   Answer · Everyone · This week in All in (round 1, J1: nothing Explore has). The page bar's single-choice idiom, as
   PhaseSwitch and CheckVersionSwitch write it: the word, then `.bseg` as a radio group, the chosen segment in the
   accent's soft fill, never orange, and no count. ← ↑ → ↓ choose the neighbour and take the focus with it, wrapping;
   Home and End the ends. The look is the bar's own (screens.css `.bwidth`, `.bseg`), its word a field label
   (check-bar.css, which PhaseSwitch loads; `.chk-view` scopes it).

   Not library-view.tsx's ViewSwitch (a list's Compact / Full): import this one by its path.
   -------------------------------------------------------------------------- */

/** View · Cases · Answer · …: the page bar's choice of what the stage shows. */
export function ViewSwitch(p: { views: readonly CheckView[]; value: CheckView; onChange: (v: CheckView) => void }): JSX.Element {
  const { views, value, onChange } = p
  const group = useRef<HTMLDivElement | null>(null)
  if (views.length === 0) return <></>
  /* The chosen segment takes the Tab stop; a value the phase does not offer leaves it on the first. */
  const stop = views.includes(value) ? value : views[0]
  const pick = (v: CheckView, focus: boolean) => {
    if (v !== value) onChange(v)
    if (focus) group.current?.querySelector<HTMLButtonElement>(`[data-view="${v}"]`)?.focus()
  }
  const keys = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = views.length
    const to =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? (i + 1) % n
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? (i - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null
    if (to === null) return
    e.preventDefault()
    pick(views[to], true)
  }
  return (
    <div className="bwidth chk-view">
      <span className="bwidth__label" aria-hidden>
        View
      </span>
      {/* Named for the surface (names.ts): "Check access view". */}
      <div ref={group} className="bseg" role="radiogroup" aria-label={`${ACCESS_CHECK} view`}>
        {views.map((v, i) => (
          <button
            key={v}
            type="button"
            role="radio"
            data-view={v}
            aria-checked={v === value}
            tabIndex={v === stop ? 0 : -1}
            className={v === value ? 'is-on' : ''}
            title={CHECK_VIEW_WORD[v]}
            onClick={() => pick(v, false)}
            onKeyDown={keys(i)}
          >
            {CHECK_VIEW_WORD[v]}
          </button>
        ))}
      </div>
    </div>
  )
}

/* -----------------------------------------------------------------------------
   THE SIMULATOR'S SECTIONS (7 Dec 2026, rollout `simulatorTabs`): Examples · Result · Zones · Devices as the page's
   own tabs, under the title row, instead of a "View" field in the bar. The kit's Tabs, its default segmented look (the
   Policies page's "Live policies / Under review"): the chosen tab a raised neutral chip, never orange, no count, no
   label. The kit gives the tablist its keys (← → ↑ ↓, Home, End), the roving Tab stop and aria-selected; `panelId`
   points each tab at the stage. `value` is the view the stage draws, so one tab is always chosen and reachable.
   -------------------------------------------------------------------------- */

export function SimulatorTabs(p: {
  views: readonly CheckView[]
  value: CheckView
  onChange: (v: CheckView) => void
  panelId?: string
}): JSX.Element | null {
  const { views, onChange, panelId } = p
  if (views.length === 0) return null
  const value = views.includes(p.value) ? p.value : views[0]
  return (
    <div className="sim-tabs">
      <Tabs
        className="sim-tabs__list"
        name={SIMULATOR_TABS_NAME}
        value={value}
        options={views.map((v) => ({ value: v, label: CHECK_VIEW_WORD[v] }))}
        onChange={onChange}
        panelId={panelId}
      />
    </div>
  )
}
