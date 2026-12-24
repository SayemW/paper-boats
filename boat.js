// boat.js — folded paper boats that carry a note down the stream.
// A boat is a plain object returned by createBoat(); drawBoat() advances and paints it.

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, amount) => a + (b - a) * amount;

const MAX_NOTE_LENGTH = 120;

/**
 * Makes a new boat with a note.
 *
 * @param {string} note
 * @param {number} t current scene time in seconds
 * @param {object} [options]
 * @param {number} [options.lane] 0 = far lane, 1 = near lane
 * @param {number} [options.startProgress] fraction of the journey already travelled
 * @param {boolean} [options.reducedMotion] keep the boat still on the water
 * @param {number} [options.stillProgress] where a still boat rests, as a fraction of its journey
 * @param {number} [options.duration] seconds to cross the whole stream
 */
export function laneOffset(lane, height) {
  return lerp(-0.032, 0.112, clamp(lane, 0, 1)) * height;
}

function geometryFor(width, lane) {
  const baseSize = clamp(width * 0.086, 68, 112);
  const scale = (baseSize / 100) * lerp(0.82, 1.14, clamp(lane, 0, 1));
  return { scale, margin: Math.max(118, 100 * scale) };
}

export function progressForStartX(x, width, lane = 0.5) {
  const { margin } = geometryFor(width, lane);
  return clamp((x + margin) / (width + 2 * margin), 0.01, 0.95);
}

function xForProgress(progress, width, lane = 0.5) {
  const { margin } = geometryFor(width, lane);
  return -margin + progress * (width + 2 * margin);
}

function progressAt(boat, t) {
  return boat.reducedMotion
    ? boat.stillProgress
    : boat.startProgress + (t - boat.born) / boat.duration;
}

function noteFont(fontSize) {
  return `italic 500 ${fontSize}px Georgia, "Iowan Old Style", "Times New Roman", serif`;
}

/**
 * Approximate bounding box of a boat together with its note tag, relative to
 * the boat's waterline. Returns null once the boat has drifted off the right.
 * Used to keep freshly launched boats from covering existing notes.
 */
export function boatBounds(ctx, boat, t, width) {
  if (progressAt(boat, t) >= 1) return null;

  const { scale } = geometryFor(width, boat.lane);
  const x = xForProgress(progressAt(boat, t), width, boat.lane);

  const fontScale = clamp(scale, 0.86, 1.05);
  const fontSize = 13.5 * fontScale;
  const lineHeight = fontSize * 1.34;
  const maxWidth = 164 * fontScale;
  const padX = 12 * fontScale;
  const padY = 8.5 * fontScale;
  const pointer = 7 * fontScale;

  ctx.save();
  ctx.font = noteFont(fontSize);
  const lines = wrapNote(ctx, boat.note, maxWidth, 3);
  const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width), 24);
  ctx.restore();

  const boxHeight = lines.length * lineHeight + padY * 2;
  const boxTop = -49 * scale - pointer - boxHeight;
  const halfWidth = Math.max(62 * scale, (textWidth + padX * 2) / 2, 24 * scale);

  return { x, halfWidth, top: boxTop, bottom: 30 * scale };
}

