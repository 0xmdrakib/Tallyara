'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutDashboard, Layers, Activity, ArrowLeftRight, Filter, Repeat2, Compass, Code2, Settings2, ChevronDown, ChevronRight, Plus, Search, LogOut, ArrowUpRight, ArrowRight, CalendarDays, Download, RefreshCw, Menu, X, Check, AlertCircle, Globe2, ShieldCheck } from 'lucide-react';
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
export function Dashboard() {
  const [view, updateView] = useState<View>('Overview'); const [selectedDays, setDays] = useState<number>(); const [appId, setAppId] = useState('');
  const [configError, setConfigError] = useState('');
  const [config, setConfig] = useState<ConfigResponse | null>(null); const [data, setData] = useState<DataResponse | null>(null);
  const [loading, setLoading] = useState(false); const [error, setError] = useState(''); const [adding, setAdding] = useState(false); const [searchOpen, setSearchOpen] = useState(false); const [search, setSearch] = useState(''); const [statusOpen, setStatusOpen] = useState(false); const [workspaceOpen, setWorkspaceOpen] = useState(false); const [mobile, setMobile] = useState(false); const [toast, setToast] = useState(''); const [autoRefresh, setAutoRefresh] = useState(true);
  const days = selectedDays ?? config?.settings.defaultDays ?? 30;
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
  const reloadConfig = useCallback(async () => { const c = await api<ConfigResponse>('/api/config'); if (!c.authenticated) { window.location.replace('/sign-in'); return; } setConfig(c); setConfigError(''); }, []);
  useEffect(() => {
    const syncView = () => { const hash = window.location.hash.slice(1); const nav = [...navigation.map(n => n.name), 'Integration', 'Settings'].find(v => v.toLowerCase() === hash); updateView((nav as View) || 'Overview'); setMobile(false); }; syncView();
    window.addEventListener('popstate', syncView); window.addEventListener('hashchange', syncView);
    void Promise.resolve().then(reloadConfig).catch(e => setConfigError(e instanceof Error ? e.message : 'Could not load workspace.'));
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setSearchOpen(s => !s); } };
    window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); window.removeEventListener('popstate', syncView); window.removeEventListener('hashchange', syncView); };
  }, [reloadConfig]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4500); return () => clearTimeout(timer); }, [toast]);
  const loadData = useCallback(async (force = false) => {
    if (!config?.connection.configured || !config.apps.length) return;
    const epoch = ++requestEpoch.current; setLoading(true); setError('');
    try { const result = await api<DataResponse>(`/api/analytics?days=${days}${appId ? '&app=' + encodeURIComponent(appId) : ''}${force ? '&refresh=1' : ''}`); if (epoch === requestEpoch.current) setData(result); }
    catch (e) { if (epoch === requestEpoch.current) setError(e instanceof Error ? e.message : 'Analytics could not be loaded.'); }
    finally { if (epoch === requestEpoch.current) setLoading(false); }
  }, [config, days, appId]);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setData(null);
      setLoading(false);
      setError('');
      void loadData();
    });
    return () => { active = false; requestEpoch.current += 1; };
  }, [loadData]);
  useEffect(() => { if (!autoRefresh || !config?.connection.configured) return; const timer = setInterval(() => void loadData(), 120000); return () => clearInterval(timer); }, [autoRefresh, config?.connection.configured, loadData]);
  const allEvents = useMemo<AnalyticsEvent[]>(() => data?.events ?? [], [data]);
  const apps = useMemo(() => config?.apps ?? [], [config]);
  const now = useMemo(() => data ? new Date(data.to) : new Date(), [data]);
  const bounds = useMemo(() => periodBounds(days, now), [days, now]);
  const events = useMemo(() => selectEvents(allEvents, appId, bounds.start, bounds.end), [allEvents, appId, bounds]);
  const previous = useMemo(() => selectEvents(allEvents, appId, bounds.previousStart, bounds.previousEnd), [allEvents, appId, bounds]);
  const openAppForm = () => {
    setMobile(false);
    if (!config?.storageReady) return notify('Workspace storage is unavailable.');
    if (config.usage && config.usage.apps >= config.usage.limits.apps) {
      setView('Apps');
      return notify('App limit reached. Edit or restore an existing app.');
    }
    setAdding(true);
  };
  useEffect(() => {
    const checkSession = async () => {
      const { getSession } = await import('next-auth/react');
      if (!(await getSession({ broadcast: false }))?.user) window.location.replace('/sign-in');
    };
    const resume = () => { if (document.visibilityState === 'visible') void checkSession(); };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', resume);
    };
  }, []);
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
        {workspaceOpen && <div className="workspace-menu" id="workspace-actions" role="group" aria-label="Workspace actions"><div className="workspace-menu-heading"><span>PRIVATE WORKSPACE</span><ShieldIcon /></div>
          <button className="workspace-menu-action" onClick={() => setView('Settings')}><Settings2 size={16}/><span>Settings & usage</span></button>
          <button className="workspace-menu-action" onClick={logOut}><LogOut size={16}/><span>Sign out</span></button>
        </div>}
      </div>
      <span className="nav-label">WORKSPACE</span><nav aria-label="Main navigation">{navigation.map((n, i) => <div key={n.name}>{i === 4 && <span className="nav-label insights-label">INSIGHTS</span>}<button aria-current={view === n.name ? 'page' : undefined} className={view === n.name ? 'active' : ''} onClick={() => setView(n.name)}><n.icon size={18} strokeWidth={1.7} /><span>{n.name}</span>{n.name === 'Apps' && <b>{apps.filter(a => !a.archived).length}</b>}{n.name === 'Events' && events.length > 0 && <i className="nav-event-dot" />}</button></div>)}</nav>
      <div className="sidebar-bottom"><nav aria-label="Workspace tools"><button className={view === 'Integration' ? 'active' : ''} onClick={() => setView('Integration')}><Code2 size={18} strokeWidth={1.7} /><span>Integration guide</span><ArrowUpRight size={13} /></button><button className={view === 'Settings' ? 'active' : ''} onClick={() => setView('Settings')}><Settings2 size={18} strokeWidth={1.7} /><span>Settings</span></button></nav><button className="exit-button" onClick={logOut}><LogOut size={17}/>Sign out</button></div>
    </aside>
    <div className="main-shell" inert={smallScreen && mobile}><header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu size={20} /></button><span className="breadcrumb-mark"><Globe2 size={15} /></span><span>Workspace</span><ChevronRight size={12} /><strong>{view}</strong></div><div className="topbar-actions"><button className="global-search" aria-label="Search workspace" onClick={() => setSearchOpen(true)}><Search size={15} /><span>Search anything…</span><kbd>Ctrl K</kbd></button><span className="topbar-divider" /><button className="top-avatar" ref={statusTriggerRef} aria-label="Workspace connection status" aria-expanded={statusOpen} onClick={() => setStatusOpen(o => !o)}>{workspaceInitials}</button></div>{statusOpen && <div className="status-popover" ref={statusRef}><h3>Workspace status</h3><p><span className={config?.connection.configured ? 'dot' : 'dot orange'} />PostHog {config?.connection.configured ? 'configured' : 'needs configuration'}</p><p><Layers size={14} />{config?.apps.length ?? 0} registered applications</p><p><ShieldIcon />{config?.authenticated ? 'Private workspace' : 'Read-only preview'}</p>{config?.authenticated && <button type="button" className="text-button" onClick={() => { void logOut(); }}>Sign out<ArrowRight size={13} /></button>}<button className="text-button" onClick={() => { setView('Settings'); setStatusOpen(false); }}>Manage connection<ArrowRight size={13} /></button></div>}</header>
      <main id="main-content"><div className="page-heading"><div><h1>{view === 'Apps' ? 'Applications' : view === 'Integration' ? 'Integration guide' : view}</h1></div><div className="heading-actions">{view === 'Apps' ? <button className="button primary" disabled={!config} onClick={openAppForm}><Plus size={16} />Connect an app</button> : view !== 'Settings' && view !== 'Integration' ? <>{view === 'Overview' && data && apps.length > 0 && <button className="button secondary" disabled={!apps.length || !data} onClick={() => { downloadCsv('tallyara-overview.csv', apps.filter(a => !appId || a.id === appId).map(a => ({ app_id: a.id, app: a.name, from: bounds.start.toISOString(), to: now.toISOString(), ...metrics(events.filter(e => e.appId === a.id)), source: 'production' }))); notify('Report exported.'); }}><Download size={15} />Export report</button>}{view === 'Overview' && apps.length > 0 && <button className="button primary" disabled={!config} onClick={openAppForm}><Plus size={15} />Connect app</button>}</> : null}</div></div>
        {config && !config.storageReady && <p className="error-banner" role="alert">Workspace storage is unavailable.</p>}
        {apps.length > 0 && !['Settings', 'Integration', 'Apps'].includes(view) && <div className="filterbar"><div><label className="filter-select"><Layers size={15} /><select aria-label="Filter application" value={appId} onChange={e => setAppId(e.target.value)}><option value="">All applications</option>{apps.map(a => <option key={a.id} value={a.id}>{a.name}{a.archived ? ' (archived)' : ''}</option>)}</select></label><span className="filter-separator" /><label className="filter-select"><CalendarDays size={15} /><select aria-label="Date range" value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label><span className="date-label">{dateStart} – {dateEnd}</span></div><div><span className="data-source"><i className={config?.connection.configured ? 'dot' : 'dot orange'} />{config?.connection.configured ? 'Production' : 'Not connected'}</span><button className="icon-button" aria-label="Refresh analytics" disabled={loading || !config?.connection.configured} onClick={() => void loadData(true)}><RefreshCw size={15} className={loading ? 'spin' : ''} /></button></div></div>}
        {configError && <div className="error-banner" role="alert"><AlertCircle size={16} /><span>{configError}</span><button className="text-button" onClick={() => { void reloadConfig().catch(e => setConfigError(e instanceof Error ? e.message : 'Could not load workspace.')); }}>Retry workspace</button></div>}
        {error && <div className="error-banner" role="alert"><AlertCircle size={16} /><span>{error}</span><button className="text-button" onClick={() => void loadData(true)}>Retry</button></div>}
        {data?.truncated && <div className="error-banner"><InfoIcon /><span>This query reached 50,000 events. Metrics cover that returned subset. Select a shorter date range or a single app for more complete results.</span></div>}
        {loading && !data && <div className="loading-line" aria-label="Loading analytics" />}
        <div className="view-content" key={view} aria-busy={loading}>{!config ? <div className="workspace-loading" role="status"><RefreshCw size={20} className={configError ? '' : 'spin'} /><strong>{configError ? 'Workspace could not be loaded' : 'Preparing your workspace'}</strong><span>{configError ? 'Use Retry workspace above to reconnect.' : 'Loading your applications and saved settings…'}</span></div> : <>{view === 'Overview' && <Overview w={w} />}{view === 'Apps' && <Apps w={w} />}{view === 'Events' && <Events w={w} />}{view === 'Transactions' && <Transactions w={w} />}{view === 'Funnels' && <Funnels w={w} />}{view === 'Retention' && <Retention w={w} />}{view === 'Acquisition' && <Acquisition w={w} />}{view === 'Integration' && <Integration key={appId} w={w} />}{view === 'Settings' && <Settings w={w} />}</>}</div>
        <footer className="main-footer"><span><strong>© 2026 Md. Rakib • made with love and passion.</strong></span>{apps.length > 0 && <div>{data && <span>Updated {new Date(data.fetchedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}{data.cached ? ' · cached' : ''}</span>}<button aria-pressed={autoRefresh} onClick={() => setAutoRefresh(a => !a)}>Auto-refresh {autoRefresh ? 'on' : 'off'}<span className={`tiny-switch ${autoRefresh ? 'on' : ''}`} /></button></div>}</footer>
      </main>
    </div>
    {adding && <AppForm w={w} onClose={() => setAdding(false)} />}
    {searchOpen && <Modal title="Search workspace" description="Jump to an application or a workspace page." onClose={() => { setSearchOpen(false); setSearch(''); }}><div className="command-search"><Search size={18} /><input autoFocus placeholder="Search your workspace…" aria-label="Search workspace" value={search} onChange={e => setSearch(e.target.value)} /></div><div className="command-results">{searchResults.map(r => <button key={r.type + r.label} onClick={() => { r.action(); setSearchOpen(false); setSearch(''); }}><span>{r.label}<small>{r.type}</small></span><ArrowUpRight size={15} /></button>)}{!searchResults.length && <p className="muted">No matching pages or applications.</p>}</div><div className="command-footer"><kbd>esc</kbd> to close <span>⌘ / Ctrl K to open</span></div></Modal>}
    {toast && <div className="toast" role="status"><Check size={16} />{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button></div>}
  </div>;
}
function ShieldIcon() { return <ShieldCheck size={14} />; }
function InfoIcon() { return <AlertCircle size={16} />; }
