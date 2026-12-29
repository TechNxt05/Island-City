/** Places where the sea is full of life. Everywhere else it stays quiet and light to draw. */
export interface Site { id: string; name: string; about: string; x: number; z: number; r: number; wreck?: boolean }
export const SITES: Site[] = [
  { id: 'gardens', name: 'Coral Gardens', about: 'Turtles, rays and clouds of reef fish over coral, 12 to 18 m down.', x: -420, z: 985, r: 62 },
  { id: 'wreck', name: 'Lighthouse Wreck', about: 'A sunken freighter with a lost chest, eels and a passing whale shark.', x: 905, z: 965, r: 62, wreck: true },
];
/** What a diver can meet, by the name used in saves. */
export const SPECIES: Record<string, string> = { clown: 'Clownfish', sergeant: 'Sergeant fish', tang: 'Blue tang', butterfly: 'Butterflyfish', angel: 'Emperor angelfish', silver: 'Blue runner', puffer: 'Porcupine fish', turtle: 'Green turtle', jelly: 'Moon jellyfish', eel: 'Moray eel', octopus: 'Octopus', star: 'Starfish', clam: 'Giant clam', ray: 'Manta ray', shark: 'Reef shark', whaleshark: 'Whale shark' };
