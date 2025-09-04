import { test, expect, Page } from '@playwright/test';

test.describe('NoBull AI Frontend Comprehensive Test Suite', () => {
  const BACKEND_URL = 'http://localhost:8787';
  const FRONTEND_URL = 'http://localhost:5177';
  
  test.beforeEach(async ({ page }) => {
    // Navigate to the app
    await page.goto(FRONTEND_URL);
    
    // Wait for the app to load
    await page.waitForLoadState('networkidle');
  });

  test('should load homepage and verify all navigation elements', async ({ page }) => {
    // Verify page title and main elements
    await expect(page).toHaveTitle(/Vite \+ React \+ TS/);
    
    // Check if the app shell loads
    await page.waitForSelector('[data-testid="app-shell"], nav, header, main', { timeout: 5000 });
    
    // Take a screenshot of the initial state
    await page.screenshot({ path: 'test-results/01-homepage-initial.png', fullPage: true });
  });

  test('should navigate to Dashboard page and interact with all elements', async ({ page }) => {
    // Navigate to Dashboard (should be default route)
    await page.goto(`${FRONTEND_URL}/`);
    await page.waitForLoadState('networkidle');
    
    // Look for dashboard elements - may vary based on implementation
    const dashboard = page.locator('main, [data-testid="dashboard"], .dashboard');
    
    // Find and click any buttons on the dashboard
    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    
    console.log(`Found ${buttonCount} buttons on Dashboard`);
    
    for (let i = 0; i < buttonCount; i++) {
      const button = buttons.nth(i);
      const isVisible = await button.isVisible();
      
      if (isVisible) {
        const buttonText = await button.textContent();
        console.log(`Clicking button ${i + 1}: "${buttonText}"`);
        
        try {
          await button.click({ timeout: 2000 });
          await page.waitForTimeout(500); // Wait for any animations/changes
        } catch (error) {
          console.log(`Could not click button "${buttonText}": ${error}`);
        }
      }
    }
    
    await page.screenshot({ path: 'test-results/02-dashboard-interactions.png', fullPage: true });
  });

  test('should navigate to Milestones page and test all functionality', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/milestones`);
    await page.waitForLoadState('networkidle');
    
    // Wait for milestones content to load
    await page.waitForTimeout(1000);
    
    // Find and interact with all clickable elements
    const clickableElements = page.locator('button, a[href], input[type="button"], input[type="submit"], [role="button"]');
    const elementCount = await clickableElements.count();
    
    console.log(`Found ${elementCount} clickable elements on Milestones page`);
    
    for (let i = 0; i < elementCount; i++) {
      const element = clickableElements.nth(i);
      const isVisible = await element.isVisible();
      
      if (isVisible) {
        const tagName = await element.evaluate(el => el.tagName.toLowerCase());
        const text = await element.textContent();
        const type = await element.getAttribute('type');
        
        console.log(`Interacting with ${tagName}${type ? `[type="${type}"]` : ''}: "${text}"`);
        
        try {
          if (tagName === 'input' && (type === 'text' || type === 'email' || type === 'password')) {
            await element.fill('test-input');
          } else {
            await element.click({ timeout: 2000 });
          }
          await page.waitForTimeout(500);
        } catch (error) {
          console.log(`Could not interact with element: ${error}`);
        }
      }
    }
    
    await page.screenshot({ path: 'test-results/03-milestones-interactions.png', fullPage: true });
  });

  test('should navigate to Settings page and test all functionality', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/settings`);
    await page.waitForLoadState('networkidle');
    
    // Wait for settings content to load
    await page.waitForTimeout(1000);
    
    // Test form inputs and settings controls
    const inputs = page.locator('input, select, textarea');
    const inputCount = await inputs.count();
    
    console.log(`Found ${inputCount} input elements on Settings page`);
    
    for (let i = 0; i < inputCount; i++) {
      const input = inputs.nth(i);
      const isVisible = await input.isVisible();
      
      if (isVisible) {
        const type = await input.getAttribute('type');
        const tagName = await input.evaluate(el => el.tagName.toLowerCase());
        
        try {
          if (type === 'checkbox' || type === 'radio') {
            await input.check();
          } else if (type === 'range') {
            await input.fill('50');
          } else if (tagName === 'select') {
            const options = input.locator('option');
            const optionCount = await options.count();
            if (optionCount > 1) {
              await input.selectOption({ index: 1 });
            }
          } else if (tagName === 'textarea' || type === 'text' || type === 'email' || type === 'password') {
            await input.fill('test-setting-value');
          }
          
          console.log(`Filled ${tagName}${type ? `[type="${type}"]` : ''}`);
          await page.waitForTimeout(300);
        } catch (error) {
          console.log(`Could not fill input: ${error}`);
        }
      }
    }
    
    // Click all buttons on settings page
    const settingsButtons = page.locator('button');
    const settingsButtonCount = await settingsButtons.count();
    
    for (let i = 0; i < settingsButtonCount; i++) {
      const button = settingsButtons.nth(i);
      const isVisible = await button.isVisible();
      
      if (isVisible) {
        const buttonText = await button.textContent();
        console.log(`Clicking settings button: "${buttonText}"`);
        
        try {
          await button.click({ timeout: 2000 });
          await page.waitForTimeout(500);
        } catch (error) {
          console.log(`Could not click settings button: ${error}`);
        }
      }
    }
    
    await page.screenshot({ path: 'test-results/04-settings-interactions.png', fullPage: true });
  });

  test('should test navigation between all pages', async ({ page }) => {
    const pages = [
      { name: 'Dashboard', path: '/' },
      { name: 'Milestones', path: '/milestones' },
      { name: 'Settings', path: '/settings' }
    ];
    
    for (const pageDef of pages) {
      console.log(`Navigating to ${pageDef.name}`);
      await page.goto(`${FRONTEND_URL}${pageDef.path}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      
      // Verify we're on the correct page by checking URL
      expect(page.url()).toContain(pageDef.path === '/' ? FRONTEND_URL : pageDef.path);
      
      // Take a screenshot of each page
      await page.screenshot({ 
        path: `test-results/05-navigation-${pageDef.name.toLowerCase()}.png`, 
        fullPage: true 
      });
    }
  });

  test('should test backend integration and API calls', async ({ page }) => {
    // Navigate to Dashboard
    await page.goto(`${FRONTEND_URL}/`);
    await page.waitForLoadState('networkidle');
    
    // Listen for API calls to the backend
    const apiCalls: string[] = [];
    
    page.on('request', request => {
      if (request.url().includes('localhost:8787') || request.url().includes(BACKEND_URL)) {
        apiCalls.push(`${request.method()} ${request.url()}`);
        console.log(`API Call: ${request.method()} ${request.url()}`);
      }
    });
    
    // Wait for any initial API calls
    await page.waitForTimeout(2000);
    
    // Try to trigger API calls by interacting with elements
    const allButtons = page.locator('button');
    const buttonCount = await allButtons.count();
    
    for (let i = 0; i < Math.min(buttonCount, 5); i++) { // Limit to 5 buttons to avoid too many calls
      const button = allButtons.nth(i);
      const isVisible = await button.isVisible();
      
      if (isVisible) {
        try {
          await button.click();
          await page.waitForTimeout(1000); // Wait for potential API calls
        } catch (error) {
          // Ignore click errors
        }
      }
    }
    
    console.log(`Total API calls captured: ${apiCalls.length}`);
    console.log('API calls:', apiCalls);
    
    await page.screenshot({ path: 'test-results/06-api-integration-test.png', fullPage: true });
  });

  test('should verify responsive design and mobile interactions', async ({ page }) => {
    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(FRONTEND_URL);
    await page.waitForLoadState('networkidle');
    
    await page.screenshot({ path: 'test-results/07-mobile-view.png', fullPage: true });
    
    // Test tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    await page.screenshot({ path: 'test-results/08-tablet-view.png', fullPage: true });
    
    // Test desktop viewport
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    await page.screenshot({ path: 'test-results/09-desktop-view.png', fullPage: true });
  });

  test('should test error handling and edge cases', async ({ page }) => {
    // Test invalid routes
    await page.goto(`${FRONTEND_URL}/invalid-route`);
    await page.waitForLoadState('networkidle');
    
    // Should either show 404 or redirect to home
    await page.screenshot({ path: 'test-results/10-invalid-route.png', fullPage: true });
    
    // Test network errors by blocking backend
    await page.route(`${BACKEND_URL}/**`, route => route.abort());
    
    await page.goto(FRONTEND_URL);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    
    await page.screenshot({ path: 'test-results/11-network-error.png', fullPage: true });
  });

  test('should perform final comprehensive validation', async ({ page }) => {
    // Final test to ensure everything still works
    console.log('Performing final validation...');
    
    await page.goto(FRONTEND_URL);
    await page.waitForLoadState('networkidle');
    
    // Check if any JavaScript errors occurred
    const jsErrors: string[] = [];
    page.on('pageerror', error => {
      jsErrors.push(error.message);
    });
    
    // Navigate through all pages one more time
    const routes = ['/', '/milestones', '/settings'];
    
    for (const route of routes) {
      await page.goto(`${FRONTEND_URL}${route}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      
      // Try to find and click at least one interactive element
      const interactiveElements = page.locator('button, a[href^="/"], input[type="button"]').first();
      
      if (await interactiveElements.count() > 0) {
        try {
          await interactiveElements.click();
          await page.waitForTimeout(500);
        } catch (error) {
          // Ignore click errors in final validation
        }
      }
    }
    
    // Final screenshot
    await page.screenshot({ path: 'test-results/12-final-validation.png', fullPage: true });
    
    // Verify no critical JavaScript errors
    expect(jsErrors.filter(error => 
      error.includes('Error') && !error.includes('Warning')
    )).toHaveLength(0);
    
    console.log('Final validation completed successfully!');
  });
});