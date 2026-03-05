/**
 * Phase 4: Context Modules -> Identity Context
 * Domain separation: Handles only Identity domain logic.
 * NO cross-dependencies allowed.
 */

class IdentityContext {
    constructor() {
        this.persona = null;
        this.preferences = {};
    }

    /**
     * Loads raw identity data into the domain module.
     * @param {Object} data 
     */
    load(data) {
        if (!data) return;
        this.persona = data.persona || 'Default';
        this.preferences = data.preferences || {};
    }

    /**
     * Validates that the loaded domain data is correct.
     * @returns {boolean}
     */
    validate() {
        // Minimal validation: We at least need a generic persona string.
        if (typeof this.persona !== 'string') return false;
        return true;
    }

    /**
     * Serializes the domain logic back into a primitive object format.
     * @returns {Object}
     */
    serialize() {
        return {
            persona: this.persona,
            preferences: this.preferences
        };
    }
}

export const identityContext = new IdentityContext();
