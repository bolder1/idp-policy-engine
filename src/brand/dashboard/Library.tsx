import { useEffect, useMemo, useState, type PointerEvent } from 'react'
import { Check, LayoutGrid } from 'lucide-react'
import { Chip, Drawer, SearchBox } from '../kit'
import { CATEGORIES, WIDGETS, WIDGET_IDS, type Category, type WidgetId } from './model'
import { Market } from './Market'
import { WidgetPicture } from './pictures'
import { SUGGESTED } from './templates'
import type { ThemeId } from './themes'
import { HIDE_CHECKS } from '../tester'
import { offered } from './withheld'
import { BASE } from './base'
import { A11Y } from './a11y'
import { LivePicture } from './pictures-live'
import { shows } from '../rollout'
import { NO_GLOBAL_DEFAULT } from '../no-global-default'
import { WidgetPanel } from './WidgetPanel'

/* The widget itself as its picture (rollout.ts dashboardPictures). Design only. */
const PICTURES = shows('dashboardPictures')
/* Beside the board rather than over it (rollout.ts widgetPanel, WidgetPanel.tsx). Design only. */
const PANEL = shows('widgetPanel')
/* A card in the panel can be carried onto the board and let go where it should go (rollout.ts panelDrag). Design only. */
const DRAG = PANEL && shows('panelDrag')
/* With no Global Default (Design), an app no active policy covers is blocked, not open (dashboardOneStory). */
const BLOCKED_GAPS = shows('dashboardOneStory') && NO_GLOBAL_DEFAULT
/* An app still on its old policy is not blocked, so the blurb names only what is true of every gap (oldPoliciesDecide). */
const OLD_DECIDES = shows('oldPoliciesDecide')
/* The list leaves out an app its old policy decides, so the blurb says what every listed app shares (appsWithoutCount). */
const GAP_COUNT = OLD_DECIDES && shows('appsWithoutCount')

/* Where Check access is withheld (Dev handoff, rollout.ts activityAndChecks), Quick actions doesn't promise it. */
const blurbOf = (w: WidgetId): string =>
  BASE && w === 'shortcuts'
    ? 'New policy, add a user, an app or an identity provider'
    : HIDE_CHECKS && w === 'shortcuts'
    ? 'New policy, add an app, add a user'
    : GAP_COUNT && w === 'apps-without'
      ? 'Apps with no policy deciding their sign-ins'
    : GAP_COUNT && w === 'coverage'
      ? 'Apps with an active policy, their old policy, a policy that is not active, or none'
    : OLD_DECIDES && w === 'apps-without'
      ? 'Apps with no active policy of their own'
      : BLOCKED_GAPS && w === 'apps-without'
      ? 'Apps with no active policy, so their sign-ins are blocked'
      : WIDGETS[w].blurb

/* -----------------------------------------------------------------------------
   Add widgets: the dashboard's library, in a popup over it (owner, 19 Nov
   2026: "Add Widget will be the main button … a large library of widgets …
   maybe we don't go inline so that doesn't hamper the dashboard … either a
   slider or a pop-up, you decide"). A popup, because it is a catalogue to
   browse and the template store already taught this console's admins its
   shape.

   Every widget is a card like a template's: a picture of the widget that
   plays its use when pointed at, its need in the corner tab, its name and
   what it answers, and one button. The button manages it: Add to dashboard,
   or, once it is there, Remove; the chips find one by need, and "On this
   dashboard" lists what the dashboard holds. The popup stays open while
   widgets come and go, and the board behind it glides to take them.
   -------------------------------------------------------------------------- */

/** A need's colour, from the template store's set (create.css `.bgcard.is-cat-*`, tokens.css `--tpl-*`). */
const HUE: Record<Category, string> = { posture: 'compliance', activity: 'device', engine: 'quick', people: 'risk', admin: 'neutral' }

type Shelf = Category | 'all' | 'on'

