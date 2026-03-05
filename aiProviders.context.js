/**
 * Phase 4: Context Modules -> AI Providers Context
 * Domain separation: Handles only AI provider config tracking logic.
 * NO cross-dependencies allowed.
 */

class AIProvidersContext {
    constructor() {
        this.provider = 'gemini'; // Default
        this.apiKeySet = false;
    }

    /**
     * Loads raw ai configs into the domain module.
     * @param {Object} data 
     */
    load(data) {
        if (!data) return;
        this.provider = data.provider || 'gemini';
        this.apiKeySet = !!data.apiKeySet;
    }

    /**
     * Validates that the loaded domain data is correct.
     * @returns {boolean}
     */
    validate() {
        const allowedProviders = ['gemini', 'chatgpt', 'claude'];
        return allowedProviders.includes(this.provider);
    }

    /**
     * Serializes the domain logic back into a primitive object format.
     * @returns {Object}
     */
    serialize() {
        return {
            provider: this.provider,
            apiKeySet: this.apiKeySet
        };
    }
}

export const aiProvidersContext = new AIProvidersContext();
