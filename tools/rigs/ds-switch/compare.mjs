// Compares two rig runs (rig.mjs) shot by shot. Plan 2B, Task 3.
//
//   node tools/rigs/ds-switch/compare.mjs before after [--out <root>] [--config <c,...>] [--max <n>]
//
// Reads <root>/<a>/<config>/<shot>.json and <root>/<b>/... (root: this folder's out/). Prints every computed-style
// difference as `<config>/<shot>  <element path>  <property>: <a> → <b>`, hovered values with `:hover` after the hovered
// part's path. Exits 1 on any computed-style difference: a value, an element or a hovered part on one side only, a
// shot on one side only, a skip on one side only or for another reason, any failed shot (a shot that was not read
// was not compared), and any shot read at the settle timeout on either side. Screenshot differences are listed with
// their pixel count and do not change the exit code (Plan 2B R-2B4: sub-pixel text can differ at identical computed
// values; each one is explained or fixed). Exits 2, comparing nothing, when either label mixes shots written by two
// rigs (the hash of rig.mjs and stops.mjs each shot carries); two labels from two rigs are compared, with a note.
// --max <n> prints at most n differences per shot (every one is still counted); --config compares only those configs.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'

const HERE = dirname(fileURLToPath(import.meta.url))

/* ---- Reading a shot -------------------------------------------------------------------------------------------- */

/**
 * A shot's elements as a Map of full path → { values: {prop: value} | null (excluded) }, and its hovered parts as a
 * Map of `<part path> :hover <relative path>` → { values } (or `<part path> :hover` → null when it could not be
 * hovered).
 */
export function flatten(shot) {
  const { props, values, elements, hover = [] } = shot
  const paths = []
  const rows = new Map()
  const valuesOf = (idx) => (idx ? Object.fromEntries(props.map((p, i) => [p, values[idx[i]]])) : null)
  elements.forEach(([parent, seg, idx]) => {
    const path = parent < 0 ? seg : `${paths[parent]} > ${seg}`
    paths.push(path)
    rows.set(path, valuesOf(idx))
  })
  const hovered = new Map()
  for (const [target, entries] of hover) {
    const base = `${paths[target]} :hover`
    if (!entries) hovered.set(base, null)
    else for (const [rel, idx] of entries) hovered.set(base + rel, valuesOf(idx))
  }
  return { rows, hovered }
}

/** Every difference between two maps of path → values, as { path, prop?, a, b }. */
function diffRows(a, b) {
  const out = []
  for (const path of new Set([...a.keys(), ...b.keys()])) {
    if (!a.has(path) || !b.has(path)) {
      out.push({ path, a: a.has(path) ? 'present' : 'absent', b: b.has(path) ? 'present' : 'absent' })
      continue
    }
    const va = a.get(path)
    const vb = b.get(path)
    if (va === null || vb === null) {
      if ((va === null) !== (vb === null)) out.push({ path, a: va === null ? 'excluded' : 'read', b: vb === null ? 'excluded' : 'read' })
      continue
    }
    for (const prop of new Set([...Object.keys(va), ...Object.keys(vb)])) {
      if (va[prop] !== vb[prop]) out.push({ path, prop, a: va[prop] ?? '(not read)', b: vb[prop] ?? '(not read)' })
    }
  }
  return out
}

/* ---- Screenshots: a minimal PNG reader (8-bit RGB / RGBA, not interlaced, as Chrome writes them) -------------- */

/** { width, height, channels, pixels } from a PNG buffer. */
export function decodePng(buf) {
  let pos = 8
  let width = 0
  let height = 0
  let channels = 0
  const idat = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos)
    const type = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      const depth = data[8]
      const colour = data[9]
      if (depth !== 8 || (colour !== 2 && colour !== 6) || data[12] !== 0) throw new Error(`unsupported PNG (depth ${depth}, colour ${colour}, interlace ${data[12]})`)
      channels = colour === 6 ? 4 : 3
    } else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    pos += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const pixels = Buffer.alloc(stride * height)
  const paeth = (a, b, c) => {
    const p = a + b - c
    const pa = Math.abs(p - a)
    const pb = Math.abs(p - b)
    const pc = Math.abs(p - c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
  }
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const src = y * (stride + 1) + 1
    const dst = y * stride
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[dst + x - channels] : 0
      const up = y > 0 ? pixels[dst - stride + x] : 0
      const upLeft = y > 0 && x >= channels ? pixels[dst - stride + x - channels] : 0
      const v = raw[src + x]
      pixels[dst + x] =
        filter === 0 ? v : filter === 1 ? v + left : filter === 2 ? v + up : filter === 3 ? v + ((left + up) >> 1) : v + paeth(left, up, upLeft)
    }
  }
  return { width, height, channels, pixels }
}

/** How many pixels differ between two PNG files: 0 when the same, 'size' when the sizes differ. */
export function pixelDiff(fileA, fileB) {
  const a = readFileSync(fileA)
  const b = readFileSync(fileB)
  if (a.equals(b)) return 0
  const pa = decodePng(a)
  const pb = decodePng(b)
  if (pa.width !== pb.width || pa.height !== pb.height) return 'size'
  let n = 0
  for (let i = 0; i < pa.width * pa.height; i++) {
    for (let c = 0; c < 3; c++) {
      if (pa.pixels[i * pa.channels + c] !== pb.pixels[i * pb.channels + c]) {
        n++
        break
      }
    }
  }
  return n
}

/* ---- Comparing two runs ---------------------------------------------------------------------------------------- */

const listDirs = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [])
const listShots = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [])

/**
 * Compares run `a` with run `b` (folders holding <config>/<shot>.json and .png).
 * @returns {{ shots: Array<{ key: string, styles: object[], status?: string, skipped?: string, pixels?: number|string }>, styleCount: number, shotCount: number, pixelShots: number }}
 */
