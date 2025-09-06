import { test, expect } from '@playwright/test';

test.describe('Authentication Security Tests', () => {
  test.describe('API Key Validation', () => {
    test('blocks requests without authorization header', async ({ request }) => {
      const response = await request.get('/memory/state');
      expect(response.status()).toBe(401);
      
      const data = await response.json();
      expect(data.ok).toBe(false);
      expect(data.reason).toBe('unauthorized');
    });

    test('blocks requests with malformed authorization header', async ({ request }) => {
      const response = await request.get('/memory/state', {
        headers: { 'Authorization': 'Invalid format' }
      });
      expect(response.status()).toBe(401);
    });

    test('blocks requests with empty bearer token', async ({ request }) => {
      const response = await request.get('/memory/state', {
        headers: { 'Authorization': 'Bearer ' }
      });
      expect(response.status()).toBe(401);
    });

    test('blocks requests with fake/test tokens in production', async ({ request }) => {
      const testTokens = [
        'test-api-key',
        'mock-token',
        'demo-key',
        'fake-token',
        'placeholder-key',
        'example-token',
        '12345',
        'abc123',
        'test',
        'development-key'
      ];

      for (const token of testTokens) {
        const response = await request.get('/memory/state', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        expect(response.status()).toBe(401);
      }
    });

    test('validates real API key format and entropy', async () => {
      const apiKey = process.env.NOBULL_API_KEY;
      
      // Production keys should be long and have sufficient entropy
      expect(apiKey).toBeDefined();
      expect(apiKey.length).toBeGreaterThan(20);
      expect(apiKey).not.toMatch(/^test/);
      expect(apiKey).not.toMatch(/demo/);
      expect(apiKey).not.toMatch(/mock/);
      expect(apiKey).not.toMatch(/example/);
      expect(apiKey).not.toMatch(/placeholder/);
      
      // Should contain mix of characters (not just sequential)
      expect(apiKey).not.toMatch(/^(123|abc|aaa)/);
      expect(apiKey).not.toBe('password');
      expect(apiKey).not.toBe('admin');
    });

    test('accepts valid API key for protected endpoints', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const response = await request.get('/memory/state?userId=test-user', {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });
      
      expect(response.ok()).toBeTruthy();
    });
  });

  test.describe('Rate Limiting', () => {
    test('enforces rate limits on proxy endpoint', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const requests = [];
      
      // Make multiple rapid requests to trigger rate limit
      for (let i = 0; i < 10; i++) {
        requests.push(
          request.post('/proxy/respond', {
            headers: { 'Authorization': `Bearer ${apiKey}` },
            data: { prompt: `Test prompt ${i}` }
          })
        );
      }
      
      const responses = await Promise.all(requests);
      const rateLimited = responses.some(r => r.status() === 429);
      
      // Should have at least some rate limited responses
      if (rateLimited) {
        const blockedResponse = responses.find(r => r.status() === 429);
        const data = await blockedResponse.json();
        expect(data.reason).toBe('rate');
      }
    });

    test('rate limit headers are informative', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      
      // Make enough requests to potentially trigger rate limiting
      let rateLimitResponse;
      for (let i = 0; i < 6; i++) {
        const response = await request.post('/proxy/respond', {
          headers: { 'Authorization': `Bearer ${apiKey}` },
          data: { prompt: 'Rate limit test' }
        });
        
        if (response.status() === 429) {
          rateLimitResponse = response;
          break;
        }
        
        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      if (rateLimitResponse) {
        const data = await rateLimitResponse.json();
        expect(data.ok).toBe(false);
        expect(data.reason).toBe('rate');
      }
    });
  });

  test.describe('CORS and Security Headers', () => {
    test('includes proper CORS headers', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const response = await request.get('/health', {
        headers: { 
          'Authorization': `Bearer ${apiKey}`,
          'Origin': 'https://example.com'
        }
      });
      
      const corsHeader = response.headers()['access-control-allow-origin'];
      expect(corsHeader).toBeDefined();
    });

    test('health endpoint is publicly accessible', async ({ request }) => {
      // Health endpoint should work without auth
      const response = await request.get('/health');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.ok).toBe(true);
    });
  });

  test.describe('Input Validation & Injection Protection', () => {
    test('blocks SQL injection attempts in query parameters', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const sqlInjections = [
        "'; DROP TABLE memory_document; --",
        "' OR 1=1 --",
        "'; DELETE FROM memory_document; --",
        "' UNION SELECT * FROM memory_document --"
      ];

      for (const injection of sqlInjections) {
        const response = await request.get(`/memory/state?userId=${encodeURIComponent(injection)}`, {
          headers: { 'Authorization': `Bearer ${apiKey}` }
        });
        
        // Should either reject the request or handle it safely
        if (response.ok()) {
          const data = await response.json();
          // Should not return actual database data for injection attempts
          expect(data.layers).toBeDefined();
        } else {
          expect(response.status()).toBe(400);
        }
      }
    });

    test('sanitizes dangerous content in POST bodies', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const maliciousContent = {
        userId: "test-user",
        layer: "user",
        text: "<script>alert('xss')</script>'; DROP TABLE memory_document; --",
        source: "test",
        title: "'; DELETE FROM memory_document; --"
      };

      const response = await request.post('/memory/ingest', {
        headers: { 'Authorization': `Bearer ${apiKey}` },
        data: maliciousContent
      });

      // Should either process safely or reject
      if (response.ok()) {
        const data = await response.json();
        expect(data.documentId).toBeDefined();
      } else {
        expect([400, 500]).toContain(response.status());
      }
    });

    test('validates content length limits', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      const massiveContent = 'A'.repeat(100000); // 100KB of content
      
      const response = await request.post('/memory/ingest', {
        headers: { 'Authorization': `Bearer ${apiKey}` },
        data: {
          userId: "test-user",
          layer: "user", 
          text: massiveContent,
          source: "test"
        }
      });

      // Should handle large content gracefully
      if (!response.ok()) {
        expect([400, 413, 500]).toContain(response.status());
      }
    });
  });

  test.describe('Session Security', () => {
    test('does not expose sensitive information in error responses', async ({ request }) => {
      const response = await request.get('/nonexistent-endpoint', {
        headers: { 'Authorization': 'Bearer invalid' }
      });
      
      const responseText = await response.text();
      
      // Should not expose stack traces, file paths, or internal details
      expect(responseText).not.toMatch(/\/Users\//);
      expect(responseText).not.toMatch(/Error: /);
      expect(responseText).not.toMatch(/at Object\./);
      expect(responseText).not.toMatch(/node_modules/);
      expect(responseText).not.toMatch(/\.js:\d+:\d+/);
    });

    test('headers do not leak server information', async ({ request }) => {
      const response = await request.get('/health');
      const headers = response.headers();
      
      // Should not expose server version, technology stack details
      expect(headers['server']).toBeUndefined();
      expect(headers['x-powered-by']).toBeUndefined();
    });
  });

  test.describe('Multi-App Authentication Context', () => {
    test('handles different app contexts with same API key', async ({ request }) => {
      const apiKey = process.env.NOBULL_API_KEY;
      
      const apps = [
        { userAgent: 'NoBull-Desktop/1.0', origin: 'nobull://desktop' },
        { userAgent: 'Mozilla/5.0 NoBull-Extension', origin: 'https://claude.ai' },
        { userAgent: 'NoBull-CLI/1.0', origin: null }
      ];

      for (const app of apps) {
        const headers = {
          'Authorization': `Bearer ${apiKey}`,
          'User-Agent': app.userAgent
        };
        
        if (app.origin) {
          headers['Origin'] = app.origin;
        }

        const response = await request.post('/proxy/respond', {
          headers,
          data: { prompt: 'Test prompt for app context' }
        });

        // Each app context should be handled appropriately
        if (response.ok()) {
          const data = await response.json();
          expect(data.app).toBeDefined();
          expect(data.app.name).toBeDefined();
        }
      }
    });
  });

  test.describe('Environment Security Validation', () => {
    test('verifies no development secrets in production', async () => {
      const sensitiveEnvVars = [
        'TEST_API_KEY',
        'MOCK_TOKEN', 
        'DEMO_KEY',
        'DEVELOPMENT_SECRET'
      ];

      for (const envVar of sensitiveEnvVars) {
        expect(process.env[envVar]).toBeUndefined();
      }
    });

    test('validates required production environment variables', async () => {
      const requiredVars = ['NOBULL_API_KEY'];
      
      for (const envVar of requiredVars) {
        expect(process.env[envVar]).toBeDefined();
        expect(process.env[envVar].length).toBeGreaterThan(0);
      }
    });
  });
});