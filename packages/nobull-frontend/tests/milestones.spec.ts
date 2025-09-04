import { test, expect } from '@playwright/test';

test.describe('Milestones Page', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to milestones page
    await page.goto('/milestones');
    
    // Set API key if modal appears
    const apiKeyModal = page.locator('text=Set API Key');
    if (await apiKeyModal.isVisible()) {
      const apiKeyInput = page.locator('[data-testid="api-key-modal-input"]');
      await apiKeyInput.fill('test-api-key');
      await page.locator('button:has-text("Save")').click();
    }
  });

  test('should display milestones page header', async ({ page }) => {
    await expect(page.locator('h1:has-text("Milestones")')).toBeVisible();
    await expect(page.locator('text=Track project milestones')).toBeVisible();
  });

  test('should show new milestone button', async ({ page }) => {
    await expect(page.locator('[data-testid="new-milestone-button"]')).toBeVisible();
  });

  test('should show empty state when no milestones', async ({ page }) => {
    // Check for empty state
    await expect(page.locator('text=No milestones yet')).toBeVisible();
    await expect(page.locator('text=Create your first milestone')).toBeVisible();
  });

  test('should show milestone form when clicking new milestone', async ({ page }) => {
    await page.locator('[data-testid="new-milestone-button"]').click();
    
    // Form should be visible
    await expect(page.locator('input[placeholder*="title"]')).toBeVisible();
    await expect(page.locator('textarea[placeholder*="description"]')).toBeVisible();
    await expect(page.locator('input[placeholder*="https://example.com/proof"]')).toBeVisible();
  });

  test('should allow canceling milestone form', async ({ page }) => {
    await page.locator('[data-testid="new-milestone-button"]').click();
    await page.locator('[data-testid="new-milestone-button"]').click();
    
    // Form should be hidden
    await expect(page.locator('input[placeholder*="title"]')).not.toBeVisible();
  });

  test('should require title for milestone creation', async ({ page }) => {
    await page.locator('[data-testid="new-milestone-button"]').click();
    
    const createButton = page.locator('[data-testid="submit-milestone-button"]');
    await expect(createButton).toBeDisabled();
    
    // Fill title and button should be enabled
    await page.locator('input[placeholder*="title"]').fill('Test Milestone');
    await expect(createButton).toBeEnabled();
  });

  test('should validate form inputs', async ({ page }) => {
    await page.locator('[data-testid="new-milestone-button"]').click();
    
    // Fill form with valid data
    await page.locator('input[placeholder*="title"]').fill('Test Milestone');
    await page.locator('textarea[placeholder*="description"]').fill('Test description');
    await page.locator('input[placeholder*="https://example.com/proof"]').fill('https://example.com/proof');
    
    // Create button should be enabled
    await expect(page.locator('[data-testid="submit-milestone-button"]')).toBeEnabled();
  });

  test('should navigate back to milestones when clicking navigation link', async ({ page }) => {
    // Go to dashboard first
    await page.goto('/');
    
    // Click milestones link
    await page.locator('a:has-text("Milestones")').click();
    
    // Should be on milestones page
    await expect(page.locator('h1:has-text("Milestones")')).toBeVisible();
    await expect(page.url()).toContain('/milestones');
  });
});