/**
 * Phase 4: Context Modules -> Enterprise Context
 * Domain separation: Handles only Enterprise management policy tracking.
 * NO cross-dependencies allowed.
 */

class EnterpriseContext {
    constructor() {
        this.isManaged = false;
        this.policyHash = null;
        this.blockRules = [];
    }

    /**
     * Loads raw enterprise data into the domain module.
     * @param {Object} data 
     */
    load(data) {
        if (!data) return;
        this.isManaged = !!data.isManaged;
        this.policyHash = data.policyHash || null;
        this.blockRules = Array.isArray(data.blockRules) ? data.blockRules : [];
    }

    /**
     * Validates that the loaded domain data is correct.
     * @returns {boolean}
     */
    validate() {
        if (this.isManaged && !this.policyHash) {
            console.warn("Enterprise Context Validation: Managed but missing policy Hash.");
            return false;
        }
        return Array.isArray(this.blockRules);
    }

    /**
     * Serializes the domain logic back into a primitive object format.
     * @returns {Object}
     */
    serialize() {
        return {
            isManaged: this.isManaged,
            policyHash: this.policyHash,
            blockRules: [...this.blockRules]
        };
    }
}

export const enterpriseContext = new EnterpriseContext();
