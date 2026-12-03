import { useSyncExternalStore } from 'react'

/* FIVE LOOKS FOR TWO PANELS (owner, 2 Dec 2026: "give me five different options for the second-factor setting and
   for sending an email notification … focus on visuals, focus on functions … no need to change any content").

   Second factor settings' Remember MFA Verification / Force MFA (rollout `mfaOneChoice`) and the email's Send to
   (rollout `emailPlain`) each take one of five looks. The words and what each control does stay the same in all five;
   only the layout changes. A small Look dropdown at the top of each panel picks one; the pick is kept per browser. */

export type MfaLook = 'rows' | 'summary' | 'scale' | 'columns' | 'use' | 'tabs'
export type EmailLook = 'header' | 'seg' | 'columns' | 'summary' | 'rows'

/* Round 2 (owner, 2 Dec 2026: "only the … settings row … I don't like any one of the [email] parts … five more for
   both"). Settings rows stays as his pick from round 1; every other round-1 look is gone. */
export const MFA_LOOKS: { value: MfaLook; label: string }[] = [
  { value: 'rows', label: 'Settings rows (your pick)' },
  { value: 'summary', label: '1 · Summary line' },
  { value: 'scale', label: '2 · Less often to more often' },
  { value: 'columns', label: '3 · Side-by-side columns' },
  { value: 'use', label: '4 · Rows with Use buttons' },
  { value: 'tabs', label: '5 · Tabs' },
]

export const EMAIL_LOOKS: { value: EmailLook; label: string }[] = [
  { value: 'header', label: 'A · Mail header' },
  { value: 'seg', label: 'B · End user, Admins or Both' },
  { value: 'columns', label: 'C · Side-by-side columns' },
  { value: 'summary', label: 'D · Summary line' },
  { value: 'rows', label: 'E · Rows like Settings rows' },
]

function store<T extends string>(key: string, base: T, allowed: readonly T[]) {
  const listeners = new Set<() => void>()
  const read = (): T => {
    try {
      const v = localStorage.getItem(key) as T | null
      return v && allowed.includes(v) ? v : base
    } catch {
      return base
    }
  }
  let current: T = typeof window === 'undefined' ? base : read()
  const set = (v: T) => {
    current = v
    try {
      localStorage.setItem(key, v)
    } catch {
      /* Private window or blocked storage: the pick still works for this load. */
    }
    listeners.forEach((l) => l())
  }
  const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }
  const use = (): T => useSyncExternalStore(subscribe, () => current, () => base)
  return { set, use }
}

const mfa = store<MfaLook>('idp.builder.mfa-look', 'rows', MFA_LOOKS.map((o) => o.value))
const email = store<EmailLook>('idp.builder.email-look', 'header', EMAIL_LOOKS.map((o) => o.value))

export const setMfaLook = mfa.set

/* Three versions of the nested second factor settings to compare (owner, 3 Dec 2026: "give me 3 versions … all the
   checks on the same level with no space · with space, the current one · toggles with a dropdown"). */
export type MfaVersion = 'level' | 'nested' | 'switches'
export const MFA_VERSIONS: { value: MfaVersion; label: string }[] = [
  { value: 'level', label: 'A · Ticks, one level' },
  { value: 'nested', label: 'B · Ticks, set in' },
  { value: 'switches', label: 'C · Ticks, switches for Remember / Force' },
]
const mfaVersion = store<MfaVersion>('idp.builder.mfa-version', 'nested', MFA_VERSIONS.map((o) => o.value))
export const setMfaVersion = mfaVersion.set
export const useMfaVersion = mfaVersion.use
export const setEmailLook = email.set

/* Picked (owner, 3 Dec 2026: "I like look 1 and d"): Second factor = 1 · Summary line, email = D · Summary line.
   The dropdowns are hidden and the picks are pinned; the other looks stay in the code. */
export const MFA_PICK: MfaLook = 'summary'
export const EMAIL_PICK: EmailLook = 'summary'

/** Whether the Look dropdowns are drawn. Off since the 3 Dec pick. */
export const useLooksShown = (): boolean => false

/** The look in force: the pick where the dropdown is drawn, the owner's pick everywhere else. */
export function useMfaLook(): MfaLook {
  const v = mfa.use()
  return useLooksShown() ? v : MFA_PICK
}

export function useEmailLook(): EmailLook {
  const v = email.use()
  return useLooksShown() ? v : EMAIL_PICK
}
