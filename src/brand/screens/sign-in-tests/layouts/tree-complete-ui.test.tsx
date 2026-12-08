import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../lines', async (o) => ({ ...(await o<typeof import('../../../lines')>()), LINE: 'design' }))

import { allRuns, caseProps, render, t } from './tree-complete-fixture'
import { lastRowTitle } from './tree-words'
import type { RunLayoutProps } from './types'

/* The Tree, complete (rollout.ts `treeComplete`, Design line; owner 7 Dec 2026). Static markup only: the wires are drawn
   once the boxes are measured, so the route's geometry (one row, heads on the spine, the map inside the room) is checked
   in the browser walk (local-archive/qa-v2/tree/after.cjs). Here: the class, the no-policy route's own node, the answer
   naming no policy it could open, the slim root and every card's state line. */

/* Every person on every application, settled: the runs no policy covers, and the ones a policy decides. */
const all = allRuns()
const isNoPolicyRun = (p: RunLayoutProps) => p.plan.decider?.id === 'no-policy' || p.plan.outcome.policyId === 'no-policy'
const noPolicy = all.filter(isNoPolicyRun)
const decided = all.filter((p) => !isNoPolicyRun(p) && !p.plan.empty && p.plan.landing !== null && p.plan.policies.some((x) => x.decides))

