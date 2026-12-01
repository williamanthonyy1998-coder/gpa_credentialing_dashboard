import React, { useEffect, useState } from 'react';
import api from '../../api/client';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';

function getAuditTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { date: '—', time: '—', full: 'Unknown date' };
  return {
    date: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    time: date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    full: date.toLocaleString()
  };
}

export default function AuditPage({ organizationId }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/audit', { params: organizationId ? { organizationId } : {} })
      .then(r => {
        if (active) setRows(Array.isArray(r.data) ? r.data : []);
      })
      .catch(e => {
        if (active) setError(e.response?.data?.error || 'Could not load audit history');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [organizationId]);

  return (
    <div className={organizationId ? 'page org-record-page audit-page' : 'page audit-page'}>
      <PageHeader
        eyebrow="GOVERNANCE"
        title="Audit Log"
        description="Review recorded create, update, and delete events for operational traceability."
        breadcrumbs={organizationId
          ? [
            { label: 'Directory', to: '/organizations' },
            { label: 'Organization', to: `/organizations/${organizationId}/overview` },
            { label: 'Activity & Audit' }
          ]
          : [
            { label: 'Workspace', to: '/' },
            { label: 'Audit Log' }
          ]}
        back={organizationId
          ? { label: 'Back to Organization', fallbackHref: `/organizations/${organizationId}/overview`, autoLabel: true }
          : { label: 'Back', fallbackHref: null, autoLabel: true, hideIfNoTarget: true, listKey: 'audit' }}
        embedded={Boolean(organizationId)}
      />

      {error && <div className="error banner audit-error" role="alert">{error}</div>}

      <section className="panel table-panel audit-panel">
        <div className="audit-table-heading">
          <div>
            <h2>Activity history</h2>
            <p>Recorded events for operational traceability.</p>
          </div>
          <span className="audit-count">
            {loading ? 'Loading…' : `${rows.length} ${rows.length === 1 ? 'event' : 'events'}`}
          </span>
        </div>

        <div className="audit-table-wrap" role="region" aria-label="Audit event history" tabIndex="0">
          <table className="audit-table">
            <colgroup>
              <col className="audit-col-time" />
              <col className="audit-col-actor" />
              <col className="audit-col-action" />
              <col className="audit-col-type" />
              <col className="audit-col-id" />
              <col className="audit-col-ip" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Actor</th>
                <th scope="col">Action</th>
                <th scope="col">Record type</th>
                <th scope="col">Record ID</th>
                <th scope="col">Source IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="audit-empty">Loading audit events…</td></tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan="6" className="audit-empty">
                    <strong>No audit events yet</strong>
                    <span>Create, update, and delete actions will appear here.</span>
                  </td>
                </tr>
              ) : rows.map(r => {
                const actor = r.actor?.name || r.actor?.email || 'System / unavailable';
                const timestamp = getAuditTimestamp(r.createdAt);
                return (
                  <tr key={r.id}>
                    <td>
                      <span className="audit-time" title={timestamp.full}>
                        <strong>{timestamp.date}</strong>
                        <small>{timestamp.time}</small>
                      </span>
                    </td>
                    <td><span className="audit-actor" title={actor}>{actor}</span></td>
                    <td><span className="audit-action"><StatusBadge value={r.action} /></span></td>
                    <td><span className="audit-type" title={r.entityType || '—'}>{r.entityType || '—'}</span></td>
                    <td><span className="audit-id" title={r.entityId || '—'}>{r.entityId || '—'}</span></td>
                    <td><span className="audit-ip" title={r.ipAddress || '—'}>{r.ipAddress || '—'}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
