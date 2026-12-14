'use client';
import { useState } from 'react';
import { Check, ShieldCheck, ArrowUpRight, Database, RefreshCw, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { defaultSettings, type WorkspaceSettings } from '@/lib/types';
import { Card, CardHead, Badge, SubmitButton, api, type Workspace } from './ui';
export function Settings({ w }: { w: Workspace }) {
  const [form, setForm] = useState<WorkspaceSettings>(w.config?.settings ?? defaultSettings); const [busy, setBusy] = useState(false); const [testing, setTesting] = useState(false); const [error, setError] = useState(''); const [test, setTest] = useState('');
  const usage = w.config?.usage;
  return <div className="settings-layout"><div><form onSubmit={async e => { e.preventDefault(); setBusy(true); setError(''); setTest(''); try { await api('/api/settings', { method: 'PUT', body: JSON.stringify({ name: form.name.trim(), defaultDays: form.defaultDays }) }); await w.reloadConfig(); w.notify('Workspace settings saved.'); } catch (e) { setError(e instanceof Error ? e.message : 'Could not save settings.'); } finally { setBusy(false); } }}><Card><CardHead title="Workspace details"  /><div className="settings-fields"><label className="field">Workspace name<input required minLength={2} maxLength={60} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label><div className="form-grid"><label className="field">Default date range<select value={form.defaultDays} onChange={e => setForm(f => ({ ...f, defaultDays: Number(e.target.value) }))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label><label className="field">Reporting timezone<input disabled value="UTC · consistent across all apps" /></label></div></div></Card>
      <Card><CardHead title="Your PostHog connection" subtitle="One project can power analytics across all your own apps." action={<Badge tone={w.config?.connection.configured ? 'green' : 'orange'}>{w.config?.connection.configured ? 'Configured' : 'Setup required'}</Badge>} /><div className="settings-fields"><div className="server-secret-note"><ShieldCheck size={19} /><div><strong>Managed by Tallyara</strong><p>Each app has a unique tracking ID. Use the code in your integration guide to send events to this workspace. Only events for your registered apps appear here.</p></div></div>{error && <div className="form-error" role="alert">{error}</div>}{test && <div className={test.startsWith('Connected') ? 'form-success' : 'form-error'} role="status">{test}</div>}</div><div className="settings-footer"><button className="button secondary" type="button" disabled={testing || busy || !w.config?.connection.configured} onClick={async () => { setTesting(true); setTest(''); try { const r = await api<{ count: number }>('/api/analytics?test=1'); setTest(`Connected successfully. PostHog recorded ${r.count.toLocaleString()} events for your apps in the last 7 days.`); } catch (e) { setTest(e instanceof Error ? e.message : 'Connection test failed.'); } finally { setTesting(false); } }}>{testing ? <Loader2 className="spin" size={15} /> : <RefreshCw size={15} />}Test saved connection</button><SubmitButton busy={busy} disabled={!w.config?.storageReady}>Save changes<Check size={15} /></SubmitButton></div></Card>
    </form></div><div className="settings-aside">
      {usage && <Card className="account-usage">
        <CardHead title="Account usage" action={<Database size={18}/>}/>
        <div className="usage-body">
          <strong>{(usage.bytes / 1024).toFixed(2)} KiB used</strong>
          <progress value={usage.bytes} max={usage.limits.bytes} aria-label="Saved workspace data" />
          <p>{(Math.max(0, usage.limits.bytes - usage.bytes) / 1024).toFixed(2)} KiB free of {usage.limits.bytes / 1024} KiB</p>
          <dl>
            <div><dt>Apps incl. archived</dt><dd>{usage.apps} / {usage.limits.apps}</dd></div>
            <div><dt>Saved funnels</dt><dd>{usage.funnels} / {usage.limits.funnels}</dd></div>
          </dl>
          <p>Counts saved app details, funnels and settings. Event history lives in PostHog. Temporary analytics cache is separate.</p>
        </div>
      </Card>}
      <Card className="setup-checklist"><CardHead title="Connection checklist" /><div>{[[Boolean(w.config?.apps.length), 'Register an application'], [Boolean(w.config?.connection.projectId), 'Project configured'], [Boolean(w.config?.connection.hasPublicKey), 'Public token available'], [Boolean(w.config?.connection.hasReadKey), 'Server connection configured']].map(([done, label]) => <p key={String(label)}>{done ? <CheckCircle2 size={17} className="teal" /> : <Circle size={17} />}<span>{label}</span></p>)}</div><button className="text-button" onClick={() => w.setView('Integration')}>Open integration guide<ArrowUpRight size={14} /></button></Card></div></div>;
}
