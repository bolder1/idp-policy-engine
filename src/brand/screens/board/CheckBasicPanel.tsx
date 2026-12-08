import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'

import type { Policy } from '../../data'
import { useBrand } from '../../store'
import { readersOf } from '../sign-in-tests/engine-run'
import { BUILDER_CHECK } from '../sign-in-tests/names'
import {
  PANEL_ID,
  PANEL_SLIDE,
  cardIssues,
  forRun,
  initialTryPage,
  issueToken,
  nowIn,
  personPick,
  resettable,
  tokenTips,
  withDefaults,
  type IdentityValue,
} from '../sign-in-tests/sign-in-card'
import { TryPanel } from '../sign-in-tests/TryPanel'
import { useSimEnv } from '../sim-env'
import { boundariesOf } from '../testing/boundaries'
import { rowsRead } from '../testing/rows-read'
import { useTestingSession } from '../testing/session-state'
import { todayIn, type FormField, type SignInForm } from '../testing/sign-in-form'
import { boardScope, tokenDomId, type TokenId } from '../testing/sign-in-sentence'
import { basicCheck, basicColumn, draftMarkOf, type BasicResult } from './check-basic'
import { CheckBasicResultBody, CheckBasicResultFoot } from './CheckBasicResult'
import { firstCheckApp, onPolicyApps } from './test-mode'
import './check-basic.css'

/* -----------------------------------------------------------------------------
   Check access v1 in the builder (spec 6 Dec 2026, §1; rollout.ts
   `builderCheckPanel`, Design only): "a right side panel where we first add
   and then the same panel showcases the result". The bar's Check access (T)
   opens it in the builder's one right column; the board stays visible and
   editable on the left. No canvas takeover, no `testOn`.

     form    TryPanel as the page draws it: Person, Application (this
             policy's), the conditions this draft reads; Reset · Run (the one
             orange, ⌃↵). Run with something missing says so under its row
             and Run stays enabled.
     result  the same panel, its body and foot swapped (TryPanel `result`):
             CheckBasicResult.tsx. Change sign-in goes back with the values
             kept.

   Only Run runs: the result is a snapshot (check-basic.ts `basicCheck`), and
   when the draft or the sign-in moves on it says "Changes not run yet" with
   Run again — never a rerun of its own.

   The form outlives a close (`kept`, BoardBuilder's `basicKept`), for the
   life of the builder. PolicyCheck.tsx, the canvas run, is not used here and
   not changed: it stays behind the flag off.
   -------------------------------------------------------------------------- */

/** What the panel keeps while it is shut, for the life of the builder. */
export interface BasicKept {
  form: SignInForm
  touched: FormField[]
  identity: IdentityValue | null
}

/** What Run took: the answer, and the sign-in and pick it was of. */
interface Ran {
  result: BasicResult
  form: SignInForm
  identity: IdentityValue | null
}

export interface CheckBasicPanelProps {
  /** The policy as stored; undefined for one never saved. */
  saved: Policy | undefined
  /** The builder's draft, unsaved edits included: what runs. */
  draft: Policy
  kept: MutableRefObject<BasicKept | null>
  onClose: () => void
  /** Which body shows: the bar's Save steps back to secondary while the form (and its orange Run) is up. */
  onShowing?: (view: 'form' | 'result') => void
}

