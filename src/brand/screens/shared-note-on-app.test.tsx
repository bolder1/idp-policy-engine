import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { BrandProvider } from '../store'
import { showcaseTenant } from '../fixtures'
import { SharedPolicyNote } from './board/PolicyNotice'
import viewSrc from './app-policy-view.tsx?raw'

/* The Shared policy note on an application's read-only rules canvas (rollout.ts `sharedNoteOnApp`). The note is drawn
   here; that the tab mounts it, and only on its own plain canvas, is pinned on the source. */
const tenant = showcaseTenant()
const shared = tenant.policies.find((p) => !p.isSystem && p.appIds.length > 1)!
const single = tenant.policies.find((p) => !p.isSystem && p.appIds.length === 1)!
const note = (p: typeof shared) => renderToStaticMarkup(<BrandProvider><SharedPolicyNote policy={p} /></BrandProvider>)

describe('the Shared policy note on an application’s canvas', () => {
  it('says a change reaches every application the policy is on, and names them', () => {
    const html = note(shared)
    expect(html).toContain('Shared policy')
    expect(html).toContain('A change to this policy reaches all of these applications.')
    for (const id of shared.appIds) expect(html).toContain(tenant.apps.find((a) => a.id === id)!.name)
  })

  it('speaks to a reader: nothing about a save', () => {
    expect(note(shared)).not.toMatch(/\bsave\b/i)
  })

  it('draws nothing for a policy on one application', () => {
    expect(note(single)).toBe('')
    expect(note({ ...single, appIds: [] })).toBe('')
  })

  it('is mounted by the tab on its own canvas only, behind the flag', () => {
    expect(viewSrc).toContain('note={SHARED_NOTE_ON_APP && plain ? <SharedPolicyNote policy={own} /> : undefined}')
  })
})
