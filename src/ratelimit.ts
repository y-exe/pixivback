// 同一IPあたりの簡易レート制限 (固定窓・メモリ内)。単一プロセス前提の実装
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

export interface RateResult {
  ok: boolean;
  /** 超過時に現在の窓が開くまでの秒数 (Retry-After 用) */
  retryAfter: number;
}

/** key ごとに windowMs の窓で limit 回まで許可する */
export function rateLimit(key: string, limit: number, windowMs: number): RateResult {
  const now = Date.now();
  // 期限切れエントリを掃除してMapの無限成長を防ぐ
  if (buckets.size > 8192 || now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  b.count++;
  if (b.count > limit) return { ok: false, retryAfter: Math.ceil((b.resetAt - now) / 1000) };
  return { ok: true, retryAfter: 0 };
}
