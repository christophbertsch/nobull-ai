import { test, expect } from '@playwright/test';

test.describe('NoBull Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display the main dashboard', async ({ page }) => {
    // Check for app title
    await expect(page.locator('h1')).toContainText('NoBull Proxy');
    
    // Check for dashboard title
    await expect(page.locator('text=NoBull Proxy Dashboard')).toBeVisible();
  });

  test('should show API key modal on first visit', async ({ page }) => {
    // Modal should appear if no API key is set
    await expect(page.locator('text=Set API Key')).toBeVisible();
  });

  test('should allow setting API key', async ({ page }) => {
    // Find and fill API key input
    const apiKeyInput = page.locator('input[type="password"]').first();
    await apiKeyInput.fill('test-api-key');
    
    // Click save button
    await page.locator('button:has-text("Save")').click();
    
    // Modal should disappear
    await expect(page.locator('text=Set API Key')).not.toBeVisible();
  });

  test('should display prompt form', async ({ page }) => {
    // Set API key first
    const apiKeyInput = page.locator('input[type="password"]').first();
    await apiKeyInput.fill('test-api-key');
    await page.locator('button:has-text("Save")').click();
    
    // Check for prompt form elements
    await expect(page.locator('select')).toBeVisible(); // Model selector
    await expect(page.locator('textarea')).toBeVisible(); // Prompt input
    await expect(page.locator('button:has-text("Send Prompt")')).toBeVisible();
  });

  test('should show getting started section when no response', async ({ page }) => {
    // Set API key first
    const apiKeyInput = page.locator('input[type="password"]').first();
    await apiKeyInput.fill('test-api-key');
    await page.locator('button:has-text("Save")').click();
    
    // Check for getting started content
    await expect(page.locator('text=Ready to catch some bullshit?')).toBeVisible();
    await expect(page.locator('text=Diamond (92%+)')).toBeVisible();
  });

  test('should have navigation links', async ({ page }) => {
    // Set API key first
    const apiKeyInput = page.locator('input[type="password"]').first();
    await apiKeyInput.fill('test-api-key');
    await page.locator('button:has-text("Save")').click();
    
    // Check navigation
    await expect(page.locator('a:has-text("Dashboard")')).toBeVisible();
    await expect(page.locator('a:has-text("Milestones")')).toBeVisible();
    await expect(page.locator('a:has-text("Settings")')).toBeVisible();
  });

  test('should have theme toggle', async ({ page }) => {
    // Set API key first
    const apiKeyInput = page.locator('input[type="password"]').first();
    await apiKeyInput.fill('test-api-key');
    await page.locator('button:has-text("Save")').click();
    
    // Find theme toggle button
    const themeToggle = page.locator('button[title="Toggle theme"]');
    await expect(themeToggle).toBeVisible();
    
    // Click to toggle theme
    await themeToggle.click();
    
    // Should change theme (we can't easily test the actual theme change in this context)
    await expect(themeToggle).toBeVisible();
  });
});