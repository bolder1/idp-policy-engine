import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { AUTH_METHODS, FORMER_NAMES, RSA_NAME, methodById } from './methods'
import { FAMILIES } from './mfa-settings'
import { familySettingKey, readFamilySetting, settingKey } from './mfa-join'
import { configFor, missingFields } from './method-config'
import { EXPIRY_DAYS, EXPIRY_HINT, USER_TWO_STEP_SWITCH, typedIssues, userSwitchShown, userTwoStepOn } from './screens/auth-general'
import { cantSendNote, poolChip, standingBalanceWarning, turnOffPlan } from './screens/auth-panel'
import { MethodIcon } from './screens/recovery'
import { GRID_NUMBERS, enrolIssue, enrolShapeFor, gridNumbers, gridSequence, gridShapeFrom } from './user-methods'

/* The testers' sheet, 28 Nov 2026, Authentication Methods Issues, with its four rollout entries on (they are Design
   only, and the suite runs with no line, so every other test file sees them off and the screens as they were). */
vi.mock('./rollout', async (original) => ({
  ...(await original<typeof import('./rollout')>()),
  shows: (change: string) => ['methodsSheetFixes', 'passkeysApart', 'userTwoStepSwitch', 'searchByName'].includes(change),
}))

const byId = (id: string) => methodById(id)!

describe('one OTP length and validity for every one-time code', () => {
  it('stores both under one key for SMS and Email, and nothing else moves', () => {
    for (const id of ['otp-length', 'otp-validity']) {
      expect(familySettingKey('SMS', id)).toBe(familySettingKey('Email', id))
    }
    expect(familySettingKey('Security Questions', 'kba-limit')).toBe(settingKey('family', 'Security Questions', 'kba-limit'))
    expect(familySettingKey('Grid Pattern', 'grid-size')).toBe(settingKey('family', 'Grid Pattern', 'grid-size'))
    /* Off, each family keeps its own. */
    expect(familySettingKey('SMS', 'otp-length', false)).not.toBe(familySettingKey('Email', 'otp-length', false))
  })

  it('shows in the Email drawer what was set in the SMS drawer, and starts from the SMS value', () => {
    const set = { [familySettingKey('SMS', 'otp-length')]: 8 }
    expect(readFamilySetting(set, 'Email', 'otp-length', 6)).toBe(8)
    expect(readFamilySetting({ [settingKey('family', 'SMS', 'otp-validity')]: 10 }, 'Email', 'otp-validity', 5)).toBe(10)
    expect(readFamilySetting({}, 'Email', 'otp-validity', 5)).toBe(5)
  })

  it('says how far it reaches, channel-neutral, on one line', () => {
    for (const f of FAMILIES.filter((x) => x.id === 'sms' || x.id === 'email')) {
      for (const s of (f.settings ?? []).filter((x) => x.id.startsWith('otp-'))) {
        expect(s.help, `${f.id}/${s.id}`).toMatch(/every one-time code sent by text or email/)
        expect(s.help!.length).toBeLessThanOrEqual(70)
      }
    }
  })
})

