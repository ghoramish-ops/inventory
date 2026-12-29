'use strict';

const { test, expect } = require('@playwright/test');

const ROUTES = [
  '/dashboard', '/stations', '/calendar', '/appointments',
  '/clients', '/memberships', '/services', '/staff',
  '/checkout', '/inventory', '/financials', '/reports',
  '/settings', '/settings/appearance'
];

test.describe('Coravie PRO salon management', () => {
  test('all advertised pages render directly without authentication', async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator('#mainContent h1'), `heading for ${route}`).toBeVisible();
      expect(page.url()).toContain(route);
    }
  });

  test('inventory page renders products and stock controls', async ({ page }) => {
    await page.goto('/inventory');
    await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'SKU' })).toBeVisible();
    await expect(page.locator('[data-inv]').first()).toBeVisible();
    await expect(page.locator('[data-reord]').first()).toBeVisible();
  });

  test('layout remains usable on mobile and desktop', async ({ page }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await page.goto('/inventory');
      await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();
      await expect(page.locator('#mainContent')).toBeVisible();
    }
  });
});
