import { CheckCheck } from 'lucide-react'
import { useMemo, useRef, useState, type JSX } from 'react'

import type { Zone } from '../../../data'
import { Badge, Button } from '../../../kit'
import { isNoPolicy } from '../../../no-global-default'
import { useBrand } from '../../../store'
import { devicePreset } from '../../testing/device-presets'
import { CUSTOM_DEVICE } from '../../testing/sign-in-fields'
import { ORIGIN_PRESETS, factsOf, type SignInForm } from '../../testing/sign-in-form'
import { placeOfSignIn } from '../../zone-match'
import { useWhatIfDeps } from '../layouts/assistant/what-if'
import { WhoList } from '../WhoList'
import { whoGetsIn, whoGroupsOf } from '../who-gets-in'
import { AnswerStrip } from './AnswerStrip'
import type { PhaseViewProps } from './types'
import './everyone.css'

/* -----------------------------------------------------------------------------
   Everyone (spec 5 Dec, 4.4; phase 3, All in): every person in the tenant signs in to the ran sign-in's application
   with its facts, the person swapped (who-gets-in.ts `whoGetsIn(…, facts)`), so everyone is checked from the same
   place and device:

     [Allow with 2FA]  Kavya Menon → HRMS · HRMS access from corporate offices · Rule 1        (answer strip)
     Everyone on HRMS                                                        [Mark as reviewed]
     Office network · no device
     [Allow with 2FA]   (Kavya Menon) (Priya Sharma) …
     Not covered        (Arun Patel) …

   The groups stack one under another (WhoList), so Allow and Deny never sit side by side. A person pressed is put in
   the form with Run focused; nothing runs. "Mark as reviewed" records a review of the policy that answered; it is the
   orange button only while the form is shut, since the form's Run is the orange one while it is open. Hidden for No
   policy. The facts line is nouns only, as an example sign-in's card says its facts: never an address or a score.
   -------------------------------------------------------------------------- */

const MARK = 'Mark as reviewed'
const MARKED = 'Marked as reviewed'
const REVIEWED = 'Reviewed'
const NO_DEVICE = 'no device'

/* A ruler point's own city name, "30 km from Pune": only the range's name is said. */
const RULER_CITY = /^\d+(?:\.\d+)? km from (.+)$/

/* Where the sign-in comes from, in the form's words: the origin chip's label, the range a distance is measured
   from, or the place by name (as check-cases.ts says a case's facts). */
function whereWord(form: SignInForm, zones: readonly Zone[]): string | null {
  const origin = ORIGIN_PRESETS.find((o) => o.id === form.origin)
  if (origin) return origin.label
  const place = form.place
  if (place.kind === 'distance') {
    const range = zones.find((z) => z.id === place.zoneId)?.location.ranges[place.rangeIndex]
    if (range?.label) return range.label
  }
  const at = placeOfSignIn(factsOf(form, zones).facts)
  const name = at ? (at.city ?? at.state ?? at.country) : null
  if (!name) return null
  return RULER_CITY.exec(name)?.[1] ?? name
}

/** "Office network · no device": where the sign-in comes from, then its device, or that it states none. With no
 *  place either, "No device" starts the line, so it starts with a capital (sentence case). */
function factsWords(form: SignInForm, zones: readonly Zone[]): string {
  const d = form.device
  const where = whereWord(form, zones)
  const none = where ? NO_DEVICE : NO_DEVICE.charAt(0).toUpperCase() + NO_DEVICE.slice(1)
  const device = d.kind === 'preset' ? devicePreset(d.id).label : d.kind === 'custom' ? CUSTOM_DEVICE : none
  return [where, device].filter((w): w is string => !!w).join(' · ')
}

export default function EveryoneView(p: PhaseViewProps): JSX.Element {
  const { plan, form, extras, reduced } = p
  const deps = useWhatIfDeps(p.policies)
  const { showToast } = useBrand()
  const appId = form.appId

  /* The ran sign-in's facts; whoGetsIn puts each person and the application in them. */
  const facts = useMemo(() => factsOf(form, deps.zones).facts, [form, deps.zones])
  const groups = useMemo(
    () => (appId ? whoGroupsOf(whoGetsIn(deps.policies, appId, deps.users, deps.env, facts)) : []),
    [appId, deps.policies, deps.users, deps.env, facts],
  )
  const line = useMemo(() => factsWords(form, deps.zones), [form, deps.zones])
  const appName = plan.appName || deps.apps.find((a) => a.id === appId)?.name || ''

  /* The review is of the policy that answered the run; No policy has none to review. */
  const policyId = plan.outcome.policyId
  const onMark = extras.onMarkReviewed
  const review = onMark && policyId && !isNoPolicy(policyId) ? { policyId, onMark } : null
  const [marked, setMarked] = useState<string | null>(null)
  const reviewed = review !== null && (marked === review.policyId || extras.reviewedAt(review.policyId) !== null)
  const title = useRef<HTMLHeadingElement>(null)
  const mark = () => {
    if (!review) return
    review.onMark(review.policyId)
    setMarked(review.policyId)
    showToast(MARKED)
    /* The button gives way to the badge: focus goes to the view's title rather than to nothing. */
    title.current?.focus()
  }

  return (
    <div className="chk-every">
      <div className="chk-every__page">
        <AnswerStrip plan={plan} />
        <header className="chk-every__head">
          <h2 ref={title} tabIndex={-1} className="chk-every__title">
            {appName ? `Everyone on ${appName}` : 'Everyone'}
          </h2>
          {review &&
            (reviewed ? (
              <Badge className="chk-every__end">{REVIEWED}</Badge>
            ) : (
              <span className="chk-every__end">
                <Button variant={extras.panelOpen ? 'secondary' : 'brand'} icon={CheckCheck} onClick={mark}>
                  {MARK}
                </Button>
              </span>
            ))}
          {line && <p className="chk-every__facts">{line}</p>}
        </header>
        <WhoList key={p.runKey} groups={groups} onCheck={extras.onCheckPerson} reduced={reduced} />
      </div>
    </div>
  )
}
