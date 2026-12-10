import "server-only";
import { q, q1 } from "../db/client";
import { DEFAULT_CONTENT, DEFAULT_SETTINGS, type Content, type Settings } from "@/data/defaults";

export async function getSettings(): Promise<Settings> {
  const rows = await q<{ key: string; value: unknown }>("select key, value from settings");
  const out = structuredClone(DEFAULT_SETTINGS) as Record<string, unknown>;
  for (const r of rows) out[r.key] = r.value;
  return out as Settings;
}

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  const row = await q1<{ value: Settings[K] }>("select value from settings where key = $1", [key]);
  return row?.value ?? structuredClone(DEFAULT_SETTINGS[key]);
}

export async function saveSetting<K extends keyof Settings>(key: K, value: Settings[K], actor: string) {
  await q(
    `insert into settings (key, value, updated_at, updated_by) values ($1,$2,now(),$3)
     on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`,
    [key, JSON.stringify(value), actor],
  );
}

export async function getContent(): Promise<Content> {
  const rows = await q<{ key: string; value: unknown }>("select key, value from content_blocks");
  const out = structuredClone(DEFAULT_CONTENT) as Record<string, unknown>;
  for (const r of rows) out[r.key] = r.value;
  return out as Content;
}

export async function saveContent<K extends keyof Content>(key: K, value: Content[K], actor: string) {
  await q(
    `insert into content_blocks (key, value, updated_at, updated_by) values ($1,$2,now(),$3)
     on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`,
    [key, JSON.stringify(value), actor],
  );
}

export interface PageRow { slug: string; title: string; summary: string | null; body: string; requires_legal_review: boolean; updated_at: string; updated_by: string | null }
export async function getPage(slug: string) {
  return q1<PageRow>("select * from pages where slug = $1", [slug]);
}
export async function listPages() {
  return q<PageRow>("select * from pages order by title");
}
export async function savePage(slug: string, data: { title: string; summary: string; body: string }, actor: string) {
  await q("update pages set title=$2, summary=$3, body=$4, updated_at=now(), updated_by=$5 where slug=$1", [slug, data.title, data.summary, data.body, actor]);
}

export interface LocationRow {
  id: string; name: string; kind: "store" | "warehouse"; address: string | null; city: string | null; department: string | null;
  phone: string | null; email: string | null; hours: { days: string; hours: string; confirmed: boolean }[]; pickup_enabled: boolean;
  ship_from: boolean; prep_hours: number; active: boolean; confirmed: boolean; notes: string | null; sort: number;
}
export async function listLocations(activeOnly = false) {
  return q<LocationRow>(`select * from locations ${activeOnly ? "where active" : ""} order by sort`);
}
export async function getPickupLocations() {
  return q<LocationRow>("select * from locations where active and pickup_enabled order by sort");
}

export async function audit(actor: string, action: string, entity: string, entityId: string | null, details: object = {}) {
  await q("insert into audit_log (actor, action, entity, entity_id, details) values ($1,$2,$3,$4,$5)", [actor, action, entity, entityId, JSON.stringify(details)]);
}
