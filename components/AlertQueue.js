'use client';

export default function AlertQueue({ alerts, selectedId, resolvedIds, running, onSelect }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <span>Alert queue</span>
        <span className="tag">{alerts.length} open</span>
      </div>
      <div className="queue">
        {alerts.map((a) => {
          const isActive = a.id === selectedId;
          const isResolved = resolvedIds.includes(a.id);
          return (
            <button
              key={a.id}
              className={[
                'alert',
                isActive ? 'active' : '',
                isResolved ? 'resolved' : '',
              ].join(' ').trim()}
              onClick={() => onSelect(a)}
              disabled={running && !isActive}
            >
              <div className="alert-row">
                <span className={`sev ${a.severity}`} />
                <span className="alert-title">{a.title}</span>
              </div>
              <div className="alert-meta">
                {a.source} · {a.user}
                {isActive && running ? ' · investigating…' : ''}
                {isResolved ? ' · resolved' : ''}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
