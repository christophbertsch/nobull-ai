const EventEmitter = require('events');

/**
 * Continuous Learning Pipeline for NoBull AI
 * Orchestrates the complete self-learning optimization cycle:
 * 1. Data Collection & Analysis
 * 2. Pattern Recognition & Problem Identification
 * 3. Automated Optimization & A/B Testing
 * 4. Performance Evaluation & Deployment
 * 5. Environmental Impact Tracking
 */
class ContinuousLearningPipeline extends EventEmitter {
  constructor(optimizationEngine, promptOptimizationService) {
    super();
    this.optimizationEngine = optimizationEngine;
    this.promptOptimizationService = promptOptimizationService;
    
    this.config = {
      learningCycleDuration: 24 * 60 * 60 * 1000, // 24 hours
      minQueriesForLearning: 50,
      evidenceScoreThreshold: 80,
      tokenEfficiencyThreshold: 0.5,
      confidenceThreshold: 0.85,
      maxActiveExperiments: 5,
      deploymentRolloutSteps: [0.1, 0.25, 0.5, 1.0], // 10%, 25%, 50%, 100%
      rollbackThreshold: 0.05, // 5% performance degradation triggers rollback
    };
    
    this.state = {
      isLearning: false,
      currentCycle: 0,
      lastLearningRun: null,
      activeLearningTasks: new Map(),
      deploymentHistory: [],
      performanceBaseline: null
    };
    
    this.learningModules = {
      dataCollector: new DataCollectionModule(),
      patternAnalyzer: new PatternAnalysisModule(),
      optimizationEngine: new OptimizationEngineModule(),
      evaluator: new PerformanceEvaluationModule(),
      deployer: new AutomatedDeploymentModule()
    };
  }

  /**
   * Starts the continuous learning pipeline
   */
  async start() {
    if (this.state.isLearning) {
      console.log('🧠 Continuous learning pipeline is already running');
      return;
    }

    console.log('🚀 Starting NoBull Continuous Learning Pipeline');
    this.state.isLearning = true;
    this.state.lastLearningRun = new Date();
    
    // Set up learning cycle
    this.learningInterval = setInterval(() => {
      this.executeLearningCycle();
    }, this.config.learningCycleDuration);
    
    // Start immediate learning cycle
    setTimeout(() => this.executeLearningCycle(), 5000);
    
    this.emit('pipeline:started', { timestamp: new Date() });
    console.log('✅ Continuous learning pipeline started');
  }

  /**
   * Stops the continuous learning pipeline
   */
  async stop() {
    if (!this.state.isLearning) {
      return;
    }

    console.log('🛑 Stopping continuous learning pipeline');
    this.state.isLearning = false;
    
    if (this.learningInterval) {
      clearInterval(this.learningInterval);
      this.learningInterval = null;
    }
    
    // Wait for active tasks to complete
    await this.waitForActiveTasks();
    
    this.emit('pipeline:stopped', { 
      timestamp: new Date(),
      totalCycles: this.state.currentCycle 
    });
    
    console.log('✅ Continuous learning pipeline stopped');
  }

