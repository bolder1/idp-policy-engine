import { ChevronDown, Eye, EyeOff, ListOrdered, MapPin, MonitorSmartphone, Network, type LucideIcon } from 'lucide-react'
import { motion, type Transition } from 'motion/react'
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react'

import { stepMs } from '../use-engine-run'
import { workingCite } from '../layouts/brief-model'
import { useBriefRun } from '../layouts/brief-input'
import { Sentence } from '../layouts/brief-sentence'
import { QUIET } from '../layouts/brief-text'
import { EASE_OUT } from '../layouts/focus-shared'
import type { RunLayoutProps } from '../layouts/types'
import '../layouts/brief.css'
import '../layouts/brief-text.css'
import './result-flow.css'

/* -----------------------------------------------------------------------------
   THE RESULT, ONE GUIDED FLOW ON ONE CANVAS (owner, 7 Dec 2026; rollout `simulatorFlow`, Design only).

     "we don't need 3 different toggles at the top. So by default the user comes, fills the form, we can show the loader
      in brief state, then we can expand to how it decided … and the user can change how it decided into steps and map
      view, and at the end if the user wants he can hide the brief."
     "result is the main view and the rest of 3 can be added in a sub function … inside result … one single canvas."

     run       the brief's card, centred, its sentence filling in as the engine reads (the brief's own blanks: the
               loader is the sentence being written, never a spinner)
     brief     the sentence landed; under it one control, "How it was decided"
     open      the card glides to the top and shrinks to a headline; the decision fades in under it, in Steps. The card's
               foot holds the in-place switch: Steps · Map, then Zones · Devices only when this app's policy reads one
     hidden    the sentence folds away, the card keeps only its foot, and the canvas takes the room; Show brief brings it
               back

   The canvas under the card is always mounted, so a run plays and fits while the brief is read, and opening it is a
   fade, not a fresh load. Its top follows the card's measured height (a style, never a transform). A new run brings the
   brief back and keeps the decision open if it was; a change of body replays the run but leaves the sentence said. Motion props only, `layout="position"` for the glide; reduced
   motion puts everything in place at once.
   -------------------------------------------------------------------------- */

/** What the canvas under the brief draws. */
export type FlowBody = 'steps' | 'map' | 'zones' | 'devices'

const BODY: Record<FlowBody, { word: string; icon: LucideIcon }> = {
  steps: { word: 'Steps', icon: ListOrdered },
  map: { word: 'Map', icon: Network },
  zones: { word: 'Zones', icon: MapPin },
  devices: { word: 'Devices', icon: MonitorSmartphone },
}
/* The two ways of drawing the decision, then what it read. */
const LENSES: readonly FlowBody[] = ['steps', 'map']

const MOVE: Transition = { duration: 0.42, ease: EASE_OUT }
const FADE: Transition = { duration: 0.28, ease: EASE_OUT }
const NONE: Transition = { duration: 0 }

export interface ResultFlowProps {
  /** The canvas's own props: the sentence is said from the same run the canvas draws. */
  run: RunLayoutProps
  body: FlowBody
  /** The bodies this run offers, in order. Steps and Map always; Zones and Devices when the app's policy reads them. */
  bodies: readonly FlowBody[]
  onBody: (b: FlowBody) => void
  /** The canvas, or the Zones or Devices view. */
  children: ReactNode
}

