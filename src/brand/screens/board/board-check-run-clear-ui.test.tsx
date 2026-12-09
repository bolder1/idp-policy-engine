import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

import { showcaseTenant } from '../../fixtures'
import { ROLLOUT } from '../../rollout'
import { BrandProvider } from '../../store'
import type { CheckRow } from '../sign-in-tests/engine-run'
import { emptyDraft, forRun, withDefaults } from '../sign-in-tests/sign-in-card'
import { envOf } from '../tenant-resolver'
import { rowsRead } from '../testing/rows-read'
import { TestingSessionProvider } from '../testing/session'
import { originPatch } from '../testing/sign-in-form'
import { BoardCheckRun } from './BoardCheckRun'
import { MISSING_IN_TEST, NOT_IN_TEST, missingBadgeWords, whoClearLine } from './board-check-run-words'
import { basicCheckRun } from './check-basic'
import css from './board-run.css?raw'

/* The run canvas, Design only (rollout.ts `runMissingBadge`, `runWhoClear`; owner, 8 Dec 2026): a rule that matched in
   part but checks something the test left out wears a head badge; "Not stated" reads "Not in this test"; the who row
   says the tested person by name. Static markup only: the browser walk does the clicking. */

const t = showcaseTenant()
const env = envOf(t)
const lib = { zones: t.zones, fingerprints: t.fingerprints }
const aws = t.policies.find((p) => p.id === 'sc-aws-engineering')!
const noop = () => {}

const row = (o: Partial<CheckRow>): CheckRow => ({
  key: 'k',
  category: 'device',
  word: 'Device',
  requirement: '',
  value: '',
  status: 'pass',
  missing: null,
  subs: [],
  tip: '',
  say: '',
  line: '',
  ...o,
})

function landed() {
  const rows = rowsRead(t.policies, aws, 'aws', lib)
  const form = forRun(withDefaults({ ...emptyDraft('2026-12-06', '09:30'), personId: 'devon', appId: 'aws', ...originPatch('office') }, rows, [], '2026-12-06', '09:30'), rows)
  const ran = basicCheckRun(aws, aws, form, {
    policies: t.policies,
    zones: t.zones,
    env,
    users: t.directory.people,
    groups: t.groups,
    methods: t.methods,
    defaultMethodId: undefined,
    ctx: { people: t.directory.people, apps: t.apps, zones: t.zones, rows },
  })
  const html = renderToStaticMarkup(
    <BrandProvider>
      <TestingSessionProvider>
        <BoardCheckRun
          plan={ran.plan}
          walked={ran.walked}
          runKey={1}
          reduced
          skipped={false}
          pinned={null}
          panelOpen={false}
          onLanded={noop}
          signIn={{ who: ran.result.see.who, appId: ran.result.see.appId, appName: ran.result.see.appName }}
          onChange={noop}
          editing={false}
          onPin={noop}
        />
      </TestingSessionProvider>
    </BrandProvider>,
  )
  return { ran, html }
}

describe('Run canvas: missing badge and a clear who, Design line', () => {
  it('ships to Design only', () => {
    expect(ROLLOUT.runMissingBadge).toEqual(['design', 'handoff', 'tester'])
    expect(ROLLOUT.runWhoClear).toEqual(['design', 'handoff', 'tester'])
  })

  it('names the one thing the test left out, or says "Missing in test" for several', () => {
    expect(missingBadgeWords({ checks: [row({ status: 'pass', category: 'who', word: 'Who' }), row({ status: 'unknown', word: 'Device' })] })).toBe(MISSING_IN_TEST)
    expect(missingBadgeWords({ checks: [row({ status: 'unknown', word: 'Device' }), row({ status: 'unknown', word: 'Network', category: 'network' })] })).toBe('Missing details')
    expect(NOT_IN_TEST).toBe('Missing from your test')
  })

  it('says the who finding by name, or by the group a test was run as', () => {
    const pass = { checks: [row({ category: 'who', word: 'Who', status: 'pass', line: 'Maya Iyer is in Engineering' })] }
    const fail = { checks: [row({ category: 'who', word: 'Who', status: 'fail', line: 'Maya Iyer is not in Contractors' })] }
    const unknown = { checks: [row({ category: 'who', word: 'Who', status: 'unknown', line: 'Who not stated' })] }
    expect(whoClearLine(pass)).toBe('Maya Iyer is in the audience, through the Engineering group')
    expect(whoClearLine(fail)).toBe("Maya Iyer isn't in the audience")
    expect(whoClearLine(unknown)).toBeNull()
    expect(whoClearLine(pass, 'Engineering')).toBe('The Engineering group is in the audience')
    expect(whoClearLine(fail, 'Engineering')).toBe("The Engineering group isn't in the audience")
  })

  it('draws the badge on every rule the test could not tell, and the who row by name on the open card', () => {
    const { ran, html } = landed()
    const unknown = ran.plan.rules.filter((r) => r.index !== null && r.state === 'unknown').length
    expect(html.split('bcr__nr is-pill is-missing').length - 1).toBe(unknown)
    expect(html).not.toContain('>Not stated<')
    const decided = ran.plan.rules.find((r) => r.index !== null && r.state === 'match')
    const who = decided?.checks.find((c) => c.category === 'who')
    if (who && who.status !== 'unknown' && who.line) {
      expect(html).toContain('bcr__mk is-g is-whoclear')
      expect(html).toContain(who.line)
    }
  })

  it('keeps its rules on tokens, scoped to the run, and never orange', () => {
    const block = css.slice(css.indexOf('runMissingBadge'))
    expect(block).toContain('.bcr.is-graphite .bcr__nr.is-pill.is-missing')
    expect(block).not.toMatch(/#[0-9a-f]{3,6}\b|\d+px/i)
    expect(block).not.toContain('--brand')
    expect(block).not.toContain('--fs-xs')
  })
})