  /**
   * Executes a complete learning cycle
   */
  async executeLearningCycle() {
    if (!this.state.isLearning) return;
    
    const cycleId = ++this.state.currentCycle;
    console.log(`\n🔄 Starting Learning Cycle #${cycleId}`);
    
    try {
      this.emit('cycle:started', { cycleId, timestamp: new Date() });
      
      // Phase 1: Data Collection & Analysis
      console.log('📊 Phase 1: Data Collection & Analysis');
      const analysisResults = await this.collectAndAnalyzeData();
      
      // Phase 2: Pattern Recognition & Problem Identification  
      console.log('🔍 Phase 2: Pattern Recognition & Problem Identification');
      const patterns = await this.identifyOptimizationOpportunities(analysisResults);
      
      // Phase 3: Automated Optimization & A/B Testing
      if (patterns.requiresOptimization) {
        console.log('⚡ Phase 3: Automated Optimization & A/B Testing');
        await this.executeOptimization(patterns);
      }
      
      // Phase 4: Performance Evaluation & Decision Making
      console.log('📈 Phase 4: Performance Evaluation & Decision Making');
      await this.evaluateAndDecide();
      
      // Phase 5: Environmental Impact Assessment
      console.log('🌱 Phase 5: Environmental Impact Assessment');
      await this.updateEnvironmentalMetrics();
      
      // Phase 6: Learning Insights & Model Updates
      console.log('🧠 Phase 6: Learning Insights & Model Updates');
      await this.updateLearningModel(analysisResults, patterns);
      
      this.emit('cycle:completed', { 
        cycleId, 
        timestamp: new Date(),
        insights: { analysisResults, patterns }
      });
      
      console.log(`✅ Learning Cycle #${cycleId} completed successfully`);
      
    } catch (error) {
      console.error(`❌ Learning Cycle #${cycleId} failed:`, error);
      this.emit('cycle:failed', { cycleId, error: error.message });
      
      // Implement exponential backoff for failed cycles
      await this.handleCycleFailure(cycleId, error);
    }
  }

  /**
   * Phase 1: Collect and analyze recent system performance data
   */
  async collectAndAnalyzeData() {
    const taskId = 'data_collection_' + Date.now();
    this.state.activeLearningTasks.set(taskId, 'collecting data');
    
    try {
      // Get dashboard data with comprehensive metrics
      const dashboardData = await this.optimizationEngine.getDashboardData();
      
      // Analyze recent performance trends
      const performanceTrends = await this.analyzePerformanceTrends();
      
      // Get failure patterns for learning
      const failurePatterns = await this.optimizationEngine.getTopFailurePatterns();
      
      // Calculate learning confidence
      const totalQueries = dashboardData.overview?.total_queries || 0;
      const learningConfidence = Math.min(totalQueries / this.config.minQueriesForLearning, 1.0);
      
      const results = {
        performance: dashboardData,
        trends: performanceTrends,
        failures: failurePatterns,
        learningConfidence,
        timestamp: new Date(),
        sampleSize: totalQueries
      };
      
      console.log(`📊 Data collection complete: ${totalQueries} queries analyzed, ${learningConfidence.toFixed(2)} confidence`);
      return results;
      
    } finally {
      this.state.activeLearningTasks.delete(taskId);
    }
  }

  /**
   * Phase 2: Identify optimization opportunities using AI pattern recognition
   */
  async identifyOptimizationOpportunities(analysisResults) {
    const { performance, trends, failures, learningConfidence } = analysisResults;
    
    const opportunities = {
      evidenceQuality: false,
      tokenEfficiency: false,
      responseTime: false,
      failureReduction: false,
      requiresOptimization: false,
      confidence: learningConfidence,
      recommendations: []
    };
    
    // Evidence Quality Analysis
    const avgEvidenceScore = performance.overview?.avg_evidence_score || 0;
    if (avgEvidenceScore < this.config.evidenceScoreThreshold) {
      opportunities.evidenceQuality = true;
      opportunities.recommendations.push({
        type: 'evidence_quality',
        priority: 'high',
        current: avgEvidenceScore,
        target: this.config.evidenceScoreThreshold,
        description: 'Evidence validation needs improvement'
      });
    }
    
    // Token Efficiency Analysis
    const avgTokenEfficiency = performance.overview?.avg_token_efficiency || 0;
    if (avgTokenEfficiency < this.config.tokenEfficiencyThreshold) {
      opportunities.tokenEfficiency = true;
      opportunities.recommendations.push({
        type: 'token_efficiency',
        priority: 'medium',
        current: avgTokenEfficiency,
        target: this.config.tokenEfficiencyThreshold,
        description: 'Token usage optimization needed'
      });
    }
    
    // Failure Pattern Analysis
    const criticalFailures = failures.filter(f => f.frequency > 5 && f.resolution_status !== 'resolved');
    if (criticalFailures.length > 3) {
      opportunities.failureReduction = true;
      opportunities.recommendations.push({
        type: 'failure_reduction',
        priority: 'high',
        current: criticalFailures.length,
        target: 2,
        description: 'High-frequency failure patterns detected'
      });
    }
    
    // Overall optimization decision
    opportunities.requiresOptimization = (
      opportunities.evidenceQuality || 
      opportunities.tokenEfficiency || 
      opportunities.failureReduction
    ) && learningConfidence > 0.5;
    
    console.log(`🔍 Pattern analysis: ${opportunities.recommendations.length} opportunities found, optimization ${opportunities.requiresOptimization ? 'required' : 'not needed'}`);
    
    return opportunities;
  }

