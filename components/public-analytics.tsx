import { SiteAnalytics } from './site-analytics';

export function PublicAnalytics() {
  const key = process.env.POSTHOG_PUBLIC_KEY?.trim() ?? '';
  if (process.env.VERCEL_ENV !== 'production' || !/^phc_[a-zA-Z0-9_-]+$/.test(key)) return null;
  return <SiteAnalytics projectKey={key} region={process.env.POSTHOG_REGION === 'eu' ? 'eu' : 'us'}/>;
}
