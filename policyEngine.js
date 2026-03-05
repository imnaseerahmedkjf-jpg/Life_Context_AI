// core/policyEngine.js
// SPRINT 9: Policy & Goals Implementation

class PolicyEngine {
    constructor() {
        this.policies = [];
        this.userGoals = "";
        this.devUnlock = false;

        this.init();
    }

    async init() {
        return new Promise((resolve) => {
            chrome.storage.local.get(['sitePolicies', 'userGoals', 'devUnlock'], (data) => {
                this.policies = data.sitePolicies || [];
                this.userGoals = data.userGoals || "";
                this.devUnlock = data.devUnlock || false;

                // Keep local cache synced
                chrome.storage.onChanged.addListener((changes, namespace) => {
                    if (namespace !== 'local') return;
                    if (changes.sitePolicies) this.policies = changes.sitePolicies.newValue || [];
                    if (changes.userGoals) this.userGoals = changes.userGoals.newValue || "";
                    if (changes.devUnlock) this.devUnlock = changes.devUnlock.newValue || false;
                });

                resolve();
            });
        });
    }

    /**
     * Quickly checks against hardcoded admin user policies.
     * @param {string} url - The current tab URL
     * @returns {string|null} - 'BLOCKED', 'APPROVE', 'DISAPPROVE', or null if unhandled
     */
    evaluateUrl(url) {
        if (!url) return null;
        const lowerUrl = url.toLowerCase();

        for (const policy of this.policies) {
            // Very simple substring match for demo. In production, use RegEx or Domain parsing.
            if (lowerUrl.includes(policy.url)) {
                return policy.action;
            }
        }
        return null;
    }

    getGoals() { return this.userGoals; }
    isDevUnlocked() { return this.devUnlock; }
}

export const policyEngine = new PolicyEngine();
