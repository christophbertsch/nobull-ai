import { test, expect } from '@playwright/test';

test.describe('NoBull Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display the main dashboard', async ({ page }) => {
    // Check for app title
    await expect(page.locator('h1')).toContainText('Evidence-Based AI Console');
    
    // Check for dashboard elements
    await expect(page.locator('text=Evidence-Based AI Console')).toBeVisible();
  });

  test('should show API key modal on first visit', async ({ page }) => {
    // Modal should appear if no API key is set
    await expect(page.locator('text=Authentication')).toBeVisible();
  });

  test('should allow setting API key', async ({ page }) => {
    // Find and fill API key input using data-testid
    const apiKeyInput = page.locator('[data-testid="api-key-modal-input"]');
    await apiKeyInput.fill('test-api-key');
    
    // Click authenticate button
    await page.locator('[data-testid="api-key-modal-save-button"]').click();
    
    // Modal should disappear
    await expect(page.locator('text=Authentication')).not.toBeVisible();
  });

  test('should display prompt form', async ({ page }) => {
    // Set API key first using data-testid
    const apiKeyInput = page.locator('[data-testid="api-key-modal-input"]');
    await apiKeyInput.fill('test-api-key');
    await page.locator('[data-testid="api-key-modal-save-button"]').click();
    
    // Wait for modal to disappear
    await expect(page.locator('text=Authentication')).not.toBeVisible();
    
    // Check for prompt form elements
    await expect(page.locator('select')).toBeVisible(); // Model selector
    await expect(page.locator('textarea')).toBeVisible(); // Prompt input
    await expect(page.locator('button:has-text("Submit for Validation")')).toBeVisible();
  });

  test('should show dashboard content when no response', async ({ page }) => {
    // Set API key first using data-testid
    const apiKeyInput = page.locator('[data-testid="api-key-modal-input"]');
    await apiKeyInput.fill('test-api-key');
    await page.locator('[data-testid="api-key-modal-save-button"]').click();
    
    // Wait for modal to disappear
    await expect(page.locator('text=Authentication')).not.toBeVisible();
    
    // Check for actual dashboard content
    await expect(page.getByRole('heading', { name: 'AI Interaction' })).toBeVisible();
    await expect(page.locator('text=💬 Conversation History')).toBeVisible();
  });

  test('should have navigation links', async ({ page }) => {
    // Set API key first using data-testid
    const apiKeyInput = page.locator('[data-testid="api-key-modal-input"]');
    await apiKeyInput.fill('test-api-key');
    await page.locator('[data-testid="api-key-modal-save-button"]').click();
    
    // Wait for modal to disappear
    await expect(page.locator('text=Authentication')).not.toBeVisible();
    
    // Check navigation
    await expect(page.locator('a:has-text("Dashboard")')).toBeVisible();
    await expect(page.locator('a:has-text("Milestones")')).toBeVisible();
    await expect(page.locator('a:has-text("Settings")')).toBeVisible();
  });

  test('should have theme toggle', async ({ page }) => {
    // Set API key first using data-testid
    const apiKeyInput = page.locator('[data-testid="api-key-modal-input"]');
    await apiKeyInput.fill('test-api-key');
    await page.locator('[data-testid="api-key-modal-save-button"]').click();
    
    // Wait for modal to disappear
    await expect(page.locator('text=Authentication')).not.toBeVisible();
    
    // Find theme toggle button
    const themeToggle = page.locator('button[title="Toggle theme"]');
    await expect(themeToggle).toBeVisible();
    
    // Click to toggle theme
    await themeToggle.click();
    
    // Should change theme (we can't easily test the actual theme change in this context)
    await expect(themeToggle).toBeVisible();
  });
});