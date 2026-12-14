import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import FormField from '../../components/common/FormField';
import LoadingState from '../../components/common/LoadingState';
import ErrorState from '../../components/common/ErrorState';
import { createPractice, getPractice, updatePractice } from '../../api/practices';
import { getApiErrorMessage } from '../../api/client';
import { addressParts } from '../../utils/directory';
import { showToast } from '../../utils/toast';

const EMPTY = {
  name: '',
  legalName: '',
  dba: '',
  npi: '',
  taxId: '',
  taxonomyCode: '',
  phone: '',
  fax: '',
  email: '',
  website: '',
  contactName: '',
  contactTitle: '',
  status: 'ACTIVE',
  notes: '',
  primaryAddress: { line1: '', line2: '', city: '', state: '', zip: '', country: 'US' },
  mailingAddress: { line1: '', line2: '', city: '', state: '', zip: '', country: 'US' }
};

export default function PracticeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const nav = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const data = await getPractice(id);
        if (cancelled) return;
        setForm({
          ...EMPTY,
          ...data,
          primaryAddress: { ...EMPTY.primaryAddress, ...addressParts(data.primaryAddress) },
          mailingAddress: { ...EMPTY.mailingAddress, ...addressParts(data.mailingAddress) }
        });
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, isEdit]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function setAddress(kind, key, value) {
    setForm((prev) => ({
      ...prev,
      [kind]: { ...prev[kind], [key]: value }
    }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim() || form.name.trim().length < 2) {
      showToast('Practice name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        email: form.email || null,
        npi: form.npi || null
      };
      const result = isEdit
        ? await updatePractice(id, payload)
        : await createPractice(payload);
      showToast(result.message || (isEdit ? 'Practice updated' : 'Practice created'));
      nav(`/practices/${result.data.id}`);
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="dir-page">
      <PageHeader
        title={isEdit ? 'Edit Practice' : 'Add Practice'}
        breadcrumbs={[
          { label: 'Dashboard', to: '/' },
          { label: 'Practices', to: '/practices' },
          { label: isEdit ? form.name || 'Edit' : 'New' }
        ]}
      />

      <form className="dir-form-card" onSubmit={submit}>
        <div className="dir-form-grid">
          <FormField label="Practice Name" required>
            <input value={form.name} onChange={(e) => setField('name', e.target.value)} required minLength={2} />
          </FormField>
          <FormField label="Legal Name">
            <input value={form.legalName || ''} onChange={(e) => setField('legalName', e.target.value)} />
          </FormField>
          <FormField label="DBA">
            <input value={form.dba || ''} onChange={(e) => setField('dba', e.target.value)} />
          </FormField>
          <FormField label="Practice NPI">
            <input value={form.npi || ''} onChange={(e) => setField('npi', e.target.value)} />
          </FormField>
          <FormField label="Tax ID">
            <input value={form.taxId || ''} onChange={(e) => setField('taxId', e.target.value)} />
          </FormField>
          <FormField label="Taxonomy Code">
            <input value={form.taxonomyCode || ''} onChange={(e) => setField('taxonomyCode', e.target.value)} />
          </FormField>
          <FormField label="Phone">
            <input value={form.phone || ''} onChange={(e) => setField('phone', e.target.value)} />
          </FormField>
          <FormField label="Fax">
            <input value={form.fax || ''} onChange={(e) => setField('fax', e.target.value)} />
          </FormField>
          <FormField label="Email">
            <input type="email" value={form.email || ''} onChange={(e) => setField('email', e.target.value)} />
          </FormField>
          <FormField label="Website">
            <input value={form.website || ''} onChange={(e) => setField('website', e.target.value)} />
          </FormField>
          <FormField label="Contact Person">
            <input value={form.contactName || ''} onChange={(e) => setField('contactName', e.target.value)} />
          </FormField>
          <FormField label="Contact Title">
            <input value={form.contactTitle || ''} onChange={(e) => setField('contactTitle', e.target.value)} />
          </FormField>
          <FormField label="Status">
            <select value={form.status || 'ACTIVE'} onChange={(e) => setField('status', e.target.value)}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="PENDING">Pending</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </FormField>
        </div>

        <h3>Practice Address</h3>
        <div className="dir-form-grid">
          {['line1', 'line2', 'city', 'state', 'zip', 'country'].map((key) => (
            <FormField key={`p-${key}`} label={key.replace(/^\w/, (c) => c.toUpperCase())}>
              <input
                value={form.primaryAddress?.[key] || ''}
                onChange={(e) => setAddress('primaryAddress', key, e.target.value)}
              />
            </FormField>
          ))}
        </div>

        <h3>Mailing Address</h3>
        <div className="dir-form-grid">
          {['line1', 'line2', 'city', 'state', 'zip', 'country'].map((key) => (
            <FormField key={`m-${key}`} label={key.replace(/^\w/, (c) => c.toUpperCase())}>
              <input
                value={form.mailingAddress?.[key] || ''}
                onChange={(e) => setAddress('mailingAddress', key, e.target.value)}
              />
            </FormField>
          ))}
        </div>

        <FormField label="Notes" className="full">
          <textarea rows={4} value={form.notes || ''} onChange={(e) => setField('notes', e.target.value)} />
        </FormField>

        <div className="dir-form-actions">
          <button type="button" className="btn ghost" onClick={() => nav(-1)}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create practice'}
          </button>
        </div>
      </form>
    </div>
  );
}
