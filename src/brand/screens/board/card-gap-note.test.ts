import { describe, expect, it } from 'vitest'

import { cardGapNote, type RuleGap } from './rule-gaps'

/* Why a rule cannot be saved, as its card says it (rollout.ts `cardGapNote`). The wording is a pure function. */
const gap = (field: RuleGap['field']): RuleGap => ({ at: 'r1', field, text: '' })

describe('the note at the foot of a rule card', () => {
  it('says nothing when the rule leaves nothing empty', () => {
    expect(cardGapNote([], false)).toBeNull()
  })
  it('says an untouched rule is empty, and the least it needs', () => {
    expect(cardGapNote([gap('outcome')], true)).toEqual({
      title: 'This rule is empty, so it cannot be saved or activated.',
      need: 'At a minimum, choose Allow or Deny in Then.',
      short: 'Needs Allow or Deny',
    })
  })
  it('asks an empty new rule for its Who and its Then', () => {
    expect(cardGapNote([gap('who'), gap('outcome')], true)).toEqual({
      title: 'This rule is empty, so it cannot be saved or activated.',
      need: 'At a minimum, pick who it applies to in Who and choose Allow or Deny in Then.',
      short: 'Needs Who and Then',
    })
  })
  it('lists every missing part once, in the order they are asked', () => {
    expect(cardGapNote([gap('name'), gap('condition'), gap('condition'), gap('outcome')], false)).toEqual({
      title: 'This rule cannot be saved or activated yet.',
      need: 'At a minimum, name the rule, give every condition in If a value and choose Allow or Deny in Then.',
      short: 'Needs a name, If and Then',
    })
  })
})
