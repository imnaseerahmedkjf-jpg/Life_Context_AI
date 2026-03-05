/**
 * Phase 10: AI Gatekeeper Layer
 * Responsibilities:
 * - choose provider (Gemini / ChatGPT)
 * - BYOK (Bring Your Own Key) handling
 * - rate limiting
 * - offline queue support
 * AI NEVER directly accesses raw browser APIs.
 */

class AIGatekeeper {
    constructor() {
        // Simple token bucket rate limiter tracking
        this.rateLimits = {
            tokensRemaining: 100,
            lastRefill: Date.now()
        };

        // Define base provider routing endpoints (simplified representation)
        this.providers = {
            gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent' },
            chatgpt: { url: 'https://api.openai.com/v1/chat/completions' }
        };
    }

    /**
     * Core orchestrator method to dispatch a prompt to the configured AI payload.
     * @param {string} promptText The clean, contextualized prompt.
     * @param {Object} aiConfigContext Contains 'provider' and possible API keys.
     * @param {Object} offlineQueue Instance of the queue system (Phase 14 integration point).
     * @returns {Promise<Object>} The parsed AI response or queued status.
     */
    async evaluate(promptText, aiConfigContext, offlineQueue = null) {
        if (!promptText) throw new Error("AIGatekeeper: Missing prompt payload.");

        // 1. Determine Provider
        const providerName = (aiConfigContext && aiConfigContext.provider) ? aiConfigContext.provider.toLowerCase() : 'gemini';
        if (!this.providers[providerName]) {
            throw new Error(`AIGatekeeper: Unsupported provider '${providerName}'`);
        }

        // 2. Validate BYOK Requirements
        const apiKey = await this._resolveProviderKey(providerName, aiConfigContext);
        if (!apiKey) {
            console.error(`AIGatekeeper: BYOK missing for ${providerName}.`);
            // Offline queue could hold this until config is fixed
            if (offlineQueue) await offlineQueue.enqueue({ promptText, providerName, status: 'AWAITING_KEY' });
            return null;
        }

        // 3. Enforce Rate Limits
        if (!this._consumeRateLimitToken()) {
            console.warn("AIGatekeeper: Rate limit exceeded. Queuing request for later.");
            if (offlineQueue) await offlineQueue.enqueue({ promptText, providerName, status: 'RATE_LIMITED' });
            return null; // Signals it was queued
        }

        // 4. Dispatch Request (Fetch API wrapped safely. No raw DOM/Tab access)
        try {
            const response = await this._dispatchNetworkRequest(providerName, apiKey, promptText);
            return response;
        } catch (networkError) {
            console.warn("AIGatekeeper: Network failure during AI call. Queuing for retry.", networkError);
            if (offlineQueue) await offlineQueue.enqueue({ promptText, providerName, status: 'NETWORK_RETRY' });
            return null;
        }
    }

    // --- Private Helper Methods ---

    /**
     * Resolves the API key. In a real system, this accesses the secure storage vault.
     */
    async _resolveProviderKey(providerName, configContext) {
        // Simulated key retrieval. Assumes configContext securely holds or points to it.
        // E.g., returning configContext.keys[providerName]
        return configContext && configContext.keys ? configContext.keys[providerName] : null;
    }

    /**
     * Simple Token Bucket Algorithm for rate limiting.
     */
    _consumeRateLimitToken() {
        const now = Date.now();
        // Refill 10 tokens every minute
        const minutesPassed = (now - this.rateLimits.lastRefill) / 60000;

        if (minutesPassed >= 1) {
            this.rateLimits.tokensRemaining = Math.min(100, this.rateLimits.tokensRemaining + (Math.floor(minutesPassed) * 10));
            this.rateLimits.lastRefill = now;
        }

        if (this.rateLimits.tokensRemaining > 0) {
            this.rateLimits.tokensRemaining -= 1;
            return true;
        }
        return false;
    }

    /**
     * Executes the actual Fetch call cleanly.
     */
    async _dispatchNetworkRequest(provider, apiKey, prompt) {
        // Implementation mock for structural correctness.
        // This is safe from browser DOM/Tabs, just pure REST out.
        console.log(`[AIGatekeeper] Dispatching payload to ${provider} API...`);
        return { success: true, fakeResponse: "classified_content" };
    }
}

export const aiGatekeeper = new AIGatekeeper();
