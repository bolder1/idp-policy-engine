import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Fingerprint, MonitorCheck, MonitorSmartphone } from 'lucide-react'

/* Device health and Trusted device each draw their own mark (rollout.ts `profileKindIcons`). The flags are read once
   at load, so they are mocked before the modules are imported. */
const ON = ['conditionTrim', 'profileKindIcons', 'libraryEquals']
vi.mock('../../rollout', async (original) => ({ ...(await original<typeof import('../../rollout')>()), shows: (change: string) => ON.includes(change) }))

const { profileKindIcon, profileModeIcon } = await import('./tones')
const { MODE_ICON } = await import('../device-profile-choices')
const { CondReadout } = await import('./IfBlock')
const { BrandProvider, useNameLookup } = await import('../../store')
const { valueSource } = await import('../ConditionPopover')
const { conditionType } = await import('../../data')

function Readout({ kind }: { kind: 'health' | 'trusted' }) {
  const resolve = useNameLookup()
  return <CondReadout c={{ id: 'c1', typeId: 'fingerprint', key: kind, op: 'is', values: [] } as never} resolve={resolve} />
}
const readout = (kind: 'health' | 'trusted') => renderToStaticMarkup(<BrandProvider><Readout kind={kind} /></BrandProvider>)

describe('the two Device profile conditions, each with its own mark', () => {
  it('takes the marks the Device profiles page gives its two kinds', () => {
    expect(profileKindIcon('health')).toBe(MODE_ICON.os)
    expect(profileKindIcon('trusted')).toBe(MODE_ICON.device)
    expect(profileKindIcon('health')).toBe(MonitorCheck)
    expect(profileKindIcon('trusted')).toBe(Fingerprint)
    expect(profileKindIcon('health')).not.toBe(profileKindIcon('trusted'))
  })
  it('leaves any other condition its type mark', () => {
    expect(profileKindIcon(undefined)).toBeUndefined()
  })
  it('draws them on the rule card', () => {
    const health = readout('health')
    const trusted = readout('trusted')
    expect(health).toContain('Device health')
    expect(health).toContain('lucide-monitor-check')
    expect(health).not.toContain('lucide-fingerprint')
    expect(trusted).toContain('Trusted device')
    expect(trusted).toContain('lucide-fingerprint')
    expect(trusted).not.toContain('lucide-monitor-check')
  })
  it('draws each profile offered as a value with its kind’s mark', () => {
    expect(profileModeIcon('os', MonitorSmartphone)).toBe(MonitorCheck)
    expect(profileModeIcon('device', MonitorSmartphone)).toBe(Fingerprint)
    const fingerprints = [
      { id: 'fp-trust', name: 'Corporate laptops', mode: 'device' },
      { id: 'fp-health', name: 'Current OS', mode: 'os' },
    ]
    const store = { fingerprints, zones: [], hooks: [], go: () => {} } as never
    const resolve = (() => '') as never
    const trusted = valueSource(conditionType('fingerprint'), [], store, resolve, 'trusted')
    const health = valueSource(conditionType('fingerprint'), [], store, resolve, 'health')
    expect(trusted.options.map((o) => o.icon)).toEqual([Fingerprint])
    expect(health.options.map((o) => o.icon)).toEqual([MonitorCheck])
  })
})
