import { buildRoom, type Order } from './packed';

/** Builds rooms away from the thread that draws the game, so walking past a door never makes it stutter. */
const me = self as unknown as { onmessage: (e: MessageEvent<Order>) => void; postMessage(m: unknown, move?: Transferable[]): void };
me.onmessage = (e) => { const { id } = e.data; try { const parts = buildRoom(e.data); me.postMessage({ id, parts }, Object.values(parts).flatMap((p) => [p.pos.buffer, p.nor.buffer, p.col.buffer, p.deco.buffer, p.uv.buffer, p.idx.buffer, p.glass.buffer, p.bulk.buffer])); } catch (x) { me.postMessage({ id, error: String(x) }); } };
