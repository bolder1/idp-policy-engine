import { useMemo } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '../kit'
import { useBrand } from '../store'
import { attentionLines, type AttentionGo } from './attention'
import { useActivity, usePolicyFacts } from './sources'
import { useTile } from './tile-context'
import { Clear, Mark } from './widget-kit'

/** Needs attention (rollout.ts dashboardAttention): up to three lines across the top of the board, each with its Fix. */
export function NeedsAttention() {
  const store = useBrand()
  const { preview } = useTile()
  const rows = useActivity()
  const f = usePolicyFacts()
  const lines = useMemo(() => attentionLines(rows, f.bare, f.waiting), [rows, f.bare, f.waiting])
  const go = (to: AttentionGo) =>
    to.to === 'app' ? store.go({ name: 'application', appId: to.appId, tab: 'policies' }) : store.go({ name: 'users', q: to.name })
  if (!lines.length)
    return (
      <div className="bdw-strip">
        <Clear>Nothing needs a look</Clear>
      </div>
    )
  return (
    <section className="bdw-attn" aria-label="Needs attention">
      <h2 className="bdw-title bdw-attn__head">Needs attention</h2>
      <ul className="bdw-attn__list">
        {lines.map((l) => (
          <li key={l.key} className="bdw-attn__item">
            <Mark icon={AlertTriangle} tone="warn" />
            <span className="bdw-attn__text">
              <b>{l.title}</b>
              <span>{l.sub}</span>
            </span>
            {!preview && (
              <Button size="sm" variant="neutral" onClick={() => go(l.go)}>
                {l.fix}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
