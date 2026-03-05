/**
 * Phase 2: Crypto Foundation
 * Responsibilities: master password handling, key derivation, encrypt/decrypt payload, memory-safe operations.
 * NO session logic here.
 */

// Configuration for PBKDF2 key derivation and AES-GCM encryption
const PBKDF2_ITERATIONS = 100000;
const SALT_LENGTH_BYTES = 16;
const IV_LENGTH_BYTES = 12;

/**
 * Derives a cryptographic key from a provided master password.
 * @param {string} password The master password string.
 * @param {Uint8Array} [salt] Optional existing salt. If not provided, a new one is generated.
 * @returns {Promise<{ key: CryptoKey, salt: Uint8Array }>} The derived AES-GCM key and the salt used.
 */
export async function deriveKey(password, salt) {
    if (!password) throw new Error("deriveKey requires a password");

    const enc = new TextEncoder();
    const passwordKey = await crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
    );

    const actualSalt = salt || crypto.getRandomValues(new Uint8Array(SALT_LENGTH_BYTES));

    const key = await crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: actualSalt,
            iterations: PBKDF2_ITERATIONS,
            hash: 'SHA-256'
        },
        passwordKey,
        { name: 'AES-GCM', length: 256 },
        false, // The key itself cannot be exported
        ['encrypt', 'decrypt']
    );

    return { key, salt: actualSalt };
}

/**
 * Encrypts arbitrary JSON data using the provided key.
 * @param {any} data The data payload to encrypt. Must be JSON serializable.
 * @param {CryptoKey} key The AES-GCM key.
 * @returns {Promise<{ encryptedData: string, iv: string }>} Base64 encoded encrypted data and initialization vector.
 */
export async function encrypt(data, key) {
    if (!data) throw new Error("encrypt requires data payload");
    if (!key) throw new Error("encrypt requires a CryptoKey");

    const enc = new TextEncoder();
    const serializedData = JSON.stringify(data);
    const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH_BYTES));

    const encryptedBuffer = await crypto.subtle.encrypt(
        {
            name: 'AES-GCM',
            iv: iv
        },
        key,
        enc.encode(serializedData)
    );

    // Convert to base64 for easy transport/storage strings
    const encryptedBase64 = arrayBufferToBase64(encryptedBuffer);
    const ivBase64 = arrayBufferToBase64(iv.buffer);

    return { encryptedData: encryptedBase64, iv: ivBase64 };
}

/**
 * Decrypts the encoded payload using the provided key.
 * @param {string} encryptedDataBase64 The Base64 encoded encrypted string.
 * @param {string} ivBase64 The Base64 encoded initialization vector used during encryption.
 * @param {CryptoKey} key The AES-GCM key used for encryption.
 * @returns {Promise<any>} The parsed, decrypted original JSON object.
 */
export async function decrypt(encryptedDataBase64, ivBase64, key) {
    if (!encryptedDataBase64 || !ivBase64) throw new Error("decrypt requires encrypted payloads and IV");
    if (!key) throw new Error("decrypt requires a CryptoKey");

    const encryptedBuffer = base64ToArrayBuffer(encryptedDataBase64);
    const ivBuffer = base64ToArrayBuffer(ivBase64);

    try {
        const decryptedBuffer = await crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: new Uint8Array(ivBuffer)
            },
            key,
            encryptedBuffer
        );

        const dec = new TextDecoder();
        const decryptedString = dec.decode(decryptedBuffer);
        return JSON.parse(decryptedString);
    } catch (error) {
        throw new Error("Decryption failed. Invalid key or payload.");
    }
}

// --- Internal Utility Helpers ---

function arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function base64ToArrayBuffer(base64) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
}
