'use strict';

const { test, expect } = require('@playwright/test');

const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '390x844', width: 390, height: 844 },
  { name: '375x812', width: 375, height: 812 }
];

const ROUTES = [
  '/dashboard', '/time', '/attendance', '/employees',
  '/projects', '/tasks', '/office', '/leave',
  '/reports', '/settings/profile', '/settings/appearance'
];

test.describe('Horalo Clone — Login-Free E2E', () => {
  test('opens directly to dashboard with zero login controls', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.locator('h1')).toContainText('Good afternoon');
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    expect(page.url()).toContain('/dashboard');
  });

  test('all routes load directly without auth redirect', async ({ page }) => {
    for (const r of ROUTES) {
      await page.goto(r);
      await expect(page.locator('h1')).toBeVisible();
      expect(page.url()).toContain(r);
    }
  });

  test('no horizontal overflow across all 6 viewports', async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/dashboard');
      await expect(page.locator('h1')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Horizontal overflow at ${vp.name}`).toBe(false);
    }
  });

  test('time entry form validates empty submission and creates record', async ({ page }) => {
    await page.goto('/time');
    await page.click('#newTimeBtn');
    await page.click('#submitBtn');
    await expect(page.locator('[data-err="task_title"]')).not.toBeEmpty();

    const taskName = `PW Test Entry ${Date.now()}`;
    await page.fill('#te-title', taskName);
    await page.fill('#te-dur', '45');
    await page.click('#submitBtn');
    await expect(page.locator('.toast')).toContainText('Time entry logged');
    await page.reload();
    await expect(page.locator('body')).toContainText(taskName);
  });
});
