import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { evidenceTexture, glowTexture, sheetTexture } from './textures';
import { slab } from './geometry';
import type { Tier } from './quality';

const LINES: [string, string][] = [['Make it modern', 'Message, 21:04'], ['How much?', 'Message, 21:05'], ['Like my cousin’s site', 'Email'], ['Need it ASAP', 'Message, 23:51'], ['You know what I mean', 'Voice note'], ['Just a small change', 'Message, 08:12'], ['Something simple', 'Email']];

/** Deterministic noise, so the scene looks the same on every visit. */
function seeded(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

export interface World { canyon: THREE.Group; tunnel: THREE.Group; dust: THREE.Points; water: THREE.Mesh | Reflector; time: { value: number }; links: THREE.MeshBasicMaterial; card: THREE.MeshBasicMaterial; dispose: () => void }

export function buildWorld(tier: Tier): World {
  const bin: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { bin.push(x); return x; };
  const rnd = seeded(20270), low = tier === 'low', o = new THREE.Object3D(), col = new THREE.Color();
  const time = { value: 0 };

  /* ---- the canyon: basalt columns with lit seams ---- */
  const canyon = new THREE.Group();
  const count = low ? 260 : 620;
  const rock = keep(new THREE.MeshStandardMaterial({ color: 0x14261e, metalness: 0.35, roughness: 0.62 }));
  const hex = keep(new THREE.CylinderGeometry(1, 1, 1, 6));
  const columns = new THREE.InstancedMesh(hex, rock, count);
  const seamN = low ? 420 : 1300, seamMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const seams = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1, 1, 1)), seamMat, seamN);
  const cols: { x: number; z: number; r: number; top: number }[] = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1, z = 46 - rnd() * 92, depth = Math.pow(rnd(), 0.8) * 26, r = 1 + rnd() * 1.1;
    const x = side * (15.5 + depth + Math.max(0, z) * 0.06), h = 8 + depth * 0.75 + rnd() * 11 + (z < -10 ? 6 : 0);
    o.position.set(x, -10 + h / 2, z); o.rotation.set((rnd() - 0.5) * 0.05, rnd(), (rnd() - 0.5) * 0.05); o.scale.set(r, h, r); o.updateMatrix(); columns.setMatrixAt(i, o.matrix);
    columns.setColorAt(i, col.setHSL(0.42, 0.3, 0.32 + rnd() * 0.5)); cols.push({ x, z, r, top: -10 + h });
  }
  for (let i = 0; i < seamN; i++) {
    const c = cols[Math.floor(rnd() * cols.length)], y = -9.2 + rnd() * (c.top + 8.6), wide = rnd() > 0.55;
    o.position.set(c.x - Math.sign(c.x) * c.r * 0.93, y, c.z + (rnd() - 0.5) * c.r); o.rotation.set(0, 0, 0); o.scale.set(0.1, wide ? 0.1 : 0.3 + rnd() * 0.5, wide ? 0.5 + rnd() : 0.16); o.updateMatrix(); seams.setMatrixAt(i, o.matrix);
    const b = rnd(); seams.setColorAt(i, col.setRGB(0.05 + b * 0.35, 0.45 + b * 0.5, 0.25 + b * 0.35).multiplyScalar(0.25 + rnd() * 0.9));
  }
  canyon.add(columns, seams);
  LINES.forEach(([line, kicker], i) => {
    const side = i % 2 ? 1 : -1, m = new THREE.Mesh(keep(new THREE.PlaneGeometry(6.4, 4)), keep(new THREE.MeshBasicMaterial({ map: keep(sheetTexture(line, kicker)), color: side > 0 ? 0xb4e8cd : 0x2f4a3d, side: THREE.DoubleSide })));
    m.position.set(side * (13.2 - (i % 3)), -1 + ((i * 37) % 11), 30 - i * 6.4); m.rotation.y = -side * 0.85; m.rotation.z = (rnd() - 0.5) * 0.08; canyon.add(m);
  });

  /* ---- a broken causeway leading to the machine ---- */
  const slabs = low ? 18 : 26, pathMat = keep(new THREE.MeshStandardMaterial({ color: 0x4f7a67, metalness: 0.7, roughness: 0.4, emissive: 0x0c3a26, emissiveIntensity: 0.9 }));
  const path = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(3.4, 0.35, 1.9)), pathMat, slabs), edge = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(3.42, 0.07, 0.07)), keep(new THREE.MeshBasicMaterial({ color: 0xa6ffd2 })), slabs);
  for (let i = 0; i < slabs; i++) {
    const crack = i > 9 && i < 14 ? (i % 2 ? 0.5 : -0.4) : 0;
    o.scale.set(1, 1, 1); o.rotation.set(crack * 0.12, crack * 0.14, crack * 0.18); o.position.set(crack, -9.5 + crack * 0.2, 4 + i * 2.05); o.updateMatrix(); path.setMatrixAt(i, o.matrix);
    o.translateZ(0.95); o.translateY(0.17); o.updateMatrix(); edge.setMatrixAt(i, o.matrix);
  }
  canyon.add(path, edge);

  /* ---- black water ---- */
  const waterGeo = keep(new THREE.PlaneGeometry(130, 120));
  let water: THREE.Mesh | Reflector;
  if (tier === 'high') {
    const r = new Reflector(waterGeo, { textureWidth: 768, textureHeight: 768, clipBias: 0.003, shader: {
      name: 'FaultlineWater', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position,1.0); vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: /* glsl */ `uniform vec3 color; uniform sampler2D tDiffuse; uniform float uTime; varying vec4 vUv; varying vec3 vW;
        void main(){ vec2 uv = vUv.xy / vUv.w; float d = length(vW - cameraPosition);
          float w = sin(vW.z*2.6 + uTime*1.1 + sin(vW.x*.9)*1.4)*.5 + sin(vW.z*6.1 - uTime*1.6 + vW.x*1.7)*.3 + sin(vW.x*3.3+uTime)*.2;
          uv += vec2(w*.013, w*.006); vec3 c = texture2D(tDiffuse, uv).rgb;
          float fog = 1.0 - exp(-pow(d*.0135, 2.0)); gl_FragColor = vec4(mix(c*vec3(.5,.78,.62) + vec3(.001,.006,.004), color, fog), 1.0); 
          #include <tonemapping_fragment>
          #include <colorspace_fragment> }` } as never, color: 0x04140d });
    keep(r); time.value = 0; (r.material as THREE.ShaderMaterial).uniforms.uTime = time; water = r;
  } else water = new THREE.Mesh(waterGeo, keep(new THREE.MeshStandardMaterial({ color: 0x03100a, metalness: 0.92, roughness: 0.24 })));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -9.75, 10); canyon.add(water);

  /* ---- the tunnel behind the machine ---- */
  const tunnel = new THREE.Group(); tunnel.visible = false;
  const ribs = low ? 18 : 30, per = low ? 18 : 28, gap = 72 / ribs, R = 7.4;
  const metal = keep(new THREE.MeshStandardMaterial({ color: 0x4a6a5b, metalness: 0.92, roughness: 0.38 })), white = keep(new THREE.MeshBasicMaterial({ color: 0xbff5d8 }));
  const ribGeo = keep(slab(R - 0.35, R + 0.35, 0, 0.5, 0.08, low ? 64 : 112)), lineGeo = keep(slab(R - 0.4, R - 0.34, 0.1, 0.4, 0.01, low ? 64 : 112));
  const ribMesh = new THREE.InstancedMesh(ribGeo, metal, ribs), lineMesh = new THREE.InstancedMesh(lineGeo, white, ribs);
  const panels = new THREE.InstancedMesh(keep(new THREE.BoxGeometry((2 * Math.PI * R) / per * 0.88, 0.2, gap * 0.74)), keep(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.75, roughness: 0.45 })), ribs * per);
  const lit = new THREE.InstancedMesh(keep(new THREE.BoxGeometry((2 * Math.PI * R) / per * 0.7, 0.05, gap * 0.5)), keep(new THREE.MeshBasicMaterial({ color: 0xffffff })), ribs * 5);
  let k = 0, q = 0;
  for (let i = 0; i < ribs; i++) {
    const z = -4 - i * gap; o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); o.position.set(0, 0, z); o.updateMatrix(); ribMesh.setMatrixAt(i, o.matrix); lineMesh.setMatrixAt(i, o.matrix);
    let mine = 0;
    for (let j = 0; j < per; j++) {
      const a = (j / per) * Math.PI * 2 + 0.05; o.position.set(Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), z - gap / 2); o.rotation.set(0, 0, a - Math.PI / 2); o.updateMatrix(); panels.setMatrixAt(k, o.matrix);
      panels.setColorAt(k++, col.setHSL(0.42, 0.35, 0.05 + rnd() * 0.12));
      if (mine < 5 && rnd() > 0.8) { mine++; o.position.set(Math.cos(a) * (R + 0.06), Math.sin(a) * (R + 0.06), z - gap / 2); o.updateMatrix(); lit.setMatrixAt(q, o.matrix); lit.setColorAt(q++, col.setRGB(0.12, 0.75, 0.42).multiplyScalar(0.25 + rnd() * 0.8)); }
    }
  }
  lit.count = q;
  const links0 = keep(new THREE.MeshBasicMaterial({ color: 0x1c7a50 }));
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(8.6, 78)), keep(new THREE.MeshStandardMaterial({ color: 0x0b1f16, metalness: 0.95, roughness: 0.16 })));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -5.6, -42);
  const strip = keep(new THREE.BoxGeometry(0.07, 0.05, 78));
  for (const x of [-4.3, 4.3, -1.1, 1.1]) { const m = new THREE.Mesh(strip, Math.abs(x) > 2 ? white : links0); m.position.set(x, -5.57, -42); tunnel.add(m); }
  tunnel.add(ribMesh, lineMesh, panels, lit, floor);

  /* Assumption Tree: one open answer branches across the wall. */
  const links = keep(new THREE.MeshBasicMaterial({ color: 0x6dffb6, transparent: true, opacity: 0 }));
  const leaf = keep(new THREE.BoxGeometry(0.16, 1.05, 1.5)), leafMat = keep(new THREE.MeshBasicMaterial({ color: 0x35d98b }));
  const on = (a: number, z: number, r = R - 0.55) => new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
  const branch = (from: THREE.Vector3, to: THREE.Vector3, w: number) => {
    const mid = from.clone().lerp(to, 0.5).multiply(new THREE.Vector3(0.86, 0.86, 1));
    tunnel.add(new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, mid, to]), 20, w, 5)), links));
  };
  const root = on(-0.25, -21), mids = [-0.75, -0.2, 0.35, 0.9].map((a, i) => on(a, -27 - (i % 2) * 2));
  mids.forEach((m, i) => { branch(root, m, 0.05); for (let j = 0; j < 3; j++) { const e = on(-0.95 + i * 0.55 + j * 0.2, -33 - j * 2.4); branch(m, e, 0.026); const l = new THREE.Mesh(leaf, leafMat); l.position.copy(e); l.lookAt(0, 0, e.z); l.rotateY(Math.PI / 2); tunnel.add(l); } });
  const seed = new THREE.Mesh(keep(new THREE.OctahedronGeometry(0.5)), keep(new THREE.MeshBasicMaterial({ color: 0xeafff4 }))); seed.position.copy(root); tunnel.add(seed);

  /* Evidence card on the left wall. */
  const cardMat = keep(new THREE.MeshBasicMaterial({ map: keep(evidenceTexture()), side: THREE.DoubleSide, transparent: true, opacity: 0 }));
  const card = new THREE.Mesh(keep(new THREE.PlaneGeometry(5.4, 5.4)), cardMat);
  card.position.set(-4.6, 0.3, -50); card.rotation.y = 0.72; tunnel.add(card);

  /* The finished gate: whole rings, no fault. */
  const gate = new THREE.Group(); gate.position.z = -78;
  [2.2, 3.4, 4.7, 6.1].forEach((r, i) => { gate.add(new THREE.Mesh(keep(slab(r, r + 0.75, 0, 0.6 + i * 0.25, 0.1, 128)), metal), new THREE.Mesh(keep(slab(r + 0.32, r + 0.4, 0.6 + i * 0.25, 0.68 + i * 0.25, 0.01, 128)), white)); });
  const sun = new THREE.Mesh(keep(new THREE.CircleGeometry(2.25, 48)), keep(new THREE.MeshBasicMaterial({ color: 0xd8ffe9 }))); sun.position.z = -0.4;
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(glowTexture()), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }))); halo.scale.setScalar(22); halo.position.z = 1.5;
  gate.add(sun, halo); tunnel.add(gate);

  /* ---- drifting dust ---- */
  const n = low ? 260 : 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 60; pos[i * 3 + 1] = -9 + rnd() * 34; pos[i * 3 + 2] = -14 + rnd() * 46; }
  const dg = keep(new THREE.BufferGeometry()); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dg, keep(new THREE.PointsMaterial({ color: 0x7dffc0, size: 0.26, map: keep(glowTexture()), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }))); canyon.add(dust);

  /* ---- sky ---- */
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(160, 24, 16)), keep(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: /* glsl */ `varying vec3 v; void main(){ float h = v.y; float g = exp(-abs(h)*3.2); float back = pow(max(0.0,-v.z),3.0);
      vec3 c = mix(vec3(.0012,.0035,.0024), vec3(.003,.042,.026), g*(.2+back*.9)); c += vec3(.018,.15,.085)*pow(max(0.0,dot(v,normalize(vec3(.1,.12,-1.)))),14.0);
      c *= .82 + .18*sin(h*46.0 + v.x*7.0)*g; gl_FragColor = vec4(c,1.0);
      #include <colorspace_fragment>
}` })));
  canyon.add(sky);
  return { canyon, tunnel, dust, water, time, links, card: cardMat, dispose: () => bin.forEach((x) => x.dispose()) };
}
