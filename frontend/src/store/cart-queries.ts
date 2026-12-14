import { useQueries } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api'
import { useCart } from './cart-state'
import type { ShopProductDetails } from './types'

export function useCartProducts(enabled = true) {
  const { lines } = useCart()
  const queries = useQueries({
    queries: lines.map((line) => ({
      queryKey: [`/shop/products/${line.product_id}`],
      queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<ShopProductDetails>(`/shop/products/${line.product_id}`, { signal }),
      enabled,
      staleTime: 0,
      retry: false,
    })),
  })
  const ready = queries.every((result) => Boolean(result.data) && !result.isError)
  const subtotal = queries.reduce((sum, result, index) => sum + (result.data?.price_minor ?? 0) * lines[index].quantity, 0)
  const valid = lines.length > 0 && queries.every((result, index) => !result.isError && result.data && result.data.stock >= lines[index].quantity)
  return { queries, subtotal, valid, ready }
}

