import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { BOARDS, checkScore } from './_rules.js';

const json = (b: unknown, status = 200, cache = 'no-store') => Response.json(b, { status, headers: { 'cache-control': cache } });
const table = (sql: NeonQueryFunction<false, false>) => sql`create table if not exists scores (race text not null, name text not null, value double precision not null, at timestamptz not null default now(), primary key (race, name))`;

export async function GET(req: Request) {
  const url = process.env.DATABASE_URL; if (!url) return json({ error: 'off' }, 503);
  const race = new URL(req.url).searchParams.get('race') ?? ''; if (!Object.hasOwn(BOARDS, race)) return json({ error: 'unknown race' }, 400);
  try { const sql = neon(url); await table(sql); const rows = BOARDS[race].lower ? await sql`select name, value from scores where race = ${race} order by value asc limit 20` : await sql`select name, value from scores where race = ${race} order by value desc limit 20`; return json({ rows }, 200, 'public, s-maxage=20'); } catch (e) { console.error(e); return json({ error: 'database' }, 500); }
}
export async function POST(req: Request) {
  const url = process.env.DATABASE_URL; if (!url) return json({ error: 'off' }, 503); const text = await req.text(); if (text.length > 500) return json({ error: 'too large' }, 413);
  let s: ReturnType<typeof checkScore> = null; try { s = checkScore(JSON.parse(text)); } catch { /* invalid JSON */ } if (!s) return json({ error: 'invalid' }, 400);
  try { const sql = neon(url); await table(sql);
    if (BOARDS[s.race].lower) await sql`insert into scores (race, name, value) values (${s.race}, ${s.name}, ${s.value}) on conflict (race, name) do update set value = excluded.value, at = now() where excluded.value < scores.value`;
    else await sql`insert into scores (race, name, value) values (${s.race}, ${s.name}, ${s.value}) on conflict (race, name) do update set value = excluded.value, at = now() where excluded.value > scores.value`;
    return json({ ok: true }); } catch (e) { console.error(e); return json({ error: 'database' }, 500); }
}
