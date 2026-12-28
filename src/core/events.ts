import type { Vehicle } from '../entities/vehicle';
import type { V3 } from './math';
export type Crime = 'hitPed' | 'hitCar' | 'theft' | 'punch' | 'hitCop' | 'policeCar' | 'explosion' | 'redLight' | 'restricted' | 'shots' | 'shootPed' | 'shootCop';
export interface Events {
  crash: { v: Vehicle; dv: number }; explode: { v: Vehicle; at: V3 }; enter: Vehicle; exit: Vehicle; crime: { type: Crime; at: V3; seen?: boolean }; ko: { at: V3; cop: boolean };
  money: number; wanted: number; busted: void; wasted: void; place: string; toast: { text: string; tone?: 'good' | 'bad' | 'info' };
}
type H<K extends keyof Events> = (e: Events[K]) => void;
export class Bus {
  private m = new Map<string, ((e: never) => void)[]>();
  on<K extends keyof Events>(k: K, f: H<K>) { const l = this.m.get(k) ?? []; l.push(f as (e: never) => void); this.m.set(k, l); return () => { const q = this.m.get(k)!; q.splice(q.indexOf(f as (e: never) => void), 1); }; }
  emit<K extends keyof Events>(k: K, e: Events[K]) { for (const f of [...(this.m.get(k) ?? [])]) (f as H<K>)(e); }
}
