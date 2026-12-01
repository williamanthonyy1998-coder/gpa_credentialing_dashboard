import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity, Building2, Landmark, Plus, RefreshCw, Search, Users,
  ArrowUpRight, X
} from 'lucide-react';
import api from '../../api/client';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import CellText from '../../components/common/CellText';

function metricNumber(value) {
  return new Intl.NumberFormat().format(Number(value || 0));
}

export default function ClientsPage() {
  const nav = useNavigate();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
    name: '', slug: '', primaryContactName: '', primaryContactEmail: '', primaryContactPhone: '', internalNotes: ''
  });
  const [saving, setSaving] = useState(false);

  async function load({ quiet = false } = {}) {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const r = await api.get('/clients', { params: { q: q || undefined, pageSize: 50 } });
      setRows(r.data?.data || []);
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load client accounts');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => load(), 250);
    return () => clearTimeout(t);
  }, [q]);

  const metrics = useMemo(() => rows.reduce((acc, row) => {
    acc.clients += 1;
    if (String(row.status || '').toUpperCase() === 'ACTIVE') acc.active += 1;
    acc.members += Number(row._count?.memberships || 0);
    acc.organizations += Number(row._count?.organizations || 0);
    return acc;
  }, { clients: 0, active: 0, members: 0, organizations: 0 }), [rows]);

  async function createClient(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const created = (await api.post('/clients', {
        ...form,
        primaryContactEmail: form.primaryContactEmail || null,
        slug: form.slug || undefined
      })).data;
      setModal(false);
      nav(`/clients/${created.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create client');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page clients-page">
      <PageHeader
        eyebrow="GPA PLATFORM"
        title="Client accounts"
        description="Onboard external client tenants, manage invitations, and track onboarding status."
        breadcrumbs={[{ label: 'Clients' }]}
        actions={(
          <>
            <button type="button" className="secondary clients-refresh-button" onClick={() => load({ quiet: true })} disabled={loading || refreshing}>
              <RefreshCw size={15} className={refreshing ? 'clients-refresh-spin' : ''} />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
            <button type="button" className="primary clients-new-button" onClick={() => setModal(true)}>
              <Plus size={16} /> New client
            </button>
          </>
        )}
      />

      {error && (
        <div className="error banner clients-error" role="alert">
          <span>{error}</span>
          <button type="button" className="clients-error-dismiss" onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button>
        </div>
      )}

      <section className="clients-metrics" aria-label="Client account summary">
        <article className="clients-metric-card">
          <span className="clients-metric-icon blue"><Building2 size={18} /></span>
          <div><span className="clients-metric-label">Client accounts</span><strong>{loading ? '—' : metricNumber(metrics.clients)}</strong><span className="clients-metric-note">Matching your search</span></div>
        </article>
        <article className="clients-metric-card">
          <span className="clients-metric-icon teal"><Activity size={18} /></span>
          <div><span className="clients-metric-label">Active clients</span><strong>{loading ? '—' : metricNumber(metrics.active)}</strong><span className="clients-metric-note">Currently active</span></div>
        </article>
        <article className="clients-metric-card">
          <span className="clients-metric-icon violet"><Users size={18} /></span>
          <div><span className="clients-metric-label">Total members</span><strong>{loading ? '—' : metricNumber(metrics.members)}</strong><span className="clients-metric-note">Across listed clients</span></div>
        </article>
        <article className="clients-metric-card">
          <span className="clients-metric-icon amber"><Landmark size={18} /></span>
          <div><span className="clients-metric-label">Organizations</span><strong>{loading ? '—' : metricNumber(metrics.organizations)}</strong><span className="clients-metric-note">Across listed clients</span></div>
        </article>
      </section>

      <section className="panel table-panel clients-table-panel">
        <div className="clients-panel-heading">
          <div>
            <h2>All client accounts</h2>
            <p>Manage client workspaces and monitor onboarding progress.</p>
          </div>
          <span className="clients-result-count">{loading ? 'Loading records' : `${rows.length} ${rows.length === 1 ? 'record' : 'records'}`}</span>
        </div>
        <div className="table-toolbar clients-table-toolbar">
          <label className="search-box clients-search-box">
            <Search size={17} aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by client name or slug…"
              aria-label="Search client accounts"
            />
            {q && <button type="button" className="clients-clear-search" onClick={() => setQ('')} aria-label="Clear search"><X size={14} /></button>}
          </label>
          <span className="record-count">{loading ? 'Updating…' : `${rows.length} ${rows.length === 1 ? 'client' : 'clients'}`}</span>
        </div>
        <div className="table-scroll table-cards clients-table-scroll">
          <table className="clients-table">
            <colgroup>
              <col className="clients-col-name" />
              <col className="clients-col-slug" />
              <col className="clients-col-status" />
              <col className="clients-col-onboarding" />
              <col className="clients-col-members" />
              <col className="clients-col-orgs" />
            </colgroup>
            <thead>
              <tr>
                <th>Client</th>
                <th>Workspace slug</th>
                <th>Status</th>
                <th>Onboarding</th>
                <th>Members</th>
                <th>Organizations</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="table-empty clients-table-empty"><span className="clients-loading-indicator" />Loading client accounts…</td></tr>
              ) : !rows.length ? (
                <tr>
                  <td colSpan="6" className="table-empty clients-table-empty">
                    <div className="clients-empty-state">
                      <span className="clients-empty-icon"><Building2 size={22} /></span>
                      <strong>{q ? 'No matching client accounts' : 'No client accounts yet'}</strong>
                      <span>{q ? 'Try another client name or workspace slug.' : 'Create your first client account to start onboarding a workspace.'}</span>
                      {!q && <button type="button" className="primary" onClick={() => setModal(true)}><Plus size={15} /> Create client</button>}
                    </div>
                  </td>
                </tr>
              ) : rows.map((row) => (
                <tr key={row.id} className="clients-data-row" onClick={() => nav(`/clients/${row.id}`)}>
                  <td data-label="Client" className="clients-name-cell">
                    <div className="clients-name-cell-inner">
                      <span className="clients-row-avatar"><Building2 size={16} /></span>
                      <span className="clients-name-copy">
                        <CellText strong><Link to={`/clients/${row.id}`} onClick={(e) => e.stopPropagation()}>{row.name}</Link></CellText>
                        <small>Client workspace</small>
                      </span>
                    </div>
                  </td>
                  <td data-label="Workspace slug"><span className="clients-slug">{row.slug || '—'}</span></td>
                  <td data-label="Status"><StatusBadge value={row.status} /></td>
                  <td data-label="Onboarding"><StatusBadge value={row.onboardingStatus} /></td>
                  <td data-label="Members"><span className="clients-count-cell"><Users size={14} />{metricNumber(row._count?.memberships ?? 0)}</span></td>
                  <td data-label="Organizations">
                    <span className="clients-count-cell"><Landmark size={14} />{metricNumber(row._count?.organizations ?? 0)}</span>
                    <ArrowUpRight size={14} className="clients-row-open-icon" aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="clients-table-footnote">
          <span><span className="clients-footnote-dot" /> Client workspace data</span>
          <span>Open a client account to manage its members and organizations.</span>
        </div>
      </section>

      {modal && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal(false)}>
          <form className="record-modal client-create-modal" onSubmit={createClient} aria-labelledby="client-create-title">
            <div className="modal-heading client-create-heading">
              <div>
                <span className="eyebrow">NEW CLIENT</span>
                <h2 id="client-create-title">Create client account</h2>
                <p className="client-create-intro">Set up a workspace for your client and add their primary contact details.</p>
              </div>
              <button type="button" className="icon-button client-create-close" onClick={() => setModal(false)} aria-label="Close dialog"><X size={17} /></button>
            </div>
            <div className="form-grid client-create-grid">
              <label>Client name <span className="client-field-required">Required</span><input required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Northside Specialty Clinic" /></label>
              <label>Slug / code <span className="client-field-optional">Optional</span><input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="Generated from client name" /></label>
              <label>Primary contact <span className="client-field-optional">Optional</span><input value={form.primaryContactName} onChange={(e) => setForm({ ...form, primaryContactName: e.target.value })} placeholder="Full name" /></label>
              <label>Contact email <span className="client-field-optional">Optional</span><input type="email" value={form.primaryContactEmail} onChange={(e) => setForm({ ...form, primaryContactEmail: e.target.value })} placeholder="name@organization.com" /></label>
              <label>Contact phone <span className="client-field-optional">Optional</span><input value={form.primaryContactPhone} onChange={(e) => setForm({ ...form, primaryContactPhone: e.target.value })} placeholder="Phone number" /></label>
              <label className="span-2 client-notes-field">Internal GPA notes <span className="client-field-optional">Private to GPA</span><textarea rows={3} value={form.internalNotes} onChange={(e) => setForm({ ...form, internalNotes: e.target.value })} placeholder="Add internal setup notes or onboarding context…" /></label>
            </div>
            <div className="modal-footer client-create-footer">
              <button type="button" className="secondary" onClick={() => setModal(false)}>Cancel</button>
              <button type="submit" className="primary" disabled={saving}>{saving ? 'Creating…' : 'Create client'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
