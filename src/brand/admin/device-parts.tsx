import { useEffect, useState } from 'react'
import { Calendar, Check, CircleArrowUp, CircleDashed, CirclePause, CirclePlay, Clock, Copy, Laptop, Monitor, Smartphone, Trash2 } from 'lucide-react'

import { Badge, Button, IconButton } from '../kit'
import { BrandMark, type Brand } from '../logos/BrandMark'
import { PlatformMark } from '../logos/PlatformMark'
import { shows } from '../rollout'
import { useBrand } from '../store'
import { designationOf, enrolledAt, liveDevices, linkStatus, seenMinutes, seenText, stateOf, usersOf, type LinkStatus, type LiveDevice } from './devices-live-seed'

/* -----------------------------------------------------------------------------
   The small parts the revamped device list and device page share (rollout `devicesLive`, Design only; owner, 14 Dec
   2026: "device name with an icon … what type of device it is … inside the icon … MAC address can be easily copied …
   OS type can have its icons … agent version can have some pills … device ID can be copied").
   -------------------------------------------------------------------------- */

const BROWSER: Record<string, Brand> = { Chrome: 'chrome', Edge: 'edge', Firefox: 'firefox', Safari: 'safari' }

/** The browser's own mark from its name ("Chrome 131"), or null for one the kit has no mark for. */
function browserBrand(d: LiveDevice): Brand | null {
  const name = (d.browser ?? '').split(' ')[0]
  return BROWSER[name] ?? null
}

/** No OS badge on the device icon: the OS has its own column (rollout `deviceMarkPlain`). */
const PLAIN_MARK: boolean = shows('deviceMarkPlain')

const PLATFORM_NAME = { windows: 'Windows', macos: 'macOS', ios: 'iOS', android: 'Android' } as const

/** What the device is, drawn: the kind of hardware (or the browser's mark) in a tile, the OS in its corner. The
    accessible name says both. */
export function DeviceMark({ device, size = 32 }: { device: LiveDevice; size?: number }) {
  const brand = device.kind === 'browser' ? browserBrand(device) : null
  const Icon = device.kind === 'phone' ? Smartphone : device.kind === 'desktop' ? Monitor : Laptop
  const kind = device.kind === 'browser' ? (device.browser ?? 'Browser') : device.kind === 'phone' ? 'Phone' : device.kind === 'desktop' ? 'Desktop' : 'Laptop'
  const glyph = Math.round(size * 0.55)
  return (
    <span className="bdx-mark" style={{ width: size, height: size }} role="img" aria-label={`${kind}, ${PLATFORM_NAME[device.platform]}`}>
      {brand ? <BrandMark brand={brand} size={glyph} /> : <Icon size={glyph} strokeWidth={1.8} aria-hidden />}
      {!PLAIN_MARK && (
        <span className="bdx-mark__os" aria-hidden>
          <PlatformMark platform={device.platform} size={Math.max(10, Math.round(size * 0.34))} />
        </span>
      )}
    </span>
  )
}

/** A value that copies: the text, and a copy button that shows on hover or focus and confirms with a tick. */
export function CopyValue({ value, label, shown, mono = true }: { value: string; label: string; shown?: string; mono?: boolean }) {
  const { showToast } = useBrand()
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = window.setTimeout(() => setDone(false), 1400)
    return () => window.clearTimeout(t)
  }, [done])
  if (!value || value === '—') return <span className="bdx-copy__none">—</span>
  const copy = () => {
    if (!navigator.clipboard) return showToast(`Couldn’t copy the ${label.toLowerCase()}`)
    navigator.clipboard.writeText(value).then(
      () => {
        setDone(true)
        showToast(`${label} copied`)
      },
      () => showToast(`Couldn’t copy the ${label.toLowerCase()}`),
    )
  }
  return (
    <span className="bdx-copy">
      <span className={mono ? 'bdx-copy__text badm__mono' : 'bdx-copy__text'} title={value}>
        {shown ?? value}
      </span>
      <button type="button" className={`bdx-copy__btn${done ? ' is-done' : ''}`} onClick={copy} aria-label={`Copy ${label.toLowerCase()}`} title={`Copy ${label.toLowerCase()}`}>
        {done ? <Check size={13} strokeWidth={2.2} aria-hidden /> : <Copy size={13} strokeWidth={2} aria-hidden />}
      </button>
    </span>
  )
}

