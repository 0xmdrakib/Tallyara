'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Code2, Download, ShieldCheck, CheckCircle2, RefreshCw, Circle, Plus } from 'lucide-react';
import { Card, CardHead, CodeBlock, Badge, Empty, AppIcon, CopyButton, api, type Workspace } from './ui';
import { eventCatalog, actionNames, type DataResponse } from '@/lib/types';
export function Integration({ w }: { w: Workspace }) {
  const [tab, setTab] = useState('React / Next.js'); const [checking, setChecking] = useState(false); const [checkMessage, setCheckMessage] = useState(''); const [checkError, setCheckError] = useState(false); const verification = useRef<AbortController | null>(null);
  const activeApps = w.apps.filter(a => !a.archived);
  const app = activeApps.find(a => a.id === w.appId) ?? activeApps[0]; const id = app?.trackingId ?? 'my-app'; const host = `https://${w.config?.settings.region ?? 'us'}.i.posthog.com`;
  const web = app?.chainId === 0;
  const key = w.config?.settings.publicKey || '<your-public-project-token>';
  useEffect(() => () => verification.current?.abort(), []);
  const envPrefix = tab === 'Vite / React' ? 'VITE' : 'NEXT_PUBLIC';
  const snippets: Record<string, string> = {
    'React / Next.js': `'use client';\n\nimport { createTallyara } from '@tallyara/sdk';\nimport { useTallyaraWallet } from '@tallyara/sdk/react';\nimport { useAccount } from 'wagmi';\n\n// Put this in your client startup module. Missing key = no-op.\nexport const analytics = createTallyara({\n  appId: process.env.NEXT_PUBLIC_TALLYARA_APP_ID || '${id}',\n  projectKey: process.env.NEXT_PUBLIC_POSTHOG_KEY,\n  apiHost: process.env.NEXT_PUBLIC_POSTHOG_HOST,\n  chainId: ${app?.chainId ?? 8453},\n  environment: process.env.NODE_ENV === 'production' ? 'production' : 'development',\n});\n\n// Mount once, inside your WagmiProvider.\nexport function WalletAnalytics() {\n  const account = useAccount();\n  useTallyaraWallet(analytics, account);\n  return null;\n}`,
    'Vite / React': `import { useAccount } from 'wagmi';\nimport { useTallyaraWallet } from '@tallyara/sdk/react';\nimport { createTallyara } from '@tallyara/sdk';\n\nexport const analytics = createTallyara({\n  appId: import.meta.env.VITE_TALLYARA_APP_ID || '${id}',\n  projectKey: import.meta.env.VITE_POSTHOG_KEY,\n  apiHost: import.meta.env.VITE_POSTHOG_HOST,\n  chainId: ${app?.chainId ?? 8453},\n  environment: import.meta.env.PROD ? 'production' : 'development',\n});\n\n// Mount once, inside WagmiProvider.\nexport function WalletAnalytics() {\n  const account = useAccount();\n  useTallyaraWallet(analytics, account);\n  return null;\n}`,
    'Plain JavaScript': `<!-- Download tallyara.js below; serve it from your own app. -->\n<script src="/vendor/tallyara.js"></script>\n<script>\n  const analytics = Tallyara.createTallyara({\n    appId: '${id}',\n    projectKey: '${key}',\n    apiHost: '${host}',\n    chainId: ${app?.chainId ?? 8453},\n    environment: 'production',\n  });\n\n  // After your wallet connector reports a connection:\n  // analytics.identifyWallet(address, connectorName, chainId);\n  // On disconnect: analytics.disconnectWallet();\n</script>`,
    'Transactions': `// Works with swap, mint, deposit, approve, stake, or any\n// contract call. Use your existing write function and public client.\nconst receipt = await analytics.trackTransaction({\n  action: 'swap', // Name this after the actual action.\n  chainId: ${app?.chainId ?? 8453},\n  submit: () => writeContractAsync(existingSwapRequest),\n  waitForReceipt: (hash) =>\n    publicClient.waitForTransactionReceipt({ hash }),\n});\n\n// Automatically tracks submitted → confirmed or failed.\n// Rejected requests and reverted receipts are tracked too.\n// Your original errors are rethrown for your UI to handle.\n\n// Already handling receipts yourself?\nanalytics.transactionSubmitted('mint', txHash);\nanalytics.transactionConfirmed('mint', receipt, txHash);\nanalytics.transactionFailed('mint', error, txHash);`,
    'Forms & custom events': `// Call after your actual form submission completes.\n// Never pass field values, contact details, or message text.\nanalytics.formSubmitted('contact_form', 'success');\nanalytics.formSubmitted('feedback_form', 'failed');\n\nanalytics.interaction('open_asset', 'asset_card');\nanalytics.interaction('approve', 'staking_contract', 'contract');\nanalytics.track('proposal_created', { action: 'submit' });\n\n// Opt in to additional non-personal metadata at initialization:\n// allowedProperties: ['feature_id', 'plan_tier']\n// analytics.track('feature_used', { feature_id: 'export' });\n\n// If you need explicit analytics consent:\n// createTallyara({ ...options, requireConsent: true });\n// analytics.optIn();  // after consent\n// analytics.optOut(); // withdraw consent`,
  };
  if(web) {
    for(const [label,prefix,env] of [
      ['React / Next.js','process.env.NEXT_PUBLIC_', "process.env.NODE_ENV === 'production'"],
      ['Vite / React','import.meta.env.VITE_', 'import.meta.env.PROD']
    ]) snippets[label] = `import { createTallyara } from '@tallyara/sdk';

// Run once at browser startup.
export const analytics = createTallyara({
  appId: ${prefix}TALLYARA_APP_ID || '${id}',
  projectKey: ${prefix}POSTHOG_KEY,
  apiHost: ${prefix}POSTHOG_HOST,
  offchain: true,
  environment: ${env} ? 'production' : 'development',
});`;
    snippets['Plain JavaScript'] = `<script src="/vendor/tallyara.js"></script>
<script>
  const analytics = Tallyara.createTallyara({
    appId: '${id}', projectKey: '${key}',
    apiHost: '${host}', offchain: true,
    environment: 'production',
  });
</script>`;
    snippets['Forms & custom events'] = "analytics.formSubmitted('contact_form', 'success');\nanalytics.interaction('open_menu', 'header');\nanalytics.track('article_read');";
    delete snippets.Transactions;
  } else if(app?.builderCode && /^bc_[a-zA-Z0-9_-]{1,97}$/.test(app.builderCode)) {
    for(const t of ['React / Next.js','Vite / React','Plain JavaScript']) {
      snippets[t] = snippets[t].replace('chainId:',`builderCode: '${app.builderCode}',\n  chainId:`);
    }
    snippets.Transactions = `// For viem, install ox and add the suffix once per transaction.
import { Attribution } from 'ox/erc8021';
const dataSuffix = Attribution.toDataSuffix({ codes: ['${app.builderCode}'] });

${snippets.Transactions.replace('writeContractAsync(existingSwapRequest)', 'writeContractAsync({ ...existingSwapRequest, dataSuffix })')}`;
  }
  return <>
    <div className="sdk-toolbar">
      <strong><Code2 size={18}/> Tallyara SDK</strong><div className="integration-downloads"><a className="button primary" href="/sdk/tallyara-sdk-1.0.0.tgz" download><Download size={15} />Download typed SDK</a><a className="button secondary" href="/sdk/tallyara.js" download><Download size={15} />Browser bundle</a></div></div>
    {app ? <><div className="integration-app-context"><AppIcon app={app} /><div><span>INTEGRATING</span><strong>{app.name}</strong></div><code>{id}</code><CopyButton value={id} label="Copy ID" /></div><div className="integration-status-steps">{[[true, 'Application registered'], [Boolean(w.config?.connection.configured && w.config?.connection.hasPublicKey), 'PostHog configured'], [w.allEvents.some(e => e.appId === app.id), 'Production events received']].map(([done, label]) => <div key={String(label)}>{done ? <CheckCircle2 size={18} /> : <Circle size={18} />}<span>{label}</span></div>)}</div><div className="integration-layout"><Card className="integration-code"><CardHead title="Connect your application" subtitle="Install the downloaded package, then initialize at startup." action={<select aria-label="Choose integration application" value={app.id} onChange={e => w.setAppId(e.target.value)}>{activeApps.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>} /><div className="integration-body">{!web && <p className="help-text">For Base attribution, include your Builder Code in transaction data. See Transactions. SDK events alone do not add it onchain.</p>}{tab === 'Plain JavaScript' ? <p className="help-text">Save the browser bundle as /vendor/tallyara.js in your public directory.</p> : <CodeBlock label="Terminal" code="npm install ./tallyara-sdk-1.0.0.tgz" />}<div className="code-tabs">{Object.keys(snippets).map(t => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}</div><CodeBlock code={snippets[tab]} label={tab.includes('JavaScript') ? 'HTML' : 'TypeScript'} />{(tab === 'React / Next.js' || tab === 'Vite / React') && <details className="env-details"><summary>Environment variables for this app</summary><CodeBlock label=".env.local · do not commit" code={`${envPrefix}_POSTHOG_KEY=${key}\n${envPrefix}_POSTHOG_HOST=${host}\n${envPrefix}_TALLYARA_APP_ID=${id}\n\n# Vite: use VITE_POSTHOG_KEY and VITE_POSTHOG_HOST.\n# Use environment: 'development' for local test events.`} /></details>}</div></Card>
      <div className="integration-aside"><Card><CardHead title="Works with your stack" /><div className="stack-list">{['Next.js & React', 'Vite & React', 'Vue, Svelte & plain JS', ...(web ? ['Pageviews & forms'] : ['wagmi & viem', 'Base transactions'])].map(s => <div key={s}><CheckCircle2 size={15} />{s}</div>)}</div></Card><Card className="privacy-card"><ShieldCheck size={26} /><h3>Event privacy</h3><p>{web ? 'Wallet and transaction tracking is disabled.' : 'Only wallets are identified.'} DOM text, input values, query strings, session recordings, and raw errors stay out of your events.</p><a href="https://posthog.com/docs/activity" target="_blank" rel="noreferrer">Verify in PostHog<ArrowUpRight size={14} /></a></Card></div>
    </div><Card className="verify-integration"><div><h3>Verify production events</h3><p>Open your instrumented app, then check for its production events here.</p></div><button className="button primary" disabled={checking || !w.config?.connection.configured} onClick={async () => { const controller = new AbortController(); verification.current = controller; setChecking(true); setCheckMessage(''); try { const result = await api<DataResponse>(`/api/analytics?days=7&app=${encodeURIComponent(app.id)}&refresh=1`, { signal: controller.signal }); if (controller.signal.aborted) return; const since = new Date(); since.setUTCHours(0, 0, 0, 0); since.setUTCDate(since.getUTCDate() - 6); const count = result.events.filter(e => e.appId === app.id && Date.parse(e.timestamp) >= since.getTime()).length; setCheckError(false); setCheckMessage(count ? `${count.toLocaleString()} production events verified for ${app.name} in the last 7 days.` : 'PostHog connection verified. No production events for this app yet. Check the SDK key, app ID and environment.'); void w.refresh(); } catch (e) { if (!controller.signal.aborted) { setCheckError(true); setCheckMessage(e instanceof Error ? e.message : 'Verification could not be completed.'); } } finally { if (!controller.signal.aborted) setChecking(false); } }}><RefreshCw size={15} className={checking ? 'spin' : ''} />{checking ? 'Checking PostHog…' : 'Check for events'}</button>{checkMessage && <p className={checkError ? 'form-error verification-result' : 'form-success verification-result'} role="status">{checkMessage}</p>}{!w.config?.connection.configured && <p className="verification-result muted">Event verification is unavailable until the server connection is configured.</p>}</Card></> : <Card className="integration-empty"><Empty title="Start with your application" description="Add your app to get an integration guide with the right tracking ID, network and configuration." action={<button className="button primary" onClick={w.onAddApp}><Plus size={16} />Add your first application</button>} /></Card>}
    <Card><CardHead title="Event reference" /><div className="table-scroll"><table><thead><tr><th>Event</th><th>Category</th><th>When it happens</th></tr></thead><tbody>{eventCatalog.filter(e=>!web || !/^(tx_|wallet_)/.test(e.event)).map(e => <tr key={e.event}><td><code>{e.event}</code></td><td><Badge>{e.category}</Badge></td><td className="muted">{e.description}</td></tr>)}</tbody></table></div>{!web && <div className="action-chips"><span>Any action:</span>{actionNames.map(a => <code key={a}>{a}</code>)}</div>}</Card>
  </>;
}
