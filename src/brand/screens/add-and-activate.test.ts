import { describe, expect, it, vi } from 'vitest'

import type { Policy } from '../data'
import sliderSrc from './AddExistingPolicy.tsx?raw'
import pageSrc from './ApplicationPage.tsx?raw'

/* Add existing policy, with an inactive policy picked: Add as inactive, or Add and activate (rollout.ts
   `addAndActivate`). The flag is read once at load, so it is mocked before the modules are imported. The slider's pick
   is its own state and a static render opens unpicked, so the footer is pinned on the source and the write is run. */
vi.mock('../rollout', async (original) => ({ ...(await original<typeof import('../rollout')>()), shows: (change: string) => change === 'addAndActivate' }))

const { canAddActive } = await import('./app-policies')
const { addToApp } = await import('./applications-model')
const { showcaseTenant } = await import('../fixtures')

const tenant = showcaseTenant()
const office = tenant.apps[0]
/* The slider's own case: an inactive policy on no application, as Contractor access is in the showcase. */
const base = tenant.policies.find((p) => !p.isSystem && p.type === 'App Access')!
const inactive: Policy = { ...base, id: 'contractor-access', name: 'Contractor access', status: 'inactive', appIds: [], pendingDraft: undefined }
const policies = [...tenant.policies.filter((p) => p.id !== inactive.id), inactive]

/* A store that keeps what is saved, as the real one does: by id, the object replaced on every save. */
function fakeStore(seed: Policy[]) {
  let all = [...seed]
  const toasts: { text: string; undo?: () => void }[] = []
  return {
    toasts,
    policyById: (id: string) => all.find((p) => p.id === id),
    savePolicy: (p: Policy) => {
      all = all.map((x) => (x.id === p.id ? { ...p } : x))
    },
    showToast: (text: string, action?: { label: string; run: () => void }) => {
      toasts.push({ text, undo: action?.run })
    },
  }
}

describe('Add and activate', () => {
  it('is offered for an inactive policy with no applications, and for nothing else', () => {
    expect(canAddActive(inactive, office.id)).toBe(true)
    expect(canAddActive({ ...inactive, status: 'active' }, office.id)).toBe(false)
    expect(canAddActive({ ...inactive, status: 'draft' }, office.id)).toBe(false)
    /* Already on another application: activating would start it deciding there too. */
    expect(canAddActive({ ...inactive, appIds: [tenant.apps[1].id] }, office.id)).toBe(false)
    expect(canAddActive({ ...inactive, isSystem: true }, office.id)).toBe(false)
  })

  it('puts the policy on the application and makes it active in one write, with one Undo', () => {
    const store = fakeStore(policies)
    expect(addToApp(store as never, inactive.id, office, tenant.apps, { activate: true })).toBe(true)
    const after = store.policyById(inactive.id)!
    expect(after.status).toBe('active')
    expect(after.appIds).toEqual([office.id])
    expect(store.toasts).toHaveLength(1)
    expect(store.toasts[0].text).toBe(`${inactive.name} added to ${office.name} and is now active.`)
    /* Undo takes back both halves. */
    store.toasts[0].undo!()
    const undone = store.policyById(inactive.id)!
    expect(undone.status).toBe('inactive')
    expect(undone.appIds).toEqual([])
  })

  it('still adds it as it is when asked to', () => {
    const store = fakeStore(policies)
    expect(addToApp(store as never, inactive.id, office, tenant.apps)).toBe(true)
    expect(store.policyById(inactive.id)!.status).toBe('inactive')
    expect(store.policyById(inactive.id)!.appIds).toEqual([office.id])
    expect(store.toasts[0].text).toBe(`${inactive.name} added to ${office.name}.`)
  })

  it('foots the slider with both, the activate one as the primary', () => {
    expect(sliderSrc).toContain("another={offersActive ? { label: 'Add as inactive', run: () => add() }")
    expect(sliderSrc).toContain("offersActive ? 'Add and activate' : 'Add this policy'")
    expect(sliderSrc).toContain('const offersActive = !!picked && !replacing && canAddActive(picked, app.id)')
  })

  it('checks the policy as active before the write, and never on a replace', () => {
    expect(pageSrc).toContain("const activate = !!opts.activate && !replacing && live.status === 'inactive'")
    expect(pageSrc).toContain("const live: Policy = activate ? { ...stored, status: 'active' } : stored")
    expect(pageSrc).toContain('if (putOn(live.id, activate)) setAdding(false)')
  })
})
