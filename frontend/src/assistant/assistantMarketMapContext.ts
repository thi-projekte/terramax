import { createContext } from 'react'
import type { MarketSelection } from './assistantMarketMap'

export const AssistantMarketMapContext = createContext<MarketSelection | null>(null)
