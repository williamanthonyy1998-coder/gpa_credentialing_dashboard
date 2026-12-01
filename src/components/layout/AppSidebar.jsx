import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, Building2, Calendar, CheckSquare, ChevronLeft, ChevronRight, ClipboardCheck, CreditCard, Crown, FileText,
  FolderOpen, Gauge, Inbox, Landmark, MapPin, Plus, Settings, ShieldCheck, Stethoscope, Users
} from 'lucide-react';
import { organizationSections } from '../../config/resources';
import { resolveIcon } from './icons';
import { useShell } from './ShellContext';
import { readStoredJson } from '../../utils/storage';

const WORKSPACE_LINKS = [
  { to: '/', label: 'Overview', icon: Gauge, end: true },
  { to: '/clients', label: 'Client accounts', icon: Building2 },
  { to: '/organizations', label: 'Directory', icon: FolderOpen },
  { to: '/cases', label: 'Credentialing', icon: ClipboardCheck },
  { to: '/enrollments', label: 'Enrollments', icon: CreditCard },
  { to: '/intake', label: 'Intake', icon: Inbox },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/automation', label: 'Workflow Automation', icon: Activity },
  { to: '/employees', label: 'Employees & HR', icon: Users },
  { to: '/audit', label: 'Activity & Audit', icon: Activity }
];

const PORTAL_LINKS = [
  { to: '/portal', label: 'Portal overview', icon: Gauge, end: true },
  { to: '/portal/profile', label: 'Client profile', icon: Building2 },
  { to: '/portal/users', label: 'Users & invitations', icon: Users },
  { to: '/portal/organizations', label: 'Organizations', icon: Landmark },
  { to: '/portal/provider-intakes', label: 'Provider intakes', icon: Inbox },
  { to: '/portal/workflow', label: 'Enrollment workflow', icon: CreditCard },
  { to: '/organizations', label: 'Full directory', icon: FolderOpen },
  { to: '/credentials', label: 'Credentials', icon: FileText },
  { to: '/enrollments', label: 'Enrollments', icon: CreditCard }
];

const PROVIDER_PORTAL_LINKS = [
  { to: '/provider-portal', label: 'Overview', icon: Gauge, end: true },
  { to: '/provider-portal/intakes', label: 'My intakes', icon: Inbox }
];

const CLIENT_MGMT_LINKS = [
  { to: '/clients', label: 'All clients', icon: Building2, end: true },
  { to: '/organizations', label: 'Directory', icon: FolderOpen },
  { to: '/audit', label: 'Audit Log', icon: Activity }
];

const DIRECTORY_LINKS = [
  { to: '/organizations', label: 'Organizations', icon: Building2 },
  { to: '/practices', label: 'Practices', icon: Landmark },
  { to: '/facilities', label: 'Facilities', icon: MapPin },
  { to: '/providers', label: 'Providers', icon: Stethoscope },
  { to: '/payers', label: 'Payers', icon: ShieldCheck },
  { to: '/directories', label: 'Reference Data', icon: FolderOpen },
  { to: '/credentials', label: 'Credentials', icon: FileText },
  { to: '/documents', label: 'Documents', icon: FileText }
];

const CREDENTIALING_LINKS = [
  { to: '/cases', label: 'Cases', icon: ClipboardCheck },
  { to: '/credentials', label: 'Credentials', icon: FileText },
  { to: '/documents', label: 'Documents', icon: FileText },
  { to: '/providers', label: 'Providers', icon: Stethoscope },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare }
];

const ENROLLMENT_LINKS = [
  { to: '/enrollments', label: 'Applications', icon: CreditCard },
  { to: '/payers', label: 'Payers', icon: ShieldCheck },
  { to: '/plans', label: 'Payer Plans', icon: FileText },
  { to: '/directories/payerContacts', label: 'Payer Contacts', icon: Users },
  { to: '/directories/payerRequirements', label: 'Payer Requirements', icon: FileText },
  { to: '/providers', label: 'Providers', icon: Stethoscope },
  { to: '/practices', label: 'Practices', icon: Landmark },
  { to: '/tasks', label: 'Follow-ups', icon: CheckSquare }
];

