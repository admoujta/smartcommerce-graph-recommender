export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface Product {
  product_id: string
  name: string
  category_id: string
  brand_id: string
  price: number
  stock: number
  attributes: Record<string, string | number | boolean | null>
}

export interface Category { category_id: string; name: string; description: string | null }
export interface Brand { brand_id: string; name: string; country: string | null }
export interface ProductDetails extends Product {
  category: Category | null
  brand: Brand | null
  average_rating: number | null
  reviews_count: number
}

export interface Customer {
  customer_id: string
  name: string
  email: string
  city: string | null
  profile: string | null
  preferences: string[]
  created_at: string | null
}

export interface CustomerDetails extends Customer {
  categories: Category[]
  order_count: number
  completed_order_count: number
  total_spent: number
}

export type OrderStatus = 'completed' | 'pending' | 'cancelled'
export interface Order {
  order_id: string
  customer_id: string
  status: OrderStatus
  created_at: string
  total: number
  items: { product_id: string; quantity: number; price: number }[]
}

export interface Review {
  review_id: string
  customer_id: string
  product_id: string
  rating: number
  comment: string | null
  created_at: string | null
}

export type SearchType = 'product' | 'customer' | 'order' | 'review' | 'category' | 'brand'
export interface SearchResult { id: string; label: string; type: SearchType }

export interface Analytics {
  total_customers: number
  total_products: number
  total_orders: number
  completed_orders: number
  simulated_revenue: number
  average_order_value: number
  monthly_revenue: { month: string; revenue: number; orders_count: number }[]
  order_statuses: Record<OrderStatus, number>
  best_sellers: { product_id: string; name: string; quantity_sold: number; revenue: number }[]
  product_ratings: { product_id: string; name: string; average_rating: number; reviews_count: number }[]
  out_of_stock_count: number
  out_of_stock: Product[]
}

export type Algorithm = 'jaccard' | 'cosine' | 'hybrid'
export interface RankedProduct {
  product_id: string
  category_id: string
  name: string
  price: number
  stock: number
  score: number
  algorithm: Algorithm
  user_score: number | null
  item_score: number | null
  explanation: {
    user_based: { customer_id: string; similarity: number; common_products: string[] }[]
    item_based: { source_product_id: string; source_product_name: string; similarity: number; common_customers: number }[]
  }
}
export interface Recommendations {
  customer_id: string
  algorithm: Algorithm
  alpha: number | null
  items: RankedProduct[]
}

export const entityTypes = ['Customer', 'Product', 'Order', 'Review', 'Category', 'Brand'] as const
export const relationshipTypes = ['ABOUT', 'BELONGS_TO', 'CONTAINS', 'MADE_BY', 'PLACED', 'PURCHASED', 'WRITES'] as const
export type EntityType = (typeof entityTypes)[number]
export type RelationshipType = (typeof relationshipTypes)[number]
export interface GraphNode {
  id: string
  type: EntityType
  label: string
  properties: Record<string, unknown>
}
export interface GraphEdge {
  id: string
  type: RelationshipType
  source: string
  target: string
  properties: Record<string, unknown>
}
export interface Graph {
  root_id: string
  nodes: GraphNode[]
  edges: GraphEdge[]
  paths: string[][]
  truncated: boolean
}
export interface GraphStats {
  nodes: number
  relationships: number
  node_types: Record<EntityType, number>
  relationship_types: Record<RelationshipType, number>
}

export interface Metrics {
  evaluated_customers: number
  precision_at_10: number
  recall_at_10: number
  f1_at_10: number
  hit_rate_at_10: number
  coverage: number
  average_execution_ms: number
}
export interface Evaluation {
  cutoff: string
  top_k: number
  hybrid_alpha: number
  training_interactions: number
  test_interactions: number
  user_based: Metrics
  item_based: Metrics
  hybrid: Metrics
}
export type DatabaseName = 'mongodb' | 'neo4j'
export interface BenchmarkPlan {
  operators: string[]
  returned: number
  execution_ms: number
  documents_examined: number | null
  keys_examined: number | null
  db_hits: number | null
}
export interface Benchmarks {
  database: DatabaseName
  version: string
  measured_at: string
  comparisons: { query: string; scan: BenchmarkPlan; automatic: BenchmarkPlan; index: BenchmarkPlan; same_results: boolean }[]
}
export interface DependencyHealth { status: 'ok' | 'unavailable'; latency_ms: number }
export interface SystemHealth {
  status: 'ok' | 'degraded'
  mongodb: DependencyHealth
  neo4j: DependencyHealth
}
