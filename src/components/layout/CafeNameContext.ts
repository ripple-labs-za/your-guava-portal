import { createContext } from 'react'

// Scoped to the signed-in frame so late saves cannot rename another location.
export const CafeNameContext = createContext<((name: string) => void) | null>(null)
