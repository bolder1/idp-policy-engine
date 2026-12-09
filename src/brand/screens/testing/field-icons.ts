import { createContext } from 'react'
import type { LucideIcon } from 'lucide-react'

/** An icon before a row's label, by the label (Test sign-in's Direct conditions, Design only). No provider, no icons:
    every other surface draws its labels as before. */
export const FieldIconContext = createContext<Readonly<Record<string, LucideIcon>> | null>(null)

/** An icon before each option of a detail picker, by `row:value` (same surface, same rule). */
export const OptionIconContext = createContext<Readonly<Record<string, LucideIcon>> | null>(null)
