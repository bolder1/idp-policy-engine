import { useMemo, useState } from 'react'

import { HELD, PlayContext } from '../brand/screens/testing/player/play-state'
import { LookContext, type Look } from '../brand/screens/testing/player/look'
import { SignInPlayer } from '../brand/screens/testing/player/SignInPlayer'
import { Stage } from '../brand/screens/testing/player/Stage'
import { APP, PERSON, catalogue, edges, type Frame, type FrameGroup } from './catalogue'
import { useReview, type Mark } from './review'

/* -----------------------------------------------------------------------------
   The sign-in preview's scenes, one page, for polishing before anything
   changes in the console (owner, 10 Dec 2026: "create a separate localhost
   file where we can go through all the scenes one by one… then implement
   everything over here at once").

   Frames: every distinct picture the preview draws, frozen, today's beside
   the new. Films: any of the 665 sign-ins played end to end. Edge cases: the
   same films with their inputs pushed to the limit. Each frame takes a mark
   and a note, kept in this browser, and the notes copy out in one go.
   -------------------------------------------------------------------------- */

type Tab = 'frames' | 'films' | 'edges'
type Show = Look | 'both'

const GROUPS: FrameGroup[] = ['Browser pages', 'Phone', 'Hardware', 'Mail and sheets', 'Ends']

export function ScenesApp() {
  const [tab, setTab] = useState<Tab>('frames')
  const [show, setShow] = useState<Show>('both')
  const { films, frames } = catalogue()
  return (
    <div className="scn">
      <header className="scn__head">
        <div className="scn__title">
          <h1>Sign-in preview scenes</h1>
          <p>
            {frames.length} frames make up {films.length} sign-ins. Review each frame, then check it in motion under Films.
          </p>
        </div>
        <div className="scn__tools">
          <Segmented<Tab>
            label="View"
            value={tab}
            onChange={setTab}
            options={[
              ['frames', 'Frames'],
              ['films', 'Films'],
              ['edges', 'Edge cases'],
            ]}
          />
          <Segmented<Show>
            label="Look"
            value={show}
            onChange={setShow}
            options={[
              ['today', 'Today'],
              ['new', 'New'],
              ['both', 'Side by side'],
            ]}
          />
        </div>
      </header>
      {tab === 'frames' && <Frames frames={frames} show={show} />}
      {tab === 'films' && <Films show={show} />}
      {tab === 'edges' && <Edges show={show} />}
    </div>
  )
}

function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="scn__seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={`scn__segbtn${value === v ? ' is-on' : ''}`} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

const looksOf = (show: Show): Look[] => (show === 'both' ? ['today', 'new'] : [show])

/* --- Frames ------------------------------------------------------------------------------------- */

function Frames({ frames, show }: { frames: Frame[]; show: Show }) {
  const review = useReview()
  const [group, setGroup] = useState<FrameGroup | 'All'>('All')
  const shown = group === 'All' ? frames : frames.filter((f) => f.group === group)
  const done = frames.filter((f) => review.marks[f.id]?.mark === 'approved').length
  return (
    <>
      <div className="scn__bar">
        <Segmented<FrameGroup | 'All'> label="Group" value={group} onChange={setGroup} options={[['All', 'All'], ...GROUPS.map((g) => [g, g] as [FrameGroup, string])]} />
        <span className="scn__count">{`${done} of ${frames.length} approved`}</span>
        <button type="button" className="scn__btn" onClick={() => review.copy(frames)}>
          {review.copied ? 'Copied' : 'Copy notes'}
        </button>
      </div>
      <ol className={`scn__frames${show === 'both' ? ' is-pairs' : ''}`}>
        {shown.map((f) => (
          <li key={f.id} className="scn__frame" id={`frame-${slug(f.id)}`}>
            <div className="scn__framehead">
              <span className="scn__num">{frames.indexOf(f) + 1}</span>
              <span className="scn__frametitle">
                <b>{f.title}</b>
                <span>{`${f.group} · in ${f.used} ${f.used === 1 ? 'sign-in' : 'sign-ins'}`}</span>
              </span>
              <MarkPick value={review.marks[f.id]?.mark ?? null} onChange={(m) => review.set(f.id, { mark: m })} />
            </div>
            <div className="scn__pair">
              {looksOf(show).map((look) => (
                <figure key={look} className="scn__fig">
                  {show === 'both' && <figcaption>{look === 'today' ? 'Today' : 'New'}</figcaption>}
                  <Still frame={f} look={look} />
                </figure>
              ))}
            </div>
            <textarea
              className="scn__note"
              placeholder="Note for this frame"
              value={review.marks[f.id]?.note ?? ''}
              onChange={(e) => review.set(f.id, { note: e.target.value })}
              rows={2}
            />
          </li>
        ))}
      </ol>
    </>
  )
}

