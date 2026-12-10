import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CircleHelp, LayoutGrid, Store, Trash2 } from 'lucide-react'
import { Button, Chip, IconButton, RowMenu } from '../kit'
import { shows } from '../rollout'
import { ComposedArt } from './composed-art'
import { allCells, fromSpecs } from './layout'
import { LayoutArt } from './layout-art'
import { FullPreview, LayoutPreview } from './LayoutPreview'
import { Market } from './Market'
import { MiniRows } from './mini'
import { NEEDS, ROLES, WIDGETS, roleOf, type DashTemplate, type LayoutRole, type TemplateNeed } from './model'
import { LayoutPicture } from './pictures-live'
import { USE_CASES, USE_CASE_SHELVES, XECURIFY_TEMPLATES } from './templates'
import type { ThemeId } from './themes'
import { withoutWithheld } from './withheld'

/* Layouts by use case, each with its own picture and a preview before it is used (rollout.ts dashboardUseCases). */
const USE = shows('dashboardUseCases')
/* The preview on the whole window, the board at its own size (rollout.ts layoutPreviewFull). */
const FULL = USE && shows('layoutPreviewFull')
/* A card's picture is an illustration of the layout's job, not its first screen scaled down (rollout.ts layoutArt). */
const ART = USE && shows('layoutArt')
/* The picture is the layout's two main widgets, real, on its skeleton (rollout.ts layoutBoardArt). */
const BOARD_ART = ART && shows('layoutBoardArt')

/* -----------------------------------------------------------------------------
   Layouts: where a dashboard starts, as a gallery like the template store
   (owner, 19 Nov 2026: "the list can easily be like a layout gallery, or
   maybe a marketplace kind of thing"; Market.tsx).

   Each card is a layout in miniature, every widget in its place and size,
   that builds itself tile by tile when pointed at, as using it does. Its need
   is in the corner tab, and its one button uses it. It opens three ways:
   · first    the first visit: a layout, or Not now to keep Overview.
   · new      the plus beside the tabs: Create dashboard adds one.
   · layout   the board's actions in Customize: Use this layout replaces this dashboard's.
   -------------------------------------------------------------------------- */

export type GalleryMode = 'first' | 'new' | 'layout'

/* 22 Nov audit (rollout.ts dashboardPolish): the first visit's Not now said twice, once as the header's close (its
   label) and once floating on the chip row. The header's close is the one that stays. */
const POLISH = shows('dashboardPolish')

const WORDS: Record<GalleryMode, { title: string; by: string; go: string; close: string }> = {
  first: { title: 'Choose a starting point', by: 'Every layout can be changed afterwards', go: 'Use this layout', close: 'Not now' },
  new: { title: 'New dashboard', by: 'Start from a layout, or from nothing', go: 'Create dashboard', close: 'Close' },
  layout: { title: 'Layouts', by: 'Replaces this dashboard’s widgets', go: 'Use this layout', close: 'Close' },
}

/** A need's colour, from the template store's set (create.css `.bgcard.is-cat-*`). */
const HUE: Record<TemplateNeed, string> = { security: 'risk', operations: 'device', policies: 'quick', compliance: 'compliance', people: 'reuse', start: 'neutral' }

/** A role's colour on Design, from the same set. */
const ROLE_HUE: Record<LayoutRole, string> = { any: 'neutral', security: 'risk', helpdesk: 'device', it: 'reuse', policy: 'quick', audit: 'compliance' }

/* The gallery's sections: who a layout is for on Design (model.ts ROLES), its need elsewhere. */
const SECTIONS: { value: TemplateNeed | LayoutRole; label: string }[] = USE ? USE_CASE_SHELVES : POLISH ? ROLES : NEEDS
const sectionOf = (t: DashTemplate): TemplateNeed | LayoutRole => (USE ? t.need : POLISH ? roleOf(t) : t.need)
const hueOf = (t: DashTemplate): string => (t.own ? 'neutral' : USE ? HUE[t.need] : POLISH ? ROLE_HUE[roleOf(t)] : HUE[t.need])
/** The gallery's layouts: by use case on Design. */
const LAYOUTS = USE ? USE_CASES : XECURIFY_TEMPLATES


type Shelf = TemplateNeed | LayoutRole | 'all' | 'own'

