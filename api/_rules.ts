/** Checks shared by the online functions. No database code, so they can be tested. */
export const BOARDS: Record<string, { lower: boolean; min: number; max: number }> = {
  trial: { lower: true, min: 70, max: 1200 }, coast: { lower: true, min: 60, max: 190 }, hill: { lower: true, min: 25, max: 130 }, drift: { lower: false, min: 1, max: 60000 },
};
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,15}$/u;
export function checkScore(b: unknown): { race: string; name: string; value: number } | null {
  if (!b || typeof b !== 'object') return null; const { race, name, value } = b as Record<string, unknown>;
  if (typeof race !== 'string' || !Object.hasOwn(BOARDS, race) || typeof name !== 'string' || typeof value !== 'number' || !Number.isFinite(value)) return null;
  const n = name.trim(), r = BOARDS[race]; if (!NAME.test(n) || value < r.min || value > r.max) return null; return { race, name: n, value: Math.round(value * 1000) / 1000 };
}
export const CODE = /^[A-HJ-NP-Z2-9]{20}$/;
/** A save must be a small, plain game save. */
export function checkSave(d: unknown): string | null { if (!d || typeof d !== 'object' || Array.isArray(d) || (d as { v?: unknown }).v !== 1 || typeof (d as { money?: unknown }).money !== 'number') return null; const s = JSON.stringify(d); return s.length <= 20000 ? s : null; }
