// The package-switch rendering rig (Plan 2B, Task 3, 2 Dec 2026). It reads every element's computed style on every
// stop in stops.mjs, hovers the kit's controls, and screenshots each stop, so a run before the switch and a run after
// it can be compared (compare.mjs). Rendering must not change on any line.
//
//   node tools/rigs/ds-switch/rig.mjs --label before|after [--base http://localhost:5187/]
//        [--config design,handoff,...] [--only <stop or shot>,...] [--workers 2] [--budget 9] [--resume] [--list]
//
// Writes out/<label>/<config>/<shot>.json (+ .png), and out/<label>/<config>.run.json (timings, page errors, the
// localStorage keys restored, retries). The server must serve this checkout: the rig reads every
// <style data-vite-dev-id> and refuses a server whose sheets come from another folder.
//
// Bounded: a command starts no stop after --budget minutes (default 9); the stops it did not reach are written as
// failed ("not run"), and --resume runs only the stops whose shots are not all read or skipped yet. So a whole label is
// recorded in commands of about ten minutes each, however busy the machine is.
//
// Each stop runs in a fresh tab: Chrome (channel 'chrome', headless), 1440×900, reduced motion, a fixed clock (Date
// only; timers run) and a seeded Math.random, so two runs read the same page. Before the tab's first script its
// localStorage is cleared and the configuration's keys are set; they are put back before the tab closes. Its <html>
// attributes are held from the first script on (stops.mjs CONFIGS). A worker's tabs share one browser context, so the
// dev server's pre-bundled dependencies come from the HTTP cache; nothing else is shared (the app keeps no cookies,
// IndexedDB or service worker). The dev server's hot-reload socket is answered by the rig and never reaches the server:
// under load the Vite client loses that socket and reloads the page when the server answers again, which would leave a
// stop on another screen; hot reload plays no part in what is drawn.

import { chromium } from 'playwright'
import { mkdirSync, writeFileSync, readFileSync, existsSync, renameSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CONFIGS, STOPS, PROPS, GEOMETRY, HOVER_SELECTOR, shotsOf, shotSkip, excludesFor, step } from './stops.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')

/** Which rig wrote a shot: a hash of rig.mjs and stops.mjs (line endings made LF, so a checkout's CRLF changes nothing).
    Every shot and run log carries it; compare.mjs refuses a label whose shots carry more than one, and --resume re-reads
    a shot another rig wrote. */
const RIG_HASH = createHash('sha256')
  .update(['rig.mjs', 'stops.mjs'].map((f) => readFileSync(join(HERE, f), 'utf8').replace(/\r\n/g, '\n')).join('\0'))
  .digest('hex')
  .slice(0, 12)

/** The clock every run reads (Date only): 2 Dec 2026, 10:00 in the tenant's zone. */
const FIXED_TIME = '2026-12-02T10:00:00+05:30'
const TIMEZONE = 'Asia/Kolkata'
const LOCALE = 'en-US'
const VIEWPORT = { width: 1440, height: 900 }
/** Where the pointer goes after each hover: off the page, so nothing is left hovered. */
const AWAY = { x: -10, y: -10 }
/** A stop that takes longer than this is closed and written as failed (then tried once more). */
const STOP_MS = 180_000
/** The wait after the first load, as in the dark sweep. */
const LOAD_WAIT = 1500
const SEED = 20261202

/* ---- Arguments -------------------------------------------------------------------------------------------------- */

