import * as THREE from 'three';
import { around, band, ringSolid, slab } from './geometry';
import { faulted } from './materials';
import { bandTexture, plateTexture } from './textures';

export const RINGS = [
  { name: 'Scope', r: [6.1, 7.05], words: ['PAGES', 'FEATURES', 'SIZE', 'EXTRAS'] },
  { name: 'Time', r: [5.0, 5.9], words: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] },
  { name: 'Content', r: [3.95, 4.8], words: ['PHOTOS', 'TEXT', 'MENU', 'LOGO'] },
  { name: 'Owner', r: [2.95, 3.75], words: ['CLIENT', 'BUILDER', 'NOBODY'] },
  { name: 'Done', r: [1.95, 2.75], words: ['LIVE', 'TESTED', 'APPROVED'] },
] as const;
export const PLATES = ['MODERN', 'QUICKLY', 'SIMPLE', 'ASAP', 'CHEAP', 'SOON', 'NICE', 'CLEAN', 'FAST', 'ETC', 'LATER', 'COOL'];

export interface Machine { group: THREE.Group; rings: THREE.Group[]; outer: THREE.Group; needle: THREE.Group; glow: THREE.MeshBasicMaterial[][]; dispose: () => void }

/** The checking machine: a rim, 24 pistons with word plates, five rings and a hub. Built once for each side of the fault. */
export function buildMachine(low: boolean): Machine {
  const seg = low ? 96 : 192;
  const group = new THREE.Group(), outer = new THREE.Group(), needle = new THREE.Group();
  const rings = RINGS.map(() => new THREE.Group());
  const glow: THREE.MeshBasicMaterial[][] = RINGS.map(() => []);
  const bin: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { bin.push(x); return x; };

  const G = {
    back: keep(slab(1.2, 10, -1.2, -0.35, 0.05, seg)), rim: keep(slab(8.75, 10, -0.4, 0.55, 0.14, seg)), lip: keep(slab(7.15, 7.42, -0.4, 0.5, 0.06, seg)),
    line: keep(slab(9.62, 9.7, 0.5, 0.6, 0.02, seg)), line2: keep(slab(7.24, 7.3, 0.45, 0.54, 0.02, seg)),
    bolt: keep(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 8).rotateX(Math.PI / 2)),
    rod: keep(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 14)), collar: keep(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 14)), block: keep(new THREE.BoxGeometry(0.86, 0.62, 0.95)), cap: keep(new THREE.BoxGeometry(0.62, 0.16, 1.05)),
    plate: keep(new THREE.BoxGeometry(1.5, 0.62, 0.34)), face: keep(new THREE.PlaneGeometry(1.42, 0.55)),
    hub: keep(ringSolid([[1.75, -0.3], [1.75, 0.3], [1.6, 0.5], [1.15, 0.62], [0.95, 0.35], [0.0, 0.2]], seg)), hubLine: keep(slab(1.2, 1.26, 0.55, 0.68, 0.02, seg)),
    needle: keep(new THREE.BoxGeometry(0.09, 1.35, 0.1).translate(0, 0.68, 0.78)), pin: keep(new THREE.SphereGeometry(0.16, 20, 14).translate(0, 0, 0.78)),
    tooth: keep(new THREE.BoxGeometry(0.055, 0.3, 0.2)), dot: keep(new THREE.BoxGeometry(0.1, 0.1, 0.05)), tick: keep(new THREE.BoxGeometry(0.035, 0.24, 0.05)),
  };
  const ringGeo = RINGS.map(({ r: [a, b] }) => ({ body: keep(slab(a, b, -0.3, 0.32, 0.1, seg)), face: keep(band(a + 0.2, b - 0.24, 0.335, seg)), edge: keep(slab(a + 0.1, a + 0.14, 0.3, 0.37, 0.01, seg)) }));
  const bands = RINGS.map((r) => keep(bandTexture([...r.words])));
  const plates = PLATES.map((w) => keep(plateTexture(w)));

  for (const side of [1, -1] as const) {
    const steel = keep(faulted(new THREE.MeshStandardMaterial({ color: 0x7d9489, metalness: 0.95, roughness: 0.3 }), side));
    const dark = keep(faulted(new THREE.MeshStandardMaterial({ color: 0x24332c, metalness: 0.92, roughness: 0.42 }), side));
    const black = keep(faulted(new THREE.MeshStandardMaterial({ color: 0x050a08, metalness: 0.6, roughness: 0.55 }), side));
    const brass = keep(faulted(new THREE.MeshStandardMaterial({ color: 0x2f7d5b, metalness: 1, roughness: 0.28 }), side));
    const light = keep(faulted(new THREE.MeshBasicMaterial({ color: 0xd9ffea }), side));
    const add = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(geo, m); x.frustumCulled = false; g.add(x); return x; };

    add(group, G.back, black);
    add(outer, G.rim, dark); add(outer, G.lip, steel); add(outer, G.line, light); add(outer, G.line2, light);
    outer.add(around(G.bolt, steel, 72, 9.18, 0.6));
    outer.add(around(G.rod, steel, 24, 8.55, 0.3), around(G.collar, brass, 24, 8.72, 0.3), around(G.block, dark, 24, 8.98, 0.45), around(G.cap, steel, 24, 9.36, 0.45));
    for (let i = 0; i < 24; i++) {
      const a = Math.PI / 2 - (i / 24) * Math.PI * 2 - Math.PI / 24;
      const holder = new THREE.Group(); holder.position.set(Math.cos(a) * 7.86, Math.sin(a) * 7.86, 0.18); holder.rotation.z = a - Math.PI / 2;
      add(holder, G.plate, black);
      const f = add(holder, G.face, keep(faulted(new THREE.MeshBasicMaterial({ map: plates[i % plates.length], color: 0x9fdcbf }), side))); f.position.z = 0.176;
      outer.add(holder);
    }
    RINGS.forEach(({ r: [a, b] }, n) => {
      add(rings[n], ringGeo[n].body, n % 2 ? dark : steel);
      const text = keep(faulted(new THREE.MeshBasicMaterial({ map: bands[n], color: 0x6b8f7e }), side));
      const edge = keep(faulted(new THREE.MeshBasicMaterial({ color: 0x4f8f73 }), side));
      glow[n].push(text, edge);
      add(rings[n], ringGeo[n].face, text); add(rings[n], ringGeo[n].edge, edge);
      const count = Math.round((b * Math.PI * 2) / 0.2);
      if (n % 2 === 0) rings[n].add(around(G.tooth, steel, count, b - 0.13, 0.34)); else rings[n].add(around(G.tick, light, Math.round(count / 1.6), b - 0.13, 0.35));
      rings[n].add(around(G.dot, edge, Math.round(count / 2.2), a - 0.02, 0.34));
    });
    add(group, G.hub, dark); add(group, G.hubLine, light);
    add(needle, G.needle, light); add(needle, G.pin, brass);
  }
  group.add(outer, needle, ...rings);
  return { group, rings, outer, needle, glow, dispose: () => bin.forEach((x) => x.dispose()) };
}
