// compare.mjs's own test (Plan 2B, Task 3). Run with: node --test tools/rigs/ds-switch/compare.test.mjs
// The prototype's vitest reads only src/**, so this runs on node's own runner.
//
// Each case writes two hand-made rig outputs (out/<label>/<config>/<shot>.json and .png, the shape rig.mjs writes) into
// a temporary folder, runs `node compare.mjs a b --out <folder>`, and reads its exit code and what it prints.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync, crc32 } from 'node:zlib'

const HERE = dirname(fileURLToPath(import.meta.url))
const COMPARE = join(HERE, 'compare.mjs')

const PROPS = ['color', 'background-color', 'width']

/** One shot as rig.mjs writes it: <body> > div.app > button.bx-btn, with the button hovered. */
function shot({ buttonColor = 'rgb(0, 0, 0)', hoverBg = 'rgb(10, 20, 30)', status = 'ok', reason, settled = true, hash = 'h1' } = {}) {
  const values = ['rgb(0, 0, 0)', 'rgba(0, 0, 0, 0)', '1440px', buttonColor, '80px', hoverBg]
  const at = (v) => values.indexOf(v)
  if (status !== 'ok') return { rig: 2, hash, label: 'x', config: 'design', stop: 'page', shot: 'page', status, reason }
  return {
    rig: 2,
    hash,
    label: 'x',
    config: 'design',
    stop: 'page',
    shot: 'page',
    status,
    settled,
    props: PROPS,
    values,
    elements: [
      [-1, 'div:nth-of-type(1).app', [at('rgb(0, 0, 0)'), at('rgba(0, 0, 0, 0)'), at('1440px')]],
      [0, 'button:nth-of-type(1).bx-btn', [at(buttonColor), at('rgba(0, 0, 0, 0)'), at('80px')]],
    ],
    hover: [[1, [['', [at(buttonColor), at(hoverBg), at('80px')]]]]],
  }
}

/** A tiny RGB PNG, every pixel `rgb`. */
function png(w, h, rgb) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: RGB
  const rows = []
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(1 + w * 3)
    for (let x = 0; x < w; x++) row.set(rgb, 1 + x * 3)
    rows.push(row)
  }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))])
}

/** Writes both labels under a fresh folder and runs compare.mjs on them. `extraA` adds more shots to label a. */
function run(a, b, { pngA = png(4, 3, [255, 255, 255]), pngB = pngA, extraA = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ds-switch-compare-'))
  try {
    for (const [label, data, image] of [
      ['a', a, pngA],
      ['b', b, pngB],
    ]) {
      const dir = join(root, label, 'design')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'page.json'), JSON.stringify(data))
      if (data.status === 'ok') writeFileSync(join(dir, 'page.png'), image)
    }
    for (const [name, data] of Object.entries(extraA)) writeFileSync(join(root, 'a', 'design', `${name}.json`), JSON.stringify({ ...data, shot: name }))
    const r = spawnSync(process.execPath, [COMPARE, 'a', 'b', '--out', root], { encoding: 'utf8' })
    return { code: r.status, out: r.stdout + r.stderr }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test('identical outputs exit 0', () => {
  const r = run(shot(), shot())
  assert.equal(r.code, 0, r.out)
})

test('one property on one element differing exits 1 and names the element path and the property', () => {
  const r = run(shot(), shot({ buttonColor: 'rgb(255, 0, 0)' }))
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /div:nth-of-type\(1\)\.app > button:nth-of-type\(1\)\.bx-btn/)
  assert.match(r.out, /\bcolor\b/)
  assert.match(r.out, /rgb\(0, 0, 0\)/)
  assert.match(r.out, /rgb\(255, 0, 0\)/)
  assert.doesNotMatch(r.out, /background-color/)
})

test('a hover-only difference exits 1 and says it was hovered', () => {
  const r = run(shot(), shot({ hoverBg: 'rgb(1, 2, 3)' }))
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /:hover/)
  assert.match(r.out, /background-color/)
})

test('an element present on one side only exits 1', () => {
  const b = shot()
  b.elements.push([0, 'span:nth-of-type(1)', [0, 1, 4]])
  const r = run(shot(), b)
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /span:nth-of-type\(1\)/)
})

test('the same skip on both sides exits 0; a skip on one side only exits 1', () => {
  const skipped = shot({ status: 'skipped', reason: 'not on this line' })
  assert.equal(run(skipped, skipped).code, 0)
  const r = run(shot(), skipped)
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /skipped/)
})

test('a failed stop exits 1 even when both sides failed alike', () => {
  const failed = shot({ status: 'failed', reason: 'no element with text: Run' })
  const r = run(failed, failed)
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /failed/)
})

test('a shot read at the settle timeout counts as a difference, on either side', () => {
  const r = run(shot(), shot({ settled: false }))
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /not settled/)
  assert.equal(run(shot({ settled: false }), shot({ settled: false })).code, 1)
})

test('a label whose shots were written by two rigs is refused', () => {
  const r = run(shot(), shot(), { extraA: { other: shot({ hash: 'h2' }) } })
  assert.equal(r.code, 2, r.out)
  assert.match(r.out, /two rigs|more than one rig/)
})

test('two labels from different rigs are compared, with a warning', () => {
  const r = run(shot(), shot({ hash: 'h2' }))
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /different rig/)
})

test('a screenshot difference alone is listed but exits 0', () => {
  const r = run(shot(), shot(), { pngA: png(4, 3, [255, 255, 255]), pngB: png(4, 3, [250, 255, 255]) })
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /page\.png/)
  assert.match(r.out, /12 pixels/)
})
