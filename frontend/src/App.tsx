import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/layout'
import { Loading, PageHeader } from '@/components/shared'
import { ProductCatalog, ProductPage } from '@/pages/catalog'
import { CustomerPage, Customers, OrderPage, Orders, ReviewPage, Reviews } from '@/pages/commerce'
import { AlgorithmComparison, DatabasePerformance, SystemHealthPage } from '@/pages/experiments'
import { CartProvider } from '@/store/cart-provider'
import { StoreLayout } from '@/store/layout'
import { RequireRole, SignIn } from '@/store/session'
import { Home, StoreCatalog, StoreProductPage, ForYou } from '@/store/catalog'
import { CartPage, CheckoutPage, ReceiptPage } from '@/store/checkout'
import { AccountPage } from '@/store/account'

const Overview = lazy(() => import('@/pages/overview'))
const RecommendationEngine = lazy(() => import('@/pages/recommendations'))
const GraphExplorer = lazy(() => import('@/pages/graph'))
const StoreCatalogAdmin = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.StoreCatalogAdmin })))
const ManageProductPage = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageProductPage })))
const ManageCustomers = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageCustomers })))
const ManageOrders = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageOrders })))
const ManageOrderPage = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageOrderPage })))

export default function App() {
  return <CartProvider><Suspense fallback={<Loading label="Loading page" />}><Routes>
    <Route element={<StoreLayout />}>
      <Route index element={<Home />} />
      <Route path="products" element={<StoreCatalog />} />
      <Route path="products/:productId" element={<StoreProductPage />} />
      <Route path="for-you" element={<ForYou />} />
      <Route path="cart" element={<CartPage />} />
      <Route path="sign-in" element={<SignIn />} />
      <Route path="admin/sign-in" element={<SignIn key="admin" admin />} />
      <Route element={<RequireRole role="customer" />}>
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="account/orders/:orderId" element={<ReceiptPage />} />
      </Route>
      <Route path="*" element={<PageHeader title="Page not found"><Link className="primary-link" to="/">Back to storefront</Link></PageHeader>} />
    </Route>
    <Route path="admin" element={<RequireRole role="admin" />}>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="products" element={<ProductCatalog />} />
        <Route path="products/:productId" element={<ProductPage />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/:customerId" element={<CustomerPage />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:orderId" element={<OrderPage />} />
        <Route path="reviews" element={<Reviews />} />
        <Route path="reviews/:reviewId" element={<ReviewPage />} />
        <Route path="recommendations" element={<RecommendationEngine />} />
        <Route path="graph" element={<GraphExplorer />} />
        <Route path="algorithms" element={<AlgorithmComparison />} />
        <Route path="performance" element={<DatabasePerformance />} />
        <Route path="system" element={<SystemHealthPage />} />
        <Route path="store/products" element={<StoreCatalogAdmin />} />
        <Route path="store/products/new" element={<ManageProductPage key="new" />} />
        <Route path="store/products/:productId" element={<ManageProductPage />} />
        <Route path="store/customers" element={<ManageCustomers />} />
        <Route path="store/orders" element={<ManageOrders />} />
        <Route path="store/orders/:orderId" element={<ManageOrderPage />} />
        <Route path="*" element={<PageHeader title="Page not found"><Link className="primary-link" to="/admin">Back to administration</Link></PageHeader>} />
      </Route>
    </Route>
  </Routes></Suspense></CartProvider>
}
