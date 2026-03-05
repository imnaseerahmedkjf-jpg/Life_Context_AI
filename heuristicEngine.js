// heuristicEngine.js
// PHASE 2: Zero-Cost Heuristic Engine 
// Uses domain mapping, URL patterns, and meta tags to instantly score well-known sites.

const DOMAIN_RULES = {
    // Entertainment (High Distraction)
    "youtube.com": { category: "Entertainment", focus: 10, distraction: 90, confidence: 0.88, keywords: ["video", "fun"] },
    "netflix.com": { category: "Entertainment", focus: 5, distraction: 95, confidence: 0.95, keywords: ["movie", "stream"] },
    "instagram.com": { category: "Entertainment", focus: 10, distraction: 90, confidence: 0.90, keywords: ["social", "photos"] },
    "tiktok.com": { category: "Entertainment", focus: 5, distraction: 95, confidence: 0.95, keywords: ["short-video", "social"] },
    "reddit.com": { category: "Entertainment", focus: 20, distraction: 80, confidence: 0.85, keywords: ["forum", "community"] }, // Can be productive, hence slightly lower confidence

    // Programming (High Focus)
    "github.com": { category: "Programming", focus: 95, distraction: 5, confidence: 0.95, keywords: ["code", "development"] },
    "stackoverflow.com": { category: "Programming", focus: 90, distraction: 10, confidence: 0.92, keywords: ["code", "help"] },
    "developer.mozilla.org": { category: "Programming", focus: 95, distraction: 5, confidence: 0.95, keywords: ["docs", "web-dev"] },

    // Medical
    "pubmed.ncbi.nlm.nih.gov": { category: "Medical", focus: 95, distraction: 5, confidence: 0.95, keywords: ["research", "paper"] },
    "mayoclinic.org": { category: "Medical", focus: 90, distraction: 10, confidence: 0.88, keywords: ["health", "clinic"] },

    // Art/Design
    "figma.com": { category: "Art", focus: 90, distraction: 10, confidence: 0.90, keywords: ["design", "ui"] },
    "dribbble.com": { category: "Art", focus: 80, distraction: 20, confidence: 0.86, keywords: ["portfolio", "inspiration"] }
};

/**
 * Normalizes hostname (e.g., www.youtube.com -> youtube.com)
 */
function normalizeHostname(hostname) {
    if (!hostname) return "";
    let parts = hostname.toLowerCase().split('.');
    if (parts.length > 2 && parts[0] === 'www') {
        parts.shift();
    }
    return parts.join('.');
}

/**
 * Runs the fast heuristic engine.
 * @param {Object} pageData - Formatted output from content.js
 * @returns {Object|null} - Null if confidence < 0.85 
 */
export function runHeuristics(pageData) {
    try {
        if (!pageData.url) return null;

        const hostname = new URL(pageData.url).hostname;
        const normalizedDomain = normalizeHostname(hostname);

        // 1. Direct Domain Match
        if (DOMAIN_RULES[normalizedDomain]) {
            return DOMAIN_RULES[normalizedDomain];
        }

        // 2. URL Path / Subdomain matching
        if (hostname.includes("docs.") || pageData.url.includes("/docs/")) {
            return { category: "Reading", focus: 85, distraction: 15, confidence: 0.86, keywords: ["documentation", "learning"] };
        }

        // No strong heuristics found
        return null;

    } catch (e) {
        console.error("[Heuristics] Error parsing URL:", e);
        return null;
    }
}
