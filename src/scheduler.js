/**
 * Enterprise Background Queue Scheduler & Worker Daemon
 * Features atomic worker lease locking, exponential backoff with jitter,
 * dead-letter protection, circuit breaker integration, and automated media GC.
 */

const fs = require('node:fs');
const path = require('node:path');
const db = require('./db');
const { dispatchPost, syncPostMetrics } = require('./platforms');
const { circuitBreaker } = require('./queue/circuit-breaker');
const logger = require('./logger');

const workerId = `worker-${process.pid}-${Math.round(Math.random() * 1e6)}`;
const MAX_ATTEMPTS = 5;
const LEASE_MS = Math.max(60000, Number.parseInt(process.env.SCHEDULER_LEASE_MS || '300000', 10) || 300000);
const HEARTBEAT_MS = Math.max(15000, Math.floor(LEASE_MS / 3));
const uploadsDir = path.resolve(__dirname, '..', 'uploads');
let timerId = null;
let isShuttingDown = false;
let isProcessing = false;
let activeJobCount = 0;
let gcCounter = 0;
let metricsCounter = 0;

function safeRemoveMedia(filePath) {
  if (!filePath || typeof filePath !== 'string') return;
  try {
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(uploadsDir + path.sep)) return;
    if (fs.existsSync(resolved)) fs.unlinkSync(resolved);
  } catch {
    // best-effort GC
  }
}

async function checkAndProcessDuePosts() {
  if (isShuttingDown || isProcessing) return;
  isProcessing = true;

  try {
    try {
      let job = db.claimNextJob(workerId, LEASE_MS);

      while (job && !isShuttingDown) {
        activeJobCount += 1;
        const platforms = Array.isArray(job.platforms) ? job.platforms : [];

        // Check Circuit Breakers: if all platforms are currently open, postpone job
        const allCircuitsOpen = platforms.length > 0 && platforms.every((p) => circuitBreaker.isOpen(String(p).toLowerCase()));
        if (allCircuitsOpen) {
          logger.warn(
            { jobId: job.id, platforms },
            '[Scheduler] Target platform circuits OPEN. Postponing job execution.'
          );
          const postponeTime = new Date(Date.now() + 120000).toISOString();
          db.updatePostSchedule(job.id, postponeTime, 'scheduled', workerId);
          activeJobCount -= 1;
          job = isShuttingDown ? null : db.claimNextJob(workerId, LEASE_MS);
          continue;
        }

        logger.info(
          { workerId, jobId: job.id, attempt: job.attempts, platforms },
          '[Scheduler] Atomically claimed and executing job'
        );

        // Renew the 5-minute lease while long uploads/transcodes are in flight.
        const heartbeat = setInterval(() => {
          try {
            const renewed = db.extendJobLease(job.id, workerId, LEASE_MS);
            if (!renewed) {
              logger.warn({ workerId, jobId: job.id }, '[Scheduler] Lease renewal failed; job may have been reclaimed');
            }
          } catch (heartbeatErr) {
            logger.warn({ workerId, jobId: job.id, err: heartbeatErr.message }, '[Scheduler] Lease renewal error');
          }
        }, HEARTBEAT_MS);
        if (typeof heartbeat.unref === 'function') heartbeat.unref();

        try {
          const { results, finalStatus, errorSummary } = await dispatchPost(job);

          // Record Circuit Breaker telemetry (normalized lowercase keys)
          for (const p of platforms) {
            const key = String(p).toLowerCase();
            const res = results[key] || results[p];
            if (res && res.success) {
              circuitBreaker.recordSuccess(key);
            } else if (res && !res.success) {
              circuitBreaker.recordFailure(key, new Error(res.error || 'Dispatch failed'));
            }
          }

          if (finalStatus === 'failed' && job.attempts < MAX_ATTEMPTS) {
            // Exponential backoff with jitter: 2^attempts * 60s + jitter
            const baseDelay = Math.min(3600000, 60000 * Math.pow(2, job.attempts));
            const jitter = Math.floor(Math.random() * 15000);
            const nextRetry = new Date(Date.now() + baseDelay + jitter).toISOString();

            logger.warn(
              { jobId: job.id, attempt: job.attempts, nextRetry, errorSummary },
              '[Scheduler] Job failed, scheduling retry with exponential backoff'
            );
            const rescheduled = db.updatePostSchedule(job.id, nextRetry, 'scheduled', workerId);
            if (!rescheduled) {
              logger.warn({ jobId: job.id }, '[Scheduler] Could not reschedule job because lease ownership was lost');
            }
          } else {
            // Mark final status (completed or dead-letter failed)
            const updated = db.updatePostStatus(job.id, finalStatus, results, errorSummary, workerId);
            if (!updated) {
              logger.warn({ jobId: job.id }, '[Scheduler] Could not finalize job because lease ownership was lost');
            } else {
              logger.info(
                { jobId: job.id, finalStatus },
                '[Scheduler] Job resolved successfully or reached max attempts'
              );
            }
          }
        } catch (err) {
          logger.error({ jobId: job.id, err: err.message }, '[Scheduler] Unhandled job dispatch exception');
          if (job.attempts >= MAX_ATTEMPTS) {
            db.updatePostStatus(job.id, 'failed', {}, `Dead-letter: exceeded ${MAX_ATTEMPTS} attempts: ${err.message}`, workerId);
          } else {
            const baseDelay = Math.min(3600000, 60000 * Math.pow(2, job.attempts));
            const jitter = Math.floor(Math.random() * 15000);
            const nextRetry = new Date(Date.now() + baseDelay + jitter).toISOString();
            db.updatePostSchedule(job.id, nextRetry, 'scheduled', workerId);
          }
        } finally {
          clearInterval(heartbeat);
          activeJobCount -= 1;
        }

        if (isShuttingDown) break;
        // Claim next job in the queue
        job = db.claimNextJob(workerId, LEASE_MS);
      }
    } catch (err) {
      logger.error({ err: err.message }, '[Scheduler] Queue loop processing error');
    }

    // Periodic Maintenance
    gcCounter += 1;
    if (gcCounter >= 10) {
      gcCounter = 0;
      cleanupOldMedia();
      db.cleanExpiredIdempotencyKeys();
      db.cleanExpiredOAuthStates();
      db.cleanExpiredRevokedTokens();
    }

    metricsCounter += 1;
    if (metricsCounter >= 15) {
      metricsCounter = 0;
      await syncDuePostMetrics();
    }
  } finally {
    isProcessing = false;
  }
}

