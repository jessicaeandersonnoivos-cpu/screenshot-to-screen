/** Best-effort, per-instance only. No shared/global protection or queues.
 * Bounded map; restarts and other instances reset/bypass this counter.
 */
export class LocalRateLimit {
  private buckets = new Map<string, { count: number; expires: number }>();
  take(key: string, limit: number, now = Date.now()): number {
    for (const [id, bucket] of this.buckets) if (bucket.expires <= now) this.buckets.delete(id);
    const bucket = this.buckets.get(key);
    if (bucket && bucket.count >= limit) return Math.max(1, Math.ceil((bucket.expires - now) / 1000));
    if (!bucket && this.buckets.size >= 2000) return 60; // Fail closed on saturation.
    this.buckets.set(key, { count: (bucket?.count ?? 0) + 1, expires: bucket?.expires ?? now + 60000 });
    return 0;
  }
}
export const paymentRateLimit = new LocalRateLimit();
