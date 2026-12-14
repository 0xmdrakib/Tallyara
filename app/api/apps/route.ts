import { trackingId } from '@/lib/tracking';
import { appSchema as schema } from '@/lib/app-schema';
import { saveWithinQuota } from '@/lib/usage';
import { apps } from '@/db/schema';
import { appWhere, HttpError, readBody, requireWorkspaceWriter, responseError } from '@/lib/server';

export async function POST(request: Request) {
  try {
    const owner = await requireWorkspaceWriter(request);
    const parsed = schema.safeParse(await readBody(request));
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);

    const app = parsed.data;
    const [created] = await saveWithinQuota(owner, tx => tx.insert(apps)
      .values({ ...app, owner, createdAt: new Date().toISOString() })
      .onConflictDoNothing({ target: [apps.owner, apps.id] })
      .returning({ id: apps.id }));
    if (!created) throw new HttpError(409, 'This app ID already exists. Choose a unique ID.');

    return Response.json({ ok: true, appId: created.id, trackingId: trackingId(owner, created.id) }, { status: 201 });
  } catch (error) {
    return responseError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const owner = await requireWorkspaceWriter(request);
    const parsed = schema.safeParse(await readBody(request));
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);

    const app = parsed.data;
    const [updated] = await saveWithinQuota(owner, tx => tx.update(apps).set(app).where(appWhere(owner, app.id)).returning({ id: apps.id }));
    if (!updated) throw new HttpError(404, 'App not found.');

    return Response.json({ ok: true });
  } catch (error) {
    return responseError(error);
  }
}
