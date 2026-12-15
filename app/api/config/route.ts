import { workspaceUsage } from '@/lib/usage';
import { getAuthConfig, getCurrentUser } from '@/lib/auth';
import { hasDatabaseConfig } from '@/db';
import { getApps, getSettings, runtimeValue, responseError } from '@/lib/server';
import { defaultSettings, type ConfigResponse } from '@/lib/types';

const headers = { 'Cache-Control': 'private, no-store' };
const disconnected = {
  configured: false, hasReadKey: false, hasPublicKey: false, region: 'us', projectId: '',
} as const;

export async function GET() {
  try {
    const auth = getAuthConfig();
    const user = await getCurrentUser();
    const storageReady = !!user && hasDatabaseConfig();
    const status = { authenticated: !!user, signInAvailable: !!auth, storageReady };

    if (!user || !storageReady) {
      return Response.json({
        ...status, apps: [], settings: defaultSettings, connection: disconnected,
      } satisfies ConfigResponse, { headers });
    }

    const [apps, settings, usage] = await Promise.all([
      getApps(user.userId), getSettings(user.userId), workspaceUsage(user.userId),
    ]);
    const hasReadKey = Boolean(runtimeValue('POSTHOG_PERSONAL_API_KEY'));
    return Response.json({
      ...status, profile: user.profile, apps, settings, usage,
      connection: {
        configured: hasReadKey && /^\d{1,20}$/.test(settings.projectId),
        hasReadKey, hasPublicKey: Boolean(settings.publicKey), region: settings.region, projectId: settings.projectId,
      },
    } satisfies ConfigResponse, { headers });
  } catch (error) {
    return responseError(error);
  }
}
