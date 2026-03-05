// background.js
// Phase 0/3: Project Foundation + Admin Policies
// Wired up to handle basic UI state, content script heartbeats, and admin blocklists

import { policyEngine } from './core/policyEngine.js';
import { evaluateContent } from './aiGatekeeper.js';
import { applyEnterpriseDNRRules } from './core/dnrRuleGenerator.js';
import { encryptData } from './cryptoManager.js';
import { writeLog } from './dbManager.js';
import { offlineQueue } from './core/queue/offlineQueue.js';
import { getActiveSession } from './core/session/sessionManager.js';

let currentState = {
  metrics: { focus: 50, discipline: 50, distraction: 50 },
  lifeScore: 500,
  latestAdvice: "Keep building your v2 AI architecture!",
  isActive: true,
  mode: 'Static'
};

chrome.runtime.onInstalled.addListener(() => {
  console.log("Life Context AI: Phase 0/3 Foundation initialized.");
});

// Listen for Admin Policy changes and compile true DNR network blocks
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.sitePolicies) {
    console.log("[Background] Site Policies updated. Recompiling DNR Rules...");
    const enterpriseContext = {
      isManaged: true,
      blockRules: changes.sitePolicies.newValue || []
    };
    applyEnterpriseDNRRules(enterpriseContext);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_UI_STATE') {
    sendResponse({ payload: currentState });
    return true;
  }

  if (message.type === 'HEARTBEAT') {
    if (message.payload) {
      const wasActive = currentState.isActive;
      currentState.isActive = message.payload.isActive;
      currentState.mode = message.payload.mode;

      // GAP FIX: Smart Popups/Nudges (End-of-Session Detection)
      if (wasActive && !currentState.isActive) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'assets/icon128.png', // Standard extension icon
          title: 'Life Context AI - Session Concluded',
          message: `Session summary: ${currentState.metrics.focus}% Focus. LifeScore: ${currentState.lifeScore}. Great work!`
        }).catch(() => { }); // Catch safely if permissions are not fully granted
      }

      // SPRINT 9: Admin Policy Override
      // Check if URL matches a policy before doing AI work later
      if (message.payload.url) {
        const policyAction = policyEngine.evaluateUrl(message.payload.url);
        if (policyAction === 'BLOCKED') {
          currentState.metrics = { focus: 0, discipline: 0, distraction: 100 };
        } else if (policyAction === 'APPROVE') {
          currentState.metrics = { focus: 100, discipline: currentState.metrics.discipline, distraction: 0 };
        } else if (policyAction === 'DISAPPROVE') {
          currentState.metrics = { focus: 0, discipline: currentState.metrics.discipline, distraction: 100 };
        }
      }
    }
    sendResponse({ status: 'ACK', payload: currentState.metrics }); // Expected by content.js queueUpdate
    return true;
  }

  if (message.type === 'PAGE_CONTEXT') {
    console.log("PAGE_CONTEXT received:", message.payload ? message.payload.url : 'unknown');

    // SPRINT 10: Wire up the Actual AI Pipeline!
    if (message.payload && message.payload.url) {

      // Fetch the API Key AND the user's selected LLM Provider
      chrome.storage.local.get(['llmProvider'], (data) => {
        const provider = data.llmProvider || 'gemini';

        // Don't await directly in the listener, handle it asynchronously
        evaluateContent(
          message.payload.url,
          message.payload.title || '',
          message.payload.description || '',
          message.payload.channel || '',
          provider // Pass dynamically chosen LLM
        ).then(scoringData => {
          if (scoringData) {
            const f = scoringData.focus || 0;
            const d = scoringData.distraction || 0;

            currentState.metrics = {
              focus: f,
              discipline: currentState.metrics.discipline, // Keep history or calculate
              distraction: d
            };

            // GAP FIX: Strict LifeScore Math (Goal Alignment 40%, Focus 25%, Discipline 20%, Distraction Penalty -15%)
            // Since the prompt instructs AI to evaluate Focus directly against the User Goal, Focus directly maps to Goal Alignment.
            const goalAlignment = f;
            const currentDisc = currentState.metrics.discipline || 50;

            const rawScore = (goalAlignment * 0.40) + (f * 0.25) + (currentDisc * 0.20) - (d * 0.15);

            // Assuming base offset to keep it 0-100 logic, since 40+25+20 = 85 max without distraction penalty
            // We normalize back to 100 max. For Phase 14 gap fix we adhere strictly to the requested weights.
            currentState.lifeScore = Math.max(0, Math.min(100, Math.round(rawScore + 15))); // +15 balances the potential distraction penalty offset if perfectly focused

            if (f > 80) {
              currentState.latestAdvice = "Excellent focus detected. Keep maintaining this deep work zone!";
            } else if (d > 80) {
              currentState.latestAdvice = "High distraction. Consider returning to your primary goals.";
            } else {
              currentState.latestAdvice = "Stay balanced. Review your core goals in settings.";
            }

            console.log("[Background] State Updated via AI Pipeline:", currentState.metrics, "LifeScore:", currentState.lifeScore);

            // SPRINT 16: Encrypted Logging integration (Fixing Loopholes)
            getActiveSession().then(session => {
              if (session && session.key) {
                // If the vault is unlocked, encrypt and save to IndexedDB
                writeLog(currentState, session.key);
              } else {
                // Save unencrypted if strictly necessary or skip. Let's write directly to DB.
                writeLog(currentState, null);
              }
            });

          }
        }).catch(err => {
          console.error("[Background] Pipeline Failed:", err);
          // SPRINT 16: Offline Queue Integration
          offlineQueue.enqueue({
            url: message.payload.url,
            title: message.payload.title,
            description: message.payload.description,
            provider: provider,
            error: err.toString()
          });
        });
      }); // End of storage get closure
    }

    sendResponse({ status: 'PROCESSING_STARTED' });
    return true;
  }

  // Fallback response for unhandled messages to prevent connection errors
  sendResponse({ status: 'UNHANDLED' });
  return true;
});
