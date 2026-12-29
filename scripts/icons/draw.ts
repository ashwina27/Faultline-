/** The feature icons, modelled in three.js. scripts/icons.ts opens this page and saves each one as a picture. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import '@fontsource-variable/archivo';
import '@fontsource-variable/noto-sans-devanagari';

type V = [number, number, number];
const mat = (color: string, o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.18, ...o });
const green = mat('#0c8f58'), deep = mat('#07452c'), neon = mat('#2ff095', { emissive: '#12a763', emissiveIntensity: 0.5 }), mint = mat('#d8f7e6', { roughness: 0.4 }), lime = mat('#d2f04a', { emissive: '#6d8010', emissiveIntensity: 0.35 }), glass = mat('#5dffb4', { emissive: '#0f9a5c', emissiveIntensity: 0.7, transparent: true, opacity: 0.42, roughness: 0.08, depthWrite: false });
type M = THREE.Material;

const put = <T extends THREE.Object3D>(o: T, at: V = [0, 0, 0], turn: V = [0, 0, 0]) => { o.position.set(...at); o.rotation.set(...turn); return o; };
const box = (w: number, h: number, d: number, m: M, at?: V, turn?: V, r = 0.1) => put(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 6, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m), at, turn);
const ball = (r: number, m: M, at?: V) => put(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), m), at);
const ring = (R: number, r: number, m: M, at?: V, turn?: V, arc = Math.PI * 2) => put(new THREE.Mesh(new THREE.TorusGeometry(R, r, 28, 96, arc), m), at, turn);
const rod = (r: number, h: number, m: M, at?: V, turn?: V, r2 = r) => put(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, 48), m), at, turn);
const pill = (r: number, h: number, m: M, at?: V, turn?: V) => put(new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 12, 32), m), at, turn);
const pipe = (pts: V[], r: number, m: M, soft = true) => { const c = soft ? new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))) : pts.slice(1).reduce((path, p, i) => { path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...p))); return path; }, new THREE.CurvePath<THREE.Vector3>()); const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TubeGeometry(c as THREE.Curve<THREE.Vector3>, 96, r, 20), m)); (soft ? [pts[0], pts.at(-1)!] : pts).forEach((p) => g.add(ball(r, m, p))); return g; };
const slab = (pts: [number, number][], depth: number, m: M, at?: V, turn?: V, bevel = 0.07) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6 }); g.translate(0, 0, -depth / 2); return put(new THREE.Mesh(g, m), at, turn); };
const curve = (draw: (s: THREE.Shape) => void, depth: number, m: M, at?: V, turn?: V) => { const s = new THREE.Shape(); draw(s); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 8, curveSegments: 40 }); g.translate(0, 0, -depth / 2); return put(new THREE.Mesh(g, m), at, turn); };
const word = (text: string, size: number, color: string, at: V) => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = color; x.font = `800 300px "Archivo Variable", "Noto Sans Devanagari Variable"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 270);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return put(new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true })), at);
};
const tick = (s: number, m: M, at: V, r = 0.09) => { const g = pipe([[-0.42 * s, 0, 0], [-0.1 * s, -0.32 * s, 0], [0.48 * s, 0.36 * s, 0]], r, m, false); return put(g, at); };
const bubble = (w: number, h: number, m: M, at?: V, left = true) => { const g = new THREE.Group(), k = left ? -1 : 1; g.add(box(w, h, 0.42, m, [0, 0, 0], [0, 0, 0], 0.2)); g.add(slab([[k * w * 0.32, -h / 2 + 0.1], [k * w * 0.02, -h / 2 + 0.1], [k * w * 0.36, -h / 2 - 0.34]], 0.2, m, [0, 0, 0], [0, 0, 0], 0.06)); return put(g, at); };
const sheet = (m: M = mint, at?: V, turn?: V) => box(1.75, 2.3, 0.16, m, at, turn, 0.07);
const line = (w: number, y: number, m: M = green, x = 0, z = 0.12) => box(w, 0.15, 0.1, m, [x, y, z], [0, 0, 0], 0.05);

const ICONS: Record<string, () => THREE.Object3D[]> = {
  checkers: () => [...[1.5, 1.22, 0.94, 0.66].map((R, i) => ring(R, 0.115, [green, neon, deep, lime][i], [0, 0, i * 0.24], [0, 0, 0])), ball(0.38, neon, [0, 0, 1])],
  tree: () => [ball(0.52, neon, [0, 1.05, 0]), ...([[-1.15, -0.7, 0.2], [0, -1.05, 0.5], [1.15, -0.7, 0.2]] as V[]).flatMap((p, i) => [pipe([[0, 1, 0], [p[0] * 0.25, 0.25, p[2]], [p[0], -0.05, p[2]], p], 0.085, deep), ball(0.38, i === 1 ? lime : green, p)])],
  collision: () => [box(1.25, 1.25, 1.1, green, [-0.86, 0.3, 0], [0.1, 0.25, 0.3], 0.18), box(1.25, 1.25, 1.1, deep, [0.86, -0.3, 0], [0.1, -0.2, 0.3], 0.18), slab([[0.2, 1.45], [-0.3, 0.05], [0.02, 0.05], [-0.22, -1.45], [0.34, 0.28], [0.02, 0.28]], 0.24, lime, [0, 0, 0.75], [0, 0, 0], 0.05)],
  ledger: () => [box(2, 2.4, 0.16, green, [0, 0, 0.36], [0, 0, 0], 0.08), box(1.85, 2.24, 0.58, mint, [0.04, 0, 0], [0, 0, 0], 0.04), box(2, 2.4, 0.16, green, [0, 0, -0.36], [0, 0, 0], 0.08), box(0.2, 2.4, 0.86, deep, [-0.96, 0, 0], [0, 0, 0], 0.09), box(0.3, 1.5, 0.08, lime, [0.5, 0.62, 0.48], [0, 0, 0], 0.03), line(0.8, -0.55, neon, -0.12, 0.48)],
  guard: () => { const s = (k: number) => (p: THREE.Shape) => { p.moveTo(0, 1.4 * k); p.bezierCurveTo(0.5 * k, 1.1 * k, 0.9 * k, 1.02 * k, 1.2 * k, 1.02 * k); p.bezierCurveTo(1.25 * k, -0.2 * k, 0.8 * k, -1.05 * k, 0, -1.5 * k); p.bezierCurveTo(-0.8 * k, -1.05 * k, -1.25 * k, -0.2 * k, -1.2 * k, 1.02 * k); p.bezierCurveTo(-0.9 * k, 1.02 * k, -0.5 * k, 1.1 * k, 0, 1.4 * k); }; return [curve(s(1), 0.3, deep), curve(s(0.78), 0.3, green, [0, 0, 0.16]), tick(1.1, neon, [-0.03, 0, 0.5], 0.13)]; },
  answer: () => [bubble(2.6, 1.75, green, [0, 0.2, 0]), word('1B', 2.3, '#eafff4', [0, 0.18, 0.23]), ball(0.26, lime, [1.28, 1.08, 0.2])],
  owes: () => ([[-1.02, green, 0], [0, neon, 0.45], [1.02, glass, 0]] as [number, M, number][]).flatMap(([x, m, z]) => [ball(0.38, m, [x, 0.72, z]), rod(0.52, 1.15, m, [x, -0.42, z], [0, 0, 0], 0.26), rod(0.56, 0.16, m, [x, -1.03, z])]),
  done: () => [box(2.05, 2.6, 0.22, deep, [0, 0, 0], [0, 0, 0], 0.12), box(1.75, 2.2, 0.1, mint, [0, -0.1, 0.13], [0, 0, 0], 0.05), box(0.85, 0.34, 0.3, lime, [0, 1.22, 0.14], [0, 0, 0], 0.1), ...[0.45, -0.2, -0.85].flatMap((y, i) => [tick(0.42, i < 2 ? neon : green, [-0.55, y, 0.24], 0.065), line(0.8, y, green, 0.3, 0.2)])],
  gate: () => [box(0.42, 2.2, 0.55, green, [-1.15, -0.2, 0], [0, 0, 0], 0.1), box(0.42, 2.2, 0.55, green, [1.15, -0.2, 0], [0, 0, 0], 0.1), ring(1.15, 0.24, green, [0, 0.85, 0], [0, 0, 0], Math.PI), box(0.92, 2.1, 0.12, neon, [-0.68, -0.22, 0.42], [0, -1.05, 0], 0.05), box(0.92, 2.1, 0.12, neon, [0.68, -0.22, 0.42], [0, 1.05, 0], 0.05), box(3, 0.2, 1, deep, [0, -1.35, 0.1], [0, 0, 0], 0.08)],
  evidence: () => [sheet(mint, [-0.25, 0.12, 0]), line(1.1, 0.8, green, -0.25), line(1.2, 0.4, green, -0.25), line(0.8, 0, neon, -0.42), ring(0.62, 0.13, deep, [0.55, -0.45, 0.6]), rod(0.58, 0.05, glass, [0.55, -0.45, 0.6], [Math.PI / 2, 0, 0]), pill(0.14, 0.75, lime, [1.25, -1.2, 0.6], [0, 0, 0.75])],
  vague: () => [pipe([[-0.72, 0.62, 0], [-0.5, 1.2, 0], [0.1, 1.4, 0], [0.7, 1.05, 0], [0.62, 0.42, 0], [0.12, 0, 0], [0, -0.45, 0]], 0.24, neon), ball(0.3, lime, [0, -1.15, 0]), ball(0.62, glass, [-1, -0.5, -0.5]), ball(0.4, glass, [1.15, -0.6, 0.2])],
  completeness: () => [ring(1.15, 0.2, deep), ring(1.15, 0.24, neon, [0, 0, 0.02], [0, 0, -0.6], Math.PI * 1.35), ball(0.42, lime)],
  risk: () => [box(0.62, 0.95, 0.62, green, [-0.92, -0.72, 0]), box(0.62, 1.65, 0.62, neon, [0, -0.37, 0]), box(0.62, 2.45, 0.62, lime, [0.92, 0.03, 0])],
  second: () => [curve((p) => { p.moveTo(-1.45, 0); p.quadraticCurveTo(0, 1.55, 1.45, 0); p.quadraticCurveTo(0, -1.55, -1.45, 0); }, 0.3, mint), rod(0.62, 0.3, green, [0, 0, 0.25], [Math.PI / 2, 0, 0]), ball(0.33, deep, [0, 0, 0.36]), ball(0.13, lime, [0.18, 0.2, 0.66])],
  link: () => [[-0.55, 0.28, green, 0.35], [0.55, -0.28, neon, -0.35]].map(([x, y, m, z]) => { const g = new THREE.Group(), k = m as M; g.add(ring(0.5, 0.17, k, [0.35, 0, 0], [0, 0, -Math.PI / 2], Math.PI), ring(0.5, 0.17, k, [-0.35, 0, 0], [0, 0, Math.PI / 2], Math.PI), rod(0.17, 0.7, k, [0, 0.5, 0], [0, 0, Math.PI / 2]), rod(0.17, 0.7, k, [0, -0.5, 0], [0, 0, Math.PI / 2])); return put(g, [x as number, y as number, 0], [z as number * 1.6, 0, -0.5]); }),
  sheet: () => [sheet(mint), ...[0.65, 0, -0.65].flatMap((y, i) => [ring(0.17, 0.05, green, [-0.52, y, 0.12]), ...(i === 1 ? [ball(0.12, neon, [-0.52, y, 0.14])] : []), line(0.85, y, i === 1 ? neon : green, 0.2)])],
  tongues: () => [bubble(1.7, 1.45, deep, [-0.6, 0.55, -0.2]), word('A', 1.7, '#eafff4', [-0.6, 0.53, 0.03]), bubble(1.7, 1.45, neon, [0.6, -0.45, 0.4], false), word('अ', 1.8, '#032516', [0.6, -0.5, 0.63])],
  envelope: () => [box(2.6, 1.75, 0.3, green, [0, 0, 0], [0, 0, 0], 0.12), slab([[-1.2, 0.8], [1.2, 0.8], [0, -0.22]], 0.1, neon, [0, 0, 0.2], [0, 0, 0], 0.05), ball(0.34, lime, [1.2, 0.82, 0.3])],
  tone: () => [rod(1.3, 0.42, green, [0, 0, 0], [Math.PI / 2, 0, 0]), ball(0.19, mint, [-0.45, 0.35, 0.25]), ball(0.19, mint, [0.45, 0.35, 0.25]), ring(0.66, 0.1, lime, [0, -0.05, 0.26], [0, 0, Math.PI + 0.35], Math.PI - 0.7)],
  agreement: () => [sheet(mint, [-0.15, 0, 0]), line(1.1, 0.75, green, -0.15), line(1.1, 0.35, green, -0.15), pipe([[-0.75, -0.68, 0.14], [-0.5, -0.45, 0.14], [-0.4, -0.8, 0.14], [-0.1, -0.5, 0.14], [0.2, -0.7, 0.14]], 0.05, neon), put((() => { const g = new THREE.Group(); g.add(rod(0.15, 1.5, deep, [0, 0.55, 0]), rod(0.02, 0.35, lime, [0, -0.37, 0], [0, 0, 0], 0.15)); return g; })(), [0.55, -0.35, 0.45], [0.3, 0, -0.65])],
  path: () => [...([[-1.15, -0.95, 0], [-0.35, -0.3, 0.1], [0.45, 0.3, 0]] as V[]).map((p, i) => rod(0.42, 0.26, [deep, green, neon][i], p)), pipe([[-1.15, -0.72, 0], [-0.7, 0, 0], [-0.35, -0.08, 0]], 0.06, mint), pipe([[-0.35, -0.08, 0], [0.1, 0.7, 0], [0.45, 0.52, 0]], 0.06, mint), rod(0.07, 1.5, mint, [0.62, 1, 0]), slab([[0, 0], [0.95, -0.32], [0, -0.64]], 0.1, lime, [0.7, 1.68, 0], [0, 0, 0], 0.04)],
  creep: () => [ring(1.2, 0.2, deep, [0, -0.35, 0], [0, 0, 0], Math.PI), ring(1.2, 0.24, neon, [0, -0.35, 0.02], [0, 0, Math.PI * 0.42], Math.PI * 0.58), ring(1.2, 0.25, lime, [0, -0.35, 0.03], [0, 0, 0], Math.PI * 0.22), ball(0.27, mint, [0, -0.35, 0.1]), pill(0.09, 0.9, mint, [0.36, 0.05, 0.15], [0, 0, -0.75])],
  change: () => [sheet(green, [0.2, -0.12, -0.2], [0, 0, -0.12]), sheet(mint, [-0.1, 0.05, 0.1]), box(0.62, 0.17, 0.12, lime, [-0.1, -0.5, 0.24], [0, 0, 0], 0.05), box(0.68, 0.18, 0.12, green, [-0.1, 0.5, 0.24], [0, 0, 0], 0.05), box(0.18, 0.68, 0.12, green, [-0.1, 0.5, 0.24], [0, 0, 0], 0.05)],
  compare: () => [box(1.35, 2, 0.16, deep, [-0.72, 0.18, -0.2], [0, 0, 0], 0.07), box(1.35, 2, 0.16, mint, [0.72, -0.18, 0.2], [0, 0, 0], 0.07), pipe([[-0.7, 0.15, 0.55], [0.6, 0.15, 0.55]], 0.1, neon), rod(0.32, 0.55, neon, [0.8, 0.15, 0.55], [0, 0, -Math.PI / 2], 0.01)],
  brief: () => [box(2.6, 1.8, 0.75, green, [0, -0.2, 0], [0, 0, 0], 0.2), box(2.64, 0.16, 0.8, deep, [0, 0, 0], [0, 0, 0], 0.05), box(0.4, 0.42, 0.3, lime, [0, 0, 0.35], [0, 0, 0], 0.08), ring(0.46, 0.11, neon, [0, 0.72, 0], [0, 0, 0], Math.PI)],
  export: () => [box(2.4, 0.3, 1.2, green, [0, -1.1, 0], [0, 0, 0], 0.1), box(0.3, 0.8, 1.2, green, [-1.05, -0.8, 0], [0, 0, 0], 0.1), box(0.3, 0.8, 1.2, green, [1.05, -0.8, 0], [0, 0, 0], 0.1), rod(0.2, 1.2, neon, [0, -0.05, 0]), rod(0.62, 0.8, neon, [0, 0.92, 0], [0, 0, 0], 0.02)],
};

const SIZE = 384, canvas = document.createElement('canvas'), gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
gl.setSize(SIZE * 2, SIZE * 2); gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 0.92;
const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.6;
const key = put(new THREE.DirectionalLight('#eafff4', 1.9), [-3, 5, 5]), rim = put(new THREE.DirectionalLight('#39f59b', 4), [4, 1, -4]); scene.add(key, rim);
const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
const out = document.createElement('canvas'); out.width = out.height = SIZE;

function draw(name: string): string {
  const g = new THREE.Group(); g.add(...ICONS[name]()); g.rotation.set(0.28, -0.48, 0.04); scene.add(g);
  const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); g.position.sub(c);
  cam.position.set(0, 0, (Math.max(s.x, s.y) / 2 / Math.tan((13 * Math.PI) / 180)) * 1.06 + s.z / 2); gl.render(scene, cam); scene.remove(g);
  const x = out.getContext('2d')!; x.clearRect(0, 0, SIZE, SIZE); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, SIZE, SIZE); return out.toDataURL('image/webp', 0.86);
}
await Promise.all([document.fonts.load('800 40px "Archivo Variable"', '1B A'), document.fonts.load('800 40px "Noto Sans Devanagari Variable"', 'अ')]);
(window as never as { icons: unknown }).icons = { names: Object.keys(ICONS), draw };
