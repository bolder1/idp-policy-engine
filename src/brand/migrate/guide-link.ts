/* The way into the migration guide (MigrationGuide.tsx): this page, with the guide asked for, opened in a new tab. */
export const GUIDE_PARAM = 'guide'
export const GUIDE_VALUE = 'migration'
/** The address that opens the guide. */
export const guideUrl = () => `${window.location.pathname}?${GUIDE_PARAM}=${GUIDE_VALUE}`
/** The same guide in place, by hash: where a new tab is refused (the shared build runs inside claude.ai, which blocks
 *  window.open for most viewers and passes only a plain #name). Back returns to the console. */
export const GUIDE_HASH = 'migration-guide'
/** Is this page asking for the guide? */
export const guideRequested = () => {
  try {
    return new URLSearchParams(window.location.search).get(GUIDE_PARAM) === GUIDE_VALUE || window.location.hash === `#${GUIDE_HASH}`
  } catch {
    return false
  }
}
/** "See how it works": the guide in a new tab, or in place when the tab is refused. */
export function openGuide() {
  let tab: Window | null = null
  try {
    tab = window.open(guideUrl(), '_blank', 'noopener')
  } catch {
    tab = null
  }
  /* With 'noopener' a browser may hand back null even when the tab opened; only treat it as refused where the page is
     framed (the shared build), so a local console never opens the guide twice. */
  if (!tab && window.top !== window.self) window.location.hash = GUIDE_HASH
}