describe('the Tree, complete (Design line)', () => {
  it('has runs of both kinds to draw', () => {
    expect(noPolicy.length).toBeGreaterThan(0)
    expect(decided.length).toBeGreaterThan(0)
  })

  it('carries the complete class', () => {
    expect(render(decided[0])).toContain('is-complete')
  })

  it('ends a run no policy covers on its own node, with no rule hanging on its own and no policy to open', () => {
    for (const p of noPolicy) {
      const out = render(p)
      const person = t.directory.people.find((u) => u.id === p.form.personId)!
      expect(out).toContain('data-k="p:no-policy"')
      expect(out).toContain(`No policy covers ${person.name}`)
      /* The rules column is gone: the fallback row is not drawn. */
      expect(out).not.toContain('data-col="rules"')
      expect(out).not.toMatch(/data-k="r:/)
      /* "Decided by" names no policy and opens nothing. */
      expect(out).not.toContain('rl-tree__bylink')
      expect(out).not.toContain('Nothing else matched</span>')
      /* The stand-in is the policy column's anchor, not a policy that passed the person over. */
      const anchors = out.match(/data-anchor=""/g) ?? []
      expect(anchors.length).toBe(3)
      expect(out).toMatch(/rl-tree__standin[^"]*"[^>]*data-k="p:no-policy" data-anchor=""/)
    }
  })

  it('says the sign-in once: the root holds neither the application nor the facts', () => {
    const p = decided[0]
    const out = render(p)
    const root = out.slice(out.indexOf('rl-tree__col is-root'), out.indexOf('data-col="pol"'))
    const app = t.apps.find((a) => a.id === p.form.appId)!
    expect(root).toContain('is-slim')
    expect(root).not.toContain(app.name)
    expect(root).not.toContain('rl-tree__facts')
    expect(root).not.toContain('<strong>')
  })

  it('gives every policy and rule card a state line', () => {
    for (const p of decided.slice(0, 12)) {
      const out = render(p)
      const cards = out.match(/data-k="[pr]:[^"]+"/g) ?? []
      const says = out.match(/class="rl-tree__say is-/g) ?? []
      expect(says.length, p.plan.appName).toBe(cards.length)
      expect(out).toMatch(/rl-tree__say is-route[^>]*>(Covers|Fallback)/)
      if (p.plan.landing !== null && p.plan.rules[p.plan.landing].index !== null) expect(out).toMatch(/rl-tree__say is-route[^>]*>First match/)
    }
    const words = decided.map(render).join('\n')
    expect(words).toMatch(/>Not reached</)
    expect(words).toMatch(/>(Not in it|No match · [A-Z])/)
  }, 60_000)

  it('draws no words on the wires: the cards say them', () => {
    expect(render(decided[0])).not.toContain('rl-tree__lblbox')
  })

  it('opens the route on a two-line start node that never repeats the name the row above says', () => {
    const p = caseProps('kavya-office')
    const out = render(p)
    const root = out.slice(out.indexOf('rl-tree__col is-root'), out.indexOf('data-col="pol"'))
    expect(root).toContain('rl-tree__rootkick">Sign-in<')
    expect(root).toContain('Member of Human Resources')
    expect(root.replace(/aria-label="[^"]*"|title="[^"]*"/g, '')).not.toContain('Kavya Menon')
  })

  it('says each fact once: no way-in line under the Who row, and the policy says it covers the sign-in', () => {
    for (const p of decided.slice(0, 12)) expect(render(p)).not.toContain('rl-tree__rfact')
    expect(render(caseProps('kavya-office'))).toContain('>Covers this sign-in<')
  })

  it('tells a decided answer once: the last row it lands on carries no decision word', () => {
    for (const id of ['neha-home', 'kavya-denied', 'devon-android']) {
      const out = render(caseProps(id))
      expect(out, id).not.toContain('rl-tree__then')
    }
  })

  it('ends a Depends at the policy: every rule that could decide, and the last row, branch on into the answer', () => {
    const p = caseProps('arun-tor')
    expect(p.plan.outcome.status).toBe('depends')
    const out = render(p)
    expect(out).not.toMatch(/rl-tree__rule is-route/)
    expect(out).toContain('data-col="rules" data-centre=""')
    expect(out).not.toMatch(/data-k="r:[^"]+"[^>]*data-anchor/)
    /* The "if not" row says its decision; nothing says a rule decided. */
    expect(out).toMatch(/If no rule matches<\/span><\/span><span class="rl-tree__then">Deny</)
    expect(out).toContain('Depends on')
    expect(out).not.toContain('Decided by')
    /* The word for what is missing matches the answer's Needs: the place, not the network the sign-in states. */
    expect(out).toContain('Can’t tell · place unknown')
    expect(out).not.toContain('Can’t tell · Network')
  })

  it('closes a sign-in no policy covers with a whole Deny card, and keeps its mark back until the engine gets there', () => {
    const p = caseProps('ravi-uncovered')
    const out = render(p)
    const answer = out.slice(out.indexOf('data-col="out"'))
    expect(answer).not.toContain('Decided by')
    expect(answer).toContain('rl-tree__deny')
    expect(answer).toContain('What they see')
    expect(out).toContain('>Not in any policy<')
    expect(out).not.toContain('Policies passed over')
    expect(out).not.toContain('Sign-ins blocked')
    /* Mid-run: the stand-in is a skeleton with an empty chip. */
    const at = p.plan.at.which
    expect(at).toBeGreaterThanOrEqual(0)
    const mid = render({ ...p, s: at, running: true })
    const node = mid.slice(mid.indexOf('rl-tree__standin'), mid.indexOf('data-col="out"'))
    expect(node).toContain('is-skel')
    expect(node).not.toContain('<svg')
  })

  it('names the stage after the lens', () => {
    expect(render(decided[0])).toContain('Sign-in run, as a map')
  })

  it('says the last row in the words of its card', () => {
    expect(lastRowTitle(true)).toBe('If no rule matches')
    expect(lastRowTitle(false)).toBe('No rule matched')
  })

  it('says the risk score a step-up decided by, on the rule the walk stopped at', () => {
    const out = render(caseProps('emily-86'))
    expect(out).toMatch(/rl-tree__say is-route[^>]*>First match</)
    expect(out).toContain('rl-tree__row is-risk')
    expect(out).toContain('>Score 86 decides<')
  })

  it('folds runs of misses and of rules never reached into one card each, the rule it stopped at kept', () => {
    const long = all.filter((p) => p.plan.landing !== null && p.plan.rules.length >= 6 && !isNoPolicyRun(p) && p.plan.outcome.status === 'decided')
    expect(long.length).toBeGreaterThan(0)
    let folded = 0
    for (const p of long) {
      const out = render(p)
      const land = p.plan.rules[p.plan.landing!]
      expect(out).toContain(`data-k="r:${land.id}"`)
      const quiet = p.plan.rules.filter((r, i) => i > p.plan.landing! && r.state === 'not-reached').length
      if (quiet >= 2) {
        folded++
        expect(out).toMatch(/rl-tree__fold is-quiet/)
        expect(out).toMatch(/>Rules? \d+(–\d+)?( · Nothing else matched)?</)
      }
      const misses = p.plan.rules.slice(0, p.plan.landing!).filter((r) => r.state === 'no-match').length
      if (misses >= 2 && misses === p.plan.landing) expect(out).toMatch(/rl-tree__fold is-fail[\s\S]*>No match/)
    }
    expect(folded).toBeGreaterThan(0)
    /* Mid-run the misses are not folded: the engine is seen reading each. */
    const p = long.find((x) => x.plan.rules.filter((r) => r.state === 'no-match').length >= 2)
    if (p) {
      const mid = render({ ...p, s: p.plan.at.expand, running: true })
      expect(mid).not.toMatch(/rl-tree__fold is-fail/)
    }
  }, 60_000)
})
