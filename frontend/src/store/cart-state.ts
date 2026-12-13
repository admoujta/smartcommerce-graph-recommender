import { createContext, useContext } from 'react'
import type { CartLine } from './types'

export const Cart = createContext<{
  lines: CartLine[]
  add: (product: string, quantity?: number) => void
  change: (product: string, quantity: number) => void
  clear: () => void
} | null>(null)

export function useCart() {
  const cart = useContext(Cart)
  if (!cart) throw new Error('Cart provider is missing')
  return cart
}