export function Library({
  open,
  has,
  empty,
  onAdd,
  onRemove,
  onClose,
  onPick,
  row = null,
  theme,
}: {
  open: boolean
  has: (w: WidgetId) => boolean
  /** The dashboard has no widgets: a few to start with come first. */
  empty: boolean
  onAdd: (w: WidgetId) => void
  onRemove: (w: WidgetId) => void
  onClose: () => void
  /** A card pressed for carrying onto the board (panelDrag): `landed` is called once it is let go on a place. */
  onPick?: (w: WidgetId, e: PointerEvent<HTMLElement>, landed: () => void) => void
  /** Opened from a row's Add here, or a spot that starts a row (boardSpots): only what fits there and is not on the
      dashboard yet. `title`, `by` and `none` replace the row's own words. */
  row?: { label: string; fits: (w: WidgetId) => boolean; title?: string; by?: string; none?: string } | null
  /** The board's theme, so a picture's data is in the colours it will have on the board (dashboardPolish). */
  theme?: ThemeId
}) {
  const [q, setQ] = useState('')
  const [shelf, setShelf] = useState<Shelf>('all')
  const words = q.trim().toLowerCase()
  /* The first shelf as the popup opens and the rest once it has landed: forty cards drawn at once took a frame of
     their own, in the middle of the popup's rise. A search or a chip shows everything it finds at once. */
  const [landed, setLanded] = useState(false)
  /* What was added since it opened, which says Added rather than On the dashboard (widgetPanel). */
  const [fresh, setFresh] = useState<ReadonlySet<WidgetId>>(new Set())
  const addFresh = (w: WidgetId) => {
    if (PANEL) setFresh((f) => new Set(f).add(w))
    onAdd(w)
  }
  /* Carried onto the board, a card says Added only once it lands: let go anywhere else, nothing was added. */
  const pick = DRAG && onPick ? (w: WidgetId, e: PointerEvent<HTMLElement>) => onPick(w, e, () => setFresh((f) => new Set(f).add(w))) : undefined
  useEffect(() => {
    if (!open) {
      setLanded(false)
      setFresh(new Set())
      return
    }
    const t = window.setTimeout(() => setLanded(true), 320)
    return () => window.clearTimeout(t)
  }, [open])

  const sections = useMemo(() => {
    const match = (w: WidgetId) => {
      const m = WIDGETS[w]
      if (!offered(w)) return false
      if (row && (has(w) || !row.fits(w))) return false
      return !words || `${m.name} ${blurbOf(w)} ${m.words ?? ''}`.toLowerCase().includes(words)
    }
    const out: { key: string; label: string; widgets: WidgetId[] }[] = []
    if (shelf === 'on') {
      const on = WIDGET_IDS.filter((w) => has(w) && match(w))
      if (on.length) out.push({ key: 'on', label: 'On this dashboard', widgets: on })
      return out
    }
    if (empty && !row && !words && shelf === 'all') {
      /* Only what this line offers (withheld.ts): the phase 1 base has its own short list. */
      const suggested = SUGGESTED.filter(offered)
      if (suggested.length) out.push({ key: 'suggested', label: 'Suggested', widgets: suggested })
    }
    /* The phase 1 base (base.ts): what is on the board leaves the topics and gathers in its own section at the end
       (owner's review, 10 Dec: "move the widgets that are used on this dashboard"). */
    const apart = BASE && !row
    for (const c of CATEGORIES) {
      if (shelf !== 'all' && shelf !== c.value) continue
      const widgets = WIDGET_IDS.filter((w) => WIDGETS[w].category === c.value && match(w) && !(apart && has(w)))
      if (widgets.length) out.push({ key: c.value, label: c.label, widgets })
    }
    if (apart) {
      const on = WIDGET_IDS.filter((w) => has(w) && match(w) && (shelf === 'all' || WIDGETS[w].category === shelf))
      if (on.length) out.push({ key: 'on', label: 'On this dashboard', widgets: on })
    }
    return out
  }, [words, shelf, empty, has, row])

  /* A topic with nothing this line offers (the phase 1 base has no Policies widget) gets no chip. */
  const topics = CATEGORIES.filter((c) => WIDGET_IDS.some((w) => WIDGETS[w].category === c.value && offered(w)))
  const shelves: { value: Shelf; label: string }[] = [{ value: 'all', label: 'All widgets' }, ...topics, ...(row ? [] : [{ value: 'on' as const, label: 'On this dashboard' }])]

  const title = row ? (row.title ?? `Add to ${row.label}`) : 'Add widgets'
  const by = row ? (row.by ?? 'Widgets that fit this row') : undefined
  const body = (
    <>
      <div className="bmarket__chips" role="group" aria-label="Widgets by need">
        {shelves.map((s) => (
          <Chip key={s.value} active={shelf === s.value} onClick={() => setShelf(s.value)}>
            {s.label}
          </Chip>
        ))}
      </div>
      {(landed || words || shelf !== 'all' ? sections : sections.slice(0, 1)).map((s) => (
        <section key={s.key} className="bdash-market__shelf" aria-label={s.label}>
          <h3 className="bgal__section">{s.label}</h3>
          <div className="bgal__grid">
            {s.widgets.map((w) => (
              <WidgetCard key={`${s.key}${w}`} widget={w} on={has(w)} fresh={fresh.has(w)} theme={theme} onAdd={addFresh} onRemove={onRemove} onPick={pick} />
            ))}
          </div>
        </section>
      ))}
      {sections.length === 0 && (
        <p className="bdash-market__none">{shelf === 'on' && !words ? 'Nothing on this dashboard yet' : row && !words ? (row.none ?? 'Nothing else fits this row') : `No widget matches “${q.trim()}”`}</p>
      )}
    </>
  )
  /* The phase 1 base (base.ts): Add widgets is the console's own slider, the kit Drawer over its overlay, at the work
     width, with the cards two to a row (owner's review, 10 Dec: "fix the slider like we have other sliders"). */
  if (BASE)
    return (
      <Drawer open={open} onClose={onClose} title={title} caption={by} width={780}>
        <div className="bdash-wdrawer">
          <SearchBox block placeholder="Search widgets" label="Search widgets" value={q} onChange={setQ} />
          {body}
        </div>
      </Drawer>
    )
  return PANEL ? (
    <WidgetPanel open={open} title={title} by={by} query={q} onQuery={setQ} placeholder="Search widgets" onClose={onClose}>
      {body}
    </WidgetPanel>
  ) : (
    <Market open={open} title={title} by={by ?? (A11Y ? undefined : 'Pick what this dashboard shows')} icon={LayoutGrid} query={q} onQuery={setQ} placeholder="Search widgets" onClose={onClose}>
      {body}
    </Market>
  )
}