function parseArgs(argv) {
  const o = { base: 'http://localhost:5187/', label: null, configs: Object.keys(CONFIGS), only: null, workers: 2, budget: 9, resume: false, list: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const next = () => {
      const v = argv[++i]
      if (v === undefined) throw new Error(`${a} needs a value`)
      return v
    }
    if (a === '--base') o.base = next()
    else if (a === '--label') o.label = next()
    else if (a === '--config') o.configs = next().split(',').map((s) => s.trim()).filter(Boolean)
    else if (a === '--only') o.only = next().split(',').map((s) => s.trim()).filter(Boolean)
    else if (a === '--workers') o.workers = Math.max(1, Number(next()) || 1)
    else if (a === '--budget') o.budget = Math.max(1, Number(next()) || 9)
    else if (a === '--resume') o.resume = true
    else if (a === '--list') o.list = true
    else throw new Error(`unknown argument ${a}`)
  }
  if (!o.base.endsWith('/')) o.base += '/'
  for (const c of o.configs) if (!CONFIGS[c]) throw new Error(`unknown config ${c} (${Object.keys(CONFIGS).join(', ')})`)
  if (o.only) {
    const known = new Set([...Object.keys(STOPS), ...Object.keys(STOPS).flatMap(shotsOf)])
    for (const n of o.only) if (!known.has(n)) throw new Error(`unknown stop or shot ${n}`)
  }
  if (!o.list && !/^[\w.-]+$/.test(o.label ?? '')) throw new Error('--label is required (letters, digits, . _ -)')
  return o
}

/* ---- In the page ------------------------------------------------------------------------------------------------ */

/* On the tab's first load: clear its localStorage (the worker's earlier stops share it), set the configuration's keys
   and remember what they held. On every load: hold the <html> attributes and seed Math.random. Runs before any of the
   page's scripts. */
function initScript({ storage, attrs, seed }) {
  let s = seed >>> 0
  Math.random = function random() {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  try {
    if (!sessionStorage.getItem('ds-switch.seeded')) {
      localStorage.clear()
      const priors = {}
      for (const [k, v] of Object.entries(storage)) {
        priors[k] = localStorage.getItem(k)
        if (v === null) localStorage.removeItem(k)
        else localStorage.setItem(k, v)
      }
      sessionStorage.setItem('ds-switch.priors', JSON.stringify(priors))
      sessionStorage.setItem('ds-switch.seeded', '1')
    }
  } catch {
    /* no storage in this frame */
  }
  const names = Object.keys(attrs)
  if (!names.length) return
  const hold = (root) => {
    for (const n of names) {
      const v = attrs[n]
      if (v === null) {
        if (root.hasAttribute(n)) root.removeAttribute(n)
      } else if (root.getAttribute(n) !== v) root.setAttribute(n, v)
    }
  }
  const start = () => {
    const root = document.documentElement
    if (!root) return false
    hold(root)
    new MutationObserver(() => hold(root)).observe(root, { attributes: true, attributeFilter: names })
    return true
  }
  if (!start()) {
    const wait = new MutationObserver(() => {
      if (start()) wait.disconnect()
    })
    wait.observe(document, { childList: true })
  }
}

/* Settle: fonts loaded, finite animations finished, infinite ones cancelled (as Playwright's `animations: 'disabled'`
   does), and every element's box unchanged for `quietMs`. Resolves true when settled, false at `timeout`. */
async function settle({ timeout, quietMs }) {
  const t0 = performance.now()
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, timeout))])
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const calm = () => {
    for (const a of document.getAnimations()) {
      if (a.playState !== 'running') continue
      const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : Infinity
      try {
        if (Number.isFinite(end)) a.finish()
        else a.cancel()
      } catch {
        /* an animation that cannot finish is left */
      }
    }
  }
  const boxes = () => {
    const all = document.body.getElementsByTagName('*')
    let sig = String(all.length)
    for (const el of all) {
      const r = el.getBoundingClientRect()
      sig += `|${Math.round(r.x * 4)},${Math.round(r.y * 4)},${Math.round(r.width * 4)},${Math.round(r.height * 4)}`
    }
    return sig
  }
  let last = null
  let since = 0
  while (performance.now() - t0 < timeout) {
    calm()
    await frame()
    await frame()
    const sig = boxes()
    const now = performance.now()
    if (sig !== last) {
      last = sig
      since = now
    } else if (now - since >= quietMs) return true
  }
  return false
}

/* Read <html>, <body> and every element under <body>: [parent index, path segment, interned values | null when
   excluded]. <head> is not read (its <style> tags are where the sheets load, not what is drawn). Each element's values
   are `props` from getComputedStyle, then its box's x and y rounded to whole pixels (GEOMETRY). Pseudo-elements with
   content are read as children ('::before', '::after'), with no box. Remembers the hover targets and the value table
   for the hover pass (window.__ds). */