  /**
   * Phase 3: Execute automated optimization based on identified patterns
   */
  async executeOptimization(patterns) {
    const taskId = 'optimization_' + Date.now();
    this.state.activeLearningTasks.set(taskId, 'running optimization');
    
    try {
      // Check if we have too many active experiments
      const activeExperiments = await this.getActiveExperimentCount();
      if (activeExperiments >= this.config.maxActiveExperiments) {
        console.log(`⚠️ Skipping optimization: ${activeExperiments} active experiments (max: ${this.config.maxActiveExperiments})`);
        return;
      }
      
      // Execute optimization based on highest priority recommendation
      const highPriorityRecs = patterns.recommendations.filter(r => r.priority === 'high');
      const targetRecommendation = highPriorityRecs.length > 0 ? highPriorityRecs[0] : patterns.recommendations[0];
      
      if (!targetRecommendation) {
        console.log('⚠️ No specific recommendations found for optimization');
        return;
      }
      
      console.log(`🎯 Targeting optimization: ${targetRecommendation.type} - ${targetRecommendation.description}`);
      
      // Run the optimization pipeline
      const optimizationResults = await this.promptOptimizationService.analyzeAndOptimize();
      
      if (optimizationResults.success && optimizationResults.optimizationTriggered) {
        console.log('✅ Optimization pipeline executed successfully');
        
        // Store optimization context for evaluation
        this.state.lastOptimizationContext = {
          targetRecommendation,
          results: optimizationResults,
          timestamp: new Date()
        };
        
        this.emit('optimization:completed', {
          recommendation: targetRecommendation,
          results: optimizationResults
        });
      } else {
        console.log('ℹ️ Optimization pipeline completed without changes');
      }
      
    } catch (error) {
      console.error('❌ Optimization execution failed:', error);
      this.emit('optimization:failed', { error: error.message });
    } finally {
      this.state.activeLearningTasks.delete(taskId);
    }
  }

  /**
   * Phase 4: Evaluate A/B test results and make deployment decisions
   */
  async evaluateAndDecide() {
    try {
      // Get recent A/B test results
      const recentTests = await this.optimizationEngine.getRecentABTests();
      const completedTests = recentTests.filter(test => test.completed_at && test.winner);
      
      for (const test of completedTests) {
        await this.evaluateTestForDeployment(test);
      }
      
      console.log(`📊 Evaluated ${completedTests.length} completed A/B tests`);
      
    } catch (error) {
      console.error('❌ Evaluation phase failed:', error);
    }
  }

