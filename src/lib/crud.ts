import { NextRequest, NextResponse } from "next/server";
import { getDb } from "./db";
import { requireAuth } from "./auth";

// Tiny generic CRUD factory for simple tables so each API route stays small.

type FieldType = "string" | "number";

export interface FieldSpec {
  type: FieldType;
  required?: boolean;
  enum?: string[];
}

export type TableSpec = Record<string, FieldSpec>;

function validate(
  body: Record<string, unknown>,
  spec: TableSpec,
  partial: boolean
): { ok: true; data: Record<string, string | number> } | { ok: false; error: string } {
  const data: Record<string, string | number> = {};
  for (const [field, def] of Object.entries(spec)) {
    const raw = body[field];
    if (raw === undefined || raw === null || raw === "") {
      if (def.required && !partial) return { ok: false, error: `Missing field: ${field}` };
      continue;
    }
    if (def.type === "number") {
      const n = Number(raw);
      if (!Number.isFinite(n)) return { ok: false, error: `Invalid number: ${field}` };
      data[field] = n;
    } else {
      const s = String(raw).trim().slice(0, 500);
      if (def.enum && !def.enum.includes(s))
        return { ok: false, error: `Invalid value for ${field}` };
      data[field] = s;
    }
  }
  return { ok: true, data };
}

export function makeCollectionRoute(table: string, spec: TableSpec, orderBy = "id DESC") {
  return {
    GET: async () => {
      const denied = await requireAuth();
      if (denied) return denied;
      const db = await getDb();
      const { results } = await db.prepare(`SELECT * FROM ${table} ORDER BY ${orderBy}`).all();
      return NextResponse.json(results);
    },
    POST: async (req: NextRequest) => {
      const denied = await requireAuth();
      if (denied) return denied;
      const body = await req.json().catch(() => ({}));
      const v = validate(body, spec, false);
      if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
      const cols = Object.keys(v.data);
      if (cols.length === 0) return NextResponse.json({ error: "Empty body" }, { status: 400 });
      const placeholders = cols.map(() => "?").join(", ");
      const db = await getDb();
      const info = await db
        .prepare(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`)
        .bind(...cols.map((c) => v.data[c]))
        .run();
      const row = await db
        .prepare(`SELECT * FROM ${table} WHERE id = ?`)
        .bind(info.meta.last_row_id)
        .first();
      return NextResponse.json(row, { status: 201 });
    },
  };
}

export function makeItemRoute(table: string, spec: TableSpec) {
  type Ctx = { params: Promise<{ id: string }> };
  return {
    PATCH: async (req: NextRequest, ctx: Ctx) => {
      const denied = await requireAuth();
      if (denied) return denied;
      const { id } = await ctx.params;
      const body = await req.json().catch(() => ({}));
      const v = validate(body, spec, true);
      if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
      const cols = Object.keys(v.data);
      if (cols.length === 0) return NextResponse.json({ error: "Empty body" }, { status: 400 });
      const sets = cols.map((c) => `${c} = ?`).join(", ");
      const db = await getDb();
      const info = await db
        .prepare(`UPDATE ${table} SET ${sets} WHERE id = ?`)
        .bind(...cols.map((c) => v.data[c]), Number(id))
        .run();
      if (info.meta.changes === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
      const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(Number(id)).first();
      return NextResponse.json(row);
    },
    DELETE: async (_req: NextRequest, ctx: Ctx) => {
      const denied = await requireAuth();
      if (denied) return denied;
      const { id } = await ctx.params;
      const db = await getDb();
      const info = await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(Number(id)).run();
      if (info.meta.changes === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
      return NextResponse.json({ ok: true });
    },
  };
}
