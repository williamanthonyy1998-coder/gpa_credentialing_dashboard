import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Archive, Pencil, RotateCcw } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import DetailSection, { DetailItem } from '../../components/common/DetailSection';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import DataTable from '../../components/directory/DataTable';
import { archiveProvider, getProvider, restoreProvider } from '../../api/providers';
import { getApiErrorMessage } from '../../api/client';
import { formatAddress, formatDate, fullName } from '../../utils/directory';
import { showToast } from '../../utils/toast';

export default function ProviderDetailPage() {
  const { id } = useParams();
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setProvider(await getProvider(id));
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
      if (confirm === 'archive') await archiveProvider(id);
      else await restoreProvider(id);
      showToast(confirm === 'archive' ? 'Provider archived' : 'Provider restored');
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
  if (!provider) return null;

  const licenses = provider.licenses || [];

  return (
    <div className="dir-page">
      <PageHeader
        title={fullName(provider)}
        description={`NPI ${provider.npi || '—'} · ${provider.primarySpecialty || 'Specialty not set'}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/' },
          { label: 'Providers', to: '/providers' },
          { label: fullName(provider) }
        ]}
        actions={(
          <>
            <StatusBadge value={provider.status} />
            <Link className="btn secondary" to={`/providers/${id}/edit`}><Pencil size={16} /> Edit</Link>
            {provider.status === 'ARCHIVED' ? (
              <button type="button" className="btn ghost" onClick={() => setConfirm('restore')}><RotateCcw size={16} /> Restore</button>
            ) : (
              <button type="button" className="btn ghost" onClick={() => setConfirm('archive')}><Archive size={16} /> Archive</button>
            )}
          </>
        )}
      />

      <DetailSection title="Directory association">
        <DetailItem
          label="Practice"
          value={
            provider.practice ? (
              <Link to={`/practices/${provider.practice.id}`}>{provider.practice.name}</Link>
            ) : '—'
          }
        />
        <DetailItem
          label="Location"
          value={
            provider.location ? (
              <Link to={`/locations/${provider.location.id}`}>{provider.location.name}</Link>
            ) : '—'
          }
        />
      </DetailSection>

      <DetailSection title="Personal information">
        <DetailItem label="Date of birth" value={formatDate(provider.dateOfBirth)} />
        <DetailItem label="Gender" value={provider.gender} />
        <DetailItem label="Email" value={provider.email} />
        <DetailItem label="Home phone" value={provider.homePhone} />
        <DetailItem label="Work phone" value={provider.workPhone} />
        <DetailItem label="Address" value={formatAddress(provider.address)} />
      </DetailSection>

      <DetailSection title="Professional information">
        <DetailItem label="Primary specialty" value={provider.primarySpecialty} />
        <DetailItem label="Secondary specialty" value={provider.secondarySpecialty} />
        <DetailItem label="Taxonomy code" value={provider.taxonomyCode} />
        <DetailItem label="Professional type" value={provider.professionalType} />
        <DetailItem label="Notes" value={provider.notes} />
      </DetailSection>

      {licenses.length ? (
        <>
          <h3 className="dir-section-title">Licenses</h3>
          <DataTable
            columns={[
              { key: 'type', label: 'Type', render: (row) => row.licenseType?.name || row.type || '—' },
              { key: 'number', label: 'Number', render: (row) => row.number || '—' },
              { key: 'state', label: 'State', render: (row) => row.usState?.abbreviation || row.state || '—' },
              { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> },
              { key: 'expiresAt', label: 'Expires', render: (row) => formatDate(row.expiresAt) }
            ]}
            rows={licenses}
          />
        </>
      ) : null}

      <ConfirmationDialog
        open={Boolean(confirm)}
        title={confirm === 'archive' ? 'Archive provider?' : 'Restore provider?'}
        message={`Are you sure you want to ${confirm} “${fullName(provider)}”?`}
        confirmLabel={confirm === 'archive' ? 'Archive' : 'Restore'}
        tone={confirm === 'archive' ? 'danger' : 'primary'}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}
