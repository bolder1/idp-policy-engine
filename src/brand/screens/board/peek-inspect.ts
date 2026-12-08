import { createContext } from 'react'

/* A zone's details from its card peek (Check access v3, CHECK_PHASES; spec 5 Dec round 2): the run on the builder's
   canvas (sign-in-tests/layouts/board-run.tsx) hands down the page's inspector, and the zone peek
   (card-peek-content.tsx `CondPeek`) gets a Details press that opens the zone there. Null everywhere else — the builder,
   and the lines that do not see Check access phases — so the peek is as it was. */
export const PeekInspectCtx = createContext<((zoneId: string) => void) | null>(null)
