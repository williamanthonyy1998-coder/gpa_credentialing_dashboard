import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import FormField from '../../components/common/FormField';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import { createProvider, getProvider, updateProvider } from '../../api/providers';
import { listPractices } from '../../api/practices';
import { listLocations } from '../../api/locations';
import { getApiErrorMessage } from '../../api/client';
import { addressParts } from '../../utils/directory';
import { showToast } from '../../utils/toast';

const EMPTY = {
  practiceId: '',
  locationId: '',
  firstName: '',
  middleName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  email: '',
  homePhone: '',
  workPhone: '',
  npi: '',
  primarySpecialty: '',
  secondarySpecialty: '',
  taxonomyCode: '',
  professionalType: '',
  status: 'ACTIVE',
  notes: '',
  address: { line1: '', line2: '', city: '', state: '', zip: '', country: 'US' }
};

export default function ProviderFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const isEdit = Boolean(id);
  const nav = useNavigate();
  const [form, setForm] = useState({
    ...EMPTY,
    practiceId: params.get('practiceId') || '',
    locationId: params.get('locationId') || ''
  });
  const [practices, setPractices] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const practiceResult = await listPractices({
          pageSize: 100,
          sortBy: 'name',
          sortDir: 'asc',
          status: 'ACTIVE'
        });
        if (cancelled) return;
        setPractices(practiceResult.data || []);
        if (isEdit) {
          const data = await getProvider(id);
          if (cancelled) return;
          setForm({
            ...EMPTY,
            ...data,
            practiceId: data.practice?.id || data.location?.practiceId || '',
            locationId: data.locationId || data.location?.id || '',
            dateOfBirth: data.dateOfBirth ? String(data.dateOfBirth).slice(0, 10) : '',
            address: { ...EMPTY.address, ...addressParts(data.address) }
          });
        }
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, isEdit]);

  useEffect(() => {
    if (!form.practiceId) {
      setLocations([]);
      return undefined;
    }
    let cancelled = false;
    listLocations({
      practiceId: form.practiceId,
      pageSize: 100,
      sortBy: 'name',
      sortDir: 'asc',
      status: 'ACTIVE'
    })
      .then((r) => {
        if (cancelled) return;
        const rows = r.data || [];
        setLocations(rows);
        if (form.locationId && !rows.some((l) => l.id === form.locationId)) {
          setForm((prev) => ({ ...prev, locationId: '' }));
        }
      })
      .catch(() => {
        if (!cancelled) setLocations([]);
      });
    return () => { cancelled = true; };
  }, [form.practiceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const derivedPracticeName = useMemo(() => {
    const loc = locations.find((l) => l.id === form.locationId);
    return loc?.practice?.name || practices.find((p) => p.id === form.practiceId)?.name || '';
  }, [locations, form.locationId, form.practiceId, practices]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.locationId) {
      showToast('Select a valid location', 'error');
      return;
    }
    if (!form.firstName.trim() || !form.lastName.trim()) {
      showToast('First and last name are required', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        locationId: form.locationId,
        firstName: form.firstName,
        middleName: form.middleName || null,
        lastName: form.lastName,
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender || null,
        email: form.email || null,
        homePhone: form.homePhone || null,
        workPhone: form.workPhone || null,
        address: form.address,
        npi: form.npi || null,
        primarySpecialty: form.primarySpecialty || null,
        secondarySpecialty: form.secondarySpecialty || null,
        taxonomyCode: form.taxonomyCode || null,
        professionalType: form.professionalType || null,
        status: form.status,
        notes: form.notes || null
      };
      const result = isEdit ? await updateProvider(id, payload) : await createProvider(payload);
      showToast(result.message || (isEdit ? 'Provider updated' : 'Provider created'));
      nav(`/providers/${result.data.id}`);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="dir-page">
      <PageHeader
        title={isEdit ? 'Edit Provider' : 'Add Provider'}
        breadcrumbs={[
          { label: 'Dashboard', to: '/' },
          { label: 'Providers', to: '/providers' },
          { label: isEdit ? `${form.firstName} ${form.lastName}`.trim() || 'Edit' : 'New' }
        ]}
      />

      <form className="dir-form-card" onSubmit={submit}>
        <h3>Association</h3>
        <div className="dir-form-grid">
          <FormField label="Practice" required>
            <select
              value={form.practiceId}
              onChange={(e) => setForm((prev) => ({ ...prev, practiceId: e.target.value, locationId: '' }))}
              required
            >
              <option value="">Select practice</option>
              {practices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </FormField>
          <FormField label="Location" required hint="Only locations for the selected practice are listed.">
            <select
              value={form.locationId}
              onChange={(e) => setField('locationId', e.target.value)}
              required
              disabled={!form.practiceId}
            >
              <option value="">Select location</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </FormField>
          {derivedPracticeName ? (
            <FormField label="Derived practice">
              <input value={derivedPracticeName} disabled />
            </FormField>
          ) : null}
        </div>

        <h3>Personal information</h3>
        <div className="dir-form-grid">
          <FormField label="First Name" required>
            <input value={form.firstName} onChange={(e) => setField('firstName', e.target.value)} required />
          </FormField>
          <FormField label="Middle Name">
            <input value={form.middleName || ''} onChange={(e) => setField('middleName', e.target.value)} />
          </FormField>
          <FormField label="Last Name" required>
            <input value={form.lastName} onChange={(e) => setField('lastName', e.target.value)} required />
          </FormField>
          <FormField label="Date of Birth">
            <input type="date" value={form.dateOfBirth || ''} onChange={(e) => setField('dateOfBirth', e.target.value)} />
          </FormField>
          <FormField label="Gender">
            <select value={form.gender || ''} onChange={(e) => setField('gender', e.target.value)}>
              <option value="">Select</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </FormField>
          <FormField label="Email">
            <input type="email" value={form.email || ''} onChange={(e) => setField('email', e.target.value)} />
          </FormField>
          <FormField label="Home Phone">
            <input value={form.homePhone || ''} onChange={(e) => setField('homePhone', e.target.value)} />
          </FormField>
          <FormField label="Work Phone">
            <input value={form.workPhone || ''} onChange={(e) => setField('workPhone', e.target.value)} />
          </FormField>
        </div>

        <h3>Address</h3>
        <div className="dir-form-grid">
          {['line1', 'line2', 'city', 'state', 'zip', 'country'].map((key) => (
            <FormField key={key} label={key.replace(/^\w/, (c) => c.toUpperCase())}>
              <input
                value={form.address?.[key] || ''}
                onChange={(e) => setField('address', { ...form.address, [key]: e.target.value })}
              />
            </FormField>
          ))}
        </div>

        <h3>Professional information</h3>
        <div className="dir-form-grid">
          <FormField label="Provider NPI">
            <input value={form.npi || ''} onChange={(e) => setField('npi', e.target.value)} />
          </FormField>
          <FormField label="Primary Specialty">
            <input value={form.primarySpecialty || ''} onChange={(e) => setField('primarySpecialty', e.target.value)} />
          </FormField>
          <FormField label="Secondary Specialty">
            <input value={form.secondarySpecialty || ''} onChange={(e) => setField('secondarySpecialty', e.target.value)} />
          </FormField>
          <FormField label="Taxonomy Code">
            <input value={form.taxonomyCode || ''} onChange={(e) => setField('taxonomyCode', e.target.value)} />
          </FormField>
          <FormField label="Professional Type">
            <input value={form.professionalType || ''} onChange={(e) => setField('professionalType', e.target.value)} placeholder="MD, DO, NP…" />
          </FormField>
          <FormField label="Provider Status">
            <select value={form.status || 'ACTIVE'} onChange={(e) => setField('status', e.target.value)}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="PENDING">Pending</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </FormField>
        </div>

        <FormField label="Notes" className="full">
          <textarea rows={4} value={form.notes || ''} onChange={(e) => setField('notes', e.target.value)} />
        </FormField>

        <div className="dir-form-actions">
          <button type="button" className="btn ghost" onClick={() => nav(-1)}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create provider'}
          </button>
        </div>
      </form>
    </div>
  );
}
