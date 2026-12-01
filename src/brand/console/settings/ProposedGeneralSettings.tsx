import { useEffect, useId, useState } from 'react'

import { SaveBar, Toggle } from '../../kit'
import { useLeaveGuard } from '../../leave-guard'
import { useBrand } from '../../store'
import { firstFocus, focusSetting } from './arrive'
import { AUTH_GENERAL_SEED, typedIssues, type AuthGeneral } from '../../screens/auth-general'
import { GeneralSettings } from '../../screens/auth-general-settings'
import { PROPOSED_GENERAL_FIELDS, labelOf } from './auth-fields'
import { useProposedAuth, type ProposedAuth } from './auth-store'
import './auth-proposed.css'

/* -----------------------------------------------------------------------------
   Authentication methods, General settings tab, in Proposed (spec 2026-11-28-console-round2-one-home, 5.1). Every
   two-step setting has this one home: the rows Today shows (additional admins, mobile issuer name, device profile
   expiry; the hidden rows stay hidden) plus two more switches. Passkey sign-in is a switch here because the passkey's
   family has no settings slider.

   Everything waits for Save, switches too: one draft, one footer (Save, Cancel), and leaving with changes asks.
   -------------------------------------------------------------------------- */

const label = (key: keyof ProposedAuth) => labelOf(PROPOSED_GENERAL_FIELDS, key)

export function ProposedGeneralSettings({ field }: { field?: string }) {
  const store = useBrand()
  const [saved, setSaved] = useProposedAuth()
  const [draft, setDraft] = useState<ProposedAuth>(saved)
  const id = useId()
  const dirty = (Object.keys(draft) as (keyof ProposedAuth)[]).some((k) => draft[k] !== saved[k])
  const issues = typedIssues({ mobileIssuer: draft.mobileIssuer, deviceExpiryDays: draft.deviceExpiryDays })
  const blocked = issues.mobileIssuer ?? issues.deviceExpiryDays ?? null

  /* A search result names a field: scroll to it and put focus on its control, once per navigation, so coming back to
     this tab leaves focus alone. */
  useEffect(() => {
    return field ? firstFocus(store.screen, () => focusSetting(document, field)) : undefined
  }, [field, store.screen])

  const save = (): boolean => {
    if (blocked) return false
    const next: ProposedAuth = { ...draft, mobileIssuer: draft.mobileIssuer.trim(), deviceExpiryDays: String(Number(draft.deviceExpiryDays)) }
    setSaved(next)
    setDraft(next)
    store.showToast('General settings saved')
    return true
  }
  const cancel = () => {
    const was = draft
    setDraft(saved)
    store.showToast('Changes discarded', { label: 'Undo', run: () => setDraft(was) })
  }

  useLeaveGuard({ dirty, save, saveLabel: 'Save', blocked })

  const rows: AuthGeneral = { ...AUTH_GENERAL_SEED, forAdmins: draft.forAdmins, mobileIssuer: draft.mobileIssuer, deviceExpiryDays: draft.deviceExpiryDays }
  const setSwitch = (k: 'enforceSetupOnFirstSignIn' | 'passkeySignIn') => (v: boolean) => setDraft((d) => ({ ...d, [k]: v }))

  return (
    <div className="bm8__genpane">
      <GeneralSettings
        value={rows}
        issues={issues}
        onChange={(next) => setDraft((d) => ({ ...d, forAdmins: next.forAdmins, mobileIssuer: next.mobileIssuer, deviceExpiryDays: next.deviceExpiryDays }))}
      />
      <section className="cauth__section" aria-labelledby={`${id}-signin`}>
        <h3 id={`${id}-signin`}>Sign-in</h3>
        {(['enforceSetupOnFirstSignIn', 'passkeySignIn'] as const).map((k) => (
          <div key={k} className="cauth__switch" data-setting={k}>
            <span>{label(k)}</span>
            <Toggle checked={draft[k]} onChange={setSwitch(k)} label={label(k)} />
          </div>
        ))}
      </section>
      <SaveBar open={dirty} onSave={save} saveLabel="Save" blocked={!!blocked} blockedReason={blocked ?? undefined} onDiscard={cancel} discardLabel="Cancel" />
    </div>
  )
}
