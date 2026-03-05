/**
 * Phase 14: Offline Queue + Sync Pipeline
 * Responsibilities:
 * - store AI requests locally
 * - retry later
 * - prevent data loss
 * MV3 Background friendly.
 */

// Key for storage. In production, consider IndexedDB for massive queues. 
// We use chrome.storage.local here for MV3 compatibility and simplicity in Phase 14.
const QUEUE_STORAGE_KEY = 'LCAI_OFFLINE_QUEUE';

class OfflineQueue {
    constructor() {
        this.isProcessing = false;
    }

    /**
     * Pushes a failed or deferred request into the persistent offline queue.
     * @param {Object} jobPayload e.g. { promptText, providerName, status }
     * @returns {Promise<boolean>}
     */
    async enqueue(jobPayload) {
        if (!jobPayload) return false;

        try {
            const data = await chrome.storage.local.get(QUEUE_STORAGE_KEY);
            const queue = data[QUEUE_STORAGE_KEY] || [];

            // Add metadata with sync_id and strictly 'pending' state
            const job = {
                id: crypto.randomUUID(), // Used as sync_id
                queuedAt: Date.now(),
                retryCount: 0,
                status: 'pending',
                ...jobPayload
            };

            queue.push(job);
            await chrome.storage.local.set({ [QUEUE_STORAGE_KEY]: queue });

            console.log(`OfflineQueue: Enqueued job [${job.id}]. Reason: ${job.status}`);
            return true;
        } catch (err) {
            console.error("OfflineQueue: Failed to enqueue job.", err);
            return false;
        }
    }

    /**
     * Retrieves the current queue without modifying it.
     * @returns {Promise<Array<Object>>}
     */
    async peek() {
        const data = await chrome.storage.local.get(QUEUE_STORAGE_KEY);
        return data[QUEUE_STORAGE_KEY] || [];
    }

    /**
     * Attempts to flush the queue by processing multiple items in a smart batch to save API costs.
     * @param {Function} processorFn An async function that handles array batches.
     * @returns {Promise<void>}
     */
    async flush(processorFn) {
        // SPRINT 17: MV3 Ephemeral State Trap Fix (Storage-backed Mutex)
        const lockData = await chrome.storage.local.get('LCAI_FLUSH_LOCK');
        const lockTimestamp = lockData.LCAI_FLUSH_LOCK;

        // If locked within the last 5 minutes, abort. If older than 5 min, assume worker crashed and proceed.
        if (lockTimestamp && (Date.now() - lockTimestamp) < 300000) {
            console.log("OfflineQueue: Flush aborted. Storage Lock actively held by another process/worker.");
            return;
        }

        await chrome.storage.local.set({ LCAI_FLUSH_LOCK: Date.now() });
        this.isProcessing = true;

        // MV3 Offline Detection: Check exactly right before the flush attempt
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            console.log("OfflineQueue: Network is offline. Aborting flush.");
            return;
        }

        this.isProcessing = true;

        try {
            const queue = await this.peek();
            if (queue.length === 0) {
                this.isProcessing = false;
                return;
            }

            console.log(`OfflineQueue: Flushing ${queue.length} jobs in a Smart Batch...`);

            // SMART BATCHING & RACE CONDITION PREVENTION (Blindspot C)
            const batchQueue = [];
            let remainingQueue = [];

            for (const job of queue) {
                if (job.retryCount > 5) {
                    console.log(`OfflineQueue: Job [${job.id}] dropped (Max Retries Exceeded).`);
                    continue;
                }
                if (job.status === 'processing') {
                    // Prevent grabbing jobs that another instance might have already picked up
                    remainingQueue.push(job);
                    continue;
                }

                // Mark the job as acquired for this batch
                job.status = 'processing';
                batchQueue.push(job);
                remainingQueue.push(job); // We keep it in the queue but marked as processing 
            }

            if (batchQueue.length > 0) {
                // Instantly lock these jobs in storage so other processes (Alarms, manual) don't pick them
                await chrome.storage.local.set({ [QUEUE_STORAGE_KEY]: remainingQueue });

                try {
                    // Send the batch to the AI pipeline processor 
                    const success = await processorFn(batchQueue);

                    // Re-fetch the queue in case new jobs were added while the async processorFn was running
                    const freshData = await chrome.storage.local.get(QUEUE_STORAGE_KEY);
                    let freshQueue = freshData[QUEUE_STORAGE_KEY] || [];

                    const processedIds = new Set(batchQueue.map(j => j.id));

                    if (success) {
                        // Self-Cleaning: Drop entirely from storage on success
                        freshQueue = freshQueue.filter(j => !processedIds.has(j.id));
                    } else {
                        // Failure: Put them back to pending and increment retries
                        freshQueue.forEach(j => {
                            if (processedIds.has(j.id)) {
                                j.retryCount++;
                                j.status = 'pending';
                            }
                        });
                    }
                    await chrome.storage.local.set({ [QUEUE_STORAGE_KEY]: freshQueue });

                } catch (procErr) {
                    console.error(`OfflineQueue: Processor threw an error on batch`, procErr);

                    // General fault recovery: Set them back to pending
                    const faultData = await chrome.storage.local.get(QUEUE_STORAGE_KEY);
                    let faultQueue = faultData[QUEUE_STORAGE_KEY] || [];
                    const faultedIds = new Set(batchQueue.map(j => j.id));
                    faultQueue.forEach(j => {
                        if (faultedIds.has(j.id)) {
                            j.retryCount++;
                            j.status = 'pending';
                        }
                    });
                    await chrome.storage.local.set({ [QUEUE_STORAGE_KEY]: faultQueue });
                }
            } else {
                // Just save the remaining queue (those that were skipped/dropped)
                await chrome.storage.local.set({ [QUEUE_STORAGE_KEY]: remainingQueue });
            }

        } catch (err) {
            console.error("OfflineQueue: Flush cycle failed.", err);
        } finally {
            this.isProcessing = false;
            await chrome.storage.local.remove('LCAI_FLUSH_LOCK'); // Release the storage Mutex
        }
    }

    /**
     * Clears the entire queue immediately (e.g. for user data wipe requests).
     */
    async purge() {
        await chrome.storage.local.remove(QUEUE_STORAGE_KEY);
        console.log("OfflineQueue: Purged.");
    }
}

export const offlineQueue = new OfflineQueue();

// NETWORK DETECTION ALARMS (MV3 Background Context)
if (typeof chrome !== 'undefined' && chrome.alarms) {
    // Check every 5 minutes if the queue can be flushed because `self.addEventListener` offline/online 
    // is unreliable in a suspended MV3 Service Worker.
    chrome.alarms.create('NetworkRetryAlarm', { periodInMinutes: 5 });

    chrome.alarms.onAlarm.addListener((alarm) => {
        if (alarm.name === 'NetworkRetryAlarm') {
            console.log("OfflineQueue: Interval Network Check Triggered.");
            // Actual queue flushing must be invoked by the pipeline manager that holds the processorFn
        }
    });

    // We can also trigger off network request errors in the fetch handlers via the pipeline.
}
