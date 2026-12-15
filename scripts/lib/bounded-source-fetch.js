const TRANSIENT_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);
const HTTP_DATE = /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/;
const OBSOLETE_HTTP_DATE = /^((?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{2}-[A-Z][a-z]{2}-)(\d{2})( \d{2}:\d{2}:\d{2} GMT)$/;
const ASCTIME_HTTP_DATE = /^[A-Z][a-z]{2} [A-Z][a-z]{2} (?: \d|\d{2}) \d{2}:\d{2}:\d{2} \d{4}$/;

function invariant(condition, message) {
  if (!condition) throw new Error(message);
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function retryDelayForResponse(response, backoffMs, maximumWaitMs, now = Date.now()) {
  const retryAfter = response.headers?.get?.("retry-after")?.trim();
  if (!retryAfter) return Number(response.status) === 429 ? null : backoffMs;
  let waitMs;
  if (/^\d+$/.test(retryAfter)) {
    waitMs = Number(retryAfter) * 1000;
  } else {
    let date = retryAfter;
    const obsolete = OBSOLETE_HTTP_DATE.exec(retryAfter);
    if (obsolete) {
      const currentYear = new Date(now).getUTCFullYear();
      let year = Math.floor(currentYear / 100) * 100 + Number(obsolete[2]);
      if (year < currentYear - 49) year += 100;
      if (year > currentYear + 50) year -= 100;
      date = obsolete[1] + year + obsolete[3];
    } else if (ASCTIME_HTTP_DATE.test(retryAfter)) {
      date += " GMT";
    } else if (!HTTP_DATE.test(retryAfter)) {
      return null;
    }
    const when = Date.parse(date);
    if (!Number.isFinite(when) || new Date(when).toUTCString().slice(0, 3) !== retryAfter.slice(0, 3)) return null;
    waitMs = Math.max(0, when - now);
  }
  if (!Number.isSafeInteger(waitMs) || waitMs > maximumWaitMs) return null;
  return Math.max(backoffMs, waitMs);
}

async function boundedSourceFetch(
  url,
  init = {},
  {
    fetchImpl = globalThis.fetch,
    maximumAttempts = 3,
    retryBaseDelayMs = 250,
    sleepImpl = sleep,
    timeoutMs = 20_000,
  } = {},
) {
  invariant(typeof fetchImpl === "function", "Source fetch implementation is required");
  invariant(Number.isInteger(maximumAttempts) && maximumAttempts >= 1 && maximumAttempts <= 5, "Source maximum attempts must be 1..5");
  invariant(Number.isInteger(retryBaseDelayMs) && retryBaseDelayMs >= 0 && retryBaseDelayMs <= 30_000, "Source retry delay is invalid");
  invariant(Number.isInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= 120_000, "Source timeout is invalid");
  invariant(!init.signal, "Source fetch signal is managed by bounded retry");

  let lastError = null;
  for (let attempt = 1; attempt <= maximumAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const backoffMs = retryBaseDelayMs * attempt;
    let delayMs = backoffMs;
    try {
      const response = await fetchImpl(url, { ...init, signal: controller.signal });
      const transient = TRANSIENT_STATUSES.has(Number(response.status));
      if (!transient || attempt === maximumAttempts) {
        return { response, attempts: attempt, retry_count: attempt - 1 };
      }
      delayMs = retryDelayForResponse(response, backoffMs, timeoutMs);
      if (delayMs === null) return { response, attempts: attempt, retry_count: attempt - 1 };
      await response.body?.cancel?.();
    } catch (error) {
      lastError = error;
      if (attempt === maximumAttempts) {
        if (error && typeof error === "object") {
          error.source_retry = { attempts: attempt, retry_count: attempt - 1 };
        }
        throw error;
      }
    } finally {
      clearTimeout(timer);
    }
    await sleepImpl(delayMs);
  }

  throw lastError || new Error("Source fetch retry exhausted");
}

module.exports = { TRANSIENT_STATUSES, boundedSourceFetch, retryDelayForResponse };
