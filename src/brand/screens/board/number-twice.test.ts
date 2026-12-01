import { describe, expect, it } from 'vitest'

import type { Condition, Rule } from '../../data'
import { numberClashes } from './rule-gaps'

/* Testers' sheet, 28 Nov 2026: "Device risk score above 70 AND above 69" was
   marked Complete. The pure check under rollout `numberTwiceGap`. */
const risk = (id: string, operator: 'above' | 'below', v: string): Condition => ({ id, typeId: 'device-risk', operator, values: [v] })
const when = (...cards: { conditions: Condition[]; join?: 'and' | 'or' }[]): Rule['when'] => ({
  cards: cards.map((k, i) => ({ id: `k${i}`, ...k })),
})

describe('a number compared twice in one rule', () => {
  it('the same comparison twice: the later one says keep one', () => {
    const got = numberClashes(when({ conditions: [risk('a', 'above', '70'), risk('b', 'above', '69')] }))
    expect([...got]).toEqual([['b', 'Device risk score is already above 70. Keep one.']])
  })

  it('above and below make a band, and that is fine', () => {
    expect(numberClashes(when({ conditions: [risk('a', 'above', '30'), risk('b', 'below', '70')] })).size).toBe(0)
  })

  it('a band no score fits never matches', () => {
    const got = numberClashes(when({ conditions: [risk('a', 'above', '70'), risk('b', 'below', '30')] }))
    expect(got.get('b')).toBe('No device risk score is above 70 and below 30.')
  })

  it('alternatives are not compared: two groups, or a group joined by OR', () => {
    expect(numberClashes(when({ conditions: [risk('a', 'above', '70')] }, { conditions: [risk('b', 'above', '69')] })).size).toBe(0)
    expect(numberClashes(when({ join: 'or', conditions: [risk('a', 'above', '70'), risk('b', 'above', '69')] })).size).toBe(0)
  })

  it('a condition with no number yet is left to its own gap', () => {
    expect(numberClashes(when({ conditions: [risk('a', 'above', '70'), risk('b', 'above', '')] })).size).toBe(0)
  })
})
