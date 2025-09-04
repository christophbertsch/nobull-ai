import { test, expect } from '@playwright/test';

test.describe('NoBull AI Visual Design Tests', () => {
  
  test('should capture beautiful Anthropic-inspired dashboard', async ({ page }) => {
    // Navigate to the app
    await page.goto('/');
    
    // Wait for the page to load completely
    await page.waitForLoadState('networkidle');
    
    // Wait a bit for animations to settle
    await page.waitForTimeout(2000);
    
    // Take full page screenshot
    await page.screenshot({
      path: 'test-results/dashboard-full.png',
      fullPage: true
    });
    
    // Check if API key modal is visible and take a screenshot
    const modal = page.locator('[data-testid="api-key-modal-input"]');
    if (await modal.isVisible()) {
      await page.screenshot({
        path: 'test-results/auth-modal.png',
        clip: { x: 0, y: 0, width: 1200, height: 800 }
      });
      
      // Enter API key to see the main interface
      await modal.fill('pa52e4d41b7c8ff589ff697fc97f1c7c657831bd3e510cdcf51ba23556fca22b3');
      await page.click('[data-testid="api-key-modal-save-button"]');
      
      // Wait for modal to close and page to load
      await page.waitForTimeout(3000);
      
      // Take screenshot of authenticated dashboard
      await page.screenshot({
        path: 'test-results/authenticated-dashboard.png',
        fullPage: true
      });
    }
    
    // Test theme toggle
    await page.click('.theme-toggle');
    await page.waitForTimeout(1000);
    
    // Take dark mode screenshot
    await page.screenshot({
      path: 'test-results/dark-mode.png',
      fullPage: true
    });
    
    // Switch back to light mode
    await page.click('.theme-toggle');
    await page.waitForTimeout(1000);
    
    // Test navigation
    await page.click('text=Milestones');
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: 'test-results/milestones-page.png',
      fullPage: true
    });
    
    await page.click('text=Settings');
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: 'test-results/settings-page.png',
      fullPage: true
    });
    
    // Go back to dashboard
    await page.click('text=Dashboard');
    await page.waitForTimeout(2000);
    
    // Test prompt submission if backend is available
    const promptTextarea = page.locator('#prompt-input');
    if (await promptTextarea.isVisible()) {
      await promptTextarea.fill('What is evidence-based AI and how does it improve response quality?');
      await page.click('text=Submit for Validation');
      
      // Wait for response
      await page.waitForTimeout(5000);
      
      // Take screenshot with response
      await page.screenshot({
        path: 'test-results/response-with-evidence.png',
        fullPage: true
      });
    }
  });
  
  test('should capture responsive design on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 812 });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    // Mobile screenshots
    await page.screenshot({
      path: 'test-results/mobile-dashboard.png',
      fullPage: true
    });
    
    // Test mobile navigation if menu exists
    const mobileMenu = page.locator('.mobile-menu, .hamburger, [aria-label="Menu"]');
    if (await mobileMenu.isVisible()) {
      await mobileMenu.click();
      await page.waitForTimeout(500);
      
      await page.screenshot({
        path: 'test-results/mobile-menu.png',
        fullPage: true
      });
    }
  });
});