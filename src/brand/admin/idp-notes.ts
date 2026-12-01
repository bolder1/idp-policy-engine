/* The note on an IdP's SAML form about mapping IdPs to groups. The setting itself lives in Settings on Today and on the
   sign-in page's Registration tab in the Proposed console, so the note says where to turn it on. */
export function groupMappingNote(proposed: boolean): string {
  const where = proposed
    ? 'Turn on Show IdPs based on user groups on the sign-in page’s Registration tab first.'
    : 'Turn on Show IdPs based on user groups in Settings first.'
  return `${where} In the discovery flow, a user in a mapped group picks the identity provider from a list, which shows this IdP only when Show IdP to users is on.`
}
