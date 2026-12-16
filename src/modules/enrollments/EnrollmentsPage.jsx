import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CalendarDays, FileText, Flag, LayoutList, MessageSquare,
  Pencil, Plus, RefreshCw, Search, UserCheck, X
} from 'lucide-react';
import api from '../../api/client';
import { readStoredJson } from '../../utils/storage';
import StatusBadge from '../../components/common/StatusBadge';
import IconButton, { RowActions } from '../../components/common/IconButton';
import CellText from '../../components/common/CellText';
import { fmt } from '../../utils/format';
import { currentListPath, LIST_KEYS, saveListReturn } from '../../navigation/listReturn';
import { ENROLLMENT_STATUS_ORDER, enrollmentStatusTone, labelForEnrollmentStatus } from './enrollmentLabels';
import EnrollmentActivityDrawer from './EnrollmentActivityDrawer';
import EnrollmentPacketPanel from './EnrollmentPacketPanel';
import EnrollmentSubmissionPanel from './EnrollmentSubmissionPanel';
import IntegrationPanel from '../integrations/IntegrationPanel';
import EnrollmentRevalidationPanel from './EnrollmentRevalidationPanel';

const BULK_ASSIGN_ROLES = new Set(['ADMIN', 'CREDENTIALING_MANAGER', 'ENROLLMENT_SPECIALIST']);
const CREATE_ROLES = new Set([
  'ADMIN',
  'CREDENTIALING_MANAGER',
  'CREDENTIALING_SPECIALIST',
  'ENROLLMENT_SPECIALIST',
  'APPROVER'
]);
const EDIT_ROLES = CREATE_ROLES;
const PACKET_WAIVE_ROLES = new Set(['ADMIN', 'CREDENTIALING_MANAGER', 'APPROVER']);
const PACKET_OVERRIDE_ROLES = new Set(['ADMIN', 'CREDENTIALING_MANAGER']);
const FINAL_STATUSES = new Set(['DENIED', 'WITHDRAWN', 'TERMINATED', 'CLOSED']);
const PAGE_SIZE_OPTIONS = [25, 50, 75, 100, 150, 200];
const DEFAULT_PAGE_SIZE = 25;

function assigneeInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

function dateInputValue(value) {
  if (!value) return '';
  const s = String(value);
  return s.length >= 10 ? s.slice(0, 10) : '';
}

function assigneeLabel(row) {
  return row?.assigneeName || row?.assignedToUser?.name || row?.assignedTo || '—';
}

const EMPTY_CREATE = {
  payerId: '',
  payerPlanId: '',
  practiceId: '',
  facilityId: '',
  providerId: '',
  subject: '',
  assignedTo: '',
  status: 'NOT_STARTED',
  submittedAt: '',
  nextFollowUpAt: '',
  notes: '',
  payerSearch: '',
  planSearch: ''
};

function providerName(row) {
  if (row?.providerName) return row.providerName;
  if (row?.provider) {
    const name = `${row.provider.firstName || ''} ${row.provider.lastName || ''}`.trim();
    if (name) return name;
    if (row.provider.npi) return row.provider.npi;
  }
  if (row?.facility?.name) return row.facility.name;
  if (row?.facilityName) return row.facilityName;
  if (row?.practice?.name) return row.practice.name;
  return '—';
}

function facilityName(row) {
  return row?.facilityName || row?.facility?.name || row?.practice?.name || '—';
}

function payerName(row) {
  return row?.payerName || row?.payerPlan?.payer?.name || '—';
}

function subjectLabel(row) {
  if (row?.subjectDisplay) return row.subjectDisplay;
  if (row?.subject && String(row.subject).trim()) return String(row.subject).trim();
  if (row?.provider) {
    return `${row.provider.firstName || ''} ${row.provider.lastName || ''}`.trim() || row.provider.npi || 'Provider';
  }
  if (row?.facility?.name) return row.facility.name;
  if (row?.organization) return row.organization.legalName || row.organization.dba || 'Organization';
  return '—';
}

