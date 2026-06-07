import { useEffect, useState, type ReactElement, type CSSProperties } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import './App.css';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const MAX_POINTS = 60;

interface RouteLatency {
  count: number;
  p50: number;
  p95: number;
  p99: number;
}

interface Snapshot {
  ts: number;
  cacheEnabled: boolean;
  singleFlightEnabled: boolean;
  totals: { cacheHits: number; cacheMisses: number; dbQueries: number; hitRatio: number };
  rates: { hitsPerSec: number; missesPerSec: number; dbQps: number };
  latency: Record<string, RouteLatency>;
}

interface Point {
  t: string;
  dbQps: number;
  hitRatio: number;
  rankingP95: number;
  reportCardP95: number;
}

export default function App(): ReactElement {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [history, setHistory] = useState<Point[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const es = new EventSource(`${API}/metrics/stream`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (ev) => {
      const s = JSON.parse(ev.data) as Snapshot;
      setSnap(s);
      setHistory((h) =>
        [
          ...h,
          {
            t: new Date(s.ts).toLocaleTimeString(),
            dbQps: s.rates.dbQps,
            hitRatio: Math.round(s.totals.hitRatio * 100),
            rankingP95: s.latency.ranking?.p95 ?? 0,
            reportCardP95: s.latency.reportCard?.p95 ?? 0,
          },
        ].slice(-MAX_POINTS),
      );
    };
    return () => es.close();
  }, []);

  async function post(path: string, body?: unknown): Promise<void> {
    await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  // Fire requests from the browser itself to move the panel live (demo aid).
  async function generateLoad(pairs: number): Promise<void> {
    const reqs: Promise<unknown>[] = [];
    for (let i = 0; i < pairs; i++) {
      const course = 1 + Math.floor(Math.random() * 20);
      const student = 1 + Math.floor(Math.random() * 5000);
      reqs.push(fetch(`${API}/courses/${course}/ranking`).catch(() => undefined));
      reqs.push(fetch(`${API}/students/${student}/report-card`).catch(() => undefined));
    }
    await Promise.all(reqs);
  }

  const cacheOn = snap?.cacheEnabled ?? false;
  const sfOn = snap?.singleFlightEnabled ?? false;

  return (
    <div className="app">
      <header>
        <h1>Cache-Aside · Performance Lab</h1>
        <span className={connected ? 'dot on' : 'dot off'} />
        <span className="muted">{connected ? 'connected' : 'disconnected'}</span>
      </header>

      <section className="controls">
        <button
          className={cacheOn ? 'btn green' : 'btn red'}
          onClick={() => post('/cache/config', { cacheEnabled: !cacheOn })}
        >
          Cache: {cacheOn ? 'ON' : 'OFF'}
        </button>
        <button
          className={sfOn ? 'btn green' : 'btn red'}
          onClick={() => post('/cache/config', { singleFlightEnabled: !sfOn })}
        >
          Single-flight: {sfOn ? 'ON' : 'OFF'}
        </button>
        <button className="btn" onClick={() => post('/cache/reset')}>
          Reset metrics
        </button>
        <button className="btn" onClick={() => post('/cache/flush')}>
          Flush cache
        </button>
        <span className="sep" />
        <button className="btn blue" onClick={() => generateLoad(50)}>
          Generate load (100 req)
        </button>
      </section>

      <section className="cards">
        <Card label="Hit ratio" value={`${Math.round((snap?.totals.hitRatio ?? 0) * 100)}%`} big />
        <Card label="DB QPS" value={fmt(snap?.rates.dbQps)} />
        <Card label="Hits/s" value={fmt(snap?.rates.hitsPerSec)} />
        <Card label="Misses/s" value={fmt(snap?.rates.missesPerSec)} />
        <Card label="DB queries (total)" value={fmt(snap?.totals.dbQueries)} />
        <Card
          label="Hits / Misses"
          value={`${fmt(snap?.totals.cacheHits)} / ${fmt(snap?.totals.cacheMisses)}`}
        />
      </section>

      <section className="latency">
        <LatencyCard title="Ranking (course)" l={snap?.latency.ranking} />
        <LatencyCard title="Report card (student)" l={snap?.latency.reportCard} />
      </section>

      <section className="charts">
        <ChartBox title="DB QPS (DB queries/s)">
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#22304a" />
            <XAxis dataKey="t" hide />
            <YAxis stroke="#7d8aa3" width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Line type="monotone" dataKey="dbQps" stroke="#ef4444" dot={false} isAnimationActive={false} />
          </LineChart>
        </ChartBox>

        <ChartBox title="Hit ratio (%)">
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#22304a" />
            <XAxis dataKey="t" hide />
            <YAxis domain={[0, 100]} stroke="#7d8aa3" width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Line type="monotone" dataKey="hitRatio" stroke="#22c55e" dot={false} isAnimationActive={false} />
          </LineChart>
        </ChartBox>

        <ChartBox title="Server-side p95 latency (ms)">
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#22304a" />
            <XAxis dataKey="t" hide />
            <YAxis stroke="#7d8aa3" width={40} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            <Line type="monotone" dataKey="rankingP95" name="ranking" stroke="#60a5fa" dot={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="reportCardP95" name="report card" stroke="#f59e0b" dot={false} isAnimationActive={false} />
          </LineChart>
        </ChartBox>
      </section>
    </div>
  );
}

const tooltipStyle: CSSProperties = {
  background: '#0f1729',
  border: '1px solid #22304a',
  borderRadius: 8,
};

function fmt(v?: number): string {
  return v === undefined ? '—' : String(v);
}

function Card({ label, value, big }: { label: string; value: string; big?: boolean }): ReactElement {
  return (
    <div className={`card${big ? ' card-big' : ''}`}>
      <div className="card-value">{value}</div>
      <div className="card-label">{label}</div>
    </div>
  );
}

function LatencyCard({ title, l }: { title: string; l?: RouteLatency }): ReactElement {
  return (
    <div className="lat">
      <div className="lat-title">{title}</div>
      <div className="lat-row">
        <span>p50</span>
        <b>{l ? `${l.p50} ms` : '—'}</b>
      </div>
      <div className="lat-row">
        <span>p95</span>
        <b>{l ? `${l.p95} ms` : '—'}</b>
      </div>
      <div className="lat-row">
        <span>p99</span>
        <b>{l ? `${l.p99} ms` : '—'}</b>
      </div>
      <div className="lat-foot">{l ? `${l.count} samples` : 'no data'}</div>
    </div>
  );
}

function ChartBox({ title, children }: { title: string; children: ReactElement }): ReactElement {
  return (
    <div className="chart">
      <div className="chart-title">{title}</div>
      <ResponsiveContainer width="100%" height={180}>
        {children}
      </ResponsiveContainer>
    </div>
  );
}