function WidgetCard({
  widget,
  on,
  fresh = false,
  theme,
  onAdd,
  onRemove,
  onPick,
}: {
  widget: WidgetId
  on: boolean
  /** Added since the library opened (widgetPanel). */
  fresh?: boolean
  theme?: ThemeId
  onAdd: (w: WidgetId) => void
  onRemove: (w: WidgetId) => void
  /** Pressed anywhere but its button: carry it onto the board (panelDrag). Only while it is not on the dashboard. */
  onPick?: (w: WidgetId, e: PointerEvent<HTMLElement>) => void
}) {
  const m = WIDGETS[widget]
  const need = CATEGORIES.find((c) => c.value === m.category)?.label ?? ''
  const carry = onPick && !on
  return (
    <article
      className={`bgcard bdash-wcard is-cat-${HUE[m.category]}${carry ? ' is-carry' : ''}`}
      onPointerDown={
        carry
          ? (e) => {
              if ((e.target as HTMLElement).closest('button, a, input')) return
              /* No text selection or focus from the press: what follows is a drag. */
              e.preventDefault()
              onPick(widget, e)
            }
          : undefined
      }
    >
      <span className="bgcard__cat">{need}</span>
      <div className="bgcard__in">
        {PICTURES ? (
          <div className="bgcard__canvas is-live">
            <LivePicture widget={widget} theme={theme} />
          </div>
        ) : (
          <div className="bgcard__canvas is-picture">
            <WidgetPicture widget={widget} theme={theme} />
          </div>
        )}
        <div className="bgcard__body">
          <div className="bgcard__head">
            <h3 className="bgcard__h" title={m.name}>
              {m.name}
            </h3>
          </div>
          <p className="bgcard__sub">{blurbOf(widget)}</p>
          <div className="bgcard__go">
            {on && (
              <span className="bgcard__done">
                <Check size={14} strokeWidth={2.2} aria-hidden />
                {fresh ? 'Added' : 'On the dashboard'}
              </span>
            )}
            <button
              type="button"
              className={`bgcard__cta${on ? ' is-quiet' : ''}`}
              aria-label={on ? `Remove ${m.name} from the dashboard` : `Add ${m.name} to the dashboard`}
              onClick={() => (on ? onRemove(widget) : onAdd(widget))}
            >
              {on ? 'Remove' : PANEL ? 'Add' : 'Add to dashboard'}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
