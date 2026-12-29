/** The feature icons, modelled in three.js. scripts/icons.ts opens this page and saves each one as a picture. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import '@fontsource-variable/archivo/standard.css';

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
const slab = (pts: [number, number][], depth: number, m: M, at?: V, turn?: V, bevel = 0.07) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6 }); g.translate(0, 0, -depth / 2); return put(new THREE.Mesh(g, m), at, turn); };
const word = (text: string, size: number, color: string, at: V) => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = color; x.font = '800 300px "Archivo Variable"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 270);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return put(new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true })), at);
};
const bubble = (w: number, h: number, m: M, at?: V, left = true) => { const g = new THREE.Group(), k = left ? -1 : 1; g.add(box(w, h, 0.42, m, [0, 0, 0], [0, 0, 0], 0.2)); g.add(slab([[k * w * 0.32, -h / 2 + 0.1], [k * w * 0.02, -h / 2 + 0.1], [k * w * 0.36, -h / 2 - 0.34]], 0.2, m, [0, 0, 0], [0, 0, 0], 0.06)); return put(g, at); };
const sheet = (m: M = mint, at?: V, turn?: V) => box(1.75, 2.3, 0.16, m, at, turn, 0.07);
const line = (w: number, y: number, m: M = green, x = 0, z = 0.12) => box(w, 0.15, 0.1, m, [x, y, z], [0, 0, 0], 0.05);

const ICONS: Record<string, () => THREE.Object3D[]> = {
  collision: () => [box(1.25, 1.25, 1.1, green, [-0.86, 0.3, 0], [0.1, 0.25, 0.3], 0.18), box(1.25, 1.25, 1.1, deep, [0.86, -0.3, 0], [0.1, -0.2, 0.3], 0.18), slab([[0.2, 1.45], [-0.3, 0.05], [0.02, 0.05], [-0.22, -1.45], [0.34, 0.28], [0.02, 0.28]], 0.24, lime, [0, 0, 0.75], [0, 0, 0], 0.05)],
  ledger: () => [box(2, 2.4, 0.16, green, [0, 0, 0.36], [0, 0, 0], 0.08), box(1.85, 2.24, 0.58, mint, [0.04, 0, 0], [0, 0, 0], 0.04), box(2, 2.4, 0.16, green, [0, 0, -0.36], [0, 0, 0], 0.08), box(0.2, 2.4, 0.86, deep, [-0.96, 0, 0], [0, 0, 0], 0.09), box(0.3, 1.5, 0.08, lime, [0.5, 0.62, 0.48], [0, 0, 0], 0.03), line(0.8, -0.55, neon, -0.12, 0.48)],
  answer: () => [bubble(2.6, 1.75, green, [0, 0.2, 0]), word('1B', 2.3, '#eafff4', [0, 0.18, 0.23]), ball(0.26, lime, [1.28, 1.08, 0.2])],
  gate: () => [box(0.42, 2.2, 0.55, green, [-1.15, -0.2, 0], [0, 0, 0], 0.1), box(0.42, 2.2, 0.55, green, [1.15, -0.2, 0], [0, 0, 0], 0.1), ring(1.15, 0.24, green, [0, 0.85, 0], [0, 0, 0], Math.PI), box(0.92, 2.1, 0.12, neon, [-0.68, -0.22, 0.42], [0, -1.05, 0], 0.05), box(0.92, 2.1, 0.12, neon, [0.68, -0.22, 0.42], [0, 1.05, 0], 0.05), box(3, 0.2, 1, deep, [0, -1.35, 0.1], [0, 0, 0], 0.08)],
  evidence: () => [sheet(mint, [-0.25, 0.12, 0]), line(1.1, 0.8, green, -0.25), line(1.2, 0.4, green, -0.25), line(0.8, 0, neon, -0.42), ring(0.62, 0.13, deep, [0.55, -0.45, 0.6]), rod(0.58, 0.05, glass, [0.55, -0.45, 0.6], [Math.PI / 2, 0, 0]), pill(0.14, 0.75, lime, [1.25, -1.2, 0.6], [0, 0, 0.75])],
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
await document.fonts.load('800 40px "Archivo Variable"', '1B');
(window as never as { icons: unknown }).icons = { names: Object.keys(ICONS), draw };
