import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Copy, Pencil, Replace, type LucideIcon } from 'lucide-react'

import { Badge, Button, Modal } from '../kit'
import { appsOf, type App, type Policy } from '../data'
import { useBrand } from '../store'
import { AppLogo } from '../logos/AppLogo'

/* -----------------------------------------------------------------------------
   EDIT POLICY, FROM AN APPLICATION'S POLICIES TAB — one button, one popup
   (rollout `appEditChoice`, Design only; owner, 14 Dec 2026: "add an Edit policy
   button. When clicked, it should first open a popup with complete information
   for each option. Users can select what they want to happen, then confirm").

   It replaces the head's split button (Open policy, with Copy for this app and
   Replace policy behind a chevron), where two of the three ways were a menu row
   with no word on what they would do. Here every way is a card that says it,
   with the applications it reaches, and nothing happens until the foot's one
   button, which says the picked way.

     · Change the rules (on every application, when shared): the builder,
       straight into editing; the line says when users feel it (active,
       inactive, or a saved draft picked up).
     · Change the rules on {app} only: only when other applications share it.
     · Use a different policy: another policy in this one's place here. On hold
       while `HEAD_REPLACE_ON_HOLD` is: drawn, disabled, with its pill.

   Every card names the applications it reaches ("Applies to", and "Unchanged
   on" for the copy), with logos (owner, 14 Dec 2026: "should be clear enough
   for the users what he is going to do and what he is going to achieve").

   Selection is blue (`.bfork__way.is-on`), never orange; the foot's button is
   the view's one orange.
   -------------------------------------------------------------------------- */

type Way = 'edit' | 'copy' | 'replace'

export function AppEditChoice({
  open,
  policy,
  app,
  replaceHeld,
  live,
  draft,
  onClose,
  onEdit,
  onCopy,
  onReplace,
}: {
  open: boolean
  policy: Policy
  app: App
  /** Replace is on hold (`HEAD_REPLACE_ON_HOLD`): shown, not offered. */
  replaceHeld: boolean
  /** The policy is active: an edit reaches sign-ins once saved. */
  live: boolean
  /** Unpublished changes are saved on it: editing picks them up. */
  draft: boolean
  onClose: () => void
  onEdit: () => void
  onCopy: () => void
  onReplace: () => void
}) {
  const { apps } = useBrand()
  const others = useMemo(() => appsOf(policy, apps).filter((a) => a.id !== app.id), [policy, apps, app.id])
  const shared = others.length > 0

  /* Each card: the title is the outcome, the line says what happens and when users feel it, and the rows under it
     name the applications it reaches, with their logos, so nothing is left to guess. */
  const when = draft
    ? 'Picks up your unpublished changes.'
    : live
      ? 'Users get the new rules once you save.'
      : 'It is inactive, so no sign-ins change until you make it active.'
  const here = [{ id: app.id, name: app.name }]
  const ways: { id: Way; icon: LucideIcon; title: string; line: string; reach: { label: string; apps: readonly { id: string; name: string }[] }[]; held?: boolean }[] = [
    {
      id: 'edit',
      icon: Pencil,
      title: shared ? 'Change the rules on every application' : 'Change the rules',
      line: `Opens this policy in the builder, ready to edit. ${when}`,
      reach: [{ label: 'Applies to', apps: [...here, ...others] }],
    },
    ...(shared
      ? [
          {
            id: 'copy' as const,
            icon: Copy,
            title: `Change the rules on ${app.name} only`,
            line: `Makes a copy of this policy for ${app.name} and opens it in the builder. The other applications keep this policy as it is.`,
            reach: [
              { label: 'Applies to', apps: here },
              { label: 'Unchanged on', apps: others },
            ],
          },
        ]
      : []),
    {
      id: 'replace',
      icon: Replace,
      title: 'Use a different policy',
      line: `Pick another policy to protect ${app.name}. This one comes off ${app.name} and is not deleted.`,
      reach: [{ label: 'Applies to', apps: here }],
      held: replaceHeld,
    },
  ]
  const offered = ways.filter((w) => !w.held)

  const [way, setWay] = useState<Way>('edit')
  useEffect(() => {
    if (open) setWay('edit')
  }, [open])

  /* One radio group: one Tab stop, the arrow keys move and pick, skipping a way on hold. */
  const refs = useRef<Partial<Record<Way, HTMLButtonElement | null>>>({})
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    e.preventDefault()
    const at = offered.findIndex((w) => w.id === way)
    const next = offered[(at + step + offered.length) % offered.length]
    setWay(next.id)
    refs.current[next.id]?.focus()
  }
  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => refs.current.edit?.focus(), 60)
    return () => window.clearTimeout(t)
  }, [open])

  const go = () => {
    onClose()
    if (way === 'edit') onEdit()
    else if (way === 'copy') onCopy()
    else onReplace()
  }
  const verb = way === 'edit' ? 'Edit policy' : way === 'copy' ? 'Copy and edit' : 'Choose policy'
  const verbIcon = way === 'edit' ? Pencil : way === 'copy' ? Copy : Replace

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit policy"
      width={560}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" icon={verbIcon} onClick={go}>
            {verb}
          </Button>
        </>
      }
    >
      <div className="bfork is-popup baec">
        <p className="bfork__policy">
          What do you want to do with <b>{policy.name}</b>?
        </p>
        <div className="bfork__ways" role="radiogroup" aria-label="What to do" onKeyDown={onKey}>
          {ways.map((w) => {
            const on = way === w.id
            return (
              <button
                key={w.id}
                ref={(el) => {
                  refs.current[w.id] = el
                }}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={w.held || undefined}
                disabled={w.held}
                tabIndex={on ? 0 : -1}
                className={`bfork__way${on ? ' is-on' : ''}${w.held ? ' is-held' : ''}`}
                onClick={() => setWay(w.id)}
              >
                <span className="bfork__wayicon" aria-hidden>
                  <w.icon size={16} strokeWidth={1.9} />
                </span>
                <span className="bfork__waytext">
                  <strong>
                    {w.title}
                    {w.held && <Badge className="baec__pill">On hold</Badge>}
                  </strong>
                  <em>{w.line}</em>
                  {/* The applications the way reaches, as the Remove dialog draws them: logos and a count. */}
                  {!w.held && w.reach.map((r) => <Reach key={r.label} label={r.label} apps={r.apps} />)}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}

/* The applications a way reaches, by logo and name (owner, 14 Dec 2026: "add app logos, names"): a label, then a chip
   for each, three at most and "+N more" after, so a long list keeps the card short. */
const CHIPS = 3
function Reach({ label, apps }: { label: string; apps: readonly { id: string; name: string }[] }) {
  if (apps.length === 0) return null
  return (
    <span className="baec__reach">
      <span className="baec__reachlabel">{label}</span>
      {apps.slice(0, CHIPS).map((a) => (
        <span key={a.id} className="baec__chip">
          <AppLogo appId={a.id} name="" size={16} />
          <span>{a.name}</span>
        </span>
      ))}
      {apps.length > CHIPS && <span className="baec__more">+{apps.length - CHIPS} more</span>}
    </span>
  )
}
