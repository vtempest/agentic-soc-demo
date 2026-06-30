'use client';

import { useState } from 'react';

export default function VerdictCard({ verdict, onContain, onCoach }) {
  const [coach, setCoach] = useState('');
  if (!verdict) return null;

  const pct = Math.round((verdict.confidence || 0) * 100);

  return (
    <div className={`panel`}>
      <div className="panel-head">
        <span>Verdict</span>
        <span className="tag">structured output</span>
      </div>
      <div className={`verdict ${verdict.classification}`}>
        <div className="verdict-head">
          <span className={`badge ${verdict.classification}`}>{verdict.classification}</span>
          <span className="conf">
            confidence {pct}%
            <span className="bar"><i style={{ width: `${pct}%` }} /></span>
          </span>
        </div>

        <p className="verdict-summary">{verdict.summary}</p>

        {verdict.evidence?.length > 0 && (
          <>
            <div className="section-label">Evidence</div>
            <ul className="evidence">
              {verdict.evidence.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </>
        )}

        {verdict.recommendedActions?.length > 0 && (
          <>
            <div className="section-label">Recommended actions</div>
            <div className="actions">
              {verdict.recommendedActions.map((a, i) => (
                <div className="action" key={i}>
                  <ArrowIcon />
                  <span>{a}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="verdict-foot">
          <button className="btn primary" onClick={onContain}>
            Authorize containment
          </button>
          <button className="btn" onClick={onContain}>
            Dismiss
          </button>
        </div>

        <div className="coach">
          <ChatIcon />
          <input
            value={coach}
            placeholder='Coach the agent — e.g. "j.reyes travels for sales, treat Lagos as expected"'
            onChange={(ev) => setCoach(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' && coach.trim()) {
                onCoach(coach.trim());
                setCoach('');
              }
            }}
          />
          <button
            onClick={() => {
              if (coach.trim()) {
                onCoach(coach.trim());
                setCoach('');
              }
            }}
          >
            Re-run
          </button>
        </div>
      </div>
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
    </svg>
  );
}
