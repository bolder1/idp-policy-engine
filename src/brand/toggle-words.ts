import { shows } from './rollout'

/* A switch that says its state beside it (rollout.ts toggleWords, 4 Dec, owner: "for admin its allow deny, and for end
   users means active inactive"). The admin allows or denies a method for the tenant; a person's own method is active or
   inactive for them. The word is the state now, on then off. kit.tsx Toggle `words`. */
const ON = shows('toggleWords')

export type ToggleWords = readonly [on: string, off: string]

export const ADMIN_WORDS: ToggleWords | undefined = ON ? ['Allow', 'Deny'] : undefined
export const USER_WORDS: ToggleWords | undefined = ON ? ['Active', 'Inactive'] : undefined
