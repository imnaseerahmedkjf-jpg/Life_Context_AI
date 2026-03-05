/**
 * Phase 5: Storage Layer (IndexedDB)
 * Responsibilities: database init, event logs, daily rollups, read/write abstraction.
 * SESSION NEVER talks directly to DB.
 */

const DB_NAME = 'LifeContextDB';
const DB_VERSION = 1;
const EVENTS_STORE = 'eventLogs';
const ROLLUPS_STORE = 'dailyRollups';

let dbInstance = null;

/**
 * Initializes and returns the IndexedDB instance.
 * @returns {Promise<IDBDatabase>}
 */
export async function initDB() {
    if (dbInstance) return dbInstance;

    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;

            // Event Store (fast writes, heavy volume)
            if (!db.objectStoreNames.contains(EVENTS_STORE)) {
                db.createObjectStore(EVENTS_STORE, { keyPath: 'id', autoIncrement: true });
                // We'll likely query by timestamp often
                db.transaction.objectStore(EVENTS_STORE).createIndex('timestamp', 'timestamp', { unique: false });
            }

            // Rollups Store (aggregated daily summaries)
            if (!db.objectStoreNames.contains(ROLLUPS_STORE)) {
                db.createObjectStore(ROLLUPS_STORE, { keyPath: 'dateStr' }); // e.g. "2024-11-20"
            }
        };

        request.onsuccess = (event) => {
            dbInstance = event.target.result;
            resolve(dbInstance);
        };

        request.onerror = (event) => {
            console.error("IndexedDB initialization error:", event.target.error);
            reject(event.target.error);
        };
    });
}

/**
 * Writes an event log to the database.
 * @param {Object} eventPayload 
 * @returns {Promise<number>} The ID of the inserted record.
 */
export async function insertEventLog(eventPayload) {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([EVENTS_STORE], 'readwrite');
        const store = transaction.objectStore(EVENTS_STORE);

        // Ensure timestamp exists
        const record = { ...eventPayload, timestamp: eventPayload.timestamp || Date.now() };

        const request = store.add(record);

        request.onsuccess = (event) => {
            resolve(event.target.result); // Returns the auto-incremented ID
        };
        request.onerror = (event) => reject(event.target.error);
    });
}

/**
 * Upserts a daily rollup record.
 * @param {string} dateStr e.g. "2024-11-20"
 * @param {Object} rollupData The aggregated metrics
 * @returns {Promise<void>}
 */
export async function upsertDailyRollup(dateStr, rollupData) {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([ROLLUPS_STORE], 'readwrite');
        const store = transaction.objectStore(ROLLUPS_STORE);

        const record = { ...rollupData, dateStr };
        const request = store.put(record); // put == insert or update

        request.onsuccess = () => resolve();
        request.onerror = (event) => reject(event.target.error);
    });
}

/**
 * Retrieves all events within a timestamp range.
 * @param {number} startTime 
 * @param {number} endTime 
 * @returns {Promise<Array<Object>>}
 */
export async function getEventsByDateRange(startTime, endTime) {
    const db = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([EVENTS_STORE], 'readonly');
        const store = transaction.objectStore(EVENTS_STORE);
        const index = store.index('timestamp');

        const range = IDBKeyRange.bound(startTime, endTime);
        const request = index.getAll(range);

        request.onsuccess = (event) => resolve(event.target.result);
        request.onerror = (event) => reject(event.target.error);
    });
}
