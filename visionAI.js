// visionAI.js
// PHASE 5: Premium Cloud Intelligence (Multimodal Vision)
// Gated by Plan Manager. Handles heavy image payloads for highly visual sites (YouTube, Instagram).

import { costManager } from '../core/costManager.js';

/**
 * Fetches an image URL and converts it to a Base64 string for the API.
 * @param {string} url 
 * @returns {Promise<{mimeType: string, data: string}|null>}
 */
async function fetchImageAsBase64(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) return null;
        const arrayBuffer = await response.arrayBuffer();
        let binary = '';
        const bytes = new Uint8Array(arrayBuffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        const base64data = btoa(binary);
        return { mimeType: response.headers.get('content-type') || 'image/jpeg', data: base64data };
    } catch (e) {
        console.warn("[VisionAI] Failed to convert image to Base64:", e);
        return null;
    }
}

/**
 * Sends a Multimodal payload to Gemini 1.5 Flash.
 * @param {string} apiKey 
 * @param {string} highestPersona 
 * @param {Object} pageData 
 * @param {string} userLang 
 * @returns {Object|null}
 */
export async function runVisionAI(apiKey, highestPersona, pageData, userLang = 'en') {
    // Phase 6: Cost Guardrail Check
    if (!(await costManager.canCallVision())) {
        console.warn("[VisionAI] Daily Vision API limit reached! Disabling Phase 5.");
        return null;
    }

    if (!pageData.ogImage) {
        console.warn("[VisionAI] No visual signals (ogImage) found. Skipping Phase 5 to save cost.");
        return null;
    }

    const imageContext = await fetchImageAsBase64(pageData.ogImage);
    if (!imageContext) {
        console.warn("[VisionAI] Image failed to fetch. Cannot complete vision pass.");
        return null;
    }

    const { url, title, description, mediaContext, userGoals } = pageData;

    const promptText = `
    You are an AI Gatekeeper for a productivity app.
    The user's dominant persona/profession is: ${highestPersona}.
    CRITICAL USER GOAL: The user is currently trying to achieve the following: "${userGoals}".
    
    Judge the provided primary Image representing the webpage, alongside this textual context, based strictly on whether it helps or hurts the user's CRITICAL USER GOAL.
    Title: ${title}
    URL: ${url}
    Description: ${description || ""}
    Media Context (Audio/Vid): ${mediaContext || "None"}
    
    The user's native language is ${userLang}. You MUST provide the 'keywords' array translated into this language.

    Does the visual content combined with text indicate focus or distraction? If the image is a gaming video, music, or meme, distraction is high.
    Output STRICT JSON (no markdown, no backticks) with:
    - focus: Number (0-100)
    - distraction: Number (0-100)
    - category: String (e.g. "Medical", "Programming", "Art", "Entertainment", "Other")
    - confidence: Number (0.0 to 1.0)
    - keywords: Array of 3-5 descriptive Strings
    `;

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [
                    {
                        parts: [
                            { text: promptText },
                            {
                                inlineData: {
                                    mimeType: imageContext.mimeType,
                                    data: imageContext.data
                                }
                            }
                        ]
                    }
                ],
                generationConfig: {
                    temperature: 0.1, // Slight variance allowed for vision
                    maxOutputTokens: 150
                }
            })
        });

        if (!response.ok) throw new Error(`Vision API Error: ${response.status}`);

        const data = await response.json();
        let jsonString = data.candidates[0].content.parts[0].text.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(jsonString);

        await costManager.logVisionCall(); // Vision calls are expensive, log them regardless of confidence if API responds
        return parsed;

    } catch (e) {
        console.error("[VisionAI] Failed to fetch or parse Multimodal API:", e);
        return null;
    }
}