/** A version as a pill: the latest reads plain, an older one says an update is out, none says not installed. */
export function VersionPill({ version, latest, none = 'Not installed' }: { version: string; latest: string; none?: string }) {
  /* Three states, three looks, no pills (rollout `deviceVersionV2`): current, behind, missing. */
  if (VERSION_V2) {
    if (!version)
      return (
        <span className="bdx-ver2 is-none">
          <CircleDashed size={14} strokeWidth={2} aria-hidden />
          {none}
        </span>
      )
    if (VERSION_PLAIN)
      return (
        <span className="bdx-ver2 is-latest">
          <span className="bdx-ver2__num">{version}</span>
        </span>
      )
    /* Latest: the number and a Latest tag, nothing more. Behind: the one that needs eyes, so a bigger upgrade icon,
       the number it runs now in full size, and what is out written in full under it (owner, 17 Dec 2026). */
    if (version === latest)
      return (
        <span className="bdx-ver2 is-latest">
          <span className="bdx-ver2__num">{version}</span>
          <Badge tone="positive">Latest</Badge>
        </span>
      )
    /* Round 3 (owner, 17 Dec 2026: "make this like the other one … one is enough"): the number as Latest has it, and
       one tag that says what is out. */
    if (ROUND3)
      return (
        <span className="bdx-ver2 is-latest">
          <span className="bdx-ver2__num">{version}</span>
          <Badge tone="notice">Version {latest} available</Badge>
        </span>
      )
    return (
      <span className="bdx-ver2 is-behind">
        <CircleArrowUp size={20} strokeWidth={2} aria-hidden />
        <span className="bdx-ver2__stack">
          <span className="bdx-ver2__num">{version}</span>
          <span className="bdx-ver2__note">Version {latest} available</span>
        </span>
      </span>
    )
  }
  if (!version) return <Badge tone="neutral">{none}</Badge>
  if (version === latest) return <Badge tone="positive">{version}</Badge>
  return (
    <span className="bdx-ver" title={`Version ${latest} is out`}>
      <Badge tone="notice">{version}</Badge>
      <span className="bdx-ver__note">Update available</span>
    </span>
  )
}

/** Last seen, relative, with the exact time on hover. A fresh one (under an hour) gets a quiet live mark. */
export function LastSeen({ device }: { device: LiveDevice }) {
  const min = seenMinutes(device)
  return (
    <span className={`bdx-seen${min !== null && min < 60 ? ' is-fresh' : ''}${min === null ? ' is-never' : ''}`} title={min === null ? 'Has not reported yet' : `Updated ${device.updated}`}>
      {seenText(min)}
    </span>
  )
}

/** Enrolled or pending, the console's words. */
export function DeviceStatus({ device }: { device: LiveDevice }) {
  return <Badge tone={device.enrolled ? 'positive' : 'notice'}>{device.enrolled ? 'Enrolled' : 'Pending'}</Badge>
}

/** An authenticator device's status: Pending until it enrols, then Active, Suspended or Deactivated (rollout
    `authDevicePage`). */
export function AuthStatus({ device }: { device: LiveDevice }) {
  if (!device.enrolled) return <DeviceStatus device={device} />
  const state = stateOf(device)
  return <Badge tone={state === 'active' ? 'positive' : state === 'suspended' ? 'notice' : 'neutral'}>{state === 'active' ? 'Active' : state === 'suspended' ? 'Suspended' : 'Deactivated'}</Badge>
}