export function ResultFlow({ run, body, bodies, onBody, children }: ResultFlowProps): JSX.Element {
  const { plan, s, running, reduced } = run
  const brief = useBriefRun(run)
  const model = brief.model
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  /* A sign-in is its form: a new one brings the brief back (its loader is the sentence) and keeps the decision open if
     it was. A change of Steps, Map, Zones or Devices plays the same run again (TryJourney `shownKey`), which is not a
     new sign-in: the sentence stays said, rather than going back to its loader. */
  const formKey = JSON.stringify(run.form)
  const [seen, setSeen] = useState(formKey)
  const [said, setSaid] = useState<string | null>(null)
  if (seen !== formKey) {
    setSeen(formKey)
    setHidden(false)
  }
  if (!running && said !== formKey) setSaid(formKey)
  const landed = !running || said === formKey
  const working = landed ? null : workingCite(plan, s, model.decisive)
  const durOf = useCallback((at: number) => stepMs(plan, at), [plan])
  const move = reduced ? NONE : MOVE
  const fade = reduced ? NONE : FADE

  /* The card's height while open: the canvas stands under it. Read off the card itself, whenever it changes. */
  const card = useRef<HTMLElement | null>(null)
  const [headH, setHeadH] = useState(0)
  useLayoutEffect(() => {
    const el = card.current
    if (!el || !open) return
    const read = () => setHeadH(Math.ceil(el.offsetHeight))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [open, hidden])

  const lenses = bodies.filter((b) => LENSES.includes(b))
  const reads = bodies.filter((b) => !LENSES.includes(b))
  const pick = (b: FlowBody) => (
    <button key={b} type="button" className={`sim-flow__seg${body === b ? ' is-on' : ''}`} aria-pressed={body === b} data-body={b} onClick={() => onBody(b)}>
      {(() => {
        const Icon = BODY[b].icon
        return <Icon size={14} strokeWidth={2} aria-hidden />
      })()}
      {BODY[b].word}
    </button>
  )
  const showSay = !hidden && !plan.empty

  return (
    <div className={`sim-flow is-${open ? 'open' : 'brief'}${hidden ? ' is-hidden' : ''}`} style={{ '--sim-flow-head': `${headH}px` } as CSSProperties}>
      <motion.div className="sim-flow__body" initial={false} animate={{ opacity: open ? 1 : 0 }} transition={fade} inert={!open} aria-hidden={!open}>
        {children}
      </motion.div>
      <div className="sim-flow__lane">
        <motion.section
          ref={card}
          layout={reduced ? false : 'position'}
          transition={move}
          className={`sim-flow__card rl-brief${open ? ' is-head' : ''}`}
          data-stage="light"
          aria-label="Result"
          aria-busy={!landed}
        >
          {showSay && (
            <motion.div className="rl-brief__answer sim-flow__say" initial={false} animate={{ fontSize: open ? 'var(--sim-flow-say-head)' : 'var(--sim-flow-say)' }} transition={move}>
              <Sentence key={formKey} className={QUIET} parts={model.parts} num={model.num} s={s} landed={landed} animate={!reduced} working={working} lit={null} pinned={null} tone={model.tone} durOf={durOf} onHot={noop} onPin={noop} numbers={false} />
              {model.after.length > 0 && landed && (
                <Sentence className="is-after" parts={model.after} num={model.num} s={s} landed animate={false} working={null} lit={null} pinned={null} tone={model.tone} durOf={durOf} onHot={noop} onPin={noop} numbers={false} />
              )}
            </motion.div>
          )}
          <div className="sim-flow__foot">
            <button
              type="button"
              className={`sim-flow__how${open ? ' is-open' : ''}`}
              aria-expanded={open}
              disabled={!landed}
              onClick={() => {
                if (open && hidden) setHidden(false)
                setOpen(!open)
              }}
            >
              How it was decided
              <motion.span className="sim-flow__chev" initial={false} animate={{ rotate: open ? 180 : 0 }} transition={move} aria-hidden>
                <ChevronDown size={14} strokeWidth={2} />
              </motion.span>
            </button>
            {open && (
              <motion.div className="sim-flow__tools" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade}>
                <div className="sim-flow__switch" role="group" aria-label="How it was decided, shown as">
                  {lenses.map(pick)}
                  {reads.length > 0 && <span className="sim-flow__div" aria-hidden />}
                  {reads.map(pick)}
                </div>
                <button type="button" className="sim-flow__hide" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>
                  {hidden ? <Eye size={14} strokeWidth={2} aria-hidden /> : <EyeOff size={14} strokeWidth={2} aria-hidden />}
                  {hidden ? 'Show brief' : 'Hide brief'}
                </button>
              </motion.div>
            )}
          </div>
        </motion.section>
      </div>
    </div>
  )
}

const noop = () => {}
