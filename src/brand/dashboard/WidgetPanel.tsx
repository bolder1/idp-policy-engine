import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { IconButton, SearchBox } from '../kit'
import { appRoot } from '../dialog-chrome'
import { BASE } from './base'

/* -----------------------------------------------------------------------------
   Add widgets beside the board (rollout.ts widgetPanel; owner, 3 Dec 2026: the
   popup "stays so can't see any"; he picked a side panel with the board
   visible). It reverses the 19 Nov popup: the board now has to be seen while
   widgets are added, so a widget can be judged where it lands.

   · The panel stands on the right, under the top bar, beside the page's
     scrollbar rather than over it. The page makes room for it (Dashboard.tsx
     `has-panel`), so the board narrows and draws itself again at its new width.
   · It is not modal: the board stays live beside it, to look at, scroll, drag.
   · Escape inside it, or its close, puts it away; so does Customize's Done.
   · It holds what the popup held (Library.tsx), in one column.
   -------------------------------------------------------------------------- */

/** Where the page's scroller sits in the window: the panel stands inside it, under the top bar and left of its
    scrollbar. Read as the panel opens. */
function scrollerEdges(): { top: number; right: number } | null {
  const main = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.bshell__main')
  if (!main) return null
  const box = main.getBoundingClientRect()
  return { top: Math.max(0, Math.round(box.top)), right: Math.max(0, Math.round(window.innerWidth - box.right + (main.offsetWidth - main.clientWidth))) }
}

export function WidgetPanel({
  open,
  title,
  by,
  query,
  onQuery,
  placeholder,
  onClose,
  children,
}: {
  open: boolean
  title: string
  /** A line under the title. */
  by?: string
  query: string
  onQuery: (q: string) => void
  placeholder: string
  onClose: () => void
  children: ReactNode
}) {
  const still = useReducedMotion() === true
  const root = useRef<HTMLElement>(null)
  const [edges, setEdges] = useState<{ top: number; right: number } | null>(null)
  useLayoutEffect(() => {
    if (!open) return
    const read = () => setEdges(scrollerEdges())
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [open])

  /* Focus goes to the search as it opens, and back where it was as it closes, if that is still on the page. */
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    /* The panel is on the page by now; it stays through its exit, so the cleanup can still ask whether focus is in it. */
    const panel = root.current
    const t = window.setTimeout(() => panel?.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true }), 60)
    return () => {
      window.clearTimeout(t)
      if (before?.isConnected && panel?.contains(document.activeElement)) before.focus({ preventScroll: true })
    }
  }, [open])

  const tree = (
    <AnimatePresence>
      {/* The phase 1 base (base.ts): a slider over an overlay, which closes it when pressed (owner's review, 10 Dec: "make
          this slider only with overlay"). */}
      {open && BASE && (
        <motion.div
          key="scrim"
          className="bx-scrim bdash-wpanel__scrim"
          aria-hidden
          initial={still ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: still ? 0 : 0.16 } }}
          onClick={onClose}
        />
      )}
      {open && (
        <motion.aside
          key="panel"
          ref={root}
          className="bdash-wpanel"
          role="dialog"
          aria-label={title}
          style={edges ? { top: edges.top, right: edges.right } : undefined}
          initial={still ? false : { x: 28, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={still ? { opacity: 0, transition: { duration: 0 } } : { x: 28, opacity: 0, transition: { duration: 0.16 } }}
          transition={{ type: 'spring', stiffness: 440, damping: 40 }}
          onKeyDown={(e) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return
            e.stopPropagation()
            onClose()
          }}
        >
          <header className="bdash-wpanel__head">
            <div className="bdash-wpanel__words">
              <h2>{title}</h2>
              {by && <p>{by}</p>}
            </div>
            <IconButton icon={X} label="Close" tone="ghost" onClick={onClose} />
          </header>
          <div className="bdash-wpanel__find">
            <SearchBox block placeholder={placeholder} label={placeholder} value={query} onChange={onQuery} />
          </div>
          <div className="bdash-wpanel__list">{children}</div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
  return typeof document === 'undefined' ? tree : createPortal(tree, appRoot())
}