/** The OS: its mark and its name, one line. */
export function OsCell({ device }: { device: LiveDevice }) {
  return (
    <span className="bdx-os">
      <PlatformMark platform={device.platform} size={14} />
      <span>{device.os.replace(/^Microsoft /, '')}</span>
    </span>
  )
}

/* --- The maker's logo (owner, 14 Dec 2026: "add logo"). Fetched once from a public favicon service into
   public/makers, the way public/logos holds the apps': makers are not apps, so they keep a folder of their own. ---- */

const MAKER_FILE: Record<string, string> = {
  apple: '/makers/apple.png',
  google: '/makers/google.png',
  samsung: '/makers/samsung.png',
  oneplus: '/makers/oneplus.ico',
  lenovo: '/makers/lenovo.png',
  dell: '/makers/dell.png',
}

/** The maker's logo beside its name; just the name for a maker with no logo here. */
export function Maker({ name, size = 18 }: { name: string; size?: number }) {
  const file = MAKER_FILE[name.toLowerCase().replace(/\s+/g, '')]
  const shown = name.length > 3 && name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name
  return (
    <span className="bdx-maker">
      {file && <img src={file} width={size} height={size} alt="" aria-hidden />}
      {shown}
    </span>
  )
}

/* --- The device itself, drawn (owner, 14 Dec 2026: "add actual product image here for all the devices"). A drawn
   likeness rather than a maker's photo: the prototype carries no third-party product photography, and a drawing
   stays crisp at any size, in both themes. Each kind keeps what makes it recognisable: a phone's camera cut-out by
   maker, a MacBook's silver and notch, a ThinkPad's black, a monitor on its stand, a browser window. The OS (or the
   browser) sits on the screen. ---------------------------------------------------------------------------------- */

export function DeviceArt({ device, maker }: { device: LiveDevice; maker: string }) {
  const m = maker.toLowerCase()
  const brand = device.kind === 'browser' ? browserBrand(device) : null
  const screen = (
    <span className="bdx-art__glyph" aria-hidden>
      {brand ? <BrandMark brand={brand} size={30} /> : <PlatformMark platform={device.platform} size={26} />}
    </span>
  )
  if (device.kind === 'phone') {
    return (
      <span className="bdx-art bdx-art--phone" role="img" aria-label={`${maker} ${device.model ?? 'phone'}`}>
        <svg viewBox="0 0 64 120" width="64" height="120" aria-hidden>
          <rect x="2" y="2" width="60" height="116" rx="12" className="bdx-art__body" />
          <rect x="6" y="6" width="52" height="108" rx="9" className="bdx-art__screen" />
          {m === 'apple' ? (
            <rect x="24" y="10" width="16" height="5" rx="2.5" className="bdx-art__cut" />
          ) : m === 'oneplus' ? (
            <circle cx="14" cy="13" r="2.4" className="bdx-art__cut" />
          ) : (
            <circle cx="32" cy="13" r="2.4" className="bdx-art__cut" />
          )}
        </svg>
        {screen}
      </span>
    )
  }
  if (device.kind === 'browser') {
    return (
      <span className="bdx-art bdx-art--browser" role="img" aria-label={`${device.browser ?? 'Browser'} window`}>
        <svg viewBox="0 0 150 100" width="150" height="100" aria-hidden>
          <rect x="2" y="2" width="146" height="96" rx="8" className="bdx-art__body" />
          <path d="M2 10a8 8 0 0 1 8-8h130a8 8 0 0 1 8 8v12H2z" className="bdx-art__bar" />
          <rect x="40" y="8" width="70" height="9" rx="4.5" className="bdx-art__field" />
          <rect x="8" y="26" width="134" height="66" rx="4" className="bdx-art__page" />
        </svg>
        {screen}
      </span>
    )
  }
  if (device.kind === 'desktop') {
    return (
      <span className="bdx-art bdx-art--desktop" role="img" aria-label={`${maker} desktop`}>
        <svg viewBox="0 0 150 116" width="150" height="116" aria-hidden>
          <rect x="2" y="2" width="146" height="88" rx="6" className="bdx-art__body bdx-art__body--dark" />
          <rect x="7" y="7" width="136" height="76" rx="3" className="bdx-art__screen" />
          <path d="M62 90h26l4 18H58z" className="bdx-art__body" />
          <rect x="44" y="106" width="62" height="8" rx="4" className="bdx-art__body" />
        </svg>
        {screen}
      </span>
    )
  }
  const mac = device.kind === 'mac'
  return (
    <span className={`bdx-art bdx-art--laptop${mac ? ' is-mac' : ''}`} role="img" aria-label={`${maker} laptop`}>
      <svg viewBox="0 0 160 104" width="160" height="104" aria-hidden>
        <rect x="18" y="2" width="124" height="86" rx="6" className={mac ? 'bdx-art__body' : 'bdx-art__body bdx-art__body--dark'} />
        <rect x="23" y="7" width="114" height="76" rx="2" className="bdx-art__screen" />
        {mac && <rect x="72" y="7" width="16" height="4" rx="2" className="bdx-art__cut" />}
        <path d="M4 90h152l-6 10a4 4 0 0 1-3.5 2H13.5a4 4 0 0 1-3.5-2z" className={mac ? 'bdx-art__body' : 'bdx-art__body bdx-art__body--dark'} />
        <rect x="68" y="90" width="24" height="3" rx="1.5" className="bdx-art__cut" />
      </svg>
      {screen}
    </span>
  )
}

