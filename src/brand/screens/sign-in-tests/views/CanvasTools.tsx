import { LayoutList, MapPin, MonitorSmartphone, Route, type LucideIcon } from 'lucide-react'
import type { JSX } from 'react'

import { CHECK_VIEW_WORD, type CheckView } from '../check-view'
import './canvas-tools.css'

/* -----------------------------------------------------------------------------
   THE CANVAS TOOLS (owner, 7 Dec 2026: "treat things like small tools inside the canvas, for the canvas — something
   like Magnific, Freepik Spaces or Figma"; rollout `simulatorSlim`). Examples · Result · Zones · Devices were page
   tabs; now they are a small floating rail on the canvas's right edge, an icon each, its word in the tooltip and the
   accessible name, the way a design tool's tool rail reads. One is always chosen, in the selection blue, never orange.
   ↑ ↓ move between them, as a toolbar's keys do. Every press goes through the page's pickView, so the crossfade, the
   replay and the run's carry-over hold.
   -------------------------------------------------------------------------- */

const ICON: Partial<Record<CheckView, LucideIcon>> = { answer: Route, cases: LayoutList, zones: MapPin, devices: MonitorSmartphone }
/* Result first: it is the canvas's own work; the others are what you look at beside it. */
const ORDER: readonly CheckView[] = ['answer', 'cases', 'zones', 'devices']

export function CanvasTools(p: { views: readonly CheckView[]; value: CheckView; onChange: (v: CheckView) => void }): JSX.Element | null {
  const tools = ORDER.filter((v) => p.views.includes(v) && ICON[v])
  if (tools.length < 2) return null
  const move = (i: number, by: number, el: HTMLElement) => {
    const next = (i + by + tools.length) % tools.length
    p.onChange(tools[next])
    el.parentElement?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
  }
  return (
    <div className="sim-tools" role="toolbar" aria-orientation="vertical" aria-label="Canvas tools">
      {tools.map((v, i) => {
        const Icon = ICON[v] as LucideIcon
        const on = v === p.value
        return (
          <button
            key={v}
            type="button"
            className={`sim-tools__btn${on ? ' is-on' : ''}`}
            data-view={v}
            aria-label={CHECK_VIEW_WORD[v]}
            aria-pressed={on}
            title={CHECK_VIEW_WORD[v]}
            tabIndex={on ? 0 : -1}
            onClick={() => p.onChange(v)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                move(i, e.key === 'ArrowDown' ? 1 : -1, e.currentTarget)
              }
            }}
          >
            <Icon size={16} strokeWidth={2} aria-hidden />
          </button>
        )
      })}
    </div>
  )
}
