/**
 * Phase 9: Activity Tracking -> Ambient Content Script
 * Responsibilities:
 * - Active tab detection
 * - 500ms debounce
 * - Event emission only
 * NO analytics UI.
 */

// Since this runs in the context of the page, we cannot use ES modules natively
// without dynamic imports or bundler, but for architectural layout:

// Fallback manual imports for a vanilla ES6 module environment (assumes bundler or dynamic injection later)
// In a pure raw environment, we'd normally inline `debounce` and `pingActivity`. 
// For phase 9 architecture, we define the logic structure.

const ACTIVE_THRESHOLD_MS = 60000;
let lastActiveTime = Date.now();

function isUserActive() {
    return (Date.now() - lastActiveTime) < ACTIVE_THRESHOLD_MS;
}

function pingActivity() {
    lastActiveTime = Date.now();
}

function debounce(func, wait) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), wait);
    };
}

/**
 * Emits the tracked ambient data back to the Background Service Worker.
 */
function emitActivityEvent() {
    const payload = {
        url: window.location.href,
        title: document.title,
        timestamp: Date.now(),
        isActive: isUserActive()
    };

    try {
        chrome.runtime.sendMessage({
            type: 'AMBIENT_ACTIVITY_EVENT',
            payload: payload
        });
    } catch (e) {
        // Quiet fail. Extension might have reloaded.
    }
}

// 500ms debounce for tracking emission
const debouncedEmit = debounce(emitActivityEvent, 500);

// Set up ambient listener on the actual page
function initAmbientTracking() {
    // Activity Triggers -> resets idle timer
    const activityEvents = ['mousemove', 'keydown', 'scroll', 'click'];
    activityEvents.forEach(evt => {
        window.addEventListener(evt, () => {
            pingActivity();
            debouncedEmit();
        }, { passive: true });
    });

    // Run initial ping
    debouncedEmit();
}

// Boot tracking immediately when script loads into the active tab
initAmbientTracking();