describe('the transactions pool, named', () => {
  it('names the pool on the family row', () => {
    expect(poolChip([{ label: 'SMS transactions', remaining: 0 }])).toBe('No SMS transactions left')
    expect(poolChip([{ label: 'Email transactions', remaining: 10 }])).toBe('10 email transactions left')
    expect(poolChip([{ label: 'Email transactions', remaining: 1 }])).toBe('1 email transaction left')
    expect(poolChip([{ label: 'Call transactions', remaining: 0 }])).toBe('No call transactions left')
    /* Two pools on one row cannot be named by one chip. */
    expect(poolChip([{ label: 'SMS transactions', remaining: 0 }, { label: 'Email transactions', remaining: 4 }])).toBe('4 left')
  })

  it('keeps the warning on a method that is on with none left, and only then', () => {
    expect(standingBalanceWarning({ ...byId('otp-sms'), active: true })).toBe("No SMS transactions left. Codes won't send.")
    expect(standingBalanceWarning({ ...byId('otp-sms'), active: false })).toBeNull()
    expect(standingBalanceWarning({ ...byId('otp-email'), active: true })).toBeNull()
  })

  it("tells the person in their words, never the admin's", () => {
    expect(cantSendNote(byId('otp-sms'))).toBe("Text messages can't be sent right now.")
    expect(cantSendNote(byId('otp-call'))).toBe("Calls can't be made right now.")
    expect(cantSendNote({ channel: 'Email', balance: { label: 'Email transactions', remaining: 0 } })).toBe("Emails can't be sent right now.")
    expect(cantSendNote(byId('otp-email'))).toBeNull()
    expect(cantSendNote(byId('kba'))).toBeNull()
    for (const m of AUTH_METHODS) expect(cantSendNote(m) ?? '').not.toMatch(/transaction|balance/i)
  })
})

describe('RSA by one name', () => {
  it('is RSA Authenticator (SecurID) in the catalogue and the sheet', () => {
    expect(RSA_NAME).toBe('RSA Authenticator (SecurID)')
    expect(byId('rsa').name).toBe(RSA_NAME)
    expect(FAMILIES.flatMap((f) => f.methods).find((m) => m.id === 'rsa')?.name).toBe(RSA_NAME)
  })

  it('still counts a rule saved under the old name', () => {
    expect(FORMER_NAMES.rsa).toEqual(['RSA MFA (SecurID)'])
    const policies = [{ rules: [{ secondFactorMethods: ['RSA MFA (SecurID)'] }] }] as unknown as Parameters<typeof turnOffPlan>[3]
    expect(turnOffPlan(AUTH_METHODS, 'rsa', null, policies).rules).toBe(1)
  })

  it('requires the Default Base URL, and says who must be registered', () => {
    expect(missingFields(configFor('rsa')!.fields).map((f) => f.id)).toEqual(['client', 'secret', 'server'])
    expect(missingFields(configFor('rsa', true)!.fields)).toEqual([])
    expect(configFor('rsa')!.prereqs?.[0]).toBe('Ensure your users are registered and active in RSA Authentication Manager.')
  })
})

describe('Device profile expiry', () => {
  it('runs 1 to 365 days and says so', () => {
    expect(EXPIRY_DAYS).toEqual({ min: 1, max: 365 })
    expect(typedIssues({ mobileIssuer: 'miniOrange', deviceExpiryDays: '366' }).deviceExpiryDays).toBe('Enter a number of days from 1 to 365')
    expect(typedIssues({ mobileIssuer: 'miniOrange', deviceExpiryDays: '365' }).deviceExpiryDays).toBeUndefined()
    expect(EXPIRY_HINT).toBe('A trusted device must be verified again after this many days (1 to 365).')
  })
})

