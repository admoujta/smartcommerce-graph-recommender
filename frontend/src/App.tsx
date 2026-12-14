import { lazy, Suspense } from 'react'
import type { FormEvent } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Layout } from '@/components/layout'
import { Loading, PageHeader } from '@/components/shared'
import { ProductCatalog, ProductPage } from '@/pages/catalog'
import { CustomerPage, Customers, OrderPage, Orders, ReviewPage, Reviews } from '@/pages/commerce'
import { AlgorithmComparison, DatabasePerformance, SystemHealthPage } from '@/pages/experiments'
import { CartProvider } from '@/store/cart-provider'
import { StoreLayout } from '@/store/layout'
import { RequireRole, SignIn } from '@/store/session'
import { CartPage, CheckoutPage, ReceiptPage } from '@/store/checkout'
import { AccountPage } from '@/store/account'
import { t, useLanguage } from '@/lib/i18n'

const Home = lazy(() => import('@/store/catalog').then((pages) => ({ default: pages.Home })))
const StoreCatalog = lazy(() => import('@/store/catalog').then((pages) => ({ default: pages.StoreCatalog })))
const StoreProductPage = lazy(() => import('@/store/catalog').then((pages) => ({ default: pages.StoreProductPage })))
const ForYou = lazy(() => import('@/store/catalog').then((pages) => ({ default: pages.ForYou })))
const StoreBrands = lazy(() => import('@/store/catalog').then((pages) => ({ default: pages.StoreBrands })))
const BrandPage = lazy(() => import('@/store/catalog').then((pages) => ({ default: pages.BrandPage })))
const Overview = lazy(() => import('@/pages/overview'))
const RecommendationEngine = lazy(() => import('@/pages/recommendations'))
const GraphExplorer = lazy(() => import('@/pages/graph'))
const StoreCatalogAdmin = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.StoreCatalogAdmin })))
const ManageProductPage = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageProductPage })))
const ManageCustomers = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageCustomers })))
const ManageOrders = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageOrders })))
const StoreReviewsAdmin = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.StoreReviewsAdmin })))
const TaxonomyPage = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.TaxonomyPage })))
const AdminBrandPage = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.AdminBrandPage })))
const GeneralSettings = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.GeneralSettings })))
const ManageOrderPage = lazy(() => import('@/pages/administration').then((pages) => ({ default: pages.ManageOrderPage })))

function controlFrom(event: FormEvent<HTMLDivElement>) {
  const element = event.target
  return element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement ? element : null
}

export default function App() {
  useLanguage()
  return <div onInputCapture={(event) => controlFrom(event)?.setCustomValidity('')}
    onInvalidCapture={(event) => {
      const element = controlFrom(event)
      if (!element) return
      const state = element.validity
      if (state.valueMissing) element.setCustomValidity(t('This field is required.'))
      else if (state.typeMismatch && element instanceof HTMLInputElement && element.type === 'email') {
        element.setCustomValidity(t('Enter a valid email address.'))
      } else element.setCustomValidity(t('Check the entered values and try again.'))
    }}>
  <CartProvider><Suspense fallback={<Loading label={t("Loading page")} />}><Routes>
    <Route element={<StoreLayout />}>
      <Route index element={<Home />} />
      <Route path="products" element={<StoreCatalog />} />
      <Route path="products/:productId" element={<StoreProductPage />} />
      <Route path="brands" element={<StoreBrands />} />
      <Route path="brands/:brandSlug" element={<BrandPage />} />
      <Route path="for-you" element={<ForYou />} />
      <Route path="cart" element={<CartPage />} />
      <Route path="sign-in" element={<SignIn />} />
      <Route path="admin/sign-in" element={<SignIn key="admin" admin />} />
      <Route element={<RequireRole role="customer" />}>
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="account/orders/:orderId" element={<ReceiptPage />} />
      </Route>
      <Route path="*" element={<PageHeader title={t("Page not found")}><Link className="primary-link" to="/">{t("Back to storefront")}</Link></PageHeader>} />
    </Route>
    <Route path="admin" element={<RequireRole role="admin" />}>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="analytics" element={<Overview analytics />} />
        <Route path="taxonomy" element={<TaxonomyPage />} />
        <Route path="taxonomy/:brandSlug" element={<AdminBrandPage />} />
        <Route path="settings" element={<GeneralSettings />} />
        <Route path="products" element={<ProductCatalog />} />
        <Route path="products/:productId" element={<ProductPage />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/:customerId" element={<CustomerPage />} />
        <Route path="orders" element={<Orders />} />
        <Route path="orders/:orderId" element={<OrderPage />} />
        <Route path="reviews" element={<StoreReviewsAdmin />} />
        <Route path="reviews/academic" element={<Reviews />} />
        <Route path="reviews/:reviewId" element={<ReviewPage />} />
        <Route path="recommendations" element={<RecommendationEngine />} />
        <Route path="graph" element={<GraphExplorer />} />
        <Route path="algorithms" element={<AlgorithmComparison />} />
        <Route path="performance" element={<DatabasePerformance />} />
        <Route path="system" element={<SystemHealthPage />} />
        <Route path="store/categories" element={<TaxonomyPage key="categories" scope="categories" />} />
        <Route path="store/brands" element={<TaxonomyPage key="brands" scope="brands" />} />
        <Route path="store/brands/:brandSlug" element={<AdminBrandPage />} />
        <Route path="store/products" element={<StoreCatalogAdmin />} />
        <Route path="store/products/new" element={<ManageProductPage key="new" />} />
        <Route path="store/products/:productId" element={<ManageProductPage />} />
        <Route path="store/customers" element={<ManageCustomers />} />
        <Route path="store/orders" element={<ManageOrders />} />
        <Route path="store/orders/:orderId" element={<ManageOrderPage />} />
        <Route path="*" element={<PageHeader title={t("Page not found")}><Link className="primary-link" to="/admin">{t("Back to administration")}</Link></PageHeader>} />
      </Route>
    </Route>
  </Routes></Suspense></CartProvider></div>
}