function readPage({ props, exclude, hoverSelector }) {
  const ds = (window.__ds = { table: [], index: new Map(), targets: [] })
  const intern = (v) => {
    let i = ds.index.get(v)
    if (i === undefined) {
      i = ds.table.length
      ds.table.push(v)
      ds.index.set(v, i)
    }
    return i
  }
  const box = (el) => {
    if (!el) return ['', '']
    const r = el.getBoundingClientRect()
    return [String(Math.round(r.x)), String(Math.round(r.y))]
  }
  /* `el` gives the box; a pseudo-element passes none. */
  ds.read = (style, el) => [...props.map((p) => style.getPropertyValue(p)), ...box(el)].map(intern)
  ds.excluded = (el) => exclude.some((sel) => el.matches(sel))
  ds.segment = (el, n) => `${el.localName}:nth-of-type(${n})${[...el.classList].sort().map((c) => `.${CSS.escape(c)}`).join('')}`
  ds.pseudos = (el, push) => {
    for (const p of ['::before', '::after']) {
      const ps = getComputedStyle(el, p)
      const content = ps.getPropertyValue('content')
      if (content && content !== 'none' && content !== 'normal') push(p, ds.read(ps))
    }
  }
  ds.children = (el, visit) => {
    const counts = new Map()
    for (const child of el.children) {
      const n = (counts.get(child.localName) || 0) + 1
      counts.set(child.localName, n)
      visit(child, ds.segment(child, n))
    }
  }
  const elements = []
  const visit = (el, parent, seg) => {
    const idx = elements.length
    if (ds.excluded(el)) {
      elements.push([parent, seg, null])
      return idx
    }
    elements.push([parent, seg, ds.read(getComputedStyle(el), el)])
    ds.pseudos(el, (p, vals) => elements.push([idx, p, vals]))
    if (el.matches(hoverSelector)) ds.targets.push({ el, idx })
    return idx
  }
  const walk = (el, parent) =>
    ds.children(el, (child, seg) => {
      const idx = visit(child, parent, seg)
      if (elements[idx][2] !== null) walk(child, idx)
    })
  const html = visit(document.documentElement, -1, 'html')
  walk(document.body, visit(document.body, html, 'body'))
  return { elements, targets: ds.targets.map((t) => t.idx) }
}

/* Where to point at hover target `t`: its centre, when it is on screen and that point is the target or inside it. */
function locateTarget(t) {
  const { el } = window.__ds.targets[t]
  if (!el.isConnected) return null
  const r = el.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return null
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null
  const hit = document.elementFromPoint(x, y)
  return hit && (hit === el || el.contains(hit)) ? { x, y } : null
}

/* Read hover target `t` and everything inside it, after the page settles under the pointer: [relative path, values]. */
function readHovered(t) {
  const ds = window.__ds
  const out = []
  const visit = (el, rel) => {
    if (rel && ds.excluded(el)) {
      out.push([rel, null])
      return
    }
    out.push([rel, ds.read(getComputedStyle(el), el)])
    ds.pseudos(el, (p, vals) => out.push([`${rel} > ${p}`, vals]))
    ds.children(el, (child, seg) => visit(child, `${rel} > ${seg}`))
  }
  visit(ds.targets[t].el, '')
  return out
}

/* Every stylesheet the dev server injected, by source path. */
const servedSheets = () => [...document.querySelectorAll('style[data-vite-dev-id]')].map((s) => s.getAttribute('data-vite-dev-id'))

/* Put back what the configuration's keys held before this tab set them. */
function restoreStorage() {
  const priors = JSON.parse(sessionStorage.getItem('ds-switch.priors') || '{}')
  for (const [k, v] of Object.entries(priors)) {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  }
  sessionStorage.removeItem('ds-switch.priors')
  return Object.keys(priors)
}

/* ---- The browser context ---------------------------------------------------------------------------------------- */

