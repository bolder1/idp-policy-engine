import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import type { Policy } from '../data'
import { ROLLOUT } from '../rollout'
import { clearRejected, rejectMoved, reviewFactsNow, sendToSupport, supportRows } from './experience'
import { SupportPreviewList } from './support-tracker'
import resultsSrc from './migration-results.tsx?raw'
import finaleSrc from './finale.tsx?raw'

/* Contact support as one confirm that previews what goes (rollout.ts `supportAtReject`). The list takes the facts as a
   prop, since a static render's own snapshot of them is always empty; the confirm is a portal, so its wiring is pinned
   on the source. */
const moved = (id: string, name: string): Policy => ({ id, name, status: 'draft', appIds: [], movedFrom: [`${name} (old)`], rules: [] }) as unknown as Policy
const a = moved('st-a', 'Payroll sign-in')
const b = moved('st-b', 'Wiki sign-in')
const c = moved('st-c', 'Mail sign-in')
const all = [a, b, c]
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '')
const list = (rows: Policy[]) =>
  renderToStaticMarkup(<SupportPreviewList rows={rows} facts={reviewFactsNow()} appOf={(p) => (p.id === a.id ? { id: 'payroll', name: 'Payroll' } : null)} onBack={() => {}} />)

describe('Contact support previews the rejected policies going', () => {
  rejectMoved(a.id, 'The second factor is missing.')
  rejectMoved(b.id, 'The rule order changed.')
  rejectMoved(c.id, 'The custom deny message was replaced.')

  it('is on the Design line only', () => {
    expect(ROLLOUT.supportAtReject).toEqual(['design', 'handoff', 'tester'])
  })

  it('lists every rejected policy not sent yet, with its application, its reason and Move to review', () => {
    const rows = supportRows(all, reviewFactsNow())
    expect(rows.map((p) => p.id)).toEqual([a.id, b.id, c.id])
    const html = list(rows)
    expect(html).toContain('Payroll sign-in')
    expect(html).toContain('Payroll')
    expect(html).toContain('The second factor is missing.')
    expect(html.match(/Move to review/g)).toHaveLength(3)
  })

  it('leaves out what has gone, and what was moved back to review', () => {
    sendToSupport([a.id])
    clearRejected(b.id)
    expect(supportRows(all, reviewFactsNow()).map((p) => p.id)).toEqual([c.id])
  })

  it('has no tick in the Reject dialog and no tracker strip on the page', () => {
    expect(code(resultsSrc)).not.toMatch(/Send to support|toSupport/)
    expect(code(finaleSrc)).not.toMatch(/SupportTracker/)
  })

  it('opens from the Reject card with what was not sent, and never beside the old list pop-up', () => {
    const src = code(finaleSrc)
    expect(src).toContain('SUPPORT_AT_REJECT ? setSupportAsk(notSent)')
    expect(src).toContain('<SendToSupportConfirm policies={supportAsk ? rejectedList.filter((p) => supportAsk.includes(p.id)) : null}')
    expect(src).toContain('{CONTACT_SUPPORT && !SUPPORT_AT_REJECT && <ContactSupportDialog')
  })

  it('says nothing banned', () => {
    expect(list(all)).not.toMatch(/\blog ?in\b|\bAI\b|assistant/i)
  })
})