/* --- A date and a time, one line (owner, 14 Dec 2026: "make it one liner … add icons for date and time"). ---------- */

/** "Dec 13, 2026, 18:42:10" as a calendar day and a clock time, side by side; the seconds wait in the hover. */
const DATE_ONE_LINE = shows('dateOneLine')

export function DateTime({ value }: { value: string }) {
  const at = value.lastIndexOf(', ')
  if (at < 0) return <span className="bdx-when">{value}</span>
  const day = value.slice(0, at)
  const time = value.slice(at + 2)
  /* One line, date then time, no icons (rollout `dateOneLine`; owner, 17 Dec 2026: "a single row … like date and the time"). */
  if (DATE_ONE_LINE) return <span className="bdx-when is-line" title={value}>{`${day}, ${time.slice(0, 5)}`}</span>
  return (
    <span className="bdx-when" title={value}>
      <span className="bdx-when__part">
        <Calendar size={13} strokeWidth={1.9} aria-hidden />
        {day}
      </span>
      <span className="bdx-when__part">
        <Clock size={13} strokeWidth={1.9} aria-hidden />
        {time.slice(0, 5)}
      </span>
    </span>
  )
}

/* --- A device's users: one list for every registration method, in the list's users slider and on the device page's
   Associated users tab (owner, 17 Dec 2026: "add the user list as common for all 3 tabs"). Suspend and Resume a user
   on the device; Remove a user who shares it. Each with Undo. --- */

const LINK_TONE: Record<LinkStatus, 'positive' | 'notice' | 'neutral'> = { Active: 'positive', Suspended: 'notice', Deactivated: 'neutral' }

/* Suspend and Resume as text buttons, no border and no icon: the colour and the word say it (owner, 17 Dec 2026). */
const TEXT_ACTS = shows('dateOneLine')
const AGENT_DELETE = shows('devicePageTrim')
const AGENT_DELETE_ICON = shows('authLifecycle')
const USERS_REAL = shows('deviceUsersReal')
const VERSION_V2 = shows('deviceVersionV2')
const ROUND3 = shows('devicesRound3')
/** The number alone, no tags (rollout `deviceVersionPlain`). */
const VERSION_PLAIN = shows('deviceVersionPlain')
/** The users table's last column says "Actions" (rollout `deviceUsersActionsLabel`). */
const ACTIONS_LABEL = shows('deviceUsersActionsLabel')