/**
 * Syncs T24H metrics for completed posts older than 24 hours
 */
async function syncDuePostMetrics() {
  try {
    const duePosts = db.getPostsDueForMetricsSync();
    for (const post of duePosts) {
      await syncPostMetrics(post, 'T24H');
    }
  } catch (err) {
    logger.error({ err: err.message }, '[Analytics Poller] Background sync error');
  }
}

/**
 * Purges media files for posts completed > 24 hours ago to prevent disk exhaustion
 */
function cleanupOldMedia() {
  try {
    const posts = db.getAllPosts();
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;

    for (const post of posts) {
      if (post.status === 'completed' && post.updated_at) {
        const updateTime = new Date(post.updated_at).getTime();
        if (updateTime < oneDayAgo) {
          // Remove master media, overrides, thumbnails, and LinkedIn documents (uploads dir only)
          safeRemoveMedia(post.media_path);
          safeRemoveMedia(post.youtube_custom_thumb_path);
          safeRemoveMedia(post.linkedin_doc_path);
          const overrides = post.media_overrides || {};
          for (const key of Object.keys(overrides)) {
            safeRemoveMedia(overrides[key]?.path);
          }
        }
      }
    }
  } catch (err) {
    logger.error({ err: err.message }, '[GC] Garbage collection error');
  }
}

function startScheduler(intervalMs = 60000) {
  if (timerId) clearInterval(timerId);
  logger.info({ intervalSec: intervalMs / 1000 }, '[Scheduler] Started background worker daemon');

  // Initial check on startup
  checkAndProcessDuePosts();

  // Periodic interval
  timerId = setInterval(checkAndProcessDuePosts, intervalMs);
}

async function stopScheduler(gracePeriodMs = 5000) {
  logger.info('[Scheduler] Stopping scheduler, awaiting active jobs...');
  isShuttingDown = true;
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }

  const start = Date.now();
  while ((activeJobCount > 0 || isProcessing) && Date.now() - start < gracePeriodMs) {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  logger.info('[Scheduler] Scheduler stopped cleanly.');
}

module.exports = {
  startScheduler,
  stopScheduler,
  checkAndProcessDuePosts,
  cleanupOldMedia
};
