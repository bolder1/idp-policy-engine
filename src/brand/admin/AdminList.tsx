import { useMemo, useState, type ReactNode } from 'react'
import { MoreVertical, Plus, type LucideIcon } from 'lucide-react'

import { Button, IconButton, RowMenu, SearchBox, type MenuItem } from '../kit'
import { EmptyState, NoMatches } from '../empty'
import { PageHead } from '../Shell'
import { MANAGE_COLUMNS, useColumns, type ColumnDef } from '../columns'
import { ManageColumns } from '../manage-columns'
import { PAGINATION } from '../pager-state'
import { ListPager } from '../screens/list-pager'
import { PageBar } from '../screens/page-bar'
import { usePagedList } from '../screens/paged-list'

/* -----------------------------------------------------------------------------
   The one list page every copied admin page is built from (owner, 26 Nov 2026: "Yes, one shared list page").

   The User list's shape (screens/UsersPage.tsx), so the copied pages cannot drift from the built ones:
     head      PageHead: title, the caption only where it helps, Documentation where the live page links a guide
     bar       PageBar: search first, then the page's filters | Manage columns, then the one orange button
     body      EmptyState with the add button | NoMatches | the btable with sortable heads and a ⋯ per row
     foot      ListPager
   Delete asks in the kit's Confirm (red lives only there) and the toast offers Undo.
   -------------------------------------------------------------------------- */

export interface AdminColumn<T> {
  id: string
  label: string
  cell: (row: T) => ReactNode
  /** Sortable when given. */
  sort?: (a: T, b: T) => number
  /** Grey text, for a column that is detail rather than the row's name. */
  muted?: boolean
  /** Starts hidden in Manage columns. */
  extra?: boolean
}

export interface AdminListProps<T extends { id: string }> {
  /** Manage columns' key for this table (columns.ts). */
  table: string
  title: string
  caption?: string
  docs?: boolean
  rows: readonly T[]
  /** Plural, lower case, for NoMatches: "profile fields". */
  noun: string
  /** What a row is called in its menu's name and its delete confirm. */
  name: (row: T) => string
  search?: { placeholder: string; text: (row: T) => string }
  /** The page's filters, after the search. The caller narrows `rows` itself and says whether one is set. */
  filters?: { controls: ReactNode; set: boolean; clear: () => void }
  columns: AdminColumn<T>[]
  /** The ⋯ menu. A row with no items gets no menu. */
  menu?: (row: T) => MenuItem[]
  onMenu?: (row: T, id: string) => void
  /** The menu's items as icon buttons in the row, no ⋯ (All devices, owner, 17 Dec 2026: "show the options directly"). */
  inlineMenu?: boolean
  /** The page's one orange button, on the bar and in the empty state. */
  add?: { label: string; icon?: LucideIcon; run: () => void }
  /** Controls on the bar's right before the add button (a secondary action, a counter). */
  barRight?: ReactNode
  empty: { icon: LucideIcon; title: string; blurb?: string; art?: ReactNode }
  /** Between the bar and the table: tabs, a callout. */
  above?: ReactNode
  /** Row height for paging (px). */
  rowHeight?: number
  /** Dialogs and sliders the page opens. */
  children?: ReactNode
  /** Extra class on the page, for the page's own rules. */
  className?: string
  /** Replaces the head (a page with tabs above its list draws its own). */
  head?: ReactNode
  /** Drawn inside another page (the Proposed Settings page), whose save bar holds the one orange button: the add
      button is secondary. */
  embedded?: boolean
}

