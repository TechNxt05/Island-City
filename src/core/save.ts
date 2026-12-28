import { get, set, del } from 'idb-keyval';
import type { SaveData } from '../game/state';
const KEY = 'island-city-save';
/** IndexedDB first, localStorage if the browser blocks it. */
export async function loadSave(): Promise<Partial<SaveData> | null> { try { const v = await get<SaveData>(KEY); if (v) return v; } catch { /* fall through */ } try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } }
export async function writeSave(d: SaveData): Promise<boolean> { const copy = JSON.parse(JSON.stringify(d)) as SaveData; try { await set(KEY, copy); return true; } catch { try { localStorage.setItem(KEY, JSON.stringify(copy)); return true; } catch { return false; } } }
export async function eraseSave() { try { await del(KEY); } catch { /* ignore */ } try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
