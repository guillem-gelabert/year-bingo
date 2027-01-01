import { test, expect } from '@playwright/test'

test('home page loads', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: /Year Bingo/i })).toBeVisible()
  const login = page.getByRole('link', { name: 'Inicia sessió' })
  await expect(login).toBeVisible()
  await expect(login).toHaveAttribute('href', '/login')
})

test('login page without token shows guidance', async ({ page }) => {
  await page.goto('/login', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: '🎯 Inici de sessió — Year Bingo' })).toBeVisible()
  await expect(
    page.getByText("No s'ha trobat cap token a l'URL. Utilitza l'enllaç d'inici de sessió que t'han proporcionat."),
  ).toBeVisible()
})

