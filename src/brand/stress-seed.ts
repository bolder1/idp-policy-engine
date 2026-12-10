/* The 20-rule stress test (rollout `stressSeed`, Design only).

   Owner, 10 Dec 2026, after a 20-rule policy was built in the builder to test Test sign-in ("create a complex rule with
   maybe 20 rules … then test-run with all types of possible options"): "add that stress rule permanently inside the
   table". The same policy, seeded, so it survives a reload: every condition type (zones, device health, trusted device,
   sign-in time inside and outside hours, user and custom attributes), groups and named people, and Deny and Allow with
   every second-factor choice. Rule 5 can never match on purpose (an iPhone health profile with a trusted device that
   needs the Device Agent on a laptop), which Test sign-in explains.

   Draft, on the two spare applications (spare-apps.ts), so it decides no sign-in until someone activates it. Ids are
   new; every zone, profile, group and person it names is the data sweep's (seed-sweep.ts) or the showcase's. */
import { audienceOf, card, cond, fallbackRule, rule, when, type Policy, type Rule } from './data'
import { WEEKDAYS, type Weekday } from './schedule'

const zones = (...ids: string[]) => cond('zone', 'in zone', ids)
const healthy = (...ids: string[]) => cond('fingerprint', 'matches', ids, undefined, { key: 'health' })
const trustedOn = (id: string) => cond('fingerprint', 'matches', [id], undefined, { key: 'trusted' })
const hours = (days: readonly Weekday[], from: string, to: string) => cond('schedule', 'within', days.map((d) => `${d} ${from}-${to}`))
const outsideHours = (days: readonly Weekday[], from: string, to: string) => cond('schedule', 'outside', days.map((d) => `${d} ${from}-${to}`))
const email = (op: 'is' | 'is not' | 'contains', v: string) => cond('user-attr', op, [v], undefined, { key: 'email' })
const username = (op: 'is' | 'is not' | 'contains', v: string) => cond('user-attr', op, [v], undefined, { key: 'username' })
const clearance = (op: 'is' | 'is not', v: string) => cond('custom-attr', op, [v], undefined, { key: 'clearance' })
const WORK_WEEK = WEEKDAYS.slice(0, 5)

const groups = (...groupIds: string[]) => ({ groupIds, userIds: [] })
const deny = (denyMessage: string) => ({ decision: 'deny' as const, denyMessage })
const twoFa = (...methods: string[]) => ({ decision: '2fa' as const, firstFactor: 'Password' as const, secondFactor: 'specific' as const, secondFactorMethods: methods })
const oneFa = { decision: '1fa' as const, firstFactor: 'Password' as const }
const denyAll = (denyMessage: string): Rule => ({ ...fallbackRule('deny'), denyMessage })

