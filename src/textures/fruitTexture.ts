import * as THREE from 'three';
import { FRUITS, FruitSpec } from '../config/fruits';

export const TEXTURE_SIZE = 512;
export const TEXTURE_CIRCLE_RADIUS = 212;
// Scale factor to map physics radius R to Three.js plane size so the circle fits exactly R
export const MESH_SCALE_FACTOR = TEXTURE_SIZE / (TEXTURE_CIRCLE_RADIUS * 2);

export interface FruitAssets {
  textures: THREE.CanvasTexture[];
  iconUrls: string[];
}

function drawFruitCanvas(spec: FruitSpec, size: number, circleR: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.clearRect(0, 0, size, size);

  // 1. Main circular body with rich radial shading
  const bodyGrad = ctx.createRadialGradient(
    cx - circleR * 0.28,
    cy - circleR * 0.3,
    circleR * 0.1,
    cx,
    cy,
    circleR
  );
  bodyGrad.addColorStop(0, spec.colorLight);
  bodyGrad.addColorStop(0.55, spec.colorMain);
  bodyGrad.addColorStop(1, spec.colorDark);

  ctx.beginPath();
  ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Clip interior decorations to the fruit circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
  ctx.clip();

  // Optional watermelon stripes
  if (spec.hasStripes) {
    ctx.strokeStyle = 'rgba(10, 48, 22, 0.42)';
    ctx.lineWidth = circleR * 0.14;
    ctx.lineCap = 'round';
    const stripeOffsets = [-0.65, -0.32, 0, 0.32, 0.65];
    for (const offset of stripeOffsets) {
      ctx.beginPath();
      ctx.moveTo(cx + offset * circleR * 0.5, cy - circleR * 1.1);
      ctx.quadraticCurveTo(
        cx + offset * circleR * 1.35,
        cy,
        cx + offset * circleR * 0.5,
        cy + circleR * 1.1
      );
      ctx.stroke();
    }
  }

  // Optional subtle diagonal diamond lattice for pineapple / melon
  if (spec.hasMeshPattern) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(2, circleR * 0.025);
    const step = circleR * 0.36;
    for (let i = -circleR * 2; i <= circleR * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(cx + i, cy - circleR);
      ctx.lineTo(cx + i + circleR, cy + circleR);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + i + circleR, cy - circleR);
      ctx.lineTo(cx + i, cy + circleR);
      ctx.stroke();
    }
  }

  // Soft bottom inner rim shadow
  const bottomShadow = ctx.createRadialGradient(
    cx,
    cy - circleR * 0.18,
    circleR * 0.68,
    cx,
    cy,
    circleR * 1.02
  );
  bottomShadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomShadow.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = bottomShadow;
  ctx.fillRect(cx - circleR, cy - circleR, circleR * 2, circleR * 2);

  // Glossy specular oval highlight (upper-left, matching reference screenshots)
  ctx.save();
  ctx.translate(cx - circleR * 0.34, cy - circleR * 0.36);
  ctx.rotate(-Math.PI / 5);
  ctx.beginPath();
  ctx.ellipse(0, 0, circleR * 0.23, circleR * 0.13, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fill();
  ctx.restore();

  // Optional strawberry seeds
  if (spec.hasSeeds) {
    const seedPositions = [
      [-0.56, -0.1],
      [0.56, -0.1],
      [-0.48, 0.36],
      [0.48, 0.36],
      [-0.22, 0.62],
      [0.22, 0.62],
      [0, 0.72],
      [-0.36, -0.42],
      [0.36, -0.42]
    ];
    ctx.fillStyle = 'rgba(254, 240, 138, 0.88)';
    for (const [sx, sy] of seedPositions) {
      ctx.beginPath();
      ctx.ellipse(
        cx + sx * circleR,
        cy + sy * circleR,
        circleR * 0.042,
        circleR * 0.068,
        sx * 0.3,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  // Optional rosy cheeks
  if (spec.blush) {
    ctx.fillStyle = 'rgba(255, 200, 210, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx - circleR * 0.34, cy + circleR * 0.16, circleR * 0.12, circleR * 0.07, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + circleR * 0.34, cy + circleR * 0.16, circleR * 0.12, circleR * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end circle clip

  // Subtle dark outer outline
  ctx.beginPath();
  ctx.arc(cx, cy, circleR - 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(15, 15, 20, 0.34)';
  ctx.lineWidth = Math.max(2, size * 0.008);
  ctx.stroke();

  // 2. Cute kawaii smiley face (eyes + catchlights + U-smile)
  const eyeOffsetX = circleR * 0.23;
  const eyeY = cy - circleR * 0.02;
  const eyeR = circleR * 0.078;

  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffsetX;
    // Eye socket
    ctx.beginPath();
    ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = '#1b161a';
    ctx.fill();

    // Catchlight dot
    ctx.beginPath();
    ctx.arc(ex + eyeR * 0.26, eyeY - eyeR * 0.28, eyeR * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // Smile curve
  ctx.beginPath();
  ctx.arc(cx, cy + circleR * 0.07, circleR * 0.155, 0.14 * Math.PI, 0.86 * Math.PI);
  ctx.strokeStyle = '#1b161a';
  ctx.lineWidth = Math.max(3, circleR * 0.068);
  ctx.lineCap = 'round';
  ctx.stroke();

  // 3. Top leaf / calyx
  drawLeaf(ctx, spec.leafStyle, cx, cy - circleR, circleR);

  ctx.restore();
  return canvas;
}

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  style: FruitSpec['leafStyle'],
  topX: number,
  topY: number,
  circleR: number
): void {
  ctx.save();
  if (style === 'strawberry') {
    // 3-pointed green strawberry crown calyx
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.5, circleR * 0.025);
    const leaves = [-0.55, 0, 0.55];
    for (const angle of leaves) {
      ctx.save();
      ctx.translate(topX, topY + circleR * 0.06);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-circleR * 0.1, -circleR * 0.16, 0, -circleR * 0.22);
      ctx.quadraticCurveTo(circleR * 0.1, -circleR * 0.16, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (style === 'pineapple') {
    // Spiky pineapple crown
    const spikes = [-0.5, -0.22, 0.02, 0.26, 0.52];
    for (const angle of spikes) {
      ctx.save();
      ctx.translate(topX, topY + circleR * 0.05);
      ctx.rotate(angle);
      ctx.fillStyle = angle === 0.02 ? '#22c55e' : '#16a34a';
      ctx.beginPath();
      ctx.moveTo(-circleR * 0.07, 0);
      ctx.lineTo(0, -circleR * 0.21);
      ctx.lineTo(circleR * 0.07, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (style === 'watermelon') {
    // Small curly vine + leaf
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = Math.max(3, circleR * 0.038);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(topX, topY + circleR * 0.04);
    ctx.quadraticCurveTo(topX - circleR * 0.04, topY - circleR * 0.13, topX + circleR * 0.12, topY - circleR * 0.14);
    ctx.stroke();
  } else {
    // Classic single tilted glossy green leaf (matches Screenshots 1-7)
    ctx.translate(topX + circleR * 0.06, topY + circleR * 0.03);
    ctx.rotate(-0.42);
    const leafW = circleR * 0.24;
    const leafH = circleR * 0.1;

    const leafGrad = ctx.createLinearGradient(-leafW, 0, leafW, 0);
    leafGrad.addColorStop(0, '#16a34a');
    leafGrad.addColorStop(0.55, '#4ade80');
    leafGrad.addColorStop(1, '#22c55e');

    ctx.beginPath();
    ctx.ellipse(leafW * 0.45, -leafH * 0.35, leafW, leafH, 0, 0, Math.PI * 2);
    ctx.fillStyle = leafGrad;
    ctx.fill();
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(1.5, circleR * 0.024);
    ctx.stroke();

    // Subtle center vein
    ctx.beginPath();
    ctx.moveTo(-leafW * 0.3, -leafH * 0.35);
    ctx.lineTo(leafW * 1.15, -leafH * 0.35);
    ctx.strokeStyle = 'rgba(20, 83, 45, 0.45)';
    ctx.lineWidth = Math.max(1, circleR * 0.016);
    ctx.stroke();
  }
  ctx.restore();
}

export function createFruitAssets(): FruitAssets {
  const textures: THREE.CanvasTexture[] = [];
  const iconUrls: string[] = [];

  for (const spec of FRUITS) {
    const hiResCanvas = drawFruitCanvas(spec, TEXTURE_SIZE, TEXTURE_CIRCLE_RADIUS);
    const texture = new THREE.CanvasTexture(hiResCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    textures.push(texture);

    const iconCanvas = drawFruitCanvas(spec, 96, 39);
    iconUrls.push(iconCanvas.toDataURL('image/png'));
  }

  return { textures, iconUrls };
}
