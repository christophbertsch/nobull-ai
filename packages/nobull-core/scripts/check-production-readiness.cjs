#!/usr/bin/env node

/**
 * Production Readiness Scanner
 * Scans codebase for hardcoded credentials, mock data, and test artifacts
 * FAILS CI/CD if any production blockers are found
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class ProductionReadinessChecker {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.scannedFiles = 0;
  }

  // Patterns that should NEVER appear in production code
  getBlockingPatterns() {
    return [
      // Hardcoded credentials and tokens
      { pattern: /password\s*[=:]\s*["'].*["']/gi, message: 'Hardcoded password detected' },
      { pattern: /api[_-]?key\s*[=:]\s*["'][^"']{1,20}["']/gi, message: 'Suspicious short API key detected' },
      { pattern: /secret\s*[=:]\s*["'].*["']/gi, message: 'Hardcoded secret detected' },
      { pattern: /token\s*[=:]\s*["'](?!Bearer|bearer)[^"']{1,30}["']/gi, message: 'Suspicious hardcoded token' },
      
      // Test/mock/demo data
      { pattern: /lorem\s+ipsum/gi, message: 'Lorem ipsum placeholder text found' },
      { pattern: /placeholder/gi, message: 'Placeholder content found' },
      { pattern: /todo:?\s+/gi, message: 'TODO comments must be resolved before production' },
      { pattern: /fixme:?\s+/gi, message: 'FIXME comments must be resolved' },
      { pattern: /hack:?\s+/gi, message: 'HACK comments must be resolved' },
      
      // Mock/test identifiers that shouldn't be in production
      { pattern: /"test-.*"/g, message: 'Test identifier in production code' },
      { pattern: /"mock-.*"/g, message: 'Mock identifier in production code' },
      { pattern: /"demo-(?!project|user|org).*"/g, message: 'Demo identifier in production code' },
      { pattern: /"example-.*"/g, message: 'Example identifier in production code' },
      { pattern: /"fake-.*"/g, message: 'Fake identifier in production code' },
      
      // Common weak/test credentials
      { pattern: /password123/gi, message: 'Weak test password detected' },
      { pattern: /admin.*admin/gi, message: 'Default admin credentials detected' },
      { pattern: /test.*test/gi, message: 'Test credentials detected' },
      { pattern: /12345/g, message: 'Weak numeric sequence detected' },
      
      // Development URLs that shouldn't be hardcoded
      { pattern: /localhost:\d+/g, message: 'Hardcoded localhost URL detected' },
      { pattern: /127\.0\.0\.1:\d+/g, message: 'Hardcoded 127.0.0.1 URL detected' },
      
      // Console debugging statements
      { pattern: /console\.debug/g, message: 'Debug console statements should be removed' },
      { pattern: /console\.trace/g, message: 'Trace console statements should be removed' },
      { pattern: /debugger\s*;/g, message: 'Debugger statements must be removed' },
    ];
  }

  // Patterns that are warnings but don't block production
  getWarningPatterns() {
    return [
      { pattern: /console\.log/g, message: 'Console.log statements should be reviewed' },
      { pattern: /console\.warn/g, message: 'Console.warn statements should be reviewed' },
      { pattern: /\.only\(/g, message: 'Test .only() calls should be removed' },
      { pattern: /\.skip\(/g, message: 'Test .skip() calls should be reviewed' },
    ];
  }

  // Files to always exclude from scanning
  getExcludedPaths() {
    return [
      'node_modules',
      '.git',
      'test-results',
      'playwright-report',
      'coverage',
      'dist',
      'build',
      '.env.example',
      'README.md',
      'CHANGELOG.md',
      'LICENSE',
      // Allow test files to have test data
      'test/',
      'tests/',
      '__tests__/',
      '*.test.js',
      '*.spec.js',
      '*.test.ts',
      '*.spec.ts',
      // Scripts can have examples
      'scripts/',
      'docs/',
      'examples/',
    ];
  }

  shouldExcludeFile(filePath) {
    const excluded = this.getExcludedPaths();
    return excluded.some(excludePath => {
      if (excludePath.includes('*')) {
        const regex = new RegExp(excludePath.replace('*', '.*'));
        return regex.test(filePath);
      }
      return filePath.includes(excludePath);
    });
  }

  scanFile(filePath) {
    if (this.shouldExcludeFile(filePath)) {
      return;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf8');
      this.scannedFiles++;

      // Check blocking patterns
      this.getBlockingPatterns().forEach(({ pattern, message }) => {
        const matches = content.match(pattern);
        if (matches) {
          this.errors.push({
            file: filePath,
            message: message,
            matches: matches.slice(0, 3), // Limit to first 3 matches
            line: this.getLineNumber(content, matches[0])
          });
        }
      });

      // Check warning patterns
      this.getWarningPatterns().forEach(({ pattern, message }) => {
        const matches = content.match(pattern);
        if (matches) {
          this.warnings.push({
            file: filePath,
            message: message,
            matches: matches.slice(0, 2),
            line: this.getLineNumber(content, matches[0])
          });
        }
      });

    } catch (error) {
      this.warnings.push({
        file: filePath,
        message: `Failed to scan file: ${error.message}`,
        matches: [],
        line: 0
      });
    }
  }

  getLineNumber(content, match) {
    const index = content.indexOf(match);
    if (index === -1) return 0;
    return content.substring(0, index).split('\n').length;
  }

  scanDirectory(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        if (!this.shouldExcludeFile(fullPath)) {
          this.scanDirectory(fullPath);
        }
      } else if (entry.isFile()) {
        // Only scan relevant file types
        if (this.isRelevantFile(entry.name)) {
          this.scanFile(fullPath);
        }
      }
    }
  }

  isRelevantFile(filename) {
    const extensions = ['.js', '.ts', '.jsx', '.tsx', '.json', '.env', '.yml', '.yaml', '.md'];
    return extensions.some(ext => filename.endsWith(ext));
  }

  checkEnvironmentVariables() {
    const requiredProdVars = ['NOBULL_API_KEY'];
    const forbiddenProdVars = ['TEST_API_KEY', 'MOCK_TOKEN', 'DEMO_SECRET'];

    for (const varName of requiredProdVars) {
      if (!process.env[varName]) {
        this.errors.push({
          file: 'environment',
          message: `Required production environment variable missing: ${varName}`,
          matches: [],
          line: 0
        });
      } else if (process.env[varName].length < 10) {
        this.errors.push({
          file: 'environment',
          message: `Environment variable ${varName} appears to be too short for production`,
          matches: [process.env[varName]],
          line: 0
        });
      }
    }

    for (const varName of forbiddenProdVars) {
      if (process.env[varName]) {
        this.errors.push({
          file: 'environment',
          message: `Development environment variable found in production: ${varName}`,
          matches: [],
          line: 0
        });
      }
    }
  }

  checkDependencies() {
    try {
      const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
      const devDependencies = Object.keys(packageJson.devDependencies || {});
      const dependencies = Object.keys(packageJson.dependencies || {});

      // Check for development tools in production dependencies
      const devTools = ['nodemon', 'jest', 'mocha', 'sinon', 'mock', 'faker'];
      devTools.forEach(tool => {
        if (dependencies.includes(tool)) {
          this.warnings.push({
            file: 'package.json',
            message: `Development tool '${tool}' found in production dependencies`,
            matches: [tool],
            line: 0
          });
        }
      });

    } catch (error) {
      this.warnings.push({
        file: 'package.json',
        message: `Failed to analyze dependencies: ${error.message}`,
        matches: [],
        line: 0
      });
    }
  }

  checkGitSecrets() {
    try {
      // Check if any secrets are staged for commit
      const stagedFiles = execSync('git diff --staged --name-only', { encoding: 'utf8' }).trim();
      if (stagedFiles) {
        console.log('🔍 Checking staged files for secrets...');
        stagedFiles.split('\n').forEach(file => {
          if (this.isRelevantFile(file) && fs.existsSync(file)) {
            this.scanFile(file);
          }
        });
      }
    } catch (error) {
      // Git commands might fail in CI, that's okay
      console.log('⚠️ Could not check git status, proceeding with full scan...');
    }
  }

  printResults() {
    console.log(`\n🔍 Production Readiness Scan Complete`);
    console.log(`   Files scanned: ${this.scannedFiles}`);
    console.log(`   Errors: ${this.errors.length}`);
    console.log(`   Warnings: ${this.warnings.length}\n`);

    if (this.errors.length > 0) {
      console.log('❌ PRODUCTION BLOCKING ISSUES:');
      console.log('================================\n');
      
      this.errors.forEach((error, index) => {
        console.log(`${index + 1}. ${error.message}`);
        console.log(`   File: ${error.file}:${error.line}`);
        if (error.matches.length > 0) {
          console.log(`   Found: ${error.matches.join(', ')}`);
        }
        console.log('');
      });
    }

    if (this.warnings.length > 0) {
      console.log('⚠️  WARNINGS (review recommended):');
      console.log('================================\n');
      
      this.warnings.forEach((warning, index) => {
        console.log(`${index + 1}. ${warning.message}`);
        console.log(`   File: ${warning.file}:${warning.line}`);
        console.log('');
      });
    }

    if (this.errors.length === 0 && this.warnings.length === 0) {
      console.log('✅ All production readiness checks passed!');
      console.log('   No hardcoded credentials or test artifacts detected.');
      return 0;
    }

    if (this.errors.length > 0) {
      console.log('\n🚫 DEPLOYMENT BLOCKED');
      console.log('Fix all errors above before deploying to production.');
      return 1;
    }

    if (this.warnings.length > 0) {
      console.log('\n✅ Ready for production (with warnings)');
      console.log('Consider addressing warnings above.');
      return 0;
    }
  }

  run() {
    console.log('🔍 Starting NoBull AI Production Readiness Check...\n');
    
    const rootDir = process.cwd();
    console.log(`Scanning directory: ${rootDir}`);
    
    this.scanDirectory(rootDir);
    this.checkEnvironmentVariables();
    this.checkDependencies();
    this.checkGitSecrets();
    
    return this.printResults();
  }
}

// Run the checker
if (require.main === module) {
  const checker = new ProductionReadinessChecker();
  const exitCode = checker.run();
  process.exit(exitCode);
}

module.exports = ProductionReadinessChecker;