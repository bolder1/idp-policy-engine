import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { showcaseTenant } from '../../fixtures'
import { BrandProvider } from '../../store'
import { emptyDraft, forRun, statedDefaults } from '../sign-in-tests/sign-in-card'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { basicCheck, type BasicResult } from './check-basic'
import resultSrc from './CheckBasicResult.tsx?raw'
import { CheckBasicResultBody } from './CheckBasicResult'
import { rememberSeeOpen } from './see-open'

/* The v1 result's Design look (checkPanelLook, owner 7 Dec 2026, round 3: "Can't distinguish the difference between the
   result, the preview and the rules… use the slider we have in the rules slider", then "think how we can beautify it"):
   three sections in the rule panel's own grammar (Result, Rules, What <name> sees), the decision first and in its tone,
   one tone mark beside it and one beside the deciding rule. Static markup: the entrance and the marks are checked in the
   browser. */

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const dev = t.policies.find((p) => p.name.startsWith('Developer tools'))!

function html(personName: string, stale = false, patch: (r: BasicResult) => BasicResult = (r) => r, seeOpen = true) {
  rememberSeeOpen(seeOpen)
  const appId = dev.appIds[0]
  const person = t.directory.people.find((p) => p.name.startsWith(personName))!
  const rows = rowsRead(t.policies, dev, appId, lib)
  const form = forRun(statedDefaults({ ...emptyDraft('2026-12-07', '09:30'), personId: person.id, appId }, rows, [], '2026-12-07', '09:30'), rows)
  const result = basicCheck(dev, dev, form, {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  })
  const shown = patch(result)
  return { result: shown, out: renderToStaticMarkup(<BrandProvider><CheckBasicResultBody result={shown} stale={stale} onRunAgain={() => {}} /></BrandProvider>) }
}