/* The page's web fonts (DM Sans and JetBrains Mono, from Google Fonts in index.html) come from a cache in out/, fetched
   once: a font that failed to arrive in one run would change every text box in it. */
const FONT_CACHE = join(HERE, 'out', '.font-cache')
const DROP_HEADERS = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'date', 'expires', 'age'])

async function routeFonts(ctx) {
  await ctx.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, async (route) => {
    const key = createHash('sha1').update(route.request().url()).digest('hex')
    const body = join(FONT_CACHE, key)
    const meta = `${body}.json`
    if (existsSync(meta)) {
      const { status, headers } = JSON.parse(readFileSync(meta, 'utf8'))
      return route.fulfill({ status, headers, body: readFileSync(body) })
    }
    const res = await route.fetch()
    const buf = await res.body()
    if (res.status() === 200) {
      mkdirSync(FONT_CACHE, { recursive: true })
      const headers = Object.fromEntries(Object.entries(res.headers()).filter(([k]) => !DROP_HEADERS.has(k.toLowerCase())))
      const tmp = `.${process.pid}.${Math.random().toString(36).slice(2)}`
      writeFileSync(body + tmp, buf)
      renameSync(body + tmp, body)
      writeFileSync(meta + tmp, JSON.stringify({ status: 200, headers }))
      renameSync(meta + tmp, meta)
    }
    return route.fulfill({ response: res, body: buf })
  })
}

/** A worker's context: viewport, reduced motion, the fixed clock, the font cache, and the hot-reload socket answered
    here (left open and silent, never connected to the server). */
async function newContext(browser, base) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: LOCALE, timezoneId: TIMEZONE })
  await ctx.clock.setFixedTime(FIXED_TIME)
  await routeFonts(ctx)
  const host = new URL(base).host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  await ctx.routeWebSocket(new RegExp(`^wss?://${host}/`), () => {})
  return ctx
}

/** Counts the page's requests in flight, so a shot can wait for the network to go quiet. */
function trackRequests(page) {
  const inflight = new Set()
  page.on('request', (r) => inflight.add(r))
  page.on('requestfinished', (r) => inflight.delete(r))
  page.on('requestfailed', (r) => inflight.delete(r))
  /** Resolves once nothing has been in flight for `quietMs`, or at `timeout`. */
  return async ({ quietMs = 500, timeout = 15_000 } = {}) => {
    const t0 = Date.now()
    let since = Date.now()
    while (Date.now() - t0 < timeout) {
      if (inflight.size) since = Date.now()
      else if (Date.now() - since >= quietMs) return true
      await new Promise((r) => setTimeout(r, 50))
    }
    return false
  }
}

/* ---- One shot --------------------------------------------------------------------------------------------------- */

async function capture(page, { stop, shot, config, label, dir, networkQuiet }) {
  /* A step's click leaves the pointer on what it clicked: take it off the page, so the page is read with nothing
     hovered. Then wait for the network to go quiet: a lazy screen's chunk can still be loading while the page holds
     still (Suspense draws nothing meanwhile). */
  await page.mouse.move(AWAY.x, AWAY.y)
  await networkQuiet()
  const settled = await page.evaluate(settle, { timeout: 10_000, quietMs: 300 })
  const exclude = excludesFor({ stop, shot, config })
  const { elements, targets } = await page.evaluate(readPage, { props: PROPS, exclude, hoverSelector: HOVER_SELECTOR })
  await page.screenshot({ path: join(dir, `${shot}.png`), animations: 'disabled', caret: 'hide' })
  const hover = []
  for (let t = 0; t < targets.length; t++) {
    const at = await page.evaluate(locateTarget, t)
    if (!at) {
      hover.push([targets[t], null])
      continue
    }
    await page.mouse.move(at.x, at.y)
    await page.evaluate(settle, { timeout: 2000, quietMs: 100 })
    hover.push([targets[t], await page.evaluate(readHovered, t)])
    await page.mouse.move(AWAY.x, AWAY.y)
  }
  const values = await page.evaluate(() => window.__ds.table)
  const data = { rig: 2, hash: RIG_HASH, label, config, stop, shot, status: 'ok', settled, props: [...PROPS, ...GEOMETRY], values, elements, hover }
  writeFileSync(join(dir, `${shot}.json`), JSON.stringify(data))
  await page.evaluate(settle, { timeout: 2000, quietMs: 100 })
  return { elements: elements.length, targets: targets.length, hovered: hover.filter((h) => h[1]).length, settled }
}

