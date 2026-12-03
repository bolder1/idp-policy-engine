import { ArrowRight, ShieldCheck, ShieldX } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { Badge, Button } from '../../kit'
import { shows } from '../../rollout'
import { AnchoredPopover } from '../testing/AnchoredPopover'
import { appRoot } from '../../dialog-chrome'
import type { DefaultFlip } from './default-flip'
import './default-flip.css'

/* -----------------------------------------------------------------------------
   What the default's turn says (default-flip.ts; rollout.ts `defaultFlips`).

   The card changes colour where it stands and a ring runs round it (default-flip.css), so the eye goes to it; then
   this note opens beside it, once the card has settled under the rule that pushed it down. It shows the change itself,
   the old outcome struck through and the new one arriving, then one line on why. To Deny it offers Allow instead, which
   keeps the policy open and marks that as the admin's choice, and Got it. Back to Allow it only says so.

   It takes no focus: the admin is writing the rule they just added, and a press anywhere else puts it away.
   -------------------------------------------------------------------------- */

/* The card's layout spring, and a beat to see the colour change before the words. */
const AFTER_MS = 420

/* In colour (rollout.ts `flipNoteLook`; owner, 26 Nov 2026: "add some colors … focus on the allow and deny part so the
   user easily gets it … add some animation … both [buttons] have the same hierarchy"). The swap stands in a band of the
   new outcome's tint: the old outcome struck and faded, the arrow sliding in, the new one arriving with its shield and a
   single ping. The title colours the outcome's word. One primary: Keep Deny in the solid accent (never a second orange:
   the bar has Activate policy), Allow instead beside it as the secondary with Allow's green shield. */
const LOOK: boolean = shows('flipNoteLook')
/** The hero's three rings, innermost first, in px: the confirm hero's ripple at this card's size. */
const RINGS = [96, 150, 204] as const

function FlipLook({ toDeny, onAllow, onClose }: { toDeny: boolean; onAllow: () => void; onClose: () => void }) {
  const reduce = useReducedMotion()
  const was = toDeny ? 'Allow' : 'Deny'
  const now = toDeny ? 'Deny' : 'Allow'
  const after = (delay: number, from: Record<string, number>) =>
    reduce ? { initial: false as const } : { initial: from, animate: { opacity: 1, x: 0, scale: 1 }, transition: { type: 'spring' as const, stiffness: 520, damping: 26, delay } }
  return (
    <>
      {/* A hero, as the confirm popups have (owner, 26 Nov 2026: "make the top hero section bigger, as we have in the
          other, like discard or the popups"): a band washed in the new outcome's colour, rings rippling out from the
          middle, and the swap on a lit pill at its centre. The glow breathes; reduced motion holds it still. */}
      <div className="bdf__band" aria-hidden>
        <span className="bdf__rings">
          {RINGS.map((size, i) => (
            <motion.i
              key={size}
              style={{ width: size, height: size }}
              initial={reduce ? false : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: [0.2, 0, 0, 1], delay: 0.05 + i * 0.08 }}
            />
          ))}
        </span>
        <motion.span className="bdf__swaprow" {...after(0, { opacity: 0, scale: 0.92 })}>
          <span className="bdf__was">
            <Badge tone={toDeny ? 'positive' : 'negative'}>{was}</Badge>
          </span>
          <motion.span className="bdf__arrowwrap" {...after(0.12, { opacity: 0, x: -6 })}>
            <ArrowRight size={16} strokeWidth={2.2} className="bdf__arrow" />
          </motion.span>
          <span className="bdf__now">
            {!reduce && (
              <motion.span
                className="bdf__ping"
                initial={{ opacity: 0.55, scale: 1 }}
                animate={{ opacity: 0, scale: 1.7 }}
                transition={{ duration: 0.9, ease: [0.2, 0, 0, 1], delay: 0.4 }}
              />
            )}
            <motion.span className="bdf__nowbadge" {...after(0.24, { opacity: 0, scale: 0.6 })}>
              <Badge tone={toDeny ? 'negative' : 'positive'} icon={toDeny ? ShieldX : ShieldCheck}>
                {now}
              </Badge>
            </motion.span>
          </span>
        </motion.span>
      </div>
      <div className="bdf__body">
        <p className="bdf__title">
          {toDeny ? 'Nothing else matched is now ' : 'Nothing else matched is '}
          <span className="bdf__word">{now}</span>
          {toDeny ? '' : ' again'}
        </p>
        <p className="bdf__line">
          {toDeny
            ? 'With a rule in place, a sign-in that no rule matches is denied. With no rules, every sign-in was allowed with a password.'
            : 'With no rules, every sign-in is allowed with a password.'}
        </p>
        <div className="bdf__acts">
          {toDeny && (
            <Button variant="secondary" size="sm" icon={ShieldCheck} onClick={onAllow}>
              Allow instead
            </Button>
          )}
          {/* The note's one primary, in the solid accent (default-flip.css `.bdf.is-look`). */}
          <Button variant="neutral" size="sm" onClick={onClose}>
            {toDeny ? 'Keep Deny' : 'Got it'}
          </Button>
        </div>
      </div>
    </>
  )
}