export function DeviceUserList({ device }: { device: LiveDevice }) {
  const store = useBrand()
  const change = (next: LiveDevice, words: string) => {
    const before = device
    liveDevices.update(next)
    store.showToast(words, { label: 'Undo', run: () => liveDevices.update(before) })
  }
  const setLink = (u: string, status: LinkStatus | null) => {
    const userStatus = { ...(device.userStatus ?? {}) }
    if (status) userStatus[u] = status
    else delete userStatus[u]
    change({ ...device, userStatus }, `${u} ${status ? 'suspended' : 'resumed'} on this device.`)
  }
  /* Agent based devices delete a user from the device; there is no suspend (owner, 17 Dec 2026: "it's a delete in agent
     based"). The registering user hands the device to the next one; a device's last user stays. */
  const shared = device.sharedWith ?? []
  const remove = (u: string) =>
    change(
      u === device.email ? { ...device, email: shared[0], sharedWith: shared.slice(1) } : { ...device, sharedWith: shared.filter((x) => x !== u) },
      `${u} deleted from this device.`,
    )
  const deletes = AGENT_DELETE && device.type === 'agent'
  return (
    <table className="bdx-table bdx-users-table">
      <thead>
        <tr>
          <th scope="col">User</th>
          <th scope="col">Status</th>
          <th scope="col">Enrolled at</th>
          {ACTIONS_LABEL ? (
            <th scope="col" className="bdx-users-table__act">
              Actions
            </th>
          ) : (
            <th scope="col" className="bdx-users-table__act" aria-label="Actions" />
          )}
        </tr>
      </thead>
      <tbody>
        {usersOf(device).map((u, i) => {
          const status = linkStatus(device, u)
          return (
            <tr key={u}>
              <td className="bdx-users-table__user">
                <CopyValue value={u} label="User identifier" mono={false} />
                {USERS_REAL ? (
                  <span className="bdx-users-table__note">{[designationOf(u), i === 0 && 'Registered it'].filter(Boolean).join(' · ')}</span>
                ) : (
                  i === 0 && <span className="bdx-users-table__note">Registered it</span>
                )}
              </td>
              <td>
                <Badge tone={LINK_TONE[status]}>{status}</Badge>
              </td>
              <td className="bdx-users-table__when">
                <DateTime value={enrolledAt(device, i)} />
              </td>
              <td className="bdx-users-table__act">
                {/* The one action, on the row itself (owner, 17 Dec 2026: "we have one action, so no need for 3 dots";
                    "suspend is something related to red"): Suspend in red, Resume plain. */}
                {deletes ? (
                  shared.length > 0 && (
                    AGENT_DELETE_ICON ? (
                      <IconButton icon={Trash2} size="sm" tone="danger" label={`Delete ${u} from this device`} onClick={() => remove(u)} />
                    ) : (
                      <Button variant="danger" size="sm" title={`Delete ${u} from this device`} onClick={() => remove(u)}>
                        Delete
                      </Button>
                    )
                  )
                ) : status !== 'Deactivated' &&
                  (status === 'Suspended' ? (
                    VERSION_V2 ? (
                      <IconButton icon={CirclePlay} size="sm" tone="ghost" label={`Resume ${u} on this device`} onClick={() => setLink(u, null)} />
                    ) : (
                      <Button variant={TEXT_ACTS ? 'ghost' : 'secondary'} size="sm" icon={TEXT_ACTS ? undefined : CirclePlay} title={`Resume ${u} on this device`} onClick={() => setLink(u, null)}>
                        Resume
                      </Button>
                    )
                  ) : VERSION_V2 ? (
                    <IconButton icon={CirclePause} size="sm" tone="danger" label={`Suspend ${u} on this device`} onClick={() => setLink(u, 'Suspended')} />
                  ) : (
                    <Button variant="danger" size="sm" icon={TEXT_ACTS ? undefined : CirclePause} title={`Suspend ${u} on this device`} onClick={() => setLink(u, 'Suspended')}>
                      Suspend
                    </Button>
                  ))}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
