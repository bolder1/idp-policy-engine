/* Test sign-in on the canvas's start line (rollout `testCardOnCanvas`, Design only).

   Owner, 10 Dec 2026: "move this Test sign-in button inside the canvas… a beautiful way to highlight it", then of the
   floating card that followed, "the cards look off, think something else". The chain already begins with a sentence,
   "A sign-in arrives at Trello"; testing one is the next thing to do with that sentence, so the button sits beside it,
   on the start line, and travels with the canvas. Its mark is a small route: a sign-in leaves, runs the line and lands
   on a tick, then goes again. The ring is Test sign-in's own (the bar's, before). Reduced motion: the landed mark. */
import { motion, useReducedMotion } from 'motion/react'
import type { RefObject } from 'react'
import { BUILDER_CHECK } from '../sign-in-tests/names'

function RouteMark({ still }: { still: boolean }) {
  const loop = { duration: 1.6, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' as const }
  return (
    <svg className="bbst__mark" viewBox="0 0 28 16" width="28" height="16" aria-hidden>
      <line className="bbst__line" x1="4" y1="8" x2="21" y2="8" />
      <circle className="bbst__from" cx="4" cy="8" r="2.2" />
      <circle className="bbst__to" cx="22.5" cy="8" r="5" />
      <path className="bbst__tick" d="M20.4 8.1l1.5 1.5 2.7-2.9" />
      {!still && (
        <motion.circle
          className="bbst__dot"
          cy="8"
          r="2.2"
          initial={{ cx: 4, opacity: 0 }}
          animate={{ cx: [4, 18, 18], opacity: [0, 1, 0] }}
          transition={{ ...loop, times: [0, 0.8, 1] }}
        />
      )}
    </svg>
  )
}

export function StartTest({ onTest, blocked, btnRef }: { onTest: () => void; blocked?: string; btnRef: RefObject<HTMLSpanElement | null> }) {
  const reduce = !!useReducedMotion()
  return (
    <span ref={btnRef} className="bbst" data-tour="try-sign-in">
      <button
        type="button"
        className="bbst__go"
        aria-keyshortcuts="T"
        aria-disabled={blocked ? true : undefined}
        title={blocked ?? `${BUILDER_CHECK} (T)`}
        onClick={blocked ? undefined : onTest}
      >
        <RouteMark still={reduce} />
        {BUILDER_CHECK}
      </button>
    </span>
  )
}
