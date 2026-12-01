import { describe, expect, it, vi } from 'vitest'

/* The card's hover peek on a zone condition lists the zone as Allow (Whitelist) and Deny (Blacklist) (rollout
   `zoneBlacklist`), and a Trusted device's ends on what its profile checks first (rollout `checkedFirst`). The flags
   are read once at load, so they are mocked before the modules are imported. */
const ON = ['zoneBlacklist', 'checkedFirst', 'conditionTrim', 'deviceStepUp', 'libraryEquals']
vi.mock('../../rollout', async (original) => ({ ...(await original<typeof import('../../rollout')>()), shows: (change: string) => ON.includes(change) }))

const { renderToStaticMarkup } = await import('react-dom/server')
const { BrandProvider, useBrand } = await import('../../store')
const { CondPeek } = await import('./card-peek-content')

/** The peek of a zone condition naming the first seeded zone that fits. */
function ZonePeek({ blacklisted }: { blacklisted: boolean }) {
  const { zones } = useBrand()
  const z = zones.find((x) => !!x.deny?.length === blacklisted)
  return z ? <CondPeek c={{ id: 'c1', typeId: 'zone', operator: 'in zone', values: [z.id] }} /> : <p>no such zone</p>
}

function DevicePeek() {
  const { fingerprints } = useBrand()
  const p = fingerprints.find((x) => x.mode === 'device')
  return p ? <CondPeek c={{ id: 'c2', typeId: 'fingerprint', operator: 'matches', values: [p.id] }} /> : <p>no profile</p>
}

const zonePeek = (blacklisted: boolean) => renderToStaticMarkup(<BrandProvider><ZonePeek blacklisted={blacklisted} /></BrandProvider>)

describe('the zone peek', () => {
  it('lists a zone as an allow list and a deny list, and says an empty deny list is empty', () => {
    const html = zonePeek(false)
    expect(html).toContain('Network zone =')
    expect(html).toContain('Allow (Whitelist)')
    expect(html.slice(html.indexOf('Deny (Blacklist)'))).toContain('No entries.')
  })
  it('puts a blacklisted entry under Deny, with what it gets', () => {
    const html = zonePeek(true)
    /* The seeded tenant only has a blacklisted entry where the showcase seed loads. */
    if (html.includes('no such zone')) return
    const deny = html.slice(html.indexOf('Deny (Blacklist)'))
    expect(deny).toContain('Denied before any rule runs.')
    expect(deny).not.toContain('No entries.')
  })
})

describe('the zone peek with several zones', () => {
  function ManyZones() {
    const { zones } = useBrand()
    return <CondPeek c={{ id: 'c3', typeId: 'zone', operator: 'in zone', values: zones.slice(0, 3).map((z) => z.id) }} />
  }
  it('is one line per zone with one open at a time', () => {
    const html = renderToStaticMarkup(<BrandProvider><ManyZones /></BrandProvider>)
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1)
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(2)
    /* Only the open zone's two lists are drawn. */
    expect(html.match(/Allow \(Whitelist\)/g)).toHaveLength(1)
    expect(html.match(/Deny \(Blacklist\)/g)).toHaveLength(1)
  })
})

describe('the device peek', () => {
  it('ends a Trusted device on its profile’s step-up', () => {
    const html = renderToStaticMarkup(<BrandProvider><DevicePeek /></BrandProvider>)
    expect(html).toContain('Trusted device =')
    expect(html).toContain('Checked first')
    expect(html).toContain('Medium risk')
  })
})
