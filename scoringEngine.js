/**
 * Phase 8: Scoring Engine (LifeScore Core)
 * Responsibilities:
 * - receive activity events
 * - compute LifeScore
 * - daily aggregation
 * - lightweight O(1) updates
 * NO AI calls here. Pure mathematical and logical accumulation.
 */

import { CLASSIFICATION } from '../../policy/policyEngine.js';

// Base metrics template
export const defaultMetrics = {
    focus: 50,
    discipline: 50,
    distraction: 50,
    totalEvents: 0
};

/**
 * Applies a classified event to an existing metrics state in O(1) time.
 * @param {Object} currentMetrics - The running metrics totals (from local storage or memory).
 * @param {string} classification - Result from the policyEngine (e.g. 'productive').
 * @param {number} weight - Optional weight modifier (e.g. time spent on page). Defaults to 1.
 * @returns {Object} A new metrics object with the updated scores bounded between 0 and 100.
 */
export function applyEventToMetrics(currentMetrics, classification, weight = 1) {
    if (!currentMetrics) currentMetrics = { ...defaultMetrics };

    // Defensive copy for purity
    let updated = { ...currentMetrics };

    const w = Number(weight) || 1;

    switch (classification) {
        case CLASSIFICATION.PRODUCTIVE:
            updated.focus += (1.0 * w);
            updated.discipline += (0.2 * w); // Discipline grows slower
            updated.distraction -= (1.0 * w);
            break;

        case CLASSIFICATION.DISTRACTING:
            updated.focus -= (2.0 * w); // Focus drops fast on distraction
            updated.discipline -= (0.5 * w);
            updated.distraction += (1.0 * w);
            break;

        case CLASSIFICATION.BLOCKED:
            // Attempting to visit a blocked site hurts discipline significantly
            updated.discipline -= (1.5 * w);
            break;

        case CLASSIFICATION.NEUTRAL:
        default:
            // Neutral slightly decays focus if weight represents time passing without clear intent
            updated.focus -= (0.1 * w);
            break;
    }

    // Mathematical Bounding (0 to 100)
    updated.focus = clamp(updated.focus, 0, 100);
    updated.discipline = clamp(updated.discipline, 0, 100);
    updated.distraction = clamp(updated.distraction, 0, 100);
    updated.totalEvents += 1;

    return updated;
}

/**
 * Computes the composite LifeScore based on the raw core metrics.
 * @param {Object} metrics 
 * @returns {number} The aggregate LifeScore (0 to 100).
 */
export function calculateLifeScore(metrics) {
    if (!metrics) return 0;

    // LifeScore weighting formula
    // Focus and Discipline are positive markers. Distraction is an inverse penalty.
    const score = (
        (metrics.focus * 0.4) +
        (metrics.discipline * 0.5) +
        ((100 - metrics.distraction) * 0.1)
    );

    return Math.round(clamp(score, 0, 100));
}

// Helper
function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
}