const OPERATIONS_LINKS = [
  { to: '/intake', label: 'Intake', icon: Inbox },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/directories', label: 'Reference Data', icon: FolderOpen },
  { to: '/directories/quality', label: 'Directory Quality', icon: Activity },
  { to: '/credentialing-qa', label: 'Credentialing QA', icon: ShieldCheck },
  { to: '/automation', label: 'Workflow Automation', icon: Activity },
  { to: '/directories/billingEntities', label: 'Billing Entities', icon: Landmark },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/audit', label: 'Audit Log', icon: Activity },
  { to: '/documents', label: 'Documents', icon: FileText }
];

function NavBlock({ caption, links }) {
  const { secondarySidebarCollapsed } = useShell();

  return (
    <div className="dir-side-block">
      {caption && <div className="dir-side-caption">{caption}</div>}
      <nav className="ctx-nav-list" aria-label={caption || 'Module navigation'}>
        {links.map(item => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to + item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `ctx-nav-link ${isActive ? 'active' : ''}`}
              title={item.label}
              aria-label={item.label}
            >
              {Icon && <Icon size={15} strokeWidth={1.75} aria-hidden="true" />}
              <span className="ctx-nav-label">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

function OrgWorkspaceNav({ orgId }) {
  const { secondarySidebarCollapsed } = useShell();

  return (
    <>
      <NavBlock caption="DIRECTORY" links={DIRECTORY_LINKS.slice(0, 4)} />
      <div className="dir-side-block">
        <div className="dir-side-caption">ORGANIZATION</div>
        <nav className="ctx-nav-list" aria-label="Organization sections">
          {organizationSections.map(item => {
            const Icon = resolveIcon(item.icon);
            return (
              <NavLink
                key={item.key}
                to={`/organizations/${orgId}/${item.key}`}
                className={({ isActive }) => `ctx-nav-link ${isActive ? 'active' : ''}`}
                title={item.label}
                aria-label={item.label}
              >
                <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
                <span className="ctx-nav-label">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="dir-side-back">
          <NavLink
            to="/organizations"
            className="ctx-nav-link"
            title={secondarySidebarCollapsed ? 'All organizations' : undefined}
            aria-label="All organizations"
          >
            <Building2 size={15} strokeWidth={1.75} aria-hidden="true" />
            <span className="ctx-nav-label">All organizations</span>
          </NavLink>
        </div>
      </div>
    </>
  );
}

function DefaultSidebarNav() {
  const path = useLocation().pathname;
  const user = readStoredJson('credentialing_user', {});

  if (user.role === 'EXTERNAL_PROVIDER' || path.startsWith('/provider-portal')) {
    return <NavBlock caption="PROVIDER PORTAL" links={PROVIDER_PORTAL_LINKS} />;
  }
  if (user.role === 'CLIENT_USER' || path.startsWith('/portal')) {
    return <NavBlock caption="CLIENT PORTAL" links={PORTAL_LINKS} />;
  }

  const primaryLinks = [
    { to: '/', label: 'Overview', icon: Gauge, end: true },
    { to: '/practices', label: 'Directory', icon: FolderOpen,
      match: p => /^(\/organizations|\/practices|\/facilities|\/providers|\/payers|\/directories|\/credentials|\/documents|\/licenses|\/providerOrganizations)/.test(p) },
    { to: '/intake', label: 'Intake', icon: Inbox, match: p => p.startsWith('/intake') },
    { to: '/enrollments', label: 'Credentialing Enrollments', icon: ClipboardCheck,
      match: p => p.startsWith('/enrollments') || p.startsWith('/cases') || p.startsWith('/plans') || p.startsWith('/revalidation-ops') },
    { to: '/automation/calendar', label: 'Schedule', icon: Calendar,
      match: p => p.startsWith('/automation/calendar') },
    { to: '/clients', label: 'Portal', icon: Building2,
      match: p => p.startsWith('/clients') },
    { to: '/notification-preferences', label: 'Settings', icon: Settings,
      match: p => p.startsWith('/notification-preferences') || p.startsWith('/employees') },
    { to: '/audit', label: 'Reports', icon: FileText,
      match: p => p.startsWith('/audit') || p.startsWith('/credentialing-qa') }
  ];

  return (
    <div className="dir-side-block primary-sidebar-nav">
      <nav className="ctx-nav-list" aria-label="Main navigation">
        {primaryLinks.map(item => {
          const Icon = item.icon;
          const active = item.match ? item.match(path) : false;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `ctx-nav-link ${active || isActive ? 'active' : ''}`}
              title={item.label}
              aria-label={item.label}
            >
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              <span className="ctx-nav-label">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

function providerDisplayName(p) {
  return [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed provider';
}

function providerStatusLabel(status) {
  const value = String(status || '').toUpperCase();
  if (value === 'ACTIVE') return 'Active';
  if (value === 'INACTIVE') return 'Inactive';
  if (!value) return '';
  return value.replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());
}

/** Practice / Facility wizard nav — registered into the single AppSidebar via ShellContext. */
export function DirectoryEntityNav({
  entityType = 'PRACTICE',
  practices = [],
  selectedPracticeId,
  onSelectPractice,
  facilities = [],
  selectedFacilityId,
  onSelectFacility,
  onAddFacility,
  providers = [],
  selectedProviderId,
  onSelectProvider,
  providersLoading = false,
  providersError = '',
  steps = [],
  activeStepKey,
  onStepChange
}) {
  const nav = useNavigate();
  const { secondarySidebarCollapsed } = useShell();

  if (entityType === 'PROVIDER') {
    return (
      <div className="dir-side-block">
        <div className="dir-side-caption row">
          <span>PROVIDERS</span>
          <button
            type="button"
            className="icon-mini"
            onClick={() => nav('/providers/new/profile')}
            aria-label="Add provider"
            title="Add provider"
          >
            <Plus size={14} />
          </button>
        </div>
        <select
          className="dir-practice-select"
          value={selectedProviderId || ''}
          onChange={e => onSelectProvider?.(e.target.value)}
          aria-label="Select provider"
          title={secondarySidebarCollapsed ? 'Select provider' : undefined}
          tabIndex={secondarySidebarCollapsed ? -1 : undefined}
          aria-hidden={secondarySidebarCollapsed || undefined}
        >
          <option value="">Select provider…</option>
          {providers.map(p => (
            <option key={p.id} value={p.id}>
              {providerDisplayName(p)}
            </option>
          ))}
        </select>
        <nav className="dir-step-nav" style={{ marginTop: 10 }} aria-label="Provider steps">
          {steps.map((s, i) => (
            <button
              key={s.key}
              type="button"
              className={`dir-step ${activeStepKey === s.key ? 'active' : ''}`}
              onClick={() => onStepChange?.(s.key)}
              title={secondarySidebarCollapsed ? s.label : undefined}
              aria-label={s.label}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span className="dir-step-label">{s.label}</span>
            </button>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <>
      <div className="dir-side-block">
        <div className="dir-side-caption row">
          <span>PRACTICE</span>
          <button
            type="button"
            className="icon-mini"
            onClick={() => nav('/practices/new/profile')}
            aria-label="Add practice"
            title="Add practice"
          >
            <Plus size={14} />
          </button>
        </div>
        <select
          className="dir-practice-select"
          value={selectedPracticeId || ''}
          onChange={e => onSelectPractice?.(e.target.value)}
          aria-label="Select practice"
          title={secondarySidebarCollapsed ? 'Select practice' : undefined}
          tabIndex={secondarySidebarCollapsed ? -1 : undefined}
          aria-hidden={secondarySidebarCollapsed || undefined}
        >
          <option value="">Select practice…</option>
          {practices.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>

        {entityType === 'PRACTICE' && (
          <nav className="dir-step-nav" aria-label="Practice steps">
            {steps.map((s, i) => (
              <button
                key={s.key}
                type="button"
                className={`dir-step ${activeStepKey === s.key ? 'active' : ''}`}
                onClick={() => onStepChange?.(s.key)}
                title={secondarySidebarCollapsed ? s.label : undefined}
                aria-label={s.label}
              >
                <span>{String(i + 1).padStart(2, '0')}</span>
                <span className="dir-step-label">{s.label}</span>
              </button>
            ))}
          </nav>
        )}
      </div>

      <div className="dir-side-block">
        <div className="dir-side-caption row">
          <span>FACILITIES</span>
          <button
            type="button"
            className="icon-mini"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (onAddFacility) onAddFacility();
              else nav('/facilities/new/profile');
            }}
            aria-label="Add facility"
            title="Add facility"
          >
            <Plus size={14} />
          </button>
        </div>
        <div className="dir-facility-list">
          {facilities.map(f => (
            <button
              key={f.id}
              type="button"
              className={`dir-facility-item ${selectedFacilityId === f.id ? 'active' : ''}`}
              onClick={() => onSelectFacility?.(f.id)}
              title={f.name}
              aria-label={f.name}
            >
              <Crown size={13} className="crown" aria-hidden="true" />
              <span className="truncate dir-item-label">{f.name}</span>
              <span className={`mini-dot ${f.status === 'ACTIVE' ? 'green' : ''}`} />
            </button>
          ))}
          {!facilities.length && <div className="dir-empty">No facilities yet</div>}
        </div>
      </div>

      {entityType === 'FACILITY' && (
        <div className="dir-side-block">
          <div className="dir-side-caption">INDIVIDUAL PROVIDERS</div>
          <div className="dir-provider-list" aria-label="Providers assigned to selected facility">
            {providersLoading && <div className="dir-empty">Loading providers…</div>}
            {!providersLoading && providersError && (
              <div className="dir-empty dir-empty-error" role="alert">{providersError}</div>
            )}
            {!providersLoading && !providersError && !selectedFacilityId && (
              <div className="dir-empty">Select a facility to view providers.</div>
            )}
            {!providersLoading && !providersError && selectedFacilityId && !providers.length && (
              <div className="dir-empty">No providers assigned to this facility.</div>
            )}
            {!providersLoading && !providersError && providers.map(p => {
              const active = selectedProviderId === p.id;
              const status = String(p.status || '').toUpperCase();
              const name = providerDisplayName(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`dir-provider-item ${active ? 'active' : ''}`}
                  onClick={() => onSelectProvider?.(p.id)}
                  title={name}
                  aria-label={name}
                >
                  <Stethoscope size={13} className="dir-provider-icon" aria-hidden="true" />
                  <span className="dir-provider-copy dir-item-label">
                    <span className="dir-provider-name truncate">{name}</span>
                    {(p.primarySpecialty || status) && (
                      <span className="dir-provider-meta truncate">
                        {[p.primarySpecialty, providerStatusLabel(status)].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </span>
                  <span className={`mini-dot ${status === 'ACTIVE' ? 'green' : ''}`} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {entityType === 'FACILITY' && (
        <div className="dir-side-block">
          <nav className="dir-step-nav" aria-label="Facility steps">
            {steps.map((s, i) => (
              <button
                key={s.key}
                type="button"
                className={`dir-step ${activeStepKey === s.key ? 'active' : ''}`}
                onClick={() => onStepChange?.(s.key)}
                title={secondarySidebarCollapsed ? s.label : undefined}
                aria-label={s.label}
              >
                <span>{String(i + 1).padStart(2, '0')}</span>
                <span className="dir-step-label">{s.label}</span>
              </button>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}

function SidebarCollapseToggle() {
  const { secondarySidebarCollapsed, toggleSecondarySidebar } = useShell();
  const label = secondarySidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <div className="sidebar-collapse-bar">
      <button
        type="button"
        className="sidebar-collapse-toggle"
        onClick={toggleSecondarySidebar}
        aria-expanded={!secondarySidebarCollapsed}
        aria-controls="app-secondary-sidebar"
        title={label}
        aria-label={label}
      >
        {secondarySidebarCollapsed
          ? <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
          : <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />}
      </button>
    </div>
  );
}

export default function AppSidebar() {
  const { contextualNav, secondarySidebarCollapsed } = useShell();

  return (
    <aside
      id="app-secondary-sidebar"
      className={`app-sidebar dir-side${secondarySidebarCollapsed ? ' is-collapsed' : ''}`}
      aria-label="Module navigation"
      data-collapsed={secondarySidebarCollapsed ? 'true' : 'false'}
    >
      <div className="gpa-sidebar-brand" aria-label="GPA Credentialing">
        <div className="gpa-sidebar-brand-mark" aria-hidden="true">
          <ShieldCheck size={21} strokeWidth={2.1} />
        </div>
        <div className="gpa-sidebar-brand-copy">
          <span className="gpa-sidebar-brand-name">GPA</span>
          <span className="gpa-sidebar-brand-subtitle">CREDENTIALING</span>
        </div>
        <SidebarCollapseToggle />
      </div>
      <div className="app-sidebar-scroll">
        <><DefaultSidebarNav />{contextualNav && <div className="sidebar-contextual-section">{contextualNav}</div>}</>
      </div>
    </aside>
  );
}
