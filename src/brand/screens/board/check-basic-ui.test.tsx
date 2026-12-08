import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { showcaseTenant } from '../../fixtures'
import { BrandProvider } from '../../store'
import { emptyDraft, forRun, withDefaults } from '../sign-in-tests/sign-in-card'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { TestingSessionProvider } from '../testing/session'
import { originPatch } from '../testing/sign-in-form'
import { BUILDER_CHECK_PANEL, basicCheck } from './check-basic'
import css from './check-basic.css?raw'
import panelSrc from './CheckBasicPanel.tsx?raw'
import { CheckBasicPanel } from './CheckBasicPanel'
import { CheckBasicResultBody, CheckBasicResultFoot } from './CheckBasicResult'
import { BUILDER_CHECK, SIMULATOR_DOOR } from '../sign-in-tests/names'

/* Check access v1 drawn (spec 6 Dec 2026, §1), Design line: static markup only — nothing clicks here, the browser walk
   does that. The form has one orange press (Run); the result has none; the words keep the copy rules. */

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const aws = t.policies.find((p) => p.id === 'sc-aws-engineering')!
const noop = () => {}

function resultFor(personId: string, home = false) {
  const rows = rowsRead(t.policies, aws, 'aws', lib)
  const form = forRun(withDefaults({ ...emptyDraft('2026-12-06', '09:30'), personId, appId: 'aws', ...(home ? originPatch('home') : null) }, rows, home ? ['address'] : [], '2026-12-06', '09:30'), rows)
  return basicCheck(aws, aws, form, {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  })
}

const resultHtml = (personId: string, home = false, stale = false) =>
  renderToStaticMarkup(
    <>
      <BrandProvider>
        <CheckBasicResultBody result={resultFor(personId, home)} stale={stale} onRunAgain={noop} />
      </BrandProvider>
      <CheckBasicResultFoot onChange={noop} />
    </>,
  )

const brandButtons = (html: string) => (html.match(/bx-btn--brand/g) ?? []).length

