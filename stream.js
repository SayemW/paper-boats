// stream.js — paints the riverside scene and describes the water's surface.
// All coordinates are CSS pixels. `t` is time in seconds.

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, amount) => a + (b - a) * amount;

function waterlineAt(x, width, height) {
  const u = clamp(x / width, -0.1, 1.1);
  return height * (0.566 + 0.018 * Math.sin(u * Math.PI * 1.15 + 0.25) + 0.013 * u);
}

function surfaceBaseAt(x, width, height) {
  const u = clamp(x / width, -0.2, 1.2);
  return (
    height *
    (0.674 +
      0.021 * Math.sin(u * Math.PI * 1.35 + 0.45) +
      0.036 * (u - 0.5) +
      0.004 * Math.sin(u * TAU * 1.1))
  );
}

function waveAt(x, t, width, height) {
  const u = x / width;
  const scale = height / 900;
  return (
    Math.sin(u * 10.5 + t * 1.25) * 3.2 * scale +
    Math.sin(u * 19.5 - t * 0.85 + 1.3) * 1.6 * scale
  );
}

/**
 * Returns where a boat should sit at horizontal position `x`.
 * @returns {{ y: number, angle: number }}
 */
export function surfaceAt(x, t, width, height) {
  const y = surfaceBaseAt(x, width, height) + waveAt(x, t, width, height);
  const before = surfaceBaseAt(x - 7, width, height) + waveAt(x - 7, t, width, height);
  const after = surfaceBaseAt(x + 7, width, height) + waveAt(x + 7, t, width, height);
  return { y, angle: Math.atan2(after - before, 14) * 0.8 };
}

