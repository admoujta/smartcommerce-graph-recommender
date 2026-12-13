import type { Algorithm, Brand, Category, Order, Product } from '@/lib/types'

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
  brand: Brand | null
  average_rating: number | null
  reviews_count: number
  reviews: ShopReview[]
}

export interface CartLine { product_id: string; quantity: number }
export interface DemoOrder {
  order_id: string
  account_id: string
  items: (CartLine & { name: string; unit_price_minor: number })[]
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

export interface ShopRecommendations {
  strategy: 'personalized' | 'popular' | 'co_purchase' | 'category'
  algorithm: Algorithm | null
  items: ShopProduct[]
}

export interface RecommendationSettings { algorithm: Algorithm; alpha: number }

export interface DemoStats {
  total_orders: number
  completed_orders: number
  revenue_minor: number
  registered_customers: number
  pending_graph_sync: number
}
