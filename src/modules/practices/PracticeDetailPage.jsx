import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Archive, Pencil, Plus, RotateCcw } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import StatCard from '../../components/common/StatCard';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import DetailSection, { DetailItem } from '../../components/common/DetailSection';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import DataTable from '../../components/directory/DataTable';
import { archivePractice, getPractice, restorePractice } from '../../api/practices';
import { getApiErrorMessage } from '../../api/client';
import { formatAddress, formatDate, fullName } from '../../utils/directory';
import { showToast } from '../../utils/toast';

export default function PracticeDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [practice, setPractice] = useState(null);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setPractice(await getPractice(id));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function runConfirm() {
    setBusy(true);
    try {
      if (confirm === 'archive') await archivePractice(id);
      else await restorePractice(id);
      showToast(confirm === 'archive' ? 'Practice archived' : 'Practice restored');
      setConfirm(null);
      await load();
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!practice) return null;

  const activeLocations = (practice.locations || []).filter((l) => l.status === 'ACTIVE').length;

  return (
    <div className="dir-page">
      <PageHeader
        title={practice.name}
        description={`NPI ${practice.npi || '—'}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/' },
          { label: 'Practices', to: '/practices' },
          { label: practice.name }
        ]}
        actions={(
          <>
            <StatusBadge value={practice.status} />
            <Link className="btn secondary" to={`/practices/${id}/edit`}><Pencil size={16} /> Edit</Link>
            <Link className="btn primary" to={`/locations/new?practiceId=${id}`}><Plus size={16} /> Add Location</Link>
            {practice.status === 'ARCHIVED' ? (
              <button type="button" className="btn ghost" onClick={() => setConfirm('restore')}><RotateCcw size={16} /> Restore</button>
            ) : (
              <button type="button" className="btn ghost" onClick={() => setConfirm('archive')}><Archive size={16} /> Archive</button>
            )}
          </>
        )}
      />

      <div className="metrics">
        <StatCard label="Total Locations" value={practice.locationCount ?? 0} />
        <StatCard label="Active Locations" value={activeLocations} tone="success" />
        <StatCard label="Total Providers" value={practice.providerCount ?? 0} />
      </div>

      <div className="dir-tabs">
        {['overview', 'locations', 'providers'].map((key) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'active' : ''}
            onClick={() => setTab(key)}
          >
            {key[0].toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <DetailSection title="General information">
            <DetailItem label="Legal name" value={practice.legalName} />
            <DetailItem label="DBA" value={practice.dba} />
            <DetailItem label="Taxonomy" value={practice.taxonomyCode} />
            <DetailItem label="Tax ID" value={practice.taxId} />
            <DetailItem label="Website" value={practice.website} />
            <DetailItem label="Created" value={formatDate(practice.createdAt)} />
          </DetailSection>
          <DetailSection title="Contact">
            <DetailItem label="Contact person" value={practice.contactName} />
            <DetailItem label="Title" value={practice.contactTitle} />
            <DetailItem label="Phone" value={practice.phone} />
            <DetailItem label="Fax" value={practice.fax} />
            <DetailItem label="Email" value={practice.email} />
          </DetailSection>
          <DetailSection title="Addresses">
            <DetailItem label="Practice address" value={formatAddress(practice.primaryAddress)} />
            <DetailItem label="Mailing address" value={formatAddress(practice.mailingAddress)} />
          </DetailSection>
          {practice.notes ? (
            <DetailSection title="Notes">
              <DetailItem label="Notes" value={practice.notes} />
            </DetailSection>
          ) : null}
        </>
      )}

      {tab === 'locations' && (
        <DataTable
          columns={[
            { key: 'name', label: 'Location', render: (row) => <strong>{row.name}</strong> },
            { key: 'npi', label: 'NPI', render: (row) => row.npi || '—' },
            { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
            { key: 'providerCount', label: 'Providers', render: (row) => row.providerCount ?? 0 },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> }
          ]}
          rows={practice.locations || []}
          emptyTitle="No locations"
          emptyDescription="Add a location under this practice."
          onRowClick={(row) => nav(`/locations/${row.id}`)}
        />
      )}

      {tab === 'providers' && (
        <DataTable
          columns={[
            { key: 'name', label: 'Provider', render: (row) => <strong>{fullName(row)}</strong> },
            { key: 'npi', label: 'NPI', render: (row) => row.npi || '—' },
            { key: 'primarySpecialty', label: 'Specialty', render: (row) => row.primarySpecialty || '—' },
            { key: 'locationName', label: 'Location', render: (row) => row.locationName || '—' },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> }
          ]}
          rows={practice.providers || []}
          emptyTitle="No providers"
          emptyDescription="Providers appear here once assigned to locations under this practice."
          onRowClick={(row) => nav(`/providers/${row.id}`)}
        />
      )}

      <ConfirmationDialog
        open={Boolean(confirm)}
        title={confirm === 'archive' ? 'Archive practice?' : 'Restore practice?'}
        message={confirm === 'archive' ? `Archive “${practice.name}”?` : `Restore “${practice.name}”?`}
        confirmLabel={confirm === 'archive' ? 'Archive' : 'Restore'}
        tone={confirm === 'archive' ? 'danger' : 'primary'}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}
