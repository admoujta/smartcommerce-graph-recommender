import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/layout'
import { Loading, PageHeader } from '@/components/shared'
import { ProductCatalog, ProductPage } from '@/pages/catalog'
import { CustomerPage, Customers, OrderPage, Orders, ReviewPage, Reviews } from '@/pages/commerce'
import { AlgorithmComparison, DatabasePerformance, SystemHealthPage } from '@/pages/experiments'

const Overview = lazy(() => import('@/pages/overview'))
const RecommendationEngine = lazy(() => import('@/pages/recommendations'))
const GraphExplorer = lazy(() => import('@/pages/graph'))

export default function App() {
  return <Routes>
    <Route element={<Layout />}>
      <Route index element={<Suspense fallback={<Loading label="Loading overview" />}><Overview /></Suspense>} />
      <Route path="products" element={<ProductCatalog />} />
      <Route path="products/:productId" element={<ProductPage />} />
      <Route path="customers" element={<Customers />} />
      <Route path="customers/:customerId" element={<CustomerPage />} />
      <Route path="orders" element={<Orders />} />
      <Route path="orders/:orderId" element={<OrderPage />} />
      <Route path="reviews" element={<Reviews />} />
      <Route path="reviews/:reviewId" element={<ReviewPage />} />
      <Route path="recommendations" element={<Suspense fallback={<Loading label="Loading recommendation engine" />}><RecommendationEngine /></Suspense>} />
      <Route path="graph" element={<Suspense fallback={<Loading label="Loading graph explorer" />}><GraphExplorer /></Suspense>} />
      <Route path="algorithms" element={<AlgorithmComparison />} />
      <Route path="performance" element={<DatabasePerformance />} />
      <Route path="system" element={<SystemHealthPage />} />
      <Route path="*" element={<PageHeader title="Page not found"><Link className="primary-link" to="/">Back to overview</Link></PageHeader>} />
    </Route>
  </Routes>
}
