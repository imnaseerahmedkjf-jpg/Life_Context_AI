// costManager.js
// PHASE 6: Cost Guardrails for AI API Usage
// Tracks and limits the number of daily calls to Text and Vision models.

const DAILY_TEXT_LIMIT = 500; // Free/Standard limits
const DAILY_VISION_LIMIT = 50; // Pro limits

class CostManager {
    constructor() {
        this.cache = {
            date: new Date().toDateString(),
            textCalls: 0,
            visionCalls: 0
        };
        this._init();
    }

    async _init() {
        const data = await chrome.storage.local.get(['apiCostLimits']);
        if (data.apiCostLimits && data.apiCostLimits.date === this.cache.date) {
            this.cache = data.apiCostLimits;
        } else {
            // New day, reset counters
            await this._save();
        }
    }

    async _save() {
        await chrome.storage.local.set({ apiCostLimits: this.cache });
    }

    /**
     * Checks if the user is allowed to make a Text AI call today.
     */
    async canCallText() {
        await this._init(); // Ensure fresh state
        return this.cache.textCalls < DAILY_TEXT_LIMIT;
    }

    /**
     * Checks if the user is allowed to make a Vision AI call today.
     */
    async canCallVision() {
        await this._init(); // Ensure fresh state
        return this.cache.visionCalls < DAILY_VISION_LIMIT;
    }

    /**
     * Logs a successful Text AI call.
     */
    async logTextCall() {
        this.cache.textCalls++;
        await this._save();
        console.log(`[CostManager] Text Call Logged. Today: ${this.cache.textCalls}/${DAILY_TEXT_LIMIT}`);
    }

    /**
     * Logs a successful Vision AI call.
     */
    async logVisionCall() {
        this.cache.visionCalls++;
        await this._save();
        console.log(`[CostManager] Vision Call Logged. Today: ${this.cache.visionCalls}/${DAILY_VISION_LIMIT}`);
    }
}

export const costManager = new CostManager();
