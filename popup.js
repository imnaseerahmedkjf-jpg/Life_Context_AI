/**
 * Phase 15: UI Layer -> Popup JS
 * RULE: UI ONLY READS STATE.
 * RULE: UI NEVER CONTAINS BUSINESS LOGIC.
 */

document.addEventListener('DOMContentLoaded', () => {
    fetchStateAndRender();
});

/**
 * Requests the current state from the background orchestrator.
 * Does NOT manipulate or calculate scores here.
 */
function fetchStateAndRender() {
    try {
        chrome.runtime.sendMessage({ type: 'GET_UI_STATE' }, (response) => {
            if (chrome.runtime.lastError) {
                console.warn("Popup error:", chrome.runtime.lastError.message);
                return;
            }
            if (response && response.payload) {
                renderState(response.payload);
            }
        });
    } catch (e) {
        console.error("UI bridge not ready.");
    }
}

/**
 * Binds data strictly to the DOM.
 */
function renderState(state) {
    if (state.metrics) {
        document.getElementById('focusScore').textContent = state.metrics.focus ?? '--';
        document.getElementById('disciplineScore').textContent = state.metrics.discipline ?? '--';
        document.getElementById('distractionScore').textContent = state.metrics.distraction ?? '--';
    }

    if (state.lifeScore !== undefined) {
        document.getElementById('lifeScoreValue').textContent = state.lifeScore;
    }

    const chatHistory = document.getElementById('chatHistory');
    const rewardBanner = document.getElementById('reward-banner');

    // 1. Show Reward Banner if Focus is exceptional
    if (state.metrics && state.metrics.focus > 80) {
        rewardBanner.style.display = 'block';
        rewardBanner.textContent = `🎯 Milestone Reached: +10 LifeScore for High Focus!`;
    } else {
        rewardBanner.style.display = 'none';
    }

    // 2. Append Coach Advice to Chat
    if (state.latestAdvice && !chatHistory.innerText.includes(state.latestAdvice)) {
        appendMessage('ai', state.latestAdvice);
    }
}

function appendMessage(sender, text) {
    const chatHistory = document.getElementById('chatHistory');
    const msgDiv = document.createElement('div');
    msgDiv.className = `msg ${sender}`;
    msgDiv.textContent = text;
    chatHistory.appendChild(msgDiv);
    chatHistory.scrollTop = chatHistory.scrollHeight;
}

document.addEventListener('DOMContentLoaded', () => {
    const sendBtn = document.getElementById('sendBtn');
    const userInput = document.getElementById('userInput');

    // Handle user sending a chat message
    sendBtn.addEventListener('click', () => {
        const text = userInput.value.trim();
        if (text) {
            appendMessage('user', text);
            userInput.value = '';

            // Simulate AI Coach Response (In full version, this would hit Gemini API)
            setTimeout(() => {
                appendMessage('ai', "I'm logging your input to refine your Context profile. Stay focused on your primary goal!");
            }, 1000);
        }
    });

    userInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendBtn.click();
    });
});
