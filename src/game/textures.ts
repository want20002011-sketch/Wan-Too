import * as THREE from 'three';

export function createToonGradientMap(steps = 4): THREE.DataTexture {
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) {
    data[i] = Math.round(((i + 0.65) / steps) * 255);
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 10, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 10, 18, 0.34)');
  grad.addColorStop(1, 'rgba(10, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGroundTextures(
  stageId: number,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  if (stageId === 0) {
    // Lush village forest clearing with subtle moss & dirt grain
    cCtx.fillStyle = '#3f6834';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 2 + Math.random() * 8;
      cCtx.fillStyle = i % 3 === 0 ? 'rgba(92, 134, 64, 0.35)' : 'rgba(42, 74, 34, 0.35)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const shade = 100 + Math.floor(Math.random() * 60);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      bCtx.fillRect(x, y, 4, 4);
    }
  } else if (stageId === 1) {
    // Royal Trial Stone Colosseum Flagstones
    cCtx.fillStyle = '#736c63';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);

    const tile = 64;
    for (let y = 0; y < size; y += tile) {
      const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
      for (let x = -tile; x < size + tile; x += tile) {
        const v = 105 + Math.floor(Math.random() * 24);
        cCtx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 6})`;
        cCtx.fillRect(x + offset + 2, y + 2, tile - 4, tile - 4);

        bCtx.fillStyle = `rgb(${v + 40}, ${v + 40}, ${v + 40})`;
        bCtx.fillRect(x + offset + 3, y + 3, tile - 6, tile - 6);
      }
    }
    // Mortar lines in bump
    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 3;
    for (let y = 0; y <= size; y += tile) {
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(size, y);
      bCtx.stroke();
    }
  } else {
    // Shadow Citadel Obsidian Fractured Stone
    cCtx.fillStyle = '#241d2b';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 90; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const w = 30 + Math.random() * 60;
      const h = 24 + Math.random() * 50;
      cCtx.fillStyle = i % 4 === 0 ? 'rgba(62, 34, 68, 0.55)' : 'rgba(22, 16, 28, 0.55)';
      cCtx.fillRect(x, y, w, h);
      bCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#555555';
      bCtx.fillRect(x, y, w - 4, h - 4);
    }
    // Subtle crimson magma veins
    cCtx.strokeStyle = 'rgba(190, 32, 64, 0.32)';
    cCtx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      cCtx.beginPath();
      let cx = Math.random() * size;
      let cy = Math.random() * size;
      cCtx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        cx += (Math.random() - 0.5) * 90;
        cy += (Math.random() - 0.5) * 90;
        cCtx.lineTo(cx, cy);
      }
      cCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createArenaRingDecalTexture(accentHex: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric star & runes
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 3) / 8) * Math.PI * 2;
    ctx.moveTo(cx + Math.cos(a1) * 210, cy + Math.sin(a1) * 210);
    ctx.lineTo(cx + Math.cos(a2) * 210, cy + Math.sin(a2) * 210);
  }
  ctx.globalAlpha = 0.45;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Inner circle
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrimoireCoverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#17131d';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#c92a42';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);

  // Five-petal emblem inspired crest (original sharp star-leaf geometry)
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = '#100c14';
  ctx.strokeStyle = '#e63950';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const r = 54;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    ctx.moveTo(0, 0);
    ctx.lineTo(px * 0.7 - py * 0.25, py * 0.7 + px * 0.25);
    ctx.lineTo(px, py);
    ctx.lineTo(px * 0.7 + py * 0.25, py * 0.7 - px * 0.25);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