describe('Check access v1, drawn', () => {
  it('is on for Design', () => {
    expect(BUILDER_CHECK_PANEL).toBe(true)
  })

  it('opens on the form, with Run its one orange press and no width button', () => {
    const html = renderToStaticMarkup(
      <BrandProvider>
        <TestingSessionProvider>
          <CheckBasicPanel saved={aws} draft={aws} kept={{ current: null }} onClose={noop} />
        </TestingSessionProvider>
      </BrandProvider>,
    )
    expect(brandButtons(html)).toBe(1)
    expect(html).toContain('>Run<')
    expect(html).toContain(BUILDER_CHECK)
    expect(html).not.toContain('Widen the panel')
    expect(html).not.toMatch(/log ?in/i)
  })

  it('draws a refusal with no orange: the reply, a red badge, Decided by, the reason and its Ref, the rules collapsed', () => {
    const html = resultHtml('devon', true)
    expect(brandButtons(html)).toBe(0)
    expect(html).not.toContain('tone-brand')
    /* Design line names the deciding rule; its number shows once, in Rules. */
    expect(html).toMatch(/Decided by(?:<\/dt><dd[^>]*>(?:<span[^>]*>)?| )(?:AWS access(?: · |<\/span><span[^>]*>)Rule 1|Contractors away from the office)/)
    expect(html).toContain('Ref: zone')
    expect(html).toContain('Change sign-in')
    /* The rules not reached are one line, the count said there only. */
    const n = aws.rules.length
    expect(html).toContain(`${n} not reached`)
    expect(html).not.toMatch(/log ?in/i)
  })

  it('says when the Global Default decides, and draws no rules for this draft', () => {
    const html = resultHtml('u-hr-1')
    expect(html).toMatch(/Decided by(?:<\/dt><dd[^>]*>(?:<span[^>]*>)?| )Global Default/)
    expect(html).toContain('is not in this policy')
    expect(html).not.toContain('bbchk-basic__rules')
  })

  it('says Changes not run yet with Run again, never an orange press', () => {
    const html = resultHtml('devon', true, true)
    expect(html).toContain('Changes not run yet')
    expect(html).toContain('Run again')
    expect(brandButtons(html)).toBe(0)
  })

  it('says what Live decides beside an edited policy, with a blue Differs pill and no orange', () => {
    const rows = rowsRead(t.policies, aws, 'aws', lib)
    const form = forRun(withDefaults({ ...emptyDraft('2026-12-06', '09:30'), personId: 'devon', appId: 'aws', ...originPatch('home') }, rows, ['address'], '2026-12-06', '09:30'), rows)
    const edited = { ...aws, rules: [{ ...aws.rules[0], decision: '1fa' as const, firstFactor: 'Password' as const }, ...aws.rules.slice(1)] }
    const r = basicCheck(aws, edited, form, {
      policies: t.policies,
      zones: t.zones,
      env,
      users: t.directory.people,
      groups: t.groups,
      methods: t.methods,
      defaultMethodId: undefined,
      ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
    })
    const html = renderToStaticMarkup(<BrandProvider><CheckBasicResultBody result={r} stale={false} onRunAgain={noop} /></BrandProvider>)
    /* Design's look (checkPanelLook, 7 Dec 2026) says it as a fact: Live over Deny. */
    expect(html).toMatch(/bbchk-(basic|look)__live/)
    expect(html).toMatch(/Live(?:: |<\/dt><dd[^>]*><span>)Deny/)
    expect(html).toMatch(/bx-badge--info[^>]*>.*Differs/)
    expect(brandButtons(html)).toBe(0)
    expect(html).not.toContain('tone-brand')
  })

  it('says Old policy decides beside a migrated draft, with no pill', () => {
    const r = { ...resultFor('devon', true), live: { label: 'Today', decision: null, same: false, old: true as const } }
    const html = renderToStaticMarkup(<BrandProvider><CheckBasicResultBody result={r} stale={false} onRunAgain={noop} /></BrandProvider>)
    expect(html).toContain('Old policy decides')
    expect(html).not.toMatch(/Same<|Differs</)
    expect(html).not.toContain('bx-badge--info')
  })

  it('draws no Live line with nothing edited', () => {
    expect(resultHtml('devon', true)).not.toContain('bbchk-basic__live')
  })

  it('keeps Change sign-in in the foot, and on Design no Open in sign-in simulator yet', () => {
    const html = renderToStaticMarkup(
      <BrandProvider>
        <TestingSessionProvider>
          <CheckBasicResultFoot onChange={noop} result={resultFor('devon', true)} />
        </TestingSessionProvider>
      </BrandProvider>,
    )
    expect(html).toContain('Change sign-in')
    /* On Design the door waits for the full-simulation phase (checkPanelNoDoor, owner 7 Dec 2026). */
    expect(html).not.toContain(SIMULATOR_DOOR)
    expect(brandButtons(html)).toBe(0)
  })

  it('offers no Open in Simulator for a policy never saved, nor without the result', () => {
    const r = { ...resultFor('devon', true), openable: false }
    const html = renderToStaticMarkup(<CheckBasicResultFoot onChange={noop} result={r} />)
    expect(html).not.toContain('Simulator')
    expect(renderToStaticMarkup(<CheckBasicResultFoot onChange={noop} />)).not.toContain('Simulator')
  })

  it('hands the run to the foot, so the panel draws Open in Simulator (judge, 6 Dec 2026)', () => {
    expect(panelSrc).toContain('<CheckBasicResultFoot onChange={changeSignIn} result={ran.result} />')
  })

  it('keeps its sheet to its own classes and the tokens', () => {
    /* `.bbchk-look*` is the result's Design look (checkPanelLook, 7 Dec 2026): the panel's own classes too. */
    for (const line of css.split(/\r?\n/)) if (/^[.#a-z]/i.test(line)) expect(line).toMatch(/^\.bbchk-(basic|look)/)
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(css).not.toMatch(/--brand/)
    expect(css).not.toMatch(/transform/)
  })
})
