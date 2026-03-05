// localClassifier.js
// PHASE 3: Zero-Cost NLP Local Classifier
// Uses weighted semantic groups to classify text when Heuristics misses, but before calling API.

const SEMANTIC_GROUPS = {
    // Medical Semantic Group
    "Medical": {
        weight: 1.5,
        keywords: ["anatomy", "physiology", "disease", "patient", "clinical", "surgery", "therapy", "symptoms", "medication", "doctor", "hospital", "diagnosis", "mri", "blood test", "syndrome"]
    },
    // Programming Semantic Group
    "Programming": {
        weight: 1.5,
        keywords: ["javascript", "python", "react", "html", "css", "compiler", "debugging", "algorithm", "database", "sql", "api", "framework", "git", "commit", "deployment"]
    },
    // Art Semantic Group
    "Art": {
        weight: 1.2,
        keywords: ["canvas", "brush", "palette", "typography", "illustration", "vector", "sketch", "photoshop", "illustrator", "animation", "render", "shading", "composition"]
    },
    // Entertainment / Distraction Group
    "Entertainment": {
        weight: 1.8,  // Heavily weighted because distraction is usually obvious
        keywords: ["funny", "meme", "gossip", "celebrity", "gaming", "gameplay", "walkthrough", "trailer", "viral", "prank", "reaction", "fails", "music video"]
    }
};

/**
 * Runs a local NLP classification using keyword vectors.
 * If confidence is > 0.70, it returns a result, otherwise null.
 * 
 * @param {string} textSnippet - Combined title, description, and headings
 * @returns {Object|null}
 */
export function runLocalClassifier(textSnippet) {
    if (!textSnippet) return null;

    const text = textSnippet.toLowerCase();

    let scores = {
        "Medical": 0,
        "Programming": 0,
        "Art": 0,
        "Entertainment": 0
    };

    // Calculate raw scores based on keyword occurrences
    let totalHits = 0;
    for (const [category, data] of Object.entries(SEMANTIC_GROUPS)) {
        for (const keyword of data.keywords) {
            // Regex to match whole words and prevent partial matches (e.g. "art" in "part")
            const regex = new RegExp(`\\b${keyword}\\b`, 'g');
            const matches = text.match(regex);
            if (matches) {
                scores[category] += (matches.length * data.weight);
                totalHits += matches.length;
            }
        }
    }

    if (totalHits === 0) return null; // Complete miss

    // Find the winning category and calculate relative confidence
    let maxScore = 0;
    let winningCategory = "Unknown";
    let totalScoreSum = 0;

    for (const [category, score] of Object.entries(scores)) {
        totalScoreSum += score;
        if (score > maxScore) {
            maxScore = score;
            winningCategory = category;
        }
    }

    // Confidence is the ratio of the winning score to the total score of all groups
    const confidence = maxScore / totalScoreSum;

    // Minimum hits needed to trust the score (prevents 1 random word giving 1.0 confidence)
    if (totalHits < 3 || confidence <= 0.70) {
        return null;
    }

    // Map the winning category to a focus/distraction split
    let focus = 50;
    let distraction = 50;
    let keywords = [];

    if (winningCategory === "Entertainment") {
        focus = 15;
        distraction = 85;
        keywords = ["leisure", winningCategory.toLowerCase()];
    } else {
        focus = 85;
        distraction = 15;
        keywords = ["work", winningCategory.toLowerCase(), "productivity"];
    }

    return {
        category: winningCategory,
        focus,
        distraction,
        confidence,
        keywords
    };
}
