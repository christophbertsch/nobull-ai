import { test, expect } from '../fixtures/api-fixtures.js';

test.describe('Performance & Load Tests', () => {
  test.describe('Response Time Benchmarks', () => {
    test('health endpoint responds under 100ms', async ({ apiClient }) => {
      const startTime = performance.now();
      const response = await apiClient.get('/health');
      const endTime = performance.now();
      
      expect(response.ok()).toBeTruthy();
      
      const responseTime = endTime - startTime;
      console.log(`Health endpoint response time: ${responseTime.toFixed(2)}ms`);
      expect(responseTime).toBeLessThan(100);
    });

    test('memory state retrieval under 500ms', async ({ ragMemory }) => {
      const startTime = performance.now();
      const state = await ragMemory.getMemoryState();
      const endTime = performance.now();
      
      expect(state.ok).toBeTruthy();
      
      const responseTime = endTime - startTime;
      console.log(`Memory state response time: ${responseTime.toFixed(2)}ms`);
      expect(responseTime).toBeLessThan(500);
    });

    test('content ingestion completes under 2 seconds', async ({ ragMemory }) => {
      const largeContent = 'Technical content about distributed systems architecture. '.repeat(100);
      
      const startTime = performance.now();
      const result = await ragMemory.ingestDocument('user', largeContent);
      const endTime = performance.now();
      
      expect(result.documentId).toBeDefined();
      
      const responseTime = endTime - startTime;
      console.log(`Content ingestion time: ${responseTime.toFixed(2)}ms`);
      expect(responseTime).toBeLessThan(2000);
    });
  });

  test.describe('Concurrent Request Handling', () => {
    test('handles 10 concurrent memory state requests', async ({ apiClient, testUser }) => {
      const promises = [];
      const startTime = performance.now();
      
      for (let i = 0; i < 10; i++) {
        promises.push(
          apiClient.get(`/memory/state?userId=${testUser.id}-${i}&projectId=${testUser.projectId}`)
        );
      }
      
      const responses = await Promise.all(promises);
      const endTime = performance.now();
      
      responses.forEach(response => {
        expect(response.ok()).toBeTruthy();
      });
      
      const totalTime = endTime - startTime;
      console.log(`10 concurrent requests completed in: ${totalTime.toFixed(2)}ms`);
      expect(totalTime).toBeLessThan(3000); // All requests should complete within 3 seconds
    });

    test('handles concurrent ingestion requests', async ({ ragMemory }) => {
      const promises = [];
      const contents = [
        'Database optimization techniques and indexing strategies.',
        'Microservices architecture patterns and communication protocols.',
        'Security best practices for API development and authentication.',
        'Performance monitoring and observability in distributed systems.',
        'Containerization and orchestration with Docker and Kubernetes.'
      ];
      
      const startTime = performance.now();
      
      contents.forEach((content, index) => {
        promises.push(
          ragMemory.ingestDocument('user', content, { title: `Concurrent Test ${index}` })
        );
      });
      
      const results = await Promise.all(promises);
      const endTime = performance.now();
      
      results.forEach(result => {
        expect(result.documentId).toBeDefined();
        expect(result.chunks).toBeGreaterThan(0);
      });
      
      const totalTime = endTime - startTime;
      console.log(`5 concurrent ingestions completed in: ${totalTime.toFixed(2)}ms`);
      expect(totalTime).toBeLessThan(5000);
    });
  });

  test.describe('Memory Usage & Resource Management', () => {
    test('ingestion does not cause memory leaks', async ({ ragMemory }) => {
      const initialMemory = process.memoryUsage();
      
      // Ingest multiple documents
      for (let i = 0; i < 20; i++) {
        await ragMemory.ingestDocument('user', `Test document ${i} with substantial content about software engineering practices and methodologies.`);
      }
      
      const finalMemory = process.memoryUsage();
      
      // Memory usage should not increase dramatically
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreaseMB = memoryIncrease / (1024 * 1024);
      
      console.log(`Memory increase: ${memoryIncreaseMB.toFixed(2)}MB`);
      expect(memoryIncreaseMB).toBeLessThan(50); // Less than 50MB increase
    });

    test('large content ingestion is memory efficient', async ({ ragMemory }) => {
      const largeContent = 'Large technical documentation content. '.repeat(1000); // ~43KB
      
      const memoryBefore = process.memoryUsage();
      
      const result = await ragMemory.ingestDocument('user', largeContent);
      
      const memoryAfter = process.memoryUsage();
      
      expect(result.documentId).toBeDefined();
      
      const memoryIncrease = memoryAfter.heapUsed - memoryBefore.heapUsed;
      const memoryIncreaseMB = memoryIncrease / (1024 * 1024);
      
      console.log(`Large content memory increase: ${memoryIncreaseMB.toFixed(2)}MB`);
      expect(memoryIncreaseMB).toBeLessThan(10); // Less than 10MB for 43KB content
    });
  });

  test.describe('Database Performance', () => {
    test('memory state query performance with multiple layers', async ({ ragMemory }) => {
      // Create content across all three layers
      await ragMemory.ingestDocument('user', 'User layer content for performance testing.');
      await ragMemory.ingestDocument('project', 'Project layer content for performance testing.');
      await ragMemory.ingestDocument('agent', 'Agent layer content for performance testing.', { agentId: 'perf-test-agent' });
      
      const startTime = performance.now();
      const state = await ragMemory.getMemoryState();
      const endTime = performance.now();
      
      expect(state.ok).toBeTruthy();
      expect(state.layers.length).toBeGreaterThan(0);
      
      const queryTime = endTime - startTime;
      console.log(`Multi-layer memory state query: ${queryTime.toFixed(2)}ms`);
      expect(queryTime).toBeLessThan(200); // Should be very fast
    });

    test('search performance with multiple documents', async ({ ragMemory }) => {
      // Ingest multiple documents to test search performance
      const topics = [
        'Database indexing and query optimization strategies',
        'API design patterns and RESTful architecture',
        'Security protocols and authentication mechanisms',
        'Distributed systems and microservices patterns',
        'Performance monitoring and system observability'
      ];
      
      for (const topic of topics) {
        await ragMemory.ingestDocument('user', topic);
      }
      
      const startTime = performance.now();
      const results = await ragMemory.searchMemory('database optimization');
      const endTime = performance.now();
      
      expect(results.ok).toBeTruthy();
      
      const searchTime = endTime - startTime;
      console.log(`Search across ${topics.length} documents: ${searchTime.toFixed(2)}ms`);
      expect(searchTime).toBeLessThan(1000); // Search should complete within 1 second
    });
  });

  test.describe('Rate Limiting Performance', () => {
    test('rate limiting does not significantly impact normal requests', async ({ apiClient }) => {
      // Make requests at normal pace
      const normalRequests = [];
      
      for (let i = 0; i < 3; i++) {
        const startTime = performance.now();
        const response = await apiClient.get('/health');
        const endTime = performance.now();
        
        expect(response.ok()).toBeTruthy();
        normalRequests.push(endTime - startTime);
        
        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      const avgResponseTime = normalRequests.reduce((a, b) => a + b, 0) / normalRequests.length;
      console.log(`Average response time under normal load: ${avgResponseTime.toFixed(2)}ms`);
      
      expect(avgResponseTime).toBeLessThan(200);
    });
  });

  test.describe('Stress Tests', () => {
    test('system remains stable under continuous load', async ({ ragMemory }) => {
      const results = [];
      const errors = [];
      
      // Run continuous operations for a period
      for (let i = 0; i < 50; i++) {
        try {
          const startTime = performance.now();
          
          // Alternate between different operations
          if (i % 3 === 0) {
            await ragMemory.ingestDocument('user', `Stress test content ${i} with technical details.`);
          } else if (i % 3 === 1) {
            await ragMemory.getMemoryState();
          } else {
            await ragMemory.searchMemory('technical details');
          }
          
          const endTime = performance.now();
          results.push(endTime - startTime);
          
        } catch (error) {
          errors.push(error);
        }
      }
      
      console.log(`Stress test completed: ${results.length} operations, ${errors.length} errors`);
      
      // Should have minimal errors (less than 5%)
      expect(errors.length).toBeLessThan(results.length * 0.05);
      
      // Average response time should remain reasonable
      const avgTime = results.reduce((a, b) => a + b, 0) / results.length;
      console.log(`Average response time under stress: ${avgTime.toFixed(2)}ms`);
      expect(avgTime).toBeLessThan(2000);
    });
  });

  test.describe('Resource Cleanup Performance', () => {
    test('memory cleanup is efficient', async ({ ragMemory }) => {
      // Create documents that will be cleaned up
      const documentIds = [];
      
      for (let i = 0; i < 10; i++) {
        const result = await ragMemory.ingestDocument('user', `Cleanup test document ${i}`);
        documentIds.push(result.documentId);
      }
      
      // Test cleanup performance
      const startTime = performance.now();
      
      // Trigger cleanup (using forget with hard delete)
      const cleanupResponse = await ragMemory.cleanup();
      
      const endTime = performance.now();
      
      const cleanupTime = endTime - startTime;
      console.log(`Cleanup time for ${documentIds.length} documents: ${cleanupTime.toFixed(2)}ms`);
      expect(cleanupTime).toBeLessThan(1000); // Cleanup should be fast
    });
  });

  test.describe('Scalability Indicators', () => {
    test('response time remains linear with content size', async ({ ragMemory }) => {
      const sizes = [100, 500, 1000]; // Words
      const times = [];
      
      for (const size of sizes) {
        const content = 'Technical content word. '.repeat(size);
        
        const startTime = performance.now();
        await ragMemory.ingestDocument('user', content);
        const endTime = performance.now();
        
        times.push(endTime - startTime);
      }
      
      console.log('Ingestion times by content size:', times.map(t => `${t.toFixed(2)}ms`));
      
      // Response time should not increase exponentially
      expect(times[2]).toBeLessThan(times[0] * 20); // 20x size should not be 20x+ slower
    });

    test('concurrent user handling scales appropriately', async ({ apiClient }) => {
      const userCounts = [1, 5, 10];
      const results = [];
      
      for (const userCount of userCounts) {
        const promises = [];
        const startTime = performance.now();
        
        for (let i = 0; i < userCount; i++) {
          promises.push(
            apiClient.get(`/memory/state?userId=scale-test-${i}&projectId=scale-project`)
          );
        }
        
        await Promise.all(promises);
        const endTime = performance.now();
        
        results.push(endTime - startTime);
      }
      
      console.log('Multi-user response times:', results.map(t => `${t.toFixed(2)}ms`));
      
      // 10x users should not take 10x+ time (should be roughly linear or better)
      expect(results[2]).toBeLessThan(results[0] * 15);
    });
  });
});