export function Gallery({
  mode,
  own,
  onUse,
  onClose,
  onRemoveOwn,
  theme,
}: {
  mode: GalleryMode | null
  own: DashTemplate[]
  onUse: (t: DashTemplate) => void
  onClose: () => void
  onRemoveOwn: (t: DashTemplate) => void
  /** The board's theme, so the pictures and the preview are in the board's colours. */
  theme?: ThemeId
}) {
  const [q, setQ] = useState('')
  const [shelf, setShelf] = useState<Shelf>('all')
  /* The layout open in the preview (dashboardUseCases); a closed gallery opens on the list again. */
  const [preview, setPreview] = useState<DashTemplate | null>(null)
  useEffect(() => {
    if (mode === null) setPreview(null)
  }, [mode])
  const all = useMemo(() => [...own, ...LAYOUTS], [own])
  /* What each layout holds, for the search: its widgets' names as well as its own words. */
  const said = useMemo(() => new Map(all.map((t) => [t.id, `${t.name} ${t.blurb} ${allCells(fromSpecs(t.rows)).map((x) => WIDGETS[x.widget].name).join(' ')}`.toLowerCase()])), [all])
  const words = q.trim().toLowerCase()
  const shown = all.filter((t) => (shelf === 'all' || (shelf === 'own' ? t.own : !t.own && sectionOf(t) === shelf)) && (!words || (said.get(t.id) ?? '').includes(words)))
  const shelves: { value: Shelf; label: string }[] = [{ value: 'all', label: 'All layouts' }, ...SECTIONS, ...(own.length ? [{ value: 'own' as const, label: 'Yours' }] : [])]
  /* The words it opened with, kept while it closes. */
  const last = useRef<GalleryMode>('layout')
  if (mode) last.current = mode
  const w = WORDS[mode ?? last.current]
  /* The preview inside the popup; on the whole window (FULL) the popup keeps its list under it. */
  const inside = USE && !FULL && preview

  return (
    <>
    <Market
      open={mode !== null}
      title={w.title}
      by={w.by}
      icon={Store}
      query={q}
      onQuery={setQ}
      placeholder="Search layouts"
      closeLabel={w.close}
      onClose={onClose}
      onBack={() => setPreview(null)}
      covered={FULL && !!preview}
      detail={
        inside ? (
          <div className="bdetail__head">
            <IconButton icon={ArrowLeft} label="Back to layouts" onClick={() => setPreview(null)} />
            <div className="bdetail__words">
              <div className="bdetail__titlerow">
                <h3 className="bdetail__name">{preview.name}</h3>
              </div>
              <p className="bdetail__sub">{preview.blurb}</p>
            </div>
          </div>
        ) : undefined
      }
    >
      {inside ? (
        <section className={`bdetail bdash-ldetail is-cat-${hueOf(preview)}`} aria-label={preview.name}>
          {preview.answers && preview.answers.length > 0 && (
            <ul className="bdash-answers" aria-label="What it answers">
              {preview.answers.map((a) => (
                <li key={a}>
                  <CircleHelp size={15} strokeWidth={1.9} aria-hidden />
                  {a}
                </li>
              ))}
            </ul>
          )}
          <div className="bdetail__canvas">
            <LayoutPreview t={preview} theme={theme} />
          </div>
          <footer className="bdetail__foot">
            <p className="bdetail__footnote">{w.by}</p>
            <Button variant="brand" onClick={() => onUse(preview)}>
              {w.go}
            </Button>
          </footer>
        </section>
      ) : (
      <>
      <div className="bdash-market__top">
        <div className="bmarket__chips" role="group" aria-label={POLISH ? 'Layouts by who they are for' : 'Layouts by need'}>
          {shelves.map((s) => (
            <Chip key={s.value} active={shelf === s.value} onClick={() => setShelf(s.value)}>
              {s.label}
            </Chip>
          ))}
        </div>
        {mode === 'first' && !POLISH && (
          <Button variant="ghost" onClick={onClose}>
            Not now
          </Button>
        )}
      </div>
      <div className="bgal__grid">
        {shown.map((t) =>
          USE ? (
            <UseCaseCard key={t.id} t={t} theme={theme} onPreview={setPreview} onRemove={t.own ? onRemoveOwn : undefined} />
          ) : (
            <LayoutCard key={t.id} t={t} go={w.go} onUse={onUse} onRemove={t.own ? onRemoveOwn : undefined} />
          ),
        )}
      </div>
      {shown.length === 0 && <p className="bdash-market__none">No layout matches “{q.trim()}”</p>}
      </>
      )}
    </Market>
    {FULL && (
      <FullPreview t={preview} hue={preview ? hueOf(preview) : 'neutral'} theme={theme} go={w.go} by={(mode ?? last.current) === 'new' ? '' : w.by} onBack={() => setPreview(null)} onUse={onUse} />
    )}
    </>
  )
}

