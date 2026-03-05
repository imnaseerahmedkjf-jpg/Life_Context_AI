/**
 * Phase 1: Core Schema Contract (System DNA)
 * Defines the data contracts for the Life Context AI system before any logic.
 * ONLY schema validation + typings. NO storage calls.
 */

/**
 * @typedef {Object} IdentityContext
 * @property {string} [persona]
 */

/**
 * @typedef {Object} GoalContext
 * @property {Array<string>} [activeGoals]
 */

/**
 * @typedef {Object} AIConfigContext
 * @property {string} [provider]
 */

/**
 * @typedef {Object} EnterprisePolicyContext
 * @property {boolean} [isManaged]
 */

/**
 * @typedef {Object} RuntimeState
 * @property {boolean} [isActive]
 */

/**
 * @typedef {Object} SessionSchemaType
 * @property {IdentityContext} identityContext
 * @property {GoalContext} goalContext
 * @property {AIConfigContext} aiConfigContext
 * @property {EnterprisePolicyContext} enterprisePolicyContext
 * @property {RuntimeState} runtimeState
 */

/**
 * Validates an object against the core Session Schema.
 * 
 * @param {any} sessionObj - The object to validate
 * @returns {boolean} True if valid, false otherwise
 */
export function validateSessionSchema(sessionObj) {
    if (!sessionObj || typeof sessionObj !== 'object') {
        console.warn("Session validation failed: Input is not a valid object.");
        return false;
    }

    const requiredKeys = [
        'identityContext',
        'goalContext',
        'aiConfigContext',
        'enterprisePolicyContext',
        'runtimeState'
    ];

    for (const key of requiredKeys) {
        if (!(key in sessionObj)) {
            console.warn(`Session validation failed: Missing required context '${key}'.`);
            return false;
        }
    }

    return true;
}

/**
 * Default empty blueprint for a new session.
 * @type {SessionSchemaType}
 */
export const sessionSchemaBlueprint = {
    identityContext: {},
    goalContext: {},
    aiConfigContext: {},
    enterprisePolicyContext: {},
    runtimeState: {}
};
