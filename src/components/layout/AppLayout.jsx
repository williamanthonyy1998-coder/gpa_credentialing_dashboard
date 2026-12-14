import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Settings, X, Sun, Moon, LogOut } from 'lucide-react';
import AppSidebar from './AppSidebar';
import NotificationBell from '../common/NotificationBell';
import GlobalSearch from '../common/GlobalSearch';
import ToastViewport from '../common/ToastViewport';
import { ShellProvider, useShell } from './ShellContext';
import { NavigationHistoryProvider } from '../../navigation/NavigationHistoryContext';
import { roleLabel } from '../../utils/format';
import { readStoredJson, readStoredString } from '../../utils/storage';
import api, { getActiveTenantId, isPlatformAccessEnabled, setActiveTenantId, setPlatformAccess, logoutSession } from '../../api/client';

function ShellChrome({ children }) {
  const [mobile, setMobile] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('gpa_credentialing_theme') || 'dark'; }
    catch { return 'dark'; }
  });
  const location = useLocation();
  const nav = useNavigate();
  const { hideTopbar, secondarySidebarCollapsed } = useShell();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('gpa_credentialing_theme', theme); } catch { /* storage may be unavailable */ }
  }, [theme]);
  const [user, setUser] = useState(() => readStoredJson('credentialing_user', {}));
  const [tenants, setTenants] = useState(() => readStoredJson('credentialing_tenants', []));
  const [tenantId, setTenantId] = useState(() => readStoredString('credentialing_tenant_id'));
  const [tenantEpoch, setTenantEpoch] = useState(0);
  const [platformClients, setPlatformClients] = useState([]);
  const [platformClientsLoaded, setPlatformClientsLoaded] = useState(false);
  const [platformClientsLoading, setPlatformClientsLoading] = useState(false);
  const [platformClientsError, setPlatformClientsError] = useState('');

  useEffect(() => {
    const fn = () => nav('/login');
    window.addEventListener('credentialing:logout', fn);
    return () => window.removeEventListener('credentialing:logout', fn);
  }, [nav]);

  useEffect(() => {
    const onTenant = () => {
      setTenantId(readStoredString('credentialing_tenant_id'));
      setTenants(readStoredJson('credentialing_tenants', []));
      setTenantEpoch(v => v + 1);
    };
    window.addEventListener('credentialing:tenant-changed', onTenant);
    return () => window.removeEventListener('credentialing:tenant-changed', onTenant);
  }, []);

  useEffect(() => {
    const nextUser = readStoredJson('credentialing_user', {});
    setUser(nextUser);
    setTenants(readStoredJson('credentialing_tenants', []));
    setTenantId(readStoredString('credentialing_tenant_id'));
    setMobile(false);
    // Cover sessions created before platform-access was persisted on login.
    if (nextUser?.role === 'ADMIN' && !isPlatformAccessEnabled()) {
      setPlatformAccess(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (user?.role !== 'ADMIN') {
      setPlatformClients([]);
      setPlatformClientsLoaded(false);
      return undefined;
    }

    let cancelled = false;
    const refreshPlatformClients = async () => {
      setPlatformClientsLoading(true);
      setPlatformClientsError('');
      try {
        const r = await api.get('/clients', { params: { status: 'ACTIVE', pageSize: 100 } });
        if (cancelled) return;
        const rows = (r.data?.data || []).map((c) => ({
          tenantId: c.id,
          usable: true,
          platform: true,
          tenant: { id: c.id, name: c.name, slug: c.slug, status: c.status }
        }));
        setPlatformClients(rows);
        setPlatformClientsLoaded(true);
        setPlatformClientsError('');

        // A tenant that is no longer ACTIVE must not remain selected in the
        // platform admin's tenant context (X-Tenant-Id).
        const current = getActiveTenantId();
        if (current && !rows.some((row) => row.tenantId === current)) {
          setActiveTenantId(null);
          setTenantId('');
          setTenantEpoch((value) => value + 1);
        }
        const nextCurrent = getActiveTenantId();
        if (!nextCurrent && rows.length === 1) {
          setActiveTenantId(rows[0].tenantId);
          setTenantId(rows[0].tenantId);
        }
      } catch {
        if (!cancelled) {
          setPlatformClients([]);
          setPlatformClientsLoaded(false);
          setPlatformClientsError('Unable to load client accounts. Check your session and platform permissions.');
        }
      } finally {
        if (!cancelled) setPlatformClientsLoading(false);
      }
    };

    refreshPlatformClients();
    window.addEventListener('credentialing:clients-changed', refreshPlatformClients);
    return () => {
      cancelled = true;
      window.removeEventListener('credentialing:clients-changed', refreshPlatformClients);
    };
  }, [user?.role]);

  const usableTenants = useMemo(() => {
    const memberships = (tenants || []).filter(t => t.usable);
    if (user?.role !== 'ADMIN') return memberships;
    // Once the platform client list is loaded, it is authoritative: do not
    // re-add suspended/inactive clients through older membership metadata.
    if (platformClientsLoaded) return platformClients;
    return memberships;
  }, [tenants, platformClients, platformClientsLoaded, user?.role]);

  const activeTenant = usableTenants.find(t => t.tenantId === tenantId) || usableTenants[0];

  // Keep the platform client selector present for ADMIN users. If the live
  // client list is temporarily unavailable, retain the login membership cache
  // and the currently selected tenant as a display-only fallback; never invent
  // additional selectable client accounts.
  const tenantOptions = useMemo(() => {
    const options = [...usableTenants];
    if (tenantId && !options.some((t) => String(t.tenantId) === String(tenantId))) {
      const cached = (tenants || []).find((t) => String(t.tenantId) === String(tenantId));
      options.unshift(cached || {
        tenantId,
        usable: false,
        tenant: { id: tenantId, name: `Current client · ${tenantId}` }
      });
    }
    return options;
  }, [usableTenants, tenantId, tenants]);
  const showTenantSwitcher = user?.role === 'ADMIN' || tenantOptions.length > 1;

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutSession();
      nav('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  function onTenantChange(e) {
    const next = e.target.value;
    setActiveTenantId(next || null);
    setTenantId(next || '');
    // Force remount of tenant-scoped views so stale responses cannot paint into the new tenant.
    setTenantEpoch(v => v + 1);
    const role = readStoredJson('credentialing_user', {})?.role;
    nav(role === 'CLIENT_USER' ? '/portal' : '/');
  }

  const crumbs = location.pathname.split('/').filter(Boolean);
  const crumbLabel = crumbs.length === 0 ? 'Dashboard' : crumbs[0].replace(/-/g, ' ');

  return (
    <div className={`app-shell unified-shell${secondarySidebarCollapsed ? ' secondary-sidebar-collapsed' : ''}`}>
      <div className={`shell-module-wrap${mobile ? ' show' : ''}`}>
        <button type="button" className="icon-button close-nav shell-close-ctx" onClick={() => setMobile(false)} aria-label="Close menu">
          <X size={18} />
        </button>
        <AppSidebar />
      </div>
      {mobile && (
        <div
          className="mobile-scrim"
          onClick={() => setMobile(false)}
          onKeyDown={e => e.key === 'Escape' && setMobile(false)}
          role="presentation"
          aria-hidden="true"
        />
      )}

      <div className="shell-main">
        {!hideTopbar && (
          <header className={`topbar shell-topbar${showTenantSwitcher ? ' has-tenant-switcher' : ''}`}>
            <button type="button" className="icon-button mobile-menu" onClick={() => setMobile(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <div className="crumb">
              GPA eClinic <span>/</span> <b style={{ textTransform: 'capitalize' }}>{crumbLabel}</b>
            </div>
            {(showTenantSwitcher || tenantOptions.length > 0) && (
              <label className="tenant-switcher" title="Active client account">
                <span className="sr-only">Active client account</span>
                {showTenantSwitcher ? (
                  <select
                    value={tenantId || ''}
                    onChange={onTenantChange}
                    aria-label="Select client account"
                    disabled={platformClientsLoading || tenantOptions.length === 0}
                    title={platformClientsError || activeTenant?.tenant?.name || (tenantId ? `Current client · ${tenantId}` : 'No active client accounts available')}
                  >
                    {!tenantId && <option value="">{platformClientsLoading ? 'Loading client accounts…' : platformClientsError ? 'Client accounts unavailable' : tenantOptions.length ? 'Select client…' : 'No client accounts'}</option>}
                    {tenantOptions.map((t) => (
                      <option key={t.tenantId} value={t.tenantId} disabled={t.usable === false && String(t.tenantId) !== String(tenantId)}>
                        {t.tenant?.name || t.tenantId}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="tenant-switcher-label" title={activeTenant?.tenant?.name || 'Tenant'}>{activeTenant?.tenant?.name || 'Tenant'}</span>
                )}
              </label>
            )}
            <GlobalSearch />
            <div className="topbar-right">
              <button
                type="button"
                className="icon-button theme-toggle"
                title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                aria-pressed={theme === 'dark'}
                onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
              >
                {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
              <button type="button" className="icon-button" title="Settings" aria-label="Settings" onClick={() => nav('/notification-preferences')}>
                <Settings size={17} />
              </button>
              <NotificationBell />
              <div className="shell-user-chip">
                <div className="top-avatar">{(user.name || 'U').slice(0, 1).toUpperCase()}</div>
                <div className="shell-user-meta">
                  <b title={user.name || 'Workspace User'}>{user.name || 'Workspace User'}</b>
                  <small>{roleLabel(user.role)}</small>
                </div>
              </div>
              <button
                type="button"
                className="shell-logout-btn"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Log out"
                aria-label="Log out"
              >
                <LogOut size={16} aria-hidden="true" />
                <span>{loggingOut ? 'Logging out…' : 'Logout'}</span>
              </button>
            </div>
          </header>
        )}
        {hideTopbar && (
          <button type="button" className="icon-button mobile-menu shell-mobile-float" onClick={() => setMobile(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
        )}
        <div className="shell-content scroll-region" key={`tenant-${tenantEpoch}-${tenantId}`}>
          {children}
        </div>
        <ToastViewport />
      </div>
    </div>
  );
}

export default function AppLayout({ children }) {
  return (
    <ShellProvider>
      <NavigationHistoryProvider>
        <ShellChrome>{children}</ShellChrome>
      </NavigationHistoryProvider>
    </ShellProvider>
  );
}
