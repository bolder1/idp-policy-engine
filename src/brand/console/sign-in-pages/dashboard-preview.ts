import { brands } from '../../admin/seed3-custom'
import { SECTIONS } from '../../admin/settings-data'
import { headingFor, readPageExtras } from './stores'

/* What the End-user dashboard preview shows for one sign-in page: the page's own heading when it has one, otherwise the
   dashboard's heading as drafted. Pure; the page passes its draft in. */
export function previewHeading(brandId: string, draftHeading: string): string {
  const brand = brands.all().find((b) => b.id === brandId)
  if (!brand) return draftHeading
  return headingFor(brand, readPageExtras(brand.id), draftHeading).text
}

/** The two looks, with Today's labels (the Settings page's own field). */
export const DASHBOARD_LOOKS: { value: string; label: string }[] = (() => {
  for (const s of SECTIONS) for (const f of s.fields) if (f.kind === 'seg' && f.key === 'dashboardLook') return f.options
  return []
})()
