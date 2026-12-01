import { ChevronDown } from 'lucide-react'
import type { BrandScreen } from '../store'
import { Tip } from '../kit'
import { proposedRowFor, type ProposedSection, type RowId } from './proposed-nav'
import './console.css'

/* The Proposed rail's sections and rows (spec 2026-11-28-console-proposed-rail-design.md, 5.3). It draws inside the
   Shell's own <nav>, with Today's row classes so the two rails look the same. Folding is the shell's state. */
export function ProposedRail({
  sections,
  screen,
  collapsed,
  folded,
  onFold,
  go,
  badges,
}: {
  sections: ProposedSection[]
  screen: BrandScreen
  collapsed: boolean
  folded: readonly string[]
  onFold: (sectionId: string) => void
  go: (s: BrandScreen) => void
  badges: Partial<Record<RowId, string>>
}) {
  const lit = proposedRowFor(screen, sections).row
  return (
    <>
      {sections.map((section) => {
        /* The section holding the current page always draws open; the icon strip has no headings, so no folds. */
        const holdsPage = section.rows.some((r) => r.id === lit)
        const open = collapsed || !section.title || holdsPage || !folded.includes(section.id)
        return (
          <div key={section.id} className="bshell__group">
            {/* The icon strip keeps Today's 1px divider between groups, and no heading text. */}
            {section.title && collapsed && <div className="bshell__section" aria-hidden />}
            {section.title && !collapsed && (
              <button
                type="button"
                className="bshell__section cx-section"
                aria-expanded={open}
                aria-disabled={holdsPage ? true : undefined}
                onClick={() => {
                  /* The section holding the page draws open whatever is stored, so a click must not change the stored fold. */
                  if (!holdsPage) onFold(section.id)
                }}
              >
                <span>{section.title}</span>
                <ChevronDown className={`cx-section__chev ${open ? '' : 'is-folded'}`} size={14} strokeWidth={1.8} aria-hidden />
              </button>
            )}
            {open &&
              section.rows.map((row) => {
                const active = row.id === lit
                const Ico = row.icon
                const badge = badges[row.id]
                const name = badge ? `${row.label}, ${badge}` : row.label
                const button = (
                  <button
                    type="button"
                    className={`bshell__item cx-row ${active ? 'is-active' : ''}`}
                    data-rail-item={row.label}
                    data-tour={`rail-${row.screen.name}`}
                    onClick={() => go(row.screen)}
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? name : undefined}
                  >
                    <Ico className="bshell__ico" size={20} strokeWidth={1.6} aria-hidden />
                    <span className="bshell__item-label">{row.label}</span>
                    {badge && <span className="bshell__badge">{badge}</span>}
                  </button>
                )
                return collapsed ? (
                  <Tip key={row.id} text={name}>
                    {button}
                  </Tip>
                ) : (
                  <div key={row.id}>{button}</div>
                )
              })}
          </div>
        )
      })}
    </>
  )
}