/* DOCKED (rollout.ts `flipNoteDocked`; owner, 1 Dec 2026, of the note opening beside the default's card: "move it
   somewhere else, maybe on the left or at the bottom. Don't disturb the card … it's actually to hide all the rules
   behind it", and of its hero: "this feels broken … a little odd").

   The note sits in the canvas's bottom left corner, where no rule ever is, and stays until it is answered. It keeps
   what it says, the old outcome struck and the new one beside it, a title and one line, and loses the tinted band and
   its rings: at this size they were cut off by the card's own edge, which is what read as broken. */
const DOCKED: boolean = shows('flipNoteDocked')

function DockedFlip({ flip, stamp, onAllow, onClose }: { flip: DefaultFlip; stamp: number; onAllow: () => void; onClose: () => void }) {
  const reduce = useReducedMotion() === true
  const [at, setAt] = useState<{ left: number; bottom: number } | null>(null)
  /* The canvas's own corner, wherever the rail and the panel leave it; kept as the window is resized. */
  useEffect(() => {
    const place = () => {
      const stage = document.querySelector<HTMLElement>('.bb__stage')
      if (!stage) return setAt(null)
      const r = stage.getBoundingClientRect()
      setAt({ left: r.left + 16, bottom: Math.max(16, window.innerHeight - r.bottom + 16) })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [stamp])
  /* Escape puts it away, as it does every note; a press elsewhere does not, since it covers nothing. */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  if (!at) return null
  const toDeny = flip === 'to-deny'
  return createPortal(
    <motion.div
      key={stamp}
      className={`bdfd ${toDeny ? 'is-to-deny' : 'is-to-allow'}`}
      role="status"
      aria-label="Nothing else matched changed"
      style={{ left: at.left, bottom: at.bottom }}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.22, ease: 'easeOut' }}
    >
      <div className="bdfd__swap" aria-hidden>
        <span className="bdfd__was">
          <Badge tone={toDeny ? 'positive' : 'negative'}>{toDeny ? 'Allow' : 'Deny'}</Badge>
        </span>
        <ArrowRight size={14} strokeWidth={2} className="bdfd__arrow" />
        <Badge tone={toDeny ? 'negative' : 'positive'} icon={toDeny ? ShieldX : ShieldCheck}>
          {toDeny ? 'Deny' : 'Allow'}
        </Badge>
      </div>
      <p className="bdfd__title">
        {toDeny ? 'Nothing else matched is now ' : 'Nothing else matched is '}
        <span className="bdfd__word">{toDeny ? 'Deny' : 'Allow'}</span>
        {toDeny ? '' : ' again'}
      </p>
      <p className="bdfd__line">
        {toDeny
          ? 'With a rule in place, a sign-in that no rule matches is denied. With no rules, every sign-in was allowed with a password.'
          : 'With no rules, every sign-in is allowed with a password.'}
      </p>
      <div className="bdfd__acts">
        {toDeny && (
          <Button variant="secondary" size="sm" icon={ShieldCheck} onClick={onAllow}>
            Allow instead
          </Button>
        )}
        <Button variant="neutral" size="sm" onClick={onClose}>
          {toDeny ? 'Keep Deny' : 'Got it'}
        </Button>
      </div>
    </motion.div>,
    appRoot(),
  )
}

