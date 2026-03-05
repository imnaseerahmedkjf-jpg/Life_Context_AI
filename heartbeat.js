/**
 * Phase 9: Activity Tracking -> Heartbeat Logic
 * Responsibilities:
 * - Active tab detection helper
 * - 500ms debounce mechanisms
 * - Emit generic interaction events
 */

// Simple Debouncer
export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

let lastActiveTime = Date.now();
const ACTIVE_THRESHOLD_MS = 60000; // 1 minute of no input = inactive

/**
 * Pings the activity heartbeat sensor.
 */
export function pingActivity() {
    lastActiveTime = Date.now();
}

/**
 * Evaluates whether the user is currently "active" based on the threshold.
 * @returns {boolean}
 */
export function isUserActive() {
    return (Date.now() - lastActiveTime) < ACTIVE_THRESHOLD_MS;
}

/**
 * Emits the tracked ambient data back to the Background Service Worker.
 * @param {Object} eventPayload Data to send to the Scoring Engine.
 */
export function emitActivityEvent(eventPayload) {
    chrome.runtime.sendMessage({
        type: 'AMBIENT_ACTIVITY_EVENT',
        payload: {
            ...eventPayload,
            timestamp: Date.now(),
            isActive: isUserActive()
        }
    }).catch(err => {
        // Quiet fail. Content script might run before background is ready.
        // console.debug("Heartbeat emission failed", err);
    });
}