const shotDir = (label, config) => join(HERE, 'out', label, config)
const writeStatus = (dir, meta, status, reason) => writeFileSync(join(dir, `${meta.shot}.json`), JSON.stringify({ rig: 2, hash: RIG_HASH, ...meta, status, reason }))

/** The status written for a shot by this rig: 'ok', 'skipped', 'failed', or null when there is none (or another rig,
    by hash, wrote it). */
function shotStatus(label, config, shot) {
  try {
    const d = JSON.parse(readFileSync(join(shotDir(label, config), `${shot}.json`), 'utf8'))
    return d.hash === RIG_HASH ? (d.status ?? null) : null
  } catch {
    return null
  }
}

/* ---- One stop --------------------------------------------------------------------------------------------------- */

async function runStop(ctx, { stop, config, label, base, wanted }) {
  const dir = shotDir(label, config)
  mkdirSync(dir, { recursive: true })
  const { steps, url = '', storage = {} } = STOPS[stop]
  const shots = shotsOf(stop).filter((s) => wanted(stop, s))
  const log = { stop, hash: RIG_HASH, shots: {}, errors: [], restored: [] }
  const pending = new Set()
  for (const shot of shots) {
    const skip = shotSkip(stop, shot, config)
    if (!skip) {
      pending.add(shot)
      continue
    }
    writeStatus(dir, { label, config, stop, shot }, 'skipped', skip)
    log.shots[shot] = 'skipped'
  }
  if (!pending.size) return log
  const cfg = CONFIGS[config]
  const t0 = Date.now()
  const page = await ctx.newPage()
  await page.addInitScript(initScript, { storage: { ...cfg.storage, ...storage }, attrs: cfg.attrs, seed: SEED })
  const networkQuiet = trackRequests(page)
  page.on('pageerror', (e) => log.errors.push(String(e).split('\n')[0]))
  page.on('dialog', (d) => d.dismiss().catch(() => {}))
  page.on('console', (m) => {
    const text = m.text()
    if (text.includes('[vite]') && !/\[vite\] (connecting|connected)/.test(text)) log.errors.push(text.split('\n')[0])
  })
  /* Every full load of the page is counted: the first, and one after each `ready` step. Any other would leave the page
     somewhere else, so a shot then fails rather than read it. */
  let loads = 0
  let expected = 1
  page.on('load', () => loads++)
  /* A load or chunk error also fails the shot: a script, stylesheet or document from the dev server that failed or
     came back 4xx/5xx (Vite answers 504 for an outdated optimized dependency), or a dynamic import that threw. The
     screen may then be missing a part, or showing an error boundary, without looking wrong. An aborted request (the
     page moving on) is not one; images are not counted. */
  const origin = new URL(base).origin
  const loadErrors = []
  const code = (r) => ['script', 'stylesheet', 'document'].includes(r.resourceType()) && r.url().startsWith(origin)
  page.on('requestfailed', (r) => {
    const why = r.failure()?.errorText ?? 'failed'
    if (code(r) && !why.includes('ERR_ABORTED')) loadErrors.push(`${why} ${r.url()}`)
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && code(res.request())) loadErrors.push(`${res.status()} ${res.url()}`)
  })
  page.on('pageerror', (e) => {
    if (/dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|Unable to preload/i.test(String(e))) {
      loadErrors.push(String(e).split('\n')[0])
    }
  })
  const sameLoad = () => {
    if (loads !== expected) throw new Error(`the page reloaded on its own (${loads} loads, ${expected} expected)`)
    if (loadErrors.length) throw new Error(`the page logged a load error: ${loadErrors[0]}`)
  }
  let failure = null
  const walk = async () => {
    await page.goto(base + url, { waitUntil: 'load', timeout: 60_000 })
    await page.waitForFunction(() => (document.getElementById('root')?.children.length ?? 0) > 0, null, { timeout: 60_000 })
    await page.waitForTimeout(LOAD_WAIT)
    for (const s of steps) {
      if (!pending.size) return
      if (s.startsWith('shot:')) {
        const shot = s.slice(5)
        if (!pending.has(shot)) continue
        sameLoad()
        const r = await capture(page, { stop, shot, config, label, dir, networkQuiet })
        sameLoad()
        pending.delete(shot)
        log.shots[shot] = r
        console.log(`[${config}] ${shot.padEnd(28)} ok  ${r.elements} elements, ${r.hovered}/${r.targets} hovered${r.settled ? '' : ', NOT SETTLED'}`)
        continue
      }
      try {
        await step(page, s)
      } catch (e) {
        throw new Error(`step "${s}" failed: ${String(e.message || e).split('\n')[0]}`)
      }
      if (s === 'ready' || s.startsWith('ready:')) expected++
    }
  }
  let timer
  try {
    await Promise.race([walk(), new Promise((_, no) => (timer = setTimeout(() => no(new Error(`timed out after ${STOP_MS / 1000} s`)), STOP_MS)))])
  } catch (e) {
    failure = String(e.message || e)
  } finally {
    clearTimeout(timer)
  }
  for (const shot of pending) {
    const reason = failure ?? 'not reached'
    writeStatus(dir, { label, config, stop, shot }, 'failed', reason)
    log.shots[shot] = `failed: ${reason}`
    console.log(`[${config}] ${shot.padEnd(28)} FAILED  ${reason}`)
  }
  try {
    log.restored = await page.evaluate(restoreStorage)
  } catch (e) {
    log.restored = `not restored: ${String(e.message || e).split('\n')[0]} (the next stop clears the tab's storage)`
  }
  log.ms = Date.now() - t0
  await bounded(() => page.close(), 10_000)
  return log
}

