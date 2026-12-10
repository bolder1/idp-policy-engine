import { SHEET_FIXES, WHATSAPP_OTP } from './methods'
import { FAMILIES, allSettings, type MfaFamily, type MfaMethod, type MfaSetting } from './mfa-settings'

/* -----------------------------------------------------------------------------
   Joining the catalogue to the sheet.

   Two models describe the same twenty-one methods and neither was written with
   the other in mind. `methods.ts` is what the screens render — it has a
   `channel` string per method and knows about enrolments, balances and blockers.
   `mfa-settings.ts` is the MFA settings spreadsheet, modelled: families that own
   settings, methods that own settings, and where each setting is being migrated
   from. This file is the join, kept out of the screens because getting it wrong
   is silent — a lookup that misses returns undefined and the setting simply does
   not render.

   Everything here is hand-written rather than derived. Lowercasing both sides
   and hoping would connect nine of eleven families and then quietly drop the
   two that matter, which is exactly the failure mode a join like this invites.
   -------------------------------------------------------------------------- */

export type MfaValue = string | number | boolean
export type MfaValues = Record<string, MfaValue>

/* The key has to carry the scope AND the owner, not just the setting id.

   Two independent collisions make the naive key wrong. `otpSettings()` is a
   function invoked once for SMS and once for Email, so 'otp-length' exists
   twice with the same id — key by id alone and changing the SMS code length
   silently changes Email's too. Separately, three ids are used as both a family
   and a method id ('kba', 'grid', 'rsa'), so owner alone is not enough either.
   Scope plus owner plus id is the smallest key that survives both. */
export function settingKey(scope: 'family' | 'method', owner: string, id: string): string {
  return `${scope}:${owner}:${id}`
}

/* …except where the two copies are meant to be ONE value (the testers' sheet, 28 Nov 2026, `methodsSheetFixes`). The
   old console applied one OTP length and one OTP validity to OTP over SMS, OTP over Email, OTP over SMS and Email and
   OTP over Alternate Email, so the SMS and Email drawers read and write one key for those two ids, and changing it in
   one shows in the other. Every other family setting keeps its own key, as above. */
export const SHARED_OTP_IDS: readonly string[] = ['otp-length', 'otp-validity']
/** The owner part of the shared key: every one-time code, not one family's. */
const SHARED_OTP_OWNER = 'OTP'

/** Where a family setting is stored: the shared OTP key for OTP length and validity under the gate, else the family's own. */
export function familySettingKey(channel: string, id: string, shared: boolean = SHEET_FIXES): string {
  return shared && SHARED_OTP_IDS.includes(id) ? settingKey('family', SHARED_OTP_OWNER, id) : settingKey('family', channel, id)
}

/** A family setting's value. The shared OTP pair starts from what the SMS family held, then the field's default. */
export function readFamilySetting(values: MfaValues, channel: string, id: string, fallback: MfaValue, shared: boolean = SHEET_FIXES): MfaValue {
  const own = values[familySettingKey(channel, id, shared)]
  if (own !== undefined) return own
  if (shared && SHARED_OTP_IDS.includes(id)) return values[settingKey('family', 'SMS', id)] ?? fallback
  return fallback
}

/* `channel` on the catalogue is a display name; the sheet's families have ids.
   Four match exactly, five more match if you ignore case, and two have no string
   relation at all — "Security Questions" is the sheet's "Knowledge questions",
   and "RSA Authenticator" is its "RSA". Those two are the reason this is a table
   and not a `toLowerCase()`. */
export const FAMILY_OF_CHANNEL: Record<string, string> = {
  SMS: 'sms',
  Email: 'email',
  'Authenticator App': 'authenticator',
  'miniOrange Authenticator': 'miniorange',
  'Call Verification': 'call',
  'Hardware Token': 'hardware',
  'Security Questions': 'kba',
  'Grid Pattern': 'grid',
  'Smart Cards': 'smartcard',
  'RSA Authenticator': 'rsa',
  /* "Biometrics" on the page (21 Sep 2026); the sheet's family is still "biometric". */
  Biometrics: 'biometric',
}

/* Method ids agree fifteen times out of twenty-one. The six that disagree are
   all the same shape — the two halves of the name in the other order, or an
   abbreviation — which is precisely why matching them by algorithm would look
   like it worked right up until it matched the wrong pair. */
export const MFA_METHOD_ID: Record<string, string> = {
  fido2: 'passkey',
  'otp-sms': 'sms-otp',
  'otp-sms-email': 'sms-email-otp',
  ...(WHATSAPP_OTP ? { 'otp-whatsapp': 'whatsapp-otp' } : {}),
  'otp-email': 'email-otp',
  'otp-alt-email': 'email-alt',
  'otp-call': 'call-otp',
}

export function familyForChannel(channel: string): MfaFamily | undefined {
  const id = FAMILY_OF_CHANNEL[channel]
  return id ? FAMILIES.find((f) => f.id === id) : undefined
}

export function mfaMethodFor(v5Id: string): MfaMethod | undefined {
  const target = MFA_METHOD_ID[v5Id] ?? v5Id
  for (const f of FAMILIES) {
    const hit = f.methods.find((m) => m.id === target)
    if (hit) return hit
  }
  return undefined
}

/** Settings that belong to this method alone. Only miniOrange Push has any. */
export function methodSettingsFor(v5Id: string): MfaSetting[] {
  return mfaMethodFor(v5Id)?.settings ?? []
}

/** The channel whose settings page holds a setting: the first family in FAMILIES order that has it, shared or a method's own. */
export function channelForSetting(settingId: string): string | undefined {
  const hit = allSettings().find((x) => x.setting.id === settingId)
  if (!hit) return undefined
  return Object.keys(FAMILY_OF_CHANNEL).find((c) => FAMILY_OF_CHANNEL[c] === hit.familyId)
}

/** Settings shared by every method in the family. */
export function familySettingsFor(channel: string): MfaSetting[] {
  return familyForChannel(channel)?.settings ?? []
}

/* -----------------------------------------------------------------------------
   What the sheet supersedes.

   Three models describe some of the same settings, and wiring the sheet in
   without saying which one wins would put "Number matching" in the miniOrange
   Push drawer three times and "Pattern length" in the Grid drawer three times.

   The sheet wins, because the whole point of it is that these are tenant
   settings being migrated out of Product Settings and Advanced Options into one
   place. Where an entry below removes something, the sheet has an equivalent
   that replaces it — never a straight deletion.
   -------------------------------------------------------------------------- */

/* The table grew when the whole of the prototype's settings moved into the
   sheet. Anything an admin now tunes on the Settings tab is removed from the
   Connection form, which keeps only what it should ever have held: credentials
   and endpoints. A gateway's API key belongs there. A sender name does not. */

