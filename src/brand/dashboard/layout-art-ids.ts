/** The layouts with a picture of their own (layout-art.tsx). Any other id is a tenant's own layout and gets the generic
    one. Apart from the pictures, so that file exports only its component. */
export const ART_IDS = [
  'overview',
  'executive',
  'threats',
  'mfa-rollout',
  'migration',
  'coverage',
  'lifecycle',
  'partners',
  'help-desk',
  'service',
  'audit',
  'first-steps',
  'blank',
] as const

export type ArtId = (typeof ART_IDS)[number]

export const isArtId = (id: string): id is ArtId => (ART_IDS as readonly string[]).includes(id)