describe('the v1 result, Design look', () => {
  const { result, out } = html('Anita')

  /* What they see is optional (owner 7 Dec 2026: "on click can expand or remove"): it starts folded, its heading a
     button that opens it; the preview is drawn only once it is open. */
  it('starts What Anita sees folded: the heading is the button, the preview not drawn', () => {
    const shut = html('Anita', false, (r) => r, false).out
    expect(shut).toMatch(/<h3 id="bbchk-look-see"><button type="button" class="bbchk-look__fold" aria-expanded="false" aria-controls="bbchk-look-see-body">/)
    expect(shut).toContain('bbchk-look__seesec is-folded')
    expect(shut).not.toContain('tplay')
    expect(shut).not.toContain('About Sign-in preview')
    expect(out).toContain('aria-expanded="true"')
  })
  const decided = result.rules.find((r) => r.state === 'decided')!

  it('carries the pages the person sees, and who signed in', () => {
    expect(result.see.screens.length).toBeGreaterThan(0)
    expect(result.see.first).toBe('Anita')
    expect(result.see.who.startsWith('Anita')).toBe(true)
  })

  it("draws three sections in the rule panel's grammar: Result, Rules, What Anita sees, each a brand mark and a noun", () => {
    const heads = [...out.matchAll(/<h3 id="bbchk-look-([a-z]+)">(?:<button[^>]*>)?<svg[^>]*class="lucide lucide-([a-z-]+)/g)].map((m) => `${m[1]}:${m[2]}`)
    expect(heads).toEqual(['result:log-in', 'rules:list-ordered', 'see:monitor-smartphone'])
    expect((out.match(/class="bb__sec bbchk-look__sec /g) ?? []).length).toBe(3)
    expect((out.match(/class="bb__sec__body/g) ?? []).length).toBe(3)
    expect(out).toContain('>Sign-in preview<')
  })

  it('leaves the bordered card, the kicker, the grey labels and the heading badge behind', () => {
    expect(out).not.toContain('insp__hero')
    expect(out).not.toContain('insp__kicker')
    expect(out).not.toContain('bbchk-look__label')
    expect(out).not.toContain('bbchk-basic__stale')
    expect(out).not.toContain('bx-decision-badge')
    expect(out).not.toContain('bb__secact')
    expect(out).not.toContain('has-stop')
  })

  it('opens the Result on the decision, once, in words with its tone icon and a tone mark on the guide line', () => {
    expect(out).toMatch(/<div class="bb__sec__body"><p class="bbchk-look__verdict"><span class="bbchk-look__mark"[^>]*><\/span><svg[^>]*lucide-circle-check[^>]*>[\s\S]*?<\/svg><span>Allow with 2FA<\/span><\/p>/)
    expect((out.match(/>Allow with 2FA</g) ?? []).length).toBe(1)
    expect(out).not.toMatch(/--fb-[a-z]+-bg/)
  })

  it('reads the sign-in on one line, then Decided by beside the rule by name: its number is said once, in Rules', () => {
    expect(out).toContain('bbchk-look__signin')
    expect(out).toContain(`title="${result.see.who}"`)
    expect(out).toContain(`title="${result.see.appName}"`)
    expect(out).toContain(`<dt>Decided by</dt><dd class="bbchk-look__cause">${decided.name}</dd>`)
    expect(out).not.toMatch(/Rule \d/)
  })

  it('lists the rules on the guide line, numbered, one deciding with its tone mark and check, no end mark on a miss', () => {
    expect(out).toContain('<ol class="bbchk-look__rules">')
    expect((out.match(/bbchk-look__rule is-decided/g) ?? []).length).toBe(1)
    expect((out.match(/bbchk-look__tick/g) ?? []).length).toBe(1)
    expect(out).toMatch(/bbchk-look__rule is-missed/)
    expect((out.match(/bbchk-look__fate/g) ?? []).length).toBe(1)
    expect(out).not.toContain('lucide-x')
  })

  it("says a miss without the person's name, once for misses in a row that share it, and the deciding rule's Then", () => {
    expect(out).not.toMatch(new RegExp(`bbchk-look__ruleline">[^<]*${result.see.who}`))
    const lines = [...out.matchAll(/bbchk-look__ruleline">([^<]*)</g)].map((m) => m[1])
    expect(new Set(lines).size).toBe(lines.length)
    expect(lines.at(-1)).toMatch(/^Then · Password, then /)
  })

  it('ends the guide line at the decision, and says the unreached count once, after it', () => {
    const un = result.rules.filter((r) => r.state === 'unreached').length
    expect(un).toBeGreaterThan(0)
    expect(out).toContain(`</ol></div><p class="bbchk-look__unreached">${un} not reached</p></section>`)
    expect((out.match(/not reached/g) ?? []).length).toBe(1)
  })

  it('plays what Anita sees last, compact, the approximation on the heading', () => {
    expect(out.indexOf('bbchk-look__rulesec')).toBeLessThan(out.indexOf('bbchk-look__seesec'))
    expect(out).toContain('About Sign-in preview')
    expect(out).toContain('insp__see bbchk-look__see')
    expect(out).toContain('tplay is-compact')
    expect(out).not.toContain('Asked for')
  })

  it('has no orange in the result', () => {
    expect(out).not.toMatch(/bx-btn--brand/)
  })

  it('says a stale answer inside the Result, where the answer is', () => {
    const s = html('Anita', true).out
    expect(s).toMatch(/class="bb__inspbody bbchk-basic bbchk-look is-[a-z]+ is-stale"/)
    expect(s).toMatch(/bbchk-look__res[\s\S]*bbchk-look__stale[\s\S]*Changes not run yet[\s\S]*Run again[\s\S]*bbchk-look__rulesec/)
    expect(s).not.toContain('bbchk-basic__stale')
  })

  it('animates with Motion props, quietly, lands the marks after what they mark and honours reduced motion', () => {
    expect(resultSrc).toMatch(/useReducedMotion\(\) === true/)
    expect(resultSrc).toMatch(/reduced \? undefined : sectionV/)
    expect(resultSrc).toContain('style={{ originY: 0 }}')
    expect(resultSrc).toContain('hidden: { scaleY: 0, opacity: 0 }')
    expect(resultSrc).not.toMatch(/type: 'spring'/)
  })
})

describe('the v1 result, Design look, a refusal with no policy on the application', () => {
  /* Nobody's policy covers the application (the engine's words, as basicCheck gives them; drawn here from Anita's run
     with what such a run carries): the decision, one reason, the rules' place says why this draft did not decide, and
     the default deny page plays. */
  const { result, out } = html('Anita', false, (r) => ({
    ...r,
    decision: 'deny',
    by: `No policy covers ${r.see.who} on ${r.see.appName}`,
    whyKind: 'reason',
    why: ['No rule let this person in'],
    rules: [],
    note: `${r.see.who} is not in this policy`,
    see: { ...r.see, screens: [] },
  }))

  it('says it once: Deny, then the reason without the names the sign-in line says, no Reason section', () => {
    expect(out).toMatch(/lucide-circle-x[\s\S]*?<span>Deny<\/span>/)
    expect(out).toContain('<dt>Reason</dt><dd>No policy covers this sign-in</dd>')
    expect(out).not.toContain('bbchk-look-why')
    expect(out).not.toContain('No rule let this person in')
    expect((out.match(new RegExp(result.see.who, 'g')) ?? []).length).toBe(3)
  })

  it('keeps the three parts: the note where the rules would be, and the default deny page played', () => {
    const heads = [...out.matchAll(/<h3 id="bbchk-look-([a-z]+)"/g)].map((m) => m[1])
    expect(heads).toEqual(['result', 'rules', 'see'])
    expect(out).toContain('<p class="bbchk-look__note">Anita is not in this policy</p>')
    expect(out).toContain('>Sign-in preview<')
    expect(out).toContain('Access denied')
    expect(out).not.toMatch(/log ?in/i)
  })
})
