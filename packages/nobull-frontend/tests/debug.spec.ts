import { test, expect } from '@playwright/test';

test('debug page loading', async ({ page }) => {
  // Listen to console messages
  page.on('console', msg => console.log('BROWSER LOG:', msg.type(), msg.text()));
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));
  
  // Navigate to the page
  await page.goto('/');
  
  // Take a screenshot
  await page.screenshot({ path: 'debug-screenshot.png' });
  
  // Wait a bit for any async loading
  await page.waitForTimeout(2000);
  
  // Check what's actually on the page
  const body = await page.locator('body').innerHTML();
  console.log('BODY HTML:', body);
  
  // Check for any h1 elements
  const h1Count = await page.locator('h1').count();
  console.log('H1 COUNT:', h1Count);
  
  // Check page title
  const title = await page.title();
  console.log('PAGE TITLE:', title);
});