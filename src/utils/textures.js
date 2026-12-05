import * as THREE from 'three';

function createCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

/**
 * Generates a soft photographic bokeh / studio vignette backdrop texture.
 */
export function createBackdropTexture(centerColor, midColor, edgeColor, bokehDots = []) {
  const size = 512;
  const { canvas, ctx } = createCanvas(size);

  const grad = ctx.createRadialGradient(
    size * 0.48,
    size * 0.42,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.78
  );
  grad.addColorStop(0.0, centerColor);
  grad.addColorStop(0.55, midColor);
  grad.addColorStop(1.0, edgeColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft out-of-focus bokeh circles for natural photography depth
  for (const dot of bokehDots) {
    const bGrad = ctx.createRadialGradient(dot.x * size, dot.y * size, 0, dot.x * size, dot.y * size, dot.r * size);
    bGrad.addColorStop(0, dot.color);
    bGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bGrad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * White Campanula petal texture + matching delicate vein bumpMap.
 */
export function createWhitePetalTexture() {
  const size = 512;
  const diff = createCanvas(size);
  const bump = createCanvas(size);

  const grad = diff.ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#c8d6b2');
  grad.addColorStop(0.14, '#eff1ea');
  grad.addColorStop(0.52, '#fafaf7');
  grad.addColorStop(1.0, '#ffffff');
  diff.ctx.fillStyle = grad;
  diff.ctx.fillRect(0, 0, size, size);

  bump.ctx.fillStyle = '#808080';
  bump.ctx.fillRect(0, 0, size, size);

  // Subtle cellular micro-grain
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    diff.ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(205,212,198,0.05)';
    diff.ctx.fillRect(x, y, 3, 6);
  }

  // Delicate radial veins on both diffuse & bump
  for (let i = -6; i <= 6; i++) {
    const startX = size * 0.5 + i * 7;
    const endX = size * 0.5 + i * 38;
    const cpX = size * 0.5 + i * 22;

    diff.ctx.strokeStyle = i === 0 ? 'rgba(182, 194, 174, 0.42)' : 'rgba(195, 204, 188, 0.34)';
    diff.ctx.lineWidth = i === 0 ? 2.4 : 1.3;
    diff.ctx.beginPath();
    diff.ctx.moveTo(startX, size);
    diff.ctx.quadraticCurveTo(cpX, size * 0.5, endX, 10);
    diff.ctx.stroke();

    bump.ctx.strokeStyle = 'rgba(210, 210, 210, 0.55)';
    bump.ctx.lineWidth = i === 0 ? 3.2 : 1.8;
    bump.ctx.beginPath();
    bump.ctx.moveTo(startX, size);
    bump.ctx.quadraticCurveTo(cpX, size * 0.5, endX, 10);
    bump.ctx.stroke();
  }

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  return { map, bumpMap };
}

/**
 * Serrated green leaf texture + realistic vein bumpMap + crisp alpha cutout.
 */
export function createLeafTexture() {
  const size = 512;
  const diff = createCanvas(size);
  const bump = createCanvas(size);

  diff.ctx.clearRect(0, 0, size, size);
  bump.ctx.fillStyle = '#787878';
  bump.ctx.fillRect(0, 0, size, size);

  diff.ctx.save();
  diff.ctx.beginPath();
  const cx = size * 0.5;
  const topY = 22;
  const botY = size - 20;
  const steps = 46;

  diff.ctx.moveTo(cx, botY);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const y = botY - t * (botY - topY);
    const baseWidth = Math.sin(Math.pow(t, 0.72) * Math.PI) * (size * 0.35);
    const tooth = i % 3 === 0 && t > 0.12 && t < 0.94 ? 15 : 0;
    diff.ctx.lineTo(cx + baseWidth + tooth, y);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const t = i / steps;
    const y = botY - t * (botY - topY);
    const baseWidth = Math.sin(Math.pow(t, 0.72) * Math.PI) * (size * 0.35);
    const tooth = i % 3 === 0 && t > 0.12 && t < 0.94 ? 15 : 0;
    diff.ctx.lineTo(cx - baseWidth - tooth, y);
  }
  diff.ctx.closePath();
  diff.ctx.clip();

  // Natural multi-tone leaf chlorophyll gradient
  const grad = diff.ctx.createLinearGradient(0, botY, 0, topY);
  grad.addColorStop(0, '#234c18');
  grad.addColorStop(0.45, '#3b7425');
  grad.addColorStop(0.85, '#529132');
  grad.addColorStop(1, '#66a740');
  diff.ctx.fillStyle = grad;
  diff.ctx.fillRect(0, 0, size, size);

  // Subtle organic mottling
  for (let i = 0; i < 220; i++) {
    const rx = Math.random() * size;
    const ry = Math.random() * size;
    const r = 6 + Math.random() * 20;
    diff.ctx.fillStyle = Math.random() > 0.5 ? 'rgba(110, 170, 62, 0.08)' : 'rgba(20, 48, 12, 0.09)';
    diff.ctx.beginPath();
    diff.ctx.arc(rx, ry, r, 0, Math.PI * 2);
    diff.ctx.fill();
  }

  // Midrib
  diff.ctx.strokeStyle = 'rgba(148, 196, 94, 0.78)';
  diff.ctx.lineWidth = 5;
  diff.ctx.beginPath();
  diff.ctx.moveTo(cx, botY);
  diff.ctx.lineTo(cx, topY + 14);
  diff.ctx.stroke();

  bump.ctx.strokeStyle = '#d4d4d4';
  bump.ctx.lineWidth = 6;
  bump.ctx.beginPath();
  bump.ctx.moveTo(cx, botY);
  bump.ctx.lineTo(cx, topY + 14);
  bump.ctx.stroke();

  // Lateral veins + embossed bump
  diff.ctx.lineWidth = 2.4;
  diff.ctx.strokeStyle = 'rgba(138, 188, 86, 0.56)';
  bump.ctx.lineWidth = 3.2;
  bump.ctx.strokeStyle = '#bcbcbc';
  for (let i = 1; i <= 8; i++) {
    const t = i / 9.2;
    const y = botY - t * (botY - topY);
    const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * (size * 0.32);

    for (const dir of [1, -1]) {
      diff.ctx.beginPath();
      diff.ctx.moveTo(cx, y);
      diff.ctx.quadraticCurveTo(cx + dir * w * 0.5, y - 16, cx + dir * w, y - 34);
      diff.ctx.stroke();

      bump.ctx.beginPath();
      bump.ctx.moveTo(cx, y);
      bump.ctx.quadraticCurveTo(cx + dir * w * 0.5, y - 16, cx + dir * w, y - 34);
      bump.ctx.stroke();
    }
  }

  diff.ctx.restore();

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  return { map, bumpMap };
}

/**
 * Alien crimson-magenta & deep indigo trumpet flower diffuse + emissive + bump textures.
 */
export function createAlienTrumpetTextures() {
  const size = 512;
  const diff = createCanvas(size);
  const emis = createCanvas(size);
  const bump = createCanvas(size);

  const dGrad = diff.ctx.createLinearGradient(0, size, 0, 0);
  dGrad.addColorStop(0.0, '#07051b');
  dGrad.addColorStop(0.24, '#181042');
  dGrad.addColorStop(0.46, '#5c1d52');
  dGrad.addColorStop(0.76, '#ab4869');
  dGrad.addColorStop(0.93, '#dc90a8');
  dGrad.addColorStop(1.0, '#fff2f8');
  diff.ctx.fillStyle = dGrad;
  diff.ctx.fillRect(0, 0, size, size);

  const eGrad = emis.ctx.createLinearGradient(0, size, 0, 0);
  eGrad.addColorStop(0.0, '#02020c');
  eGrad.addColorStop(0.32, '#0e0828');
  eGrad.addColorStop(0.65, '#3b102d');
  eGrad.addColorStop(0.91, '#98446c');
  eGrad.addColorStop(0.97, '#ffd6ea');
  eGrad.addColorStop(1.0, '#ffffff');
  emis.ctx.fillStyle = eGrad;
  emis.ctx.fillRect(0, 0, size, size);

  bump.ctx.fillStyle = '#707070';
  bump.ctx.fillRect(0, 0, size, size);

  const lobes = 11;
  for (let i = 0; i < lobes; i++) {
    const x = ((i + 0.5) / lobes) * size;
    const vGrad = emis.ctx.createLinearGradient(0, size * 0.8, 0, 0);
    vGrad.addColorStop(0, 'rgba(90, 130, 255, 0.12)');
    vGrad.addColorStop(0.5, 'rgba(225, 145, 185, 0.46)');
    vGrad.addColorStop(1, 'rgba(255, 242, 252, 0.96)');

    emis.ctx.strokeStyle = vGrad;
    emis.ctx.lineWidth = 4;
    emis.ctx.beginPath();
    emis.ctx.moveTo(x, size);
    emis.ctx.lineTo(x, 0);
    emis.ctx.stroke();

    diff.ctx.strokeStyle = 'rgba(255, 228, 240, 0.45)';
    diff.ctx.lineWidth = 3;
    diff.ctx.beginPath();
    diff.ctx.moveTo(x, size);
    diff.ctx.lineTo(x, 0);
    diff.ctx.stroke();

    bump.ctx.strokeStyle = '#dfdfdf';
    bump.ctx.lineWidth = 5;
    bump.ctx.beginPath();
    bump.ctx.moveTo(x, size);
    bump.ctx.lineTo(x, 0);
    bump.ctx.stroke();

    for (const dir of [-1, 1]) {
      emis.ctx.strokeStyle = 'rgba(215, 165, 200, 0.28)';
      emis.ctx.lineWidth = 1.6;
      emis.ctx.beginPath();
      emis.ctx.moveTo(x, size * 0.55);
      emis.ctx.quadraticCurveTo(x + dir * 10, size * 0.28, x + dir * 18, 0);
      emis.ctx.stroke();
    }
  }

  for (let i = 0; i < 700; i++) {
    const sx = Math.random() * size;
    const sy = size * 0.08 + Math.random() * size * 0.86;
    const r = 0.7 + Math.random() * 1.9;
    const isThroat = sy > size * 0.6;
    const col = isThroat ? 'rgba(165, 210, 255, 0.78)' : 'rgba(255, 215, 235, 0.45)';
    diff.ctx.fillStyle = col;
    diff.ctx.beginPath();
    diff.ctx.arc(sx, sy, r, 0, Math.PI * 2);
    diff.ctx.fill();

    emis.ctx.fillStyle = isThroat ? 'rgba(130, 195, 255, 0.68)' : 'rgba(255, 190, 220, 0.35)';
    emis.ctx.beginPath();
    emis.ctx.arc(sx, sy, r, 0, Math.PI * 2);
    emis.ctx.fill();
  }

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(emis.canvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  return { map, emissiveMap, bumpMap };
}

/**
 * Bioluminescent mushroom gills texture + bumpMap.
 */
export function createMushroomGillTextures() {
  const size = 512;
  const diff = createCanvas(size);
  const emis = createCanvas(size);
  const bump = createCanvas(size);

  const dGrad = diff.ctx.createLinearGradient(0, size, 0, 0);
  dGrad.addColorStop(0.0, '#121028');
  dGrad.addColorStop(0.45, '#2b2a70');
  dGrad.addColorStop(0.85, '#686ee0');
  dGrad.addColorStop(1.0, '#c7d2fe');
  diff.ctx.fillStyle = dGrad;
  diff.ctx.fillRect(0, 0, size, size);

  const eGrad = emis.ctx.createLinearGradient(0, size, 0, 0);
  eGrad.addColorStop(0.0, '#070618');
  eGrad.addColorStop(0.5, '#1e2268');
  eGrad.addColorStop(0.9, '#6e7cf7');
  eGrad.addColorStop(1.0, '#e0f2fe');
  emis.ctx.fillStyle = eGrad;
  emis.ctx.fillRect(0, 0, size, size);

  bump.ctx.fillStyle = '#505050';
  bump.ctx.fillRect(0, 0, size, size);

  const gillCount = 46;
  for (let i = 0; i < gillCount; i++) {
    const x = (i / gillCount) * size;
    emis.ctx.strokeStyle = i % 2 === 0 ? 'rgba(196, 225, 255, 0.94)' : 'rgba(130, 155, 255, 0.55)';
    emis.ctx.lineWidth = i % 2 === 0 ? 3.2 : 1.8;
    emis.ctx.beginPath();
    emis.ctx.moveTo(x, size);
    emis.ctx.lineTo(x, 0);
    emis.ctx.stroke();

    diff.ctx.strokeStyle = 'rgba(215, 228, 255, 0.65)';
    diff.ctx.lineWidth = 2.4;
    diff.ctx.beginPath();
    diff.ctx.moveTo(x, size);
    diff.ctx.lineTo(x, 0);
    diff.ctx.stroke();

    bump.ctx.strokeStyle = '#ffffff';
    bump.ctx.lineWidth = i % 2 === 0 ? 4 : 2;
    bump.ctx.beginPath();
    bump.ctx.moveTo(x, size);
    bump.ctx.lineTo(x, 0);
    bump.ctx.stroke();
  }

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(emis.canvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  return { map, emissiveMap, bumpMap };
}

/**
 * Spotted bioluminescent texture for alien pitcher buds & porous mushroom caps.
 */
export function createSpottedAlienTextures(baseDark = '#151836', spotColor = '#82c8ff') {
  const size = 512;
  const diff = createCanvas(size);
  const emis = createCanvas(size);

  diff.ctx.fillStyle = baseDark;
  diff.ctx.fillRect(0, 0, size, size);

  emis.ctx.fillStyle = '#040612';
  emis.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 32; i++) {
    const x = (i / 32) * size;
    diff.ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    diff.ctx.fillRect(x, 0, size / 64, size);
  }

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.2 + Math.random() * 3.8;
    diff.ctx.fillStyle = spotColor;
    diff.ctx.globalAlpha = 0.45 + Math.random() * 0.45;
    diff.ctx.beginPath();
    diff.ctx.arc(x, y, r, 0, Math.PI * 2);
    diff.ctx.fill();

    emis.ctx.fillStyle = spotColor;
    emis.ctx.globalAlpha = 0.35 + Math.random() * 0.55;
    emis.ctx.beginPath();
    emis.ctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    emis.ctx.fill();
  }
  diff.ctx.globalAlpha = 1;
  emis.ctx.globalAlpha = 1;

  const rim = emis.ctx.createLinearGradient(0, 0, 0, 70);
  rim.addColorStop(0, 'rgba(180, 235, 255, 0.85)');
  rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
  emis.ctx.fillStyle = rim;
  emis.ctx.fillRect(0, 0, size, 70);

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(emis.canvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;

  return { map, emissiveMap };
}

/**
 * Electric blue-violet & glowing cyan ruffled petal texture.
 */
export function createBlueRuffledTextures() {
  const size = 256;
  const diff = createCanvas(size);
  const emis = createCanvas(size);

  const dGrad = diff.ctx.createLinearGradient(0, size, 0, 0);
  dGrad.addColorStop(0, '#120f4a');
  dGrad.addColorStop(0.45, '#2b38c9');
  dGrad.addColorStop(0.82, '#38bdf8');
  dGrad.addColorStop(1, '#e0f2fe');
  diff.ctx.fillStyle = dGrad;
  diff.ctx.fillRect(0, 0, size, size);

  const eGrad = emis.ctx.createLinearGradient(0, size, 0, 0);
  eGrad.addColorStop(0, '#070624');
  eGrad.addColorStop(0.55, '#1d2d9c');
  eGrad.addColorStop(0.88, '#22d3ee');
  eGrad.addColorStop(1, '#cffafe');
  emis.ctx.fillStyle = eGrad;
  emis.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * size;
    emis.ctx.strokeStyle = 'rgba(165, 243, 252, 0.45)';
    emis.ctx.lineWidth = 1.5;
    emis.ctx.beginPath();
    emis.ctx.moveTo(size * 0.5, size);
    emis.ctx.lineTo(x, 0);
    emis.ctx.stroke();
  }

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(emis.canvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

/**
 * Double Pink Speckled Hellebore petal texture + vein bumpMap.
 */
export function createHelleborePetalTexture() {
  const size = 512;
  const diff = createCanvas(size);
  const bump = createCanvas(size);

  const grad = diff.ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#b5c87e'); // natural lime-green nectary base
  grad.addColorStop(0.2, '#f6efe4'); // warm creamy white
  grad.addColorStop(0.56, '#f6dce3'); // delicate blush pink
  grad.addColorStop(0.86, '#de97ae'); // dusty rose-pink
  grad.addColorStop(1.0, '#c6718e'); // rich rose rim
  diff.ctx.fillStyle = grad;
  diff.ctx.fillRect(0, 0, size, size);

  bump.ctx.fillStyle = '#7c7c7c';
  bump.ctx.fillRect(0, 0, size, size);

  // Delicate radial veins on diffuse & bump
  for (let i = -8; i <= 8; i++) {
    const sx = size * 0.5 + i * 6;
    const cp = size * 0.5 + i * 20;
    const ex = size * 0.5 + i * 35;

    diff.ctx.strokeStyle = 'rgba(165, 92, 118, 0.25)';
    diff.ctx.lineWidth = i === 0 ? 2.2 : 1.3;
    diff.ctx.beginPath();
    diff.ctx.moveTo(sx, size);
    diff.ctx.quadraticCurveTo(cp, size * 0.5, ex, 8);
    diff.ctx.stroke();

    bump.ctx.strokeStyle = '#b4b4b4';
    bump.ctx.lineWidth = 2.0;
    bump.ctx.beginPath();
    bump.ctx.moveTo(sx, size);
    bump.ctx.quadraticCurveTo(cp, size * 0.5, ex, 8);
    bump.ctx.stroke();
  }

  // Organic burgundy-crimson freckles/speckles radiating from inner-mid zone
  for (let i = 0; i < 240; i++) {
    const t = Math.random();
    const y = size * (0.82 - t * 0.62);
    const spread = (0.1 + 0.3 * Math.sin(t * Math.PI)) * size;
    const x = size * 0.5 + (Math.random() - 0.5) * 2 * spread;
    const r = 1.2 + Math.random() * 3.8;

    diff.ctx.fillStyle = Math.random() > 0.35 ? 'rgba(122, 12, 46, 0.82)' : 'rgba(162, 28, 68, 0.65)';
    diff.ctx.beginPath();
    diff.ctx.ellipse(x, y, r * 0.75, r * 1.35, (x - size * 0.5) * 0.002, 0, Math.PI * 2);
    diff.ctx.fill();
  }

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  return { map, bumpMap };
}

/**
 * Bi-color "Nostalgie / Cherry Parfait" rose petal texture + velvety bumpMap.
 */
export function createBiColorRosePetalTexture() {
  const size = 512;
  const diff = createCanvas(size);
  const bump = createCanvas(size);

  // Soft, rich blush-ivory body that retains tonal gradients without blowing out
  const grad = diff.ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#cdb2a8');
  grad.addColorStop(0.38, '#e6d3cd');
  grad.addColorStop(0.72, '#dfc0be');
  grad.addColorStop(0.87, '#d92134');
  grad.addColorStop(0.96, '#ba0818');
  grad.addColorStop(1.0, '#8f020e');
  diff.ctx.fillStyle = grad;
  diff.ctx.fillRect(0, 0, size, size);

  bump.ctx.fillStyle = '#808080';
  bump.ctx.fillRect(0, 0, size, size);

  // Feathered scarlet-crimson border wrapping smoothly down the side rims
  for (const side of [0, 1]) {
    const xEdge = side === 0 ? 0 : size;
    const xInner = side === 0 ? size * 0.28 : size * 0.72;
    const sideGrad = diff.ctx.createLinearGradient(xEdge, 0, xInner, 0);
    sideGrad.addColorStop(0.0, 'rgba(182, 6, 22, 0.94)');
    sideGrad.addColorStop(0.4, 'rgba(218, 38, 56, 0.45)');
    sideGrad.addColorStop(1.0, 'rgba(235, 195, 195, 0)');
    diff.ctx.fillStyle = sideGrad;
    diff.ctx.fillRect(side === 0 ? 0 : xInner, 0, size * 0.28, size * 0.82);
  }

  // Soft radial veins & velvety micro-grain on diffuse & bump
  for (let i = -9; i <= 9; i++) {
    const sx = size * 0.5 + i * 6;
    const cp = size * 0.5 + i * 20;
    const ex = size * 0.5 + i * 32;

    diff.ctx.strokeStyle = 'rgba(155, 85, 92, 0.18)';
    diff.ctx.lineWidth = 1.4;
    diff.ctx.beginPath();
    diff.ctx.moveTo(sx, size);
    diff.ctx.quadraticCurveTo(cp, size * 0.5, ex, 10);
    diff.ctx.stroke();

    bump.ctx.strokeStyle = '#aeaeae';
    bump.ctx.lineWidth = 2.0;
    bump.ctx.beginPath();
    bump.ctx.moveTo(sx, size);
    bump.ctx.quadraticCurveTo(cp, size * 0.5, ex, 10);
    bump.ctx.stroke();
  }

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  return { map, bumpMap };
}

/**
 * Stargazer Lily petal diffuse, emissive, and papillae bump textures.
 * UV: u = 0..1 across width (0.5 = midrib), v = 0..1 from throat base to tip.
 */
export function createStargazerLilyTextures() {
  const size = 512;
  const diff = createCanvas(size);
  const emis = createCanvas(size);
  const bump = createCanvas(size);

  // Base deep magenta-pink fill
  const vGrad = diff.ctx.createLinearGradient(0, size, 0, 0);
  vGrad.addColorStop(0.0, '#b5da3c'); // bright chartreuse throat
  vGrad.addColorStop(0.18, '#d4c93a');
  vGrad.addColorStop(0.32, '#e25a48'); // warm orange-coral blend
  vGrad.addColorStop(0.48, '#d81658'); // vivid magenta-pink
  vGrad.addColorStop(0.85, '#b80f45'); // deep crimson-magenta
  vGrad.addColorStop(1.0, '#e33b72');
  diff.ctx.fillStyle = vGrad;
  diff.ctx.fillRect(0, 0, size, size);

  // Emissive map: dark body, subtle glowing throat & bright glowing white edges
  emis.ctx.fillStyle = '#0c0106';
  emis.ctx.fillRect(0, 0, size, size);

  bump.ctx.fillStyle = '#707070';
  bump.ctx.fillRect(0, 0, size, size);

  // Radial chartreuse/yellow-green midrib streak extending from throat
  const midGrad = diff.ctx.createRadialGradient(
    size * 0.5,
    size * 0.96,
    size * 0.02,
    size * 0.5,
    size * 0.72,
    size * 0.42
  );
  midGrad.addColorStop(0.0, 'rgba(195, 232, 72, 0.98)');
  midGrad.addColorStop(0.45, 'rgba(218, 192, 58, 0.75)');
  midGrad.addColorStop(0.75, 'rgba(225, 92, 54, 0.35)');
  midGrad.addColorStop(1.0, 'rgba(210, 20, 80, 0)');
  diff.ctx.fillStyle = midGrad;
  diff.ctx.fillRect(0, 0, size, size);

  // Subtle glowing green throat in emissive map
  const eThroat = emis.ctx.createRadialGradient(
    size * 0.5,
    size * 0.95,
    size * 0.02,
    size * 0.5,
    size * 0.78,
    size * 0.3
  );
  eThroat.addColorStop(0.0, 'rgba(165, 210, 55, 0.42)');
  eThroat.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  emis.ctx.fillStyle = eThroat;
  emis.ctx.fillRect(0, 0, size, size);

  // Fuzzy glowing white-pink border along left, right, and tip edges
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : size;
    const x1 = side === 0 ? size * 0.14 : size * 0.86;
    const edgeG = diff.ctx.createLinearGradient(x0, 0, x1, 0);
    edgeG.addColorStop(0.0, 'rgba(255, 248, 252, 0.96)');
    edgeG.addColorStop(0.4, 'rgba(255, 212, 232, 0.55)');
    edgeG.addColorStop(1.0, 'rgba(220, 30, 90, 0)');
    diff.ctx.fillStyle = edgeG;
    diff.ctx.fillRect(side === 0 ? 0 : x1, 0, size * 0.14, size * 0.88);

    const eEdge = emis.ctx.createLinearGradient(x0, 0, x1, 0);
    eEdge.addColorStop(0.0, 'rgba(255, 240, 248, 0.78)');
    eEdge.addColorStop(0.45, 'rgba(255, 195, 225, 0.25)');
    eEdge.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    emis.ctx.fillStyle = eEdge;
    emis.ctx.fillRect(side === 0 ? 0 : x1, 0, size * 0.14, size * 0.88);
  }

  // Organic longitudinal petal grooves / veins
  for (let i = -7; i <= 7; i++) {
    const sx = size * 0.5 + i * 10;
    const ex = size * 0.5 + i * 32;
    diff.ctx.strokeStyle = i === 0 ? 'rgba(168, 212, 62, 0.45)' : 'rgba(130, 8, 42, 0.24)';
    diff.ctx.lineWidth = i === 0 ? 5 : 2;
    diff.ctx.beginPath();
    diff.ctx.moveTo(sx, size);
    diff.ctx.quadraticCurveTo((sx + ex) * 0.5, size * 0.5, ex, 8);
    diff.ctx.stroke();

    bump.ctx.strokeStyle = i === 0 ? '#d8d8d8' : '#a8a8a8';
    bump.ctx.lineWidth = i === 0 ? 6 : 2.5;
    bump.ctx.beginPath();
    bump.ctx.moveTo(sx, size);
    bump.ctx.quadraticCurveTo((sx + ex) * 0.5, size * 0.5, ex, 8);
    bump.ctx.stroke();
  }

  // Dense dark crimson/maroon spots & raised papillae (signature Stargazer spots!)
  for (let i = 0; i < 480; i++) {
    const t = Math.random(); // 0..1 from bottom to top
    const y = size * (0.9 - t * 0.76);
    const maxSpread = size * (0.14 + 0.28 * Math.sin(t * Math.PI * 0.9));
    const x = size * 0.5 + (Math.random() - 0.5) * 2 * maxSpread;
    const rx = 1.6 + Math.random() * 4.4;
    const ry = rx * (1.1 + Math.random() * 1.1);

    diff.ctx.fillStyle =
      Math.random() > 0.35 ? 'rgba(68, 2, 18, 0.86)' : 'rgba(108, 6, 32, 0.72)';
    diff.ctx.beginPath();
    diff.ctx.ellipse(x, y, rx, ry, (Math.random() - 0.5) * 0.5, 0, Math.PI * 2);
    diff.ctx.fill();

    bump.ctx.fillStyle = '#efefef';
    bump.ctx.beginPath();
    bump.ctx.ellipse(x, y, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
    bump.ctx.fill();
  }

  // Fine granular surface noise for fuzzy texture
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    diff.ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255, 220, 235, 0.12)' : 'rgba(40, 0, 12, 0.12)';
    diff.ctx.fillRect(x, y, 2, 3);
    bump.ctx.fillStyle = Math.random() > 0.5 ? '#b8b8b8' : '#4a4a4a';
    bump.ctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(diff.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(emis.canvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump.canvas);

  return { map, emissiveMap, bumpMap };
}

/**
 * Drooping pale chartreuse-green & dusty-pink veined texture for the lower-right lily bud.
 */
export function createWiltingLilyBudTexture() {
  const size = 256;
  const { canvas, ctx } = createCanvas(size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#9eb84c');
  grad.addColorStop(0.55, '#c7cf74');
  grad.addColorStop(0.85, '#c98ca0');
  grad.addColorStop(1.0, '#b55c7c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(130, 32, 65, 0.45)' : 'rgba(90, 115, 35, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 8, size);
    ctx.stroke();
  }

  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = 'rgba(72, 12, 32, 0.55)';
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
