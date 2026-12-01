import { useEffect, useId, useState, type ReactNode } from 'react'

import { Note, SaveBar, Toggle } from '../../kit'
import { useLeaveGuard } from '../../leave-guard'
import { Picker } from '../../picker'
import { useBrand } from '../../store'
import { firstFocus, focusSetting } from './arrive'
import { PASSWORD_FIELDS, PASSWORD_PARENT, labelOf } from './auth-fields'
import { LOCKOUT_OPTIONS, usePasswordPolicy, validatePassword, type PasswordPolicy } from './password-store'
import './auth-proposed.css'

/* -----------------------------------------------------------------------------
   Authentication methods, Password tab, in Proposed: the live console's Password Policy page (Basic and Advanced) with
   the Reset password and Change password at first sign-in settings joined to it, so one tab holds every password rule.
   Lockout covers password and two-step verification alike, which is why it lives here.

   One draft, one footer (Save, Cancel). A value that cannot be saved says why under its field once Save has been tried.
   -------------------------------------------------------------------------- */

type Key = keyof PasswordPolicy
const label = (k: Key) => labelOf(PASSWORD_FIELDS, k)
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: String(from + i) }))
const SIMILAR = range(2, 10)
const HISTORY = range(0, 10)
const ATTEMPTS = range(1, 10)
const LOCKOUT = LOCKOUT_OPTIONS.map((o) => ({ value: String(o.minutes), label: o.label }))

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="cauth__section" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  )
}