/* ---- The browser ------------------------------------------------------------------------------------------------ */

/** Whether `run()` settles within `ms`. Never throws. */
async function bounded(run, ms) {
  let timer
  try {
    return await Promise.race([
      Promise.resolve()
        .then(run)
        .then(
          () => true,
          () => false,
        ),
      new Promise((r) => (timer = setTimeout(r, ms, false))),
    ])
  } finally {
    clearTimeout(timer)
  }
}

/* The installed Chrome, as a server this process can kill if closing hangs (the DS repo's tools/chrome.mjs). */
async function launch() {
  const server = await chromium.launchServer({ channel: 'chrome', headless: true })
  const browser = await chromium.connect(server.wsEndpoint())
  const close = async () => {
    const ok = await bounded(async () => {
      await browser.close()
      await server.close()
    }, 10_000)
    if (!ok) await bounded(() => server.kill(), 5_000)
  }
  return { browser, close }
}

/** Refuses a server whose sheets do not all come from this checkout. */
async function checkRoot(browser, base) {
  const ctx = await newContext(browser, base)
  try {
    const page = await ctx.newPage()
    await page.addInitScript(initScript, { storage: CONFIGS.design.storage, attrs: {}, seed: SEED })
    await page.goto(base, { waitUntil: 'load', timeout: 60_000 })
    await page.waitForTimeout(LOAD_WAIT)
    const sheets = await page.evaluate(servedSheets)
    await page.evaluate(restoreStorage)
    const want = ROOT.replace(/\\/g, '/').toLowerCase() + '/'
    const foreign = sheets.filter((s) => !s.replace(/\\/g, '/').toLowerCase().startsWith(want))
    if (!sheets.length) throw new Error(`${base} serves no <style data-vite-dev-id>: not this checkout's dev server`)
    if (foreign.length) throw new Error(`${base} serves sheets from another folder, e.g. ${foreign[0]} (want ${want})`)
    return sheets.length
  } finally {
    await bounded(() => ctx.close(), 10_000)
  }
}

/* ---- Main -------------------------------------------------------------------------------------------------------- */