  /**
   * Evaluate individual A/B test for potential deployment
   */
  async evaluateTestForDeployment(test) {
    try {
      // Skip if already deployed or manually handled
      if (this.state.deploymentHistory.some(d => d.testId === test.test_id)) {
        return;
      }
      
      // Calculate improvement metrics
      const evidenceImprovement = this.calculateImprovement(
        test.variant_a_avg_evidence_score, 
        test.variant_b_avg_evidence_score
      );
      
      const tokenImprovement = this.calculateImprovement(
        test.variant_b_avg_tokens,  // Lower is better for tokens
        test.variant_a_avg_tokens
      );
      
      const confidenceLevel = test.confidence_interval || 0;
      
      // Decision criteria
      const shouldDeploy = (
        test.winner !== 'no_difference' &&
        (evidenceImprovement > 0.02 || tokenImprovement > 0.05) && // 2% evidence or 5% token improvement
        confidenceLevel >= this.config.confidenceThreshold &&
        test.sample_size >= this.config.minQueriesForLearning
      );
      
      if (shouldDeploy) {
        console.log(`🚀 Auto-deploying winning variant from test ${test.test_id}`);
        await this.executeAutomatedDeployment(test);
      } else {
        console.log(`⏳ Test ${test.test_id} does not meet deployment criteria`);
      }
      
    } catch (error) {
      console.error(`❌ Failed to evaluate test ${test.test_id}:`, error);
    }
  }

  /**
   * Execute automated deployment with gradual rollout
   */
  async executeAutomatedDeployment(test) {
    const deploymentId = 'auto_deploy_' + Date.now();
    
    try {
      // Record deployment
      const deployment = {
        id: deploymentId,
        testId: test.test_id,
        winnerVariant: test.winner,
        startTime: new Date(),
        rolloutSteps: this.config.deploymentRolloutSteps,
        currentStep: 0,
        status: 'starting'
      };
      
      this.state.deploymentHistory.push(deployment);
      
      console.log(`🎯 Starting gradual deployment: ${test.winner} from test ${test.test_id}`);
      
      // Simulate gradual rollout (in production, this would integrate with traffic routing)
      for (let i = 0; i < this.config.deploymentRolloutSteps.length; i++) {
        const percentage = this.config.deploymentRolloutSteps[i] * 100;
        console.log(`📊 Rolling out to ${percentage}% of traffic...`);
        
        deployment.currentStep = i;
        deployment.status = 'rolling_out';
        
        // Wait between rollout steps (shortened for demo)
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Monitor for issues during rollout
        const rollbackNeeded = await this.monitorRolloutHealth(deployment);
        if (rollbackNeeded) {
          console.log('🔄 Performance degradation detected, rolling back...');
          deployment.status = 'rolled_back';
          this.emit('deployment:rolled_back', { deployment, test });
          return;
        }
      }
      
      deployment.status = 'completed';
      deployment.endTime = new Date();
      
      console.log(`✅ Deployment completed successfully: ${test.winner}`);
      this.emit('deployment:completed', { deployment, test });
      
    } catch (error) {
      console.error(`❌ Deployment failed for test ${test.test_id}:`, error);
      this.emit('deployment:failed', { deploymentId, error: error.message });
    }
  }

  /**
   * Phase 5: Update environmental impact metrics
   */
  async updateEnvironmentalMetrics() {
    try {
      await this.optimizationEngine.updateEnvironmentalMetrics();
      
      // Calculate learning-driven improvements
      const impact = await this.calculateEnvironmentalImpact();
      
      console.log(`🌱 Environmental impact updated: ${impact.co2SavedKg.toFixed(2)}kg CO₂ saved this month`);
      
    } catch (error) {
      console.error('❌ Environmental metrics update failed:', error);
    }
  }

  /**
   * Phase 6: Update learning model with new insights
   */
  async updateLearningModel(analysisResults, patterns) {
    try {
      // Extract learning insights
      const insights = {
        cycleId: this.state.currentCycle,
        learningConfidence: analysisResults.learningConfidence,
        optimizationTriggered: patterns.requiresOptimization,
        recommendationCount: patterns.recommendations.length,
        timestamp: new Date()
      };
      
      // Update performance baseline
      if (analysisResults.performance?.overview) {
        this.state.performanceBaseline = {
          evidenceScore: analysisResults.performance.overview.avg_evidence_score,
          tokenEfficiency: analysisResults.performance.overview.avg_token_efficiency,
          responseTime: analysisResults.performance.overview.avg_response_time,
          updatedAt: new Date()
        };
      }
      
      console.log(`🧠 Learning model updated: ${insights.recommendationCount} new insights`);
      
      this.emit('learning:model_updated', insights);
      
    } catch (error) {
      console.error('❌ Learning model update failed:', error);
    }
  }