const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, '-').toLowerCase()

function MarkPick({ value, onChange }: { value: Mark | null; onChange: (m: Mark | null) => void }) {
  return (
    <div className="scn__marks" role="radiogroup" aria-label="Review">
      {(
        [
          ['approved', 'Approved'],
          ['work', 'Needs work'],
        ] as [Mark, string][]
      ).map(([m, text]) => (
        <button key={m} type="button" role="radio" aria-checked={value === m} className={`scn__mark is-${m}${value === m ? ' is-on' : ''}`} onClick={() => onChange(value === m ? null : m)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/** One frame, frozen: the stage as the player draws it, with nothing playing. */
function Still({ frame, look }: { frame: Frame; look: Look }) {
  return (
    <LookContext.Provider value={look}>
      <div className="tplay">
        <PlayContext.Provider value={HELD}>
          <div className="tplay__stage" role="img" aria-label={frame.title}>
            <Stage appId={APP.id} appName={APP.name} person={PERSON} scene={frame.scene} pageKey={`${frame.id}:${look}`} />
          </div>
        </PlayContext.Provider>
      </div>
    </LookContext.Provider>
  )
}

/* --- Films -------------------------------------------------------------------------------------- */

function Films({ show }: { show: Show }) {
  const { films } = catalogue()
  const [q, setQ] = useState('')
  const [decision, setDecision] = useState<'all' | '1fa' | '2fa' | 'deny'>('all')
  const [at, setAt] = useState(films.find((f) => f.key === '2fa/password/mo-push')?.key ?? films[0].key)
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return films.filter((f) => (decision === 'all' || f.decision === decision) && words.every((w) => f.words.includes(w)))
  }, [films, q, decision])
  const film = films.find((f) => f.key === at) ?? list[0]
  return (
    <div className="scn__films">
      <aside className="scn__filmlist">
        <input className="scn__search" type="search" placeholder="Search: push, sms, passkey, remember…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search sign-ins" />
        <Segmented<'all' | '1fa' | '2fa' | 'deny'>
          label="Decision"
          value={decision}
          onChange={setDecision}
          options={[
            ['all', 'All'],
            ['1fa', 'One factor'],
            ['2fa', 'Two factors'],
            ['deny', 'Deny'],
          ]}
        />
        <span className="scn__count">{`${list.length} sign-ins`}</span>
        <ul className="scn__filmrows">
          {list.slice(0, 300).map((f) => (
            <li key={f.key}>
              <button type="button" className={`scn__filmrow${f.key === film?.key ? ' is-on' : ''}`} onClick={() => setAt(f.key)}>
                <b>{f.label}</b>
                <span>{f.key}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className="scn__filmview">
        {film && (
          <>
            <h2>{film.label}</h2>
            <div className={`scn__pair${show === 'both' ? ' is-stack' : ''}`}>
              {looksOf(show).map((look) => (
                <figure key={`${film.key}:${look}`} className="scn__fig">
                  {show === 'both' && <figcaption>{look === 'today' ? 'Today' : 'New'}</figcaption>}
                  <LookContext.Provider value={look}>
                    <SignInPlayer screens={film.screens} appId={APP.id} appName={APP.name} />
                  </LookContext.Provider>
                </figure>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}

/* --- Edge cases ------------------------------------------------------------------------------- */

function Edges({ show }: { show: Show }) {
  return (
    <ol className="scn__edges">
      {edges().map((e) => (
        <li key={e.key} className="scn__frame">
          <div className="scn__framehead">
            <span className="scn__frametitle">
              <b>{e.title}</b>
              <span>{e.key}</span>
            </span>
          </div>
          <div className="scn__pair">
            {looksOf(show).map((look) => (
              <figure key={look} className="scn__fig">
                {show === 'both' && <figcaption>{look === 'today' ? 'Today' : 'New'}</figcaption>}
                <LookContext.Provider value={look}>
                  <SignInPlayer screens={e.screens} appId={APP.id} appName={e.appName} />
                </LookContext.Provider>
              </figure>
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
}
