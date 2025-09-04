# 🤝 Contributing to NoBull AI

Thank you for your interest in contributing to NoBull AI! This guide will help you get started and make your first contribution.

## 🎯 Ways to Contribute

### 🐛 **Bug Reports**
Found a bug? Help us fix it!
- Use the [Bug Report template](https://github.com/christophbertsch/nobull-ai/issues/new?template=bug_report.md)
- Include steps to reproduce, expected vs actual behavior
- Add screenshots, logs, or error messages if relevant

### 💡 **Feature Requests**
Have an idea to improve NoBull AI?
- Use the [Feature Request template](https://github.com/christophbertsch/nobull-ai/issues/new?template=feature_request.md)
- Describe the problem you're solving
- Explain your proposed solution
- Consider implementation complexity

### 🔌 **Plugin Development**
Build integrations for tools you love:
- Follow the [Plugin Development Guide](docs/plugins.md)
- Use the plugin template: `npx @nobull/cli plugin create`
- Submit to the community plugin registry

### 📚 **Documentation**
Help others learn and use NoBull AI:
- Fix typos, improve clarity, add examples
- Write tutorials for common use cases
- Translate documentation to other languages

### 🧪 **Testing & Quality**
Improve reliability and performance:
- Add unit tests for new features
- Create integration test scenarios
- Performance benchmarking and optimization

## 🚀 Development Setup

### Prerequisites
- Node.js 18+ and npm 8+
- Git 2.28+
- Basic familiarity with JavaScript/TypeScript

### Quick Setup
```bash
# 1. Fork and clone the repository
git clone https://github.com/YOUR_USERNAME/nobull-ai.git
cd nobull-ai

# 2. Install dependencies
npm install

# 3. Set up development environment
cp .env.example .env
npm run dev:setup

# 4. Start development server
npm run dev

# 5. Run tests
npm test
```

### Development Workflow
```bash
# Create a feature branch
git checkout -b feature/amazing-new-feature

# Make your changes
# Write tests for new functionality
# Ensure all tests pass
npm test

# Lint and format code
npm run lint:fix
npm run format

# Commit with conventional commits
git commit -m "feat: add amazing new feature"

# Push and create pull request
git push origin feature/amazing-new-feature
```

## 📋 Contribution Guidelines

### 🎨 **Code Style**
- Use ESLint + Prettier (configured automatically)
- Follow existing patterns and conventions
- Write self-documenting code with clear variable names
- Add JSDoc comments for public functions

### 🧪 **Testing Requirements**
- Add unit tests for all new functions
- Include integration tests for API endpoints
- Maintain test coverage above 80%
- Test both success and error scenarios

### 📝 **Commit Messages**
We use [Conventional Commits](https://www.conventionalcommits.org/):

```bash
feat: add new plugin system
fix: resolve rate limiting bug
docs: update API documentation
test: add integration tests
refactor: simplify evidence validation
```

### 📖 **Pull Request Process**

1. **Before Opening**
   - Ensure all tests pass: `npm test`
   - Run linting: `npm run lint`
   - Update documentation if needed
   - Add changelog entry if applicable

2. **PR Description**
   - Use the provided template
   - Link to related issues: `Fixes #123`
   - Describe what changed and why
   - Include screenshots for UI changes

3. **Review Process**
   - Maintainer will review within 48 hours
   - Address feedback promptly
   - Keep commits clean and logical
   - Squash commits before merge if requested

## 🔌 Plugin Development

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

### Plugin Guidelines
- Follow the [Plugin API specification](docs/plugin-api.md)
- Include comprehensive tests
- Document configuration options
- Provide usage examples
- Handle errors gracefully

### Submitting Plugins
1. Test thoroughly with real-world scenarios
2. Include documentation and examples
3. Submit for community review
4. Follow security best practices

## 🌟 Community Guidelines

### 🤝 **Code of Conduct**
We are committed to providing a welcoming and inclusive environment. Please read our [Code of Conduct](CODE_OF_CONDUCT.md).

### 💬 **Communication Channels**
- **GitHub Discussions**: Feature requests, Q&A, general discussion
- **Discord**: Real-time chat, community support
- **Issues**: Bug reports, specific problems
- **Email**: security@nobull.ai for security issues

### 🎉 **Recognition**
Contributors are recognized through:
- GitHub contributor badge
- Mention in release notes
- Community shoutouts on social media
- Annual contributor appreciation

## 🏆 Maintainer Guide

### For Core Maintainers

#### Review Process
- Review PRs within 48 hours
- Provide constructive feedback
- Ensure tests pass and code quality standards
- Check security implications

#### Release Process
```bash
# Create release branch
git checkout -b release/v1.2.0

# Update version and changelog
npm version minor
npm run changelog:update

# Create release PR
gh pr create --title "Release v1.2.0"

# After merge, tag and publish
git tag v1.2.0
npm publish
gh release create v1.2.0
```

#### Plugin Review
- Security audit for malicious code
- Performance impact assessment
- API compatibility check
- Documentation review

## 🎓 Learning Resources

### Getting Started
- [Architecture Overview](docs/architecture.md)
- [API Reference](docs/api.md)
- [Plugin Development Tutorial](docs/plugin-tutorial.md)

### Advanced Topics
- [Performance Optimization](docs/performance.md)
- [Security Best Practices](docs/security.md)
- [Scaling and Deployment](docs/deployment.md)

## ❓ Need Help?

### Common Questions
- Check [FAQ](docs/faq.md) for quick answers
- Search [existing issues](https://github.com/christophbertsch/nobull-ai/issues)
- Browse [GitHub Discussions](https://github.com/christophbertsch/nobull-ai/discussions)

### Getting Support
- **Community**: Discord server for real-time help
- **Documentation**: Comprehensive guides and tutorials
- **Issues**: For bug reports and feature requests
- **Discussions**: For questions and brainstorming

---

## 🙏 Thank You!

Every contribution, no matter how small, makes NoBull AI better for everyone. We appreciate your time and effort in helping build the future of evidence-based AI development!

**Happy contributing!** 🚀