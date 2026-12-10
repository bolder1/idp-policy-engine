import { combinations, PERSON, type Combination } from '../brand/screens/testing/player/combinations'
import { scriptOf, type Scene, type Script } from '../brand/screens/testing/player/script'
import type { SignInScreens } from '../brand/screens/testing/screens-of'

/* -----------------------------------------------------------------------------
   Everything the sign-in preview can draw, for the scenes page: every film the
   player can be handed (combinations.ts walks them all), and the distinct
   frames those films are made of — a browser page, what is held up in front of
   it, the mail and the sheet over it. 665 films draw 36 frames, so the frames
   are what gets polished, and the films are how a polished frame is checked in
   motion.
   -------------------------------------------------------------------------- */

export const APP = { id: 'hrms', name: 'HRMS' }

export interface Film {
  key: string
  screens: SignInScreens
  script: Script
  /** "Password · Google Authenticator · Signed in". */
  label: string
  decision: string
  /** The words the filters search: the steps, the method names. */
  words: string
}

export interface Frame {
  /** "code + phone:sms + toast". */
  id: string
  title: string
  group: FrameGroup
  scene: Scene
  /** The film it was first found in, and where in it. */
  film: string
  beat: number
  /** How many films draw it. */
  used: number
}

export type FrameGroup = 'Browser pages' | 'Phone' | 'Hardware' | 'Mail and sheets' | 'Ends'

const sigOf = (s: Scene) => {
  const d = s.device
  const dev = d ? (d.kind === 'phone' ? `phone:${d.screen.kind}${d.screen.kind === 'push' ? `:${d.screen.phase}` : ''}` : d.kind) : ''
  return [s.page.kind, dev, s.toast ? 'toast' : '', s.sheet?.kind ?? ''].filter(Boolean).join(' + ')
}

const PAGE: Record<string, string> = {
  identify: 'Username',
  password: 'Password',
  'passkey-start': 'Passkey start',
  code: 'Enter a code',
  wait: 'Waiting',
  qr: 'QR code',
  questions: 'Security questions',
  grid: 'Grid pattern',
  'key-otp': 'Security key code',
  continue: 'Continue',
  unavailable: 'Method not available',
  'signed-in': 'Signed in',
  denied: 'Denied',
}
const DEVICE: Record<string, string> = {
  'phone:sms': 'text message',
  'phone:call': 'phone call',
  'phone:authenticator': 'authenticator app',
  'phone:push:notice': 'push on the lock screen',
  'phone:push:ask': 'push to approve',
  'phone:push:biometric': 'push, Face ID',
  'phone:push:approved': 'push approved',
  'phone:scan': 'phone camera',
  token: 'hardware token',
  key: 'security key',
  card: 'smart card',
  reader: 'fingerprint reader',
}

function titleOf(sig: string): string {
  const [page, ...rest] = sig.split(' + ')
  const parts = rest.map((r) => DEVICE[r] ?? (r === 'toast' ? 'mail' : r === 'passkey' ? 'passkey sheet' : r === 'certificate' ? 'certificate sheet' : r))
  return [PAGE[page] ?? page, ...parts].join(', ')
}

function groupOf(s: Scene): FrameGroup {
  if (s.page.kind === 'signed-in' || s.page.kind === 'denied' || s.page.kind === 'unavailable') return 'Ends'
  if (s.device?.kind === 'phone') return 'Phone'
  if (s.device) return 'Hardware'
  if (s.toast || s.sheet) return 'Mail and sheets'
  return 'Browser pages'
}

const GROUP_ORDER: FrameGroup[] = ['Browser pages', 'Phone', 'Hardware', 'Mail and sheets', 'Ends']

function filmOf(c: Combination): Film {
  const script = scriptOf(c.screens, { appName: APP.name, person: c.screens.person ?? null })
  return { key: c.key, screens: c.screens, script, label: script.chips.join(' · '), decision: c.screens.decision, words: `${c.key} ${script.chips.join(' ')}`.toLowerCase() }
}

let cache: { films: Film[]; frames: Frame[] } | null = null

export function catalogue(): { films: Film[]; frames: Frame[] } {
  if (cache) return cache
  const films = combinations().map(filmOf)
  const frames = new Map<string, Frame>()
  for (const f of films) {
    f.script.beats.forEach((b, i) => {
      const id = sigOf(b.scene)
      if (frames.has(id)) return
      frames.set(id, { id, title: titleOf(id), group: groupOf(b.scene), scene: b.scene, film: f.key, beat: i, used: 1 })
    })
  }
  /* "used" counts a film once, not once per beat. */
  for (const fr of frames.values()) fr.used = films.filter((f) => f.script.beats.some((b) => sigOf(b.scene) === fr.id)).length
  const sorted = [...frames.values()].sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.title.localeCompare(b.title))
  cache = { films, frames: sorted }
  return cache
}

/* --- Edge cases: the same films, with the inputs pushed to their limits ------------------------- */

export interface Edge {
  key: string
  title: string
  appName: string
  screens: SignInScreens
}

const LONG_PERSON = { name: 'Alexandra Konstantinopoulou-Whitfield', email: 'alexandra.konstantinopoulou-whitfield@finance-operations.example.com' }

export function edges(): Edge[] {
  const { films } = catalogue()
  const pick = (key: string) => films.find((f) => f.key === key)?.screens
  const base = pick('2fa/password/mo-push') ?? films[0].screens
  const sms = pick('2fa/password/otp-sms') ?? base
  const out: Edge[] = [
    { key: 'long-app', title: 'A long application name', appName: 'Global Human Resources Management System (EMEA)', screens: base },
    { key: 'long-person', title: 'A long name and email', appName: APP.name, screens: { ...sms, person: LONG_PERSON } },
    { key: 'remember', title: 'Remember this device ticked', appName: APP.name, screens: pick('2fa/password/otp-sms/remember') ?? sms },
    { key: 'no-person', title: 'No person chosen', appName: APP.name, screens: { ...sms, person: undefined } },
  ]
  for (const key of ['deny/verbatim', 'deny/longest', '2fa/password/unavailable', '2fa/password/new-method:none']) {
    const s = pick(key)
    if (s) out.push({ key, title: key === 'deny/longest' ? 'The longest deny message' : key === 'deny/verbatim' ? 'A deny message' : key.endsWith('unavailable') ? 'A method nobody can be offered' : 'A method the catalogue does not know', appName: APP.name, screens: s })
  }
  return out
}

export { PERSON }
