import { lay } from '../world/lines';
import { DINO, LAGOON, at, isleGround } from './layout';

const PATH: [number, number][] = [[290, 113], [250, 112], [212, 113], [178, 132], [LAGOON.x, LAGOON.z], [108, 184], [75, 190], [42, 188], [-15, 145], [-75, 80], [-118, 10], [-128, -60], [-95, -122], [-30, -160], [40, -172], [110, -172], [175, -140], [225, -85], [290, -58], [360, -35], [425, 0], [480, 30], [505, 52], [506, 72], [505, 95], [485, 135], [430, 155], [370, 140], [325, 120]];
/** Ground of the island at a world position, available before the island is built. */
export const isleHeight = (x: number, z: number) => isleGround(x - DINO.x, z - DINO.z).h;
/** Monorail around the island. */
export const monoLine = () => lay(PATH.map(([x, z]) => at(x, z)), isleHeight, 7.2, { id: 'mono', trains: 2, cars: 3, gap: 10.4, top: 12, floor: 0.32, stairs: 7.3, mono: true, stops: [{ name: 'Visitor centre', at: at(250, 112), side: at(250, 90) }, { name: 'Lagoon lookout', at: at(75, 190), side: at(75, 215) }, { name: 'Island dock', at: at(506, 72), side: at(490, 72) }] });
