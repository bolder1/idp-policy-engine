import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { blankRule, type Rule } from '../../data'
import { BrandProvider, useNameLookup } from '../../store'
import { IfBlock } from './IfBlock'
import { patchRule } from './model'
import { cardGapNote, gapsOf } from './rule-gaps'

/* A new rule's Who starts empty and has to be answered (rollout.ts `whoStartsEmpty`, `Rule.whoOpen`). The flag only
   decides whether the board's new rule carries `whoOpen`; everything that reads it is tested here on the field. */
const fresh = (): Rule => ({ ...blankRule(), outcomeOpen: true, whoOpen: true })

function Card({ rule }: { rule: Rule }) {
  const resolve = useNameLookup()
  return <IfBlock rule={rule} resolve={resolve} />
}
const card = (rule: Rule) => renderToStaticMarkup(<BrandProvider><Card rule={rule} /></BrandProvider>)

describe('a new rule whose Who is not chosen yet', () => {
  it('is refused a save for its Who and its Then, and for nothing about If', () => {
    expect(gapsOf(fresh()).map((g) => [g.field, g.text])).toEqual([
      ['who', 'Choose who this rule applies to.'],
      ['outcome', 'Choose Allow or Deny.'],
    ])
  })
  it('says so on its card: needs Who and Then', () => {
    expect(cardGapNote(gapsOf(fresh()), true)).toEqual({
      title: 'This rule is empty, so it cannot be saved or activated.',
      need: 'At a minimum, pick who it applies to in Who and choose Allow or Deny in Then.',
      short: 'Needs Who and Then',
    })
  })
  it('reads "Not chosen yet" on the card, and assumes no group', () => {
    const html = card(fresh())
    expect(html).toContain('Not chosen yet')
    expect(html).not.toContain('Everyone')
    expect(html).not.toContain('1 group')
  })
  it('is answered by any write to who, the Default group included', () => {
    /* Default is an empty who, written on purpose. */
    const withDefault = patchRule(fresh(), { who: undefined })
    expect(withDefault.whoOpen).toBeUndefined()
    expect(gapsOf(withDefault).map((g) => g.field)).toEqual(['outcome'])
    const withGroup = patchRule(fresh(), { who: { groupIds: ['finance'], userIds: [] } })
    expect(withGroup.whoOpen).toBeUndefined()
    expect(withGroup.who?.groupIds).toEqual(['finance'])
  })
  it('is not answered by choosing an outcome or adding a condition', () => {
    expect(patchRule(fresh(), { decision: 'deny' }).whoOpen).toBe(true)
  })
})

describe('a rule made before this, with no whoOpen', () => {
  it('still reads an empty who as everyone', () => {
    const old: Rule = { ...blankRule(), decision: 'deny' }
    expect(gapsOf(old).some((g) => g.field === 'who')).toBe(false)
    expect(card(old)).not.toContain('Not chosen yet')
  })
})
