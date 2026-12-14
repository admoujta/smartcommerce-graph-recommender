import { expect, test } from '@playwright/test'
import { adminLogin, hasAdmin } from './auth'

const fakePassword = 'SmartCommerce browser test password!'

test('a shopper registers, checks out, gets graph recommendations, and writes a review', async ({ page }) => {
  const run = Date.now()
  const email = `shopper-${run}@example.test`
  const review = `An excellent simulated purchase, reference ${run}.`
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Good design belongs in everyday life.' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Forest-green headphones/ })).toBeVisible()
  await page.getByRole('combobox', { name: 'Search the store' }).fill('P0001')
  await page.getByRole('combobox', { name: 'Search the store' }).press('Enter')
  await page.getByRole('link', { name: 'Lenovo ThinkPad T14 Gen 5', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Similar products' })).toBeVisible()
  await page.locator('.store-product-info').getByRole('button', { name: 'Add to cart' }).click()
  await page.getByRole('button', { name: 'Cart, 1 item' }).click()
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible()
  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByRole('button', { name: /New to SmartCommerce/ }).click()
  await page.getByLabel('Name', { exact: true }).fill('Browser Test Shopper')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(fakePassword)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Checkout', exact: true })).toBeVisible()
  await page.getByLabel('Street address', { exact: true }).fill('1 Fictional Street')
  await page.getByLabel('City', { exact: true }).fill('Rabat')
  await page.getByRole('radio', { name: 'Decline simulated payment' }).check()
  await page.getByRole('button', { name: 'Place simulated order' }).click()
  await expect(page.getByRole('alert')).toContainText('simulated payment was declined')
  await page.getByRole('radio', { name: 'Approve simulated payment' }).check()
  await page.getByRole('button', { name: 'Place simulated order' }).click()
  await expect(page.getByRole('heading', { name: 'Order details' })).toBeVisible()
  await expect(page.getByText('Order placed with an approved simulated payment.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cart, 0 items' })).toBeVisible()
  await page.getByRole('link', { name: 'Shop your recommendations' }).click()
  await expect(page.getByRole('heading', { name: 'Picked for you' })).toBeVisible()

  await page.getByRole('link', { name: 'My account' }).first().click()
  await expect(page.getByRole('heading', { name: 'Purchase history' })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.goto('/products/P0001')
  await page.getByText('Write or update your review', { exact: true }).click()
  await page.getByLabel('Review', { exact: true }).fill(review)
  await page.getByRole('button', { name: 'Save review' }).click()
  await expect(page.getByText('Your review was saved.')).toBeVisible()
  await expect(page.getByText(review, { exact: true })).toBeVisible()

  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Admin sign-in' })).toBeVisible()
  expect((await page.request.get('/api/admin/orders')).status()).toBe(403)
})

test('an administrator edits catalog visibility and publishes a recommendation strategy', async ({ page }) => {
  test.skip(!hasAdmin, 'Set browser test administrator credentials')
  await adminLogin(page)
  await expect(page.getByRole('heading', { name: 'Storefront activity' })).toBeVisible()
  await page.getByRole('link', { name: 'Products', exact: true }).click()
  await page.getByRole('link', { name: 'Add product' }).click()
  const name = `Browser demo headphones ${Date.now()}`
  await page.getByLabel('Product name', { exact: true }).fill(name)
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('CAT004')
  await page.getByRole('combobox', { name: 'Brand', exact: true }).selectOption('sony')
  await page.getByLabel('Price (MAD)', { exact: true }).fill('12.50')
  await page.getByLabel('Available stock', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Save product' }).click()
  await page.getByRole('searchbox', { name: 'Search storefront products' }).fill(name)
  await page.getByRole('link', { name, exact: true }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Visible on the storefront' }).uncheck()
  await page.getByRole('button', { name: 'Save product' }).click()
  await page.getByRole('searchbox', { name: 'Search storefront products' }).fill(name)
  await expect(page.getByText('Archived', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Recommendation Engine', exact: true }).click()
  const setting = page.getByRole('combobox', { name: 'Storefront algorithm' })
  await setting.selectOption('hybrid')
  await page.getByRole('slider', { name: 'Storefront Jaccard weight' }).press('End')
  await page.getByRole('slider', { name: 'Storefront Jaccard weight' }).press('ArrowLeft')
  await expect(page.getByText('95%', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Save storefront strategy' }).click()
  await expect(page.getByText('Storefront strategy saved.')).toBeVisible()
  await page.getByRole('link', { name: 'Customers', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Manage shoppers' })).toBeVisible()
  await page.getByRole('link', { name: 'Orders', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Manage live orders' })).toBeVisible()
})

test('an administrator fulfills an order through its interactive graph view', async ({ page, playwright, baseURL }) => {
  test.skip(!hasAdmin, 'Set browser test administrator credentials')
  const shopper = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { 'X-SmartCommerce-Action': '1' } })
  const registration = await shopper.post('/api/auth/register', {
    data: { name: 'Graph Test Shopper', email: `graph-${Date.now()}@example.test`, password: fakePassword },
  })
  expect(registration.status()).toBe(201)
  const checkout = await shopper.post('/api/shop/checkout', {
    data: {
      request_id: crypto.randomUUID(), recipient: 'Graph Test Shopper', address: '21 Fictional Avenue',
      city: 'Meknes', items: [{ product_id: 'P0001', quantity: 1 }], payment: 'approve',
    },
  })
  expect(checkout.status()).toBe(201)
  const order = await checkout.json()
  await shopper.dispose()

  await adminLogin(page, `/admin/store/orders/${order.order_id}`)
  await expect(page.getByRole('heading', { name: 'Demo purchase graph' })).toBeVisible()
  await expect(page.locator('.graph-canvas canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'Mark as shipped' }).click()
  await page.getByRole('button', { name: 'Mark as delivered' }).click()
  await expect(page.getByText('Delivered', { exact: true })).toBeVisible()
})

test('the storefront supports mobile navigation without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Good design belongs in everyday life.' })).toBeVisible()
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('navigation', { name: 'Store navigation' }).getByRole('link', { name: 'Shop', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Shop the catalog' })).toBeVisible()
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('searchbox', { name: 'Search products' })).toBeVisible()
})
