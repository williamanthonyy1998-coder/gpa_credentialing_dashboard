import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, Ban, CheckCircle2, Clock3, Download, FileText, FolderOpen, Landmark, Pencil, Plus, Power, Search, Trash2, Upload, X } from 'lucide-react';
import api from '../../api/client';
import { config } from '../../config/resources';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import IconButton, { RowActions } from '../../components/common/IconButton';
import CellText from '../../components/common/CellText';
import DirectorySelect from '../../components/directory/DirectorySelect';
import { fmt, nested } from '../../utils/format';
import { currentListPath, LIST_KEYS, saveListReturn } from '../../navigation/listReturn';

const PROFILE_TYPES = new Set(['practices', 'facilities', 'providers']);
const WORKSPACE_TYPES = new Set(['organizations']);

function listBreadcrumbs(type, scopedId, orgName) {
  if (scopedId) {
    return [
      { label: 'Directory', to: '/practices' },
      { label: orgName || 'Organization', to: `/organizations/${scopedId}/overview` },
      { label: config[type]?.title || type }
    ];
  }
  return [
    { label: 'Directory', to: '/practices' },
    { label: config[type]?.title || type }
  ];
}

export default function RecordPage({ type, scopedId, orgName }) {
  const cfg = config[type];
  const nav = useNavigate();
  const isPracticeDirectory = type === 'practices' && !scopedId;
  const [searchParams, setSearchParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [refs, setRefs] = useState({});
  const [q, setQ] = useState(() => searchParams.get('q') || '');
  const [specialtyId, setSpecialtyId] = useState(() => searchParams.get('specialtyId') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirValues, setDirValues] = useState({});

  // Keep list query in the URL so refresh / back restore works.
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (q) next.set('q', q);
    else next.delete('q');
    const nextStr = next.toString();
    if (nextStr !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [q]);

  useEffect(() => {
    const path = currentListPath(window.location.pathname, q ? `?q=${encodeURIComponent(q)}` : '');
    if (LIST_KEYS[type]) saveListReturn(LIST_KEYS[type], path);
  }, [type, q, scopedId]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [r, ...related] = await Promise.all([
        api.get(`/${cfg.resource}`, {
          params: {
            q,
            limit: 100,
            ...(scopedId ? { organizationId: scopedId } : {}),
            ...(type === 'providers' && specialtyId ? { specialtyId } : {})
          }
        }),
        ...cfg.fields.filter(f => f[2] === 'relation').map(f =>
          api.get(`/${f[3]}`, { params: { limit: 100, ...(scopedId ? { organizationId: scopedId } : {}) } })
        )
      ]);
      setRows(r.data);
      const names = cfg.fields.filter(f => f[2] === 'relation');
      setRefs(Object.fromEntries(names.map((f, i) => [f[3], related[i].data])));
    } catch (e) {
      setError(e.response?.data?.error || `Could not load ${cfg.title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [q, type, scopedId, specialtyId]);

  function start(row = null) {
    setEditing(row);
    const initial = {};
    (cfg.fields || []).filter(f => f[2] === 'directory').forEach(f => {
      initial[f[0]] = row?.[f[0]] || '';
    });
    setDirValues(initial);
    setModal(true);
  }

  // Deep-link: /providers?edit=<id> opens the edit modal (e.g. from facility affiliations).
  useEffect(() => {
    const editId = searchParams.get('edit');
    if (!editId || loading || !rows.length) return;
    const row = rows.find(r => r.id === editId);
    if (!row) return;
    start(row);
    const next = new URLSearchParams(searchParams);
    next.delete('edit');
    setSearchParams(next, { replace: true });
  }, [rows, loading, searchParams]);

  function openRecord(row) {
    const returnTo = currentListPath(window.location.pathname, window.location.search);
    if (LIST_KEYS[type]) saveListReturn(LIST_KEYS[type], returnTo);

    if (WORKSPACE_TYPES.has(type)) {
      nav(`/organizations/${row.id}/overview`, { state: { returnTo, organizationId: row.id } });
      return;
    }
    if (type === 'practices') {
      nav(`/practices/${row.id}/profile`, {
        state: {
          returnTo,
          listKey: 'practices',
          practiceId: row.id,
          organizationId: row.organizationId || scopedId || undefined
        }
      });
      return;
    }
    if (type === 'facilities') {
      nav(`/facilities/${row.id}/profile`, {
        state: {
          returnTo,
          listKey: 'facilities',
          facilityId: row.id,
          practiceId: row.practiceId || undefined,
          organizationId: row.organizationId || scopedId || undefined
        }
      });
      return;
    }
    if (type === 'providers') {
      nav(`/providers/${row.id}/profile`, {
        state: {
          returnTo,
          listKey: 'providers',
          providerId: row.id
        }
      });
      return;
    }
    start(row);
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const fd = new FormData(e.currentTarget);
    const body = {};
    cfg.fields.forEach(f => {
      let v = f[2] === 'directory' ? (dirValues[f[0]] ?? fd.get(f[0])) : fd.get(f[0]);
      if (v !== null && v !== '' && v !== undefined) {
        if (f[2] === 'date') v = new Date(`${v}T12:00:00`).toISOString();
        body[f[0]] = v;
      } else if (f[2] === 'directory' && editing) {
        body[f[0]] = null;
      }
    });
    if (scopedId && ['practices', 'facilities', 'enrollments', 'documents'].includes(type)) {
      body.organizationId = scopedId;
    }
    try {
      if (editing) {
        await api.patch(`/${cfg.resource}/${editing.id}`, body);
      } else {
        const created = (await api.post(`/${cfg.resource}`, body)).data;
        if (scopedId && type === 'providers') {
          await api.post('/providerOrganizations', {
            providerId: created.id,
            organizationId: scopedId,
            status: 'ACTIVE',
            effectiveAt: new Date().toISOString()
          });
        }
        if (PROFILE_TYPES.has(type) && created?.id) {
          const returnTo = currentListPath(window.location.pathname, window.location.search);
          nav(`/${type}/${created.id}/profile`, { state: { returnTo, listKey: type } });
          return;
        }
      }
      setModal(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.details?.map(x => x.message).join(', ') || 'Could not save record.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(row) {
    if (!confirm(`Delete this ${cfg.singular.toLowerCase()}? This may be blocked if related records depend on it.`)) return;
    try {
      await api.delete(`/${cfg.resource}/${row.id}`);
      await load();
    } catch (e) {
      setError(e.response?.data?.error || 'Delete failed.');
    }
  }

  async function uploadFile(row, file) {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    try {
      await api.post(`/documents/${row.id}/file`, body, { headers: { 'Content-Type': 'multipart/form-data' } });
      await load();
    } catch (e) {
      setError(e.response?.data?.error || 'File upload failed.');
    }
  }

  async function downloadFile(row) {
    try {
      const r = await api.get(`/documents/${row.id}/file`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = row.originalName || row.title || 'document';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.response?.data?.error || 'File download failed.');
    }
  }

  async function toggleStatus(row) {
    const next = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.patch(`/${cfg.resource}/${row.id}`, { status: next });
      await load();
    } catch (e) {
      setError(e.response?.data?.error || 'Could not update status.');
    }
  }

  // Top-level listings: Back only when a real previous page / return context exists.
  // Nested org sections: fall back to organization overview — never Dashboard.
  const back = scopedId
    ? {
      label: 'Back to Organization',
      fallbackHref: `/organizations/${scopedId}/overview`,
      autoLabel: true,
      hints: { organizationId: scopedId }
    }
    : {
      label: 'Back',
      fallbackHref: null,
      listKey: LIST_KEYS[type],
      autoLabel: true,
      hideIfNoTarget: true
    };

  const practiceStats = isPracticeDirectory ? [
    { label: 'Total practices', value: rows.length, icon: Landmark, tone: 'blue' },
    { label: 'Active', value: rows.filter(r => r.status === 'ACTIVE').length, icon: CheckCircle2, tone: 'green' },
    { label: 'Pending', value: rows.filter(r => r.status === 'PENDING').length, icon: Clock3, tone: 'amber' },
    { label: 'Inactive', value: rows.filter(r => r.status === 'INACTIVE').length, icon: Activity, tone: 'slate' }
  ] : [];

  return (
    <div className={`${scopedId ? 'page org-record-page' : 'page'}${isPracticeDirectory ? ' record-page-practices' : ''}${type === 'organizations' ? ' record-page-organizations' : ''}${type === 'providers' ? ' record-page-providers' : ''}${type === 'payers' ? ' record-page-payers' : ''}${type === 'facilities' ? ' record-page-facilities' : ''}`}>
      <PageHeader
        eyebrow="RECORD MANAGEMENT"
        title={cfg.title}
        description={isPracticeDirectory
          ? 'Manage practice profiles, organization relationships, and credentialing details in one place.'
          : 'Manage records, keep key details current, and maintain a clear operational history.'}
        breadcrumbs={listBreadcrumbs(type, scopedId, orgName)}
        back={isPracticeDirectory ? undefined : back}
        embedded={Boolean(scopedId)}
        actions={(
          <button type="button"
            className="primary"
            onClick={() => {
              const path = currentListPath(window.location.pathname, window.location.search);
              if (type === 'practices') {
                nav('/practices/new/profile', {
                  state: { returnTo: path, listKey: 'practices', organizationId: scopedId || undefined }
                });
              } else if (type === 'facilities') {
                nav('/facilities/new/profile', {
                  state: { returnTo: path, listKey: 'facilities', organizationId: scopedId || undefined }
                });
              } else if (type === 'providers') {
                nav('/providers/new/profile', {
                  state: { returnTo: path, listKey: 'providers', organizationId: scopedId || undefined }
                });
              } else start();
            }}
          >
            <Plus size={17} /> Add {cfg.singular}
          </button>
        )}
      />
      {isPracticeDirectory && (
        <section className="practice-summary-grid" aria-label="Practice directory summary">
          {practiceStats.map(item => {
            const Icon = item.icon;
            return (
              <article className={`practice-summary-card ${item.tone}`} key={item.label}>
                <span className="practice-summary-icon"><Icon size={18} /></span>
                <div className="practice-summary-copy">
                  <span>{item.label}</span>
                  <strong>{loading ? '—' : item.value}</strong>
                </div>
              </article>
            );
          })}
        </section>
      )}
      {error && <div className="error banner">{error}</div>}
      <section className={`panel table-panel${isPracticeDirectory ? ' practice-table-panel' : ''}`}>
        <div className={`table-toolbar${isPracticeDirectory ? ' practice-table-toolbar' : ''}`}>
          {isPracticeDirectory && <div className="practice-table-heading"><b>Practice directory</b><span>Browse and manage all registered practices</span></div>}
          <div className="search-box">
            <Search size={17} />
            <input placeholder={cfg.search} value={q} onChange={e => setQ(e.target.value)} aria-label={cfg.search} />
          </div>
          {type === 'providers' ? (
            <label className="filter-inline provider-specialty-filter">
              <span className="muted" style={{ fontSize: 12 }}>Specialty</span>
              <DirectorySelect
                className="provider-specialty-control"
                resource="specialties"
                hideError
                value={specialtyId}
                onChange={(v) => setSpecialtyId(v || '')}
                emptyLabel="All specialties"
              />
            </label>
          ) : null}
          {q || specialtyId ? (
            <button type="button" className="small-action" onClick={() => { setQ(''); setSpecialtyId(''); }}>
              Clear filters
            </button>
          ) : null}
          <span className="record-count">{loading ? 'Loading…' : (type === 'providers' ? `${rows.length} ${rows.length === 1 ? 'record' : 'records'}` : `${rows.length} records`)}</span>
        </div>
        <div className={`table-scroll table-cards${isPracticeDirectory ? ' practice-table-scroll' : ''}${type === 'organizations' ? ' organization-table-scroll' : ''}`}>
          <table className={type === 'providers' ? 'provider-record-table' : type === 'payers' ? 'payer-record-table' : undefined}>
            <thead>
              <tr>
                {cfg.columns.map(c => (
                  <th
                    key={c[0]}
                    className={
                      c[0] === 'status' ? 'col-status'
                        : c[0] === 'provider.firstName' ? 'col-provider-first'
                        : /At$|date|expires|created|due|effective|end/i.test(c[0]) ? 'col-date'
                        : /npi|taxId|phone|code|type|state|number/i.test(c[0]) ? 'col-narrow'
                        : undefined
                    }
                  >
                    {c[1]}
                  </th>
                ))}
                <th className="action-head col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={cfg.columns.length + 1} className="table-empty">Loading records…</td></tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={cfg.columns.length + 1} className="table-empty">
                    <div className="empty-inline">
                      <FileText size={25} />
                      <b>No records found</b>
                      <span>Create a record or change your search.</span>
                      <button
                        type="button"
                        className="primary"
                        style={{ marginTop: 10 }}
                        onClick={() => {
                          const path = currentListPath(window.location.pathname, window.location.search);
                          if (type === 'practices') {
                            nav('/practices/new/profile', {
                              state: { returnTo: path, listKey: 'practices', organizationId: scopedId || undefined }
                            });
                          } else if (type === 'facilities') {
                            nav('/facilities/new/profile', {
                              state: { returnTo: path, listKey: 'facilities', organizationId: scopedId || undefined }
                            });
                          } else if (type === 'providers') {
                            nav('/providers/new/profile', {
                              state: { returnTo: path, listKey: 'providers', organizationId: scopedId || undefined }
                            });
                          } else start();
                        }}
                      >
                        <Plus size={15} /> Add {cfg.singular}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : rows.map(row => (
                <tr key={row.id}>
                  {cfg.columns.map(c => {
                    const raw = nested(row, c[0]);
                    const text = fmt(raw);
                    const isPrimary = c[0] === 'title' || c[0] === 'legalName' || c[0] === 'name';
                    return (
                      <td
                        key={c[0]}
                        data-label={c[1]}
                        className={
                          c[0] === 'status' ? 'col-status'
                            : c[0] === 'provider.firstName' ? 'col-provider-first'
                            : /At$|date|expires|created|due|effective|end/i.test(c[0]) ? 'col-date'
                            : /npi|taxId|phone|code|type|state|number/i.test(c[0]) ? 'col-narrow'
                            : undefined
                        }
                      >
                        {c[0] === 'status'
                          ? <StatusBadge value={raw} />
                          : <CellText strong={isPrimary} title={text} multiline={(isPracticeDirectory && ['name', 'legalName', 'organization.legalName'].includes(c[0])) || (type === 'organizations' && ['legalName', 'dba'].includes(c[0]))}>{text}</CellText>}
                      </td>
                    );
                  })}
                  <td className="col-actions" data-label="Actions">
                    <RowActions>
                      {(WORKSPACE_TYPES.has(type) || PROFILE_TYPES.has(type)) && (
                        <IconButton
                          icon={FolderOpen}
                          label={WORKSPACE_TYPES.has(type) ? 'Open Workspace' : 'Open Profile'}
                          tone="view"
                          onClick={() => openRecord(row)}
                        />
                      )}
                      {type === 'organizations' && (row.status === 'ACTIVE' || row.status === 'INACTIVE') && (
                        <IconButton
                          icon={row.status === 'ACTIVE' ? Ban : Power}
                          label={row.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          tone={row.status === 'ACTIVE' ? 'deactivate' : 'activate'}
                          onClick={() => toggleStatus(row)}
                        />
                      )}
                      {type === 'documents' && (
                        <>
                          {row.storageKey ? (
                            <IconButton
                              icon={Download}
                              label="Download"
                              tone="download"
                              onClick={() => downloadFile(row)}
                            />
                          ) : null}
                          <IconButton as="label" icon={Upload} label="Upload" tone="upload" className="upload-action">
                            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xlsx" onChange={e => uploadFile(row, e.target.files?.[0])} hidden />
                          </IconButton>
                        </>
                      )}
                      <IconButton icon={Pencil} label="Edit" tone="edit" onClick={() => start(row)} />
                      <IconButton icon={Trash2} label="Delete" tone="delete" onClick={() => remove(row)} />
                    </RowActions>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {modal && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal(false)}>
          <form className={`record-modal resource-record-modal resource-record-modal-${type}`} onSubmit={save}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow">{editing ? 'UPDATE RECORD' : 'NEW RECORD'}</span>
                <h2>{editing ? `Edit ${cfg.singular}` : `Add ${cfg.singular}`}</h2>
              </div>
              <button type="button" className="icon-button" onClick={() => setModal(false)}><X size={20} /></button>
            </div>
            <div className="form-grid">
              {cfg.fields.map(f => (
                <label className={f[2] === 'textarea' ? 'span-2' : ''} key={f[0]}>
                  {f[1]}
                  {f[2] === 'select' ? (
                    <select name={f[0]} defaultValue={editing?.[f[0]] || ''}>
                      <option value="">Select…</option>
                      {f[3].map(v => <option key={v} value={v}>{v.replaceAll('_', ' ')}</option>)}
                    </select>
                  ) : f[2] === 'relation' ? (
                    <select name={f[0]} defaultValue={editing?.[f[0]] || (scopedId && f[0] === 'organizationId' ? scopedId : '')} required={!!f[4]}>
                      <option value="">Select…</option>
                      {(refs[f[3]] || []).map(r => (
                        <option key={r.id} value={r.id}>
                          {r.name || r.legalName || `${r.firstName || ''} ${r.lastName || ''}`.trim() || r.applicationNo || r.id}
                        </option>
                      ))}
                    </select>
                  ) : f[2] === 'directory' ? (
                    <>
                      <input type="hidden" name={f[0]} value={dirValues[f[0]] || ''} />
                      <DirectorySelect
                        resource={f[3]}
                        value={dirValues[f[0]] || ''}
                        required={!!f[4]}
                        allowEmpty={!f[4]}
                        selectedOption={
                          editing?.[f[0].replace(/Id$/, '')]
                          || editing?.[f[0].replace('Id', '')]
                          || (f[0] === 'licenseTypeId' ? editing?.licenseType : null)
                          || (f[0] === 'usStateId' ? editing?.usState : null)
                          || (f[0] === 'primarySpecialtyId' ? editing?.primarySpecialtyRef : null)
                          || (f[0] === 'secondarySpecialtyId' ? editing?.secondarySpecialtyRef : null)
                        }
                        onChange={(v) => setDirValues((prev) => ({ ...prev, [f[0]]: v || '' }))}
                      />
                    </>
                  ) : f[2] === 'textarea' ? (
                    <textarea name={f[0]} defaultValue={editing?.[f[0]] || ''} rows="3" />
                  ) : (
                    <input
                      name={f[0]}
                      type={f[2]}
                      defaultValue={editing?.[f[0]] ? (f[2] === 'date' ? String(editing[f[0]]).slice(0, 10) : editing[f[0]]) : ''}
                      required={f[3] === true}
                    />
                  )}
                </label>
              ))}
            </div>
            <div className="modal-footer">
              <span className="muted">Required browser fields must be completed before saving.</span>
              <button type="button" className="secondary" onClick={() => setModal(false)}>Cancel</button>
              <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create record'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
