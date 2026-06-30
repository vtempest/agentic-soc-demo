'use client';

import { useRef, useState } from 'react';
import { SEED_ALERTS, SEVERITY_RANK } from '@/lib/alerts';
import AlertQueue from '@/components/AlertQueue';
import TracePanel from '@/components/TracePanel';
import VerdictCard from '@/components/VerdictCard';

const ALERTS = [...SEED_ALERTS].sort(
  (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
);

export default function Dashboard() {
  const [selected, setSelected] = useState(null);
  const [trace, setTrace] = useState([]);
  const [status, setStatus] = useState(null);
  const [verdict, setVerdict] = useState(null);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState('mock');
  const [resolvedIds, setResolvedIds] = useState([]);
  const [lastDuration, setLastDuration] = useState(null);
  const abortRef = useRef(null);

  async function investigate(alert, coaching) {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSelected(alert);
    setTrace([]);
    setStatus(null);
    setVerdict(null);
    setRunning(true);
    const startedAt = Date.now();

    try {
      const res = await fetch('/api/investigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alert, coaching }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error(`Request failed (${res.status})`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n')) >= 0) {
          const lineStr = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!lineStr) continue;
          let evt;
          try {
            evt = JSON.parse(lineStr);
          } catch {
            continue;
          }
          handleEvent(evt, alert, startedAt);
        }
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setTrace((t) => [...t, { type: 'reasoning', text: `Investigation error: ${err.message}` }]);
      }
    } finally {
      if (abortRef.current === controller) {
        setRunning(false);
      }
    }
  }

  function handleEvent(evt, alert, startedAt) {
    switch (evt.type) {
      case 'meta':
        setMode(evt.mode);
        break;
      case 'status':
        setStatus({ step: evt.step, of: evt.of, label: evt.label });
        break;
      case 'reasoning':
      case 'tool-call':
      case 'tool-result':
        setTrace((t) => [...t, evt]);
        break;
      case 'verdict':
        setVerdict(evt.verdict);
        setResolvedIds((ids) => (ids.includes(alert.id) ? ids : [...ids, alert.id]));
        setLastDuration(((Date.now() - startedAt) / 1000).toFixed(1));
        break;
      case 'error':
        setTrace((t) => [...t, { type: 'reasoning', text: `Error: ${evt.message}` }]);
        break;
      default:
        break;
    }
  }

  const openCount = ALERTS.length - resolvedIds.length;
  const autoResolvedPct = ALERTS.length
    ? Math.round((resolvedIds.length / ALERTS.length) * 100)
    : 0;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="#cfe2ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l7 3v5c0 4.4-3 8.3-7 9-4-0.7-7-4.6-7-9V6l7-3Z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        </div>
        <div className="brand">
          <b>Sentinel</b>
          <span>AI SOC analyst</span>
        </div>
        <div className="status-pill">
          <span className={`dot ${mode === 'mock' ? 'mock' : ''}`} />
          {mode === 'mock' ? 'agent online · mock mode' : 'agent online · live'}
        </div>
      </header>

      <section className="stats">
        <div className="stat">
          <div className="k">In queue</div>
          <div className="v">{openCount}</div>
        </div>
        <div className="stat">
          <div className="k">Auto-resolved</div>
          <div className="v">{autoResolvedPct}%</div>
        </div>
        <div className="stat">
          <div className="k">Last time to verdict</div>
          <div className="v mono">{lastDuration ? `${lastDuration}s` : '—'}</div>
        </div>
        <div className="stat">
          <div className="k">Tools available</div>
          <div className="v">5</div>
        </div>
      </section>

      <div className="grid">
        <AlertQueue
          alerts={ALERTS}
          selectedId={selected?.id}
          resolvedIds={resolvedIds}
          running={running}
          onSelect={(a) => investigate(a)}
        />

        <div className="right">
          <TracePanel trace={trace} running={running} status={status} mode={mode} />
          <VerdictCard
            verdict={verdict}
            onContain={() => selected && investigate(selected)}
            onCoach={(text) => selected && investigate(selected, text)}
          />
        </div>
      </div>

      <p className="footnote">
        Investigations run through the Vercel AI SDK tool-calling loop
        (<code>streamText</code> + <code>stopWhen: stepCountIs(8)</code>). Without
        an <code>OPENROUTER_API_KEY</code> the app runs scripted mock investigations;
        set the key in <code>.env.local</code> to drive the same UI with a live model.
      </p>
    </div>
  );
}
