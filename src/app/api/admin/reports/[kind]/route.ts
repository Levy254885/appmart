import { withAdmin } from "@/lib/auth/admin-api";
import { resolveRange } from "@/lib/utils/date-range";
import { ApiError } from "@/lib/utils/errors";
import { REPORT_KINDS, buildReport, type ReportKind } from "@/services/admin/reports";

export function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  return withAdmin(req, async () => {
    const kind = (await params).kind as ReportKind;
    if (!REPORT_KINDS.includes(kind)) throw new ApiError(404, "Unknown report");
    const sp = new URL(req.url).searchParams;
    const range = resolveRange(sp.get("range") ?? undefined, sp.get("from") ?? undefined, sp.get("to") ?? undefined);
    return new Response(await buildReport(kind, range), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
  });
}