export function AdminList<T extends { id: string }>(props: AdminListProps<T>) {
  const { table, title, caption, docs, rows, noun, search, filters, columns, menu, onMenu, add, barRight, empty, above, children } = props
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)
  const defs = useMemo<ColumnDef[]>(
    () => columns.map((c, i) => ({ id: c.id, label: c.label, locked: i === 0, ...(c.extra ? { on: false } : {}) })),
    [columns],
  )
  const cols = useColumns(`admin-${table}`, defs)

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const kept = search && needle ? rows.filter((r) => search.text(r).toLowerCase().includes(needle)) : [...rows]
    const by = sort && columns.find((c) => c.id === sort.key)?.sort
    return by && sort ? kept.sort((a, b) => by(a, b) * sort.dir) : kept
  }, [rows, q, search, sort, columns])

  const paged = usePagedList(shown, { rowHeight: props.rowHeight ?? 52, resetKey: [q, sort, filters?.set] })
  const addButton = add && (
    <Button variant={props.embedded ? 'secondary' : 'brand'} icon={add.icon ?? Plus} onClick={add.run}>
      {add.label}
    </Button>
  )
  const narrowed = q.trim() !== '' || !!filters?.set

  return (
    <div className={`bpage badm ${props.className ?? ''}`}>
      {props.head ?? <PageHead title={title} caption={caption} docs={docs} />}

      {rows.length === 0 && !narrowed ? (
        <>
          {above}
          <EmptyState art={empty.art} icon={empty.icon} title={empty.title} blurb={empty.blurb} action={addButton} />
        </>
      ) : (
        <>
          <PageBar
            left={
              <>
                {search && <SearchBox value={q} onChange={setQ} placeholder={search.placeholder} label={search.placeholder} />}
                {filters?.controls}
              </>
            }
            right={
              <>
                {barRight}
                {MANAGE_COLUMNS && columns.length > 2 && <ManageColumns columns={cols} />}
                {addButton}
              </>
            }
          />
          {above}
          {shown.length === 0 ? (
            <NoMatches
              noun={noun}
              query={q}
              filtered={!!filters?.set}
              onClear={() => {
                setQ('')
                filters?.clear()
              }}
            />
          ) : (
            <div className="btable-wrap">
              <div className="btable__scroll">
                <table className="btable">
                  <thead>
                    <tr>
                      {columns
                        .filter((c, i) => i === 0 || cols.shown(c.id))
                        .map((c) =>
                          c.sort ? (
                            <SortHead key={c.id} label={c.label} on={sort?.key === c.id} dir={sort?.dir ?? 1} onSort={(dir) => setSort({ key: c.id, dir })} />
                          ) : (
                            <th key={c.id} scope="col">
                              {c.label}
                            </th>
                          ),
                        )}
                      {menu && (
                        <th scope="col" className="btable__actions btable__col-actions">
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody ref={paged.listRef}>
                    {paged.pageRows.map((r) => {
                      const items = menu?.(r) ?? []
                      return (
                        <tr key={r.id}>
                          {columns
                            .filter((c, i) => i === 0 || cols.shown(c.id))
                            .map((c) => (
                              <td key={c.id} className={c.muted ? 'u-muted' : undefined}>
                                {c.cell(r)}
                              </td>
                            ))}
                          {menu && (
                            <td className="btable__actions">
                              {items.length > 0 &&
                          (props.inlineMenu ? (
                            <span className="btable__inline-acts">
                              {items.map((m) => (
                                <IconButton key={m.id} icon={m.icon ?? MoreVertical} size="sm" tone={m.danger ? 'danger' : 'ghost'} label={`${m.label}: ${props.name(r)}`} onClick={() => onMenu?.(r, m.id)} />
                              ))}
                            </span>
                          ) : (
                            <RowMenu label={`Actions for ${props.name(r)}`} items={items} onSelect={(id) => onMenu?.(r, id)} />
                          ))}
                            </td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {PAGINATION && <ListPager {...paged.pager} label={`${title} pages`} alone={false} />}
            </div>
          )}
          {!PAGINATION && shown.length > 0 && <ListPager {...paged.pager} label={`${title} pages`} />}
        </>
      )}
      {children}
    </div>
  )
}

/* A sortable column head, the User list's: the whole cell presses it, and the arrow says which way. */
function SortHead({ label, on, dir, onSort }: { label: string; on: boolean; dir: 1 | -1; onSort: (dir: 1 | -1) => void }) {
  return (
    <th className={on ? 'is-sorted' : ''} scope="col" aria-sort={on ? (dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={`btable__sort ${on ? 'is-on' : ''}`} onClick={() => onSort(on && dir === 1 ? -1 : 1)}>
        {label}
        <span aria-hidden>{on ? (dir === 1 ? '↑' : '↓') : '↕'}</span>
      </button>
    </th>
  )
}

