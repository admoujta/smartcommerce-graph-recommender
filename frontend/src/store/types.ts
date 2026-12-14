import type { Algorithm, Analytics, Category, Order, Product } from '@/lib/types'

export interface Account {
  account_id: string
  email: string
  name: string
  role: 'customer' | 'admin'
  active: boolean
  academic_customer_id: string | null
}

export interface ShopProduct extends Product {
  price_minor: number
  description: string
  description_fr: string
  brand_slug: string | null
  brand_name: string | null
  image: string | null
  image_alt: Partial<Record<'en' | 'fr', string>>
  variant: Partial<Record<'en' | 'fr', string>>
  specifications: Partial<Record<'en' | 'fr', Record<string, string>>>
  average_rating: number | null
  reviews_count: number
  active: boolean
}

export interface ShopReview {
  review_id: string
  author: string
  rating: number
  comment: string | null
  created_at: string | null
  demo: boolean
}

export interface ShopProductDetails extends ShopProduct {
  category: Category | null
  brand: DisplayBrand | null
  average_rating: number | null
  reviews_count: number
  reviews: ShopReview[]
}

export interface CartLine { product_id: string; quantity: number }
export interface DemoOrder {
  order_id: string
  account_id: string
  items: (CartLine & { name: string; unit_price_minor: number; image?: string | null; variant?: Partial<Record<'en' | 'fr', string>> })[]
  total_minor: number
  status: 'completed' | 'cancelled'
  fulfillment: 'unfulfilled' | 'shipped' | 'delivered'
  recipient: string
  address: string
  city: string
  created_at: string
  graph_synced: boolean
}

export interface OrderHistory { demo: DemoOrder[]; academic: Order[] }

export interface RecommendationReason {
  kind: 'co_purchase' | 'similar_shoppers' | 'purchase_history'
  count?: number | null
  source_product_name?: string | null
}

export interface ShopRecommendations {
  strategy: 'personalized' | 'popular' | 'co_purchase' | 'category'
  algorithm: Algorithm | null
  items: ShopProduct[]
  reasons: Record<string, RecommendationReason>
}

export interface RecommendationSettings { algorithm: Algorithm; alpha: number }

export interface DemoStats {
  total_orders: number
  completed_orders: number
  revenue_minor: number
  registered_customers: number
  pending_graph_sync: number
  active_customers: number
  active_products: number
  inventory_units: number
  unavailable_products: number
  low_stock_products: ShopProduct[]
  best_sellers: Analytics['best_sellers']
  recent_orders: DemoOrder[]
  monthly_revenue: Analytics['monthly_revenue']
}

export interface DisplayBrand {
  slug: string
  name: string
  description: Partial<Record<'en' | 'fr', string>>
  logo: string | null
  product_count: number
  category_ids: string[]
}

export interface CollectionSet {
  featured: ShopProduct[]
  best_sellers: ShopProduct[]
  new_arrivals: ShopProduct[]
}

export type PresentationIndex = Record<string, { name: string; image: string; brand: string }>

export interface ManagedReview extends ShopReview { product_id: string }
