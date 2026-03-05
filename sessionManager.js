/**
 * Phase 3: Session System
 * Responsibilities: Orchestrator ONLY. No embedded business logic.
 * Flow: User Unlock -> cryptoManager.decrypt -> load contexts -> validate sessionSchema -> store in chrome.storage.session -> emit SESSION_READY
 */

import { deriveKey, decrypt } from '../security/cryptoManager.js';
import { validateSessionSchema, sessionSchemaBlueprint } from './sessionSchema.js';

// The key used to store the decrypted runtime session in chrome.storage.session
const SESSION_STORAGE_KEY = 'LCAI_ACTIVE_SESSION';

// SPRINT 17: Storage Key Leakage Fix (MV3 Security)
// Strictly forbid content scripts from accessing the session key.
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session) {
    chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }).catch(e => {
        console.warn("Storage access level could not be set (possibly not supported in this Chromium version).", e);
    });
}

/**
 * Attempts to unlock the encrypted session payload using the provided master password.
 * Orchestrates decryption, validation, and storage.
 * 
 * @param {string} masterPassword - The user's input password.
 * @param {string} encryptedDataBase64 - The stored encrypted session data.
 * @param {string} ivBase64 - The initialization vector used originally.
 * @param {Uint8Array} salt - The salt used originally for PBKDF2 derivation.
 * @returns {Promise<boolean>} True if unlocked and stored successfully, false otherwise.
 */
export async function unlockSession(masterPassword, encryptedDataBase64, ivBase64, salt) {
    if (!masterPassword || !encryptedDataBase64 || !ivBase64 || !salt) {
        console.error("unlockSession: Missing required cryptographic parameters.");
        return false;
    }

    try {
        // 1. Derive the decryption key using cryptoManager.js
        const { key } = await deriveKey(masterPassword, salt);

        // 2. Decrypt the payload
        let rawSessionData;
        try {
            rawSessionData = await decrypt(encryptedDataBase64, ivBase64, key);
        } catch (decryptionError) {
            console.error("Session Unlock Failed: Incorrect password or corrupted payload.", decryptionError);
            return false;
        }

        // 3. Validate against the Phase 1 schema contract
        if (!validateSessionSchema(rawSessionData)) {
            console.error("Session Unlock Failed: Decrypted payload does not match system schema DNA.");
            // To ensure system sanity, we could fallback to the blueprint here, but
            // for strictness, we fail the unlock.
            return false;
        }

        // 4. Store the validated session in MV3 chrome.storage.session (in-memory)
        // Note: chrome.storage.session requires MV3 and "storage" permission.
        await chrome.storage.session.set({
            [SESSION_STORAGE_KEY]: rawSessionData
        });

        // 5. Emit SESSION_READY event for other modules
        console.log("Session Successfully Unlocked and Validated. Emitting SESSION_READY.");
        emitSessionReadyEvent();

        return true;

    } catch (error) {
        console.error("An unexpected error occurred during session unlocking:", error);
        return false;
    }
}

/**
 * Helper to fetch the currently active session from in-memory storage.
 * @returns {Promise<Object|null>} The active session object or null if locked.
 */
export async function getActiveSession() {
    const data = await chrome.storage.session.get(SESSION_STORAGE_KEY);
    return data[SESSION_STORAGE_KEY] || null;
}

/**
 * Locks the session by wiping the in-memory chrome.storage.session data.
 */
export async function lockSession() {
    await chrome.storage.session.remove(SESSION_STORAGE_KEY);
    console.log("Session Locked. In-memory data wiped.");
}

// --- Internal Utilities ---

/**
 * Broadcasts an event to background/content scripts that the system is unsealed.
 */
function emitSessionReadyEvent() {
    // In MV3, we can use the messaging system or simple runtime events.
    chrome.runtime.sendMessage({ type: 'SESSION_READY' }).catch(() => {
        // Catch usually means no active listeners yet, which is fine during bootup.
    });
}
