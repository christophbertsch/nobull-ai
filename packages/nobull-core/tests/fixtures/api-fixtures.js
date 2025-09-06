import { test as base, expect } from '@playwright/test';
import crypto from 'crypto';

// Extend base test with API fixtures
const test = base.extend({
  apiClient: async ({ request }, use) => {
    const apiKey = process.env.NOBULL_API_KEY;
    if (!apiKey || apiKey.includes('test') || apiKey.includes('mock') || apiKey.includes('demo')) {
      throw new Error('❌ PRODUCTION BLOCK: Real API key required. Found test/mock/demo value.');
    }

    const client = {
      async get(endpoint, options = {}) {
        const response = await request.get(endpoint, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            ...options.headers,
          },
          ...options,
        });
        return response;
      },

      async post(endpoint, data = {}, options = {}) {
        const response = await request.post(endpoint, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            ...options.headers,
          },
          data,
          ...options,
        });
        return response;
      },

      async put(endpoint, data = {}, options = {}) {
        const response = await request.put(endpoint, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            ...options.headers,
          },
          data,
          ...options,
        });
        return response;
      },

      async delete(endpoint, options = {}) {
        const response = await request.delete(endpoint, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            ...options.headers,
          },
          ...options,
        });
        return response;
      }
    };

    await use(client);
  },

  testUser: async ({}, use) => {
    const timestamp = Date.now();
    const randomSuffix = crypto.randomBytes(4).toString('hex');
    const user = {
      id: `test-user-${timestamp}-${randomSuffix}`,
      orgId: `test-org-${timestamp}-${randomSuffix}`,
      projectId: `test-project-${timestamp}-${randomSuffix}`,
      app: 'playwright-test',
    };

    // Ensure no hardcoded values
    if (user.id.includes('demo') || user.id.includes('mock') || user.id.includes('example')) {
      throw new Error('❌ PRODUCTION BLOCK: Hardcoded user data detected');
    }

    await use(user);
  },

  ragMemory: async ({ apiClient, testUser }, use) => {
    const memories = [];
    
    const ragHelper = {
      async ingestDocument(layer, text, options = {}) {
        const timestamp = Date.now();
        const docData = {
          layer,
          userId: testUser.id,
          orgId: testUser.orgId,
          project: testUser.projectId,
          app: testUser.app,
          scope: `project:${testUser.projectId}`,
          source: 'playwright-test',
          text,
          title: `Test Document ${timestamp}`,
          ...options,
        };

        // Validate no hardcoded data
        if (text.includes('lorem ipsum') || text.includes('placeholder') || text.includes('demo')) {
          throw new Error('❌ PRODUCTION BLOCK: Mock/placeholder content detected');
        }

        const response = await apiClient.post('/memory/ingest', docData);
        expect(response.ok()).toBeTruthy();
        
        const result = await response.json();
        memories.push(result.documentId);
        return result;
      },

      async ingestConversationTurn(userText, aiText, agentsActive = []) {
        const turnData = {
          userId: testUser.id,
          orgId: testUser.orgId,
          projectId: testUser.projectId,
          app: testUser.app,
          textUser: userText,
          textAI: aiText,
          agentsActive,
        };

        const response = await apiClient.post('/memory/ingest-turn', turnData);
        expect(response.ok()).toBeTruthy();
        
        const result = await response.json();
        result.ingested.forEach(item => memories.push(item.documentId));
        return result;
      },

      async getMemoryState() {
        const response = await apiClient.get(`/memory/state?userId=${testUser.id}&projectId=${testUser.projectId}`);
        expect(response.ok()).toBeTruthy();
        return response.json();
      },

      async searchMemory(query, options = {}) {
        const params = new URLSearchParams({
          userId: testUser.id,
          projectId: testUser.projectId,
          query,
          ...options,
        });
        
        const response = await apiClient.get(`/memory/search?${params}`);
        expect(response.ok()).toBeTruthy();
        return response.json();
      },

      async retrieveWithBudget(query, totalBudget = 12, activeAgents = []) {
        const params = new URLSearchParams({
          userId: testUser.id,
          projectId: testUser.projectId,
          query,
          totalBudget: totalBudget.toString(),
          activeAgents: activeAgents.join(','),
        });
        
        const response = await apiClient.get(`/memory/retrieve?${params}`);
        expect(response.ok()).toBeTruthy();
        return response.json();
      },

      async cleanup() {
        // Clean up test data
        if (memories.length > 0) {
          const response = await apiClient.post('/memory/forget', {
            documentIds: memories,
            hard: true,
            userId: testUser.id,
          });
          // Don't fail tests if cleanup fails, but log it
          if (!response.ok()) {
            console.warn('Failed to cleanup test memories:', await response.text());
          }
        }
      }
    };

    await use(ragHelper);
    await ragHelper.cleanup();
  },
});

export { test, expect };