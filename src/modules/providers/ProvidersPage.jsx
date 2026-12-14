import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, Eye, Pencil, Plus, RotateCcw } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import SearchInput from '../../components/common/SearchInput';
import FilterDropdown from '../../components/common/FilterDropdown';
import Pagination from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import ErrorState from '../../components/common/ErrorState';
import DataTable from '../../components/directory/DataTable';
import { archiveProvider, listProviders, restoreProvider } from '../../api/providers';
import { listPractices } from '../../api/practices';
import { listLocations } from '../../api/locations';
import { getApiErrorMessage } from '../../api/client';
import { fullName, STATUS_OPTIONS } from '../../utils/directory';
import { showToast } from '../../utils/toast';
import { useListQuery } from '../../hooks/useListQuery';

export default function ProvidersPage() {
  const nav = useNavigate();
  const { query, searchInput, setSearchInput, update } = useListQuery();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pageSize: 20, totalPages: 1 });
  const [practices, setPractices] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listPractices({ pageSize: 100, sortBy: 'name', sortDir: 'asc' })
      .then((r) => setPractices(r.data || []))
      .catch(() => setPractices([]));
  }, []);

  useEffect(() => {
    listLocations({
      pageSize: 100,
      sortBy: 'name',
      sortDir: 'asc',
      practiceId: query.practiceId || undefined
    })
      .then((r) => setLocations(r.data || []))
      .catch(() => setLocations([]));
  }, [query.practiceId]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const result = await listProviders({
        ...query,
        practiceId: query.practiceId || undefined,
        locationId: query.locationId || undefined,
        specialty: query.specialty || undefined
      });
      setRows(result.data);
      setMeta(result.meta || { total: result.data.length, page: 1, pageSize: 20, totalPages: 1 });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [query.page, query.pageSize, query.search, query.status, query.practiceId, query.locationId, query.specialty, query.sortBy, query.sortDir]); // eslint-disable-line react-hooks/exhaustive-deps

  async function runConfirm() {
    setBusy(true);
    try {
      if (confirm.action === 'archive') await archiveProvider(confirm.row.id);
      else await restoreProvider(confirm.row.id);
      showToast(confirm.action === 'archive' ? 'Provider archived' : 'Provider restored');
      setConfirm(null);
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { key: 'name', label: 'Provider Name', render: (row) => <strong>{fullName(row)}</strong> },
    { key: 'npi', label: 'NPI', render: (row) => row.npi || '—' },
    { key: 'primarySpecialty', label: 'Specialty', render: (row) => row.primarySpecialty || '—' },
    { key: 'practice', label: 'Practice', render: (row) => row.practice?.name || row.location?.practice?.name || '—' },
    { key: 'location', label: 'Location', render: (row) => row.location?.name || '—' },
    { key: 'workPhone', label: 'Phone', render: (row) => row.workPhone || row.homePhone || '—' },
    { key: 'email', label: 'Email', render: (row) => row.email || '—' },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      stopPropagation: true,
      render: (row) => (
        <div className="dir-row-actions">
          <button type="button" className="icon-btn" title="View" onClick={() => nav(`/providers/${row.id}`)}><Eye size={15} /></button>
          <button type="button" className="icon-btn" title="Edit" onClick={() => nav(`/providers/${row.id}/edit`)}><Pencil size={15} /></button>
          {row.status === 'ARCHIVED' ? (
            <button type="button" className="icon-btn" title="Restore" onClick={() => setConfirm({ action: 'restore', row })}><RotateCcw size={15} /></button>
          ) : (
            <button type="button" className="icon-btn" title="Archive" onClick={() => setConfirm({ action: 'archive', row })}><Archive size={15} /></button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="dir-page">
      <PageHeader
        title="Providers"
        description="Providers are associated with a primary location under a practice."
        actions={<Link className="btn primary" to="/providers/new"><Plus size={16} /> Add Provider</Link>}
      />

      <div className="dir-toolbar wrap">
        <SearchInput value={searchInput} onChange={setSearchInput} placeholder="Search by name or NPI" />
        <FilterDropdown
          label="Specialty"
          value={query.specialty}
          onChange={(specialty) => update({ specialty })}
          options={[
            { value: '', label: 'All specialties' },
            ...Array.from(new Set(rows.map((r) => r.primarySpecialty).filter(Boolean))).map((s) => ({
              value: s,
              label: s
            }))
          ]}
        />
        <FilterDropdown
          label="Practice"
          value={query.practiceId}
          onChange={(practiceId) => update({ practiceId, locationId: '' })}
          options={[
            { value: '', label: 'All practices' },
            ...practices.map((p) => ({ value: p.id, label: p.name }))
          ]}
        />
        <FilterDropdown
          label="Location"
          value={query.locationId}
          onChange={(locationId) => update({ locationId })}
          options={[
            { value: '', label: 'All locations' },
            ...locations.map((l) => ({ value: l.id, label: l.name }))
          ]}
        />
        <FilterDropdown
          label="Status"
          value={query.status}
          onChange={(status) => update({ status })}
          options={STATUS_OPTIONS}
        />
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : (
        <>
          <DataTable
            columns={columns}
            rows={rows}
            loading={loading}
            emptyTitle="No providers found"
            onRowClick={(row) => nav(`/providers/${row.id}`)}
          />
          <Pagination
            page={meta.page || query.page}
            totalPages={meta.totalPages || 1}
            total={meta.total || 0}
            pageSize={meta.pageSize || query.pageSize}
            onPageChange={(page) => update({ page })}
          />
        </>
      )}

      <ConfirmationDialog
        open={Boolean(confirm)}
        title={confirm?.action === 'archive' ? 'Archive provider?' : 'Restore provider?'}
        message={`Are you sure you want to ${confirm?.action} “${fullName(confirm?.row)}”?`}
        confirmLabel={confirm?.action === 'archive' ? 'Archive' : 'Restore'}
        tone={confirm?.action === 'archive' ? 'danger' : 'primary'}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}