describe('the method lines, reworded', () => {
  const line = (id: string) => byId(id).summary ?? byId(id).description

  it('hyphenates the code lengths and says text message', () => {
    expect(byId('otp-sms').description).toBe('A 4- to 8-digit code sent by text message.')
    expect(byId('otp-email').description).toBe('A 4- to 8-digit code sent by email.')
    expect(byId('mo-otp').description).toBe('A 6- to 8-digit code from the miniOrange Authenticator app.')
    expect(byId('otp-sms-email').description).toBe('The same code by text message and email, so either one can be used.')
    for (const m of AUTH_METHODS) expect(`${m.description} ${m.summary ?? ''}`).not.toMatch(/\d to \d digit/)
  })

  it('inserts a smart card rather than tapping it, on both sides', () => {
    expect(line('cac')).toBe('Insert a CAC/PIV card and pick a trusted client certificate.')
    expect(enrolShapeFor('cac').note).toBe('Nothing to set up. Insert your card when you are asked for it.')
  })

  it('tells Passkeys and FIDO2 / Passkey apart', () => {
    expect(line('passkey-primary')).toBe('Sign in without a password: Face ID, a fingerprint or a security key.')
    expect(line('fido2')).toBe("After the password: the device's PIN, Face ID, fingerprint or Touch ID.")
    expect(byId('fido2').description).toMatch(/^A second step after the password/)
  })

  it('keeps every line to one line, a sentence each', () => {
    for (const m of AUTH_METHODS) {
      const l = m.summary ?? m.description
      expect(l.length, m.name).toBeLessThanOrEqual(72)
      expect(m.description, m.name).toMatch(/[.!?]$/)
      if (m.summary) expect(m.description.length, m.name).toBeGreaterThan(m.summary.length)
    }
  })

  it('says "the user" on Grid Pattern settings', () => {
    const grid = FAMILIES.find((f) => f.id === 'grid')!
    for (const s of grid.settings ?? []) {
      expect(s.help).toMatch(/the user/)
      expect(s.help).not.toMatch(/everyone|users/)
    }
  })
})

describe('Passkeys has its own mark', () => {
  it('draws a person and key for Passkeys and keeps the fingerprint for FIDO2 / Passkey', () => {
    expect(renderToStaticMarkup(<MethodIcon name="Passkeys" />)).toContain('lucide-user-round-key')
    expect(renderToStaticMarkup(<MethodIcon name="FIDO2 / Passkey" />)).toContain('lucide-fingerprint')
    /* RSA keeps the mark it had under its old name. */
    expect(renderToStaticMarkup(<MethodIcon name={RSA_NAME} />)).toContain('lucide-shield-check')
  })
})

describe("the person's grid follows the admin's", () => {
  it("reads the admin's Grid size and Pattern length, held to what the settings offer", () => {
    expect(gridShapeFrom('6x6', 5)).toEqual({ side: 6, picks: 5 })
    expect(gridShapeFrom('5x5', 4)).toEqual({ side: 5, picks: 4 })
    expect(gridShapeFrom('9x9', 2)).toEqual({ side: 8, picks: 4 })
    expect(gridShapeFrom(undefined, undefined)).toEqual({ side: 4, picks: 4 })
  })

  it("keeps the live console's 4 x 4, and a full grid of digits for the others", () => {
    expect(gridNumbers(4)).toBe(GRID_NUMBERS)
    expect(gridNumbers(6)).toHaveLength(36)
    expect(gridNumbers(8).every((n) => /^\d$/.test(n))).toBe(true)
  })

  it('asks for as many tiles as the admin set, and checks the sequence on that grid', () => {
    const grid = { side: 6, picks: 5 }
    expect(enrolIssue('grid', { tiles: '0,1,2,3' }, 3, undefined, grid)?.field).toBe('tiles')
    const tiles = '0,7,14,21,28'
    expect(enrolIssue('grid', { tiles, sequence: gridSequence(tiles, gridNumbers(6)) }, 3, undefined, grid)).toBeNull()
    expect(enrolIssue('grid', { tiles, sequence: '00000' }, 3, undefined, grid)?.field).toBe('sequence')
  })
})

describe('users may turn two-step verification off, if the admin allows it', () => {
  it('draws the switch only where the admin allows it', () => {
    expect(USER_TWO_STEP_SWITCH).toBe(true)
    expect(userSwitchShown(true, false)).toBe(false)
    expect(userSwitchShown(true, true)).toBe(true)
    expect(userSwitchShown(false, true)).toBe(false)
  })

  it('is off only while the person turned it off and the admin still allows that', () => {
    expect(userTwoStepOn(true, true, false)).toBe(true)
    expect(userTwoStepOn(true, true, true)).toBe(false)
    /* The admin took the permission back: on again. */
    expect(userTwoStepOn(true, false, true)).toBe(true)
    expect(userTwoStepOn(false, true, true)).toBe(true)
  })
})
