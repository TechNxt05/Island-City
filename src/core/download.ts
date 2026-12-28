/** Name of every data file with a fingerprint of its contents and its size, filled in when the game is built (vite.config.ts). */
declare const __DATA__: Record<string, [string, number]>;
/** Fetches a file from assets/. The fingerprint in the address means a new release never meets an old copy kept by the browser, and the size check catches a half-delivered one. */
export async function download(name: string, progress?: (f: number) => void): Promise<ArrayBuffer> {
  const [mark, size] = __DATA__[name] ?? ['', 0]; let last: unknown;
  for (let go = 0; go < 3; go++) {
    if (go) await new Promise((r) => setTimeout(r, 700 * go));
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}assets/${name}${mark ? '?v=' + mark : ''}`, go ? { cache: 'reload' } : undefined); if (!r.ok) throw new Error(`${name}: ${r.status}`);
      const parts: Uint8Array[] = []; let got = 0; const rd = r.body!.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (size) progress?.(Math.min(1, got / size)); }
      if (size && got !== size) throw new Error(`${name}: got ${got} of ${size} bytes`); const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } return all.buffer;
    } catch (e) { last = e; }
  }
  throw last;
}
export const downloadJson = async <T>(name: string) => JSON.parse(new TextDecoder().decode(await download(name))) as T;
