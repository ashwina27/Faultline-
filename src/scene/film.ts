/** The scroll film: owns the renderer, the camera path and the frame loop. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildMachine, RINGS } from './machine';
import { buildWorld } from './world';
import { fault } from './materials';
import type { Tier } from './quality';

type V = [number, number, number];
interface Shot { cam: V; look: V; split: number; open: number; ring: number; tall?: { cam: V; look: V } }
/** One shot for each chapter of the page, in order. `tall` is the framing for phones. */
const close = (n: number): Shot => { const r = (RINGS[n].r[0] + RINGS[n].r[1]) / 2; return { cam: [-1.9, r + 0.9, 4.9 - n * 0.25], look: [-1.75, r - 0.35, 0], split: 0.3, open: 0, ring: n, tall: { cam: [0.2, r - 0.4, 7.4], look: [0, r - 1.5, 0] } }; };
export const SHOTS: Shot[] = [
  { cam: [3, -5.2, 47], look: [-9.5, -0.6, 0], split: 1, open: 0, ring: -1, tall: { cam: [0, -4.5, 56], look: [0, -7, 0] } },
  { cam: [1.5, -3.5, 33], look: [-8, -0.6, 0], split: 1, open: 0, ring: -1, tall: { cam: [0, -4, 44], look: [0, -6, 0] } },
  { cam: [-3.4, 6.9, 6.8], look: [2.2, 7.7, 0], split: 0.9, open: 0, ring: -1, tall: { cam: [-1.2, 7.4, 8.6], look: [0, 5.6, 0] } },
  { cam: [-13.5, 2.2, 17.5], look: [-5.4, -0.2, 0], split: 0.8, open: 0, ring: -2, tall: { cam: [-9, 1, 30], look: [0, -4.5, 0] } },
  close(0), close(1), close(2), close(3), close(4),
  { cam: [0, 0.2, 27], look: [-7.2, 0, 0], split: 1, open: 0.05, ring: -2, tall: { cam: [0, 0, 41], look: [0, -5, 0] } },
  { cam: [0, 0, 11], look: [0, 0, -30], split: 1, open: 1, ring: -2 },
  { cam: [-1.8, -0.6, -13], look: [2.2, 0.9, -30], split: 1, open: 1, ring: -2, tall: { cam: [-2.5, -1, -11], look: [3, -1.2, -28] } },
  { cam: [1.9, -0.1, -41], look: [-8.4, 0.1, -50], split: 1, open: 1, ring: -2, tall: { cam: [1.6, -0.6, -39.5], look: [-3.7, -1.6, -50] } },
  { cam: [0, -0.6, -57], look: [-6.4, -0.2, -78], split: 1, open: 1, ring: -2, tall: { cam: [0, -0.6, -55], look: [0, -6.5, -78] } },
];

export interface Film { setProgress: (p: number) => void; setTier: (t: Tier) => void; dispose: () => void; renderAt: (p: number, time?: number) => void }

