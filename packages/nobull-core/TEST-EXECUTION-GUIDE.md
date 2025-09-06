# 🛡️ NoBull AI Quality Gates & Test Execution Guide

## Overview

This guide covers the comprehensive testing suite for the NoBull AI tri-layer RAG system. All tests must pass before production deployment.

## 🚦 Quality Gates Hierarchy

### Stage 1: Security & Static Analysis
- **Production Readiness Scan** - Blocks hardcoded credentials/mock data
- **Git Secret Scanning** - Prevents credential exposure
- **Code Quality Checks** - Linting and best practices

### Stage 2: Unit & Integration Tests
- **API Unit Tests** - Individual endpoint validation
- **Business Logic Tests** - Core RAG functionality
- **Database Integration** - Schema and query validation

### Stage 3: End-to-End Testing
- **API Smoke Tests** - Critical path validation
- **Authentication Tests** - Security flow verification
- **Accessibility Tests** - API usability and clarity

### Stage 4: Performance & Load Testing
- **Response Time Benchmarks** - Performance thresholds
- **Concurrent Request Handling** - Scalability validation
- **Memory Usage Testing** - Resource efficiency

### Stage 5: Production Validation
- **Final Security Scan** - Last-minute credential check
- **Environment Validation** - Production configuration
- **Release Report Generation** - Deployment readiness

## 🏃‍♂️ Local Development Testing

### Prerequisites

```bash
# Install dependencies
cd packages/nobull-core
npm install

# Install Playwright browsers
npx playwright install

# Set up environment
export NOBULL_API_KEY="your-production-api-key-here"
export NOBULL_BASE_URL="http://localhost:8787"  # Local development URL
```

### Running Individual Test Suites

```bash
# 1. Production Readiness Check (CRITICAL - Must pass)
node scripts/check-production-readiness.js

# 2. API Smoke Tests
npx playwright test --project=api-smoke

# 3. Authentication Security Tests
npx playwright test --project=auth

# 4. Accessibility Tests
npx playwright test --project=accessibility

# 5. Performance Tests
npx playwright test --project=performance

# 6. Cross-browser Tests
npx playwright test --project=firefox
```

### Running Complete Test Suite

```bash
# Start the application
npm run dev &

# Wait for application to be ready
npx wait-on http://localhost:8787/health

# Run all quality gates
npm run test:quality-gates
```

### Quick Smoke Test

```bash
# Fastest validation for development
npm run test:smoke
```

## 🤖 CI/CD Pipeline Testing

### GitHub Actions Workflow

The complete quality gates run automatically on:
- **Push to main/master/production** - Full test suite
- **Pull requests** - Complete validation
- **Release branches** - Production readiness

### Manual Trigger

```bash
# Trigger CI/CD pipeline manually
gh workflow run quality-gates.yml
```

### Pipeline Stages

1. **security-scan** - Static analysis and hardcoded data detection
2. **tests** - Unit and integration tests
3. **api-tests** - Comprehensive API validation
4. **e2e-tests** - Cross-browser end-to-end testing
5. **performance-tests** - Load and performance validation
6. **production-validation** - Final production checks

## 🔧 Test Configuration

### Environment Variables

**Required:**
```bash
NOBULL_API_KEY="production-api-key-with-sufficient-entropy"
```

**Optional:**
```bash
NOBULL_BASE_URL="http://localhost:8787"  # Default
CI="true"  # Auto-detected in CI environments
```

### Test Projects Configuration

```javascript
// playwright.config.js defines these test projects:
- api-smoke     // Critical API endpoint tests
- auth          // Authentication and security tests
- accessibility // API accessibility validation
- performance   // Load and performance tests
- firefox       // Cross-browser validation
- mobile        // Mobile compatibility (if applicable)
```

## ⚡ Quick Commands Reference

| Command | Description | Time | Stage |
|---------|-------------|------|--------|
| `node scripts/check-production-readiness.js` | Security scan | ~10s | Critical |
| `npx playwright test --project=api-smoke` | API validation | ~30s | Essential |
| `npx playwright test --project=auth` | Security tests | ~45s | Critical |
| `npx playwright test --project=performance` | Performance tests | ~2min | Important |
| `npx playwright test` | Full test suite | ~5min | Complete |

## 🚫 Production Blockers

The following issues **WILL BLOCK DEPLOYMENT**:

