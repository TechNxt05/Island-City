import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { CODE, checkSave } from './_rules.js';

const json = (b: unknown, status = 200) => Response.json(b, { status, headers: { 'cache-control': 'no-store' } });
const table = (sql: NeonQueryFunction<false, false>) => sql`create table if not exists saves (code_hash text primary key, data jsonb not null, at timestamptz not null default now())`;
/** Only a hash of the code is stored, so the database never reveals a working code. */
const hash = async (code: string) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))).toString('hex');

/** The code travels in a header, so it never appears in addresses or logs of them. */
const codeOf = (req: Request) => { const c = req.headers.get('x-save-code') ?? ''; return CODE.test(c) ? c : null; };
export async function GET(req: Request) {
  const url = process.env.DATABASE_URL; if (!url) return json({ error: 'off' }, 503); const code = codeOf(req); if (!code) return json({ error: 'invalid code' }, 400);
  try { const sql = neon(url); await table(sql); const rows = (await sql`select data from saves where code_hash = ${await hash(code)}`) as { data: unknown }[]; return rows.length ? json({ data: rows[0].data }) : json({ error: 'not found' }, 404); } catch (e) { console.error(e); return json({ error: 'database' }, 500); }
}
export async function PUT(req: Request) {
  const url = process.env.DATABASE_URL; if (!url) return json({ error: 'off' }, 503); const code = codeOf(req); if (!code) return json({ error: 'invalid code' }, 400); const text = await req.text(); if (text.length > 22000) return json({ error: 'too large' }, 413);
  let data: string | null = null; try { data = checkSave(JSON.parse(text)); } catch { /* invalid JSON */ } if (!data) return json({ error: 'invalid save' }, 400);
  try { const sql = neon(url); await table(sql); await sql`insert into saves (code_hash, data) values (${await hash(code)}, ${data}::jsonb) on conflict (code_hash) do update set data = excluded.data, at = now()`; return json({ ok: true }); } catch (e) { console.error(e); return json({ error: 'database' }, 500); }
}
