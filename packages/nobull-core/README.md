# 🛡️ NoBull AI - Evidence-Based AI System with Comprehensive Quality Gates

[![Production Ready](https://img.shields.io/badge/Production-Ready-green.svg)](./PRODUCTION-CHECKLIST.md)
[![Quality Gates](https://img.shields.io/badge/Quality-Gates-blue.svg)](./TEST-EXECUTION-GUIDE.md)
[![Security](https://img.shields.io/badge/Security-Hardened-red.svg)](./scripts/check-production-readiness.cjs)

## Overview

NoBull AI is a production-grade evidence-based AI system featuring a tri-layer RAG (Retrieval-Augmented Generation) architecture with comprehensive quality management and security scanning. The system blocks AI responses that lack sufficient evidence backing, preventing hallucinations and ensuring reliable, fact-based outputs.

## 🚀 Key Features

### Evidence-Based AI System
- **Tri-Layer RAG Architecture**: User, Project, and Agent memory layers
- **Evidence Scoring**: Gemify system rates responses on evidence quality
- **Hallucination Prevention**: Blocks responses below evidence thresholds
- **Multi-App Context Management**: Isolated memory contexts per application

### Production-Grade Quality Management
- **Comprehensive Test Suite**: Playwright-based testing with multiple projects
- **Security Scanning**: Automated detection of hardcoded credentials and secrets
- **Performance Benchmarks**: Load testing with specific SLA thresholds
- **Accessibility Validation**: API usability and screen reader compatibility
- **CI/CD Pipeline**: 6-stage quality gates with deployment blocking

### Security & Compliance
- **Production Readiness Scanner**: Blocks deployment on security issues
- **Credential Detection**: Prevents hardcoded API keys, passwords, secrets
- **Environment Variable Validation**: Ensures proper configuration management
- **Rate Limiting**: Protects against abuse and ensures fair usage

## 🏁 Quick Start

### Prerequisites
```bash
# Install dependencies
npm i

# 2) start proxy
npm run dev
# -> http://localhost:8787  (health: /health, state: /sot/state, events: /events)

# 3) open TUI in another terminal
npm run tui

# 4) run a proof (Puppeteer smoke) so the proxy has evidence
npm run smoke    # creates tmp/example.png

# 5) call the proxy (will pass once evidence exists)
curl -s -X POST http://localhost:8787/proxy/respond \
  -H 'Authorization: Bearer local-dev-key' \
  -H 'content-type: application/json' \
  -d '{"prompt":"status please"}' | jq .

# 6) generate Mermaid chart
npm run mermaid
# -> artifacts/milestones.mmd
```

## Endpoints
- `GET  /health` → { ok, version, ts }
- `GET  /events` (SSE) → emits milestone and proxy events
- `GET  /sot/state` → milestone table
- `GET  /sot/next?from=<id>`
- `POST /sot/propose` { milestoneId, claim, evidence[] } (validates evidence)
- `POST /sot/approve` { milestoneId, approver, lock }
- `POST /sot/backtrack` { milestoneId, reason }
- `POST /proxy/respond` { prompt } → 412 if unproven

## Evidence Types
- `artifact`: { type:'artifact', path, minBytes?, maxAgeSec? }
- `http`: { type:'http', url, expectStatus?, schemaName? }
- `citation`: { type:'citation', url, mustContain[], quote? }

## 🧪 Quality Management System

NoBull AI includes a comprehensive quality management system designed to ensure production readiness and prevent deployment of insecure or unreliable code.

### Test Suite Architecture

#### 🎯 Test Projects
- **API Smoke Tests** (`api-smoke`) - Critical path validation
- **Authentication Tests** (`auth`) - Security and authorization flows  
- **Accessibility Tests** (`accessibility`) - API usability and screen reader compatibility
- **Performance Tests** (`performance`) - Load testing and benchmarks
- **Cross-Browser Tests** (`firefox`) - Multi-browser compatibility
- **Mobile Tests** (`mobile`) - Mobile device compatibility

#### 🛡️ Production Readiness Scanner
```bash
# Check for production blockers
npm run production-check

# Scans for:
# - Hardcoded credentials (API keys, passwords)
# - Mock/test data (lorem ipsum, placeholder content)  
# - Development artifacts (TODO comments, debug statements)
# - Insecure configurations (localhost URLs, test domains)
```

### 🚦 Quality Gates

The system enforces strict quality gates that **BLOCK DEPLOYMENT** until all criteria pass:

#### Stage 1: Security & Static Analysis
- Production readiness scan (0 errors required)
- Hardcoded credential detection
- Code quality checks

#### Stage 2: Unit & Integration Tests  
- API endpoint validation
- Business logic verification
- Database schema testing

#### Stage 3: End-to-End Testing
- Critical path smoke tests
- Authentication flow validation
- API accessibility compliance

#### Stage 4: Performance & Load Testing
- Response time benchmarks (health < 100ms, memory < 500ms)
- Concurrent request handling (10 requests < 3s)
- Memory leak detection (< 50MB increase)

#### Stage 5: Cross-Browser & Mobile
- Firefox compatibility testing
- Mobile device API access
- Progressive enhancement validation

#### Stage 6: Production Validation
- Final security scan
- Environment configuration check
- Release readiness report

### 🏃‍♂️ Running Tests Locally

```bash
# Install test dependencies
npm install
npx playwright install

# Run all quality gates
npm run test:all

# Run specific test suites
npm run test:smoke          # API smoke tests
npm run test:auth           # Authentication tests  
npm run test:a11y           # Accessibility tests
npm run test:performance    # Performance benchmarks
npm run test:security       # Security validation

# Production readiness check
npm run production-check    # Must pass before deployment
```

### 🔄 CI/CD Pipeline

The GitHub Actions workflow automatically runs all quality gates on:
- **Push to main/master** - Full validation suite
- **Pull requests** - Complete quality assessment  
- **Release branches** - Production readiness validation

**Manual approval required** for production deployment after all gates pass.

### 📊 Performance Thresholds

| Metric | Threshold | Test |
|--------|-----------|------|
| Health endpoint | < 100ms | Performance suite |
| Memory state query | < 500ms | Performance suite | 
| Content ingestion | < 2s | Performance suite |
| Concurrent requests (10) | < 3s | Load testing |
| Memory increase | < 50MB | Memory leak detection |

### 🚨 Production Blockers

The following issues **PREVENT DEPLOYMENT**:

#### Security Issues
- Hardcoded API keys or passwords
- Test/mock/demo credentials in code
- SQL injection vulnerabilities  
- Missing authentication checks

#### Code Quality Issues
- Development comments in production code
- Console.debug/debugger statements
- Placeholder or lorem ipsum content
- Development URLs or localhost references

#### Test Failures
- Any API smoke test failure
- Authentication bypass vulnerabilities
- Performance below SLA thresholds
- Memory leaks detected

## 🛠️ Development Workflow

### Environment Setup
```bash
# Required environment variables
export NOBULL_API_KEY="your-production-api-key"
export NOBULL_BASE_URL="http://localhost:8787"

# Start development server
npm run dev

# Run quality checks before committing
npm run pre-commit
```

### Testing Best Practices
- **Never use hardcoded credentials** - All tests use environment variables
- **Real data only** - No mock, placeholder, or lorem ipsum content
- **Production-like conditions** - Tests mirror production environment
- **Comprehensive coverage** - All critical paths validated
- **Performance awareness** - All tests include timing assertions

## 📖 Documentation

- **[Test Execution Guide](./TEST-EXECUTION-GUIDE.md)** - Comprehensive testing documentation
- **[Production Checklist](./PRODUCTION-CHECKLIST.md)** - Deployment readiness requirements
- **[GitHub Actions Workflow](./.github/workflows/quality-gates.yml)** - CI/CD pipeline configuration

## Acceptance Checks
- `npm run smoke` creates tmp/example.png (>5KB).
- `POST /proxy/respond` returns 200 with claims[0].evidence[0].sha256 and a green event in TUI.
- Delete tmp/example.png and call /proxy/respond → returns 412 and TUI shows BLOCKED.
- `npm run mermaid` outputs artifacts/milestones.mmd with colored nodes.

## 🎯 Quality Mission

NoBull AI maintains **zero tolerance** for production issues through:

- ✅ **Evidence-based responses only** - No hallucinations allowed
- ✅ **Comprehensive test coverage** - Every critical path validated  
- ✅ **Security-first development** - No hardcoded credentials ever
- ✅ **Performance guarantees** - SLA thresholds enforced
- ✅ **Accessibility compliance** - Universal API access
- ✅ **Production readiness** - Deployment blockers prevent issues

**Mission**: Test the product until it reaches perfection. Block releases until everything is green.