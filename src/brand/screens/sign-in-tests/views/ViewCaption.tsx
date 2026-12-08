import { useRef, type JSX, type KeyboardEvent, type ReactNode } from 'react'

import { Badge } from '../../../kit'
import { COMPARE_SIDE_WORD, DIFFERS_WORD, OLD_POLICY_DECIDES, type CompareSide } from '../sim-compare'
import './simulator.css'

/* -----------------------------------------------------------------------------
   THE SIMULATOR'S CANVAS HEAD (spec 6 Dec 2026, 2.3 and 2.4): one row under the page bar, on the canvas.

   The caption says what the view holds, one noun phrase in the 12 px muted step: a plain `p`, not a heading and not
   a pill, with no count (numbers once). On Result, where the answering policy has a draft, the row's end holds the
   Live · Draft switch and, on Draft, the line "Live: {decision}" with a Same / Differs pill (grey and blue, the one
   pill family, never orange).

   The switch is the bar's single-choice idiom (`.bseg` as a radio group, screens.css), the chosen side in the accent's
   soft fill. ← → choose the other side and take the focus with it. Classes `.sim-cap*` and `.sim-compare*` only
   (simulator.css), since stylesheets load for every line.
   -------------------------------------------------------------------------- */

const SIDES: readonly CompareSide[] = ['live', 'draft']

/** The row: the caption, and whatever the view adds at its end. Nothing to say, nothing drawn. */
export function ViewCaption(p: { text: string | null; end?: ReactNode }): JSX.Element | null {
  if (!p.text && !p.end) return null
  return (
    <div className="sim-cap">
      {p.text ? <p className="sim-cap__text">{p.text}</p> : <span />}
      {p.end ? <div className="sim-cap__end">{p.end}</div> : null}
    </div>
  )
}

/** The Live side of a migrated draft on Result (spec 2.4): the old console policy still decides and no legacy
    evaluator exists, so the stage draws no run and no decision, only that the old policy decides and which ones
    (judge, 6 Dec 2026: the new engine's "no policy covers her" was an invented Deny). Draft shows the run. */
export function OldPolicyStage(p: { names: readonly string[] }): JSX.Element {
  return (
    <section className="sim-compare__old" aria-label={OLD_POLICY_DECIDES}>
      <div className="sim-compare__oldcard">
        <h2 className="sim-compare__oldhead">{OLD_POLICY_DECIDES}</h2>
        {p.names.length > 0 ? (
          <>
            <p className="sim-compare__oldlabel">Old policies</p>
            <ul className="sim-compare__oldlist">
              {p.names.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </section>
  )
}

/** Live · Draft, and on Draft the live side's one line with its pill (none for a migrated draft). */
export function CompareSwitch(p: { value: CompareSide; onChange: (s: CompareSide) => void; line: string | null; pill: string | null }): JSX.Element {
  const { value, onChange, line, pill } = p
  const group = useRef<HTMLDivElement | null>(null)
  const pick = (s: CompareSide, focus: boolean) => {
    if (s !== value) onChange(s)
    if (focus) group.current?.querySelector<HTMLButtonElement>(`[data-side="${s}"]`)?.focus()
  }
  const keys = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = SIDES.length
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
    pick(SIDES[to], true)
  }
  return (
    <div className="sim-compare">
      {line && value === 'draft' ? (
        <span className="sim-compare__live">
          <span className="sim-compare__line">{line}</span>
          {pill ? <Badge tone={pill === DIFFERS_WORD ? 'info' : 'neutral'}>{pill}</Badge> : null}
        </span>
      ) : null}
      <div ref={group} className="bseg sim-compare__seg" role="radiogroup" aria-label="Compare">
        {SIDES.map((s, i) => (
          <button
            key={s}
            type="button"
            role="radio"
            data-side={s}
            aria-checked={s === value}
            tabIndex={s === value ? 0 : -1}
            className={s === value ? 'is-on' : ''}
            onClick={() => pick(s, false)}
            onKeyDown={keys(i)}
          >
            {COMPARE_SIDE_WORD[s]}
          </button>
        ))}
      </div>
    </div>
  )
}
