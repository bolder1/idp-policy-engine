import { describe, expect, it, vi } from 'vitest'

import type { Policy } from '../../data'
import { showcaseTenant } from '../../fixtures'
import { emptyDraft, forRun, withDefaults } from '../sign-in-tests/sign-in-card'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { originPatch, type SignInForm } from '../testing/sign-in-form'
import { takeCarriedSide } from '../sign-in-tests/sim-compare'
import {
  BUILDER_CHECK_PANEL,
  SIMULATOR_BUILDER,
  basicCheck,
  draftMarkOf,
  livePill,
  liveWords,
  openInSimulator,
  rulesShown,
  unreachedWords,
  type BasicDeps,
} from './check-basic'

/* Check access v1 (spec 6 Dec 2026, §1): one run of the builder's draft as drafted, read into the panel's lines.
   On the showcase tenant's own policies and people. */

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const TODAY = '2026-12-06'
const policy = (id: string) => t.policies.find((p) => p.id === id)!

function formFor(p: Policy, personId: string, appId: string, patch: Partial<SignInForm> = {}): { form: SignInForm; deps: BasicDeps } {
  const rows = rowsRead(t.policies, p, appId, lib)
  const touched = 'address' in patch ? (['address'] as const) : []
  const form = forRun(withDefaults({ ...emptyDraft(TODAY, '09:30'), personId, appId, ...patch }, rows, touched, TODAY, '09:30'), rows)
  const deps: BasicDeps = {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  }
  return { form, deps }
}

const aws = policy('sc-aws-engineering')
const hrms = policy('sc-hrms-office')

