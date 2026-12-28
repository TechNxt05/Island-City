/** Optional leaderboard. The game works fully without it. */
export interface Row { name: string; value: number }
export type Board = { state: 'ok'; rows: Row[] } | { state: 'off' | 'error' };
const call = async (path: string, init?: RequestInit) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { return await fetch(path, { ...init, signal: c.signal }); } finally { clearTimeout(t); } };
export async function board(id: string): Promise<Board> { try { const r = await call(`/api/scores?race=${encodeURIComponent(id)}`); if (r.status === 503 || r.status === 404 || !(r.headers.get('content-type') ?? '').includes('json')) return { state: 'off' }; if (!r.ok) return { state: 'error' }; const j = await r.json(); return { state: 'ok', rows: Array.isArray(j.rows) ? j.rows : [] }; } catch { return { state: 'error' }; } }
export async function submit(race: string, name: string, value: number) { if (!name) return false; try { const r = await call('/api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ race, name, value }) }); return r.ok; } catch { return false; } }
export type CloudResult = 'ok' | 'off' | 'missing' | 'error';
/** 20 characters without look-alikes: about 98 bits, not guessable. */
export function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(20)); return [...r].map((n) => A[n % 32]).join(''); }
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const result = (r: Response): CloudResult => (r.ok ? 'ok' : r.status === 503 || r.status === 405 ? 'off' : r.status === 404 ? ((r.headers.get('content-type') ?? '').includes('json') ? 'missing' : 'off') : 'error');
export async function cloudPut(code: string, data: unknown): Promise<CloudResult> { try { return result(await call('/api/save', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-save-code': code }, body: JSON.stringify(data) })); } catch { return 'error'; } }
export async function cloudGet(code: string): Promise<{ state: CloudResult; data?: unknown }> { try { const r = await call('/api/save', { headers: { 'x-save-code': code } }); if (r.ok && !(r.headers.get('content-type') ?? '').includes('json')) return { state: 'off' }; const state = result(r); return state === 'ok' ? { state, data: (await r.json()).data } : { state }; } catch { return { state: 'error' }; } }
