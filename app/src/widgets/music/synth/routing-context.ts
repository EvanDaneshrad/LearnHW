import { createContext } from 'react'
import type { Source, Target } from './model'

export const RoutingContext = createContext<{
  advanced: boolean
  armed: Source | null
  connect: (source: Source, target: Target) => void
  sources: (target: Target) => Source[]
  disconnect: (source: Source, target: Target) => void
}>({ advanced: false, armed: null, connect: () => {}, sources: () => [], disconnect: () => {} })
