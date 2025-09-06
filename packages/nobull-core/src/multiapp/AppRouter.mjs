/**
 * NoBull Multi-App Router
 * 
 * Central clearing station for multiple applications using NoBull.
 * Identifies, routes, and manages requests from different applications.
 */

export class AppRouter {
  constructor() {
    // Registry of known applications and their configurations
    this.appRegistry = new Map();
    
    // Default app configurations
    this.setupDefaultApps();
  }

  setupDefaultApps() {
    // Desktop Application
    this.registerApp({
      id: 'nobull-desktop',
      name: 'NoBull Desktop',
      type: 'desktop',
      patterns: {
        userAgent: /electron/i,
        origin: /^file:\/\//,
        apiKeyPattern: /^desktop_/
      },
      config: {
        rateLimits: { requestsPerMinute: 100 },
        features: ['optimization', 'analytics', 'evidence'],
        priority: 'high'
      }
    });

    // Browser Extension
    this.registerApp({
      id: 'browser-extension',
      name: 'Browser Extension',
      type: 'extension',
      patterns: {
        userAgent: /chrome|firefox|safari/i,
        origin: /^chrome-extension|^moz-extension|^safari-extension/,
        apiKeyPattern: /^ext_/
      },
      config: {
        rateLimits: { requestsPerMinute: 150 },
        features: ['optimization', 'evidence'],
        priority: 'high'
      }
    });

    // VS Code Extension
    this.registerApp({
      id: 'vscode-extension',
      name: 'VS Code Extension',
      type: 'ide',
      patterns: {
        userAgent: /vscode/i,
        apiKeyPattern: /^vscode_/,
        customHeaders: ['x-vscode-version']
      },
      config: {
        rateLimits: { requestsPerMinute: 200 },
        features: ['optimization', 'analytics', 'caching'],
        priority: 'high'
      }
    });

    // Web Application
    this.registerApp({
      id: 'web-app',
      name: 'Web Application',
      type: 'web',
      patterns: {
        origin: /^https?:\/\/localhost|^https?:\/\/127\.0\.0\.1/,
        apiKeyPattern: /^web_/
      },
      config: {
        rateLimits: { requestsPerMinute: 80 },
        features: ['optimization', 'analytics'],
        priority: 'medium'
      }
    });

    // Mobile Application
    this.registerApp({
      id: 'mobile-app',
      name: 'Mobile Application',
      type: 'mobile',
      patterns: {
        userAgent: /mobile|android|ios/i,
        apiKeyPattern: /^mobile_/
      },
      config: {
        rateLimits: { requestsPerMinute: 50 },
        features: ['optimization'],
        priority: 'medium'
      }
    });

    // API/CLI Tools
    this.registerApp({
      id: 'api-client',
      name: 'API Client',
      type: 'api',
      patterns: {
        userAgent: /curl|postman|insomnia|api/i,
        apiKeyPattern: /^api_/
      },
      config: {
        rateLimits: { requestsPerMinute: 300 },
        features: ['optimization', 'analytics'],
        priority: 'low'
      }
    });

    // Generic/Unknown Applications
    this.registerApp({
      id: 'generic',
      name: 'Generic Application',
      type: 'unknown',
      patterns: {}, // Matches anything
      config: {
        rateLimits: { requestsPerMinute: 30 },
        features: ['optimization'],
        priority: 'low'
      }
    });
  }

  registerApp(appConfig) {
    this.appRegistry.set(appConfig.id, {
      ...appConfig,
      registeredAt: new Date(),
      stats: {
        requests: 0,
        errors: 0,
        lastSeen: null
      }
    });
  }

