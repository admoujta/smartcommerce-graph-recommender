import { expect, type Page } from '@playwright/test'

const adminEmail = process.env.PLAYWRIGHT_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL
const adminPassword = process.env.PLAYWRIGHT_ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD

export const hasAdmin = Boolean(adminEmail && adminPassword)

export async function adminLogin(page: Page, destination = '/admin') {
  await page.goto(destination)
  await expect(page.getByRole('heading', { name: 'Admin sign-in' })).toBeVisible()
  await page.getByLabel('Email', { exact: true }).fill(adminEmail!)
  await page.getByLabel('Password', { exact: true }).fill(adminPassword!)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible()
}
