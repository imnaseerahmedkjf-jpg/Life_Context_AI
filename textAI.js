// textAI.js
// PHASE 4: Cloud Intelligence (Text Only)
// Handles API calls to Gemini 1.5 Flash using only Text data to minimize tokenizer costs.

import { costManager } from '../core/costManager.js';

/**
 * Sends a Text-Only payload to Gemini 1.5 Flash.
 * @param {string} apiKey 
 * @param {string} highestPersona 
 * @param {Object} pageData 
 * @param {string} userLang 
 * @returns {Object|null}
 */
export async function runTextAI(apiKey, highestPersona, pageData, userLang = 'en') {
    // 🚀 STRESS-TEST PROTOCOL 2: API Quota Exhaustion Simulation
    console.log("🚀 [Stress Test 2] Mocking API Error to trigger Circuit Breaker in pipelineController.");
    return { isApiError: true, reason: "MOCK_QUOTA_EXHAUSTED_TEST" };

    // Phase 6: Cost Guardrail Check
    if (!(await costManager.canCallText())) {
        console.warn("[TextAI] Daily Text API limit reached. Disabling Phase 4.");
        return null;
    }

    const { url, title, description, channel, headings, userGoals } = pageData;
    const textSnippet = `${description || ""} ${channel || ""} ${headings ? headings.slice(0, 3).join(" ") : ""}`;

    const prompt = `
    You are an AI Gatekeeper for a productivity app.
    The user's dominant persona/profession is: ${highestPersona}.
    CRITICAL USER GOAL: The user is currently trying to achieve the following: "${userGoals}".
    
    Judge the following webpage context based strictly on whether it helps or hurts the user's CRITICAL USER GOAL.
    Title: ${title}
    URL: ${url}
    Snippet/Transcript: ${textSnippet}
    
    The user's native language is ${userLang}. You MUST provide the 'keywords' array translated into this language.

    Output STRICT JSON (no markdown, no backticks) with:
    - focus: Number (0-100)
    - distraction: Number (0-100)
    - category: String (e.g. "Medical", "Programming", "Art", "Entertainment", "Other")
    - confidence: Number (0.0 to 1.0)
    - keywords: Array of 3-5 descriptive Strings
    `;

    try {
        const provider = pageData.llmProvider || 'gemini';
        let jsonString = "";

        if (provider === 'gemini') {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0, maxOutputTokens: 150 }
                })
            });
            if (!response.ok) throw new Error(`Gemini API Error: ${response.status}`);
            const data = await response.json();
            jsonString = data.candidates[0].content.parts[0].text;

        } else if (provider === 'chatgpt') {
            const response = await fetch(`https://api.openai.com/v1/chat/completions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: "gpt-4o-mini",
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0,
                    max_tokens: 150
                })
            });
            if (!response.ok) throw new Error(`ChatGPT API Error: ${response.status}`);
            const data = await response.json();
            jsonString = data.choices[0].message.content;

        } else if (provider === 'anthropic') {
            const response = await fetch(`https://api.anthropic.com/v1/messages`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-api-key": apiKey,
                    "anthropic-version": "2023-06-01",
                    "anthropic-dangerously-allow-browser": "true" // Required for client-side Extension calls
                },
                body: JSON.stringify({
                    model: "claude-3-haiku-20240307",
                    max_tokens: 150,
                    temperature: 0,
                    messages: [{ role: "user", content: prompt }]
                })
            });
            if (!response.ok) throw new Error(`Anthropic API Error: ${response.status}`);
            const data = await response.json();
            jsonString = data.content[0].text;
        }

        // Clean potentially wrapped javascript/json markdown blocks
        jsonString = jsonString.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(jsonString);

        if (parsed.confidence > 0.60) {
            await costManager.logTextCall(); // Log only if successful and confident
            return parsed;
        }

        return null; // Failed confidence threshold

    } catch (e) {
        console.error("[TextAI] Failed to fetch or parse API:", e);
        // SPRINT 17: Pipeline Confidence Escalation Fix
        // Explicitly broadcast API exhaustion/network failure so the controller doesn't blindly escalate.
        return { isApiError: true, reason: e.toString() };
    }
}
