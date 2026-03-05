/**
 * Phase 11: Feature Flag System (Tesla Model)
 * Responsibilities:
 * - Define strict technical flags.
 * - Manage code execution paths.
 * PURELY TECHNICAL FLAGS. NOT monetization logic.
 */

class FeatureFlags {
    constructor() {
        // Default master configuration. 
        // In a live extension, this might load from remote config or synced storage.
        this.flags = {
            ambientTracking: true,
            aiCoach: false, // Disabled by default until full release
            enterpriseMode: false,
            advancedInsights: false,
            cloudAI: false // Local inference preferred if applicable, cloud is an explicit flag
        };
    }

    /**
     * Replaces the current flag state completely.
     * @param {Object} newFlags 
     */
    init(newFlags) {
        if (!newFlags) return;
        this.flags = { ...this.flags, ...newFlags };
        console.log("FeatureFlags: Initialized.", this.flags);
    }

    /**
     * Checks if a specific technical feature path is enabled.
     * @param {string} flagName The precise name of the flag defined in the dictionary.
     * @returns {boolean} True if enabled, False otherwise.
     */
    isEnabled(flagName) {
        if (this.flags[flagName] === undefined) {
            console.warn(`FeatureFlags: Checked unknown flag '${flagName}'. Defaulting to false.`);
            return false;
        }
        return !!this.flags[flagName];
    }

    /**
     * Overrides a specific runtime flag dynamically.
     * @param {string} flagName 
     * @param {boolean} currentStatus 
     */
    toggle(flagName, currentStatus) {
        if (this.flags[flagName] !== undefined) {
            this.flags[flagName] = !!currentStatus;
        }
    }

    /**
     * Dumps all flags for debugging/DevTools.
     * @returns {Object}
     */
    dump() {
        return { ...this.flags };
    }
}

export const featureFlags = new FeatureFlags();
