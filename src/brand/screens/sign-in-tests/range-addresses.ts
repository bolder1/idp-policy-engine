/* A range's addresses, one by one (rollout `rangeAddresses`, Design only): network-pills.tsx `RangeList` and From zones
   in try-cond-direct.tsx. */
import { shows } from '../../rollout'
import { classifyIp, ipv4Number } from '../zone-validation'

/** Design only (rollout `rangeAddresses`): the pill is the address alone, and a range opens its addresses to pick. */
export const RANGE_LIST: boolean = shows('rangeAddresses')

const fromNumber = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.')

/** Whether an entry holds more than one address to choose from: an IPv4 range or CIDR. */
export const isIpv4Range = (entry: string) => {
  const k = classifyIp(entry)
  return k === 'ipv4-range' || (k === 'ipv4-cidr' && Number(entry.split('/')[1]) < 32)
}

/** The first `limit` addresses inside an IPv4 range or CIDR, in order, and how many it holds. A CIDR of /30 or wider leaves
 *  out its network and broadcast addresses, which no device signs in from. */
export function addressesIn(entry: string, limit: number): { list: string[]; total: number } {
  const v = entry.trim().replace(/\s*[–—]\s*/g, '-')
  const kind = classifyIp(v)
  let lo: number
  let hi: number
  if (kind === 'ipv4-range') {
    const [a, b] = v.split('-').map((x) => x.trim())
    lo = ipv4Number(a)
    hi = ipv4Number(b)
  } else if (kind === 'ipv4-cidr') {
    const [addr, prefix] = v.split('/')
    const size = 2 ** (32 - Number(prefix))
    lo = Math.floor(ipv4Number(addr) / size) * size
    hi = lo + size - 1
    if (size >= 4) {
      lo += 1
      hi -= 1
    }
  } else return { list: [], total: 0 }
  const total = hi - lo + 1
  const list: string[] = []
  for (let n = lo; n <= hi && list.length < limit; n++) list.push(fromNumber(n))
  return { list, total }
}

/** The address a whole range is tested from: one inside it, as any address in the range is decided alike. */
export { addressInside as rangeStandIn } from '../board/try-sign-in'
