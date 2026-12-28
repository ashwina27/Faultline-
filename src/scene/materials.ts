import * as THREE from 'three';

/** The fault: a jagged line through the machine. `split` is the slip, `open` moves the halves apart. */
export const fault = { split: { value: 1 }, open: { value: 0 } };
const GLSL = /* glsl */ `
  uniform float uSplit; uniform float uOpen; uniform float uSide;
  const vec2 FN = vec2(0.9511, 0.3090); const vec2 FT = vec2(-0.3090, 0.9511);
  float tri(float x) { return abs(fract(x) - 0.5) * 2.0 - 0.5; }
  float jag(float y) { return 1.1 * tri(y * 0.13 + 0.2) + 0.45 * tri(y * 0.41 + 0.7) + 0.16 * tri(y * 1.3); }
`;
export function faulted<T extends THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>(m: T, side: 1 | -1): T {
  const lit = m instanceof THREE.MeshStandardMaterial;
  m.onBeforeCompile = (s) => {
    s.uniforms.uSplit = fault.split; s.uniforms.uOpen = fault.open; s.uniforms.uSide = { value: side };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\nvarying vec2 vFault;`)
      .replace('#include <project_vertex>', /* glsl */ `
        vec4 fw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fw = instanceMatrix * fw;
        #endif
        fw = modelMatrix * fw;
        vFault = fw.xy;
        fw.xy += uSide * (FN * (0.10 * uSplit + 7.5 * uOpen) + FT * 0.62 * uSplit);
        vec4 mvPosition = viewMatrix * fw;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}\nvarying vec2 vFault;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float fd = (dot(vFault, FN) - jag(dot(vFault, FT))) * uSide;
        if (fd < 0.0) discard;`)
      .replace(lit ? '#include <emissivemap_fragment>' : '#include <opaque_fragment>', (lit ? '#include <emissivemap_fragment>\n totalEmissiveRadiance' : 'outgoingLight')
        + ` += vec3(0.16, 1.0, 0.52) * (smoothstep(0.16, 0.0, fd) * 1.6 + smoothstep(1.3, 0.0, fd) * 0.12) * max(uSplit, uOpen);\n${lit ? '' : '#include <opaque_fragment>'}`);
  };
  m.customProgramCacheKey = () => `fault${side}${lit}`;
  return m;
}
