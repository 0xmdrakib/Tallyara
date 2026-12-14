import { z } from 'zod';
import { saveWithinQuota } from '@/lib/usage';
import { workspaceSettings, queryCache } from '@/db/schema';
import { HttpError, readBody, requireWorkspaceWriter, responseError } from '@/lib/server';
import { eq } from 'drizzle-orm';
const schema = z.object({ name: z.string().trim().min(2).max(60), defaultDays: z.union([z.literal(7), z.literal(30), z.literal(90)]) }).strict();
export async function PUT(request: Request) {
  try { const owner = await requireWorkspaceWriter(request); const parsed = schema.safeParse(await readBody(request)); if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
    await saveWithinQuota(owner, async tx => {
      await tx.insert(workspaceSettings).values({ owner, ...parsed.data })
        .onConflictDoUpdate({ target: workspaceSettings.owner, set: parsed.data });
      await tx.delete(queryCache).where(eq(queryCache.key, 'v5:' + owner));
    });
    return Response.json({ ok: true });
  } catch (error) { return responseError(error); }
}