async function main() {
  const o = parseArgs(process.argv.slice(2))
  if (o.list) {
    for (const [name] of Object.entries(STOPS)) console.log(`${name}: ${shotsOf(name).join(', ')}`)
    return 0
  }
  const t0 = Date.now()
  const deadline = t0 + o.budget * 60_000
  const wanted = (stop, shot) => !o.only || o.only.includes(stop) || o.only.includes(shot)
  /* With --resume, a stop whose wanted shots are all read or skipped already is left as it is. */
  const done = (stop, config) => shotsOf(stop).filter((s) => wanted(stop, s)).every((s) => ['ok', 'skipped'].includes(shotStatus(o.label, config, s)))
  const tasks = []
  for (const config of o.configs)
    for (const stop of Object.keys(STOPS)) if (shotsOf(stop).some((s) => wanted(stop, s)) && !(o.resume && done(stop, config))) tasks.push({ stop, config })
  const logs = Object.fromEntries(o.configs.map((c) => [c, {}]))
  let next = 0
  if (tasks.length) {
    const { browser, close } = await launch()
    try {
      const sheets = await checkRoot(browser, o.base)
      console.log(`${o.base}: ${sheets} sheets, all from ${ROOT}`)
      console.log(`label ${o.label}: ${tasks.length} stops to read, ${o.workers} at a time, ${o.budget} min budget`)
      const failedIn = (log) => Object.values(log.shots).filter((s) => typeof s === 'string' && s.startsWith('failed'))
      const worker = async () => {
        const ctx = await newContext(browser, o.base)
        try {
          while (next < tasks.length && Date.now() < deadline) {
            const task = tasks[next++]
            let log = await runStop(ctx, { ...task, label: o.label, base: o.base, wanted })
            /* One more try, in a fresh tab, for a stop that failed (a renderer crash, a step that ran out of time on a
               busy machine). Both tries are logged; a second failure stays a failure. */
            if (failedIn(log).length) {
              console.log(`[${task.config}] retrying ${task.stop} once: ${failedIn(log)[0]}`)
              const first = { failed: failedIn(log), errors: log.errors }
              log = { ...(await runStop(ctx, { ...task, label: o.label, base: o.base, wanted })), firstTry: first }
            }
            logs[task.config][task.stop] = log
          }
        } finally {
          await bounded(() => ctx.close(), 10_000)
        }
      }
      await Promise.all(Array.from({ length: Math.min(o.workers, tasks.length) }, worker))
    } finally {
      await close()
    }
  }
  /* What the budget left: written as failed, so a stale file from an earlier run is never read as this run's. */
  for (const { stop, config } of tasks.slice(next)) {
    const dir = shotDir(o.label, config)
    mkdirSync(dir, { recursive: true })
    for (const shot of shotsOf(stop).filter((s) => wanted(stop, s))) {
      writeStatus(dir, { label: o.label, config, stop, shot }, 'failed', 'not run: the command reached its time budget (rerun with --resume)')
    }
  }
  if (next < tasks.length) console.log(`budget reached: ${tasks.length - next} stops not run; rerun with --resume`)
  let open = 0
  for (const config of o.configs) {
    const file = join(HERE, 'out', o.label, `${config}.run.json`)
    if (Object.keys(logs[config]).length) {
      const before = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, JSON.stringify({ ...before, ...logs[config] }, null, 1))
    }
    /* The whole label as it stands on disk, not just this command's part of it. */
    const statuses = Object.keys(STOPS).flatMap((stop) => shotsOf(stop).filter((s) => wanted(stop, s)).map((s) => shotStatus(o.label, config, s)))
    const n = (s) => statuses.filter((x) => x === s).length
    open += n('failed') + n(null)
    console.log(`${config}: ${n('ok')} read, ${n('skipped')} skipped, ${n('failed')} failed, ${n(null)} not yet run`)
  }
  console.log(`done in ${Math.round((Date.now() - t0) / 1000)} s`)
  return open ? 1 : 0
}

main().then(
  (code) => {
    process.exitCode = code
  },
  (e) => {
    console.error(String(e.stack || e))
    process.exitCode = 2
  },
)
