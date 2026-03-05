/**
 * Phase 12: Entitlement / Plan Manager
 * Responsibilities:
 * - Free / Pro / Enterprise mapping
 * - permission checks
 * - unlock capabilities
 * SEPARATE from feature flags (technical paths).
 */

import { featureFlags } from '../../config/featureFlags.js';

export const PLANS = {
    FREE: 'free',
    PRO: 'pro',
    ENTERPRISE: 'enterprise'
};

class PlanManager {
    constructor() {
        this.currentPlan = PLANS.FREE; // Default entitlement

        // Entitlement definitions mapping to capability bundles
        this.entitlements = {
            [PLANS.FREE]: {
                maxGoals: 3,
                allowsAICoach: false,
                allowsEnterpriseModes: false,
                retentionDays: 7
            },
            [PLANS.PRO]: {
                maxGoals: 20,
                allowsAICoach: true,
                allowsEnterpriseModes: false,
                retentionDays: 365
            },
            [PLANS.ENTERPRISE]: {
                maxGoals: 100,
                allowsAICoach: true,
                allowsEnterpriseModes: true,
                retentionDays: 9999
            }
        };
    }

    /**
     * Bootstraps the entitlement system matching a user's subscription state.
     * Synchronizes the technical feature flags with the business entitlements.
     * @param {string} planId e.g. 'free', 'pro', 'enterprise'
     */
    setPlan(planId) {
        if (!this.entitlements[planId]) {
            console.warn(`PlanManager: Unknown plan ${planId}. Falling back to Free.`);
            this.currentPlan = PLANS.FREE;
        } else {
            this.currentPlan = planId;
        }

        this._syncTechnicalFlags();
    }

    /**
     * Checks if the current plan has a specific capability entitlement.
     * @param {string} capabilityKey e.g. 'allowsAICoach'
     * @returns {any} The entitlement value (boolean, number, etc.)
     */
    getEntitlement(capabilityKey) {
        return this.entitlements[this.currentPlan][capabilityKey];
    }

    /**
     * Business logic sync to ensure technical paths (FeatureFlags) match Entitlements.
     * In a robust system, you map Entitlements -> Technical Flags here.
     */
    _syncTechnicalFlags() {
        const caps = this.entitlements[this.currentPlan];

        featureFlags.toggle('aiCoach', caps.allowsAICoach);
        featureFlags.toggle('enterpriseMode', caps.allowsEnterpriseModes);
        // advancedInsights or cloudAI might be specifically toggled based on PRO plans later

        console.log(`PlanManager: Synced flags for plan [${this.currentPlan}].`);
    }
}

export const planManager = new PlanManager();
