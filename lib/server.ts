import { trackingId } from './tracking';
import { getTableColumns, eq, and, lt, lte, or, sql } from 'drizzle-orm';
import { getDb, hasDatabaseConfig } from '@/db';
import { apps, requestLimits, workspaceSettings } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { defaultSettings, type WorkspaceSettings, type TrackedApp } from './types';

export function runtimeValue(name: string) { return process.env[name]?.trim() || ''; }
export async function requireOwner() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, 'Sign in to access your private workspace.');
  if (!hasDatabaseConfig()) throw new HttpError(503, 'Workspace storage has not been configured.');
  return user.userId;
}
const requestsPerMinute = { write: 20, analytics: 20 };

export async function reserveWorkspaceRequest(owner: string, scope: keyof typeof requestsPerMinute) {
  const now = sql`statement_timestamp()`;
  const [reservation] = await getDb().insert(requestLimits)
    .values({ owner, scope, used: 1, resetAt: sql`${now} + interval '1 minute'` })
    .onConflictDoUpdate({
      target: [requestLimits.owner, requestLimits.scope],
      set: {
        used: sql`case when ${requestLimits.resetAt} <= ${now} then 1 else ${requestLimits.used} + 1 end`,
        resetAt: sql`case when ${requestLimits.resetAt} <= ${now} then excluded.reset_at else ${requestLimits.resetAt} end`,
      },
      setWhere: or(lte(requestLimits.resetAt, now), lt(requestLimits.used, requestsPerMinute[scope])),
    })
    .returning({ used: requestLimits.used });

  if (!reservation) {
    throw new HttpError(429, 'Too many workspace requests. Wait a minute and try again.', {
      'Cache-Control': 'no-store',
      'Retry-After': '60',
    });
  }
}

export async function requireWorkspaceWriter(request: Request) {
  sameOrigin(request);
  const owner = await requireOwner();
  await reserveWorkspaceRequest(owner, 'write');
  return owner;
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public headers?: HeadersInit) { super(message); }
}
export function responseError(error: unknown) { if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status, headers: error.headers }); console.error(JSON.stringify({ event: 'tallyara_api_error', type: error instanceof Error ? error.name : 'unknown' })); return Response.json({ error: 'The request could not be completed. Please try again.' }, { status: 500 }); }
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const url = new URL(request.url);
  const host = request.headers.get('host') || url.host;
  const protocol = process.env.VERCEL ? request.headers.get('x-forwarded-proto') || url.protocol.slice(0, -1) : url.protocol.slice(0, -1);
  if (!origin || !['http', 'https'].includes(protocol) || origin !== `${protocol}://${host}`) throw new HttpError(403, 'This action must be made from your workspace.');
}
export async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader(); if (!reader) throw new HttpError(400, 'A JSON body is required.');
  let size = 0; const chunks: Uint8Array[] = [];
  while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 16384) { await reader.cancel(); throw new HttpError(413, 'Request is too large.'); } chunks.push(value); }
  const bytes = new Uint8Array(size); let offset = 0; for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new HttpError(400, 'Invalid JSON.'); }
}
export async function getSettings(owner: string): Promise<WorkspaceSettings> {
  const [row] = await getDb().select().from(workspaceSettings).where(eq(workspaceSettings.owner, owner)).limit(1);
  return { name: row?.name ?? defaultSettings.name, projectId: runtimeValue('POSTHOG_PROJECT_ID'), publicKey: runtimeValue('POSTHOG_PUBLIC_KEY'), region: runtimeValue('POSTHOG_REGION') === 'eu' ? 'eu' : 'us', defaultDays: row?.defaultDays ?? 30 };
}
export async function getApps(owner: string): Promise<TrackedApp[]> {
  const { owner: ownerColumn, ...columns } = getTableColumns(apps);
  const rows = await getDb().select(columns).from(apps).where(eq(ownerColumn, owner));
  return rows.map(row => ({ ...row, trackingId: trackingId(owner, row.id), category: row.category as TrackedApp['category'] }));
}
export const appWhere = (owner: string, id: string) => and(eq(apps.owner, owner), eq(apps.id, id));
