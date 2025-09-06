import { test, expect } from '../fixtures/api-fixtures.js';

test.describe('RAG System Smoke Tests', () => {
  test.describe('Health & Authentication', () => {
    test('health endpoint responds correctly', async ({ apiClient }) => {
      const response = await apiClient.get('/health');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.ok).toBe(true);
      expect(data.version).toBeDefined();
      expect(data.ts).toBeDefined();
    });

    test('requires authentication for protected endpoints', async ({ request }) => {
      const response = await request.get('/memory/state');
      expect(response.status()).toBe(401);
    });

    test('rejects invalid API keys', async ({ request }) => {
      const response = await request.get('/memory/state', {
        headers: { 'Authorization': 'Bearer invalid-key' }
      });
      expect(response.status()).toBe(401);
    });
  });

  test.describe('Memory State Management', () => {
    test('returns empty state for new user', async ({ apiClient, testUser }) => {
      const response = await apiClient.get(`/memory/state?userId=${testUser.id}`);
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.ok).toBe(true);
      expect(data.layers).toEqual([]);
      expect(data.totals.documents).toBe(0);
      expect(data.totals.chunks).toBe(0);
    });

    test('tracks state after content ingestion', async ({ ragMemory }) => {
      // Ingest test content
      await ragMemory.ingestDocument('user', 'Technical discussion about database optimization strategies and indexing approaches.');
      
      const state = await ragMemory.getMemoryState();
      expect(state.ok).toBe(true);
      expect(state.layers).toHaveLength(1);
      expect(state.layers[0].layer).toBe('user');
      expect(state.layers[0].documents).toBe(1);
      expect(state.layers[0].chunks).toBe(1);
      expect(state.totals.documents).toBe(1);
    });
  });

  test.describe('Content Ingestion', () => {
    test('ingests user layer content successfully', async ({ ragMemory }) => {
      const result = await ragMemory.ingestDocument(
        'user', 
        'Advanced software architecture patterns including microservices and event-driven design.'
      );
      
      expect(result.documentId).toBeDefined();
      expect(result.chunks).toBeGreaterThan(0);
    });

    test('ingests project layer content with access control', async ({ ragMemory }) => {
      const result = await ragMemory.ingestDocument(
        'project',
        'Team collaboration guidelines and best practices for code review processes.',
        { project: 'valid-project-id' }
      );
      
      expect(result.documentId).toBeDefined();
      expect(result.chunks).toBeGreaterThan(0);
    });

    test('ingests agent layer content', async ({ ragMemory }) => {
      const result = await ragMemory.ingestDocument(
        'agent',
        'Expert knowledge about machine learning model optimization and deployment strategies.',
        { agentId: 'ml-expert-agent' }
      );
      
      expect(result.documentId).toBeDefined();
      expect(result.chunks).toBeGreaterThan(0);
    });

    test('validates required fields for ingestion', async ({ apiClient, testUser }) => {
      const response = await apiClient.post('/memory/ingest', {
        userId: testUser.id,
        // Missing required fields: layer, text, source
      });
      
      expect(response.status()).toBe(400);
      const data = await response.json();
      expect(data.reason).toContain('required');
    });

    test('ingests conversation turns correctly', async ({ ragMemory }) => {
      const result = await ragMemory.ingestConversationTurn(
        'How can I optimize database queries for better performance?',
        'To optimize database queries, focus on proper indexing, query structure, and avoiding N+1 problems. Use tools like EXPLAIN to analyze query execution plans.',
        ['database-expert']
      );
      
      expect(result.ok).toBe(true);
      expect(result.ingested).toHaveLength(1);
      expect(result.ingested[0].layer).toBe('user');
    });
  });

  test.describe('Memory Search & Retrieval', () => {
    test('searches ingested content', async ({ ragMemory }) => {
      // Ingest searchable content
      await ragMemory.ingestDocument('user', 'Elasticsearch configuration and search optimization techniques for production systems.');
      
      const searchResult = await ragMemory.searchMemory('elasticsearch optimization');
      expect(searchResult.ok).toBe(true);
      expect(searchResult.results).toBeDefined();
    });

    test('retrieval respects budget allocation', async ({ ragMemory }) => {
      // Ingest content across layers
      await ragMemory.ingestDocument('user', 'User-specific query optimization strategies and performance tuning.');
      await ragMemory.ingestDocument('project', 'Project-wide database indexing standards and monitoring practices.');
      
      const result = await ragMemory.retrieveWithBudget('database optimization', 5);
      expect(result.ok).toBe(true);
      expect(result.grounding).toBeDefined();
      expect(Array.isArray(result.grounding)).toBe(true);
    });

    test('retrieval works with active agents', async ({ ragMemory }) => {
      await ragMemory.ingestDocument('agent', 'Advanced database tuning techniques and query plan optimization.', {
        agentId: 'db-expert'
      });
      
      const result = await ragMemory.retrieveWithBudget('query tuning', 10, ['db-expert']);
      expect(result.ok).toBe(true);
      expect(result.grounding).toBeDefined();
    });
  });

  test.describe('Memory Management', () => {
    test('pins documents to prevent TTL cleanup', async ({ apiClient, ragMemory, testUser }) => {
      const ingested = await ragMemory.ingestDocument('user', 'Important technical documentation that should be preserved.');
      
      const response = await apiClient.post('/memory/pin', {
        documentId: ingested.documentId,
        userId: testUser.id,
        reason: 'Critical technical documentation'
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.pinned).toBe(true);
    });

    test('forgets documents with soft delete', async ({ apiClient, ragMemory, testUser }) => {
      const ingested = await ragMemory.ingestDocument('user', 'Temporary content for testing soft delete functionality.');
      
      const response = await apiClient.post('/memory/forget', {
        documentIds: [ingested.documentId],
        hard: false,
        userId: testUser.id
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.deleted).toBe(1);
      expect(data.hard).toBe(false);
    });

    test('performs maintenance cleanup', async ({ apiClient }) => {
      const response = await apiClient.post('/memory/maintenance');
      expect(response.ok()).toBeTruthy();
      
      const data = await response.json();
      expect(data.ok).toBe(true);
      expect(data.deleted).toBeGreaterThanOrEqual(0);
    });
  });

  test.describe('Project Management', () => {
    test('manages project members', async ({ apiClient, testUser }) => {
      // Get project members
      const membersResponse = await apiClient.get(`/projects/${testUser.projectId}/members`);
      expect(membersResponse.ok()).toBeTruthy();
      
      const membersData = await membersResponse.json();
      expect(membersData.ok).toBe(true);
      expect(Array.isArray(membersData.members)).toBe(true);
    });

    test('adds project members', async ({ apiClient, testUser }) => {
      const newUserId = `member-${Date.now()}`;
      
      const response = await apiClient.post(`/projects/${testUser.projectId}/members`, {
        userId: newUserId,
        role: 'member'
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.added).toBe(true);
      
      // Cleanup - remove the member
      await apiClient.delete(`/projects/${testUser.projectId}/members/${newUserId}`);
    });
  });

  test.describe('Policy Management', () => {
    test('updates memory policies', async ({ apiClient, testUser }) => {
      const response = await apiClient.post('/memory/policy', {
        scope: `project:${testUser.projectId}`,
        updates: {
          myrag_enabled: 1,
          myrag_ttl_days: 365,
          projectrag_enabled: 1,
          projectrag_ttl_days: 180,
        }
      });
      
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      expect(data.updated).toBe(true);
    });
  });

  test.describe('Error Handling & Edge Cases', () => {
    test('handles invalid layer types', async ({ apiClient, testUser }) => {
      const response = await apiClient.post('/memory/ingest', {
        layer: 'invalid-layer',
        userId: testUser.id,
        text: 'Test content',
        source: 'test'
      });
      
      expect(response.status()).toBe(500);
    });

    test('handles missing user for retrieval', async ({ apiClient }) => {
      const response = await apiClient.get('/memory/retrieve?projectId=test&query=test');
      expect(response.status()).toBe(400);
    });

    test('handles empty search queries gracefully', async ({ ragMemory }) => {
      const result = await ragMemory.searchMemory('');
      expect(result.ok).toBe(true);
      expect(result.results).toBeDefined();
    });
  });

  test.describe('Performance Validation', () => {
    test('ingestion completes within reasonable time', async ({ ragMemory }) => {
      const start = Date.now();
      
      await ragMemory.ingestDocument(
        'user', 
        'Large technical document with detailed explanations of distributed systems architecture, including load balancing, caching strategies, database sharding, microservices communication patterns, and monitoring approaches.'
      );
      
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(5000); // 5 seconds max
    });

    test('memory state retrieval is fast', async ({ ragMemory }) => {
      const start = Date.now();
      await ragMemory.getMemoryState();
      const duration = Date.now() - start;
      
      expect(duration).toBeLessThan(1000); // 1 second max
    });
  });
});