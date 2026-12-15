import { useEffect, useRef, useState, type ComponentType } from 'react'
import { shows } from '../rollout'
import { WIDGETS, type Range, type WidgetId } from './model'
import type { Cell } from './layout'
import { TileContext } from './tile-context'
import { StateFace } from './states'
import { useWidgetState } from './widget-state'
import {
  ActivePolicies,
  AppsWithout,
  Blocked,
  BlockedTotal,
  Coverage,
  Expiring,
  Funnel,
  Health,
  Heatmap,
  Locations,
  Methods,
  MfaCoverage,
  MfaDelivery,
  Phishing,
  RecentSignIns,
  RiskSignals,
  RiskyUsers,
  SignIns,
  SignInsTotal,
  SuccessRate,
  TopApps,
} from './widgets-activity'
import {
  AdminActivity,
  Approvals,
  Blocks,
  Changes,
  CheckAccess,
  Connections,
  Directory,
  Dormant,
  Groups,
  License,
  Migration,
  Provisioning,
  Registrations,
  Setup,
  Shortcuts,
  TopRules,
  UserTypes,
  WhatsNew,
} from './widgets-admin'
import { Attacks, IdentityScore, Lockouts, SignInMap } from './widgets-more'
import { NeedsAttention } from './attention-widget'
import { AppTypes, Idps, TrustedDevices, UserStatus } from './widgets-base'
import { ServiceHealth, Suspicious, TopUsers } from './widgets-ops'

/* Every widget in the catalog, by id. A widget reads its tile (size is the tile's own box; view, filter and range
   come through TileContext), so the same component draws on the board, in a drag, and in the gallery. */
const VIEW: Record<WidgetId, ComponentType> = {
  'active-policies': ActivePolicies,
  mfa: MfaCoverage,
  phishing: Phishing,
  coverage: Coverage,
  'apps-without': AppsWithout,
  health: Health,
  expiring: Expiring,
  'risky-users': RiskyUsers,
  'sign-ins-total': SignInsTotal,
  'blocked-total': BlockedTotal,
  'success-rate': SuccessRate,
  'sign-ins': SignIns,
  heatmap: Heatmap,
  blocked: Blocked,
  'top-apps': TopApps,
  funnel: Funnel,
  methods: Methods,
  'mfa-delivery': MfaDelivery,
  locations: Locations,
  'risk-signals': RiskSignals,
  'recent-sign-ins': RecentSignIns,
  migration: Migration,
  attention: NeedsAttention,
  changes: Changes,
  'top-rules': TopRules,
  check: CheckAccess,
  blocks: Blocks,
  directory: Directory,
  'user-types': UserTypes,
  registrations: Registrations,
  dormant: Dormant,
  approvals: Approvals,
  provisioning: Provisioning,
  groups: Groups,
  'admin-activity': AdminActivity,
  connections: Connections,
  license: License,
  setup: Setup,
  shortcuts: Shortcuts,
  'whats-new': WhatsNew,
  'identity-score': IdentityScore,
  attacks: Attacks,
  lockouts: Lockouts,
  map: SignInMap,
  'app-types': AppTypes,
  'user-status': UserStatus,
  idps: Idps,
  'trusted-devices': TrustedDevices,
  'service-health': ServiceHealth,
  'top-users': TopUsers,
  suspicious: Suspicious,
}

const NOTHING = () => {}

/* dashboardAlive: a widget on the board waits, as loading, until it comes into view, then draws: a chart below the fold
   draws when it is scrolled to, not unseen at the start. A picture draws at once. */
const ALIVE = shows('dashboardAlive')

function useInView(on: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(() => !on || typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (seen || !el) return
    const io = new IntersectionObserver((hits) => hits.some((h) => h.isIntersecting) && setSeen(true), { rootMargin: '0px 0px -8% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return { ref, seen }
}

/** One widget drawn for a tile. `preview` draws it to be looked at: inert, never orange, not animating. */
export function WidgetBody({
  tile,
  range,
  preview = false,
  onPatch = NOTHING,
  onExpand,
}: {
  tile: Pick<Cell, 'widget' | 'view' | 'pick'>
  range: Range
  preview?: boolean
  onPatch?: (p: Partial<Pick<Cell, 'view' | 'pick'>>) => void
  /** Opens the widget large (dashboardTileMenu); the board's tile gives it. */
  onExpand?: () => void
}) {
  const View = VIEW[tile.widget]
  const kind = WIDGETS[tile.widget].kind
  /* Loading, empty or couldn't load (states.tsx, Design only); a picture is always ready. */
  const { state, retry } = useWidgetState(preview)
  const { ref, seen } = useInView(ALIVE && !preview)
  const shown = state === 'ready' && !seen ? 'loading' : state
  return (
    <TileContext value={{ tile, meta: WIDGETS[tile.widget], range, preview, patch: onPatch, expand: preview ? undefined : onExpand }}>
      <div ref={ref} className={`bdw is-${kind}${shown !== 'ready' ? ` is-state-${shown}` : ''}`}>
        {shown === 'ready' ? <View /> : <StateFace state={shown} kind={kind} onRetry={retry} />}
      </div>
    </TileContext>
  )
}
