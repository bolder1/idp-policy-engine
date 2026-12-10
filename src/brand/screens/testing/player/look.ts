import { createContext, useContext } from 'react'

/* -----------------------------------------------------------------------------
   Which drawing of the sign-in preview a stage uses: today's, or the new one
   being polished on the scenes page (scenes.html, owner 10 Dec 2026: "the
   mockups should be more realistic… polish all the scenes one by one… then
   implement everything at once"). The console reads `today` until the new
   drawing is approved and given its own rollout entry; the scenes page sets
   it per frame, so the two can sit side by side.
   -------------------------------------------------------------------------- */

export type Look = 'today' | 'new'

export const LookContext = createContext<Look>('today')

export const useLook = () => useContext(LookContext)
