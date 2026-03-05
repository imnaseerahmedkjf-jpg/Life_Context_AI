// pipelineController.js
// PHASE 7: Pipeline Orchestrator (Clean Code Architecture)
// Executes the 5 Tiers sequentially with Confidence Escalation Rules.
// Principle: AI MUST BE USED ONLY WHEN LOCAL INTELLIGENCE FAILS.

import { generateFingerprint } from '../core/contentFingerprint.js';
import { getSemanticCache, writeSemanticCache } from '../dbManager.js';
import { runHeuristics } from './heuristicEngine.js';
import { runLocalClassifier } from './localClassifier.js';
import { runTextAI } from './textAI.js';
import { runVisionAI } from './visionAI.js';
// We assume planManager and featureFlags are imported where needed (in aiGatekeeper or here)
import { planManager, PLANS } from '../core/entitlements/planManager.js';

/**
 * Orchestrates the execution of the full Life Context AI pipeline.
 * Steps: Cache -> Heuristics -> Local NLP -> Text AI -> Vision AI.
 * 
 * @param {string} apiKey - Gemini BYOK API Key
 * @param {string} highestPersona - Current user dominant bucket
 * @param {Object} pageData - Payload from content.js
 * @param {string} userLang - Localization lang
 * @returns {Promise<{scoringData: Object, sourceTier: string, confidence: number}>}
 */
export async function executePipeline(apiKey, highestPersona, pageData, userLang = 'en') {
    const fingerprint = await generateFingerprint(pageData);

    // --- TIER 1: Content Fingerprint Cache (Zero Cost) ---
    const cachedResult = await getSemanticCache(fingerprint);
    if (cachedResult) {
        console.log(`[Pipeline] TIER 1 HIT (Cache) - Confidence: ${cachedResult.confidence}`);
        return { scoringData: cachedResult.scoringData, sourceTier: 'Cache', confidence: cachedResult.confidence };
    }

    // --- TIER 2: Heuristic Engine (Zero Cost) ---
    const heuristicResult = runHeuristics(pageData);
    if (heuristicResult && heuristicResult.confidence > 0.85) {
        console.log(`[Pipeline] TIER 2 HIT (Heuristics) - Confidence: ${heuristicResult.confidence}`);
        await writeSemanticCache(fingerprint, heuristicResult, heuristicResult.confidence, 'Heuristics');
        return { scoringData: heuristicResult, sourceTier: 'Heuristics', confidence: heuristicResult.confidence };
    }

    // Prepare Text Snippet for subsequent NLP and Text AI stages
    const textSnippet = `${pageData.title || ""} ${pageData.description || ""} ${pageData.channel || ""} ${(pageData.headings || []).join(' ')}`.slice(0, 1500);

    // --- TIER 3: Local Classifier (Zero Cost) ---
    const classifierResult = runLocalClassifier(textSnippet);
    if (classifierResult && classifierResult.confidence > 0.70) {
        console.log(`[Pipeline] TIER 3 HIT (Local Classifier) - Confidence: ${classifierResult.confidence}`);
        await writeSemanticCache(fingerprint, classifierResult, classifierResult.confidence, 'LocalClassifier');
        return { scoringData: classifierResult, sourceTier: 'LocalClassifier', confidence: classifierResult.confidence };
    }

    // --- TIER 4: Text AI Analysis (Low Cost Gemini 1.5 Flash) ---
    if (apiKey) {
        const textAiResult = await runTextAI(apiKey, highestPersona, pageData, userLang);

        // SPRINT 17: Stop Pipeline Confidence Escalation Gap (Command 2 Strict Compliance)
        let isFatalError = false;

        if (textAiResult && textAiResult.isApiError) {
            console.warn(`[Pipeline] Fatal API error encountered in TextAI. Halting Vision escalation to preserve quota/bandwidth.`);
            isFatalError = true;
            const fallback = { category: "Error", focus: 0, distraction: 0, keywords: ["api", "error"], confidence: 0 };
            return { scoringData: fallback, sourceTier: 'TextAI_Error', confidence: 0, error: textAiResult.reason };
        }

        if (!isFatalError && textAiResult && textAiResult.confidence > 0.60) {
            console.log(`[Pipeline] TIER 4 HIT (Text API) - Confidence: ${textAiResult.confidence}`);
            await writeSemanticCache(fingerprint, textAiResult, textAiResult.confidence, 'TextAI');
            return { scoringData: textAiResult, sourceTier: 'TextAI', confidence: textAiResult.confidence };
        }

        // --- TIER 5: PRO Multimodal Vision (High Cost Gemini 1.5 Flash Vision) ---
        // Gated: User must be PRO or ENTERPRISE
        const isProUser = planManager.currentPlan === PLANS.PRO || planManager.currentPlan === PLANS.ENTERPRISE;
        const previousConfidence = textAiResult ? textAiResult.confidence : (classifierResult ? classifierResult.confidence : 0);

        // Execute only if PRO, confidence is low, and visual signals (ogImage) exist.
        if (isProUser && previousConfidence < 0.60 && pageData.ogImage) {
            console.log(`[Pipeline] Escalating to TIER 5 (Vision API). Previous confidence was ${previousConfidence}`);
            const visionAiResult = await runVisionAI(apiKey, highestPersona, pageData, userLang);
            if (visionAiResult) {
                console.log(`[Pipeline] TIER 5 HIT (Vision API) - Confidence: ${visionAiResult.confidence}`);
                await writeSemanticCache(fingerprint, visionAiResult, visionAiResult.confidence, 'VisionAI');
                return { scoringData: visionAiResult, sourceTier: 'VisionAI', confidence: visionAiResult.confidence };
            }
        } else if (!isProUser && previousConfidence < 0.60 && pageData.ogImage) {
            console.log(`[Pipeline] Vision API skipped (User is Free Tier). Settling for best available data.`);
        }
    }

    // --- FALLBACK ---
    console.log(`[Pipeline] All tiers exhausted or failed. Returning safe fallback.`);
    const fallback = { category: "Other", focus: 50, distraction: 50, keywords: ["general", "browsing"], confidence: 0.1 };
    return { scoringData: fallback, sourceTier: 'Fallback', confidence: 0.1 };
}
