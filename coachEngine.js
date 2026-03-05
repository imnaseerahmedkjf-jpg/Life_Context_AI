/**
 * Phase 13: AI Coach System
 * Input: goalContext, LifeScore, recent behavior
 * Output: nudges, recommendations
 * AI = advisor, not controller.
 */

import { aiGatekeeper } from './aiGatekeeper.js';
import { featureFlags } from '../config/featureFlags.js';

class CoachEngine {
    constructor() {
        this.lastAdviceTimestamp = 0;
        this.ADVICE_COOLDOWN_MS = 1000 * 60 * 60; // Max 1 piece of advice per hour to avoid spam
    }

    /**
     * Synthesizes user state and requests advice from the AI Gatekeeper.
     * 
     * @param {Object} goalContext 
     * @param {Object} metrics The raw Focus, Discipline, Distraction scores.
     * @param {number} lifeScore The aggregated composite score.
     * @param {Array<Object>} recentEvents A subset of recent activity.
     * @param {Object} aiConfigContext Provider configuration.
     * @returns {Promise<string|null>} 
     */
    async generateAdvice(goalContext, metrics, lifeScore, recentEvents, aiConfigContext) {
        // 1. Guard Clauses: Feature Flags & Timeouts
        if (!featureFlags.isEnabled('aiCoach')) {
            console.log("CoachEngine: AI Coach feature is currently disabled via flags.");
            return null;
        }

        if (Date.now() - this.lastAdviceTimestamp < this.ADVICE_COOLDOWN_MS) {
            console.log("CoachEngine: In cooldown period. Skipping advice generation.");
            return null;
        }

        // 2. Persona/Goal State Extraction
        const activeGoals = (goalContext && Array.isArray(goalContext.activeGoals))
            ? goalContext.activeGoals.join(", ")
            : "General Productivity";

        // 3. Behavior Synthesis (Stringified for Prompt context)
        const recentSites = recentEvents ? recentEvents.slice(0, 5).map(e => e.url).join(", ") : "None";

        // 4. Prompt Assembly. Strict system prompt forcing it into an Advisor archetype.
        const systemPrompt = `
You are the Life Context AI Coach. Your role is purely advisory.
You review a user's tracking metrics and give ONE short, actionable, 1-2 sentence recommendation or nudge.

USER CONTEXT:
Active Goals: ${activeGoals}
Current LifeScore: ${lifeScore}/100
Granular Metrics -> Focus: ${metrics?.focus || 50}, Discipline: ${metrics?.discipline || 50}, Distraction: ${metrics?.distraction || 50}
Recent Activity Sample: ${recentSites}

Analyze their current state. If Distraction is high, offer a firm but encouraging nudge to refocus.
If Focus is high, validate their effort. Do not be overly chatty.
`;

        try {
            // 5. Defer the actual network/LLM execution to the Gatekeeper
            // Note: In real setup, offlineQueue would be injected here.
            const response = await aiGatekeeper.evaluate(systemPrompt, aiConfigContext);

            if (response && response.success) {
                this.lastAdviceTimestamp = Date.now();
                return response.fakeResponse; // In real implementation, parse LLM JSON/Text here
            } else {
                return null;
            }
        } catch (error) {
            console.error("CoachEngine: Failed to generate advice.", error);
            return null;
        }
    }
}

export const coachEngine = new CoachEngine();
