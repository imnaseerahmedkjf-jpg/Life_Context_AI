/**
 * Phase 4: Context Modules -> Goals Context
 * Domain separation: Handles only Goal tracking logic.
 * NO cross-dependencies allowed.
 */

class GoalsContext {
    constructor() {
        this.activeGoals = [];
    }

    /**
     * Loads raw goals data into the domain module.
     * @param {Object} data 
     */
    load(data) {
        if (!data) return;
        this.activeGoals = Array.isArray(data.activeGoals) ? data.activeGoals : [];
    }

    /**
     * Validates that the loaded domain data is correct.
     * @returns {boolean}
     */
    validate() {
        return Array.isArray(this.activeGoals);
    }

    /**
     * Serializes the domain logic back into a primitive object format.
     * @returns {Object}
     */
    serialize() {
        return {
            activeGoals: [...this.activeGoals] // Return a defensive copy
        };
    }
}

export const goalsContext = new GoalsContext();
