import { describe, expect, it } from 'vitest'

import { coveringEntry, entrySpan, entryWithin } from './zone-validation'

/* Testers' sheet, 28 Nov 2026, Zones #23: 150.129.156.194 went in a second time
   inside 150.129.156.194-150.129.156.195. One entry inside another is now
   plain arithmetic on the two spans. */
describe('one zone entry inside another', () => {
  it('reads the span of every kind of entry', () => {
    expect(entrySpan('10.0.0.1')).toEqual({ family: 4, lo: 167772161n, hi: 167772161n })
    expect(entrySpan('10.0.0.0/30')).toEqual({ family: 4, lo: 167772160n, hi: 167772163n })
    expect(entrySpan('10.0.0.5 – 10.0.0.9')).toEqual({ family: 4, lo: 167772165n, hi: 167772169n })
    expect(entrySpan('2001:db8::/126')?.family).toBe(6)
    expect(entrySpan('AS15169')).toBeNull()
    expect(entrySpan('not an ip')).toBeNull()
  })

  it('finds an address inside a range or a network', () => {
    expect(entryWithin('150.129.156.194', '150.129.156.194-150.129.156.195')).toBe(true)
    expect(entryWithin('192.168.0.7', '192.168.0.0/24')).toBe(true)
    expect(entryWithin('192.168.1.7', '192.168.0.0/24')).toBe(false)
  })

  it('finds a range or network inside a wider one, and not the other way round', () => {
    expect(entryWithin('10.0.0.1-10.0.0.9', '10.0.0.0/24')).toBe(true)
    expect(entryWithin('10.0.0.0/24', '10.0.0.1-10.0.0.9')).toBe(false)
    expect(entryWithin('2001:db8::1', '2001:db8::/32')).toBe(true)
  })

  it('never mixes families or reads an ASN', () => {
    expect(entryWithin('2001:db8::1', '0.0.0.0/0')).toBe(false)
    expect(entryWithin('AS15169', 'AS15169')).toBe(false)
  })

  it('names the entry that covers, never the entry itself', () => {
    const list = ['150.129.156.194-150.129.156.195', '10.0.0.0/8']
    expect(coveringEntry(list, '150.129.156.195')).toBe('150.129.156.194-150.129.156.195')
    expect(coveringEntry(list, '10.20.30.40')).toBe('10.0.0.0/8')
    expect(coveringEntry(list, '10.0.0.0/8')).toBeNull()
    expect(coveringEntry(list, '172.16.0.1')).toBeNull()
  })
})
