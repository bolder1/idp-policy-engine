import { describe, expect, it } from 'vitest'
import { EMAIL_ALERTS_START, alertsLine, alertsOf, alertsProblem, asCustom, asPolicy, type EmailAlerts } from './email-alerts'

/* Email alerts (rollout `emailAlerts`): one setup on the policy that every rule sends, and a rule can keep its own. */
const adminsOnly: EmailAlerts = { ...EMAIL_ALERTS_START, endUsers: false, on: ['unknown'] }

describe('the policy setting', () => {
  it('opens as the console does: both recipients, every event', () => {
    expect(alertsLine(EMAIL_ALERTS_START)).toBe('Admins, End users · every event')
  })
  it('is nothing until the policy is set up, then every rule sends it', () => {
    expect(alertsOf({ id: 'a' }, undefined)).toBeUndefined()
    expect(alertsOf({ id: 'a' }, adminsOnly)).toBe(adminsOnly)
  })
  it('gives way to a rule that keeps its own', () => {
    const own = asCustom({ ...EMAIL_ALERTS_START, admin: false })
    expect(alertsOf({ id: 'a', emailAlerts: own }, adminsOnly)).toBe(own)
    expect(alertsOf({ id: 'a', emailAlerts: own }, undefined)).toBe(own)
  })
  it('stores the policy setting without the rule mark', () => {
    expect(asPolicy(asCustom(adminsOnly)).custom).toBeUndefined()
  })
})

describe('what the card and the pop-up say', () => {
  it('counts the events and the extra addresses, and says when nothing is sent', () => {
    expect(alertsLine(adminsOnly)).toBe('Admins · 1 of 4 events')
    expect(alertsLine({ ...adminsOnly, moreAdmins: true, addresses: ['a@b.co', 'c@d.co'] })).toBe('Admins, 2 more admins · 1 of 4 events')
    expect(alertsLine({ ...adminsOnly, on: [] })).toBe('No email is sent')
    /* Without end users the device-count event can't send, so four is every event. */
    expect(alertsLine({ ...EMAIL_ALERTS_START, endUsers: false })).toBe('Admins · every event')
    expect(alertsLine({ ...EMAIL_ALERTS_START, endUsers: false, on: ['unknown'] })).toBe('Admins · 1 of 4 events')
  })
  it('asks for an address under Additional administrators, at most five, each an address', () => {
    expect(alertsProblem({ ...adminsOnly, moreAdmins: true }, [])).toBe('Add at least one administrator email address.')
    expect(alertsProblem({ ...adminsOnly, moreAdmins: true, addresses: ['1', '2', '3', '4', '5', '6'] }, [])).toBe('Add up to 5 email addresses.')
    expect(alertsProblem({ ...adminsOnly, moreAdmins: true, addresses: ['nope'] }, ['nope'])).toBe('Check nope: it isn’t an email address.')
    expect(alertsProblem(adminsOnly, [])).toBeNull()
  })
})