/* LINKED (rollout.ts `flipNoteBeside`; owner, 3 Dec 2026: "add the card here beside the note with a small chevron
   connected … make the card small, compact … utilise the colours wisely … a hero svg with animation … make things
   visible and not for ignorance").

   The docked note as it is (owner: "this one is enough"), now on the left of the Nothing else matched card, its top
   level with the card's, a small pointer on its right edge at the card's title. A hero band was tried and turned down
   the same day. Colour stays in the badges, the one word and a light tint on each button (owner: "can add colour here
   but subtle"). It stays until answered, following the card as the canvas moves; with no room on the left it sits under
   the card instead. */
const LINKED: boolean = shows('flipNoteBeside')
/** Width, the gap the pointer spans, and the least room on the left before it goes under the card instead. */
const LINK_W = 288
const LINK_GAP = 14
const LINK_MIN = 220

function LinkedFlip(props: { flip: DefaultFlip; stamp: number; onAllow: () => void; onClose: () => void }) {
  const { flip, stamp, onAllow, onClose } = props
  const reduce = useReducedMotion() === true
  const [at, setAt] = useState<{ side: 'left' | 'below'; left: number; top: number; width: number; point: number } | null>(null)
  /* Follows the card every frame while open: the canvas pans and zooms, and cards move as rules open and close. */
  useEffect(() => {
    let raf = 0
    let last = ''
    const place = () => {
      raf = requestAnimationFrame(place)
      const title = document.getElementById('bb-terminal-title')
      const card = title?.closest<HTMLElement>('.bb__card')
      const stage = card?.closest<HTMLElement>('.bb__stage')
      if (!title || !card || !stage) return
      const c = card.getBoundingClientRect()
      const s = stage.getBoundingClientRect()
      const room = c.left - LINK_GAP - (s.left + 16)
      const t = title.getBoundingClientRect()
      /* Beside it on the left when there is room; with the rule panel open the card is pushed to the canvas's edge, so
         then under it, the pointer on the top edge. Nothing ever sits under Nothing else matched: it is the last card. */
      const next =
        room >= LINK_MIN
          ? { side: 'left' as const, left: c.left - LINK_GAP - Math.min(LINK_W, room), top: Math.max(s.top + 16, c.top), width: Math.min(LINK_W, room), point: 0 }
          : { side: 'below' as const, left: Math.max(s.left + 16, c.left), top: c.bottom + LINK_GAP, width: Math.min(LINK_W, c.width), point: 28 }
      if (next.side === 'left') next.point = Math.max(14, t.top + t.height / 2 - next.top)
      const key = JSON.stringify(next)
      if (key !== last) {
        last = key
        setAt(next)
      }
    }
    place()
    return () => cancelAnimationFrame(raf)
  }, [stamp])
  /* Escape puts it away, as it does every note; a press elsewhere does not: it is there to be answered. */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  if (!at) return null
  const toDeny = flip === 'to-deny'
  return createPortal(
    <motion.div
      key={stamp}
      className={`bdfd is-linked is-${at.side} ${toDeny ? 'is-to-deny' : 'is-to-allow'}`}
      role="status"
      aria-label="Nothing else matched changed"
      style={{ left: at.left, top: at.top, width: at.width, ['--bdfd-point' as string]: `${at.point}px` }}
      initial={reduce ? false : at.side === 'left' ? { opacity: 0, x: 10 } : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.24, ease: 'easeOut' }}
    >
      <div className="bdfd__swap" aria-hidden>
        <span className="bdfd__was">
          <Badge tone={toDeny ? 'positive' : 'negative'}>{toDeny ? 'Allow' : 'Deny'}</Badge>
        </span>
        <ArrowRight size={14} strokeWidth={2} className="bdfd__arrow" />
        <Badge tone={toDeny ? 'negative' : 'positive'} icon={toDeny ? ShieldX : ShieldCheck}>
          {toDeny ? 'Deny' : 'Allow'}
        </Badge>
      </div>
      <p className="bdfd__title">
        {toDeny ? 'Nothing else matched is now ' : 'Nothing else matched is '}
        <span className="bdfd__word">{toDeny ? 'Deny' : 'Allow'}</span>
        {toDeny ? '' : ' again'}
      </p>
      <p className="bdfd__line">
        {toDeny ? 'With a rule in place, a sign-in that no rule matches is denied.' : 'With no rules, every sign-in is allowed with a password.'}
      </p>
      <div className="bdfd__acts">
        {toDeny && (
          <Button variant="secondary" size="sm" icon={ShieldCheck} onClick={onAllow}>
            Allow instead
          </Button>
        )}
        <Button variant="neutral" size="sm" onClick={onClose}>
          {toDeny ? 'Keep Deny' : 'Got it'}
        </Button>
      </div>
    </motion.div>,
    appRoot(),
  )
}

