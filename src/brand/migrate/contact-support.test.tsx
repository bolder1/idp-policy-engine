import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { blankRule, type Policy } from '../data'
import { BrandProvider } from '../store'
import { SupportList } from './contact-support'
import { clearRejected, fixByMiniOrange, rejectMoved, reviewFactsNow, sendToSupport } from './experience'

/* Rejected policies sent to support (rollout.ts `contactSupport`). The pop-up itself is a portal, which a static render
   does not draw, so its list is rendered here. It takes the review facts as a prop, since a static render's own
   snapshot of them is always empty. */
const moved = (id: string, name: string): Policy =>
  ({
    id,
    name,
    status: 'draft',
    appIds: [],
    movedFrom: [`${name} (old)`],
    rules: [{ ...blankRule(), id: `${id}-r1`, name: 'Everyone', decision: 'deny' }],
  }) as unknown as Policy

const a = moved('cs-a', 'Payroll sign-in')
const b = moved('cs-b', 'Wiki sign-in')
const c = moved('cs-c', 'Mail sign-in')
const list = (openId: string | null = null) =>
  renderToStaticMarkup(
    <BrandProvider>
      <SupportList policies={[a, b, c]} facts={reviewFactsNow()} openId={openId} onOpen={() => {}} />
    </BrandProvider>,
  )

describe('sending rejected policies to support', () => {
  const refA = rejectMoved(a.id, 'The second factor is missing.')
  rejectMoved(b.id, 'The rule order changed.')
  rejectMoved(c.id, 'The custom deny message was replaced.')

  it('lists each one with its reason, its status and its own number', () => {
    const html = list()
    expect(html).toContain('Payroll sign-in')
    expect(html).toContain('The second factor is missing.')
    expect(html).toContain(refA)
    expect(html.match(/>Rejected</g)).toHaveLength(3)
    expect(html).not.toContain('With support')
  })

  it('is read-only: nothing to tick, nothing to type, every row closed', () => {
    const html = list()
    expect(html).not.toContain('role="checkbox"')
    expect(html).not.toMatch(/<input|<textarea|Select all/)
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(3)
    expect(html).not.toContain('Old policy')
  })

  it('opens one row in place to preview the old policy and what it became', () => {
    const html = list(a.id)
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1)
    expect(html.match(/Old policy/g)).toHaveLength(1)
    expect(html).toContain('Payroll sign-in (old)')
    expect(html).toContain('Moved as')
    expect(html).toContain('Everyone')
    /* Only what has gone to support can come back fixed. */
    expect(html).not.toContain('Simulate fix')
  })

  it('goes as ONE request, and each policy keeps its own rejection', () => {
    const request = sendToSupport([a.id, b.id])
    const facts = reviewFactsNow()
    expect(request).toMatch(/^MO-\d+$/)
    expect(facts[a.id].support).toEqual({ request })
    expect(facts[b.id].support).toEqual({ request })
    expect(facts[c.id].support).toBeUndefined()
    expect(facts[a.id].rejected).toMatchObject({ reason: 'The second factor is missing.', ref: refA })
  })

  it('then reads With support with the request number', () => {
    const request = reviewFactsNow()[a.id].support!.request
    const html = list(a.id)
    expect(html.match(/With support/g)).toHaveLength(2)
    expect(html.match(/>Rejected</g)).toHaveLength(1)
    expect(html).toContain(request)
    expect(html).toContain('Simulate fix')
  })

  it('a fix, or approving after all, takes the policy back from support', () => {
    fixByMiniOrange(a.id)
    clearRejected(b.id)
    const facts = reviewFactsNow()
    expect(facts[a.id].support).toBeUndefined()
    expect(facts[a.id].rejected).toBeUndefined()
    expect(facts[a.id].updated).toBe('Fixed as asked: The second factor is missing.')
    expect(facts[b.id].support).toBeUndefined()
  })

  it('says nothing banned', () => {
    expect(list(c.id)).not.toMatch(/\blog ?in\b|\bAI\b|assistant/i)
  })
})
