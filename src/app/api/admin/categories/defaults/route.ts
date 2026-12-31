import { withAdmin } from "@/lib/auth/admin-api";
import { seedDefaultCategories } from "@/services/admin/default-categories";

export const maxDuration = 60;

export function POST(req: Request) {
  return withAdmin(req, async (s) => Response.json(await seedDefaultCategories(s.uid)));
}
