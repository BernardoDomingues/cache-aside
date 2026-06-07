const WINDOW = 2000;

class Ring {
  private buf: number[] = [];
  private idx = 0;
  constructor(private cap: number) {}
  push(v: number): void {
    if (this.buf.length < this.cap) {
      this.buf.push(v);
    } else {
      this.buf[this.idx] = v;
      this.idx = (this.idx + 1) % this.cap;
    }
  }
  values(): number[] {
    return this.buf.slice();
  }
  clear(): void {
    this.buf = [];
    this.idx = 0;
  }
}

const rings = new Map<string, Ring>();

export function recordLatency(route: string, ms: number): void {
  let r = rings.get(route);
  if (!r) {
    r = new Ring(WINDOW);
    rings.set(route, r);
  }
  r.push(ms);
}

function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const i = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Math.round(sorted[i] * 100) / 100;
}

export interface RouteLatency {
  count: number;
  p50: number;
  p95: number;
  p99: number;
}

export function latencySnapshot(): Record<string, RouteLatency> {
  const out: Record<string, RouteLatency> = {};
  for (const [route, ring] of rings) {
    const sorted = ring.values().sort((a, b) => a - b);
    out[route] = {
      count: sorted.length,
      p50: pct(sorted, 50),
      p95: pct(sorted, 95),
      p99: pct(sorted, 99),
    };
  }
  return out;
}

export function resetLatency(): void {
  for (const r of rings.values()) r.clear();
}
