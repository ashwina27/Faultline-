/** Picks how much 3D a device gets. People can override it, and slow frames lower it automatically. */
export type Tier = 'high' | 'medium' | 'low' | 'off';
const KEY = 'faultline:v2:motion';

export function detectTier(): Tier {
  if (typeof window === 'undefined') return 'off';
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try { gl = document.createElement('canvas').getContext('webgl2'); } catch { /* no WebGL */ }
  if (!gl) return 'off';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || /swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'low';
  const small = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency ?? 4, memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  if (cores <= 2 || memory <= 2) return 'low';
  return small || cores <= 4 || memory <= 4 ? 'medium' : 'high';
}
export function savedTier(): Tier | null { try { const v = localStorage.getItem(KEY); return v === 'high' || v === 'medium' || v === 'low' || v === 'off' ? v : null; } catch { return null; } }
export function saveTier(t: Tier | null) { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch { /* storage blocked */ } }
