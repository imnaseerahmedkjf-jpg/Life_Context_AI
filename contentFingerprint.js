// contentFingerprint.js
// PHASE 1: Content Fingerprint Cache Generation
// Generates persistent, unique identifiers for webpage content.

/**
 * Normalizes text for better fingerprint matching.
 * @param {string} text 
 * @returns {string}
 */
function normalize(text) {
    if (!text) return "";
    return text.toLowerCase().trim().replace(/[^a-z0-9]/g, ""); // Strip punctuation and spaces
}

/**
 * Standard 32-bit FNV-1a Hash (Fast, Non-Cryptographic)
 * @param {string} str 
 * @returns {string} Hex hash string
 */
function hashFnv32a(str) {
    let hval = 0x811c9dc5;
    for (let i = 0, l = str.length; i < l; i++) {
        hval ^= str.charCodeAt(i);
        hval += (hval << 1) + (hval << 4) + (hval << 7) + (hval << 8) + (hval << 24);
    }
    return ("0000000" + (hval >>> 0).toString(16)).substr(-8);
}

/**
 * Generates a unique "Fingerprint" representing the semantic state of the page.
 * @param {Object} pageData - Formatted output from content.js extractPageContext()
 * @returns {string} SHA-256 style unique fingerprint 
 */
export async function generateFingerprint(pageData) {
    const host = pageData.url ? new URL(pageData.url).hostname : "unknown_host";
    const titleNorm = normalize(pageData.title);

    // Create a text snippet representing the body/description context
    const description = pageData.description || "";
    const channel = pageData.channel || "";
    const headings = pageData.headings || [];
    const textSnippet = normalize(`${description} ${channel} ${headings.join(' ')}`).slice(0, 500);

    const imageHash = pageData.ogImage ? hashFnv32a(pageData.ogImage) : "no_img";

    const rawString = `${host}|${titleNorm}|${textSnippet}|${imageHash}`;

    // In service workers we can use crypto.subtle.digest for real SHA-256
    try {
        const msgBuffer = new TextEncoder().encode(rawString);
        const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return hashHex;
    } catch (e) {
        // Fallback if subtle is unavailable (e.g. non-secure context)
        console.warn("[Fingerprint] crypto.subtle failed, falling back to basic hash.", e);
        return hashFnv32a(rawString) + "_" + hashFnv32a(host + titleNorm);
    }
}
