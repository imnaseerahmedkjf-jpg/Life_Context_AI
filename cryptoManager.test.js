// cryptoManager.test.js
// SPRINT 8: Enterprise Automated Testing
// Tests the KEK/DEK Wrapping architecture and basic AES-GCM operations.

// We need to polyfill Web Crypto for Node.js environment (Jest runs in Node)
const { webcrypto } = require('crypto');
global.crypto = webcrypto;

// Import the module we are testing
const {
    generateDEK,
    generateRecoveryKey,
    deriveKEK,
    wrapDEK,
    unwrapDEK,
    encryptData,
    decryptData
} = require('./cryptoManager.js');

// Helper to quickly convert exported ES module to CommonJS for Jest (if not using full babel ESM config, but we are)
// In a Babel setup, standard imports work, but just in case we are using require syntax for clarity in testing:
// import { generateDEK, deriveKEK, wrapDEK, unwrapDEK, encryptData, decryptData, generateRecoveryKey } from './cryptoManager.js';

describe('Trust & Security Layer: cryptoManager.js KEK/DEK Architecture', () => {

    let masterDEK;
    let userPassword = "SuperSecretPassword123!";
    let userSalt = "static_test_salt_hex_string_001";
    let wrappedDEKHex;
    let passwordKEK;

    // Test 1: Generate valid DEK
    test('generateDEK() should return a valid CryptoKey (AES-GCM)', async () => {
        masterDEK = await generateDEK();
        expect(masterDEK).toBeDefined();
        expect(masterDEK.type).toBe('secret');
        expect(masterDEK.algorithm.name).toBe('AES-GCM');
        expect(masterDEK.extractable).toBe(true); // Must be true so we can wrap it
    });

    // Test 2: Derive KEK
    test('deriveKEK() with a password and salt should return a valid CryptoKey (AES-KW)', async () => {
        passwordKEK = await deriveKEK(userPassword, userSalt);
        expect(passwordKEK).toBeDefined();
        expect(passwordKEK.type).toBe('secret');
        expect(passwordKEK.algorithm.name).toBe('AES-KW');
        expect(passwordKEK.extractable).toBe(false); // KEKs should never be extractable
    });

    // Test 3: The Full KEK/DEK Wrapping Cycle
    test('wrapDEK() and unwrapDEK() should successfully encrypt and decrypt the DEK without data loss', async () => {
        // 1. Wrap (Encrypt) the DEK using the Password KEK
        wrappedDEKHex = await wrapDEK(masterDEK, passwordKEK);
        expect(typeof wrappedDEKHex).toBe('string');
        expect(wrappedDEKHex.length).toBeGreaterThan(0);

        // 2. Unwrap (Decrypt) the DEK back into memory
        const unwrappedDEK = await unwrapDEK(wrappedDEKHex, passwordKEK);
        expect(unwrappedDEK).toBeDefined();
        expect(unwrappedDEK.type).toBe('secret');
        expect(unwrappedDEK.algorithm.name).toBe('AES-GCM');

        // Ensure both the original and unwrapped are fundamentally valid keys for encryption
        expect(unwrappedDEK.extractable).toBe(true);
    });

    // Test 4: Data Encryption using the unwrapped DEK
    test('encryptData() and decryptData() should securely lock and unlock a dummy JSON behavior log using the unwrapped DEK', async () => {
        // Unwrapping again just to prove the flow
        const activeDEK = await unwrapDEK(wrappedDEKHex, passwordKEK);

        const dummyLog = {
            timestamp: 1678886400000,
            event: "Session Started",
            metrics: { focus: 95, distraction: 5 }
        };

        // Encrypt
        const encryptedPayload = await encryptData(dummyLog, activeDEK);

        expect(encryptedPayload).toHaveProperty('ciphertext');
        expect(encryptedPayload).toHaveProperty('iv');
        expect(typeof encryptedPayload.ciphertext).toBe('string');
        expect(encryptedPayload.ciphertext).not.toContain('focus'); // Ensure it's not plaintext

        // Decrypt
        const decryptedData = await decryptData(encryptedPayload, activeDEK);

        expect(decryptedData).toBeDefined();
        expect(decryptedData.timestamp).toBe(dummyLog.timestamp);
        expect(decryptedData.metrics.focus).toBe(95);
    });

    // Extra Validation: Recovery Key Path
    test('Recovery Key should follow the same derivation and wrapping path successfully', async () => {
        const recoveryKey = generateRecoveryKey();
        expect(recoveryKey).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/); // e.g. A1B2-C3D4-E5F6-G7H8

        const recoveryKEK = await deriveKEK(recoveryKey, userSalt);
        const recoveryWrappedDEK = await wrapDEK(masterDEK, recoveryKEK);

        const restoredDEK = await unwrapDEK(recoveryWrappedDEK, recoveryKEK);
        expect(restoredDEK.algorithm.name).toBe('AES-GCM');
    });

    // Rejection Test: Wrong Key mapping
    test('unwrapDEK() should fail if provided the wrong KEK (e.g., wrong password)', async () => {
        const wrongPasswordKEK = await deriveKEK("WrongPassword456!", userSalt);

        // Expect unwrap to throw an error/reject
        await expect(unwrapDEK(wrappedDEKHex, wrongPasswordKEK)).rejects.toThrow();
    });

});