function drawCloud(ctx, x, y, scale, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = `rgba(255, 247, 237, ${alpha})`;
  const puffs = [
    [-68, 8, 42, 18],
    [-28, -6, 50, 26],
    [22, -12, 58, 30],
    [72, 5, 44, 19],
    [18, 9, 108, 20],
  ];
  for (const [px, py, rx, ry] of puffs) {
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(255, 234, 214, ${alpha * 0.55})`;
  ctx.beginPath();
  ctx.ellipse(8, 17, 92, 12, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx, width, height, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.66);
  sky.addColorStop(0, '#f4e9dc');
  sky.addColorStop(0.36, '#f6dfce');
  sky.addColorStop(0.7, '#f3c9b0');
  sky.addColorStop(1, '#ecb69b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const sunX = width * 0.765;
  const sunY = height * 0.228;
  const sunR = Math.min(width, height) * 0.2;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 2.25);
  glow.addColorStop(0, 'rgba(255, 248, 228, 0.95)');
  glow.addColorStop(0.16, 'rgba(255, 235, 199, 0.66)');
  glow.addColorStop(0.48, 'rgba(250, 203, 161, 0.22)');
  glow.addColorStop(1, 'rgba(250, 203, 161, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height * 0.76);

  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(width, height) * 0.053, 0, TAU);
  ctx.fillStyle = '#fff8e5';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(width, height) * 0.073, 0, TAU);
  ctx.fillStyle = 'rgba(255, 244, 218, 0.2)';
  ctx.fill();

  // Slow, high clouds.
  const drift = (t * 1.1) % (width + 500);
  const clouds = [
    { x: 0.57 * width + t * 0.8, y: 0.15 * height, scale: 1.25, alpha: 0.28 },
    { x: 0.9 * width - drift * 0.06, y: 0.35 * height, scale: 0.78, alpha: 0.24 },
    { x: 0.44 * width + t * 0.35, y: 0.39 * height, scale: 0.52, alpha: 0.2 },
    { x: 0.76 * width + t * 0.55, y: 0.075 * height, scale: 0.6, alpha: 0.18 },
  ];
  for (const cloud of clouds) {
    drawCloud(ctx, cloud.x, cloud.y, cloud.scale, cloud.alpha);
  }

  // A few birds gliding toward the far bank.
  const birds = [
    { x: 0.635, y: 0.185, s: 1, phase: 0.3 },
    { x: 0.682, y: 0.228, s: 0.72, phase: 1.8 },
    { x: 0.603, y: 0.252, s: 0.56, phase: 3.1 },
  ];
  ctx.strokeStyle = 'rgba(55, 82, 84, 0.48)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const bird of birds) {
    const flap = Math.sin(t * 0.9 + bird.phase) * 2.2;
    const x = bird.x * width + Math.sin(t * 0.07 + bird.phase) * 16;
    const y = bird.y * height + Math.cos(t * 0.11 + bird.phase) * 6;
    const span = 11 * bird.s;
    ctx.lineWidth = 1.5 * bird.s;
    ctx.beginPath();
    ctx.moveTo(x - span, y - flap * bird.s);
    ctx.quadraticCurveTo(x - span * 0.4, y - 5 * bird.s, x, y);
    ctx.quadraticCurveTo(x + span * 0.4, y - 5 * bird.s, x + span, y - flap * bird.s);
    ctx.stroke();
  }
}

function ridgeY(u, height, base, amplitude, seed) {
  return (
    height *
    (base +
      amplitude *
        (0.55 * Math.sin(u * 3.1 + seed) +
          0.3 * Math.sin(u * 7.3 + seed * 1.7) +
          0.15 * Math.sin(u * 13.7 + seed * 2.2)))
  );
}

function fillRidge(ctx, width, height, base, amplitude, seed, colorTop, colorBottom, bottomFrac) {
  const gradient = ctx.createLinearGradient(0, height * (base - amplitude), 0, height * (base + amplitude));
  gradient.addColorStop(0, colorTop);
  gradient.addColorStop(1, colorBottom);
  ctx.beginPath();
  ctx.moveTo(-20, height * bottomFrac);
  for (let i = 0; i <= 64; i += 1) {
    const u = (i / 64) * 1.12 - 0.06;
    ctx.lineTo(u * width, ridgeY(u, height, base, amplitude, seed));
  }
  ctx.lineTo(width + 20, height * bottomFrac);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
}

function drawFarBank(ctx, width, height) {
  // Dusty rose mountains, then two layers of blue-green foothills.
  fillRidge(ctx, width, height, 0.552, 0.04, 0.7, '#bd908f', '#e5b49c', 0.63);
  fillRidge(ctx, width, height, 0.571, 0.026, 2.4, '#6f9a91', '#4d7d78', 0.64);
  fillRidge(ctx, width, height, 0.586, 0.012, 4.2, '#3d6e68', '#2e5c58', 0.65);

  // A soft line of trees on the far bank, mostly to the right so the water stays open.
  const trees = [
    { x: 0.878, y: 0.573, r: 27, h: 32 },
    { x: 0.912, y: 0.57, r: 35, h: 42 },
    { x: 0.952, y: 0.576, r: 25, h: 30 },
    { x: 0.835, y: 0.58, r: 18, h: 22 },
    { x: 0.799, y: 0.584, r: 13, h: 16 },
  ];
  ctx.fillStyle = 'rgba(38, 76, 72, 0.92)';
  for (const tree of trees) {
    const x = tree.x * width;
    const baseY = tree.y * height;
    ctx.fillRect(x - 2, baseY - tree.h * 0.6, 4, tree.h * 0.6);
    ctx.beginPath();
    ctx.ellipse(x, baseY - tree.h - tree.r * 0.25, tree.r * 0.78, tree.r, 0, 0, TAU);
    ctx.ellipse(x - tree.r * 0.46, baseY - tree.h * 0.78, tree.r * 0.62, tree.r * 0.74, 0, 0, TAU);
    ctx.ellipse(x + tree.r * 0.44, baseY - tree.h * 0.84, tree.r * 0.56, tree.r * 0.68, 0, 0, TAU);
    ctx.fill();
  }

  // Tiny distant reeds along the bank.
  ctx.strokeStyle = 'rgba(34, 70, 67, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i += 1) {
    const u = (i + 0.5) / 46;
    const x = u * width;
    const baseY = ridgeY(u, height, 0.587, 0.012, 4.2) + 3;
    const h = 6 + ((i * 17) % 11);
    const sway = Math.sin(i * 1.9) * 3;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.6, x + sway, baseY - h);
    ctx.stroke();
  }
}

function drawWater(ctx, width, height, t) {
  const sunX = width * 0.765;

  // Water body.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, height + 10);
  for (let i = 0; i <= 64; i += 1) {
    const x = (i / 64) * (width + 20) - 10;
    ctx.lineTo(x, waterlineAt(x, width, height));
  }
  ctx.lineTo(width + 10, height + 10);
  ctx.closePath();

  const water = ctx.createLinearGradient(0, height * 0.56, 0, height);
  water.addColorStop(0, '#8bb9ad');
  water.addColorStop(0.16, '#619d99');
  water.addColorStop(0.42, '#3e8185');
  water.addColorStop(0.72, '#225b68');
  water.addColorStop(1, '#123d4b');
  ctx.fillStyle = water;
  ctx.fill();

  ctx.clip();

  // Broad, slow bands of current under the surface.
  const bands = [
    { y: 0.615, amp: 0.012, width: 0.07, color: 'rgba(255, 243, 222, 0.07)', speed: 0.11 },
    { y: 0.685, amp: 0.017, width: 0.085, color: 'rgba(171, 222, 209, 0.09)', speed: -0.08 },
    { y: 0.77, amp: 0.022, width: 0.1, color: 'rgba(255, 242, 217, 0.05)', speed: 0.07 },
    { y: 0.86, amp: 0.028, width: 0.11, color: 'rgba(127, 191, 184, 0.09)', speed: -0.06 },
  ];
  for (const band of bands) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i += 1) {
      const u = i / 40;
      const x = u * width;
      const y =
        height * band.y +
        Math.sin(u * 4.8 + t * band.speed * 2 + band.y * 30) * height * band.amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band.color;
    ctx.lineWidth = height * band.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // Warm reflection of the low sun, broken into shimmering strokes.
  for (let i = 0; i < 34; i += 1) {
    const progress = i / 33;
    const y = lerp(waterlineAt(sunX, width, height) + 9, height * 0.985, progress);
    const spread = lerp(18, 155, progress);
    const wobble = Math.sin(t * 0.95 + i * 1.63) * lerp(7, 28, progress);
    const shimmer = 0.55 + 0.45 * Math.sin(t * 1.35 + i * 2.1);
    const w = spread * (0.55 + 0.45 * Math.sin(i * 1.31 + 0.6));
    const x = sunX + wobble;
    const alpha = lerp(0.34, 0.08, progress) * shimmer;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(5, w), lerp(1.5, 4.4, progress), 0, 0, TAU);
    ctx.fillStyle = `rgba(255, 231, 189, ${alpha})`;
    ctx.fill();
  }

  // Horizontal glints and small wavelets, spaced like stanzas across the river.
  const rows = Math.max(11, Math.round(height / 62));
  for (let row = 0; row < rows; row += 1) {
    const depth = row / (rows - 1);
    const yBase = lerp(waterlineAt(0, width, height) + 40, height * 0.985, depth);
    const waveAmp = lerp(1.5, 5.5, depth);
    const speed = lerp(9, 25, depth) * (row % 2 === 0 ? 1 : -0.55);
    const spacing = lerp(102, 190, depth);
    const offset = ((t * speed + row * 137) % spacing + spacing) % spacing;
    const dashLength = lerp(15, 51, depth);
    for (let x = offset - spacing; x < width + spacing; x += spacing) {
      const jitter = Math.sin(row * 4.1 + x * 0.013) * 19;
      const y = yBase + jitter + Math.sin(x * 0.017 + t * 0.5 + row * 1.7) * waveAmp * 1.5;
      const flicker = 0.55 + 0.45 * Math.sin(t * 0.7 + row * 2.3 + x * 0.008);
      const length = dashLength * (0.55 + 0.45 * Math.sin(row * 1.3 + x * 0.021 + 1));
      const alpha = lerp(0.11, 0.26, depth) * flicker;
      ctx.beginPath();
      ctx.moveTo(x - length / 2, y);
      ctx.quadraticCurveTo(x, y - waveAmp, x + length / 2, y);
      ctx.strokeStyle = `rgba(226, 247, 238, ${alpha})`;
      ctx.lineWidth = lerp(1.1, 2.2, depth);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  // Long, quiet flow lines that tie the water together.
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i += 1) {
    const yBase = height * (0.63 + i * 0.06);
    ctx.beginPath();
    for (let j = 0; j <= 34; j += 1) {
      const u = j / 34;
      const x = u * width;
      const y =
        yBase +
        Math.sin(u * 5.2 + i * 1.7 + t * 0.12 * (i % 2 === 0 ? 1 : -1)) * height * 0.022 +
        Math.sin(u * 12 + i) * 2;
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(236, 252, 244, 0.055)';
    ctx.stroke();
  }

  // Tiny stars of light where the sun catches the ripples.
  for (let i = 0; i < 24; i += 1) {
    const x = ((i * 0.731 + 0.11) % 1) * width + Math.sin(t * 0.2 + i) * 12;
    const y = (0.63 + ((i * 0.379) % 0.34)) * height;
    const glow = 0.45 + 0.55 * Math.sin(t * 1.05 + i * 2.4);
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + (i % 3) * 0.45, 0, TAU);
    ctx.fillStyle = `rgba(255, 248, 230, ${0.1 + 0.26 * glow})`;
    ctx.fill();
  }

  // Soft shading toward the right and lower edges for depth.
  const shade = ctx.createLinearGradient(width * 0.55, height * 0.56, width, height);
  shade.addColorStop(0, 'rgba(11, 45, 56, 0)');
  shade.addColorStop(1, 'rgba(9, 35, 46, 0.36)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, height * 0.55, width, height * 0.45);

  ctx.restore();

  // The far edge of the water, catching a thin line of daylight.
  ctx.beginPath();
  for (let i = 0; i <= 64; i += 1) {
    const x = (i / 64) * width;
    const y = waterlineAt(x, width, height);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255, 244, 224, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= 64; i += 1) {
    const x = (i / 64) * width;
    const y = waterlineAt(x, width, height) + 5;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(24, 68, 73, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawLilyPad(ctx, x, y, rx, ry, rotation, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0.26, TAU - 0.26);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 216, 181, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -ry * 0.08, rx * 0.78, ry * 0.7, 0, TAU - 1.9, 0.2);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = -2.5 + i * 1.05;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * rx * 0.76, Math.sin(angle) * ry * 0.76);
  }
  ctx.strokeStyle = 'rgba(12, 54, 55, 0.2)';
  ctx.stroke();
  ctx.restore();
}

function drawLily(ctx, x, y, size, phase) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * TAU + phase;
    ctx.save();
    ctx.rotate(angle);
    const petal = ctx.createLinearGradient(0, -size, 0, 0);
    petal.addColorStop(0, 'rgba(255, 241, 232, 0.96)');
    petal.addColorStop(1, 'rgba(235, 166, 154, 0.92)');
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-size * 0.42, -size * 0.62, 0, -size);
    ctx.quadraticCurveTo(size * 0.42, -size * 0.62, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.22, 0, TAU);
  ctx.fillStyle = '#f2c36f';
  ctx.fill();
  ctx.restore();
}

function drawReed(ctx, x, baseY, height, bend, width, t, phase, headColor) {
  const sway = Math.sin(t * 0.65 + phase) * 7 + Math.sin(t * 0.23 + phase * 1.7) * 4;
  const tipX = x + bend + sway;
  const tipY = baseY - height;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + bend * 0.35 + sway * 0.25, baseY - height * 0.6, tipX, tipY);
  ctx.strokeStyle = '#173f3d';
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();

  if (headColor) {
    const angle = Math.atan2(tipY - (baseY - height * 0.6), tipX - (x + bend * 0.35)) + Math.PI / 2;
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, 11, width * 2.4, 17, 0, 0, TAU);
    ctx.fillStyle = headColor;
    ctx.fill();
    ctx.restore();
  }
}

function drawForeground(ctx, width, height, t) {
  const scale = clamp(Math.min(width, height) / 900, 0.62, 1.25);

  // Lily pads sitting quietly at the right.
  drawLilyPad(ctx, width * 0.806, height * 0.858, 33 * scale, 11 * scale, -0.12, '#2f6f62');
  drawLilyPad(ctx, width * 0.745, height * 0.895, 23 * scale, 8 * scale, 0.22, '#275f57');
  drawLilyPad(ctx, width * 0.855, height * 0.9, 18 * scale, 6.5 * scale, -0.32, '#347567');
  drawLily(ctx, width * 0.806, height * 0.854, 15 * scale, t * 0.015);

  // Right foreground bank with tall reeds.
  const rightBank = ctx.createLinearGradient(width * 0.85, height * 0.86, width, height);
  rightBank.addColorStop(0, '#1c4c45');
  rightBank.addColorStop(0.55, '#123a36');
  rightBank.addColorStop(1, '#0a2828');
  ctx.beginPath();
  ctx.moveTo(width + 20, height + 20);
  ctx.lineTo(width + 20, height * 0.855);
  ctx.bezierCurveTo(
    width * 0.985,
    height * 0.875,
    width * 0.955,
    height * 0.925,
    width * 0.918,
    height * 0.945
  );
  ctx.bezierCurveTo(width * 0.89, height * 0.96, width * 0.862, height * 0.985, width * 0.846, height + 10);
  ctx.closePath();
  ctx.fillStyle = rightBank;
  ctx.fill();

  // Left foreground bank, mostly below the composer.
  const leftBank = ctx.createLinearGradient(0, height * 0.86, width * 0.14, height);
  leftBank.addColorStop(0, '#1b4a43');
  leftBank.addColorStop(1, '#0a2828');
  ctx.beginPath();
  ctx.moveTo(-20, height + 20);
  ctx.lineTo(-20, height * 0.895);
  ctx.bezierCurveTo(width * 0.018, height * 0.9, width * 0.05, height * 0.935, width * 0.082, height * 0.955);
  ctx.bezierCurveTo(width * 0.112, height * 0.973, width * 0.135, height * 0.99, width * 0.158, height + 10);
  ctx.closePath();
  ctx.fillStyle = leftBank;
  ctx.fill();

  // Reeds along the right bank.
  const rightReeds = [
    { u: 0.992, h: 168, bend: -22, w: 2.8, head: true },
    { u: 0.972, h: 132, bend: -14, w: 2.4, head: false },
    { u: 0.955, h: 190, bend: -28, w: 3, head: true },
    { u: 0.938, h: 116, bend: -8, w: 2.2, head: false },
    { u: 0.922, h: 150, bend: -19, w: 2.6, head: true },
    { u: 0.905, h: 96, bend: -6, w: 2.1, head: false },
    { u: 0.888, h: 124, bend: -15, w: 2.4, head: true },
    { u: 0.872, h: 74, bend: 4, w: 1.9, head: false },
  ];
  for (let i = 0; i < rightReeds.length; i += 1) {
    const reed = rightReeds[i];
    const bankTop = height * (0.878 + (1 - reed.u) * 0.35);
    drawReed(
      ctx,
      reed.u * width,
      bankTop + 9,
      reed.h * scale,
      reed.bend * scale,
      reed.w * scale,
      t,
      i * 1.37,
      reed.head ? 'rgba(213, 178, 132, 0.76)' : null
    );
  }

  // Reeds along the left bank.
  const leftReeds = [
    { u: 0.012, h: 138, bend: 20, w: 2.6, head: true },
    { u: 0.032, h: 102, bend: 12, w: 2.2, head: false },
    { u: 0.052, h: 152, bend: 26, w: 2.8, head: true },
    { u: 0.074, h: 88, bend: 9, w: 2, head: false },
    { u: 0.094, h: 112, bend: 16, w: 2.3, head: true },
    { u: 0.115, h: 68, bend: 7, w: 1.8, head: false },
  ];
  for (let i = 0; i < leftReeds.length; i += 1) {
    const reed = leftReeds[i];
    const bankTop = height * (0.912 + reed.u * 0.34);
    drawReed(
      ctx,
      reed.u * width,
      bankTop + 7,
      reed.h * scale,
      reed.bend * scale,
      reed.w * scale,
      t,
      i * 1.61 + 2,
      reed.head ? 'rgba(213, 178, 132, 0.7)' : null
    );
  }

  // A few soft grass blades at the edges of both banks.
  ctx.lineCap = 'round';
  for (let i = 0; i < 28; i += 1) {
    const onRight = i >= 14;
    const k = i % 14;
    const u = onRight ? 0.858 + k * 0.0105 : 0.0 + k * 0.0105;
    const baseY = onRight
      ? height * (0.95 + (1 - k / 13) * 0.018)
      : height * (0.945 + (k / 13) * 0.025);
    const x = u * width;
    const bladeH = (16 + ((i * 7) % 13)) * scale;
    const lean = Math.sin(i * 2.2) * 12 * scale + Math.sin(t * 0.6 + i) * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, baseY + 8);
    ctx.quadraticCurveTo(x + lean * 0.35, baseY - bladeH * 0.5, x + lean, baseY - bladeH);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(52, 103, 82, 0.85)' : 'rgba(23, 63, 61, 0.9)';
    ctx.lineWidth = 1.7 * scale;
    ctx.stroke();
  }
}

/**
 * Paints the complete riverside scene: sky, hills, water, and foreground.
 */
export function drawStream(ctx, width, height, t) {
  ctx.save();
  drawSky(ctx, width, height, t);
  drawFarBank(ctx, width, height);
  drawWater(ctx, width, height, t);
  drawForeground(ctx, width, height, t);
  ctx.restore();
}
