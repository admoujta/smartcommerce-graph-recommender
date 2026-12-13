import { useApi } from '@/lib/api'
import type { PresentationIndex } from './types'

export const usePresentation = () => useApi<PresentationIndex>('/shop/presentation')
