import { useEffect, useMemo, useState, type MutableRefObject } from 'react'

import type { Policy } from '../../data'
import { useBrand } from '../../store'
import { readersOf } from '../sign-in-tests/engine-run'
import {
  PANEL_ID,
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
import type { TryPanelProps } from '../sign-in-tests/TryPanel'
import { useSimEnv } from '../sim-env'
import { boundariesOf } from '../testing/boundaries'
import { rowsRead } from '../testing/rows-read'
import { useTestingSession } from '../testing/session-state'
import { todayIn, type FormField, type SignInForm } from '../testing/sign-in-form'
import { boardScope, tokenDomId, type TokenId } from '../testing/sign-in-sentence'
import { basicCheckRun, basicColumn, type BasicRun } from './check-basic'
import type { BasicKept } from './CheckBasicPanel'
import { firstCheckApp, onPolicyApps } from './test-mode'
import { useTestPhase } from './test-phase'

/* -----------------------------------------------------------------------------
   The builder's test form, as a hook (rollout.ts `checkOnBoard`, 7 Dec 2026):
   the same sign-in CheckBasicPanel.tsx keeps — the person, the policy's
   application, the conditions this draft reads — for a host that draws the
   form somewhere else (BoardCheck.tsx: a centred popup). CheckBasicPanel is
   left as it is, so the other lines draw exactly what they drew.

   Only Run runs: `run()` stays on the form, says what is missing under its
   row and returns null, or runs the draft once and returns what it made.
   -------------------------------------------------------------------------- */

/** What Run took: the answer, its plan, the policy walked, and the sign-in it was of. */
export interface FormRan extends BasicRun {
  form: SignInForm
  identity: IdentityValue | null
}

/** The props the hook hands TryPanel: everything but its title, its X and a result. */
export type FormProps = Omit<TryPanelProps, 'title' | 'onClose' | 'result' | 'onRun'>

export interface BasicForm {
  props: FormProps
  /** Run: null (and the form says why) while something is missing. */
  run: () => FormRan | null
  /** The sign-in as Run would take it, and its pick: what tells a result it is stale. */
  current: { form: SignInForm; identity: IdentityValue | null }
  /** A row of the form takes the focus (Change sign-in sends it to the person). */
  focusRow: (token: TokenId | null) => void
}

export function useBasicForm(saved: Policy | undefined, draft: Policy, kept: MutableRefObject<BasicKept | null>, reduced: boolean): BasicForm {
  const { policies, zones, fingerprints, apps, users, methods, defaultMethodId, groups } = useBrand()
  const lib = useMemo(() => ({ zones, fingerprints }), [zones, fingerprints])
  const env = useSimEnv()
  const session = useTestingSession()
  /* Phase 1 always answers (answer-note.ts); Phase 2 keeps Can't tell. Read at Run, as every other input is. */
  const [testPhase] = useTestPhase()

  /* Nobody yet, on the policy's first application, the facts its rules read at their defaults. */
  const blank = (): SignInForm => {
    const today = todayIn()
    const time = nowIn()
    const base = { ...initialTryPage(1, today, time).draft, appId: firstCheckApp(draft, apps) }
    return withDefaults(base, rowsRead(policies, draft, base.appId, lib), [], today, time)
  }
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
  const [ranOnce, setRanOnce] = useState(false)
  useEffect(() => {
    kept.current = { form, touched, identity }
  })

  const scope = useMemo(() => boardScope(draft), [draft])
  const rows = useMemo(() => rowsRead(policies, draft, form.appId, lib), [policies, draft, form.appId, lib])
  const bounds = useMemo(() => {
    const substitute = basicColumn(saved, draft, form.appId).substitute
    return boundariesOf(form, rows, substitute ? { substitute } : {}, policies, env, zones)
  }, [saved, draft, form, rows, policies, env, zones])
  const tips = useMemo(() => (form.appId ? tokenTips(readersOf(policies, form.appId, lib, draft)) : {}), [policies, form.appId, lib, draft])
  const found = useMemo(() => cardIssues(form, rows, zones), [form, rows, zones])
  const issues = submitted ? found : []

  const focusRow = (token: TokenId | null) => {
    if (!token) return
    window.requestAnimationFrame(() => {
      const row = document.getElementById(tokenDomId(PANEL_ID, token))
      const el = row?.matches('button') ? row : row?.querySelector<HTMLElement>('button')
      el?.focus()
    })
  }

  const run = (): FormRan | null => {
    if (found.length > 0) {
      setSubmitted(true)
      focusRow(issueToken(found))
      return null
    }
    const f = forRun(form, rows)
    const made = basicCheckRun(saved, draft, f, { policies, zones, env, users, groups, methods, defaultMethodId, ctx: { people: users, apps, zones, rows }, definite: testPhase === 1 })
    setSubmitted(false)
    setRanOnce(true)
    return { ...made, form: f, identity }
  }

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
    setRanOnce(false)
    focusRow('person')
  }

  const props: FormProps = {
    form,
    rows,
    issues,
    boundaries: bounds,
    tips,
    reduced,
    identities: identity ? [identity] : [],
    onIdentities: pickIdentities,
    onPatch: patch,
    saved: [],
    onUseSaved: () => undefined,
    savedOpen: false,
    onSavedOpen: () => undefined,
    ran: null,
    saveOpen: false,
    onSaveOpen: () => undefined,
    onReset: resettable({ mode: ranOnce ? 'journey' : 'form', identities: identity ? [identity] : [], touched, draft: form }, { appId: firstCheckApp(draft, apps) }) ? reset : undefined,
    scope,
  }
  return { props, run, current: { form: forRun(form, rows), identity }, focusRow }
}