export function compareRuns(dirA, dirB, configs = null) {
  const shots = []
  let styleCount = 0
  for (const config of [...new Set([...listDirs(dirA), ...listDirs(dirB)])].sort()) {
    if (configs && !configs.includes(config)) continue
    const ca = join(dirA, config)
    const cb = join(dirB, config)
    for (const name of [...new Set([...listShots(ca), ...listShots(cb)])].sort()) {
      const key = `${config}/${name}`
      const fa = join(ca, `${name}.json`)
      const fb = join(cb, `${name}.json`)
      const entry = { key, styles: [] }
      shots.push(entry)
      if (!existsSync(fa) || !existsSync(fb)) {
        entry.status = `shot on one side only (${existsSync(fa) ? 'a' : 'b'})`
        styleCount++
        continue
      }
      const sa = JSON.parse(readFileSync(fa, 'utf8'))
      const sb = JSON.parse(readFileSync(fb, 'utf8'))
      if (sa.status !== 'ok' || sb.status !== 'ok') {
        if (sa.status === 'skipped' && sb.status === 'skipped' && sa.reason === sb.reason) {
          entry.skipped = sa.reason
          continue
        }
        const say = (s) => (s.status === 'ok' ? 'read' : `${s.status} (${s.reason})`)
        entry.status = sa.status === 'failed' || sb.status === 'failed' ? `failed, not compared: a ${say(sa)}, b ${say(sb)}` : `skipped on one side: a ${say(sa)}, b ${say(sb)}`
        styleCount++
        continue
      }
      if (sa.settled === false || sb.settled === false) {
        /* Read at the settle timeout, the page still moving: its values are not a reading to trust either way. */
        entry.status = `not settled (a ${sa.settled === false ? 'timed out' : 'settled'}, b ${sb.settled === false ? 'timed out' : 'settled'}): read again`
        styleCount++
      }
      const a = flatten(sa)
      const b = flatten(sb)
      entry.styles = [...diffRows(a.rows, b.rows), ...diffRows(a.hovered, b.hovered)]
      styleCount += entry.styles.length
      const pa = join(ca, `${name}.png`)
      const pb = join(cb, `${name}.png`)
      if (existsSync(pa) && existsSync(pb)) entry.pixels = pixelDiff(pa, pb)
      else if (existsSync(pa) || existsSync(pb)) entry.pixels = 'missing'
    }
  }
  const pixelShots = shots.filter((s) => s.pixels && s.pixels !== 0).length
  return { shots, styleCount, shotCount: shots.length, pixelShots }
}

/** Every rig hash (rig.mjs + stops.mjs, written by rig.mjs) the shots of a run carry; a shot from before hashes counts
    as '(none)'. */
export function runHashes(dir) {
  const hashes = new Set()
  for (const config of listDirs(dir)) {
    for (const name of listShots(join(dir, config))) hashes.add(JSON.parse(readFileSync(join(dir, config, `${name}.json`), 'utf8')).hash ?? '(none)')
  }
  return hashes
}

/* ---- The command ----------------------------------------------------------------------------------------------- */

export function main(argv) {
  const labels = []
  let root = join(HERE, 'out')
  let max = Infinity
  let configs = null
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') root = argv[++i]
    else if (argv[i] === '--max') max = Number(argv[++i])
    else if (argv[i] === '--config') configs = String(argv[++i]).split(',')
    else labels.push(argv[i])
  }
  if (labels.length !== 2) {
    console.error('usage: node compare.mjs <a> <b> [--out <root>] [--config <c,...>] [--max <n>]')
    return 2
  }
  const [la, lb] = labels
  const dirA = join(root, la)
  const dirB = join(root, lb)
  for (const d of [dirA, dirB]) {
    if (!existsSync(d)) {
      console.error(`no run at ${d}`)
      return 2
    }
  }
  /* One label, one rig: shots written by two versions of rig.mjs / stops.mjs read different things, so such a label is
     refused until it is recorded again whole. Two labels from two rigs are compared, and said to be. */
  const ha = runHashes(dirA)
  const hb = runHashes(dirB)
  for (const [label, hashes] of [
    [la, ha],
    [lb, hb],
  ]) {
    if (hashes.size > 1) {
      console.error(`${label} mixes shots written by more than one rig (${[...hashes].join(', ')}): record it again whole`)
      return 2
    }
  }
  if (ha.size && hb.size && [...ha][0] !== [...hb][0]) console.log(`note: a different rig wrote each label (${la} ${[...ha][0]}, ${lb} ${[...hb][0]})`)
  const { shots, styleCount, shotCount, pixelShots } = compareRuns(dirA, dirB, configs)
  const skipped = shots.filter((s) => s.skipped)
  console.log(`comparing ${la} → ${lb}: ${shotCount} shots`)
  for (const s of shots) {
    if (s.status) console.log(`${s.key}  ${s.status}`)
    s.styles.slice(0, max).forEach((d) => console.log(`${s.key}  ${d.path}  ${d.prop ?? '(element)'}: ${d.a} → ${d.b}`))
    if (s.styles.length > max) console.log(`${s.key}  … and ${s.styles.length - max} more differences`)
  }
  for (const s of shots.filter((x) => x.pixels && x.pixels !== 0)) {
    const what = s.pixels === 'size' ? 'image size differs' : s.pixels === 'missing' ? 'screenshot on one side only' : `${s.pixels} pixels differ`
    console.log(`screenshot ${s.key}.png  ${what}`)
  }
  console.log(`skipped on both sides alike: ${skipped.length}`)
  console.log(`computed-style differences: ${styleCount}; screenshots differing: ${pixelShots}`)
  return styleCount > 0 ? 1 : 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main(process.argv.slice(2))
