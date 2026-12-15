import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Moon, Settings, Sun, UserRound, X } from 'lucide-react';
import AppSidebar from './AppSidebar';
import NotificationBell from '../common/NotificationBell';
import GlobalSearch from '../common/GlobalSearch';
import ToastViewport from '../common/ToastViewport';
import { ShellProvider, useShell } from './ShellContext';
import { NavigationHistoryProvider } from '../../navigation/NavigationHistoryContext';
import { roleLabel } from '../../utils/format';
import { readStoredJson, readStoredString } from '../../utils/storage';
import { getActiveTenantId, isPlatformAccessEnabled, setActiveTenantId, setPlatformAccess, logoutSession } from '../../api/client';

function ShellChrome({ children }) {
  const [mobile, setMobile] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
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
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    const nextUser = readStoredJson('credentialing_user', {});
    setUser(nextUser);
    setTenants(readStoredJson('credentialing_tenants', []));
    setMobile(false);
    // Cover sessions created before platform-access was persisted on login.
    if (nextUser?.role === 'ADMIN') {
      if (!isPlatformAccessEnabled()) setPlatformAccess(true);
      // ADMIN operates in authorized global scope — clear any stale client selection.
      if (getActiveTenantId()) {
        setActiveTenantId(null);
        setTenantId('');
        setTenantEpoch((value) => value + 1);
      } else {
        setTenantId('');
      }
      return;
    }
    setTenantId(readStoredString('credentialing_tenant_id'));
  }, [location.pathname]);

  const usableTenants = useMemo(() => {
    if (user?.role === 'ADMIN') return [];
    return (tenants || []).filter(t => t.usable);
  }, [tenants, user?.role]);

  const activeTenant = usableTenants.find(t => t.tenantId === tenantId) || usableTenants[0];

  // Non-ADMIN multi-membership users still need the client switcher.
  // Platform ADMIN no longer selects a client account for the main workspace.
  const tenantOptions = useMemo(() => {
    if (user?.role === 'ADMIN') return [];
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
  }, [usableTenants, tenantId, tenants, user?.role]);
  const showTenantSwitcher = user?.role !== 'ADMIN' && tenantOptions.length > 1;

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
                    disabled={tenantOptions.length === 0}
                    title={activeTenant?.tenant?.name || (tenantId ? `Current client · ${tenantId}` : 'No active client accounts available')}
                  >
                    {!tenantId && <option value="">{tenantOptions.length ? 'Select client…' : 'No client accounts'}</option>}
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
              <div className={`shell-user-menu${userMenuOpen ? ' is-open' : ''}`} ref={userMenuRef}>
                <button
                  type="button"
                  className="shell-user-chip shell-user-chip-btn"
                  onClick={() => setUserMenuOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                  title={user.name || 'Workspace User'}
                >
                  <div className="top-avatar">{(user.name || 'U').slice(0, 1).toUpperCase()}</div>
                  <div className="shell-user-meta">
                    <b title={user.name || 'Workspace User'}>{user.name || 'Workspace User'}</b>
                    <small>{roleLabel(user.role)}</small>
                  </div>
                  <ChevronDown size={14} className="shell-user-caret" aria-hidden="true" />
                </button>
                {userMenuOpen && (
                  <div className="shell-user-dropdown" role="menu" aria-label="Account menu">
                    <button
                      type="button"
                      role="menuitem"
                      className="shell-user-dropdown-item"
                      onClick={() => {
                        setUserMenuOpen(false);
                        nav('/notification-preferences');
                      }}
                    >
                      <UserRound size={15} aria-hidden="true" />
                      <span>Profile</span>
                    </button>
                    <div className="shell-user-dropdown-divider" role="separator" />
                    <button
                      type="button"
                      role="menuitem"
                      className="shell-user-dropdown-item is-danger"
                      onClick={handleLogout}
                      disabled={loggingOut}
                    >
                      <LogOut size={15} aria-hidden="true" />
                      <span>{loggingOut ? 'Logging out…' : 'Logout'}</span>
                    </button>
                  </div>
                )}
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
