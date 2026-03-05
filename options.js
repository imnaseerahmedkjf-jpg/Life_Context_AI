// options.js
// SPRINT 8: UI, Onboarding & Security Setup
// CONSTRAINTS: ES6 Modules, KEK/DEK Integration

import { generateDEK, deriveKEK, wrapDEK, generateRecoveryKey } from './cryptoManager.js';

document.addEventListener('DOMContentLoaded', () => {

    // --- DOM MAIN VIEWS ---
    const setupView = document.getElementById('setup-view');
    const dashboardView = document.getElementById('dashboard-view');

    // --- SETUP DOM ELEMENTS ---
    const steps = [
        document.getElementById('step-1'),
        document.getElementById('step-2'),
        document.getElementById('step-3')
    ];
    const dots = document.querySelectorAll('.dot');

    const apiKeyInput = document.getElementById('api-key');
    const btnNext1 = document.getElementById('btn-next-1');
    const err1 = document.getElementById('error-step-1');
    const toggleVisibilityBtn = document.getElementById('toggle-visibility-btn');
    const eyeIcon = document.getElementById('eye-icon');
    const eyeOffIcon = document.getElementById('eye-off-icon');

    // Deep Onboarding & Multi-LLM Inputs
    const personaNameInput = document.getElementById('persona-name');
    const personaRoleInput = document.getElementById('persona-role');
    const personaRespInput = document.getElementById('persona-resp');
    const llmProviderInput = document.getElementById('llm-provider');

    // Step 2
    const passInput = document.getElementById('password');
    const confirmInput = document.getElementById('confirm-password');
    const btnNext2 = document.getElementById('btn-next-2');
    const err2 = document.getElementById('error-step-2');

    // Step 3
    const keyDisplay = document.getElementById('recovery-key-display');
    const verifyInput = document.getElementById('verify-key');
    const btnFinish = document.getElementById('btn-finish');
    const err3 = document.getElementById('error-step-3');

    // Helper Modal
    const helperLink = document.getElementById('helper-link');
    const helperModal = document.getElementById('helper-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');

    const successOverlay = document.getElementById('success-overlay');
    const mainHeader = document.getElementById('main-header');
    const progressDots = document.getElementById('progress-dots');

    // --- DASHBOARD DOM ELEMENTS ---
    const navBtns = document.querySelectorAll('.nav-btn[data-tab]');
    const tabPanes = document.querySelectorAll('.tab-pane');

    // Goals & Exports
    const goalInput = document.getElementById('user-goal-input');
    const btnSaveGoal = document.getElementById('btn-save-goal');
    const goalSaveMsg = document.getElementById('goal-save-msg');
    const btnExportPdf = document.getElementById('btn-export-pdf');

    // Policies
    const policyUrlInput = document.getElementById('policy-url-input');
    const policyActionSelect = document.getElementById('policy-action-select');
    const btnAddPolicy = document.getElementById('btn-add-policy');
    const policyTableBody = document.getElementById('policy-table-body');

    // Dev Toggle
    const devToggle = document.getElementById('dev-unlock-toggle');

    // --- STATE ---
    let generatedRecoveryKey = "";
    let userApiKey = "";
    let userPassword = "";
    let sitePolicies = []; // Array of { url: string, action: string }
    let setupPersona = {};
    let setupLlmProvider = "gemini";

    // --- INITIALIZATION ---
    chrome.storage.local.get(['isVaultSetup', 'userGoals', 'sitePolicies', 'devUnlock'], (data) => {
        if (data.isVaultSetup) {
            setupView.style.display = 'none';
            dashboardView.style.display = 'flex';

            // Populate Goals
            if (data.userGoals) goalInput.value = data.userGoals;

            // Populate Dev Toggle
            if (data.devUnlock) devToggle.checked = true;

            // Populate Policies
            if (data.sitePolicies) {
                sitePolicies = data.sitePolicies;
                renderPolicyTable();
            }

        } else {
            setupView.style.display = 'block';
            dashboardView.style.display = 'none';
        }
    });

    // --- DASHBOARD NAVIGATION ---
    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active from all
            navBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(t => t.classList.remove('active'));

            // Add active to clicked
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.add('active');
        });
    });

    document.getElementById('btn-lock-vault').addEventListener('click', () => {
        // Simple security by obscurity for the demo. In prod, drop DEK from memory
        window.close();
    });

    // --- DASHBOARD: GOALS & EXPORTS LOGIC ---
    btnSaveGoal.addEventListener('click', () => {
        const goalVal = goalInput.value.trim();
        chrome.storage.local.set({ userGoals: goalVal }, () => {
            goalSaveMsg.textContent = "AI Context successfully updated!";
            setTimeout(() => { goalSaveMsg.textContent = ""; }, 3000);
        });
    });

    if (btnExportPdf) {
        btnExportPdf.addEventListener('click', async () => {
            btnExportPdf.textContent = "Generating Cryptographic Report...";
            btnExportPdf.disabled = true;
            try {
                // Dynamically import the reportGenerator logic (assumes jsPDF is in manifest or injected)
                const { exportAccountabilityPDF } = await import('./reportGenerator.js');

                // Fetch latest state from standard orchestrator
                chrome.runtime.sendMessage({ type: 'GET_UI_STATE' }, async (response) => {
                    const metrics = response?.payload?.metrics || { focus: 0, discipline: 0, distraction: 0 };

                    // Generate Mock Buckets for MVP (In prod, pull from IdentityContext)
                    const buckets = { Programming: metrics.focus, Distraction: metrics.distraction };
                    const history = [response?.payload?.latestAdvice || "Active contextual tracking session."];

                    try {
                        const seal = await exportAccountabilityPDF(metrics, buckets, history);
                        btnExportPdf.textContent = `Exported (SHA: ${seal.hash.substring(0, 8)}...)`;
                    } catch (e) {
                        alert("Missing jsPDF library or generation failed. See console.");
                        console.error(e);
                        btnExportPdf.textContent = "Export Failed";
                    }
                    setTimeout(() => {
                        btnExportPdf.textContent = "Export Tamper-Evident Report (PDF)";
                        btnExportPdf.disabled = false;
                    }, 4000);
                });
            } catch (err) {
                console.error("Failed to load report generator", err);
                btnExportPdf.textContent = "Export Failed";
                btnExportPdf.disabled = false;
            }
        });
    }

    // --- DASHBOARD: POLICIES LOGIC ---
    function renderPolicyTable() {
        policyTableBody.innerHTML = '';
        if (sitePolicies.length === 0) {
            policyTableBody.innerHTML = `<tr><td colspan="3" style="text-align: center; color: #64748b;">No overrides defined. Relying purely on AI.</td></tr>`;
            return;
        }

        sitePolicies.forEach((policy, index) => {
            const tr = document.createElement('tr');

            // Status CSS class logic
            let statusClass = 'blocked';
            let statusText = 'Hard Block';
            if (policy.action === 'APPROVE') { statusClass = 'approved'; statusText = 'Force Focus'; }
            else if (policy.action === 'DISAPPROVE') { statusClass = 'disapproved'; statusText = 'Force Distraction'; }

            tr.innerHTML = `
                <td style="font-family: monospace;">${policy.url}</td>
                <td><span class="status-pill ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="action-btn" data-index="${index}" title="Remove Rule">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </td>
            `;
            policyTableBody.appendChild(tr);
        });

        // Bind delete buttons
        document.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index);
                sitePolicies.splice(idx, 1);
                chrome.storage.local.set({ sitePolicies: sitePolicies }, renderPolicyTable);
            });
        });
    }

    btnAddPolicy.addEventListener('click', () => {
        const urlObj = policyUrlInput.value.trim().toLowerCase();
        if (!urlObj) return;

        const actionObj = policyActionSelect.value;
        sitePolicies.push({ url: urlObj, action: actionObj });

        chrome.storage.local.set({ sitePolicies: sitePolicies }, () => {
            policyUrlInput.value = '';
            renderPolicyTable();
        });
    });

    // --- DASHBOARD: DEV MODE LOGIC ---
    devToggle.addEventListener('change', (e) => {
        chrome.storage.local.set({ devUnlock: e.target.checked });
    });

    // --- NAVIGATION HELPERS (SETUP) ---
    function showStep(index) {
        steps.forEach((step, i) => {
            step.classList.toggle('active', i === index);
            dots[i].classList.toggle('active', i <= index);
        });
    }

    // --- HELPER MODAL LOGIC ---
    helperLink.addEventListener('click', (e) => {
        e.preventDefault();
        helperModal.classList.add('active');
    });

    btnCloseModal.addEventListener('click', () => {
        helperModal.classList.remove('active');
    });

    // --- STEP 1 LOGIC ---
    if (toggleVisibilityBtn) {
        toggleVisibilityBtn.addEventListener('click', () => {
            const isPassword = apiKeyInput.type === 'password';
            apiKeyInput.type = isPassword ? 'text' : 'password';
            eyeIcon.style.display = isPassword ? 'none' : 'block';
            eyeOffIcon.style.display = isPassword ? 'block' : 'none';
        });
    }

    btnNext1.addEventListener('click', () => {
        const val = apiKeyInput.value.trim();
        if (val.length <= 5) {
            err1.style.display = 'block';
            return;
        }
        err1.style.display = 'none';
        userApiKey = val;

        setupPersona = {
            name: personaNameInput ? personaNameInput.value.trim() : "",
            role: personaRoleInput ? personaRoleInput.value.trim() : "",
            responsibilities: personaRespInput ? personaRespInput.value.trim() : ""
        };
        setupLlmProvider = llmProviderInput ? llmProviderInput.value : "gemini";

        showStep(1);
    });

    // --- STEP 2 LOGIC ---
    btnNext2.addEventListener('click', () => {
        const p1 = passInput.value;
        const p2 = confirmInput.value;
        if (p1.length < 8 || p1 !== p2) {
            err2.style.display = 'block';
            return;
        }
        err2.style.display = 'none';
        userPassword = p1;

        // Generate Recovery Key immediately upon entering step 3
        generatedRecoveryKey = generateRecoveryKey();
        keyDisplay.textContent = generatedRecoveryKey;

        showStep(2);
    });

    // --- STEP 3 LOGIC (THE CRYPTOGRAPHIC BOOTUP) ---
    btnFinish.addEventListener('click', async () => {
        const verifyVal = verifyInput.value.trim().toUpperCase();
        if (verifyVal !== generatedRecoveryKey) {
            err3.style.display = 'block';
            return;
        }
        err3.style.display = 'none';

        btnFinish.textContent = "Encrypting Vault...";
        btnFinish.disabled = true;

        try {
            await executeSecureBootup(userApiKey, userPassword, generatedRecoveryKey, setupPersona, setupLlmProvider);

            // Show Success UI
            successOverlay.style.display = 'flex';
            mainHeader.style.display = 'none';
            progressDots.style.display = 'none';

        } catch (error) {
            console.error("Bootup Failed:", error);
            err3.textContent = "Cryptographic failure. Please try again.";
            err3.style.display = 'block';
            btnFinish.textContent = "Initialize Vault & Finish Setup";
            btnFinish.disabled = false;
        }
    });

    /**
     * Executes the heavy lifting KEK/DEK wrapping flow and saves to storage
     */
    async function executeSecureBootup(apiKey, password, recoveryKey, personaContext, llmProvider) {
        // 1. Save API Key and Configs immediately
        await chrome.storage.local.set({
            geminiApiKey: apiKey,
            personaConfig: personaContext,
            llmProvider: llmProvider
        });

        // Initialize empty policies & goals on fresh boot
        await chrome.storage.local.set({ userGoals: "", sitePolicies: [], devUnlock: false });

        // Generate a deterministic salt for this installation
        // In a real app, this might be a random value saved alongside the keys,
        // but here we generate a random salt and save it so it persists.
        const saltArray = new Uint8Array(16);
        crypto.getRandomValues(saltArray);
        const saltHex = Array.from(saltArray).map(b => b.toString(16).padStart(2, '0')).join('');

        await chrome.storage.local.set({ cryptoSaltHex: saltHex });

        // 2. The KEK/DEK Flow
        // Generate the Master DEK
        const dek = await generateDEK();

        // Derive KEKs
        const passKEK = await deriveKEK(password, saltHex);
        const recoveryKEK = await deriveKEK(recoveryKey, saltHex);

        // Wrap DEK with both KEKs
        const wrappedDekByPassword = await wrapDEK(dek, passKEK);
        const wrappedDekByRecovery = await wrapDEK(dek, recoveryKEK);

        // 3. Save Wrapped Artifacts to Storage
        await chrome.storage.local.set({
            wrappedDekPassword: wrappedDekByPassword,
            wrappedDekRecovery: wrappedDekByRecovery,
            isVaultSetup: true
        });

        console.log("Life Context AI: Cryptographic Vault Initialized Successfully.");
    }
});