export function stressPolicy(): Policy {
  return {
    id: 'stress-20-rules',
    name: 'Stress test, 20 rules',
    type: 'App Access',
    appIds: ['spare-trello', 'spare-bamboohr'],
    audience: audienceOf(['employees', 'hr', 'finance', 'sales', 'engineering', 'devops', 'executives', 'contractors', 'it-admins', 'design']),
    status: 'draft',
    lastModified: 'Just now',
    modifiedBy: 'Jaspreet Toor',
    rules: [
      rule({ name: 'Contractors off the office network', who: groups('contractors'), when: when(card(zones('z-partner-networks'))), ...deny('Contractors sign in from the office network.') }),
      rule({
        name: 'Engineering on managed devices, after hours',
        who: groups('engineering', 'devops'),
        when: when(card(healthy('fp-compliant-windows', 'fp-compliant-macos'), outsideHours(WORK_WEEK, '09:00', '18:00'), email('contains', '@contractor.example.com'))),
        ...twoFa('miniOrange Push', 'FIDO2 / Passkey'),
      }),
      rule({ name: 'HR with secret clearance from Pune HQ', who: groups('hr'), when: when(card(clearance('is', 'secret'), zones('z-pune-hq'))), decision: '2fa', firstFactor: 'Password', secondFactor: 'any' }),
      rule({ name: 'Finance from India on strict Android', who: groups('finance'), when: when(card(zones('india'), healthy('fp-finance-android'))), ...twoFa('OTP over SMS', 'Google Authenticator') }),
      rule({
        name: 'Executives on executive iPhones',
        who: groups('executives'),
        when: when(card(healthy('fp-exec-ios'), trustedOn('fp-corp-devices'))),
        decision: '2fa',
        firstFactor: 'Password',
        secondFactor: 'preferred',
      }),
      rule({ name: 'Sales from VPN or partner networks', who: groups('sales'), when: when(card(zones('z-vpn-egress', 'z-partner-networks'))), ...deny('Sales sign in from an office or a sales phone.') }),
      rule({
        name: 'IT admins from data centres in hours',
        who: groups('it-admins'),
        when: when(card(zones('z-data-centres'), hours(WORK_WEEK, '08:00', '20:00'))),
        decision: '2fa',
        firstFactor: 'Specific',
        firstFactorMethod: 'FIDO2 / Passkey',
        secondFactor: 'specific',
        secondFactorMethods: ['Yubikey Token'],
      }),
      rule({ name: 'Build accounts from cloud runners', when: when(card(username('contains', 'svc-'), zones('z-cloud-runners'))), ...oneFa }),
      rule({ name: 'Shared kiosks after hours', when: when(card(healthy('fp-kiosk-windows'), outsideHours(WORK_WEEK, '08:00', '20:00'))), ...deny('Kiosks are closed after hours.') }),
      rule({ name: 'Employees on personal phones', who: groups('employees'), when: when(card(healthy('fp-byod-ios'), email('contains', '@acme.com'))), decision: '2fa', firstFactor: 'Password', secondFactor: 'any' }),
      rule({ name: 'Design on engineering Macs at Bengaluru', who: groups('design'), when: when(card(healthy('fp-engineering-macos'), zones('z-bengaluru-campus'))), ...oneFa }),
      rule({ name: 'Partner email domain', when: when(card(email('contains', '@partner.example.com'))), ...deny('Partner accounts use the partner portal.') }),
      rule({ name: 'HR from India in hours', who: groups('hr'), when: when(card(zones('india'), hours(WORK_WEEK, '09:00', '18:00'))), ...twoFa('OTP over Email') }),
      rule({ name: 'Finance without approved clearance', who: groups('finance'), when: when(card(clearance('is not', 'approved'))), ...deny('Finance access needs approved clearance.') }),
      rule({ name: 'Two named people, Push only', who: { groupIds: [], userIds: ['priya', 'u-fin-2'] }, when: when(card(zones('corp-offices'))), ...twoFa('miniOrange Push') }),
      rule({ name: 'DevOps from VPN or data centres', who: groups('devops'), when: when(card(zones('z-vpn-egress', 'z-data-centres'))), ...twoFa('miniOrange Push') }),
      rule({ name: 'Username admin', when: when(card(username('is', 'admin'))), ...deny('Shared admin accounts are blocked.') }),
      rule({ name: 'Executives on a trusted Mac', who: groups('executives'), when: when(card(healthy('fp-compliant-macos'), trustedOn('fp-exec-laptops'))), ...twoFa('miniOrange Push') }),
      rule({
        name: 'Engineering from partner networks, not contractors',
        who: { groupIds: ['engineering'], userIds: [], exceptGroupIds: ['contractors'] },
        when: when(card(zones('z-partner-networks'))),
        ...twoFa('Google Authenticator'),
      }),
      rule({ name: 'Everyone in operating countries, in hours', when: when(card(zones('operating-countries'), hours(WORK_WEEK, '08:00', '20:00'))), ...twoFa('Google Authenticator') }),
    ],
    fallback: denyAll('No rule allowed this sign-in. Contact your IT team.'),
  }
}