export function DefaultFlipNote(props: { flip: DefaultFlip; stamp: number; onAllow: () => void; onClose: () => void }) {
  if (LINKED) return <LinkedFlip {...props} />
  return DOCKED ? <DockedFlip {...props} /> : <BesideFlip {...props} />
}

function BesideFlip({ flip, stamp, onAllow, onClose }: { flip: DefaultFlip; stamp: number; onAllow: () => void; onClose: () => void }) {
  const reduce = useReducedMotion()
  const anchor = useRef<HTMLElement | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    setOpen(false)
    const t = window.setTimeout(
      () => {
        anchor.current = document.getElementById('bb-terminal-title')?.closest<HTMLElement>('.bb__card') ?? null
        /* No card on screen (the start chooser came back with no rules left): nothing to point at. */
        if (anchor.current) setOpen(true)
        else onClose()
      },
      reduce ? 0 : AFTER_MS,
    )
    return () => window.clearTimeout(t)
    /* Once per turn: `stamp` is new each time. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp, reduce])

  const toDeny = flip === 'to-deny'
  const was = toDeny ? 'Allow' : 'Deny'
  const now = toDeny ? 'Deny' : 'Allow'
  return (
    <AnchoredPopover
      anchor={anchor}
      open={open}
      onClose={onClose}
      label="Nothing else matched changed"
      width={340}
      focusFirst={false}
      follow
      beside
      className={LOOK ? `bdf is-look ${toDeny ? 'is-to-deny' : 'is-to-allow'}` : 'bdf'}
    >
      {LOOK ? (
        <FlipLook toDeny={toDeny} onAllow={onAllow} onClose={onClose} />
      ) : (
      <>
      <div className="bdf__swap" aria-hidden>
        <span className="bdf__was">
          <Badge tone={toDeny ? 'positive' : 'negative'}>{was}</Badge>
        </span>
        <ArrowRight size={14} strokeWidth={2} className="bdf__arrow" />
        <motion.span
          className="bdf__now"
          initial={reduce ? false : { opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 24, delay: 0.22 }}
        >
          <Badge tone={toDeny ? 'negative' : 'positive'}>{now}</Badge>
        </motion.span>
      </div>
      <p className="bdf__title">{toDeny ? 'Nothing else matched is now Deny' : 'Nothing else matched is Allow again'}</p>
      <p className="bdf__line">
        {toDeny
          ? 'With a rule in place, a sign-in that no rule matches is denied. With no rules, every sign-in was allowed with a password.'
          : 'With no rules, every sign-in is allowed with a password.'}
      </p>
      <div className="bdf__acts">
        {toDeny && (
          <Button variant="secondary" size="sm" onClick={onAllow}>
            Allow instead
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={onClose}>
          Got it
        </Button>
      </div>
      </>
      )}
    </AnchoredPopover>
  )
}
