'use client';

function summarize(output) {
  if (output == null) return 'no data';
  if (Array.isArray(output)) return `${output.length} item(s)`;
  if (typeof output === 'object') {
    const parts = [];
    for (const [k, v] of Object.entries(output)) {
      if (v == null) continue;
      if (Array.isArray(v)) parts.push(`${k}: ${v.length}`);
      else if (typeof v === 'object') parts.push(`${k}: {…}`);
      else parts.push(`${k}: ${v}`);
      if (parts.length >= 4) break;
    }
    return parts.join(' · ');
  }
  return String(output);
}

export default function TracePanel({ trace, running, status, mode }) {
  const hasContent = trace.length > 0 || running;

  return (
    <div className="panel">
      <div className="panel-head">
        <span>Investigation trace</span>
        <span className="tag">
          glass box{status?.step ? ` · step ${status.step} / ${status.of}` : ''}
        </span>
      </div>
      <div className="trace">
        {!hasContent && (
          <div className="empty">
            <div className="big">Select an alert to investigate</div>
            <div>
              The agent will gather evidence across your tools and stream every
              step here{mode === 'mock' ? ' (mock mode)' : ''}.
            </div>
          </div>
        )}

        {hasContent && (
          <div className="spine">
            {trace.map((e, i) => {
              const isLast = i === trace.length - 1;
              if (e.type === 'reasoning') {
                return (
                  <div key={i} className={`node reasoning ${isLast && running ? 'active' : ''}`}>
                    <div className="label">reasoning</div>
                    <div className="reasoning-text">{e.text}</div>
                  </div>
                );
              }
              if (e.type === 'tool-call') {
                return (
                  <div key={i} className="node tool">
                    <div className="label">tool call</div>
                    <span className="chip">
                      <ToolIcon />
                      {e.tool}({fmtArgs(e.input)})
                    </span>
                  </div>
                );
              }
              if (e.type === 'tool-result') {
                return (
                  <div key={i} className="node result">
                    <div className="label">result</div>
                    <div className="result-text">↳ {summarize(e.output)}</div>
                  </div>
                );
              }
              return null;
            })}

            {running && (
              <div className="node">
                <span className="thinking">
                  <span className="spinner" />
                  {status?.label || 'investigating'}…
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function fmtArgs(input) {
  if (!input || typeof input !== 'object') return '';
  return Object.values(input)
    .map((v) => (typeof v === 'string' ? v : JSON.stringify(v)))
    .join(', ');
}

function ToolIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2-2 2.6-2.6Z" />
    </svg>
  );
}
