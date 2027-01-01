/** Where each far island has its own hospital: middle of the building and the way its doors face. */
const c = (id: string, x: number, z: number, yaw: number, name: string) => ({ id, x, z, yaw, name });
const HP = Math.PI / 2;
export const CLINICS = [c('syl', -1920 + 84, 640 + 92, -HP, 'Sylvara Hospital'), c('lan', 1720 + 130, 1280 + 24, -HP, 'Suvarnagar Hospital'), c('mir', 500 + 18, -1800 + 362, -HP, 'Mirabilia Hospital'), c('mer', -1050 + 118, 2700 + 118, -HP, 'Meridia Hospital'), c('qad', 2100 + 62, -1760 + 426, Math.PI, 'Qadira Hospital'), c('hal', -40 + 18, 1620 - 220, -HP, 'Halcyon Hospital'), c('vey', 1840 - 60, -250 + 102, HP, 'Veyra Hospital'), c('dino', -2600 + 284, -1900 + 78, Math.PI, 'Dino Island Hospital')];
/** The id of an island's hospital among the places of the map. */
export const clinicId = (isle: string) => (isle === 'main' ? 'hospital' : ['syl', 'lan', 'mir', 'qad', 'mer'].includes(isle) ? `${isle}:clinic` : `${isle}clinic`);
/** The marks in front of the doors, which look at the building as those of the shops do. */
export const CLINIC_PLACES = CLINICS.map((q) => ({ id: clinicId(q.id), name: q.name, x: q.x + Math.sin(q.yaw) * 9.4, z: q.z + Math.cos(q.yaw) * 9.4, yaw: q.yaw + Math.PI, icon: 'health' }));
