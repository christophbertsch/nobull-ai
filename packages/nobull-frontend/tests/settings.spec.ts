import { test, expect } from '@playwright/test';

test.describe('Settings Page', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to settings page
    await page.goto('/settings');
    
    // Set API key if modal appears
    const apiKeyModal = page.locator('text=Set API Key');
    if (await apiKeyModal.isVisible()) {
      const apiKeyInput = page.locator('[data-testid="api-key-modal-input"]');
      await apiKeyInput.fill('test-api-key');
      await page.locator('[data-testid="api-key-modal-save-button"]').click();
    }
  });

  test('should display settings page header', async ({ page }) => {
    await expect(page.locator('h1:has-text("Settings")')).toBeVisible();
    await expect(page.locator('text=Configure your NoBull Proxy')).toBeVisible();
  });

  test('should show connection settings section', async ({ page }) => {
    await expect(page.locator('h2:has-text("Connection Settings")')).toBeVisible();
    await expect(page.locator('text=Proxy Base URL')).toBeVisible();
    await expect(page.locator('text=API Key')).toBeVisible();
  });

  test('should display proxy base URL input', async ({ page }) => {
    const urlInput = page.locator('input[placeholder="http://localhost:8787"]');
    await expect(urlInput).toBeVisible();
    await expect(urlInput).toHaveValue(/localhost:8787/);
  });

  test('should show API key section with toggle visibility', async ({ page }) => {
    // API key input should be password type by default
    const apiKeyInput = page.locator('input[readonly]').first();
    await expect(apiKeyInput).toHaveAttribute('type', 'password');
    
    // Find and click visibility toggle
    const toggleButton = page.locator('button').filter({ hasText: /👁️|🙈/ }).first();
    await toggleButton.click();
    
    // Should now be text type
    await expect(apiKeyInput).toHaveAttribute('type', 'text');
  });

  test('should allow updating API key', async ({ page }) => {
    const newKeyInput = page.locator('input[placeholder="Enter new API key..."]');
    const updateButton = page.locator('button:has-text("Update")').last();
    
    await expect(newKeyInput).toBeVisible();
    await expect(updateButton).toBeDisabled();
    
    // Fill new key
    await newKeyInput.fill('new-test-key');
    await expect(updateButton).toBeEnabled();
  });

  test('should show connection status', async ({ page }) => {
    await expect(page.locator('text=Connection Status')).toBeVisible();
    await expect(page.locator('button:has-text("Test Connection")')).toBeVisible();
  });

  test('should display appearance settings', async ({ page }) => {
    await expect(page.locator('h2:has-text("Appearance")')).toBeVisible();
    await expect(page.locator('text=Theme')).toBeVisible();
  });

  test('should have light and dark theme buttons', async ({ page }) => {
    await expect(page.locator('button:has-text("Light")')).toBeVisible();
    await expect(page.locator('button:has-text("Dark")')).toBeVisible();
  });

  test('should allow theme switching', async ({ page }) => {
    const lightButton = page.locator('button:has-text("Light")');
    const darkButton = page.locator('button:has-text("Dark")');
    
    // Both should be clickable
    await expect(lightButton).toBeVisible();
    await expect(darkButton).toBeVisible();
    
    // Click dark theme
    await darkButton.click();
    // Should remain visible after click
    await expect(darkButton).toBeVisible();
  });

  test('should show about section', async ({ page }) => {
    await expect(page.locator('h2:has-text("About")')).toBeVisible();
    await expect(page.locator('text=NoBull Proxy')).toBeVisible();
    await expect(page.locator('text=evidence-based LLM proxy')).toBeVisible();
  });

  test('should display feature descriptions', async ({ page }) => {
    await expect(page.locator('text=evidence validation')).toBeVisible();
    await expect(page.locator('text=milestone tracking')).toBeVisible();
    await expect(page.locator('text=Gemify scoring')).toBeVisible();
  });

  test('should navigate from other pages', async ({ page }) => {
    // Go to dashboard first
    await page.goto('/');
    
    // Click settings link
    await page.locator('a:has-text("Settings")').click();
    
    // Should be on settings page
    await expect(page.locator('h1:has-text("Settings")')).toBeVisible();
    await expect(page.url()).toContain('/settings');
  });
});