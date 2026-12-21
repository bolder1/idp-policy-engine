import { useState } from 'react'
import { shows } from '../rollout'

/* The installer's version pick and the banner's hide, kept per browser (rollout `mfaInstallerMove`). */

export type InstallerLook = 'button' | 'banner'
/** The button only: no Installer pick, no banner (rollout `mfaInstallerButtonOnly`). */
export const BUTTON_ONLY: boolean = shows('mfaInstallerButtonOnly')
const LOOK_KEY = 'idp.mfa-installer-look-2'
const HIDE_KEY = 'idp.mfa-installer-banner-hidden'

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* private mode: the pick lasts this visit */
  }
}

/** The pick, kept per browser. Button first (owner, 18 Dec 2026: "by default keep the button only"). */
export function useInstallerLook() {
  const [look, setLookState] = useState<InstallerLook>(() => (!BUTTON_ONLY && read(LOOK_KEY) === 'banner' ? 'banner' : 'button'))
  const [hidden, setHidden] = useState(() => read(HIDE_KEY) === '1')
  const setLook = (v: string) => {
    const next: InstallerLook = v === 'button' ? 'button' : 'banner'
    setLookState(next)
    write(LOOK_KEY, next)
    /* Picking Banner again brings a hidden banner back. */
    if (next === 'banner') {
      setHidden(false)
      write(HIDE_KEY, null)
    }
  }
  const hide = () => {
    setHidden(true)
    write(HIDE_KEY, '1')
  }
  return { look, setLook, hidden, hide }
}
