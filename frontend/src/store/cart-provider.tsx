import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Cart } from './cart-state'
import type { CartLine } from './types'

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('smartcommerce-cart') ?? '[]')
      return Array.isArray(stored) ? stored.filter((line) => line &&
        typeof line.product_id === 'string' && /^(P[0-9]{4,10}|SP[0-9a-f]{12})$/.test(line.product_id) &&
        Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 99).slice(0, 20) : []
    } catch {
      return []
    }
  })
  useEffect(() => localStorage.setItem('smartcommerce-cart', JSON.stringify(lines)), [lines])
  function change(product: string, quantity: number) {
    setLines((before) => before.flatMap((line) => line.product_id === product
      ? quantity <= 0 ? [] : [{ ...line, quantity: Math.min(99, quantity) }]
      : [line]))
  }
  function add(product: string, quantity = 1) {
    setLines((before) => before.some((line) => line.product_id === product)
      ? before.map((line) => line.product_id === product ? { ...line, quantity: Math.min(99, line.quantity + quantity) } : line)
      : before.length < 20 ? [...before, { product_id: product, quantity }] : before)
  }
  return <Cart.Provider value={{ lines, add, change, clear: () => setLines([]) }}>{children}</Cart.Provider>
}