export function createBoat(note, t, options = {}) {
  const cleanNote = String(note ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NOTE_LENGTH);
  const lane = clamp(typeof options.lane === 'number' ? options.lane : 0.5, 0, 1);
  const reducedMotion = Boolean(options.reducedMotion);
  const startProgress = clamp(
    typeof options.startProgress === 'number' ? options.startProgress : 0.035,
    0,
    1.2
  );

  return {
    note: cleanNote,
    born: t,
    duration: typeof options.duration === 'number' ? options.duration : 23 + Math.random() * 8,
    lane,
    startProgress,
    reducedMotion,
    stillProgress: clamp(
      typeof options.stillProgress === 'number' ? options.stillProgress : 0.62,
      0.08,
      0.9
    ),
    bobPhase: Math.random() * TAU,
    bobAmount: 2.2 + Math.random() * 2.4,
    swayPhase: Math.random() * TAU,
  };
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapNote(ctx, text, maxWidth, maxLines) {
  if (!text) return [];
  const words = text.split(' ');
  const lines = [];
  let current = '';

  const pushWord = (word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
      return;
    }
    lines.push(current);
    current = word;
  };

  for (const word of words) {
    // Break a very long single word into pieces that fit on one line.
    if (ctx.measureText(word).width > maxWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      let piece = '';
      for (const char of word) {
        if (ctx.measureText(piece + char).width > maxWidth && piece) {
          lines.push(piece);
          piece = char;
        } else {
          piece += char;
        }
      }
      current = piece;
    } else {
      pushWord(word);
    }
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);

  if (lines.length > maxLines) lines.length = maxLines;

  // If we ran out of room, make sure the reader can see the note continues.
  const consumed = lines.join(' ').length;
  if (consumed < text.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function drawNote(ctx, boat, x, y, scale, angle) {
  if (!boat.note) return;

  const fontScale = clamp(scale, 0.86, 1.05);
  const fontSize = 13.5 * fontScale;
  const lineHeight = fontSize * 1.34;
  const maxWidth = 164 * fontScale;
  const padX = 12 * fontScale;
  const padY = 8.5 * fontScale;

  ctx.save();
  ctx.font = noteFont(fontSize);
  const lines = wrapNote(ctx, boat.note, maxWidth, 3);
  const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width), 24);
  const boxWidth = textWidth + padX * 2;
  const boxHeight = lines.length * lineHeight + padY * 2;
  const pointer = 7 * fontScale;

  // Keep the note mostly upright even on a sloping stretch of water.
  ctx.translate(x, y);
  ctx.rotate(angle * 0.45);
  const centerY = -49 * scale - pointer - boxHeight;
  const boxX = -boxWidth / 2;
  const boxY = centerY;

  ctx.save();
  ctx.shadowColor = 'rgba(10, 42, 48, 0.18)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 7;
  roundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 10 * fontScale);
  ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
  ctx.fill();
  ctx.restore();

  roundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 10 * fontScale);
  ctx.strokeStyle = 'rgba(44, 86, 85, 0.15)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // A little pointer that joins the note to the boat.
  ctx.beginPath();
  ctx.moveTo(-pointer * 0.8, boxY + boxHeight - 1);
  ctx.lineTo(0, boxY + boxHeight + pointer);
  ctx.lineTo(pointer * 0.8, boxY + boxHeight - 1);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(44, 86, 85, 0.15)';
  ctx.beginPath();
  ctx.moveTo(-pointer * 0.8, boxY + boxHeight);
  ctx.lineTo(0, boxY + boxHeight + pointer);
  ctx.lineTo(pointer * 0.8, boxY + boxHeight);
  ctx.stroke();

  // A tiny folded corner gives the note the feel of a paper card.
  const fold = 9 * fontScale;
  ctx.beginPath();
  ctx.moveTo(boxX + boxWidth - fold, boxY);
  ctx.lineTo(boxX + boxWidth, boxY + fold);
  ctx.lineTo(boxX + boxWidth - fold, boxY + fold);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226, 211, 187, 0.8)';
  ctx.fill();

  ctx.fillStyle = '#284a4a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], 0, boxY + padY + lineHeight * (i + 0.5) + 0.5);
  }

  ctx.restore();
}

