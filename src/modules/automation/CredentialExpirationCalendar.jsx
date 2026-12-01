import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function dateKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function parseDateKey(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!value) return '—';
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? parseDateKey(value)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { ...options, timeZone: 'UTC' });
}

function monthLabel(date) {
  return date.toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function categoryLabel(category) {
  const labels = {
    LICENSE: 'License',
    MALPRACTICE: 'Malpractice',
    BOARD_CERT: 'Board certification',
    PROFESSIONAL_CERT: 'Professional certification',
    REVALIDATION: 'Revalidation',
    ENROLLMENT_FOLLOWUP: 'Enrollment follow-up',
    OTHER_CREDENTIAL: 'Other credential'
  };
  return labels[category] || String(category || 'Credential').replaceAll('_', ' ').toLowerCase();
}

function getCalendarDays(anchor, view) {
  const date = parseDateKey(anchor);
  if (view === 'week') {
    const mondayOffset = (date.getUTCDay() + 6) % 7;
    const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - mondayOffset));
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(monday);
      day.setUTCDate(monday.getUTCDate() + i);
      return { key: dateKey(day), date: day, inCurrentMonth: true };
    });
  }

  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const leading = (first.getUTCDay() + 6) % 7;
  const total = Math.ceil((leading + lastDay) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const dayNumber = i - leading + 1;
    const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), dayNumber));
    return {
      key: dateKey(day),
      date: day,
      inCurrentMonth: day.getUTCMonth() === date.getUTCMonth()
    };
  });
}

