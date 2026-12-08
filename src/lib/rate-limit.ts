interface RateLimitEntry {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const globalForRateLimit = globalThis as unknown as {
  __rateLimitBuckets?: Map<string, RateLimitEntry>;
};

const buckets =
  globalForRateLimit.__rateLimitBuckets ?? new Map<string, RateLimitEntry>();
globalForRateLimit.__rateLimitBuckets = buckets;

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const cutoff = now - windowMs;
  const entry = buckets.get(key) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });

  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.timestamps.every((ts) => ts <= cutoff)) {
        buckets.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}

export function checkMultiKeyRateLimit(
  keys: string[],
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const cutoff = now - windowMs;
  let retryAfterSeconds = 0;

  for (const key of keys) {
    const entry = buckets.get(key);
    if (!entry) continue;
    const recent = entry.timestamps.filter((ts) => ts > cutoff);
    if (recent.length >= limit) {
      const oldest = recent[0] ?? now;
      retryAfterSeconds = Math.max(
        retryAfterSeconds,
        Math.ceil((oldest + windowMs - now) / 1000)
      );
    }
  }

  if (retryAfterSeconds > 0) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  let minRemaining = limit;
  for (const key of keys) {
    const res = consumeRateLimit(key, limit, windowMs, now);
    minRemaining = Math.min(minRemaining, res.remaining);
  }

  return {
    allowed: true,
    remaining: minRemaining,
    retryAfterSeconds: 0,
  };
}

export function clearRateLimitBuckets() {
  buckets.clear();
}