  /**
   * Identify which application made this request
   */
  identifyApp(req) {
    const context = this.extractRequestContext(req);
    
    // Try to match against registered apps
    for (const [appId, appConfig] of this.appRegistry) {
      if (this.matchesApp(context, appConfig)) {
        // Update stats
        appConfig.stats.requests++;
        appConfig.stats.lastSeen = new Date();
        
        return {
          appId,
          appName: appConfig.name,
          appType: appConfig.type,
          config: appConfig.config,
          context,
          matchedBy: this.getMatchReason(context, appConfig)
        };
      }
    }

    // Fallback to generic
    return this.getFallbackApp(context);
  }

  extractRequestContext(req) {
    return {
      userAgent: req.get('user-agent') || '',
      origin: req.get('origin') || req.get('referer') || '',
      apiKey: req.body.api_key || req.get('authorization')?.replace('Bearer ', '') || '',
      customHeaders: this.extractCustomHeaders(req),
      ip: req.ip || req.connection?.remoteAddress || '',
      sessionId: req.get('x-session-id') || '',
      requestId: req.get('x-request-id') || this.generateRequestId(),
      timestamp: new Date()
    };
  }

  extractCustomHeaders(req) {
    const customHeaders = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (key.startsWith('x-') || key.startsWith('nobull-')) {
        customHeaders[key] = value;
      }
    }
    return customHeaders;
  }

  matchesApp(context, appConfig) {
    const patterns = appConfig.patterns;
    
    // Check User-Agent pattern
    if (patterns.userAgent && !patterns.userAgent.test(context.userAgent)) {
      return false;
    }
    
    // Check Origin pattern
    if (patterns.origin && !patterns.origin.test(context.origin)) {
      return false;
    }
    
    // Check API Key pattern
    if (patterns.apiKeyPattern && !patterns.apiKeyPattern.test(context.apiKey)) {
      return false;
    }
    
    // Check custom headers
    if (patterns.customHeaders) {
      for (const header of patterns.customHeaders) {
        if (!context.customHeaders[header]) {
          return false;
        }
      }
    }
    
    return true;
  }

  getMatchReason(context, appConfig) {
    const reasons = [];
    const patterns = appConfig.patterns;
    
    if (patterns.userAgent?.test(context.userAgent)) {
      reasons.push('user-agent');
    }
    if (patterns.origin?.test(context.origin)) {
      reasons.push('origin');
    }
    if (patterns.apiKeyPattern?.test(context.apiKey)) {
      reasons.push('api-key');
    }
    if (patterns.customHeaders?.some(h => context.customHeaders[h])) {
      reasons.push('custom-headers');
    }
    
    return reasons.join(', ') || 'fallback';
  }

  getFallbackApp(context) {
    const genericApp = this.appRegistry.get('generic');
    genericApp.stats.requests++;
    genericApp.stats.lastSeen = new Date();
    
    return {
      appId: 'generic',
      appName: genericApp.name,
      appType: genericApp.type,
      config: genericApp.config,
      context,
      matchedBy: 'fallback'
    };
  }

  generateRequestId() {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get routing configuration for an app
   */
  getRoutingConfig(appId) {
    return this.appRegistry.get(appId)?.config || this.appRegistry.get('generic').config;
  }

  /**
   * Check if an app has a specific feature enabled
   */
  hasFeature(appId, feature) {
    const config = this.getRoutingConfig(appId);
    return config.features?.includes(feature) || false;
  }

  /**
   * Get rate limit for an app
   */
  getRateLimit(appId) {
    const config = this.getRoutingConfig(appId);
    return config.rateLimits || { requestsPerMinute: 30 };
  }

  /**
   * Get all registered apps with their stats
   */
  getAppStats() {
    const stats = {};
    for (const [appId, appConfig] of this.appRegistry) {
      stats[appId] = {
        name: appConfig.name,
        type: appConfig.type,
        stats: appConfig.stats,
        config: appConfig.config
      };
    }
    return stats;
  }

  /**
   * Update app configuration
   */
  updateAppConfig(appId, updates) {
    const app = this.appRegistry.get(appId);
    if (app) {
      app.config = { ...app.config, ...updates };
      return true;
    }
    return false;
  }
}

export default AppRouter;