export default function CredentialExpirationCalendar() {
  const nav = useNavigate();
  const [view, setView] = useState('month');
  const [anchor, setAnchor] = useState(() => dateKey(new Date()));
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/automation/calendar', {
        params: {
          view,
          anchor,
          category: category || undefined,
          status: status || undefined
        }
      });
      setData(response.data);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Could not load calendar');
    } finally {
      setLoading(false);
    }
  }, [view, anchor, category, status]);

  useEffect(() => { load(); }, [load]);

  const eventsByDay = useMemo(() => {
    const grouped = new Map();
    for (const event of data?.events || []) {
      const key = String(event.dueDate || '').slice(0, 10);
      if (!key) continue;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(event);
    }
    return grouped;
  }, [data]);

  const calendarDays = useMemo(() => getCalendarDays(anchor, view), [anchor, view]);
  const anchorDate = parseDateKey(anchor);

  function movePeriod(direction) {
    const next = new Date(Date.UTC(anchorDate.getUTCFullYear(), anchorDate.getUTCMonth(), 1));
    if (view === 'week') {
      next.setUTCDate(anchorDate.getUTCDate() + direction * 7);
    } else {
      next.setUTCMonth(next.getUTCMonth() + direction);
    }
    setAnchor(dateKey(next));
  }

  function goToday() {
    setAnchor(dateKey(new Date()));
  }

  const periodLabel = view === 'week'
    ? `${formatDate(calendarDays[0]?.key, { month: 'short', day: 'numeric' })} – ${formatDate(calendarDays[6]?.key, { month: 'short', day: 'numeric', year: 'numeric' })}`
    : monthLabel(anchorDate);

  return (
    <div className="page credential-calendar-page">
      <PageHeader
        title="Credential expiration calendar"
        subtitle="Track credential deadlines, upcoming expirations, and follow-up dates in one place."
      />

      <section className="calendar-toolbar" aria-label="Calendar controls">
        <div className="calendar-view-switch" role="group" aria-label="Calendar view">
          {[
            ['month', 'Month'],
            ['week', 'Week'],
            ['upcoming', 'Upcoming list']
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={view === value ? 'primary' : 'secondary'}
              aria-pressed={view === value}
              onClick={() => setView(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {view !== 'upcoming' && (
          <div className="calendar-period-controls">
            <button type="button" className="secondary" onClick={() => movePeriod(-1)} aria-label="Previous period">Previous</button>
            <strong className="calendar-period-label">{periodLabel}</strong>
            <button type="button" className="secondary" onClick={() => movePeriod(1)} aria-label="Next period">Next</button>
            <button type="button" className="secondary calendar-today-button" onClick={goToday}>Today</button>
          </div>
        )}

        <div className="calendar-filters">
          <select aria-label="Filter by credential type" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All credential types</option>
            {['LICENSE', 'MALPRACTICE', 'BOARD_CERT', 'PROFESSIONAL_CERT', 'REVALIDATION', 'ENROLLMENT_FOLLOWUP', 'OTHER_CREDENTIAL'].map((item) => (
              <option key={item} value={item}>{categoryLabel(item)}</option>
            ))}
          </select>
          <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="upcoming">Upcoming</option>
            <option value="overdue">Overdue</option>
            <option value="alerted">Alerted</option>
          </select>
          <button type="button" className="secondary calendar-refresh" onClick={load} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </section>

      {error && <p className="form-error" role="alert">{error}</p>}

      {data && !loading && (
        <div className="calendar-summary" aria-live="polite">
          <div className="calendar-summary-item"><strong>{data.counts?.total ?? data.events?.length ?? 0}</strong><span>Events</span></div>
          <span className="calendar-summary-separator" />
          <div className="calendar-summary-item calendar-summary-overdue"><strong>{data.counts?.overdue ?? 0}</strong><span>Overdue</span></div>
          <span className="calendar-summary-separator" />
          <div className="calendar-summary-item calendar-summary-upcoming"><strong>{data.counts?.upcoming ?? 0}</strong><span>Upcoming</span></div>
          <span className="calendar-summary-range">
            {formatDate(data.from, { month: 'short', day: 'numeric', year: 'numeric' })} – {formatDate(data.to, { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        </div>
      )}

      {loading && (
        <div className="calendar-loading" role="status">
          <span className="calendar-loading-dot" />
          Loading calendar events…
        </div>
      )}

      {!loading && data && !data.events?.length && (
        <div className="calendar-empty panel">
          <div className="calendar-empty-icon">✓</div>
          <strong>No credential deadlines found</strong>
          <p>There are no matching expiration or follow-up events in this period.</p>
        </div>
      )}

      {!loading && data && !!data.events?.length && view !== 'upcoming' && (
        <section className={`calendar-grid-panel panel ${view === 'week' ? 'calendar-week-view' : ''}`} aria-label={`${view} calendar`}>
          <div className="calendar-weekday-row">
            {WEEKDAYS.map((day) => <div key={day}>{day}</div>)}
          </div>
          <div className="calendar-grid">
            {calendarDays.map(({ key, date, inCurrentMonth }) => {
              const events = eventsByDay.get(key) || [];
              const today = key === dateKey(new Date());
              return (
                <div
                  key={key}
                  className={`calendar-day-cell${inCurrentMonth ? '' : ' is-outside-month'}${today ? ' is-today' : ''}${events.length ? ' has-events' : ''}`}
                >
                  <div className="calendar-day-heading">
                    <span className="calendar-day-number">{date.getUTCDate()}</span>
                    {events.length > 0 && <span className="calendar-day-count">{events.length} {events.length === 1 ? 'event' : 'events'}</span>}
                  </div>
                  <div className="calendar-day-events">
                    {events.slice(0, 3).map((event) => (
                      <button
                        key={`${event.category}-${event.recordId}`}
                        type="button"
                        className={`calendar-event-chip${event.overdue ? ' is-overdue' : ''}`}
                        onClick={() => nav(event.href)}
                        title={`${event.title} · ${event.providerName || 'No provider'}`}
                      >
                        <span className="calendar-event-title">{event.title}</span>
                        <span className="calendar-event-meta">{event.providerName || categoryLabel(event.category)}</span>
                      </button>
                    ))}
                    {events.length > 3 && <span className="calendar-more-events">+{events.length - 3} more</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!loading && data && !!data.events?.length && view === 'upcoming' && (
        <div className="calendar-table-viewport">
          <table className="calendar-upcoming-table">
            <colgroup>
              <col className="calendar-col-due" />
              <col className="calendar-col-title" />
              <col className="calendar-col-provider" />
              <col className="calendar-col-organization" />
              <col className="calendar-col-type" />
              <col className="calendar-col-days" />
              <col className="calendar-col-alert" />
              <col className="calendar-col-assignee" />
              <col className="calendar-col-actions" />
            </colgroup>
            <thead>
              <tr>
                <th>Due date</th>
                <th>Credential / task</th>
                <th>Provider</th>
                <th>Organization</th>
                <th>Type</th>
                <th>Days</th>
                <th>Alert</th>
                <th>Assignee</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.events.map((event) => (
                <tr key={`${event.category}-${event.recordId}-${event.dueDate}`}>
                  <td className="calendar-date-cell">{formatDate(event.dueDate, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                  <td className="calendar-title-cell">
                    <button type="button" className="calendar-title-link" onClick={() => nav(event.href)}>{event.title}</button>
                  </td>
                  <td>{event.providerName || '—'}</td>
                  <td>{event.organizationName || '—'}</td>
                  <td><span className="calendar-type-label">{categoryLabel(event.category)}</span></td>
                  <td><StatusBadge value={event.overdue ? 'OVERDUE' : `${event.daysRemaining}d`} /></td>
                  <td>{event.alertStatus ? <StatusBadge value={event.alertStatus} /> : '—'}</td>
                  <td>{event.assignedToName || 'Unassigned'}</td>
                  <td className="calendar-action-cell">
                    <button type="button" className="secondary calendar-open-button" onClick={() => nav(event.href)}>Open</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
