/* Each pairing a run tested (rollout `multiNetwork`, Design only; owner, 10 Dec 2026: several IP addresses and places).

   Run tests every IP address with every place; the canvas plays the first. This list, at the top of the result, says
   each pairing and what it got, the one on the canvas marked; pressing another lands that one on the canvas, no replay
   (only Run runs). Its words are the result's own. */
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge, IconButton } from '../../kit'
import { Picker } from '../../picker'
import { shows } from '../../rollout'
import type { FormRan } from './use-basic-form'

const WORD: Record<string, string> = { '1fa': 'Allow', '2fa': 'Allow with 2FA', deny: 'Deny', 'cant-tell': "Can't tell" }
const TONE: Record<string, string> = { '1fa': 'is-allow', '2fa': 'is-allow', deny: 'is-deny', 'cant-tell': 'is-unsure' }

/** Design only (rollout `variantsCompact`): one fixed-height block, not a row per pairing. */
const COMPACT: boolean = shows('variantsCompact')

export function RunVariants({ variants, current, onPick }: { variants: readonly FormRan[]; current: string | undefined; onPick: (i: number) => void }) {
  if (COMPACT) return <CompactVariants variants={variants} current={current} onPick={onPick} />
  return (
    <section className="bcrv" aria-labelledby="bcrv-t">
      <h3 id="bcrv-t" className="bcrv__title">Each sign-in</h3>
      <ul className="bcrv__list">
        {variants.map((v, i) => {
          const d = v.result.decision ?? ''
          const on = v.label === current
          return (
            <li key={v.label ?? i}>
              <button type="button" className={`bcrv__row${on ? ' is-on' : ''}`} aria-current={on || undefined} onClick={() => onPick(i)}>
                <span className="bcrv__mark" aria-hidden>{on && <Check size={13} strokeWidth={2.6} />}</span>
                <span className="bcrv__label">{v.label}</span>
                <span className={`bcrv__word ${TONE[d] ?? ''}`}>{WORD[d] ?? 'No answer'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* The same pairings in one row (owner, 10 Dec 2026: "don't need the colour part and Deny… just a dropdown with back and
   forth buttons… let the user know there are multiple results"): which sign-in of how many, previous / next, and a
   dropdown to jump; the result under it is that sign-in's. */
function CompactVariants({ variants, current, onPick }: { variants: readonly FormRan[]; current: string | undefined; onPick: (i: number) => void }) {
  const at = Math.max(0, variants.findIndex((v) => v.label === current))
  return (
    <section className="bcrv is-compact" aria-label="Sign-ins tested">
      {/* How many, said loudly once (owner, 10 Dec 2026: "highlight the number of results so the user knows there are
          multiple"); the arrows and a short dropdown to move between them, never a sentence in a trigger. */}
      <div className="bcrv__head">
        <Badge tone="info" className="bcrv__total">{`${variants.length} results`}</Badge>
        <div className="bcrv__nav">
          <IconButton icon={ChevronLeft} label="Previous result" size="sm" disabled={at === 0} onClick={() => onPick(at - 1)} />
          <div className="bcrv__pick">
            <Picker
              label="Result shown"
              size="sm"
              value={String(at)}
              summary={`Result ${at + 1}`}
              options={variants.map((v, i) => ({ value: String(i), label: `Result ${i + 1}: ${v.label ?? ''}`, group: new Set(variants.map((x) => x.group)).size > 1 ? v.group : undefined }))}
              onChange={(v) => onPick(Number(v))}
            />
          </div>
          <IconButton icon={ChevronRight} label="Next result" size="sm" disabled={at === variants.length - 1} onClick={() => onPick(at + 1)} />
        </div>
      </div>
      {/* This result's sign-in, each fact its own token, wrapping as it needs to. */}
      <ul className="bcrv__facts" aria-label="This sign-in">
        {(variants[at]?.label ?? '').split(' · ').filter(Boolean).map((f) => (
          <li key={f} className="bcrv__fact">
            {f}
          </li>
        ))}
      </ul>
    </section>
  )
}
