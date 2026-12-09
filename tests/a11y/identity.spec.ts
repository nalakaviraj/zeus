import { test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('login and public setup page have no detected serious accessibility violations', async ({
  page,
}) => {
  for (const path of ['/admin/login', '/']) {
    await page.goto(path)
    const result = await new AxeBuilder({ page }).analyze()
    const serious = result.violations.filter(
      (violation) =>
        violation.impact === 'serious' || violation.impact === 'critical',
    )
    if (serious.length)
      throw new Error(
        `${path}: ${serious.map((violation) => violation.id).join(', ')}`,
      )
  }
})

test('account management has no detected serious accessibility violations', async ({
  page,
}) => {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(process.env.ZEUS_TEST_OWNER_EMAIL!)
  await page.getByLabel('Password').fill(process.env.ZEUS_TEST_OWNER_PASSWORD!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.goto('/admin/users')
  const result = await new AxeBuilder({ page }).analyze()
  const serious = result.violations.filter(
    (violation) =>
      violation.impact === 'serious' || violation.impact === 'critical',
  )
  if (serious.length)
    throw new Error(serious.map((violation) => violation.id).join(', '))
})
