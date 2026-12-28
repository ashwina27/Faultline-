import * as THREE from 'three';

/** A solid ring facing +z, built from a profile of [radius, height] points with crisp edges. */
export function ringSolid(profile: [number, number][], seg = 160): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let p = 0; p < profile.length - 1; p++) {
    const [r0, h0] = profile[p], [r1, h1] = profile[p + 1];
    const len = Math.hypot(r1 - r0, h1 - h0) || 1, nr = -(h1 - h0) / len, nh = (r1 - r0) / len, base = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c * r0, s * r0, h0, c * r1, s * r1, h1); nor.push(c * nr, s * nr, nh, c * nr, s * nr, nh);
      if (i < seg) { const k = base + i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
export const slab = (rIn: number, rOut: number, z0: number, z1: number, bevel = 0.08, seg = 160) =>
  ringSolid([[rIn, z0], [rIn, z1 - bevel], [rIn + bevel, z1], [rOut - bevel, z1], [rOut, z1 - bevel], [rOut, z0]], seg);

/** A flat band whose texture runs clockwise from the top. */
export function band(rIn: number, rOut: number, z: number, seg = 160): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI / 2 - (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push(c * rIn, s * rIn, z, c * rOut, s * rOut, z); uv.push(i / seg, 0, i / seg, 1); nor.push(0, 0, 1, 0, 0, 1);
    if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  // Clockwise winding would face away, so flip it.
  g.setIndex(idx.map((_, i) => idx[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]));
  return g;
}
/** Copies of one shape spaced around a circle. */
export function around(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, r: number, z: number, skip?: (i: number) => boolean): THREE.InstancedMesh {
  const list = Array.from({ length: n }, (_, i) => i).filter((i) => !skip?.(i));
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((i, k) => { const a = (i / n) * Math.PI * 2; o.position.set(Math.cos(a) * r, Math.sin(a) * r, z); o.rotation.set(0, 0, a - Math.PI / 2); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
  m.frustumCulled = false;
  return m;
}