function drawWake(ctx, t, still) {
  // Soft ripples trailing behind the hull.
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    const drift = still ? 0 : Math.sin(t * 1.1 + i * 1.9) * 2.5;
    const startX = -43 - i * 5;
    const y = 17 + i * 3.6 + drift * 0.2;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.quadraticCurveTo(startX - 20 - i * 3, y - 4 + i, startX - 34 - i * 5, y + 1.5 + i * 0.6);
    ctx.strokeStyle = `rgba(224, 246, 236, ${0.29 - i * 0.07})`;
    ctx.lineWidth = 1.7 - i * 0.3;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(0, 18, 54, 8.5, 0, 0.08, Math.PI - 0.08);
  ctx.strokeStyle = 'rgba(225, 247, 238, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Two small rings near the bow, as if the hull just nudged the water.
  ctx.beginPath();
  ctx.ellipse(34, 20, 13, 3.2, 0, 0.1, Math.PI - 0.2);
  ctx.strokeStyle = 'rgba(232, 250, 242, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawPaperBoat(ctx, t, still) {
  const ink = 'rgba(65, 82, 78, 0.28)';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // A faint reflection just below the hull.
  ctx.save();
  ctx.translate(0, 21);
  ctx.scale(1, -0.5);
  ctx.globalAlpha = 0.17;
  ctx.beginPath();
  ctx.moveTo(-55, -8);
  ctx.lineTo(-38, 19);
  ctx.quadraticCurveTo(0, 29, 38, 19);
  ctx.lineTo(55, -8);
  ctx.lineTo(27, 2);
  ctx.lineTo(0, 8);
  ctx.lineTo(-27, 2);
  ctx.closePath();
  ctx.fillStyle = '#fff7e8';
  ctx.fill();
  ctx.restore();

  // Main hull silhouette.
  ctx.beginPath();
  ctx.moveTo(-55, -8);
  ctx.lineTo(-38, 19);
  ctx.quadraticCurveTo(0, 29, 38, 19);
  ctx.lineTo(55, -8);
  ctx.lineTo(27, 2);
  ctx.lineTo(0, 8);
  ctx.lineTo(-27, 2);
  ctx.closePath();
  ctx.fillStyle = '#fbf5e9';
  ctx.fill();

  // Shaded left facet of the hull.
  ctx.beginPath();
  ctx.moveTo(-55, -8);
  ctx.lineTo(-38, 19);
  ctx.quadraticCurveTo(-25, 23, -12, 24.5);
  ctx.lineTo(0, 8);
  ctx.lineTo(-27, 2);
  ctx.closePath();
  ctx.fillStyle = '#e8dcc7';
  ctx.fill();

  // The little valley in the middle of the hull.
  ctx.beginPath();
  ctx.moveTo(-27, 2);
  ctx.lineTo(0, 8);
  ctx.lineTo(27, 2);
  ctx.lineTo(15, 21);
  ctx.quadraticCurveTo(0, 25, -15, 21);
  ctx.closePath();
  ctx.fillStyle = '#f2e8d7';
  ctx.fill();

  // Hull fold lines.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-55, -8);
  ctx.lineTo(-38, 19);
  ctx.quadraticCurveTo(0, 29, 38, 19);
  ctx.lineTo(55, -8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-55, -8);
  ctx.lineTo(-27, 2);
  ctx.lineTo(0, 8);
  ctx.lineTo(27, 2);
  ctx.lineTo(55, -8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-27, 2);
  ctx.lineTo(0, 8);
  ctx.lineTo(27, 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-15, 21);
  ctx.lineTo(0, 8);
  ctx.lineTo(15, 21);
  ctx.strokeStyle = 'rgba(65, 82, 78, 0.17)';
  ctx.stroke();

  // Central triangular sail: two paper panels, folded at the middle.
  ctx.beginPath();
  ctx.moveTo(0, -43);
  ctx.lineTo(-27, 2);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fillStyle = '#efe4d1';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -43);
  ctx.lineTo(27, 2);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fillStyle = '#fffdf7';
  ctx.fill();

  // Soft light on the sunward edge of the sail.
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.lineTo(24, 1);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Sail outline and center crease.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-27, 2);
  ctx.lineTo(0, -43);
  ctx.lineTo(27, 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -43);
  ctx.lineTo(0, 8);
  ctx.strokeStyle = 'rgba(65, 82, 78, 0.2)';
  ctx.stroke();

  // A tiny fold accent at the sail's base.
  ctx.beginPath();
  ctx.moveTo(-8, 4.5);
  ctx.lineTo(0, 10.5);
  ctx.lineTo(8, 4.5);
  ctx.strokeStyle = 'rgba(96, 105, 92, 0.2)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // A glint of water washing the bottom edge of the hull.
  const wash = still ? 0 : Math.sin(t * 1.4) * 0.6;
  ctx.beginPath();
  ctx.moveTo(-35, 20.5 + wash);
  ctx.quadraticCurveTo(0, 30 + wash, 35, 20.5 + wash);
  ctx.strokeStyle = 'rgba(208, 238, 231, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/**
 * Paints one boat and advances its journey. Returns false once the boat has
 * drifted completely off the right side of the stream.
 */
export function drawBoat(ctx, boat, t, width, height, surfaceAt) {
  const progress = progressAt(boat, t);

  if (progress >= 1) return false;
  if (progress < 0) return true;

  const { scale } = geometryFor(width, boat.lane);
  const x = xForProgress(progress, width, boat.lane);

  const laneY = laneOffset(boat.lane, height);
  const surface = surfaceAt(x, t, width, height);
  const still = Boolean(boat.reducedMotion);
  const time = still ? 0 : t;
  const bobScale = height / 900;
  const bob = still
    ? 0
    : (Math.sin(time * 1.25 + boat.bobPhase) * boat.bobAmount +
        Math.sin(time * 2.1 + boat.swayPhase) * boat.bobAmount * 0.32) *
      bobScale;
  const y = surface.y + laneY + bob;
  const tilt = still
    ? 0
    : Math.sin(time * 0.88 + boat.swayPhase) * 0.022 * (1 - boat.lane * 0.35);
  const angle = surface.angle * 0.62 + tilt;

  // Shadow and wake sit on the water beneath the hull.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle * 0.7);
  ctx.scale(scale, scale);

  ctx.save();
  ctx.translate(0, 22);
  ctx.scale(1, 0.3);
  const shadow = ctx.createRadialGradient(0, 0, 4, 0, 0, 66);
  shadow.addColorStop(0, 'rgba(7, 35, 45, 0.36)');
  shadow.addColorStop(0.62, 'rgba(7, 35, 45, 0.17)');
  shadow.addColorStop(1, 'rgba(7, 35, 45, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, TAU);
  ctx.fill();
  ctx.restore();

  drawWake(ctx, time, still);

  ctx.save();
  ctx.rotate(tilt * 0.4);
  drawPaperBoat(ctx, time, still);
  ctx.restore();
  ctx.restore();

  // The note floats above the boat, kept more upright than the hull.
  drawNote(ctx, boat, x, y, scale, angle);
  return true;
}
