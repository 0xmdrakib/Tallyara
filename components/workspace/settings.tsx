'use client';
import { useState } from 'react';
import { Check, Database, LogOut, ShieldCheck } from 'lucide-react';
import { Card, CardHead, SubmitButton, api, type Workspace } from './ui';

export function Settings({ w, signOut }: { w: Workspace; signOut: () => Promise<void> }) {
  const { settings, profile, usage, storageReady } = w.config!;
  const [name,setName] = useState(settings.name);
  const [days,setDays] = useState(settings.defaultDays);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  return <div className="preferences">
    <div>
      <Card><CardHead title="Account" action={<ShieldCheck size={18}/>}/>
        <div className="account-row"><div><strong>{profile?.name || 'Google account'}</strong>
          <small>{profile?.email || 'Private workspace'}</small></div>
          <button className="button secondary" onClick={signOut}><LogOut size={15}/>Sign out</button>
        </div>
      </Card>
      <Card><CardHead title="Workspace preferences"/>
        <form className="settings-fields" onSubmit={async e=>{
          e.preventDefault(); if(busy)return;
          setBusy(true); setError('');
          try {
            await api('/api/settings',{method:'PUT',body:JSON.stringify({name:name.trim(),defaultDays:days})});
            await w.reloadConfig(); setName(name.trim()); w.notify('Preferences saved.');
          } catch(e) { setError(e instanceof Error ? e.message : 'Could not save preferences.'); }
          finally { setBusy(false); }
        }}>
          <label className="field">Workspace name<input required minLength={2} maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label>
          <label className="field">Default date range<select value={days} onChange={e=>setDays(Number(e.target.value))}>
            {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}</select>
            <small>Applied when you open the dashboard. Dates use UTC.</small></label>
          {error && <p role="alert" className="form-error">{error}</p>}
          <SubmitButton busy={busy} disabled={!storageReady || name.trim().length<2 || (name.trim()===settings.name && days===settings.defaultDays)}>Save changes<Check size={15}/></SubmitButton>
        </form>
      </Card>
    </div>
    {usage && <Card className="account-usage"><CardHead title="Account usage" action={<Database size={18}/>}/>
      <div className="usage-body">
        <strong>{(usage.bytes/1024).toFixed(2)} KiB used</strong>
        <progress value={usage.bytes} max={usage.limits.bytes} aria-label="Saved workspace data"/>
        <p>{(Math.max(0,usage.limits.bytes-usage.bytes)/1024).toFixed(2)} KiB free of {usage.limits.bytes/1024} KiB</p>
        <dl><div><dt>Apps incl. archived</dt><dd>{usage.apps} / {usage.limits.apps}</dd></div>
          <div><dt>Saved funnels</dt><dd>{usage.funnels} / {usage.limits.funnels}</dd></div></dl>
        <p>Storage covers app details, saved funnels and preferences. Event history is separate.</p>
      </div>
    </Card>}
  </div>;
}