### Security Issues
- Hardcoded API keys or passwords
- Test/mock/demo credentials in code
- SQL injection vulnerabilities
- Missing authentication checks

### Code Quality Issues
- Development comments in production code
- Console.debug/debugger statements
- Placeholder or example content
- Development URLs or configuration

### Test Failures
- Any API smoke test failure
- Authentication bypass vulnerabilities
- Performance below thresholds
- Memory leaks detected

## 📊 Performance Thresholds

| Metric | Threshold | Test |
|--------|-----------|------|
| Health endpoint | < 100ms | `load-tests.spec.js` |
| Memory state query | < 500ms | `load-tests.spec.js` |
| Content ingestion | < 2s | `load-tests.spec.js` |
| Concurrent requests (10) | < 3s | `load-tests.spec.js` |
| Memory increase | < 50MB | `load-tests.spec.js` |

## 🔍 Debugging Failed Tests

### Common Issues

**1. API Key Issues**
```bash
# Check if API key is set
echo $NOBULL_API_KEY

# Validate key format (should be long, not contain "test"/"demo"/"mock")
node -e "process.env.NOBULL_API_KEY?.length > 20 ? process.exit(0) : process.exit(1)"
```

**2. Server Not Running**
```bash
# Check server status
curl http://localhost:8787/health

# Start server if needed
npm run dev &
```

**3. Database Issues**
```bash
# Check database file exists and is writable
ls -la sot.db
```

**4. Production Readiness Failures**
```bash
# Run with verbose output
node scripts/check-production-readiness.js --verbose

# Check specific patterns
rg "staging-" src/ --exclude-dir=test
rg "development:" src/ --exclude-dir=test
```

## 📈 Test Reports & Artifacts

### Local Test Reports
- **HTML Report**: `test-results/html-report/index.html`
- **JSON Results**: `test-results/results.json`
- **JUnit XML**: `test-results/junit.xml`

### CI/CD Artifacts
- **Test Results**: Uploaded to GitHub Actions
- **Release Report**: `release-report.md`
- **Performance Metrics**: Embedded in test output

## 🎯 Test Writing Guidelines

### API Tests
```javascript
// Use fixtures for consistent test data
const { test, expect } = require('../fixtures/api-fixtures');

test('endpoint description', async ({ apiClient, testUser, ragMemory }) => {
  // Use generated test data, never hardcoded
  const result = await ragMemory.ingestDocument('user', 'Real content, not placeholder');
  expect(result.documentId).toBeDefined();
});
```

### Security Tests
```javascript
// Always test unauthorized access
test('blocks unauthorized access', async ({ request }) => {
  const response = await request.get('/memory/state');
  expect(response.status()).toBe(401);
});
```

### Performance Tests
```javascript
// Include timing assertions
test('performance threshold', async ({ apiClient }) => {
  const start = performance.now();
  await apiClient.get('/health');
  const duration = performance.now() - start;
  expect(duration).toBeLessThan(100);
});
```

## 🚀 Release Checklist

Before deploying to production:

- [ ] All quality gates pass in CI/CD
- [ ] Production readiness scan shows 0 errors
- [ ] API smoke tests pass (100%)
- [ ] Authentication tests pass (100%)
- [ ] Performance tests meet thresholds
- [ ] No hardcoded credentials detected
- [ ] Environment variables properly configured
- [ ] Database migrations tested
- [ ] Release report generated

## 🆘 Emergency Procedures

### Bypass Quality Gates (Emergency Only)
```bash
# Only for critical security patches
git commit -m "EMERGENCY: Security fix [skip-ci]"

# Or override specific checks
SKIP_PRODUCTION_CHECK=true npm run deploy
```

### Rollback Procedures
```bash
# Immediate rollback if issues detected
git revert HEAD
git push origin main

# Database rollback if needed
npm run db:rollback
```

## 📞 Support & Escalation

| Issue Type | Contact | Response Time |
|------------|---------|---------------|
| Test failures | Development Team | 2 hours |
| Security issues | Security Team | 30 minutes |
| Performance issues | DevOps Team | 1 hour |
| Production blockers | On-call Engineer | 15 minutes |

---

## 🔄 Continuous Improvement

This testing suite is continuously improved based on:
- Production incident analysis
- Performance monitoring data
- Security audit findings
- Developer feedback

**Last Updated**: Generated dynamically by CI/CD pipeline
**Next Review**: Quarterly quality gate assessment