function LayoutCard({ t, go, onUse, onRemove }: { t: DashTemplate; go: string; onUse: (t: DashTemplate) => void; onRemove?: (t: DashTemplate) => void }) {
  const need = t.own ? 'Yours' : (SECTIONS.find((n) => n.value === sectionOf(t))?.label ?? '')
  return (
    <article className={`bgcard bdash-lcard is-cat-${hueOf(t)}`}>
      <span className="bgcard__cat">{need}</span>
      <div className="bgcard__in">
        <div className="bgcard__canvas is-picture">
          <span className="bgviz bdash-lpic">
            <MiniRows rows={t.rows} scale={0.06} max={128} />
          </span>
        </div>
        <div className="bgcard__body">
          <div className="bgcard__head">
            <h3 className="bgcard__h" title={t.name}>
              {t.name}
            </h3>
            {onRemove && <RowMenu label={`More for ${t.name}`} items={[{ id: 'remove', label: 'Remove layout', icon: Trash2, danger: true }]} onSelect={() => onRemove(t)} />}
          </div>
          <p className="bgcard__sub">{t.blurb}</p>
          <div className="bgcard__go">
            <button type="button" className="bgcard__cta" aria-label={`${go}: ${t.name}`} onClick={() => onUse(t)}>
              {go}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

/* A use case's card (dashboardUseCases): its picture is the layout's first screen with its own widgets, and its one
   button opens the preview, as a template's card in the store does. With layoutArt the picture is the layout's own
   illustration (layout-art.tsx), which plays once while the card is pointed at or has focus, then holds. */
function UseCaseCard({ t, theme, onPreview, onRemove }: { t: DashTemplate; theme?: ThemeId; onPreview: (t: DashTemplate) => void; onRemove?: (t: DashTemplate) => void }) {
  const need = t.own ? 'Yours' : (SECTIONS.find((n) => n.value === sectionOf(t))?.label ?? '')
  const rows = useMemo(() => withoutWithheld(fromSpecs(t.rows)), [t])
  const [hot, setHot] = useState(false)
  return (
    <article
      className={`bgcard bdash-lcard is-cat-${hueOf(t)}${ART ? ' is-art' : ''}`}
      onPointerEnter={ART ? () => setHot(true) : undefined}
      onPointerLeave={ART ? () => setHot(false) : undefined}
      onFocus={ART ? () => setHot(true) : undefined}
      onBlur={ART ? (e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHot(false) : undefined}
    >
      <span className="bgcard__cat">{need}</span>
      <div className="bgcard__in">
        {ART ? (
          <div className="bgcard__canvas is-picture">
            {BOARD_ART ? <ComposedArt id={t.own ? 'own' : t.id} rows={rows} name={t.name} theme={theme} hot={hot} /> : <LayoutArt id={t.own ? 'own' : t.id} hot={hot} />}
          </div>
        ) : (
        <div className="bgcard__canvas is-live">
          {rows.length > 0 ? (
            <LayoutPicture rows={rows} theme={theme} />
          ) : (
            <span className="wlive__blank" aria-hidden>
              <LayoutGrid size={26} strokeWidth={1.5} />
            </span>
          )}
        </div>
        )}
        <div className="bgcard__body">
          <div className="bgcard__head">
            <h3 className="bgcard__h" title={t.name}>
              {t.name}
            </h3>
            {onRemove && <RowMenu label={`More for ${t.name}`} items={[{ id: 'remove', label: 'Remove layout', icon: Trash2, danger: true }]} onSelect={() => onRemove(t)} />}
          </div>
          <p className="bgcard__sub">{t.blurb}</p>
          <div className="bgcard__go">
            <button type="button" className="bgcard__cta" aria-label={`Preview ${t.name}`} onClick={() => onPreview(t)}>
              Preview
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
