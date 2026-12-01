import { describe, expect, it } from 'vitest'

import { DESIGN_OPEN, DESIGN_RAIL_LOCK, railLocked, railScreen } from './rail-lock'
import type { BrandScreen } from './store'
import shellSrc from './Shell.tsx?raw'

/* The Design line's side nav, locked as Dev handoff's is (rollout.ts `designRailLock`). The flag is off under test, as
   it is for the other lines, so the reading is run with it passed in. */
const admin = { name: 'admin', page: 'branding' } as BrandScreen
const risk = { name: 'risk-signals' } as BrandScreen
const hooks = { name: 'hooks' } as BrandScreen
const policies = { name: 'policies' } as BrandScreen
const zones = { name: 'zones' } as BrandScreen

describe('the Design rail, locked as Dev handoff’s is', () => {
  it('takes the page off a row only Design has: the admin pages, Risk signal profile, External Hooks', () => {
    expect(railScreen(admin, true)).toBeUndefined()
    expect(railScreen(risk, true)).toBeUndefined()
    expect(railScreen(hooks, true)).toBeUndefined()
    /* Sign-in Messages reached every line on 1 Dec (rollout emailOnThen), so it is open on Design as well. */
    expect(railScreen({ name: 'email-templates' } as BrandScreen, true)).toEqual({ name: 'email-templates' })
  })

  it('keeps what is being worked on open', () => {
    expect(railScreen(policies, true)).toBe(policies)
    expect(railScreen(zones, true)).toBe(zones)
    expect(railScreen(undefined, true)).toBeUndefined()
  })

  it('unlocks one again by its screen name or its admin page id', () => {
    expect(railScreen(risk, true, ['risk-signals'])).toBe(risk)
    expect(railScreen(admin, true, ['branding'])).toBe(admin)
    expect(railScreen(admin, true, ['templates'])).toBeUndefined()
    /* Nothing is unlocked to start with. */
    expect(DESIGN_OPEN).toEqual([])
  })

  it('changes nothing where the lock is off', () => {
    expect(DESIGN_RAIL_LOCK).toBe(false)
    expect(railScreen(admin)).toBe(admin)
    expect(railScreen(admin, false)).toBe(admin)
    expect(railLocked('Zones', true)).toBe(false)
  })

  it('is applied to the rail’s rows and their sub-rows before they are drawn', () => {
    const code = shellSrc.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code).toContain('DESIGN_RAIL_LOCK ? { ...it, screen: railScreen(it.screen), children: it.children?.map((c) => ({ ...c, screen: railScreen(c.screen) })) } : it')
    expect(code).toContain('const subLocked = LOCK_ROWS && !c.screen')
  })
})
