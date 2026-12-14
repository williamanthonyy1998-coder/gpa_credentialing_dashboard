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
import { archivePractice, listPractices, restorePractice } from '../../api/practices';
import { getApiErrorMessage } from '../../api/client';
import { formatDate, STATUS_OPTIONS } from '../../utils/directory';
import { showToast } from '../../utils/toast';
import { useListQuery } from '../../hooks/useListQuery';

export default function PracticesPage() {
  const nav = useNavigate();
  const { query, searchInput, setSearchInput, update } = useListQuery();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pageSize: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const result = await listPractices(query);
      setRows(result.data);
      setMeta(result.meta || { total: result.data.length, page: query.page, pageSize: query.pageSize, totalPages: 1 });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [query.page, query.pageSize, query.search, query.status, query.sortBy, query.sortDir]); // eslint-disable-line react-hooks/exhaustive-deps

  async function runConfirm() {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.action === 'archive') await archivePractice(confirm.row.id);
      if (confirm.action === 'restore') await restorePractice(confirm.row.id);
      showToast(confirm.action === 'archive' ? 'Practice archived' : 'Practice restored');
      setConfirm(null);
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { key: 'name', label: 'Practice Name', render: (row) => <strong>{row.name}</strong> },
    { key: 'npi', label: 'Practice NPI', render: (row) => row.npi || '—' },
    { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
    { key: 'email', label: 'Email', render: (row) => row.email || '—' },
    { key: 'locationCount', label: 'Locations', render: (row) => row.locationCount ?? 0 },
    { key: 'providerCount', label: 'Providers', render: (row) => row.providerCount ?? 0 },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
    { key: 'createdAt', label: 'Created', render: (row) => formatDate(row.createdAt) },
    {
      key: 'actions',
      label: 'Actions',
      stopPropagation: true,
      render: (row) => (
        <div className="dir-row-actions">
          <button type="button" className="icon-btn" title="View" onClick={() => nav(`/practices/${row.id}`)}><Eye size={15} /></button>
          <button type="button" className="icon-btn" title="Edit" onClick={() => nav(`/practices/${row.id}/edit`)}><Pencil size={15} /></button>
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
        title="Practices"
        description="Manage the top-level healthcare directory entities."
        actions={<Link className="btn primary" to="/practices/new"><Plus size={16} /> Add Practice</Link>}
      />

      <div className="dir-toolbar">
        <SearchInput
          value={searchInput}
          onChange={setSearchInput}
          placeholder="Search by name or NPI"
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
            emptyTitle="No practices found"
            emptyDescription="Create your first practice to begin building the directory."
            onRowClick={(row) => nav(`/practices/${row.id}`)}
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
        title={confirm?.action === 'archive' ? 'Archive practice?' : 'Restore practice?'}
        message={
          confirm?.action === 'archive'
            ? `Archive “${confirm?.row?.name}”? It will remain available for restore.`
            : `Restore “${confirm?.row?.name}” to active status?`
        }
        confirmLabel={confirm?.action === 'archive' ? 'Archive' : 'Restore'}
        tone={confirm?.action === 'archive' ? 'danger' : 'primary'}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}