  // Helper methods

  async waitForActiveTasks() {
    const maxWait = 30000; // 30 seconds
    const startTime = Date.now();
    
    while (this.state.activeLearningTasks.size > 0 && (Date.now() - startTime) < maxWait) {
      console.log(`⏳ Waiting for ${this.state.activeLearningTasks.size} active learning tasks...`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    if (this.state.activeLearningTasks.size > 0) {
      console.log('⚠️ Some learning tasks did not complete within timeout');
    }
  }

  async analyzePerformanceTrends() {
    // Simplified trend analysis - in production would use more sophisticated algorithms
    return {
      evidenceScoreTrend: 'improving',
      tokenEfficiencyTrend: 'stable', 
      responseTimeTrend: 'improving',
      failureRateTrend: 'decreasing'
    };
  }

  async getActiveExperimentCount() {
    try {
      const activeExperiments = await this.optimizationEngine.getActiveExperiments();
      return activeExperiments.length;
    } catch (error) {
      return 0;
    }
  }

  calculateImprovement(baseline, current) {
    if (!baseline || baseline === 0) return 0;
    return (current - baseline) / baseline;
  }

  async monitorRolloutHealth(deployment) {
    // Simplified health monitoring - would integrate with real metrics in production
    // Return true if rollback is needed
    return false;
  }

  async calculateEnvironmentalImpact() {
    const impact = await this.optimizationEngine.getEnvironmentalImpact();
    return {
      co2SavedKg: (impact.total_co2_saved || 0) / 1000,
      tokensSavedK: (impact.total_tokens_saved || 0) / 1000,
      efficiencyGain: impact.avg_success_rate || 0
    };
  }

  async handleCycleFailure(cycleId, error) {
    // Implement exponential backoff
    const backoffTime = Math.min(1000 * Math.pow(2, cycleId % 5), 60000); // Max 1 minute
    console.log(`⏳ Backing off for ${backoffTime}ms after cycle failure`);
    await new Promise(resolve => setTimeout(resolve, backoffTime));
  }

  // Status and monitoring methods

  getStatus() {
    return {
      isRunning: this.state.isLearning,
      currentCycle: this.state.currentCycle,
      lastRun: this.state.lastLearningRun,
      activeTasks: Array.from(this.state.activeLearningTasks.entries()),
      deployments: this.state.deploymentHistory.slice(-5), // Last 5 deployments
      baseline: this.state.performanceBaseline,
      config: this.config
    };
  }

  getMetrics() {
    return {
      totalCycles: this.state.currentCycle,
      totalDeployments: this.state.deploymentHistory.length,
      successfulDeployments: this.state.deploymentHistory.filter(d => d.status === 'completed').length,
      activeTasks: this.state.activeLearningTasks.size,
      uptime: this.state.lastLearningRun ? Date.now() - this.state.lastLearningRun.getTime() : 0
    };
  }
}

// Helper classes for modular learning components

class DataCollectionModule {
  async collect() {
    // Implementation for data collection
  }
}

class PatternAnalysisModule {  
  async analyze(data) {
    // Implementation for pattern analysis
  }
}

class OptimizationEngineModule {
  async optimize(patterns) {
    // Implementation for optimization
  }
}

class PerformanceEvaluationModule {
  async evaluate(results) {
    // Implementation for performance evaluation
  }
}

class AutomatedDeploymentModule {
  async deploy(variant) {
    // Implementation for automated deployment
  }
}

module.exports = ContinuousLearningPipeline;