/** Two sign-ins are the same run when every fact is. */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function CheckBasicPanel({ saved, draft, kept, onClose, onShowing }: CheckBasicPanelProps) {
  const { policies, zones, fingerprints, apps, users, groups, methods, defaultMethodId } = useBrand()
  const lib = useMemo(() => ({ zones, fingerprints }), [zones, fingerprints])
  const env = useSimEnv()
  const session = useTestingSession()
  const reduced = useReducedMotion() === true

  /* Nobody yet, on the policy's first application, the facts its rules read at their defaults. */
  const blank = (): SignInForm => {
    const today = todayIn()
    const time = nowIn()
    const base = { ...initialTryPage(1, today, time).draft, appId: firstCheckApp(draft, apps) }
    return withDefaults(base, rowsRead(policies, draft, base.appId, lib), [], today, time)
  }
  /* Where it opens: as it was left — or the sign-in a route loaded for this policy (`session.loadBoard`) — or blank. */
  const [start] = useState<BasicKept>(() => {
    if (kept.current) return kept.current
    const stored = saved ? session.boardForms[saved.id] : undefined
    if (stored) {
      const f = onPolicyApps(stored, draft, apps)
      return { form: f, touched: [], identity: f.personId }
    }
    return { form: blank(), touched: [], identity: null }
  })
  const [form, setForm] = useState<SignInForm>(start.form)
  const [touched, setTouched] = useState<FormField[]>(start.touched)
  const [identity, setIdentity] = useState<IdentityValue | null>(start.identity)
  const [submitted, setSubmitted] = useState(false)
  const [ran, setRan] = useState<Ran | null>(null)
  const [view, setView] = useState<'form' | 'result'>('form')
  useEffect(() => {
    kept.current = { form, touched, identity }
  })
  useEffect(() => {
    onShowing?.(view)
  }, [view, onShowing])

  const scope = useMemo(() => boardScope(draft), [draft])
  const rows = useMemo(() => rowsRead(policies, draft, form.appId, lib), [policies, draft, form.appId, lib])
  const bounds = useMemo(() => {
    const substitute = basicColumn(saved, draft, form.appId).substitute
    return boundariesOf(form, rows, substitute ? { substitute } : {}, policies, env, zones)
  }, [saved, draft, form, rows, policies, env, zones])
  const tips = useMemo(() => (form.appId ? tokenTips(readersOf(policies, form.appId, lib, draft)) : {}), [policies, form.appId, lib, draft])
  const found = useMemo(() => cardIssues(form, rows, zones), [form, rows, zones])
  const issues = submitted ? found : []

  /* A row of the form takes the focus: where Run with something missing, and Change sign-in, send it. */
  const focusRow = (token: TokenId | null) => {
    if (!token) return
    window.requestAnimationFrame(() => {
      const row = document.getElementById(tokenDomId(PANEL_ID, token))
      const el = row?.matches('button') ? row : row?.querySelector<HTMLElement>('button')
      el?.focus()
    })
  }

  // --- Run, and only Run ---

  const runNow = () => {
    if (found.length > 0) {
      setSubmitted(true)
      setView('form')
      focusRow(issueToken(found))
      return
    }
    const f = forRun(form, rows)
    const result = basicCheck(saved, draft, f, { policies, zones, env, users, groups, methods, defaultMethodId, ctx: { people: users, apps, zones, rows } })
    setRan({ result, form: f, identity })
    setSubmitted(false)
    setView('result')
  }
  /* The draft or the sign-in has moved on since Run: the result says so, and waits. */
  const stale = !!ran && (ran.result.draftMark !== draftMarkOf(draft) || !same(forRun(form, rows), forRun(ran.form, rows)) || ran.identity !== identity)

  /* Ctrl+Enter (⌘ on a Mac) presses Run while the form shows, before the builder reads it as Save. */
  const latest = useRef({ runNow, view, onClose })
  useLayoutEffect(() => {
    latest.current = { runNow, view, onClose }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && latest.current.view === 'form') {
        e.preventDefault()
        e.stopPropagation()
        latest.current.runNow()
        return
      }
      /* Escape shuts the panel, unless something open over it takes that Escape itself. The board stays live beside
         the panel, so its menus and a field being typed in on it keep their own Escape too. */
      if (e.key === 'Escape') {
        if (document.querySelector('.sit-panel [aria-expanded="true"], .bbtop [aria-expanded="true"], .bx-apop, [role="menu"], [role="listbox"], [role="dialog"]:not([aria-modal="false"])')) return
        const t = e.target
        if (t instanceof Element && !t.closest('.sit-panel') && t.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
        e.preventDefault()
        latest.current.onClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [])

  // --- The form's changes: they wait for Run ---

  const patch = (p: Partial<SignInForm>, field: FormField) => {
    const nextTouched = touched.includes(field) ? touched : [...touched, field]
    let next = { ...form, ...p }
    if (field === 'app') next = withDefaults(next, rowsRead(policies, draft, next.appId, lib), nextTouched, todayIn(), nowIn())
    setTouched(nextTouched)
    setForm(next)
  }
  const pickIdentities = (next: readonly IdentityValue[]) => {
    const value = next[0] ?? null
    setIdentity(value)
    setForm((f) => ({ ...f, personId: value ? personPick(value, users).personId : null }))
    if (!touched.includes('person')) setTouched((t) => [...t, 'person'])
  }
  const reset = () => {
    setForm(blank())
    setTouched([])
    setIdentity(null)
    setSubmitted(false)
    setRan(null)
    focusRow('person')
  }
  const changeSignIn = () => {
    setView('form')
    focusRow('person')
  }

  const result =
    view === 'result' && ran
      ? {
          body: (
            <motion.div
              key="result"
              className="bbchk-basic__swap"
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={PANEL_SLIDE}
            >
              <CheckBasicResultBody result={ran.result} stale={stale} onRunAgain={runNow} />
            </motion.div>
          ),
          foot: <CheckBasicResultFoot onChange={changeSignIn} result={ran.result} />,
        }
      : undefined

  return (
    <TryPanel
      title={BUILDER_CHECK}
      form={form}
      rows={rows}
      issues={issues}
      boundaries={bounds}
      tips={tips}
      reduced={reduced}
      identities={identity ? [identity] : []}
      onIdentities={pickIdentities}
      onPatch={patch}
      onRun={runNow}
      saved={[]}
      onUseSaved={() => undefined}
      savedOpen={false}
      onSavedOpen={() => undefined}
      ran={null}
      saveOpen={false}
      onSaveOpen={() => undefined}
      onClose={onClose}
      onReset={resettable({ mode: ran ? 'journey' : 'form', identities: identity ? [identity] : [], touched, draft: form }, { appId: firstCheckApp(draft, apps) }) ? reset : undefined}
      scope={scope}
      result={result}
    />
  )
}
