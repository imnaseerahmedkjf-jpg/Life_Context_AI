// core/dnrRuleGenerator.js
// SPRINT 15: Enterprise Hard Blocking via Declarative Net Request
// Transforms User/Admin Policies into Native Chrome Network Blocks

const RULE_ID_START = 1000;

// SPRINT 17: Concurrency Mutex for DNR Updates (Command 3 Strict Compliance)
let dnrChain = Promise.resolve();

export async function applyEnterpriseDNRRules(enterpriseContext) {
    if (!chrome.declarativeNetRequest) {
        console.warn("Declarative Net Request API not available. Cannot enforce hard blocks.");
        return;
    }

    // Mutex Lock: Enqueue DNR updates sequentially
    dnrChain = dnrChain.then(async () => {
        try {
            // 1. Get existing rules to clear them
            const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
            const existingRuleIds = existingRules.map(r => r.id);

            // 2. Build new rules based on 'BLOCKED' policy criteria
            const newRules = [];
            let ruleId = RULE_ID_START;

            const policies = enterpriseContext.blockRules || [];

            for (const policy of policies) {
                if (policy.action === 'BLOCKED') {
                    newRules.push({
                        id: ruleId++,
                        priority: 1,
                        action: { type: "block" },
                        condition: {
                            urlFilter: policy.url,
                            resourceTypes: ["main_frame", "sub_frame"]
                        }
                    });
                }
            }

            // 3. Atomically update the ruleset
            await chrome.declarativeNetRequest.updateDynamicRules({
                removeRuleIds: existingRuleIds,
                addRules: newRules
            });

            console.log(`[DNR] Successfully applied ${newRules.length} hard-block network rules.`);
        } catch (error) {
            console.error("[DNR] Failed to apply network rules:", error);
        }
    }).catch(globalErr => {
        console.error("[DNR] Mutex queue failed:", globalErr);
    });

    return dnrChain;
}
