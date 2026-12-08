import { Focus, Layers2, ListTree, Navigation, Sunrise, TextQuote, type LucideIcon } from 'lucide-react'
import { useRef, type JSX, type KeyboardEvent } from 'react'

import { CHECK_LENS_WORD, type CheckLens } from '../check-view'
import './cases.css'

/* -----------------------------------------------------------------------------
   THE LENS SWITCH (spec 5 Dec, 2.2 and 5.7): how the Answer view draws the run — Focus · Brief · Tree · Depth ·
   Directions in Explore, Aruna · Focus · Brief in All in. It sits in the canvas's own foot bar, where Focus's view
   pair stands (focus2-canvasbar.tsx `.f2cb__pair`), or at the start of a canvas's dock, so it takes that pair's
   look: a sunken track, the pressed side raised on it, greyscale, never orange (the console's `.bviewswitch`
   mechanism). Each side is a 14 px lucide mark and the lens's word (check-view.ts `CHECK_LENS_WORD`).

   A radio group, as PhaseSwitch writes one: the chosen side carries `aria-checked` and the Tab stop; ← ↑ → ↓ choose
   the neighbour and take the focus with it, wrapping; Home and End the ends. A pointer resting on a side, or the
   focus reaching it, calls `onPreload` (check-view.ts `preloadLens`), so the lens's chunk is fetched before its press.

   The marks: Focus its own, Brief the bar's Brief toggle (TextQuote), Tree a branching list, Depth stacked plates
   (Layers2: Layers is a policy's mark), Directions the Directions canvas's own (Navigation), Aruna her entry's
   (Sunrise).
   -------------------------------------------------------------------------- */

const LENS_ICON: Record<CheckLens, LucideIcon> = {
  focus: Focus,
  brief: TextQuote,
  tree: ListTree,
  depth: Layers2,
  directions: Navigation,
  aruna: Sunrise,
}

/** A side's mark (design: lucide, 14 px). */
const ICON_PX = 14

/** Show the run as Focus · Brief · …: the Answer view's choice of canvas. */
export function LensSwitch(p: {
  lenses: readonly CheckLens[]
  value: CheckLens
  onChange: (l: CheckLens) => void
  onPreload?: (l: CheckLens) => void
}): JSX.Element {
  const { lenses, value, onChange, onPreload } = p
  const group = useRef<HTMLDivElement | null>(null)
  if (lenses.length === 0) return <></>
  /* The chosen side takes the Tab stop; a value the phase does not offer leaves it on the first. */
  const stop = lenses.includes(value) ? value : lenses[0]
  const pick = (l: CheckLens, focus: boolean) => {
    if (l !== value) onChange(l)
    if (focus) group.current?.querySelector<HTMLButtonElement>(`[data-lens="${l}"]`)?.focus()
  }
  const keys = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = lenses.length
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
    pick(lenses[to], true)
  }
  return (
    <div ref={group} className="chk-lens" role="radiogroup" aria-label="Show the run as">
      {lenses.map((l, i) => {
        const Icon = LENS_ICON[l]
        const on = l === value
        return (
          <button
            key={l}
            type="button"
            role="radio"
            data-lens={l}
            aria-checked={on}
            tabIndex={l === stop ? 0 : -1}
            className={`chk-lens__side${on ? ' is-on' : ''}`}
            onClick={() => pick(l, false)}
            onKeyDown={keys(i)}
            onPointerEnter={onPreload ? () => onPreload(l) : undefined}
            onFocus={onPreload ? () => onPreload(l) : undefined}
          >
            <Icon size={ICON_PX} strokeWidth={2} aria-hidden />
            {CHECK_LENS_WORD[l]}
          </button>
        )
      })}
    </div>
  )
}
