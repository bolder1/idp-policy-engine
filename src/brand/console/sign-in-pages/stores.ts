import { useSyncExternalStore } from 'react'
import { brands, type Brand } from '../../admin/seed3-custom'
import { tenantSettings } from '../../admin/seed3-ops'

/* What each sign-in page (brand) holds beyond its look: its registration values, plus whether it uses the tenant's
   email sender and dashboard heading or its own. Kept in memory for this load, like the prototype's other stores:
   nothing is written to storage. */

export type Mode = 'default' | 'own'

export interface Onboarding {
  autoRegistration: boolean
  welcomeEmail: boolean
  activationEmail: boolean
  activationExpiry: number
  inlineRegistration: boolean
  otpEmail: boolean
  otpPhone: boolean
  skipKba: boolean
  redirectToApp: boolean
  provisionOnRegister: boolean
  usernameAlias: boolean
}

export interface PageExtras {
  onboarding: Onboarding
  idpsByGroup: boolean
  senderMode: Mode
  headingMode: Mode
}

export interface Sender {
  name: string
  email: string
}

const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const emit = () => listeners.forEach((l) => l())

const copyExtras = (x: PageExtras): PageExtras => ({ ...x, onboarding: { ...x.onboarding } })

/* Today's tenant onboarding is the default page's starting point. */
function tenantExtras(): PageExtras {
  const t = tenantSettings.get().values
  const b = (k: string) => Boolean(t[k])
  return {
    onboarding: {
      autoRegistration: b('autoRegistration'),
      welcomeEmail: b('welcomeEmail'),
      activationEmail: b('activationEmail'),
      activationExpiry: Number(t.activationExpiry),
      inlineRegistration: b('inlineRegistration'),
      otpEmail: b('otpEmail'),
      otpPhone: b('otpPhone'),
      skipKba: b('skipKba'),
      redirectToApp: b('redirectToApp'),
      provisionOnRegister: b('provisionOnRegister'),
      usernameAlias: b('usernameAlias'),
    },
    idpsByGroup: b('idpsByGroup'),
    senderMode: 'default',
    headingMode: 'default',
  }
}

const defaultBrandId = (): string => brands.all().find((x) => x.isDefault)?.id ?? 'brand-1'

let pages: Map<string, PageExtras> | null = null

function store(): Map<string, PageExtras> {
  if (!pages) {
    const base = tenantExtras()
    pages = new Map([
      ['brand-1', base],
      ['brand-2', { ...copyExtras(base), senderMode: 'own', headingMode: 'own' }],
    ])
  }
  return pages
}

export function readPageExtras(brandId: string): PageExtras {
  const all = store()
  const found = all.get(brandId)
  if (found) return found
  const fresh = copyExtras(all.get(defaultBrandId()) ?? tenantExtras())
  fresh.senderMode = 'default'
  fresh.headingMode = 'default'
  all.set(brandId, fresh)
  return fresh
}

export function writePageExtras(brandId: string, v: PageExtras): void {
  store().set(brandId, v)
  emit()
}

export function usePageExtras(brandId: string): PageExtras {
  return useSyncExternalStore(subscribe, () => readPageExtras(brandId), () => readPageExtras(brandId))
}

/* The tenant's default sender: seeded from the default brand, which holds it today. */
let defaultSender: Sender | null = null

export function readDefaultSender(): Sender {
  if (!defaultSender) {
    const d = brands.all().find((x) => x.isDefault)
    defaultSender = { name: d?.senderName ?? '', email: d?.senderEmail ?? '' }
  }
  return defaultSender
}

export function writeDefaultSender(v: Sender): void {
  defaultSender = v
  emit()
}

export function useDefaultSender(): Sender {
  return useSyncExternalStore(subscribe, readDefaultSender, readDefaultSender)
}

/* What a page really sends from and shows: the tenant's value unless the page has its own. The default page is the
   tenant's value, whatever its mode says. */
export function senderFor(brand: Brand, extras: PageExtras, fallback: Sender): Sender & { source: 'default' | 'page' } {
  if (brand.isDefault || extras.senderMode === 'default') return { ...fallback, source: 'default' }
  return { name: brand.senderName, email: brand.senderEmail, source: 'page' }
}

export function headingFor(brand: Brand, extras: PageExtras, fallback: string): { text: string; source: 'default' | 'page' } {
  if (brand.isDefault || extras.headingMode === 'default') return { text: fallback, source: 'default' }
  return { text: brand.labels.appsHeader, source: 'page' }
}
