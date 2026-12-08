import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { CANT_TELL, DECISION_WORDS } from '../decision-words'
import type { ReviewCase } from '../screens/sign-in-tests/review-sim'
import { ReviewCaseRows } from './ReviewCases'
import builderSrc from '../screens/board/BoardBuilder.tsx?raw'
import panelSrc from './moved-panel.tsx?raw'
import sheet from './review-cases.css?raw'

const ROWS: ReviewCase[] = [
  {
    policyId: 'mv-hrms',
    caseId: 'kavya-office',
    title: 'In the office',
    decision: '2fa',
  },
  {
    policyId: 'mv-hrms',
    caseId: 'neha-home',
    title: 'At home',
    decision: 'deny',
  },
  {
    policyId: 'sc-slack-everyone',
    caseId: 'arun-tor',
    title: 'From a Tor exit',
    decision: 'depends',
  },
  {
    policyId: 'sc-box-engineering',
    caseId: 'tanmay-two',
    title: 'In two groups',
    decision: null,
  },
]
const text = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

describe('ReviewCaseRows', () => {
  it("draws each case's title and the draft's decision; Can't tell for depends or incomplete", () => {
    const html = renderToStaticMarkup(<ReviewCaseRows rows={ROWS} />)
    const t = text(html)
    for (const r of ROWS) expect(t).toContain(r.title)
    expect(t).toContain(DECISION_WORDS['2fa'])
    expect(t).toContain(DECISION_WORDS.deny)
    expect(t.split(CANT_TELL).length - 1).toBe(2)
  })

  it('names the policy only when given names (a list of more than one)', () => {
    expect(renderToStaticMarkup(<ReviewCaseRows rows={ROWS} />)).not.toContain('rvsim__note')
    const html = renderToStaticMarkup(
      <ReviewCaseRows
        rows={ROWS}
        names={{
          'mv-hrms': 'Moved HRMS',
          'sc-slack-everyone': 'Slack access',
          'sc-box-engineering': 'Box access',
        }}
      />,
    )
    expect(text(html).split('Moved HRMS').length - 1).toBe(2)
  })

  it('carries no number, no orange and no login', () => {
    const html = renderToStaticMarkup(<ReviewCaseRows rows={ROWS} />)
    /* Digits only inside a decision's own word (Allow with 2FA). */
    const words = Object.values(DECISION_WORDS).reduce((t, w) => t.split(w).join(' '), text(html))
    expect(words).not.toMatch(/\d/)
    expect(html).not.toContain('bx-btn--brand')
    expect(text(html).toLowerCase()).not.toMatch(/\blog ?in\b/)
  })

  it('styles only its own classes, with tokens', () => {
    for (const m of sheet.matchAll(/^([^{}/][^{]*)\{/gm)) expect(m[1], m[1]).toMatch(/\.rvsim/)
    expect(sheet).not.toMatch(/#[0-9a-f]{3,6}\b|\d+px/i)
  })

  it("keeps the confirm's own buttons as they were", () => {
    const confirm = panelSrc.slice(panelSrc.indexOf('export function PublishMovedConfirm'), panelSrc.indexOf('export function PublishMoved('))
    expect(confirm.match(/<Button\b/g)?.length).toBe(3)
    expect(confirm.match(/variant="brand"/g)?.length).toBe(1)
  })

  it('quiets Approve and publish while the builder Check access form shows its own orange Run', () => {
    const bar = panelSrc.slice(panelSrc.indexOf('export function PublishMoved('))
    expect(bar).toContain("variant={quiet ? 'secondary' : 'brand'}")
    expect(builderSrc).toMatch(/<PublishMoved\s+policy=\{saved\}\s+quiet=\{basicOn && basicView === 'form'\}/)
  })
})