export function createFilm(canvas: HTMLCanvasElement, tier: Tier, onSlow: () => void): Film {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== 'high', powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030605); scene.fog = new THREE.FogExp2(0x04140d, 0.0135);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 260);

  const low = tier === 'low';
  const machine = buildMachine(low), world = buildWorld(tier);
  scene.add(machine.group, world.canyon, world.tunnel);

  /* Reflections come from a small lit room rendered once. */
  const room = new THREE.Scene(); room.background = new THREE.Color(0x020604);
  const lamp = (x: number, y: number, z: number, w: number, h: number, c: number, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  lamp(-6, 7, 5, 6, 3, 0xe9fff4, 7); lamp(8, 2, 4, 1.4, 9, 0x2bff9a, 5); lamp(0, -6, 6, 10, 1.2, 0x0f9a5c, 4); lamp(-8, -1, -3, 2, 8, 0x37d18d, 3); lamp(2, 9, -2, 9, 1, 0xbfffe0, 5);
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(room, 0.03); scene.environment = env.texture; scene.environmentIntensity = 0.62; pmrem.dispose();
  room.traverse((x) => { if (x instanceof THREE.Mesh) { x.geometry.dispose(); (x.material as THREE.Material).dispose(); } });

  const key = new THREE.DirectionalLight(0xeafff4, 2.4); key.position.set(-14, 16, 22);
  const rim = new THREE.DirectionalLight(0x1fe08a, 2.6); rim.position.set(16, 5, -9);
  const heart = new THREE.PointLight(0x4dffab, 26, 34, 1.8); heart.position.set(0, 0, 4.5);
  const follow = new THREE.PointLight(0xe2fff2, 14, 22, 1.7);
  scene.add(key, rim, heart, follow);

  let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null;
  if (tier === 'high') {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.45, 0.92);
    composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  }

  let current: Tier = tier, W = 1, H = 1;
  const resize = () => {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const cap = current === 'high' ? 1.75 : current === 'medium' ? 1.35 : 1;
    const ratio = Math.min(devicePixelRatio || 1, cap);
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    if (composer) { composer.setPixelRatio(ratio); composer.setSize(W, H); bloom!.setSize(W * ratio / 2, H * ratio / 2); }
    camera.aspect = W / H; camera.fov = W / H < 0.8 ? 46 : 38; camera.updateProjectionMatrix(); dirty = true;
  };

  let target = 0, now = 0, dirty = true, raf = 0, last = 0, clock = 0, slow = 0, seen = 0;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  const ease = (t: number) => t * t * (3 - 2 * t);
  const spline = (pick: (s: Shot) => V, i: number, t: number, out: THREE.Vector3) => {
    const at = (k: number) => pick(SHOTS[Math.min(SHOTS.length - 1, Math.max(0, k))]);
    a.fromArray(at(i - 1)); b.fromArray(at(i)); c.fromArray(at(i + 1)); d.fromArray(at(i + 2));
    /* Monotone-ish Hermite: gentle tangents keep the camera from swinging through the machine. */
    const k = 0.18, t2 = t * t, t3 = t2 * t;
    const m0 = c.clone().sub(a).multiplyScalar(k), m1 = d.clone().sub(b).multiplyScalar(k);
    out.copy(b).multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(m0, t3 - 2 * t2 + t).addScaledVector(c, -2 * t3 + 3 * t2).addScaledVector(m1, t3 - t2);
  };

  const pose = (p: number, time: number) => {
    const tall = W / H < 0.8, i = Math.min(SHOTS.length - 2, Math.max(0, Math.floor(p))), f = Math.min(1, Math.max(0, p - i));
    const hold = ease(Math.min(1, Math.max(0, (f - 0.18) / 0.64))); // rest on each shot, travel between them
    spline((s) => (tall && s.tall ? s.tall.cam : s.cam), i, hold, cam); spline((s) => (tall && s.tall ? s.tall.look : s.look), i, hold, look);
    const A = SHOTS[i], B = SHOTS[i + 1], mix = (x: number, y: number) => x + (y - x) * hold;
    fault.split.value = mix(A.split, B.split); fault.open.value = mix(A.open, B.open);
    const far = Math.min(1, cam.distanceTo(look) / 30);
    camera.position.copy(cam).add(a.set(mouse.x * 1.5 * far, -mouse.y * 0.9 * far, 0)); camera.lookAt(look.x + mouse.x * 0.25, look.y - mouse.y * 0.18, look.z);
    follow.position.copy(camera.position).add(a.set(1.5, 2, 1));

    const active = hold > 0.5 ? B.ring : A.ring;
    machine.rings.forEach((ring, n) => {
      const dir = n % 2 ? 1 : -1; ring.rotation.z = dir * (time * (0.05 + n * 0.012) + p * (0.5 + n * 0.09));
      const on = active === -2 || active === n, k = on ? (active === n ? 1.25 : 0.95) : active === -1 ? 0.62 : 0.2;
      for (const m of machine.glow[n]) { m.color.lerp(on && active === n ? tint.setRGB(0.42 * k, 1.05 * k, 0.7 * k) : tint.setRGB(0.72 * k, 0.95 * k, 0.84 * k), still ? 1 : 0.12); }
    });
    machine.outer.rotation.z = -time * 0.018 - p * 0.16; machine.needle.rotation.z = -time * 0.35 - p * 1.7;
    const inside = camera.position.z < -2;
    world.tunnel.visible = fault.open.value > 0.02; world.canyon.visible = !inside; machine.group.visible = camera.position.z > -3;
    world.links.opacity = Math.min(1, Math.max(0, (p - 10.2) * 1.6));
    world.card.opacity = Math.min(1, Math.max(0, (p - 11.25) * 2.5)); // hidden until its own chapter, so it never sits behind other words
    heart.intensity = 26 + fault.open.value * 40; heart.position.z = 4.5 - fault.open.value * 14;
    (scene.fog as THREE.FogExp2).density = inside ? 0.017 : 0.0135;
    world.dust.rotation.y = time * 0.006; world.dust.position.y = Math.sin(time * 0.12) * 0.8; world.time.value = time;
  };
  const tint = new THREE.Color();
  let still = low;
  const draw = () => { if (composer && current === 'high') composer.render(); else renderer.render(scene, camera); };

  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.1, (t - last) / 1000 || 0.016)); // a first frame can be stamped before `last`
    last = t;
    if (still) { if (!dirty && Math.abs(target - now) < 0.001) return; now = target; dirty = false; pose(now, 0); draw(); return; }
    clock += dt; now += (target - now) * (1 - Math.exp(-dt * 5)); mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;
    pose(now, clock); draw();
    /* Lower the quality once if frames stay slow. The first second does not count: shaders compile then. */
    if (++seen > 50) { slow = slow * 0.96 + dt * 0.04; if (slow > 0.042 && seen > 140) { seen = 0; slow = 0; onSlow(); } }
  };
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { mouse.tx = (e.clientX / innerWidth) * 2 - 1; mouse.ty = (e.clientY / innerHeight) * 2 - 1; } };
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  addEventListener('resize', resize); addEventListener('pointermove', move, { passive: true }); document.addEventListener('visibilitychange', vis);
  resize(); vis();

  return {
    setProgress: (p) => { target = Math.min(SHOTS.length - 1, Math.max(0, p)); },
    setTier: (t) => { current = t; still = t === 'low'; dirty = true; resize(); },
    renderAt: (p, time = 0) => { cancelAnimationFrame(raf); const s = still; still = true; target = now = p; pose(p, time); draw(); still = s; },
    dispose: () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('pointermove', move); document.removeEventListener('visibilitychange', vis); machine.dispose(); world.dispose(); env.dispose(); composer?.dispose(); renderer.dispose(); },
  };
}
