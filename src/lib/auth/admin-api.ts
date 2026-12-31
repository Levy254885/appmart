import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/utils/cache";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { getSession, unauthorized, type Session } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { ApiError } from "@/lib/utils/errors";
import { clearMemo } from "@/lib/utils/memo";
import { clearBundleCache } from "@/services/bundles";
import { clearPromotionCache } from "@/services/promotions";

export function errorResponse(err: unknown): Response {
  if (err instanceof ZodError) {
    const issues = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return Response.json({ error: "Validation failed", issues }, { status: 400 });
  }
  if (err instanceof ApiError) return Response.json({ error: err.message }, { status: err.status });
  console.error("[admin api]", err instanceof Error ? err.message : err);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}

/** Every admin endpoint goes through here: Origin check, verified session, admin claim. */
export async function withAdmin(req: Request, fn: (session: Session) => Promise<Response>): Promise<Response> {
  if (req.method !== "GET") {
    const blocked = rejectCrossOrigin(req);
    if (blocked) return blocked;
  }
  const session = await getSession();
  if (!session) return unauthorized();
  if (session.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
  try {
    const res = await fn(session);
    // Any successful change may affect public pages; let them rebuild instead of serving stale data.
    if (req.method !== "GET" && res.ok) { revalidateTag(CATALOG_TAG); revalidatePath("/", "layout"); clearMemo(); clearBundleCache(); clearPromotionCache(); }
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}

type Ctx = { params: Promise<{ id: string }> };

/** Standard create/update/delete endpoints for a validated admin resource. */
export function crudHandlers<S extends ZodTypeAny>(o: {
  schema: S;
  create: (input: z.output<S>, uid: string) => Promise<unknown>;
  update: (id: string, input: z.output<S>, uid: string) => Promise<void>;
  remove: (id: string, uid: string) => Promise<void>;
}) {
  return {
    POST: (req: Request) =>
      withAdmin(req, async (s) => Response.json(await o.create(o.schema.parse(await req.json().catch(() => null)), s.uid), { status: 201 })),
    PUT: (req: Request, { params }: Ctx) =>
      withAdmin(req, async (s) => {
        await o.update((await params).id, o.schema.parse(await req.json().catch(() => null)), s.uid);
        return Response.json({ ok: true });
      }),
    DELETE: (req: Request, { params }: Ctx) =>
      withAdmin(req, async (s) => {
        await o.remove((await params).id, s.uid);
        return Response.json({ ok: true });
      }),
  };
}
