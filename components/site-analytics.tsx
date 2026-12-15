'use client';

import { useEffect } from 'react';

export function SiteAnalytics({projectKey, region}: {projectKey: string; region: 'us'|'eu'}) {
  useEffect(() => {
    if (!projectKey || location.hostname !== 'tallyara.rakibhq.xyz') return;
    let active = true;
    void import('@/packages/sdk/src').then(({createTallyara}) => {
      if (active) createTallyara({
        appId: 'tallyara-public-site', projectKey, offchain: true,
        apiHost: 'https://' + region + '.i.posthog.com',
        environment: 'production',
        publicSiteOnly: true,
      });
    }).catch(() => { /* Tracking must never block the site. */ });
    return () => { active = false; };
  }, [projectKey, region]);
  return null;
}
