import { Boxes, MessageSquare, Package, ShoppingCart, Tag, Users } from 'lucide-react'
import type { SearchType } from '@/lib/types'

export const entityIcons = { product: Package, customer: Users, order: ShoppingCart, review: MessageSquare, category: Boxes, brand: Tag }

export function entityHref(type: SearchType, id: string) {
  if (type === 'category' || type === 'brand') return graphHref(type, id)
  if (type === 'review') return `/admin/reviews/${id}`
  return `/admin/${type}s/${id}`
}

export function graphHref(type: SearchType, id: string) {
  const label = type[0].toUpperCase() + type.slice(1)
  return `/admin/graph?kind=${label}&id=${encodeURIComponent(id)}`
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('')
}