describe('basicCheck', () => {
  it('is off with no line (vitest), as every rollout constant is', () => {
    expect(BUILDER_CHECK_PANEL).toBe(false)
    expect(SIMULATOR_BUILDER).toBe(false)
  })

  it('answers a 2FA allow with the question, the reply, Decided by and what is asked for', () => {
    const { form, deps } = formFor(hrms, t.directory.people[0].id, 'hrms')
    const r = basicCheck(hrms, hrms, form, deps)
    expect(r.decision).toBe('2fa')
    expect(r.ask).toMatch(/^Can .+ get into HRMS\?$/)
    expect(r.reply).toBe('Yes, with 2FA')
    expect(r.by).toBe('Decided by HRMS access from corporate offices · Rule 1')
    expect(r.whyKind).toBe('asked')
    expect(r.why).toEqual(['Password', 'Google Authenticator'])
    expect(r.denyRef).toBeUndefined()
  })

  it('answers an allow on one factor', () => {
    const slack = policy('sc-slack-everyone')
    const { form, deps } = formFor(slack, t.directory.people[0].id, 'slack')
    const r = basicCheck(slack, slack, form, deps)
    expect(r.decision).toBe('1fa')
    expect(r.why).toEqual(['Password'])
    /* Rules 1 and 2 did not match, each with its first reason; rule 3 decided. */
    expect(r.rules.slice(0, 3).map((x) => x.state)).toEqual(['missed', 'missed', 'decided'])
    expect(r.rules[0].line).toMatch(/^Who · /)
  })

  it('says a refusal with its reason and Ref code', () => {
    const { form, deps } = formFor(aws, 'devon', 'aws', originPatch('home'))
    const r = basicCheck(aws, aws, form, deps)
    expect(r.decision).toBe('deny')
    expect(r.reply.startsWith('No')).toBe(true)
    expect(r.whyKind).toBe('reason')
    expect(r.why).toHaveLength(1)
    expect(r.denyRef).toBe('Ref: zone')
  })

  it('says so when the Global Default decides, and why this draft did not', () => {
    const { form, deps } = formFor(aws, 'u-hr-1', 'aws')
    const r = basicCheck(aws, aws, form, deps)
    expect(r.by).toMatch(/^Decided by Global Default/)
    expect(r.rules).toEqual([])
    expect(r.note).toMatch(/is not in this policy$/)
  })

  it('collapses the rules not reached into one line, the count said once', () => {
    const { form, deps } = formFor(aws, 'devon', 'aws', originPatch('home'))
    const r = basicCheck(aws, aws, form, deps)
    const { shown, unreached } = rulesShown(r.rules)
    expect(shown.map((x) => x.state)).toEqual(['decided'])
    expect(unreached).toBe(aws.rules.length)
    expect(unreachedWords(unreached)).toBe(`${aws.rules.length} not reached`)
  })

  it('runs the draft as drafted: an unsaved edit changes the answer and the mark', () => {
    const { form, deps } = formFor(aws, 'devon', 'aws', originPatch('home'))
    const before = basicCheck(aws, aws, form, deps)
    const edited: Policy = { ...aws, rules: aws.rules.slice(1) }
    const after = basicCheck(aws, edited, form, deps)
    expect(before.decision).toBe('deny')
    expect(after.by).not.toBe(before.by)
    expect(after.draftMark).not.toBe(before.draftMark)
    expect(before.draftMark).toBe(draftMarkOf(aws))
  })

  it('runs a draft with no application as if on the chosen one', () => {
    const bare: Policy = { ...hrms, id: 'sc-hrms-office', status: 'draft', appIds: [] }
    /* An application no other policy covers, so the draft laid over it is the one that decides. */
    const free = t.apps.find((a) => !t.policies.some((p) => !p.isSystem && p.appIds.includes(a.id)))!
    const { form, deps } = formFor(bare, t.directory.people[0].id, free.id)
    const r = basicCheck(bare, bare, form, deps)
    expect(r.by).toBe(`Decided by ${hrms.name} · Rule 1`)
    expect(r.ask).toContain(free.name)
  })

  it('runs a policy never saved, with no stored twin', () => {
    const fresh: Policy = { ...hrms, id: 'never-saved', name: 'New HRMS policy', status: 'draft' }
    const { form, deps } = formFor(fresh, t.directory.people[0].id, 'hrms')
    const r = basicCheck(undefined, fresh, form, deps)
    expect(r.by).toBe('Decided by New HRMS policy · Rule 1')
    expect(r.decision).toBe('2fa')
  })

  it('draws no Live line with one column, or for a policy never saved', () => {
    const { form, deps } = formFor(aws, 'devon', 'aws', originPatch('home'))
    /* A live policy with nothing edited: one column, Live itself. */
    expect(basicCheck(aws, aws, form, deps).live).toBeUndefined()
    const fresh: Policy = { ...aws, id: 'never-saved', name: 'New AWS policy', status: 'draft' }
    const r = basicCheck(undefined, fresh, form, deps)
    expect(r.live).toBeUndefined()
    expect(r.openable).toBe(false)
  })

  it('says what Live decides beside an edited live policy, in the same Run, with Differs', () => {
    const { form, deps } = formFor(aws, 'devon', 'aws', originPatch('home'))
    /* Rule 1 lets contractors away from the office in on a password, where it refused them. */
    const edited: Policy = { ...aws, rules: [{ ...aws.rules[0], decision: '1fa' as const, firstFactor: 'Password' as const }, ...aws.rules.slice(1)] }
    const r = basicCheck(aws, edited, form, deps)
    expect(r.live).toEqual({ label: 'Live', decision: 'deny', same: false })
    expect(r.decision).not.toBe('deny')
    expect(liveWords(r.live!)).toBe('Live: Deny')
    expect(livePill(r.live!)).toBe('Differs')
  })

  it('says Same when the edit does not change this sign-in’s answer', () => {
    const { form, deps } = formFor(aws, 'devon', 'aws', originPatch('home'))
    const renamed: Policy = { ...aws, rules: aws.rules.map((x, i) => (i === aws.rules.length - 1 ? { ...x, name: `${x.name} (renamed)` } : x)) }
    const r = basicCheck(aws, renamed, form, deps)
    expect(r.live?.same).toBe(true)
    expect(livePill(r.live!)).toBe('Same')
  })

  it('labels the other side Today beside a stored draft', () => {
    const draft: Policy = { ...hrms, status: 'draft' }
    const { form, deps } = formFor(draft, t.directory.people[0].id, 'hrms')
    const r = basicCheck(draft, draft, form, deps)
    expect(r.live?.label).toBe('Today')
    expect(liveWords(r.live!)).toMatch(/^Today: /)
  })

  it('says Old policy decides beside a migrated draft, with no decision invented and no pill', () => {
    const moved: Policy = { ...hrms, id: 'mv-hrms', name: 'HRMS (moved)', status: 'draft', movedFrom: ['HRMS login'] }
    const { form, deps } = formFor(moved, t.directory.people[0].id, 'hrms')
    const r = basicCheck(moved, moved, form, deps)
    expect(r.live).toEqual({ label: 'Today', decision: null, same: false, old: true })
    expect(liveWords(r.live!)).toMatch(/^(Today|Live): Old policy decides$/)
    expect(livePill(r.live!)).toBeNull()
    expect(r.openable).toBe(true)
  })

  it('carries the sign-in that ran, and offers the page only for a stored policy', () => {
    const { form, deps } = formFor(hrms, t.directory.people[0].id, 'hrms')
    const r = basicCheck(hrms, hrms, form, deps)
    expect(r.form).toEqual(form)
    expect(r.openable).toBe(true)
  })

  it('opens the Simulator through the leave guard, loading the sign-in and carrying the Draft side', () => {
    const { form } = formFor(hrms, t.directory.people[0].id, 'hrms')
    const calls: string[] = []
    const load = vi.fn((f: SignInForm) => calls.push(`load ${f.personId}`))
    const store = {
      requestLeave: (run: () => void) => {
        calls.push('guard')
        run()
      },
      go: (s: { name: string }) => calls.push(`go ${s.name}`),
    }
    openInSimulator(store, { load }, form)
    expect(load).toHaveBeenCalledWith(form)
    expect(calls).toEqual(['guard', `load ${form.personId}`, 'go sign-in-tests'])
    expect(takeCarriedSide()).toBe('draft')
  })

  it('carries nothing when the leave guard keeps the admin in the builder', () => {
    const { form } = formFor(hrms, t.directory.people[0].id, 'hrms')
    const load = vi.fn()
    takeCarriedSide()
    openInSimulator({ requestLeave: () => undefined, go: () => undefined }, { load }, form)
    expect(load).not.toHaveBeenCalled()
    expect(takeCarriedSide()).toBeNull()
  })

  it('says can’t tell when a fact the rules read is not stated', () => {
    const dc = policy('sc-device-compliance')
    const { form, deps } = formFor(dc, t.directory.people[0].id, dc.appIds[0])
    const r = basicCheck(dc, dc, { ...form, device: { kind: 'none' } }, deps)
    expect(r.decision).toBe('cant-tell')
    expect(r.whyKind).toBe('needs')
  })
})
