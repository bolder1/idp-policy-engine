import type { BrandScreen } from '../store'
import type { ProposedRow } from './proposed-nav'
import './console.css'

/* The strip above a page that belongs to a hub row. Each tab opens a different existing page, so this is
   page navigation, not a tablist: buttons with aria-current, no arrow-key handling. Same line-tab look as the kit's Tabs.
   The wrapper scrolls sideways, not the nav (see .cx-hub-bar in console.css). */
export function HubTabs({ row, tab, go }: { row: ProposedRow; tab: number; go: (s: BrandScreen) => void }) {
  const tabs = row.tabs ?? []
  if (tabs.length < 2) return null
  return (
    <div className="cx-hub-bar">
      <nav className="cx-hub bx-tabs bx-tabs--line" aria-label={`${row.label} pages`}>
        {tabs.map((t, i) => {
          const on = i === tab
          return (
            <button
              key={t.label}
              type="button"
              className={`bx-tabs__tab ${on ? 'is-on' : ''}`}
              aria-current={on ? 'page' : undefined}
              onClick={() => go(t.screen)}
            >
              {on && <span className="bx-tabs__bg" aria-hidden />}
              <span className="bx-tabs__label">{t.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
