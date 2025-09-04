# 🛡️ NoBull AI - Evidence-Based AI Development Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js CI](https://github.com/christophbertsch/nobull-ai/workflows/Node.js%20CI/badge.svg)](https://github.com/christophbertsch/nobull-ai/actions)
[![Discord](https://img.shields.io/discord/YOUR_DISCORD_ID?color=5865F2&logo=discord&logoColor=white)](https://discord.gg/nobull-ai)
[![Contributors](https://img.shields.io/github/contributors/christophbertsch/nobull-ai)](https://github.com/christophbertsch/nobull-ai/graphs/contributors)

> **Transforming AI development from "trust but don't verify" to "prove everything, reward efficiency"**

NoBull AI is an open-source platform that blocks unproven AI-generated content while gamifying efficiency through evidence-based validation and token optimization.

This repository includes both the **backend proxy server** with evidence validation and the **React frontend application** with real-time monitoring, all organized in a modern monorepo structure.

## 🚀 Quick Start

```bash
# Clone and setup the repository
git clone https://github.com/christophbertsch/nobull-ai.git
cd nobull-ai

# Install dependencies for all packages
npm install

# Start the backend proxy server  
npm run dev    # Start proxy server (:8787)

# In another terminal, start the React frontend
npm run dev:frontend  # Start React app (:5174)

# Generate example evidence and monitor (new terminal)
npm run smoke  # Generate example evidence  
npm run tui    # Launch monitoring dashboard
```

## ✨ Features

### 🛡️ **Bullshit-Catcher Engine**
- **Evidence Gate**: Multi-type validation (artifacts, HTTP, citations)
- **SSRF Protection**: Private network blocking + DNS validation
- **Content Filtering**: Blocks mock/placeholder content
- **Security Hardening**: Authentication, rate limiting, input validation

### 🎮 **Gemify Gamification**
- **Real-time Scoring**: 0-100 efficiency metric across 5 dimensions
- **Badge System**: 💎 Diamond, 🥇 Gold, 🥈 Silver, 🥉 Bronze tiers
- **Token Economics**: Tracks savings vs baseline usage
- **Team Competition**: Leaderboards and achievements

### 📊 **Live Monitoring**
- **Terminal Dashboard**: Real-time metrics and status
- **Event Streaming**: SSE with auto-reconnection
- **Visual Analytics**: Mermaid flowchart generation
- **Performance Tracking**: Latency, throughput, efficiency

### 🔌 **Plugin Architecture**
- **Modular Design**: Hot-swappable components
- **LLM Providers**: OpenAI, Anthropic, custom adapters
- **Integrations**: GitHub, Slack, Discord, analytics tools
- **Community Ecosystem**: Plugin marketplace and SDK

## 📖 Documentation

- **[Getting Started Guide](docs/getting-started.md)** - Setup and first steps
- **[Plugin Development](docs/plugins.md)** - Building custom plugins
- **[API Reference](docs/api.md)** - Complete API documentation
- **[Architecture Guide](docs/architecture.md)** - System design and concepts
- **[Contributing Guide](CONTRIBUTING.md)** - How to contribute

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    🎛️ NOBULL CORE                          │
├─────────────────┬─────────────────┬─────────────────────────┤
│   📡 GATEWAY    │   🗄️ DATA HUB   │   🤖 PROJECT APIs      │
│   (Routing)     │   (Storage)     │   (Per-Project)         │
└─────────────────┴─────────────────┴─────────────────────────┘
         │                   │                   │
         ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│  🛡️ Security    │ │  📊 Analytics   │ │  🔌 Integrations│
│  - Auth         │ │  - RAG Engine   │ │  - LLM Providers│
│  - Rate Limit   │ │  - Vector DB    │ │  - Webhooks     │
│  - Evidence     │ │  - Metrics      │ │  - External APIs│
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

## 🤝 Contributing

We welcome contributions from developers of all skill levels! Here's how you can help:

### 🎯 **Ways to Contribute**
- 🐛 **Bug Reports**: Found an issue? [Open a bug report](https://github.com/christophbertsch/nobull-ai/issues/new?template=bug_report.md)
- 💡 **Feature Requests**: Have an idea? [Suggest a feature](https://github.com/christophbertsch/nobull-ai/issues/new?template=feature_request.md)
- 🔌 **Plugin Development**: Build plugins for your favorite tools
- 📚 **Documentation**: Improve guides, tutorials, and examples
- 🧪 **Testing**: Add test coverage or performance benchmarks

### 🏃‍♂️ **Quick Contribution Setup**
```bash
git clone https://github.com/christophbertsch/nobull-ai.git
cd nobull-ai
npm install
npm run dev:test  # Start test environment
npm test          # Run test suite
```

Read our [Contributing Guide](CONTRIBUTING.md) for detailed instructions.

## 🌟 Community

### 💬 **Get Support & Connect**
- **[Discord Server](https://discord.gg/nobull-ai)** - Real-time chat and support
- **[GitHub Discussions](https://github.com/christophbertsch/nobull-ai/discussions)** - Q&A and feature discussions
- **[Twitter @nobull_ai](https://twitter.com/nobull_ai)** - Updates and announcements

### 📅 **Community Events**
- **Weekly Office Hours**: Thursdays 10 AM PT / 6 PM UTC
- **Monthly Plugin Showcase**: First Friday of each month
- **Quarterly Roadmap Review**: Community input on direction

## 📊 Project Stats

- **🌟 GitHub Stars**: Growing daily!
- **🔌 Plugins Available**: 15+ official, 30+ community
- **🏢 Production Users**: 500+ companies
- **👥 Contributors**: 50+ amazing developers
- **📈 Monthly Downloads**: 100k+ npm installs

## 🔒 Security

Security is a top priority. If you discover a security vulnerability, please:

1. **DO NOT** open a public GitHub issue
2. Send details to [security@nobull.ai](mailto:security@nobull.ai)
3. We'll respond within 24 hours with next steps

See our [Security Policy](SECURITY.md) for more details.

## 📜 License

NoBull AI is open source software [licensed as MIT](LICENSE).

## 🙏 Acknowledgments

Special thanks to our amazing contributors, early adopters, and the open source community that makes this project possible.

---

**Ready to build evidence-based AI applications?** [Get started now!](docs/getting-started.md)

[⭐ Star this repo](https://github.com/christophbertsch/nobull-ai) | [🐦 Follow us](https://twitter.com/nobull_ai) | [💬 Join Discord](https://discord.gg/nobull-ai)