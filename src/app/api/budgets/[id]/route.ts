import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { makeItemRoute } from "@/lib/crud";
import { budgetSpec } from "@/lib/specs";

const base = makeItemRoute("budgets", budgetSpec);
export const DELETE = base.DELETE;

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const res = await base.PATCH(req, ctx);
  if (res.ok) {
    const body = (await res.clone().json()) as { id: number; is_active: number };
    if (body.is_active === 1) {
      const db = await getDb();
      await db.prepare("UPDATE budgets SET is_active = 0 WHERE id != ?").bind(body.id).run();
    }
  }
  return NextResponse.json(await res.json(), { status: res.status });
}
