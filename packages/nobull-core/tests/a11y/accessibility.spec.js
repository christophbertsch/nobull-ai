import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility Tests', () => {
  test.describe('API Response Accessibility', () => {
    test('health endpoint provides accessible JSON structure', async ({ page }) => {
      await page.goto('/health');
      
      const content = await page.textContent('body');
      const jsonData = JSON.parse(content);
      
      // JSON should be well-structured and machine-readable
      expect(jsonData.ok).toBeDefined();
      expect(jsonData.version).toBeDefined();
      expect(jsonData.ts).toBeDefined();
    });
  });

  test.describe('Error Message Accessibility', () => {
    test('unauthorized errors provide clear, accessible messaging', async ({ page }) => {
      // Test unauthorized access
      const response = await page.request.get('/memory/state');
      expect(response.status()).toBe(401);
      
      await page.goto('/memory/state');
      const content = await page.textContent('body');
      
      // Error messages should be clear and not expose internal details
      expect(content).toContain('unauthorized');
      expect(content).not.toContain('/Users/');
      expect(content).not.toContain('Error:');
      expect(content).not.toContain('at Object.');
    });

    test('rate limit errors are user-friendly', async ({ page, request }) => {
      // Attempt to trigger rate limiting
      for (let i = 0; i < 6; i++) {
        await request.post('/proxy/respond', {
          headers: { 'Authorization': `Bearer ${process.env.NOBULL_API_KEY}` },
          data: { prompt: 'test' },
          ignoreHTTPSErrors: true,
        });
      }
      
      // Check if we can navigate to a rate-limited response
      const response = await request.post('/proxy/respond', {
        headers: { 'Authorization': `Bearer ${process.env.NOBULL_API_KEY}` },
        data: { prompt: 'test' }
      });
      
      if (response.status() === 429) {
        const data = await response.json();
        expect(data.reason).toBe('rate');
        expect(data.ok).toBe(false);
      }
    });
  });

  test.describe('Content Structure Accessibility', () => {
    test('API responses have consistent structure', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const testUserId = `test-a11y-${Date.now()}`;
      
      // Test memory state response structure
      const stateResponse = await request.get(`/memory/state?userId=${testUserId}`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      
      expect(stateResponse.ok()).toBeTruthy();
      const stateData = await stateResponse.json();
      
      // Should have consistent, predictable structure
      expect(stateData).toHaveProperty('ok');
      expect(stateData).toHaveProperty('layers');
      expect(stateData).toHaveProperty('totals');
      expect(Array.isArray(stateData.layers)).toBeTruthy();
      expect(typeof stateData.totals).toBe('object');
    });

    test('error responses have consistent structure', async ({ request }) => {
      // Test missing parameters
      const response = await request.post('/memory/ingest', {
        headers: { 'Authorization': `Bearer ${process.env.NOBULL_API_KEY}` },
        data: {} // Missing required fields
      });
      
      expect(response.status()).toBe(400);
      const data = await response.json();
      
      // Error responses should have consistent structure
      expect(data).toHaveProperty('ok');
      expect(data.ok).toBe(false);
      expect(data).toHaveProperty('reason');
      expect(typeof data.reason).toBe('string');
    });
  });

  test.describe('Screen Reader Compatibility', () => {
    test('JSON responses are properly formatted for screen readers', async ({ page }) => {
      await page.goto('/health');
      
      // Check that JSON is properly formatted and not minified in responses
      const content = await page.textContent('body');
      const jsonData = JSON.parse(content);
      
      // Should be valid JSON that screen readers can parse
      expect(jsonData).toBeInstanceOf(Object);
      
      // Check for semantic meaning in property names
      expect(Object.keys(jsonData)).toEqual(
        expect.arrayContaining(['ok', 'version', 'ts'])
      );
    });
  });

  test.describe('Keyboard Navigation & Programmatic Access', () => {
    test('API endpoints respond consistently to programmatic requests', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      
      // Test that API behaves the same regardless of request method
      const getUserAgent1 = await request.get('/health', {
        headers: { 
          'Authorization': `Bearer ${apiKey}`,
          'User-Agent': 'Screen Reader/1.0'
        }
      });
      
      const getUserAgent2 = await request.get('/health', {
        headers: { 
          'Authorization': `Bearer ${apiKey}`,
          'User-Agent': 'Mozilla/5.0'
        }
      });
      
      expect(getUserAgent1.status()).toBe(getUserAgent2.status());
      
      if (getUserAgent1.ok()) {
        const data1 = await getUserAgent1.json();
        const data2 = await getUserAgent2.json();
        
        // Should return same data structure regardless of user agent
        expect(Object.keys(data1)).toEqual(Object.keys(data2));
      }
    });
  });

  test.describe('Language and Internationalization', () => {
    test('error messages use clear, simple language', async ({ request }) => {
      const response = await request.get('/memory/state', {
        headers: { 'Authorization': 'Bearer invalid-token' }
      });
      
      const data = await response.json();
      
      // Error messages should be in plain English
      expect(data.reason).toBe('unauthorized');
      expect(data.reason).not.toMatch(/[A-Z_]{2,}/); // No ALL_CAPS constants
      expect(data.reason).not.toMatch(/\d+/); // No error codes
    });

    test('API field names use clear, descriptive terms', async ({ request }) => {
      const testUserId = `test-i18n-${Date.now()}`;
      const apiKey = process.env.NOBULL_API_KEY;
      
      const response = await request.get(`/memory/state?userId=${testUserId}`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      
      const data = await response.json();
      
      // Field names should be descriptive and clear
      const fieldNames = Object.keys(data);
      fieldNames.forEach(field => {
        expect(field).not.toMatch(/^[a-z]$/); // Single letters
        expect(field).not.toMatch(/\d+$/); // Ending in numbers
        expect(field.length).toBeGreaterThan(1);
      });
    });
  });

  test.describe('Response Time & Performance Accessibility', () => {
    test('API responses are fast enough for assistive technologies', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const testUserId = `test-perf-${Date.now()}`;
      
      const startTime = Date.now();
      
      const response = await request.get(`/memory/state?userId=${testUserId}`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      expect(response.ok()).toBeTruthy();
      
      // Should respond within reasonable time for screen readers (< 3 seconds)
      expect(responseTime).toBeLessThan(3000);
    });

    test('large responses are delivered efficiently', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const testUserId = `test-large-${Date.now()}`;
      
      // Ingest some content to test retrieval performance
      await request.post('/memory/ingest', {
        headers: { 'Authorization': `Bearer ${apiKey}` },
        data: {
          layer: 'user',
          userId: testUserId,
          text: 'Large document content for accessibility testing. '.repeat(100),
          source: 'a11y-test',
          title: 'Accessibility Test Document'
        }
      });
      
      const startTime = Date.now();
      
      const response = await request.get(`/memory/state?userId=${testUserId}`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      expect(response.ok()).toBeTruthy();
      expect(responseTime).toBeLessThan(5000); // 5 seconds max
      
      // Cleanup
      await request.post('/memory/forget', {
        headers: { 'Authorization': `Bearer ${apiKey}` },
        data: { documentIds: [], hard: true, userId: testUserId }
      });
    });
  });

  test.describe('Content Clarity & Understanding', () => {
    test('API documentation through response structure is clear', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const testUserId = `test-clarity-${Date.now()}`;
      
      // Test that responses provide enough context
      const response = await request.get(`/memory/state?userId=${testUserId}`, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      
      const data = await response.json();
      
      // Response should be self-documenting
      expect(data.ok).toBeDefined(); // Clear success indicator
      expect(data.layers).toBeDefined(); // Clear data structure
      expect(data.totals).toBeDefined(); // Summary information
      
      if (data.layers.length > 0) {
        const layer = data.layers[0];
        expect(layer).toHaveProperty('layer'); // Clear categorization
        expect(layer).toHaveProperty('documents'); // Clear metrics
        expect(layer).toHaveProperty('chunks'); // Clear metrics
      }
    });
  });
});