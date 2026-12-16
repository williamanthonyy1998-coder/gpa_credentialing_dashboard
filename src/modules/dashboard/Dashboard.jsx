import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlertTriangle, Cake, CalendarClock, CheckCircle2, ClipboardCheck,
  Gift, Landmark, MapPin, ShieldCheck, Stethoscope, UserCheck, UserMinus, Users
} from 'lucide-react';
import api, { getActiveTenantId, isPlatformAccessEnabled } from '../../api/client';
import StatCard from '../../components/common/StatCard';
import { fmt, todayLabel } from '../../utils/format';
import { readStoredJson } from '../../utils/storage';

function SectionHead({ title, supporting, action }) {
  return (
    <div className="dash-section-head">
      <div className="dash-section-copy">
        <h3>{title}</h3>
        {supporting ? <p>{supporting}</p> : null}
      </div>
      {action || null}
    </div>
  );
}

function MetricSkeletonRow({ count = 4 }) {
  return (
    <div className="metric-grid dash-kpi" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="metric-card dash-skeleton-card">
          <div className="dash-skel dash-skel-icon" />
          <div className="dash-skel dash-skel-label" />
          <div className="dash-skel dash-skel-value" />
        </div>
      ))}
    </div>
  );
}

function OccasionPanel({ title, icon: Icon, todayItems, upcomingItems, emptyToday, emptyUpcoming, renderItem }) {
  return (
    <section className="dash-occasion-panel panel">
      <div className="panel-heading dash-occasion-heading">
        <div className="dash-occasion-title">
          <span className="dash-occasion-icon" aria-hidden="true"><Icon size={18} /></span>
          <h2>{title}</h2>
        </div>
      </div>
      <div className="dash-occasion-body">
        <div className="dash-occasion-group">
          <div className="dash-occasion-caption">Today</div>
          {todayItems.length ? (
            <ul className="dash-occasion-list">{todayItems.map(renderItem)}</ul>
          ) : (
            <div className="empty dash-occasion-empty">
              <b>{emptyToday}</b>
            </div>
          )}
        </div>
        <div className="dash-occasion-group">
          <div className="dash-occasion-caption">Upcoming</div>
          {upcomingItems.length ? (
            <ul className="dash-occasion-list scroll-region">{upcomingItems.map(renderItem)}</ul>
          ) : (
            <div className="empty dash-occasion-empty">
              <b>{emptyUpcoming}</b>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function metricValue(loading, error, value) {
  if (loading) return '—';
  if (error && value == null) return '—';
  return value ?? 0;
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tenantId, setTenantId] = useState(() => getActiveTenantId());
  const user = readStoredJson('credentialing_user', {});
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const isAdminGlobal = user?.role === 'ADMIN' && isPlatformAccessEnabled();

  async function load(activeTenantId = getActiveTenantId()) {
    if (!activeTenantId && !(user?.role === 'ADMIN' && isPlatformAccessEnabled())) {
      setData(null);
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      setData((await api.get('/dashboard')).data);
    } catch (e) {
      setError(e.response?.data?.error || 'Unable to load dashboard.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const onTenant = () => {
      const next = getActiveTenantId();
      setTenantId(next);
      load(next);
    };
    window.addEventListener('credentialing:tenant-changed', onTenant);
    load(tenantId);
    return () => window.removeEventListener('credentialing:tenant-changed', onTenant);
  }, []);

  const m = data?.metrics || {};
  const v = (n) => metricValue(loading, error, n);
  const needsTenant = !tenantId && !isAdminGlobal;
  const metricsUnavailable = Boolean(error) && !data;

  const birthdaysToday = data?.birthdaysToday
    || (Array.isArray(data?.birthdays) ? data.birthdays : []);
  const birthdaysUpcoming = data?.birthdaysUpcoming || [];
  const anniversariesToday = data?.anniversariesToday
    || (Array.isArray(data?.anniversaries) ? data.anniversaries : []);
  const anniversariesUpcoming = data?.anniversariesUpcoming || [];

  const workspaceCards = [
    {
      key: 'payers',
      label: 'Payers',
      value: v(m.payers),
      icon: ShieldCheck,
      to: '/payers',
      tone: 'blue',
      hint: 'payer directory',
      show: true
    },
    {
      key: 'employees',
      label: 'Employees',
      value: v(m.employees),
      icon: Users,
      to: '/employees',
      tone: 'navy',
      hint: 'active accounts',
      show: true
    },
    {
      key: 'onLeave',
      label: 'On Leave Today',
      value: v(m.onLeaveToday),
      icon: UserMinus,
      to: '/employees?tab=leave',
      tone: 'warning',
      hint: 'approved leave',
      show: m.onLeaveToday != null || loading || metricsUnavailable
    },
    {
      key: 'checkedIn',
      label: 'Checked In Today',
      value: v(m.checkedInToday),
      icon: UserCheck,
      to: '/employees?tab=attendance',
      tone: 'blue',
      hint: 'open attendance',
      show: m.checkedInToday != null || loading || metricsUnavailable
    }
  ].filter((card) => card.show);

  return (
    <div className="page dash-page">
      {needsTenant && (
        <div className="error banner" role="status">
          Select a client account in the top bar to load this dashboard.
        </div>
      )}
      {error && <div className="error banner" role="alert">{error}</div>}

      <section className="dash-hero">
        <div className="dash-hero-left">
          <div className="dash-kicker">
            {isAdminGlobal ? 'ADMIN DASHBOARD AT A GLANCE' : 'YOUR WORKSPACE AT A GLANCE'}
          </div>
          <p className="dash-greeting">{greet}</p>
          <h1>See what needs your <span>attention.</span></h1>
          <p>
            {isAdminGlobal
              ? 'Live platform metrics across practices, credentialing, enrollments, and operations—select any KPI to open the matching workspace.'
              : 'Your practices, facilities, provider network, and enrollment work in one place.'}
          </p>
          <div className="dash-hero-links">
            <NavLink to="/practices" className="ghost-link">Directory</NavLink>
            <NavLink to="/enrollments" className="ghost-link">Credentialing</NavLink>
          </div>
          <div className="muted dash-hero-meta">{todayLabel()} · {user.name || 'Workspace user'}</div>
        </div>
        <div className="dash-hero-right">
          <div className="dash-kicker light">CONTINUE YOUR WORK</div>
          <h2>Continue your work</h2>
          <p>Jump back into directory records or open enrollments that need follow-up.</p>
          <NavLink to="/practices" className="primary">View Directory</NavLink>
          <NavLink to="/enrollments" className="dash-sublink">View Enrollments</NavLink>
        </div>
      </section>

      <SectionHead
        title="Directory"
        supporting="Your practices, facilities and provider network."
        action={<NavLink to="/practices" className="text-link">View practices →</NavLink>}
      />
      {loading && !data ? (
        <MetricSkeletonRow count={4} />
      ) : (
        <div className="metric-grid dash-kpi">
          <StatCard
            category
            label="Practices"
            value={v(m.practices)}
            icon={Landmark}
            to="/practices"
            tone="navy"
            active={loading || metricsUnavailable ? undefined : m.activePractices}
            inactive={loading || metricsUnavailable ? undefined : m.inactivePractices}
            hint={metricsUnavailable ? 'unavailable' : undefined}
          />
          <StatCard
            category
            label="Facilities"
            value={v(m.facilities)}
            icon={MapPin}
            to="/facilities"
            tone="green"
            active={loading || metricsUnavailable ? undefined : m.activeFacilities}
            inactive={loading || metricsUnavailable ? undefined : m.inactiveFacilities}
            hint={metricsUnavailable ? 'unavailable' : undefined}
          />
          <StatCard
            category
            label="Providers"
            value={v(m.providers)}
            icon={Stethoscope}
            to="/providers"
            tone="blue"
            active={loading || metricsUnavailable ? undefined : m.activeProviders}
            inactive={loading || metricsUnavailable ? undefined : m.inactiveProviders}
            hint={metricsUnavailable ? 'unavailable' : undefined}
          />
          <StatCard
            category
            label="Individual Practitioners"
            value={v(m.individualPractitioners ?? m.activeProviders)}
            icon={UserCheck}
            to="/providers"
            tone="green"
            hint={metricsUnavailable ? 'unavailable' : 'active practitioners'}
          />
        </div>
      )}

      <SectionHead
        title="Credentialing"
        supporting="Enrollment progress and work needing attention."
        action={<NavLink to="/enrollments" className="text-link">View enrollments →</NavLink>}
      />
      {loading && !data ? (
        <MetricSkeletonRow count={4} />
      ) : (
        <div className="metric-grid dash-kpi">
          <StatCard
            category
            label="Open Enrollments"
            value={v(m.pendingEnrollments)}
            icon={ClipboardCheck}
            to="/enrollments"
            tone="navy"
            status="In progress"
            hint={metricsUnavailable ? 'unavailable' : 'not finalized'}
          />
          <StatCard
            category
            label="Overdue Follow-ups"
            value={v(m.overdueFollowUps)}
            icon={CalendarClock}
            to="/enrollments?overdue=1"
            tone="danger"
            status="Needs follow-up"
            hint={metricsUnavailable ? 'unavailable' : 'past due'}
          />
          <StatCard
            category
            label="Action Required"
            value={v(m.actionRequired)}
            icon={AlertTriangle}
            to="/enrollments?status=ADDITIONAL_INFORMATION_NEEDED"
            tone="warning"
            status="Attention"
            hint={metricsUnavailable ? 'unavailable' : 'info needed'}
          />
          <StatCard
            category
            label="Approved Today"
            value={v(m.approvedToday)}
            icon={CheckCircle2}
            to="/enrollments?status=APPROVED"
            tone="green"
            status="Finalized"
            hint={metricsUnavailable ? 'unavailable' : 'approved today'}
          />
        </div>
      )}

      <SectionHead
        title="Workspace"
        supporting="Payers and people supporting your operations."
      />
      {loading && !data ? (
        <MetricSkeletonRow count={Math.max(workspaceCards.length, 2)} />
      ) : (
        <div className={`metric-grid dash-kpi dash-kpi-workspace${workspaceCards.length < 4 ? ` cols-${workspaceCards.length}` : ''}`}>
          {workspaceCards.map((card) => (
            <StatCard
              key={card.key}
              category
              label={card.label}
              value={card.value}
              icon={card.icon}
              to={card.to}
              tone={card.tone}
              hint={metricsUnavailable ? 'unavailable' : card.hint}
            />
          ))}
        </div>
      )}

      <SectionHead
        title="People & milestones"
        supporting="Today and upcoming birthdays and anniversaries."
      />
      <div className="dash-occasion-grid">
        <OccasionPanel
          title="Birthdays"
          icon={Cake}
          todayItems={loading ? [] : birthdaysToday}
          upcomingItems={loading ? [] : birthdaysUpcoming}
          emptyToday={loading ? 'Loading…' : (error ? 'Birthdays unavailable' : 'No birthdays today')}
          emptyUpcoming={loading ? 'Loading…' : (error ? 'Birthdays unavailable' : 'No upcoming birthdays in the next 30 days')}
          renderItem={(p) => (
            <li key={p.id} className="dash-occasion-item">
              <NavLink to={`/providers?q=${encodeURIComponent(p.name || '')}`} className="dash-occasion-link">
                <div className="dash-occasion-main">
                  <b>{p.name}</b>
                  {p.age != null ? <span>Turning {p.age}</span> : <span>Provider</span>}
                </div>
                <time className="dash-occasion-date">{fmt(p.date || p.dateOfBirth)}</time>
              </NavLink>
            </li>
          )}
        />
        <OccasionPanel
          title="Anniversaries"
          icon={Gift}
          todayItems={loading ? [] : anniversariesToday}
          upcomingItems={loading ? [] : anniversariesUpcoming}
          emptyToday={loading ? 'Loading…' : (error ? 'Anniversaries unavailable' : 'No anniversaries today')}
          emptyUpcoming={loading ? 'Loading…' : (error ? 'Anniversaries unavailable' : 'No upcoming anniversaries in the next 30 days')}
          renderItem={(o) => (
            <li key={o.id} className="dash-occasion-item">
              <NavLink to="/practices" className="dash-occasion-link">
                <div className="dash-occasion-main">
                  <b>{o.name}</b>
                  {o.years != null ? <span>{o.years} year{o.years === 1 ? '' : 's'}</span> : <span>Anniversary</span>}
                </div>
                <time className="dash-occasion-date">{fmt(o.date || o.establishedAt)}</time>
              </NavLink>
            </li>
          )}
        />
      </div>
    </div>
  );
}