function daysConsumed(row) {
  if (row?.daysConsumed !== undefined && row?.daysConsumed !== null) return row.daysConsumed;
  const start = row?.submittedAt || row?.createdAt;
  if (!start) return '—';
  const ms = Date.now() - new Date(start).getTime();
  if (Number.isNaN(ms)) return '—';
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

function parseListResponse(payload) {
  if (Array.isArray(payload)) return { data: payload, total: payload.length, page: 1, pageSize: payload.length };
  return {
    data: payload?.data ?? [],
    total: payload?.total ?? (payload?.data?.length ?? 0),
    page: payload?.page ?? 1,
    pageSize: payload?.pageSize ?? DEFAULT_PAGE_SIZE
  };
}

function computeSummaryFromRows(rows, user) {
  const byStatus = Object.fromEntries(ENROLLMENT_STATUS_ORDER.map(s => [s, 0]));
  let overdueFollowUps = 0;
  let myCount = 0;
  const now = Date.now();
  const userEmail = user?.email || '';
  const userId = user?.id || '';

  rows.forEach(r => {
    if (byStatus[r.status] !== undefined) byStatus[r.status] += 1;
    else byStatus[r.status] = 1;
    if (r.nextFollowUpAt && new Date(r.nextFollowUpAt).getTime() < now && !FINAL_STATUSES.has(r.status)) {
      overdueFollowUps += 1;
    }
    if (
      (userEmail && r.assignedTo === userEmail)
      || (userId && (r.assignedToId === userId || r.assignedToUser?.id === userId))
    ) myCount += 1;
  });
  return { byStatus, overdueFollowUps, myCount, total: rows.length };
}

function personLabel(p) {
  if (!p) return '—';
  return `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.npi || p.id;
}

export default function EnrollmentsPage({ organizationId: scopedOrganizationId } = {}) {
  const user = useMemo(() => readStoredJson('credentialing_user', {}), []);
  const canBulkAssign = BULK_ASSIGN_ROLES.has(user.role);
  const canCreate = CREATE_ROLES.has(user.role);
  const canEdit = EDIT_ROLES.has(user.role);
  const [searchParams, setSearchParams] = useSearchParams();

  const mine = searchParams.get('mine') === '1';
  const overdue = searchParams.get('overdue') === '1';
  const view = overdue ? 'overdue' : (mine ? 'mine' : 'all');
  const q = searchParams.get('q') || '';
  const statusFilter = searchParams.get('status') || '';
  const payerId = searchParams.get('payerId') || '';
  const planId = searchParams.get('planId') || '';
  const providerId = searchParams.get('providerId') || '';
  const organizationId = scopedOrganizationId || searchParams.get('organizationId') || '';
  const practiceId = searchParams.get('practiceId') || '';
  const facilityId = searchParams.get('facilityId') || '';
  const assignedTo = searchParams.get('assignedTo') || '';
  const submittedFrom = searchParams.get('submittedFrom') || '';
  const submittedTo = searchParams.get('submittedTo') || '';
  const followUpFrom = searchParams.get('followUpFrom') || '';
  const followUpTo = searchParams.get('followUpTo') || '';
  const page = Number(searchParams.get('page') || '1') || 1;
  const pageSizeRaw = Number(searchParams.get('pageSize') || DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE;
  const pageSize = PAGE_SIZE_OPTIONS.includes(pageSizeRaw) ? pageSizeRaw : DEFAULT_PAGE_SIZE;

  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refs, setRefs] = useState({
    payers: [], plans: [], providers: [], organizations: [], practices: [], facilities: [], employees: []
  });
  const [selected, setSelected] = useState(new Set());
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [editProviders, setEditProviders] = useState([]);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [highlightingId, setHighlightingId] = useState('');
  const [bulkAssignee, setBulkAssignee] = useState('');
  const [localQ, setLocalQ] = useState(q);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [createProviders, setCreateProviders] = useState([]);
  const [createError, setCreateError] = useState('');
  const [activityEnrollmentId, setActivityEnrollmentId] = useState(null);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(() => Boolean(
    planId || practiceId || organizationId || assignedTo || submittedFrom || submittedTo || followUpFrom || followUpTo
  ));

  const patchParams = useCallback((updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const path = currentListPath('/enrollments', window.location.search);
    saveListReturn(LIST_KEYS.enrollments, path);
  }, [searchParams]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (localQ !== q) patchParams({ q: localQ || null, page: '1' });
    }, 300);
    return () => clearTimeout(t);
  }, [localQ, q, patchParams]);

  async function loadRefs() {
    try {
      const [payers, plans, providers, organizations, practices, facilities, employees] = await Promise.all([
        api.get('/payers', { params: { limit: 200 } }),
        api.get('/plans', { params: { limit: 500 } }),
        api.get('/providers', { params: { limit: 200 } }),
        api.get('/organizations', { params: { limit: 200 } }),
        api.get('/practices', { params: { limit: 200 } }),
        api.get('/facilities', { params: { limit: 200 } }),
        api.get('/employees', { params: { limit: 200 } })
      ]);
      setRefs({
        payers: payers.data,
        plans: plans.data,
        providers: providers.data,
        organizations: organizations.data,
        practices: practices.data,
        facilities: facilities.data,
        employees: employees.data
      });
    } catch {
      /* filters degrade gracefully */
    }
  }

  async function loadSummary() {
    try {
      const r = await api.get('/enrollments/summary');
      setSummary(r.data);
    } catch (e) {
      if (e.response?.status !== 404) throw e;
      const fallback = await api.get('/enrollments', { params: { limit: 100 } });
      const list = Array.isArray(fallback.data) ? fallback.data : (fallback.data?.data ?? []);
      setSummary(computeSummaryFromRows(list, user));
    }
  }

  const listParams = useMemo(() => ({
    page,
    pageSize,
    q: q || undefined,
    status: statusFilter || undefined,
    payerId: payerId || undefined,
    payerPlanId: planId || undefined,
    providerId: providerId || undefined,
    organizationId: organizationId || undefined,
    practiceId: practiceId || undefined,
    facilityId: facilityId || undefined,
    assignedTo: assignedTo || undefined,
    submittedFrom: submittedFrom || undefined,
    submittedTo: submittedTo || undefined,
    followUpFrom: followUpFrom || undefined,
    followUpTo: followUpTo || undefined,
    ...(mine ? { mine: 1 } : {}),
    ...(overdue ? { overdue: 1 } : {})
  }), [
    page, pageSize, q, statusFilter, payerId, planId, providerId, organizationId, practiceId,
    facilityId, assignedTo, submittedFrom, submittedTo, followUpFrom, followUpTo, mine, overdue
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await Promise.all([
        loadSummary().catch(() => {}),
        (async () => {
          const r = await api.get('/enrollments', { params: listParams });
          const parsed = parseListResponse(r.data);
          setRows(parsed.data);
          setTotal(parsed.total);
        })()
      ]);
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load enrollments.');
    } finally {
      setLoading(false);
    }
  }, [listParams, user]);

  useEffect(() => { loadRefs(); }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const editId = searchParams.get('edit');
    // Support both ?activity= and legacy/automation ?id= deep-links into the activity drawer.
    const activityId = searchParams.get('activity') || searchParams.get('id');
    if (activityId) {
      setActivityEnrollmentId(activityId);
      patchParams({ activity: null, id: null });
    } else if (editId) {
      openDetail(editId);
      patchParams({ edit: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once from deep-link
  }, []);

  function openActivity(id) {
    if (!id) return;
    setDetail(null);
    setEditForm(null);
    setCreateOpen(false);
    setActivityEnrollmentId(id);
    patchParams({ activity: id, id: null, page: String(page || 1) });
  }

  function closeActivity() {
    setActivityEnrollmentId(null);
    patchParams({ activity: null, id: null });
    load();
  }

  function onActivityEnrollmentUpdated(updated) {
    if (!updated?.id) return;
    setRows(prev => prev.map(r => (r.id === updated.id ? { ...r, ...updated, unreadActivityCount: 0 } : r)));
    if (detail?.id === updated.id) {
      setDetail(d => ({ ...d, ...updated }));
      setEditForm(detailToEditForm({ ...detail, ...updated }));
    }
  }

  const filteredPlans = useMemo(
    () => (payerId ? refs.plans.filter(p => p.payerId === payerId) : refs.plans),
    [refs.plans, payerId]
  );

  const filterFacilities = useMemo(
    () => (practiceId ? refs.facilities.filter(f => f.practiceId === practiceId) : refs.facilities),
    [refs.facilities, practiceId]
  );

  const filterProviders = useMemo(() => {
    if (!facilityId) return refs.providers;
    return refs.providers.filter(p =>
      (p.facilities || []).some(f => (f.facilityId || f.id || f.facility?.id) === facilityId)
      || p.facilityId === facilityId
    );
  }, [refs.providers, facilityId]);

  const createPlanOptions = useMemo(() => {
    const plans = createForm.payerId
      ? refs.plans.filter(p => p.payerId === createForm.payerId && (!p.status || p.status === 'ACTIVE'))
      : [];
    const qPlan = createForm.planSearch.trim().toLowerCase();
    if (!qPlan) return plans;
    return plans.filter(p => String(p.name || '').toLowerCase().includes(qPlan));
  }, [refs.plans, createForm.payerId, createForm.planSearch]);

  const createPayerOptions = useMemo(() => {
    const active = refs.payers.filter(p => !p.status || p.status === 'ACTIVE');
    const qPayer = createForm.payerSearch.trim().toLowerCase();
    if (!qPayer) return active;
    return active.filter(p => String(p.name || '').toLowerCase().includes(qPayer));
  }, [refs.payers, createForm.payerSearch]);

  const createFacilityOptions = useMemo(() => {
    let list = refs.facilities;
    if (organizationId) {
      list = list.filter(f => f.organizationId === organizationId
        || refs.practices.some(p => p.id === f.practiceId && p.organizationId === organizationId));
    }
    if (createForm.practiceId) list = list.filter(f => f.practiceId === createForm.practiceId);
    return list;
  }, [refs.facilities, refs.practices, createForm.practiceId, organizationId]);

  useEffect(() => {
    let cancelled = false;
    async function loadFacilityProviders() {
      if (!createForm.facilityId) {
        setCreateProviders([]);
        return;
      }
      try {
        const r = await api.get(`/directory/facilities/${createForm.facilityId}/providers`);
        if (cancelled) return;
        const list = Array.isArray(r.data) ? r.data : [];
        setCreateProviders(list.map(row => row.provider || row).filter(Boolean));
      } catch {
        if (!cancelled) setCreateProviders([]);
      }
    }
    loadFacilityProviders();
    return () => { cancelled = true; };
  }, [createForm.facilityId]);

  useEffect(() => {
    let cancelled = false;
    async function loadEditFacilityProviders() {
      if (!editForm?.facilityId) {
        setEditProviders([]);
        return;
      }
      try {
        const r = await api.get(`/directory/facilities/${editForm.facilityId}/providers`);
        if (cancelled) return;
        const list = Array.isArray(r.data) ? r.data : [];
        setEditProviders(list.map(row => row.provider || row).filter(Boolean));
      } catch {
        if (!cancelled) setEditProviders([]);
      }
    }
    loadEditFacilityProviders();
    return () => { cancelled = true; };
  }, [editForm?.facilityId]);

  const editPlanOptions = useMemo(() => {
    if (!editForm?.payerId) return [];
    return refs.plans.filter(p => {
      if (p.payerId !== editForm.payerId) return false;
      if (!p.status || p.status === 'ACTIVE') return true;
      return p.id === editForm.payerPlanId;
    });
  }, [refs.plans, editForm?.payerId, editForm?.payerPlanId]);

  const editFacilityOptions = useMemo(
    () => (editForm?.practiceId
      ? refs.facilities.filter(f => f.practiceId === editForm.practiceId)
      : refs.facilities),
    [refs.facilities, editForm?.practiceId]
  );

  function setView(next) {
    if (next === 'mine') patchParams({ mine: '1', overdue: null, page: '1' });
    else if (next === 'overdue') patchParams({ overdue: '1', mine: null, page: '1' });
    else patchParams({ mine: null, overdue: null, page: '1' });
  }

  function toggleStatusCard(status) {
    patchParams({
      status: statusFilter === status ? null : status,
      page: '1'
    });
  }

  function toggleRow(id) {
    setSelected(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function toggleAll(checked) {
    if (checked) setSelected(new Set(rows.map(r => r.id)));
    else setSelected(new Set());
  }

  function openCreate() {
    setCreateError('');
    setCreateForm({
      ...EMPTY_CREATE,
      assignedTo: user.email || '',
      organizationId: organizationId || ''
    });
    setCreateProviders([]);
    setCreateOpen(true);
  }

  function updateCreate(patch) {
    setCreateForm(prev => ({ ...prev, ...patch }));
  }

  async function submitCreate(e) {
    e.preventDefault();
    setCreateError('');
    if (!createForm.payerId) {
      setCreateError('Payer is required.');
      return;
    }
    if (!createForm.payerPlanId) {
      setCreateError('Payer plan is required.');
      return;
    }
    if (!createForm.facilityId) {
      setCreateError('Facility is required.');
      return;
    }
    setSaving(true);
    try {
      const body = {
        payerId: createForm.payerId,
        payerPlanId: createForm.payerPlanId,
        organizationId: createForm.organizationId || organizationId || null,
        practiceId: createForm.practiceId || null,
        facilityId: createForm.facilityId,
        providerId: createForm.providerId || null,
        subject: createForm.subject || null,
        assignedTo: createForm.assignedTo || null,
        status: createForm.status || 'NOT_STARTED',
        submittedAt: createForm.submittedAt || null,
        nextFollowUpAt: createForm.nextFollowUpAt || null,
        notes: createForm.notes || null
      };
      await api.post('/enrollments', body);
      setCreateOpen(false);
      setCreateForm(EMPTY_CREATE);
      await load();
    } catch (err) {
      setCreateError(err.response?.data?.error || 'Could not create enrollment.');
    } finally {
      setSaving(false);
    }
  }

  function detailToEditForm(row) {
    return {
      payerId: row?.payerPlan?.payerId || row?.payerPlan?.payer?.id || '',
      payerPlanId: row?.payerPlanId || row?.payerPlan?.id || '',
      practiceId: row?.practiceId || row?.practice?.id || '',
      facilityId: row?.facilityId || row?.facility?.id || '',
      providerId: row?.providerId || row?.provider?.id || '',
      subject: row?.subject || '',
      assignedTo: row?.assignedTo || '',
      status: row?.status || 'NOT_STARTED',
      submittedAt: dateInputValue(row?.submittedAt),
      lastFollowUpAt: dateInputValue(row?.lastFollowUpAt),
      nextFollowUpAt: dateInputValue(row?.nextFollowUpAt),
      notes: row?.notes || ''
    };
  }

  async function openDetail(id) {
    setActivityEnrollmentId(null);
    setCreateOpen(false);
    setDetailLoading(true);
    setEditError('');
    setDetail({ id });
    setEditForm(null);
    try {
      const r = await api.get(`/enrollments/${id}`);
      setDetail(r.data);
      setEditForm(detailToEditForm(r.data));
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load enrollment detail.');
      setDetail(null);
      setEditForm(null);
    } finally {
      setDetailLoading(false);
    }
  }

  function updateEdit(patch) {
    setEditForm(prev => (prev ? { ...prev, ...patch } : prev));
  }

  async function saveDetail(e) {
    e?.preventDefault?.();
    if (!detail?.id || !editForm) return;
    setSaving(true);
    setEditError('');
    setError('');
    if (!editForm.payerPlanId) {
      setEditError('Payer plan is required.');
      setSaving(false);
      return;
    }
    if (!editForm.facilityId) {
      setEditError('Facility is required.');
      setSaving(false);
      return;
    }
    const body = {
      notes: editForm.notes || '',
      subject: editForm.subject || null,
      assignedTo: editForm.assignedTo || null,
      lastFollowUpAt: editForm.lastFollowUpAt || null,
      nextFollowUpAt: editForm.nextFollowUpAt || null,
      payerId: editForm.payerId || null,
      payerPlanId: editForm.payerPlanId,
      practiceId: editForm.practiceId || null,
      facilityId: editForm.facilityId,
      providerId: editForm.providerId || null
    };
    try {
      let latest = detail;
      const r = await api.patch(`/enrollments/${detail.id}`, body);
      latest = r.data;
      // Lifecycle transitions use dedicated endpoints — not unrestricted status PATCH.
      if (editForm.status && editForm.status !== detail.status) {
        const map = {
          PREPARING: 'prepare',
          READY_TO_SUBMIT: 'ready',
          SUBMITTED: 'submit',
          ACKNOWLEDGED: 'acknowledge',
          PAYER_REVIEW: 'payer-review',
          ADDITIONAL_INFORMATION_NEEDED: 'request-information',
          APPROVED: 'approve',
          EFFECTIVE: 'effective',
          DENIED: 'reject',
          TERMINATED: 'terminate'
        };
        const action = map[editForm.status];
        if (!action) throw new Error(`Unsupported transition to ${editForm.status}`);
        const payload = {};
        if (action === 'submit') {
          payload.submittedAt = editForm.submittedAt || new Date().toISOString();
          payload.notes = 'Submission recorded from enrollment detail';
        }
        if (action === 'request-information') {
          payload.reason = editForm.notes || 'Additional information requested';
        }
        if (action === 'reject' || action === 'terminate') {
          payload.reason = editForm.notes || `${editForm.status} recorded`;
        }
        if (action === 'effective') {
          payload.effectiveAt = editForm.submittedAt || new Date().toISOString().slice(0, 10);
        }
        if (action === 'approve') {
          payload.notes = editForm.notes || 'Approval recorded';
        }
        const tr = await api.post(`/enrollments/${detail.id}/${action}`, payload);
        latest = tr.data;
      }
      setDetail(d => ({ ...d, ...latest }));
      setEditForm(detailToEditForm(latest));
      await load();
    } catch (err) {
      setEditError(err.response?.data?.error || err.message || 'Could not save enrollment.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleHighlight(row) {
    if (!canEdit || !row?.id || highlightingId) return;
    const next = !row.highlighted;
    setHighlightingId(row.id);
    setError('');
    setRows(prev => prev.map(r => (r.id === row.id ? { ...r, highlighted: next } : r)));
    try {
      const r = await api.patch(`/enrollments/${row.id}`, { highlighted: next });
      setRows(prev => prev.map(item => (item.id === row.id ? { ...item, ...r.data, highlighted: Boolean(r.data.highlighted) } : item)));
      if (detail?.id === row.id) {
        setDetail(d => ({ ...d, ...r.data, highlighted: Boolean(r.data.highlighted) }));
      }
    } catch (err) {
      setRows(prev => prev.map(item => (item.id === row.id ? { ...item, highlighted: row.highlighted } : item)));
      setError(err.response?.data?.error || 'Could not update highlight.');
    } finally {
      setHighlightingId('');
    }
  }

  async function bulkAssign() {
    if (!selected.size || !bulkAssignee) return;
    setSaving(true);
    setError('');
    try {
      await api.post('/enrollments/bulk-assign', {
        ids: [...selected],
        assignedTo: bulkAssignee
      });
      setSelected(new Set());
      setBulkAssignee('');
      await load();
    } catch (e) {
      setError(e.response?.data?.error || 'Bulk assign failed.');
    } finally {
      setSaving(false);
    }
  }

  const statusCounts = summary?.byStatus || summary?.counts || {};
  const overdueCount = summary?.overdueFollowUps ?? summary?.overdue ?? 0;
  const myCount = summary?.myCount ?? 0;
  const totalCount = summary?.total ?? total;

  const allowedStatuses = detail?.allowedTransitions?.length
    ? detail.allowedTransitions
    : ENROLLMENT_STATUS_ORDER;

  const colSpan = 9;
  const hasAdvancedFilters = Boolean(
    planId || practiceId || organizationId || submittedFrom || submittedTo || followUpTo || overdue
  );
  const hasActiveFilters = Boolean(
    q || statusFilter || payerId || facilityId || providerId || assignedTo || followUpFrom
    || planId || practiceId || organizationId || submittedFrom || submittedTo || followUpTo || mine || overdue
  );
  const rangeFrom = total === 0 ? 0 : ((page - 1) * pageSize) + 1;
  const rangeTo = Math.min(page * pageSize, total);

  function clearFilters() {
    setLocalQ('');
    patchParams({
      q: null, status: null, payerId: null, planId: null, providerId: null,
      organizationId: scopedOrganizationId || null, practiceId: null, facilityId: null,
      assignedTo: null, submittedFrom: null, submittedTo: null, followUpFrom: null, followUpTo: null,
      mine: null, overdue: null, page: '1'
    });
  }

  return (
    <div className={`page enr-page${organizationId ? ' org-record-page' : ''}`}>
      <header className="enr-page-head">
        <div className="enr-page-head-main">
          <nav className="enr-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Dashboard</Link>
            <span aria-hidden="true">›</span>
            <span>Enrollments</span>
          </nav>
          <h1>Credentialing enrollments</h1>
          <p>Search enrollments, narrow the worklist, and open a record to continue its workflow.</p>
        </div>
        <div className="enr-page-head-actions">
          <button
            type="button"
            className={`secondary enr-mine-btn${view === 'mine' ? ' is-active' : ''}`}
            onClick={() => setView(view === 'mine' ? 'all' : 'mine')}
            aria-pressed={view === 'mine'}
            title={myCount ? `${myCount} assigned to you` : 'Show enrollments assigned to me'}
          >
            <FileText size={15} aria-hidden="true" />
            My Enrollments
          </button>
          {canCreate && (
            <button type="button" className="primary" onClick={openCreate}>
              <Plus size={15} aria-hidden="true" /> Create New
            </button>
          )}
          <div className="enr-total-badge" title="Total enrollments matching current scope">
            <span>Total enrollments</span>
            <strong>{loading && !summary ? '—' : (totalCount ?? 0).toLocaleString()}</strong>
          </div>
        </div>
      </header>

      {error && <div className="error banner" role="alert">{error}</div>}

      <div className="enr-status-pills" role="toolbar" aria-label="Filter by enrollment status">
        {ENROLLMENT_STATUS_ORDER.map(status => {
          const tone = enrollmentStatusTone[status] || 'neutral';
          const count = statusCounts[status] ?? 0;
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              className={`enr-status-pill tone-${tone}${active ? ' is-active' : ''}`}
              onClick={() => toggleStatusCard(status)}
              title={`${labelForEnrollmentStatus(status)}: ${count}`}
              aria-label={`${labelForEnrollmentStatus(status)}: ${count}${active ? ' (active filter)' : ''}`}
              aria-pressed={active}
            >
              <span className="enr-status-dot" aria-hidden="true" />
              <span className="enr-status-count">{loading && !summary ? '—' : count}</span>
            </button>
          );
        })}
        {view === 'overdue' && (
          <button
            type="button"
            className="enr-status-pill tone-danger is-active"
            onClick={() => setView('all')}
            title={`Overdue follow-ups: ${overdueCount}`}
            aria-label={`Overdue follow-ups: ${overdueCount}`}
            aria-pressed
          >
            <span className="enr-status-dot" aria-hidden="true" />
            <span className="enr-status-count">{overdueCount}</span>
          </button>
        )}
      </div>

      <section className="panel table-panel enr-worklist-panel">
        <div className="enr-filter-bar">
          <div className="enr-filter-bar-left">
            <span className="enr-view-toggle" title="Table view" aria-hidden="true">
              <LayoutList size={16} />
            </span>
            <div className="search-box enr-search">
              <Search size={16} aria-hidden="true" />
              <input
                placeholder="Search payer, facility or provider..."
                value={localQ}
                onChange={e => setLocalQ(e.target.value)}
                aria-label="Search payer, facility or provider"
              />
            </div>
          </div>
          <div className="enr-filter-bar-right">
            <label className="enr-filter-control enr-date-control" title="Next follow-up from date">
              <CalendarDays size={14} aria-hidden="true" />
              <span className="sr-only">Dates</span>
              <input
                type="date"
                value={followUpFrom}
                onChange={e => patchParams({ followUpFrom: e.target.value || null, page: '1' })}
                aria-label="Follow-up from date"
              />
            </label>
            <select
              className="enr-filter-control"
              value={payerId}
              onChange={e => patchParams({ payerId: e.target.value || null, planId: null, page: '1' })}
              aria-label="All payers"
            >
              <option value="">All payers</option>
              {refs.payers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select
              className="enr-filter-control"
              value={facilityId}
              onChange={e => patchParams({ facilityId: e.target.value || null, providerId: null, page: '1' })}
              aria-label="All facilities"
            >
              <option value="">All facilities</option>
              {filterFacilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <select
              className="enr-filter-control"
              value={providerId}
              onChange={e => patchParams({ providerId: e.target.value || null, page: '1' })}
              aria-label="All providers"
            >
              <option value="">All providers</option>
              {(facilityId ? filterProviders : refs.providers).map(p => (
                <option key={p.id} value={p.id}>{personLabel(p)}</option>
              ))}
            </select>
            <select
              className="enr-filter-control"
              value={assignedTo}
              onChange={e => patchParams({ assignedTo: e.target.value || null, page: '1' })}
              aria-label="All assignees"
            >
              <option value="">All assignees</option>
              {refs.employees.map(emp => (
                <option key={emp.id} value={emp.email || emp.id}>{emp.name}</option>
              ))}
            </select>
            <button type="button" className="icon-button" onClick={load} title="Refresh" aria-label="Refresh">
              <RefreshCw size={16} />
            </button>
            <button
              type="button"
              className={`icon-button${view === 'overdue' ? ' is-active' : ''}`}
              onClick={() => setView(view === 'overdue' ? 'all' : 'overdue')}
              title="Overdue follow-ups"
              aria-label="Overdue follow-ups"
              aria-pressed={view === 'overdue'}
            >
              <AlertTriangle size={16} />
            </button>
            <button
              type="button"
              className={`icon-button${showAdvancedFilters || hasAdvancedFilters ? ' is-active' : ''}`}
              onClick={() => setShowAdvancedFilters(v => !v)}
              title="More filters"
              aria-label="More filters"
              aria-expanded={showAdvancedFilters || hasAdvancedFilters}
            >
              <Flag size={16} />
            </button>
            {hasActiveFilters && (
              <button type="button" className="text-link enr-clear-filters" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        </div>

        {(showAdvancedFilters || hasAdvancedFilters) && (
          <div className="enr-filters-advanced">
            <select value={planId} onChange={e => patchParams({ planId: e.target.value || null, page: '1' })} aria-label="Plan">
              <option value="">All plans</option>
              {filteredPlans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select
              value={practiceId}
              onChange={e => patchParams({
                practiceId: e.target.value || null,
                facilityId: null,
                providerId: null,
                page: '1'
              })}
              aria-label="Practice"
            >
              <option value="">All practices</option>
              {refs.practices.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select
              value={organizationId}
              disabled={Boolean(scopedOrganizationId)}
              onChange={e => patchParams({ organizationId: e.target.value || null, page: '1' })}
              aria-label="Organization"
            >
              <option value="">All organizations</option>
              {refs.organizations.map(o => <option key={o.id} value={o.id}>{o.legalName}</option>)}
            </select>
            <label>
              Submitted from
              <input type="date" value={submittedFrom} onChange={e => patchParams({ submittedFrom: e.target.value || null, page: '1' })} />
            </label>
            <label>
              Submitted to
              <input type="date" value={submittedTo} onChange={e => patchParams({ submittedTo: e.target.value || null, page: '1' })} />
            </label>
            <label>
              Follow-up to
              <input type="date" value={followUpTo} onChange={e => patchParams({ followUpTo: e.target.value || null, page: '1' })} />
            </label>
          </div>
        )}

        {canBulkAssign && selected.size > 0 && (
          <div className="enr-bulk-bar">
            <UserCheck size={16} />
            <span>{selected.size} selected</span>
            <select value={bulkAssignee} onChange={e => setBulkAssignee(e.target.value)}>
              <option value="">Assign to…</option>
              {refs.employees.map(emp => (
                <option key={emp.id} value={emp.email || emp.id}>{emp.name}</option>
              ))}
            </select>
            <button type="button" className="primary" disabled={!bulkAssignee || saving} onClick={bulkAssign}>
              Bulk assign
            </button>
            <button type="button" className="small-action" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        )}

        <div className="table-scroll table-cards enr-table-scroll">
          <table className="enr-table enr-table-premium">
            <thead>
              <tr>
                <th className="enr-check-col col-check">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={rows.length > 0 && selected.size === rows.length}
                    onChange={e => toggleAll(e.target.checked)}
                    disabled={!canBulkAssign}
                  />
                </th>
                <th className="col-payer">Payer</th>
                <th className="col-facility">Facilities</th>
                <th className="col-provider">Providers</th>
                <th className="col-last-fu">Last Followup</th>
                <th className="col-next-fu">Next Followup</th>
                <th className="col-days">Days Consumed</th>
                <th className="col-assignee">Assignee</th>
                <th className="action-head col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={colSpan} className="table-empty">Loading enrollments…</td></tr>
              ) : !rows.length ? (
                <tr>
                  <td colSpan={colSpan} className="table-empty">
                    <div className="empty-inline">
                      <FileText size={25} />
                      <b>No enrollments found</b>
                      <span>Adjust filters or add a new enrollment application.</span>
                    </div>
                  </td>
                </tr>
              ) : rows.map(row => {
                const payer = payerName(row);
                const facility = facilityName(row);
                const provider = providerName(row);
                const assignee = assigneeLabel(row);
                const days = daysConsumed(row);
                const lastFu = fmt(row.lastFollowUpAt);
                const nextFu = fmt(row.nextFollowUpAt);
                const tone = enrollmentStatusTone[row.status] || 'neutral';
                return (
                <tr
                  key={row.id}
                  className={`enr-row-clickable enr-row-tone-${tone}${row.highlighted ? ' enr-row-highlighted' : ''}`}
                  onClick={e => {
                    if (e.target.closest('input, button, a, label')) return;
                    openActivity(row.id);
                  }}
                >
                  <td className="col-check" onClick={e => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.has(row.id)}
                      onChange={() => toggleRow(row.id)}
                      disabled={!canBulkAssign}
                      aria-label={`Select ${row.applicationNo || row.id}`}
                    />
                  </td>
                  <td className="col-payer" data-label="Payer">
                    <button type="button" className="enr-cell-link" onClick={() => openActivity(row.id)}>
                      <CellText strong title={`${payer} · ${labelForEnrollmentStatus(row.status)}`}>{payer}</CellText>
                      {row.unreadActivityCount > 0 && (
                        <span className="enr-unread-dot" title={`${row.unreadActivityCount} unread`}>{row.unreadActivityCount}</span>
                      )}
                    </button>
                  </td>
                  <td className="col-facility" data-label="Facilities">
                    <button type="button" className="enr-cell-link" onClick={() => openActivity(row.id)}>
                      <CellText title={facility}>{facility}</CellText>
                    </button>
                  </td>
                  <td className="col-provider" data-label="Providers">
                    <button type="button" className="enr-cell-link" onClick={() => openActivity(row.id)}>
                      <CellText title={provider}>{provider}</CellText>
                    </button>
                  </td>
                  <td className="col-last-fu" data-label="Last Followup">
                    <button type="button" className="enr-cell-link" onClick={() => openActivity(row.id)}>
                      <span className="enr-date-plain">{lastFu}</span>
                    </button>
                  </td>
                  <td className="col-next-fu" data-label="Next Followup">
                    <button type="button" className="enr-cell-link" onClick={() => openActivity(row.id)}>
                      {row.nextFollowUpAt
                        ? <span className="enr-next-badge">{nextFu}</span>
                        : <span className="enr-date-plain">—</span>}
                    </button>
                  </td>
                  <td className="col-days" data-label="Days Consumed">
                    <button type="button" className="enr-cell-link" onClick={() => openActivity(row.id)}>
                      {days === '—'
                        ? <span className="enr-date-plain">—</span>
                        : <span className="enr-days-badge">{days} days</span>}
                    </button>
                  </td>
                  <td className="col-assignee" data-label="Assignee">
                    <button
                      type="button"
                      className="enr-cell-link enr-assignee-chip"
                      onClick={() => openActivity(row.id)}
                      title={assignee}
                    >
                      <span className="enr-assignee-avatar" aria-hidden="true">{assigneeInitials(assignee)}</span>
                      <span className="enr-assignee-name">{assignee}</span>
                    </button>
                  </td>
                  <td className="col-actions" data-label="Actions" onClick={e => e.stopPropagation()}>
                    <RowActions className="enr-row-actions">
                      <IconButton
                        icon={MessageSquare}
                        label={row.unreadActivityCount > 0 ? `Open activity (${row.unreadActivityCount} unread)` : 'Open activity'}
                        tone="history"
                        badge={row.unreadActivityCount}
                        onClick={() => openActivity(row.id)}
                      />
                      {canEdit && (
                        <IconButton
                          icon={row.highlighted ? Flag : AlertTriangle}
                          label={row.highlighted ? 'Remove highlight' : 'Highlight for attention'}
                          tone="alert"
                          active={!!row.highlighted}
                          disabled={highlightingId === row.id}
                          onClick={() => toggleHighlight(row)}
                        />
                      )}
                      <IconButton
                        icon={Pencil}
                        label="Edit enrollment"
                        tone="edit"
                        onClick={() => openDetail(row.id)}
                      />
                    </RowActions>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="enr-pager enr-pager-premium">
          <span className="enr-pager-range">
            Showing {rangeFrom} to {rangeTo} of {total.toLocaleString()} entries
          </span>
          <Pager
            page={page}
            total={total}
            pageSize={pageSize}
            onPage={p => patchParams({ page: String(p) })}
          />
          <div className="enr-page-size">
            <span>Show</span>
            <div className="enr-page-size-options" role="group" aria-label="Records per page">
              {PAGE_SIZE_OPTIONS.map(size => (
                <button
                  key={size}
                  type="button"
                  className={`enr-page-size-btn${pageSize === size ? ' is-active' : ''}`}
                  onClick={() => patchParams({ pageSize: String(size), page: '1' })}
                  aria-pressed={pageSize === size}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {createOpen && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setCreateOpen(false)}>
          <form className="record-modal enr-create-modal" onSubmit={submitCreate}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow">NEW ENROLLMENT</span>
                <h2>Add Enrollment</h2>
                <p className="muted" style={{ margin: '6px 0 0' }}>
                  Application number is generated automatically after save.
                </p>
              </div>
              <button type="button" className="icon-button" onClick={() => setCreateOpen(false)}><X size={20} /></button>
            </div>
            {createError && <div className="error banner" style={{ margin: '0 24px 12px' }}>{createError}</div>}
            <div className="form-grid enr-create-grid" style={{ padding: '0 24px 12px' }}>
              <label>
                <span className="enr-field-label">Search payers</span>
                <input
                  value={createForm.payerSearch}
                  onChange={e => updateCreate({ payerSearch: e.target.value })}
                  placeholder="Type to filter payers"
                />
              </label>
              <label>
                <span className="enr-field-label">Payer <span className="req">*</span></span>
                <select
                  required
                  value={createForm.payerId}
                  onChange={e => updateCreate({
                    payerId: e.target.value,
                    payerPlanId: '',
                    planSearch: ''
                  })}
                >
                  <option value="">Select payer</option>
                  {createPayerOptions.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="enr-field-label">Search plans</span>
                <input
                  value={createForm.planSearch}
                  onChange={e => updateCreate({ planSearch: e.target.value })}
                  placeholder="Type to filter plans"
                  disabled={!createForm.payerId}
                />
              </label>
              <label>
                <span className="enr-field-label">Payer Plan <span className="req">*</span></span>
                <select
                  required
                  value={createForm.payerPlanId}
                  onChange={e => updateCreate({ payerPlanId: e.target.value })}
                  disabled={!createForm.payerId}
                >
                  <option value="">Select plan</option>
                  {createPlanOptions.map(p => (
                    <option key={p.id} value={p.id}>{p.name}{p.planType ? ` (${p.planType})` : ''}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="enr-field-label">Practice</span>
                <select
                  value={createForm.practiceId}
                  onChange={e => updateCreate({
                    practiceId: e.target.value,
                    facilityId: '',
                    providerId: ''
                  })}
                >
                  <option value="">Select practice</option>
                  {refs.practices
                    .filter(p => !organizationId || p.organizationId === organizationId)
                    .map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
              </label>
              <label>
                <span className="enr-field-label">Facility <span className="req">*</span></span>
                <select
                  required
                  value={createForm.facilityId}
                  onChange={e => updateCreate({ facilityId: e.target.value, providerId: '' })}
                >
                  <option value="">Select facility</option>
                  {createFacilityOptions.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="enr-field-label">Provider <span className="muted">(optional)</span></span>
                <select
                  value={createForm.providerId}
                  onChange={e => updateCreate({ providerId: e.target.value })}
                  disabled={!createForm.facilityId}
                >
                  <option value="">Facility only (no provider)</option>
                  {createProviders.map(p => (
                    <option key={p.id} value={p.id}>{personLabel(p)}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="enr-field-label">Subject / Application Name</span>
                <input
                  value={createForm.subject}
                  onChange={e => updateCreate({ subject: e.target.value })}
                  placeholder="e.g. BCBS group enrollment"
                />
              </label>
              <label>
                <span className="enr-field-label">Assigned To</span>
                <select
                  value={createForm.assignedTo}
                  onChange={e => updateCreate({ assignedTo: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {refs.employees.map(emp => (
                    <option key={emp.id} value={emp.email || emp.id}>{emp.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="enr-field-label">Status</span>
                <select
                  value={createForm.status}
                  onChange={e => updateCreate({ status: e.target.value })}
                >
                  {ENROLLMENT_STATUS_ORDER.map(s => (
                    <option key={s} value={s}>{labelForEnrollmentStatus(s)}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="enr-field-label">Submitted Date</span>
                <input
                  type="date"
                  value={createForm.submittedAt}
                  onChange={e => updateCreate({ submittedAt: e.target.value })}
                />
              </label>
              <label>
                <span className="enr-field-label">Next Follow-up Date</span>
                <input
                  type="date"
                  value={createForm.nextFollowUpAt}
                  onChange={e => updateCreate({ nextFollowUpAt: e.target.value })}
                />
              </label>
              <label className="span-2">
                <span className="enr-field-label">Notes</span>
                <textarea
                  rows="3"
                  value={createForm.notes}
                  onChange={e => updateCreate({ notes: e.target.value })}
                />
              </label>
            </div>
            <div className="modal-footer">
              <span className="muted">
                {createForm.providerId
                  ? 'Enrollment will be linked to the selected provider and facility.'
                  : 'Without a provider, the facility remains the responsible entity.'}
              </span>
              <button type="button" className="secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
              <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : 'Create enrollment'}</button>
            </div>
          </form>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setDetail(null)}>
          <div className="record-modal enr-detail-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">EDIT ENROLLMENT</span>
                <h2>{detailLoading ? 'Loading…' : (detail.applicationNo || 'Enrollment')}</h2>
                <div className="enr-detail-badges">
                  {detail.status && <StatusBadge value={detail.status} />}
                  {detail.highlighted && <span className="enr-highlight-chip">Highlighted</span>}
                </div>
              </div>
              <button type="button" className="icon-button" onClick={() => setDetail(null)}><X size={20} /></button>
            </div>
            <div className="enr-detail-body">
            {detailLoading || !editForm ? (
              <p className="muted" style={{ padding: '20px 24px' }}>Loading enrollment…</p>
            ) : (
              <>
                {editError && <div className="error banner" style={{ margin: '0 24px 12px' }}>{editError}</div>}
                <div className="enr-detail-grid">
                  <div>
                    <b>Application #</b>
                    <span>{detail.applicationNo || '—'}</span>
                  </div>
                  <div>
                    <b>Subject</b>
                    <span>{subjectLabel(detail)}</span>
                  </div>
                  <div>
                    <b>Days Consumed</b>
                    <span>{daysConsumed(detail)}</span>
                  </div>
                  <div>
                    <b>Assignee</b>
                    <span>{assigneeLabel(detail)}</span>
                  </div>
                </div>
                <div className="form-grid enr-edit-grid" style={{ padding: '0 24px 12px' }}>
                  <label>
                    <span>Payer</span>
                    <select
                      value={editForm.payerId}
                      onChange={e => updateEdit({
                        payerId: e.target.value,
                        payerPlanId: ''
                      })}
                      disabled={!canEdit}
                    >
                      <option value="">Select payer</option>
                      {refs.payers.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Payer Plan <span className="req">*</span></span>
                    <select
                      required
                      value={editForm.payerPlanId}
                      onChange={e => updateEdit({ payerPlanId: e.target.value })}
                      disabled={!canEdit || !editForm.payerId}
                    >
                      <option value="">Select plan</option>
                      {editPlanOptions.map(p => (
                        <option key={p.id} value={p.id}>{p.name}{p.planType ? ` (${p.planType})` : ''}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Practice</span>
                    <select
                      value={editForm.practiceId}
                      onChange={e => updateEdit({
                        practiceId: e.target.value,
                        facilityId: '',
                        providerId: ''
                      })}
                      disabled={!canEdit}
                    >
                      <option value="">Select practice</option>
                      {refs.practices.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Facility <span className="req">*</span></span>
                    <select
                      required
                      value={editForm.facilityId}
                      onChange={e => updateEdit({ facilityId: e.target.value, providerId: '' })}
                      disabled={!canEdit}
                    >
                      <option value="">Select facility</option>
                      {editFacilityOptions.map(f => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Provider <span className="muted">(optional)</span></span>
                    <select
                      value={editForm.providerId}
                      onChange={e => updateEdit({ providerId: e.target.value })}
                      disabled={!canEdit || !editForm.facilityId}
                    >
                      <option value="">Facility only (no provider)</option>
                      {editProviders.map(p => (
                        <option key={p.id} value={p.id}>{personLabel(p)}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Assignee</span>
                    <select
                      value={editForm.assignedTo}
                      onChange={e => updateEdit({ assignedTo: e.target.value })}
                      disabled={!canEdit}
                    >
                      <option value="">Unassigned</option>
                      {refs.employees.map(emp => (
                        <option key={emp.id} value={emp.email || emp.id}>{emp.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="span-2">
                    Subject / Application Name
                    <input
                      value={editForm.subject}
                      onChange={e => updateEdit({ subject: e.target.value })}
                      disabled={!canEdit}
                    />
                  </label>
                  <label>
                    Next lifecycle status
                    <select
                      value={editForm.status}
                      onChange={e => updateEdit({ status: e.target.value })}
                      disabled={!canEdit}
                    >
                      {[detail.status, ...allowedStatuses.filter(s => s !== detail.status)].filter(Boolean).map(s => (
                        <option key={s} value={s}>{labelForEnrollmentStatus(s)}</option>
                      ))}
                    </select>
                    <span className="muted" style={{ fontSize: 12 }}>
                      Transitions use lifecycle APIs. Recording submission is not automated payer portal submit.
                      Attention: {detail.attention || '—'}
                    </span>
                  </label>
                  <label>
                    Submitted Date (for submit action)
                    <input
                      type="date"
                      value={editForm.submittedAt}
                      onChange={e => updateEdit({ submittedAt: e.target.value })}
                      disabled={!canEdit}
                    />
                  </label>
                  <label>
                    Last Follow-up
                    <input
                      type="date"
                      value={editForm.lastFollowUpAt}
                      onChange={e => updateEdit({ lastFollowUpAt: e.target.value })}
                      disabled={!canEdit}
                    />
                  </label>
                  <label>
                    Next Follow-up
                    <input
                      type="date"
                      value={editForm.nextFollowUpAt}
                      onChange={e => updateEdit({ nextFollowUpAt: e.target.value })}
                      disabled={!canEdit}
                    />
                  </label>
                  <label className="span-2">
                    Notes
                    <textarea
                      rows="4"
                      value={editForm.notes}
                      onChange={e => updateEdit({ notes: e.target.value })}
                      disabled={!canEdit}
                    />
                  </label>
                </div>
                {detail.statusHistory?.length > 0 && (
                  <div className="enr-history">
                    <b>Status history</b>
                    <ul>
                      {detail.statusHistory.map(h => (
                        <li key={h.id}>
                          <StatusBadge value={h.toStatus} />
                          <span className="muted">{new Date(h.createdAt).toLocaleString()}</span>
                          {h.fromStatus && <span className="muted">from {labelForEnrollmentStatus(h.fromStatus)}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <EnrollmentPacketPanel
                  enrollmentId={detail.id}
                  canReview={canEdit}
                  canWaive={PACKET_WAIVE_ROLES.has(user.role)}
                />
                <EnrollmentSubmissionPanel
                  enrollmentId={detail.id}
                  canManage={canEdit}
                  canExceptionalOverride={PACKET_OVERRIDE_ROLES.has(user.role)}
                />
                <IntegrationPanel
                  enrollmentId={detail.id}
                  providerId={detail.providerId || null}
                  canConfigure={PACKET_OVERRIDE_ROLES.has(user.role)}
                  canManageAuth={canEdit}
                />
                <EnrollmentRevalidationPanel
                  enrollmentId={detail.id}
                  canManage={canEdit}
                />
              </>
            )}
            </div>
            {!detailLoading && editForm && (
                <div className="modal-footer">
                  <span className="muted">Application # is read-only. Highlighting does not change status.</span>
                  <button type="button" className="secondary" onClick={() => setDetail(null)}>Close</button>
                  {canEdit && (
                    <button type="button" className="primary" disabled={saving} onClick={saveDetail}>{saving ? 'Saving…' : 'Save'}</button>
                  )}
                </div>
            )}
          </div>
        </div>
      )}

      {activityEnrollmentId && (
        <EnrollmentActivityDrawer
          enrollmentId={activityEnrollmentId}
          user={user}
          employees={refs.employees}
          onClose={closeActivity}
          onEnrollmentUpdated={onActivityEnrollmentUpdated}
        />
      )}
    </div>
  );
}

function buildPageItems(page, maxPage) {
  if (maxPage <= 7) {
    return Array.from({ length: maxPage }, (_, i) => i + 1);
  }
  const items = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(maxPage - 1, page + 1);
  if (start > 2) items.push('…');
  for (let i = start; i <= end; i += 1) items.push(i);
  if (end < maxPage - 1) items.push('…');
  items.push(maxPage);
  return items;
}

function Pager({ page, total, pageSize, onPage }) {
  const maxPage = Math.max(1, Math.ceil(total / pageSize) || 1);
  const items = buildPageItems(page, maxPage);
  const [goto, setGoto] = useState(String(page));

  useEffect(() => {
    setGoto(String(page));
  }, [page]);

  function submitGoto(e) {
    e.preventDefault();
    const next = Math.min(maxPage, Math.max(1, Number(goto) || 1));
    onPage(next);
  }

  return (
    <div className="enr-pager-nav" role="navigation" aria-label="Pagination">
      <button type="button" className="enr-pager-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      {items.map((item, idx) => (
        item === '…' ? (
          <span key={`e-${idx}`} className="enr-pager-ellipsis" aria-hidden="true">…</span>
        ) : (
          <button
            key={item}
            type="button"
            className={`enr-pager-btn enr-pager-num${page === item ? ' is-active' : ''}`}
            aria-current={page === item ? 'page' : undefined}
            onClick={() => onPage(item)}
          >
            {item}
          </button>
        )
      ))}
      <button type="button" className="enr-pager-btn" disabled={page >= maxPage} onClick={() => onPage(page + 1)}>
        Next
      </button>
      <form className="enr-goto" onSubmit={submitGoto}>
        <label htmlFor="enr-goto-page">Go to</label>
        <input
          id="enr-goto-page"
          type="number"
          min={1}
          max={maxPage}
          value={goto}
          onChange={e => setGoto(e.target.value)}
          aria-label="Go to page"
        />
      </form>
    </div>
  );
}