export function PasswordTab({ field }: { field?: string }) {
  const store = useBrand()
  const [saved, setSaved] = usePasswordPolicy()
  const [draft, setDraft] = useState<PasswordPolicy>(saved)
  const [tried, setTried] = useState(false)
  const uid = useId()
  const errors = validatePassword(draft)
  const first = Object.values(errors)[0] ?? null
  const dirty = (Object.keys(draft) as Key[]).some((k) => draft[k] !== saved[k])
  const shown = (k: Key) => (tried ? errors[k] : undefined)

  /* A search result names a field: focus it once per navigation, so coming back to this tab leaves focus alone. A reset
     option drawn only while recovery by email is on lands on that switch when it is off. */
  useEffect(() => {
    if (!field) return
    const parent = PASSWORD_PARENT[field as Key]
    return firstFocus(store.screen, () => focusSetting(document, field) || (!!parent && focusSetting(document, parent)))
  }, [field, store.screen])

  const set = <K extends Key>(k: K, v: PasswordPolicy[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const save = (): boolean => {
    if (first) {
      setTried(true)
      return false
    }
    setSaved(draft)
    setTried(false)
    store.showToast('Password settings saved')
    return true
  }
  const cancel = () => {
    const was = draft
    setDraft(saved)
    setTried(false)
    store.showToast('Changes discarded', { label: 'Undo', run: () => setDraft(was) })
  }

  useLeaveGuard({ dirty, save, saveLabel: 'Save', blocked: first })

  const number = (k: 'minLength' | 'maxLength' | 'expiryDays', hint?: string) => {
    const err = shown(k)
    return (
      <div className="cauth__field" data-setting={k}>
        <label htmlFor={`${uid}-${k}`}>{label(k)}</label>
        <input
          id={`${uid}-${k}`}
          className="bb__input cauth__input"
          type="number"
          inputMode="numeric"
          min={0}
          value={Number.isFinite(draft[k]) ? draft[k] : ''}
          onChange={(e) => set(k, e.target.value === '' ? Number.NaN : Number(e.target.value))}
          aria-invalid={err ? true : undefined}
          aria-describedby={err ? `${uid}-${k}-err` : undefined}
        />
        {/* The reason replaces the hint while the value is invalid: one line under the field. */}
        {err ? (
          <p className="cauth__err" id={`${uid}-${k}-err`} role="alert">
            {err}
          </p>
        ) : (
          hint && <p className="cauth__hint">{hint}</p>
        )}
      </div>
    )
  }
  const sw = (k: Key) => (
    <div className="cauth__switch" data-setting={k}>
      <span>{label(k)}</span>
      <Toggle checked={draft[k] as boolean} onChange={(v) => set(k, v as never)} label={label(k)} />
    </div>
  )
  const pick = (k: 'maxSimilar' | 'history' | 'maxAttempts' | 'lockoutMinutes', options: { value: string; label: string }[], hint?: string) => (
    <div className="cauth__field" data-setting={k}>
      <label id={`${uid}-${k}`}>{label(k)}</label>
      <Picker label={label(k)} width="content" value={String(draft[k])} options={options} onChange={(v) => set(k, Number(v))} />
      {hint && <p className="cauth__hint">{hint}</p>}
    </div>
  )

  const symbolsErr = shown('allowedSymbols')

  return (
    <div className="cauth__cols">
      <div className="cauth__form">
        <Section title="Complexity">
          {number('minLength')}
          {number('maxLength')}
          <div className="cauth__field" data-setting="allowedSymbols">
            <label htmlFor={`${uid}-symbols`}>{label('allowedSymbols')}</label>
            <input
              id={`${uid}-symbols`}
              className="bb__input cauth__input"
              type="text"
              value={draft.allowedSymbols}
              onChange={(e) => set('allowedSymbols', e.target.value)}
              spellCheck={false}
              aria-invalid={symbolsErr ? true : undefined}
              aria-describedby={symbolsErr ? `${uid}-symbols-err` : undefined}
            />
            {/* The rule and its reason are one sentence: the reason replaces the hint while the value breaks it. */}
            {symbolsErr ? (
              <p className="cauth__err" id={`${uid}-symbols-err`} role="alert">
                {symbolsErr}
              </p>
            ) : (
              <p className="cauth__hint">Should not contain any digits or alphabets.</p>
            )}
          </div>
          {number('expiryDays', 'Passwords expire based on the last password update date plus the expiry period.')}
          {sw('requireLower')}
          {sw('requireUpper')}
          {sw('requireNumber')}
          {sw('requireSymbol')}
        </Section>

        <Section title="Similarity">
          {sw('restrictEmail')}
          {sw('restrictUsername')}
          {sw('restrictFirstName')}
          {sw('restrictLastName')}
          {pick('maxSimilar', SIMILAR, 'Up to this many consecutive characters from the selected personal details are allowed.')}
        </Section>

        <Section title="History and lockout">
          {pick('history', HISTORY, 'Number of previous passwords that cannot be the new password.')}
          {sw('unlockByForgotPassword')}
          {pick('maxAttempts', ATTEMPTS, 'Applies to both password and two-step verification.')}
          {pick('lockoutMinutes', LOCKOUT)}
        </Section>

        <Section title="Password reset">
          {sw('recoverEmail')}
          {/* Today's four options under recovery by email, shown while it is on, as Today shows them. */}
          {draft.recoverEmail && (
            <div className="cauth__children">
              {sw('linkRegistered')}
              {sw('otpRegistered')}
              {sw('linkAlternate')}
              {sw('otpAlternate')}
            </div>
          )}
          {sw('recoverPhone')}
          {sw('recover2fa')}
        </Section>

        <Section title="After a reset">
          {sw('changeAfterAdminReset')}
          {sw('changeOnFirstSignIn')}
        </Section>
      </div>

      <aside className="cauth__notes" aria-label="Notes">
        <Note title="Good to know">
          <ul>
            <li>Passwords do not expire when the expiry days are 0.</li>
            <li>When two-step verification is on, users verify a second factor before changing the password.</li>
            <li>When it is off, only the first factor is checked.</li>
          </ul>
        </Note>
      </aside>

      <SaveBar open={dirty} onSave={save} saveLabel="Save" onDiscard={cancel} discardLabel="Cancel" />
    </div>
  )
}
