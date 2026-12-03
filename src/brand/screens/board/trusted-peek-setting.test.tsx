import { describe, expect, it, vi } from 'vitest'

/* The Trusted device peek once the profile asks one thing (rollout `stepUpOneField`) and the peek says that one answer
   (`stepUpPeekNote`). The flags are read once at load, so they are mocked before the modules are imported; with both
   off, zone-lists-peek.test.tsx and condition-trim.test.ts read the four levels. */
const ON = ['conditionTrim', 'checkedFirst', 'deviceStepUp', 'libraryEquals', 'stepUpOneField', 'stepUpPeekNote']
vi.mock('../../rollout', async (original) => ({ ...(await original<typeof import('../../rollout')>()), shows: (change: string) => ON.includes(change) }))

const { renderToStaticMarkup } = await import('react-dom/server')
const { BrandProvider, useBrand } = await import('../../store')
const { CondPeek } = await import('./card-peek-content')
const { checkedFirst } = await import('../../checked-first')
const { AUTH_METHODS } = await import('../../methods')

const fingerprints = [
  { id: 'fp-active', name: 'Corporate laptops', mode: 'device', registrationMfa: 'active' },
  { id: 'fp-pick', name: 'Kiosks', mode: 'device', registrationMfa: 'pick', registrationMfaMethod: 'google-auth' },
  /* Saved before the one field: its own levels no longer apply, so the line stays true. */
  { id: 'fp-strict', name: 'Shared desks', mode: 'device', registrationMfa: 'active', stepUp: { medium: 'deny', high: 'deny' } },
  { id: 'fp-health', name: 'Current OS', mode: 'os' },
]
const lib = { zones: [], fingerprints } as never
const trusted = (id: string) => checkedFirst({ typeId: 'fingerprint', key: 'trusted', values: [id] }, lib)
const LINE = 'Asked when a device is new or its risk is medium. A high risk device is denied.'

describe('a Trusted device says its one setting', () => {
  it('names the step-up method the profile asks for', () => {
    expect(trusted('fp-active')?.setting).toEqual({ label: 'Step-up MFA method', value: "User's active MFA method", line: LINE })
  })
  it('names a picked method by its own name', () => {
    const name = AUTH_METHODS.find((m) => m.id === 'google-auth')?.name
    expect(name).toBeTruthy()
    expect(trusted('fp-pick')?.setting?.value).toBe(name)
  })
  it('says the fixed levels for a profile saved with levels of its own', () => {
    expect(trusted('fp-strict')?.setting?.line).toBe(LINE)
    expect(trusted('fp-strict')?.rows.find((r) => r.name === 'Medium risk')?.then).toBe('Ask for MFA')
  })
  it('keeps the four levels in the data, and says no setting with no profile picked or for Device health', () => {
    expect(trusted('fp-active')?.rows.map((r) => r.name)).toEqual(['New device', 'Low risk', 'Medium risk', 'High risk'])
    expect(checkedFirst({ typeId: 'fingerprint', key: 'trusted', values: [] }, lib)?.setting).toBeUndefined()
    expect(checkedFirst({ typeId: 'fingerprint', key: 'health', values: ['fp-health'] }, lib)?.setting).toBeUndefined()
  })
})

function DevicePeek() {
  const { fingerprints: seeded } = useBrand()
  const p = seeded.find((x) => x.mode === 'device')
  return p ? <CondPeek c={{ id: 'c1', typeId: 'fingerprint', key: 'trusted', operator: 'matches', values: [p.id] }} /> : <p>no profile</p>
}

describe('the Trusted device peek', () => {
  it('ends on the one setting in place of the four levels', () => {
    const html = renderToStaticMarkup(<BrandProvider><DevicePeek /></BrandProvider>)
    expect(html).not.toContain('no profile')
    const first = html.slice(html.indexOf('Checked first'))
    expect(first).toContain('class="cfn__setting"')
    expect(first).toContain('Step-up MFA method')
    expect(first).toContain(LINE)
    expect(first).not.toContain('High risk')
  })
})
