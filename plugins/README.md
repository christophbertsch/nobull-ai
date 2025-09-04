# 🔌 NoBull AI Plugins

Welcome to the NoBull AI plugin ecosystem! This directory contains official plugins that extend the core platform functionality.

## 📋 Official Plugins

### 🤖 **LLM Providers**
- [`@nobull/plugin-openai`](./openai/) - OpenAI GPT integration
- [`@nobull/plugin-anthropic`](./anthropic/) - Anthropic Claude integration
- [`@nobull/plugin-local-llm`](./local-llm/) - Local model support

### 🛡️ **Authentication**
- [`@nobull/plugin-auth-basic`](./auth-basic/) - Bearer token authentication
- [`@nobull/plugin-auth-jwt`](./auth-jwt/) - JWT authentication
- [`@nobull/plugin-auth-oauth`](./auth-oauth/) - OAuth 2.0 integration

### 📊 **Analytics & Monitoring**
- [`@nobull/plugin-analytics`](./analytics/) - Advanced metrics collection
- [`@nobull/plugin-prometheus`](./prometheus/) - Prometheus metrics
- [`@nobull/plugin-logging`](./logging/) - Enhanced logging

### 🔌 **Integrations**
- [`@nobull/plugin-slack`](./slack/) - Slack notifications
- [`@nobull/plugin-discord`](./discord/) - Discord webhooks
- [`@nobull/plugin-github`](./github/) - GitHub integration

### 🗄️ **Storage**
- [`@nobull/plugin-postgres`](./postgres/) - PostgreSQL backend
- [`@nobull/plugin-redis`](./redis/) - Redis caching
- [`@nobull/plugin-mongodb`](./mongodb/) - MongoDB storage

## 🚀 Quick Start

### Installing Plugins
```bash
# Install via CLI
npx @nobull/cli plugin install @nobull/plugin-openai

# Or manually
npm install @nobull/plugin-openai
```

### Using Plugins
```javascript
// In your nobull config
export default {
  plugins: [
    {
      name: '@nobull/plugin-openai',
      config: {
        apiKey: process.env.OPENAI_API_KEY,
        model: 'gpt-4'
      }
    }
  ]
};
```

## 🛠️ Plugin Development

### Creating a Plugin
```bash
# Generate plugin template
npx @nobull/cli plugin create my-awesome-plugin

# Plugin structure
my-awesome-plugin/
├── src/
│   ├── index.js      # Main plugin code
│   └── config.js     # Configuration schema
├── tests/            # Plugin tests
├── docs/            # Plugin documentation
├── plugin.json      # Plugin manifest
└── package.json     # Dependencies
```

### Plugin API
```javascript
// Basic plugin structure
export default class MyPlugin {
  constructor(core, config) {
    this.core = core;
    this.config = config;
  }

  // Hook into request lifecycle
  async ['request.auth'](context) {
    // Authentication logic
    return context;
  }

  async ['llm.request'](context) {
    // LLM processing logic
    return context;
  }

  // Provide additional routes
  getRoutes() {
    return {
      '/my-plugin/status': this.getStatus.bind(this),
      '/my-plugin/config': this.getConfig.bind(this)
    };
  }
}
```

### Plugin Hooks
Available hooks for extending functionality:

#### Request Lifecycle
- `request.validate` - Pre-validation
- `request.auth` - Authentication
- `request.ratelimit` - Rate limiting
- `request.enrich` - Context enrichment

#### LLM Processing
- `llm.before` - Pre-LLM processing
- `llm.request` - LLM API calls
- `llm.response` - Post-LLM processing

#### Evidence Validation
- `evidence.validate` - Evidence checking
- `evidence.artifact` - Artifact validation
- `evidence.http` - HTTP validation

#### Scoring & Response
- `scoring.calculate` - Gemify calculation
- `scoring.badge` - Badge assignment
- `response.format` - Response formatting
- `response.log` - Logging
- `response.notify` - Notifications

## 📚 Resources

- [Plugin Development Guide](../docs/plugins.md)
- [API Reference](../docs/plugin-api.md)
- [Plugin Examples](../examples/plugins/)
- [Community Plugins](https://plugins.nobull.ai)

## 🤝 Contributing

1. **Follow the [Plugin Guidelines](../CONTRIBUTING.md#plugin-development)**
2. **Test thoroughly** with real-world scenarios
3. **Document everything** - README, API docs, examples
4. **Submit for review** via pull request
5. **Maintain compatibility** with core version requirements

## 📜 Plugin Manifest Example

```json
{
  "name": "@nobull/plugin-example",
  "version": "1.0.0",
  "type": "integration",
  "category": "analytics",
  "nobull": {
    "minCoreVersion": "2.0.0",
    "compatibility": ["2.x"],
    "hooks": ["response.log", "scoring.calculate"],
    "config": {
      "apiKey": { "type": "string", "required": true },
      "endpoint": { "type": "string", "default": "https://api.example.com" }
    },
    "permissions": ["network.outbound", "storage.write"],
    "dependencies": []
  },
  "main": "src/index.js",
  "author": "Plugin Author",
  "license": "MIT",
  "repository": "https://github.com/username/nobull-plugin-example"
}
```

---

**Ready to extend NoBull AI?** Check out the [Plugin Development Tutorial](../docs/plugin-tutorial.md) to get started! 🚀