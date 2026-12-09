import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const ownerEmail = process.env.ZEUS_TEST_OWNER_EMAIL!
const ownerPassword = process.env.ZEUS_TEST_OWNER_PASSWORD!
const editorEmail = process.env.ZEUS_TEST_EDITOR_EMAIL!
const editorPassword = process.env.ZEUS_TEST_EDITOR_PASSWORD!

test('owner signs in and sees account controls in the left sidebar', async ({
  page,
}) => {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(ownerEmail)
  await page.getByLabel('Password').fill(ownerPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Zeus admin' })).toBeVisible()
  await expect(page.getByText('Signed in as owner.')).toBeVisible()
  await mkdir('review/images', { recursive: true })
  await page.screenshot({
    path: 'review/images/stage1-admin.png',
    fullPage: true,
  })
  await page
    .getByRole('navigation', { name: 'Admin menu' })
    .getByRole('link', { name: 'Users and keys' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Users and keys' }),
  ).toBeVisible()
  await expect(
    page.getByRole('table').first().getByText(editorEmail),
  ).toBeVisible()
  await page
    .getByRole('row')
    .filter({ hasText: ownerEmail })
    .getByRole('button', { name: 'Disable' })
    .click()
  await expect(
    page.getByRole('row').filter({ hasText: ownerEmail }).getByRole('alert'),
  ).toHaveText('The last active owner cannot be disabled or changed to editor.')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/admin\/login$/)
  await page.goto('/admin/users')
  await expect(page).toHaveURL(/\/admin\/login$/)
})

test('editor signs in without account controls', async ({ page }) => {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(editorEmail)
  await page.getByLabel('Password').fill(editorPassword)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Signed in as editor.')).toBeVisible()
  await expect(
    page
      .getByRole('navigation', { name: 'Admin menu' })
      .getByRole('link', { name: 'Users and keys' }),
  ).toHaveCount(0)
  await page.goto('/admin/users')
  await expect(page).toHaveURL(/\/admin$/)
})
