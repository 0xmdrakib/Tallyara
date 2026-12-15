import { PublicAnalytics } from '@/components/public-analytics';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, CodeXml, Wallet, ArrowLeftRight, Plus } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import './home.css';

export const dynamic = 'force-dynamic';

const repository = 'https://github.com/0xmdrakib/Tallyara';
const features = [
  { icon: Wallet, title: 'Wallet activity', detail: 'Count active wallets across apps. See which acquisition sources bring people back.' },
  { icon: ArrowLeftRight, title: 'Transaction outcomes', detail: 'Follow swaps, mints and contract calls from submission to receipt. Inspect failures and open transactions in BaseScan.' },
  { icon: ChartNoAxesCombined, title: 'Conversion & retention', detail: 'Build a funnel from first visit to wallet connection and purchase. Compare returning users by cohort.' },
];

const questions = [
  ['Which projects can I connect?', 'Track web apps on Base Mainnet or choose Off-chain for a regular website. The SDK works with Next.js, Vite, React and plain JavaScript. You need access to the app’s code.'],
  ['Will adding a URL import my transaction history?', 'The URL identifies your app. Install the SDK to send events to PostHog and wrap your transaction calls to record outcomes. Tallyara shows matching production events for your tracking ID.'],
  ['Where does my data go?', 'PostHog receives your events. Tallyara uses PostgreSQL for app settings and saved funnels, and temporarily caches query results. Check your storage usage in Settings.'],
  ['Who can sign in?', 'Anyone with a verified Google account can sign in. Each account gets a private workspace with its own apps, reports and settings.'],
];

export default async function Home() {
  const signedIn = Boolean(await getCurrentUser());
  const destination = signedIn ? '/dashboard' : '/sign-in';
  return <main className="home">
      <PublicAnalytics/>
    <div className="panorama">
      <header className="site-head">
        <Link className="wordmark" href="/"><span className="brand-mark" aria-hidden="true" />Tallyara</Link>
        <nav aria-label="Product">
          <a href="#features">Features</a>
          <a href="#setup">How it works</a>
          <a href="#faq">FAQ</a>
        </nav>
        <a href={destination} className="site-login">{signedIn ? 'Dashboard' : 'Sign in'} <ArrowUpRight size={16}/></a>
      </header>
      <div className="hero-copy">
        <h1>Product analytics<br/>for builders <em>on Base.</em></h1>
        <p>Track wallets, transactions and returning users across all your Base apps in one private workspace.</p>
        <div className="site-actions">
          <a className="site-primary" href={destination}>{signedIn ? 'Open dashboard' : 'Get started'} <ArrowRight size={18}/></a>
          <a className="site-secondary" href={repository} target="_blank" rel="noreferrer"><CodeXml size={18}/> View on GitHub</a>
        </div>
      </div>
    </div>
    <section className="home-section" id="features">
      <h2>From first visit to <em>confirmed receipt.</em></h2>
      <div className="home-features">{features.map(({icon: Icon, title, detail}) =>
        <article key={title}><Icon size={28} strokeWidth={1.6}/><h3>{title}</h3><p>{detail}</p></article>
      )}</div>
    </section>
    <section id="setup" className="home-section how">
      <div><h2>Connect your <em>first app.</em></h2><a href={repository + '/tree/main/packages/sdk'}>Read the SDK guide <ArrowUpRight size={17}/></a></div>
      <ol>
        <li><strong>Register your app</strong><p>Enter your URL and select a network. Tallyara generates a tracking ID for your project.</p></li>
        <li><strong>Add the SDK</strong><p>Copy the setup for your framework. Use the wallet hook and wrap the actions you want to measure.</p></li>
        <li><strong>Verify your events</strong><p>Open your deployed app, then check for events in the integration guide. Filter by app and date in your dashboard.</p></li>
      </ol>
    </section>
    <section id="faq" className="home-section questions">
      <h2>Common <em>questions.</em></h2>
      {questions.map(([question, answer])=><details key={question}><summary>{question}<Plus size={20}/></summary><p>{answer}</p></details>)}
    </section>
    <footer><strong>© 2026 Md. Rakib • made with love and passion.</strong><a href={destination}>{signedIn ? 'Open dashboard' : 'Sign in'} <ArrowRight size={16}/></a></footer>
  </main>;
}
