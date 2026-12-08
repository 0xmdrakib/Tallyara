'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutDashboard, Layers, Activity, ArrowLeftRight, Filter, Repeat2, Compass, Code2, Settings2, ChevronDown, ChevronRight, Plus, Search, Bell, ArrowUpRight, ArrowRight, CalendarDays, Download, RefreshCw, Menu, X, Check, AlertCircle, Globe2, ShieldCheck } from 'lucide-react';
import type { ConfigResponse, DataResponse, AnalyticsEvent } from '@/lib/types';
import { metrics, periodBounds, selectEvents } from '@/lib/analytics';
import { api, Modal, downloadCsv, type View, type Workspace } from './ui';
import { Overview } from './overview';
import { Events, Transactions, Acquisition } from './activity';
import { Funnels, Retention } from './audiences';
import { Apps, AppForm } from './apps';
import { Integration } from './integration';
import { Settings } from './settings';
const navigation = [
  { name: 'Overview', icon: LayoutDashboard }, { name: 'Apps', icon: Layers }, { name: 'Events', icon: Activity }, { name: 'Transactions', icon: ArrowLeftRight },
  { name: 'Funnels', icon: Filter }, { name: 'Retention', icon: Repeat2 }, { name: 'Acquisition', icon: Compass },
] as const;
const subtitles: Record<View, string> = { Overview: 'A clearer view of your ecosystem.', Apps: 'Every app you build. One place to understand it.', Events: 'Every meaningful interaction, in focus.', Transactions: 'Follow every action from intent to confirmation.', Funnels: 'Understand the journey. Improve the outcome.', Retention: 'Build something people come back to.', Acquisition: 'Know where your next great user comes from.', Integration: 'Connect once. Understand everything.', Settings: 'Make this workspace your own.' };
export function Dashboard() {
  const [view, updateView] = useState<View>('Overview'); const [days, setDays] = useState(30); const [appId, setAppId] = useState('');
  const [configError, setConfigError] = useState('');
  const [config, setConfig] = useState<ConfigResponse | null>(null); const [data, setData] = useState<DataResponse | null>(null);
  const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [adding, setAdding] = useState(false); const [searchOpen, setSearchOpen] = useState(false); const [search, setSearch] = useState(''); const [statusOpen, setStatusOpen] = useState(false); const [workspaceOpen, setWorkspaceOpen] = useState(false); const [mobile, setMobile] = useState(false); const [toast, setToast] = useState(''); const [autoRefresh, setAutoRefresh] = useState(true);
  const requestEpoch = useRef(0);
  const workspaceRef = useRef<HTMLDivElement>(null); const statusRef = useRef<HTMLDivElement>(null); const statusTriggerRef = useRef<HTMLButtonElement>(null);
  const [smallScreen, setSmallScreen] = useState(false);
  useEffect(() => { const media = window.matchMedia('(max-width: 850px)'); const sync = () => setSmallScreen(media.matches); sync(); media.addEventListener('change', sync); return () => media.removeEventListener('change', sync); }, []);
  useEffect(() => { if (!smallScreen || !mobile) return; const previous = document.body.style.overflow; document.body.style.overflow = 'hidden'; const close = (e: KeyboardEvent) => { if (e.key === 'Escape' && !workspaceOpen && !statusOpen) setMobile(false); }; window.addEventListener('keydown', close); return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', close); }; }, [smallScreen, mobile, workspaceOpen, statusOpen]);
  useEffect(() => {
    if (!workspaceOpen && !statusOpen) return;
    const outside = (e: PointerEvent) => { const target = e.target; if (!(target instanceof Node)) return; if (workspaceOpen && !workspaceRef.current?.contains(target)) setWorkspaceOpen(false); if (statusOpen && !statusRef.current?.contains(target) && !statusTriggerRef.current?.contains(target)) setStatusOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setWorkspaceOpen(false); setStatusOpen(false); } };
    document.addEventListener('pointerdown', outside); window.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', escape); };
  }, [workspaceOpen, statusOpen]);
  const notify = useCallback((text: string) => setToast(text), []);
  const setView = useCallback((v: View) => { updateView(v); setMobile(false); setWorkspaceOpen(false); setStatusOpen(false); if (v === 'Apps') setAppId(''); const hash = '#' + v.toLowerCase(); if (window.location.hash !== hash) window.history.pushState(null, '', hash); window.scrollTo({ top: 0, behavior: 'smooth' }); }, []);
  const reloadConfig = useCallback(async () => { const c = await api<ConfigResponse>('/api/config'); setConfig(c); setConfigError(''); }, []);
  useEffect(() => {
    const syncView = () => { const hash = window.location.hash.slice(1); const nav = [...navigation.map(n => n.name), 'Integration', 'Settings'].find(v => v.toLowerCase() === hash); updateView((nav as View) || 'Overview'); setMobile(false); }; syncView();
    window.addEventListener('popstate', syncView); window.addEventListener('hashchange', syncView);
    void reloadConfig().catch(e => setConfigError(e instanceof Error ? e.message : 'Could not load workspace.'));
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setSearchOpen(s => !s); } };
    window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); window.removeEventListener('popstate', syncView); window.removeEventListener('hashchange', syncView); };
  }, [reloadConfig]);
  useEffect(() => { if (config?.settings.defaultDays) setDays(config.settings.defaultDays); }, [config?.settings.defaultDays]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4500); return () => clearTimeout(timer); }, [toast]);
  const loadData = useCallback(async (force = false) => {
    if (!config?.connection.configured) return;
    const epoch = ++requestEpoch.current; setLoading(true); setError('');
    try { const result = await api<DataResponse>(`/api/analytics?days=${days}${appId ? '&app=' + encodeURIComponent(appId) : ''}${force ? '&refresh=1' : ''}`); if (epoch === requestEpoch.current) setData(result); }
    catch (e) { if (epoch === requestEpoch.current) setError(e instanceof Error ? e.message : 'Analytics could not be loaded.'); }
    finally { if (epoch === requestEpoch.current) setLoading(false); }
  }, [config?.connection.configured, config?.connection.projectId, config?.connection.region, config?.apps, days, appId]);
  useEffect(() => { setData(null); setLoading(false); setError(''); void loadData(); return () => { requestEpoch.current++; }; }, [loadData]);
  useEffect(() => { if (!autoRefresh || !config?.connection.configured) return; const timer = setInterval(() => void loadData(), 120000); return () => clearInterval(timer); }, [autoRefresh, config?.connection.configured, loadData]);
  const allEvents = useMemo<AnalyticsEvent[]>(() => data?.events ?? [], [data]);
  const apps = useMemo(() => config?.apps ?? [], [config]);
  const now = useMemo(() => new Date(), [allEvents]);
  const bounds = useMemo(() => periodBounds(days, now), [days, now]);
  const events = useMemo(() => selectEvents(allEvents, appId, bounds.start, bounds.end), [allEvents, appId, bounds]);
  const previous = useMemo(() => selectEvents(allEvents, appId, bounds.previousStart, bounds.previousEnd), [allEvents, appId, bounds]);
  const openAppForm = () => {
    setMobile(false);
    if (config?.authenticated && config.storageReady) {
      setAdding(true);
    } else if (config?.authenticated) {
      notify('Workspace storage is not configured yet.');
    } else if (config?.signInAvailable) {
      window.location.assign('/sign-in');
    } else {
      notify('Google sign-in is not configured yet.');
    }
  };
  const logOut = async () => {
    try {
      const { signOut } = await import('next-auth/react');
      await signOut({ callbackUrl: '/' });
    } catch {
      notify('Could not sign out. Please try again.');
    }
  };
  const w: Workspace = { apps, events, allEvents, previous, days, appId, config, data, loading, setView, setAppId, reloadConfig, refresh: () => loadData(true), notify, onAddApp: openAppForm };
  const dateStart = bounds.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const dateEnd = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const workspaceInitials = (config?.settings.name ?? 'My workspace').trim().split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toUpperCase() || 'T';
  const searchResults = [...navigation.map(n => ({ type: 'Page', label: n.name, action: () => setView(n.name) })), { type: 'Page', label: 'Integration', action: () => setView('Integration') }, { type: 'Page', label: 'Settings', action: () => setView('Settings') }, ...apps.map(a => ({ type: 'Application', label: a.name, action: () => { setAppId(a.id); setView('Overview'); } }))].filter(r => r.label.toLowerCase().includes(search.toLowerCase()));
  return <div className="workspace-shell" data-ready={config !== null}><a className="skip-link" href="#main-content">Skip to content</a>{mobile && <button className="sidebar-overlay" aria-label="Close menu" onClick={() => setMobile(false)} />}
    <aside className={`sidebar ${mobile ? 'mobile-open' : ''}`} inert={smallScreen && !mobile}><button className="brand" onClick={() => setView('Overview')} aria-label="Tallyara overview"><span className="brand-mark" aria-hidden="true" /><span className="brand-name">Tallyara</span></button>
      <div className="workspace-picker" ref={workspaceRef}>
        <button onClick={() => setWorkspaceOpen(o => !o)} aria-expanded={workspaceOpen} aria-controls="workspace-actions" className={workspaceOpen ? 'workspace-trigger open' : 'workspace-trigger'}><span className="workspace-avatar">{workspaceInitials}<span /></span><span><strong>{config?.settings.name ?? 'My workspace'}</strong><small>Personal workspace</small></span><ChevronDown size={14} /></button>
        {workspaceOpen && <div className="workspace-menu" id="workspace-actions" role="group" aria-label="Workspace actions"><div className="workspace-menu-heading"><span>YOUR WORKSPACE</span><ShieldIcon /></div>
          <button className="workspace-option" onClick={() => setView('Overview')}><span className="workspace-option-icon"><Layers size={16} /></span><span className="workspace-option-copy"><strong>{config?.settings.name ?? 'My workspace'}</strong><small>Personal · private</small></span><Check className="workspace-selected" size={16} /></button>
          <div className="workspace-menu-divider" />
          <button className="workspace-menu-action" onClick={() => setView('Settings')}><Settings2 size={16} /><span>Workspace settings</span><ChevronRight size={14} /></button>
        </div>}
      </div>
      <span className="nav-label">WORKSPACE</span><nav aria-label="Main navigation">{navigation.map((n, i) => <div key={n.name}>{i === 4 && <span className="nav-label insights-label">INSIGHTS</span>}<button aria-current={view === n.name ? 'page' : undefined} className={view === n.name ? 'active' : ''} onClick={() => setView(n.name)}><n.icon size={18} strokeWidth={1.7} /><span>{n.name}</span>{n.name === 'Apps' && <b>{apps.filter(a => !a.archived).length}</b>}{n.name === 'Events' && events.length > 0 && <i className="nav-event-dot" />}</button></div>)}</nav>
      <div className="sidebar-bottom"><div className="connection-card"><h3>Your next app belongs here.</h3><p>Grow your ecosystem.<br />Keep the full picture.</p><button className="button secondary small" disabled={!config} onClick={openAppForm}><Plus size={14} />Connect an app<ArrowUpRight size={13} /></button></div><nav aria-label="Workspace tools"><button className={view === 'Integration' ? 'active' : ''} onClick={() => setView('Integration')}><Code2 size={18} strokeWidth={1.7} /><span>Integration guide</span><ArrowUpRight size={13} /></button><button className={view === 'Settings' ? 'active' : ''} onClick={() => setView('Settings')}><Settings2 size={18} strokeWidth={1.7} /><span>Settings</span></button></nav><div className="sidebar-profile"><span className="profile-avatar">{workspaceInitials}</span><span><strong>Personal workspace</strong><small>{config?.authenticated ? 'Private · signed in' : 'Preview workspace'}</small></span><button className="icon-button" aria-label="Open workspace settings" onClick={() => setView('Settings')}><ChevronDown size={14} /></button></div></div>
    </aside>
    <div className="main-shell" inert={smallScreen && mobile}><header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu size={20} /></button><span className="breadcrumb-mark"><Globe2 size={15} /></span><span>Workspace</span><ChevronRight size={12} /><strong>{view}</strong></div><div className="topbar-actions"><button className="global-search" aria-label="Search workspace" onClick={() => setSearchOpen(true)}><Search size={15} /><span>Search anything…</span><kbd>Ctrl K</kbd></button><span className="topbar-divider" /><button className="icon-button" ref={statusTriggerRef} aria-label="Workspace connection status" aria-expanded={statusOpen} onClick={() => setStatusOpen(o => !o)}><Bell size={18} />{config && !config.connection.configured && <i className="notification-dot" />}</button><button className="top-avatar" aria-label="Workspace settings" onClick={() => setView('Settings')}>{workspaceInitials}</button></div>{statusOpen && <div className="status-popover" ref={statusRef}><h3>Workspace status</h3><p><span className={config?.connection.configured ? 'dot' : 'dot orange'} />PostHog {config?.connection.configured ? 'configured' : 'needs configuration'}</p><p><Layers size={14} />{config?.apps.length ?? 0} registered applications</p><p><ShieldIcon />{config?.authenticated ? 'Private workspace' : 'Read-only preview'}</p>{config?.authenticated && <button type="button" className="text-button" onClick={() => { void logOut(); }}>Sign out<ArrowRight size={13} /></button>}<button className="text-button" onClick={() => { setView('Settings'); setStatusOpen(false); }}>Manage connection<ArrowRight size={13} /></button></div>}</header>
      <main id="main-content"><div className="page-heading"><div><div className="page-eyebrow">YOUR ECOSYSTEM, IN FOCUS</div><h1>{view === 'Apps' ? 'Applications' : view === 'Integration' ? 'Integration guide' : view}</h1><p>{subtitles[view]}</p></div><div className="heading-actions">{view === 'Apps' ? <button className="button primary" disabled={!config} onClick={openAppForm}><Plus size={16} />Connect an app</button> : view !== 'Settings' && view !== 'Integration' ? <>{view === 'Overview' && <button className="button secondary" disabled={!apps.length || !data} onClick={() => { downloadCsv('tallyara-overview.csv', apps.filter(a => !appId || a.id === appId).map(a => ({ app_id: a.id, app: a.name, from: bounds.start.toISOString(), to: now.toISOString(), ...metrics(events.filter(e => e.appId === a.id)), source: 'production' }))); notify('Report exported.'); }}><Download size={15} />Export report</button>}<button className="button primary" disabled={!config} onClick={openAppForm}><Plus size={15} />Connect app</button></> : null}</div></div>
        {config && (
          <div className="workspace-notice">
            <div>
              <span className="notice-symbol"><Activity size={14} /></span>
              <strong>{config.authenticated ? 'Your workspace' : 'Workspace preview'}</strong>
              <span>{!config.authenticated
                ? config.signInAvailable ? 'Sign in to manage your apps and view private analytics.' : 'Google sign-in is not configured yet.'
                : !config.storageReady ? 'Workspace storage is not configured yet.'
                : config.connection.configured ? 'Analytics are read securely from PostHog.'
                : 'Register an app and connect PostHog to see analytics.'}</span>
            </div>
            {!config.authenticated && config.signInAvailable && (
              <a className="text-button" href="/sign-in">Sign in with Google<ArrowRight size={14} /></a>
            )}
            {config.authenticated && config.storageReady && (
              <button onClick={() => setView(config.connection.configured ? 'Integration' : 'Settings')}>
                {config.connection.configured ? 'Integration guide' : 'Set up PostHog'}<ArrowRight size={14} />
              </button>
            )}
          </div>
        )}
        {!['Settings', 'Integration', 'Apps'].includes(view) && <div className="filterbar"><div><label className="filter-select"><Layers size={15} /><select aria-label="Filter application" value={appId} onChange={e => setAppId(e.target.value)}><option value="">All applications</option>{apps.map(a => <option key={a.id} value={a.id}>{a.name}{a.archived ? ' (archived)' : ''}</option>)}</select></label><span className="filter-separator" /><label className="filter-select"><CalendarDays size={15} /><select aria-label="Date range" value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label><span className="date-label">{dateStart} – {dateEnd}</span></div><div><span className="data-source"><i className={config?.connection.configured ? 'dot' : 'dot orange'} />{config?.connection.configured ? 'Production' : 'Not connected'}</span><button className="icon-button" aria-label="Refresh analytics" disabled={loading || !config?.connection.configured} onClick={() => void loadData(true)}><RefreshCw size={15} className={loading ? 'spin' : ''} /></button></div></div>}
        {configError && <div className="error-banner" role="alert"><AlertCircle size={16} /><span>{configError}</span><button className="text-button" onClick={() => { void reloadConfig().catch(e => setConfigError(e instanceof Error ? e.message : 'Could not load workspace.')); }}>Retry workspace</button></div>}
        {error && <div className="error-banner" role="alert"><AlertCircle size={16} /><span>{error}</span><button className="text-button" onClick={() => void loadData(true)}>Retry</button></div>}
        {data?.truncated && <div className="error-banner"><InfoIcon /><span>This query reached 50,000 events. Metrics cover that returned subset. Select a shorter date range or a single app for more complete results.</span></div>}
        {loading && !data && <div className="loading-line" aria-label="Loading analytics" />}
        <div className="view-content" key={view} aria-busy={loading}>{!config ? <div className="workspace-loading" role="status"><RefreshCw size={20} className={configError ? '' : 'spin'} /><strong>{configError ? 'Workspace could not be loaded' : 'Preparing your workspace'}</strong><span>{configError ? 'Use Retry workspace above to reconnect.' : 'Loading your applications and saved settings…'}</span></div> : <>{view === 'Overview' && <Overview w={w} />}{view === 'Apps' && <Apps w={w} />}{view === 'Events' && <Events w={w} />}{view === 'Transactions' && <Transactions w={w} />}{view === 'Funnels' && <Funnels w={w} />}{view === 'Retention' && <Retention w={w} />}{view === 'Acquisition' && <Acquisition w={w} />}{view === 'Integration' && <Integration w={w} />}{view === 'Settings' && <Settings w={w} />}</>}</div>
        <footer className="main-footer"><span><strong>© 2026 Md. Rakib • made with love and passion.</strong></span><div>{data && <span>Updated {new Date(data.fetchedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}{data.cached ? ' · cached' : ''}</span>}<button aria-pressed={autoRefresh} onClick={() => setAutoRefresh(a => !a)}>Auto-refresh {autoRefresh ? 'on' : 'off'}<span className={`tiny-switch ${autoRefresh ? 'on' : ''}`} /></button><span>Tallyara v1.0</span></div></footer>
      </main>
    </div>
    {adding && <AppForm w={w} onClose={() => setAdding(false)} />}
    {searchOpen && <Modal title="Find your next insight" description="Jump to an application or a workspace page." onClose={() => { setSearchOpen(false); setSearch(''); }}><div className="command-search"><Search size={18} /><input autoFocus placeholder="Search your workspace…" aria-label="Search workspace" value={search} onChange={e => setSearch(e.target.value)} /></div><div className="command-results">{searchResults.map(r => <button key={r.type + r.label} onClick={() => { r.action(); setSearchOpen(false); setSearch(''); }}><span>{r.label}<small>{r.type}</small></span><ArrowUpRight size={15} /></button>)}{!searchResults.length && <p className="muted">No matching pages or applications.</p>}</div><div className="command-footer"><kbd>esc</kbd> to close <span>⌘ / Ctrl K to open</span></div></Modal>}
    {toast && <div className="toast" role="status"><Check size={16} />{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button></div>}
  </div>;
}
function ShieldIcon() { return <ShieldCheck size={14} />; }
function InfoIcon() { return <AlertCircle size={16} />; }
