import type { Zone } from '../../data'
import type { FingerprintProfile } from '../../fingerprint'
import { activeWithApps, showcaseTenant, type Tenant } from '../../fixtures'
import { withSignInTime } from '../../schedule'
import { withSpareApps } from '../../spare-apps'
import type { SimEnv } from '../simulate'
import { envOf } from '../tenant-resolver'
import type { WhatIfDeps } from './layouts/assistant/what-if'

/* -----------------------------------------------------------------------------
   The Design tenant, for tests (spec 5 Dec, 5.0).

   Pure: no store, no React. It reproduces the store's seed on the Design line, not what happens after load (the
   on-load move of old policies and AutoAdd do not run), so drafts and info-toned findings can differ from the app;
   a live verdict never does.

   Every test that reads it mocks the line to 'design' first. Under vitest `LINE` is null, so every constant read from
   `shows()` at load is off — NO_GLOBAL_DEFAULT, DEVICE_STEP_UP, ZONE_BLACKLIST_SEED and the rest — and the tenant
   would answer as no line does:

     vi.mock('../../lines', async (o) => ({ ...(await o<typeof import('../../lines')>()), LINE: 'design' }))

   That mock turns CHECK_TRUTH on too (a ['design'] entry); an off-path test also mocks check-truth to false.
   -------------------------------------------------------------------------- */

/** The Design tenant exactly as the store builds it on the Design line (store.tsx): showcase, spare apps,
 *  no system policies (NO_GLOBAL_DEFAULT), sign-in time merged, then the Simple model's activeWithApps. */
export function designTenant(): Tenant {
  const seeded = withSpareApps(showcaseTenant())
  const policies = seeded.policies
    .filter((p) => !p.isSystem)
    .map(withSignInTime)
    .map(activeWithApps)
  return { ...seeded, policies }
}

/** The evaluator's environment for the tenant: people, groups, zones, profiles (tenant-resolver.ts `envOf`). */
export function designEnv(t: Tenant = designTenant()): SimEnv {
  return envOf(t)
}

/** The libraries a check reads: zones and device profiles. */
export function designLib(t: Tenant = designTenant()): { zones: Zone[]; fingerprints: FingerprintProfile[] } {
  return { zones: t.zones, fingerprints: t.fingerprints }
}

/** What `useWhatIfDeps` gives a view, from the tenant (what-if.ts): `defaultMethodId` starts undefined, as the
 *  store starts it, and `names` is left out (it is optional). */
export function designDeps(t: Tenant = designTenant()): WhatIfDeps {
  return {
    policies: t.policies,
    zones: t.zones,
    fingerprints: t.fingerprints,
    users: t.directory.people,
    apps: t.apps,
    methods: t.methods,
    defaultMethodId: undefined,
    env: envOf(t),
  }
}
