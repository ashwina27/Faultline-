import * as THREE from 'three';

const DISPLAY = '"Archivo Variable", Archivo, "Arial Narrow", Arial, sans-serif';
const MONO = '"Martian Mono Variable", ui-monospace, Menlo, monospace';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
function finish(c: HTMLCanvasElement, wrap = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (wrap) t.wrapS = THREE.RepeatWrapping;
  return t;
}
/** Text that runs around a ring. The canvas is one full turn. */
export function bandTexture(words: string[], ink = '#d8ffe9'): THREE.CanvasTexture {
  const [c, x] = canvas(4096, 160);
  x.fillStyle = '#020504'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = ink; x.textBaseline = 'middle'; x.textAlign = 'center';
  x.font = `800 104px ${DISPLAY}`;
  const n = Math.max(1, Math.round(16 / words.length)) * words.length, step = c.width / n;
  for (let i = 0; i < n; i++) {
    x.save(); x.translate(i * step + step / 2, c.height / 2 + 6);
    const w = x.measureText(words[i % words.length]).width;
    x.scale(Math.min(1.1, (step * 0.8) / w), 1); x.globalAlpha = i % words.length === 0 ? 1 : 0.82;
    x.fillText(words[i % words.length], 0, 0); x.restore();
    x.globalAlpha = 0.7; x.fillRect(i * step - 3, 30, 6, 100);
  }
  return finish(c, true);
}
/** One word plate. */
export function plateTexture(word: string): THREE.CanvasTexture {
  const [c, x] = canvas(512, 200);
  x.fillStyle = '#030806'; x.fillRect(0, 0, 512, 200);
  x.fillStyle = '#e6fff1'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 120px ${DISPLAY}`;
  const w = x.measureText(word).width; x.translate(256, 108); x.scale(Math.min(1.25, 440 / w), 1); x.fillText(word, 0, 0);
  return finish(c);
}
/** A hanging sheet with a line from a request. */
export function sheetTexture(line: string, kicker: string): THREE.CanvasTexture {
  const [c, x] = canvas(640, 400);
  x.fillStyle = '#04110b'; x.fillRect(0, 0, 640, 400);
  x.strokeStyle = '#2fe08f'; x.lineWidth = 6; x.strokeRect(6, 6, 628, 388);
  x.fillStyle = '#58c996'; x.font = `500 24px ${MONO}`; x.fillText(kicker, 40, 62);
  x.fillStyle = '#dcffec'; x.font = `800 82px ${DISPLAY}`;
  let y = 160, row = '';
  for (const w of line.split(' ')) { if (row && x.measureText(`${row} ${w}`).width > 560) { x.fillText(row, 38, y); y += 88; row = w; } else row = row ? `${row} ${w}` : w; }
  x.fillText(row, 38, y);
  return finish(c);
}
/** The evidence card: a request with its quote marked. */
export function evidenceTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(1024, 1024);
  x.fillStyle = '#03100a'; x.fillRect(0, 0, 1024, 1024);
  x.strokeStyle = '#e9fff3'; x.lineWidth = 10; x.strokeRect(5, 5, 1014, 1014);
  x.fillStyle = '#6fe0ab'; x.font = `500 32px ${MONO}`; x.fillText('Client request', 64, 96);
  x.font = `650 62px ${DISPLAY}`;
  const rows: [string, boolean][][] = [[['We need a website', true]], [['with a ', false], ['contact form', true], ['.', false]], [['Make it ', false], ['modern', false], ['.', false]]];
  rows.forEach((r, i) => { let px = 64; const y = 190 + i * 96; for (const [t, on] of r) { const w = x.measureText(t).width; if (on) { x.fillStyle = '#39f59b'; x.fillRect(px - 8, y - 56, w + 16, 76); x.fillStyle = '#02110a'; } else x.fillStyle = '#dcffec'; x.fillText(t, px, y); px += w; } });
  const line = (y: number, tag: string, name: string, mode: 0 | 1 | 2) => {
    x.strokeStyle = 'rgba(120,255,190,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, y - 74); x.lineTo(960, y - 74); x.stroke();
    x.fillStyle = '#dcffec'; x.font = `650 50px ${DISPLAY}`; x.fillText(name, 64, y);
    x.font = `600 30px ${MONO}`; const w = x.measureText(tag).width + 48;
    if (mode === 0) { x.fillStyle = '#39f59b'; x.fillRect(960 - w, y - 48, w, 64); x.fillStyle = '#02110a'; } else { x.strokeStyle = mode === 1 ? '#d9f36b' : '#a9c4b6'; x.setLineDash(mode === 2 ? [10, 8] : []); x.strokeRect(960 - w, y - 48, w, 64); x.setLineDash([]); x.fillStyle = mode === 1 ? '#d9f36b' : '#a9c4b6'; }
    x.fillText(tag, 960 - w + 24, y - 5);
  };
  line(560, 'Confirmed', 'Website', 0); line(680, 'Confirmed', 'Contact form', 0); line(800, 'Unclear', '“modern”', 1); line(920, 'Missing', 'Deadline', 2);
  return finish(c);
}
/** Soft round glow used in place of bloom on small devices and for the end light. */
export function glowTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(210,255,230,1)'); g.addColorStop(0.25, 'rgba(80,255,170,.55)'); g.addColorStop(1, 'rgba(0,60,35,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return finish(c);
}
