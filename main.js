// main.js — wires the note form to the stream and keeps the scene animating.

import { drawStream, surfaceAt } from './stream.js';
import {
  boatBounds,
  createBoat,
  drawBoat,
  laneOffset,
  progressForStartX,
} from './boat.js';

const MAX_NOTE_LENGTH = 120;
const LAUNCH_LANES = [0.94, 0.12, 0.68, 0.32, 0.84, 0.2, 0.56, 0.78];
// On phones the composer covers the upper river, so launch into the open near
// lanes below it.
const NARROW_LANES = [0.98, 0.92, 0.86];
// Breathing room between two boats and their note tags, in CSS pixels.
const FLEET_PAD_X = 8;
const FLEET_PAD_Y = 6;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });
const form = document.getElementById('launch-form');
const composer = document.querySelector('.composer');
const noteInput = document.getElementById('note');
const noteCount = document.getElementById('note-count');
const limitChip = document.getElementById('limit-chip');
const launchStatus = document.getElementById('launch-status');
const boatCount = document.getElementById('boat-count');
const fleetBadge = document.getElementById('fleet-badge');

let width = 0;
let height = 0;
let dpr = 1;

let boats = [];
let sceneTime = 0;
let lastFrameTime = null;
let frameRequest = null;
let statusTimer = null;

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionQuery.matches;

function syncBoatCount() {
  const next = String(boats.length);
  if (boatCount.textContent !== next) boatCount.textContent = next;
}

function paint() {
  if (!ctx || width === 0 || height === 0) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  drawStream(ctx, width, height, reducedMotion ? 0 : sceneTime);
  boats = boats.filter((boat) =>
    drawBoat(ctx, boat, reducedMotion ? 0 : sceneTime, width, height, surfaceAt)
  );
  syncBoatCount();
}

function resizeCanvas() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  // In reduced-motion mode there is no animation loop, so paint immediately.
  if (reducedMotion) paint();
}

function tick(now) {
  frameRequest = null;
  if (lastFrameTime === null) lastFrameTime = now;
  const delta = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;
  sceneTime += delta;
  paint();
  frameRequest = requestAnimationFrame(tick);
}

function startLoop() {
  if (frameRequest !== null || reducedMotion) return;
  lastFrameTime = null;
  frameRequest = requestAnimationFrame(tick);
}

function stopLoop() {
  if (frameRequest !== null) {
    cancelAnimationFrame(frameRequest);
    frameRequest = null;
  }
  lastFrameTime = null;
}

function handleMotionPreference() {
  const nextReduced = motionQuery.matches;
  if (nextReduced === reducedMotion) return;
  reducedMotion = nextReduced;

  if (reducedMotion) {
    stopLoop();
    for (const boat of boats) {
      if (!boat.reducedMotion) {
        const progress =
          boat.startProgress + (sceneTime - boat.born) / boat.duration;
        boat.stillProgress = Math.min(0.86, Math.max(0.16, progress));
        boat.reducedMotion = true;
      }
    }
    paint();
  } else {
    for (const boat of boats) {
      if (boat.reducedMotion) {
        boat.startProgress = boat.stillProgress;
        boat.born = sceneTime;
        boat.reducedMotion = false;
      }
    }
    startLoop();
  }
}

function fullCrossingSeconds() {
  // Seconds for a boat to cross the whole stream. Every boat travels at about
  // the same pace, so boats never overtake and drift through each other.
  return clamp(width / 16, 30, 46);
}

function travelDuration() {
  return fullCrossingSeconds() * (0.97 + Math.random() * 0.06);
}

function seedAmbientBoats() {
  // One ambient boat keeps the water company without crowding the open stretch
  // beside the composer where new notes are launched.
  let starter;
  if (width < 760) {
    starter = {
      note: 'Small things can float.',
      lane: 0.96,
      startProgress: progressForStartX(clamp(width * 0.66, 180, 300), width, 0.96),
      stillProgress: 0.68,
    };
  } else {
    const launchX = launchStartX();
    // Drift just ahead of the launch spot so the first note always has a clear
    // place to appear; in still mode rest a little further along.
    const startX = Math.min(launchX + 174, width - 108);
    const stillX = Math.min(Math.max(width * 0.56, launchX + 150), width - 140);
    starter = {
      note: 'Take your time.',
      lane: 0.12,
      startProgress: progressForStartX(startX, width, 0.12),
      stillProgress: progressForStartX(stillX, width, 0.12),
    };
  }

  boats.push(
    createBoat(starter.note, reducedMotion ? 0 : sceneTime, {
      lane: starter.lane,
      startProgress: starter.startProgress,
      duration: travelDuration(),
      stillProgress: starter.stillProgress,
      reducedMotion,
    })
  );
  syncBoatCount();
}

function clearStatus() {
  if (statusTimer !== null) {
    window.clearTimeout(statusTimer);
    statusTimer = null;
  }
  launchStatus.textContent = '';
  launchStatus.classList.remove('is-visible', 'is-error');
}

function showStatus(message, { error = false, hideAfter = 0 } = {}) {
  if (statusTimer !== null) {
    window.clearTimeout(statusTimer);
    statusTimer = null;
  }
  launchStatus.textContent = message;
  launchStatus.classList.toggle('is-error', error);
  launchStatus.classList.add('is-visible');

  if (hideAfter > 0) {
    statusTimer = window.setTimeout(() => {
      launchStatus.classList.remove('is-visible');
      statusTimer = window.setTimeout(() => {
        launchStatus.textContent = '';
        statusTimer = null;
      }, 320);
    }, hideAfter);
  }
}

function updateCounter() {
  const length = noteInput.value.length;
  noteCount.textContent = String(length);
  limitChip.classList.toggle('is-near', length >= MAX_NOTE_LENGTH - 20 && length < MAX_NOTE_LENGTH);
  limitChip.classList.toggle('is-full', length >= MAX_NOTE_LENGTH);
}

function clearInvalidState() {
  if (noteInput.hasAttribute('aria-invalid')) {
    noteInput.removeAttribute('aria-invalid');
    clearStatus();
  }
}

function bumpFleetBadge() {
  syncBoatCount();
  fleetBadge.classList.remove('is-bumped');
  // Restart the small pulse even if two boats are launched in quick succession.
  void fleetBadge.offsetWidth;
  fleetBadge.classList.add('is-bumped');
}

function launchStartX() {
  // On wide layouts, appear in the open water to the right of the composer.
  if (width >= 760) {
    return Math.min(width - 180, composer.getBoundingClientRect().right + 104);
  }
  // On narrow layouts the composer sits above the water, so the left side is clear.
  return clamp(width * 0.2, 84, 132);
}

function launchLanes() {
  return width < 760 ? NARROW_LANES : LAUNCH_LANES;
}

function footprintFor(boat, time) {
  const local = boatBounds(ctx, boat, time, width);
  if (!local) return null;
  const waterY = surfaceAt(local.x, time, width, height).y + laneOffset(boat.lane, height);
  return {
    left: local.x - local.halfWidth,
    right: local.x + local.halfWidth,
    top: waterY + local.top,
    bottom: waterY + local.bottom,
  };
}

function overlapArea(a, b) {
  const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left) + FLEET_PAD_X;
  const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + FLEET_PAD_Y;
  return overlapX > 0 && overlapY > 0 ? overlapX * overlapY : 0;
}

function placementConflicts(candidate) {
  const time = reducedMotion ? 0 : sceneTime;
  const candidateBounds = footprintFor(candidate, time);
  if (!candidateBounds) return 0;

  let area = 0;
  for (const boat of boats) {
    const other = footprintFor(boat, time);
    if (other) area += overlapArea(candidateBounds, other);
  }
  return area;
}

function probeBoat(note, lane, startProgress, stillProgress) {
  return {
    note,
    lane,
    startProgress: reducedMotion ? stillProgress : startProgress,
    stillProgress,
    reducedMotion,
    born: reducedMotion ? 0 : sceneTime,
    duration: 1,
  };
}

function chooseLaunchPlacement(note) {
  const lanes = launchLanes();
  const options = [];

  if (reducedMotion) {
    // Still mode: try evenly spaced resting spots across the open water,
    // nearest the composer first, and fall back to whichever overlaps least.
    const narrow = width < 760;
    const startX = narrow ? 90 : composer.getBoundingClientRect().right + 112;
    const step = narrow ? 172 : 208;
    const maxX = width - (narrow ? 94 : 96);
    for (let x = startX; x <= maxX; x += step) {
      for (const lane of lanes) {
        const spot = progressForStartX(x, width, lane);
        options.push({ lane, startX: x, startProgress: spot, stillProgress: spot });
      }
    }
  } else {
    const preferredX = launchStartX();
    const step = width < 760 ? 12 : 32;
    const maxX = width - (width < 760 ? 94 : 95);
    for (const lane of lanes) {
      for (let x = preferredX; x <= maxX; x += step) {
        const spot = progressForStartX(x, width, lane);
        options.push({ lane, startX: x, startProgress: spot, stillProgress: spot });
      }
    }
  }

  let roomiest = null;
  for (const option of options) {
    const probe = probeBoat(note, option.lane, option.startProgress, option.stillProgress);
    const area = placementConflicts(probe);
    if (area === 0) return option;
    if (!roomiest || area < roomiest.area) roomiest = { ...option, area };
  }

  if (roomiest) {
    const { lane, stillProgress, startProgress, startX } = roomiest;
    return { lane, stillProgress, startProgress, startX };
  }

  // Tiny viewports may not fit any candidate; fall back to the preferred spot.
  const lane = lanes[0];
  const startX = launchStartX();
  const spot = progressForStartX(startX, width, lane);
  return { lane, startX, startProgress: spot, stillProgress: spot };
}

function launchBoat(event) {
  event.preventDefault();

  const note = noteInput.value.replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE_LENGTH);

  if (!note) {
    noteInput.setAttribute('aria-invalid', 'true');
    showStatus('Write a note first — even a few words will float.', { error: true });
    noteInput.focus();
    return;
  }

  const { lane, stillProgress, startProgress } = chooseLaunchPlacement(note);
  boats.push(
    createBoat(note, reducedMotion ? 0 : sceneTime, {
      lane,
      stillProgress,
      reducedMotion,
      startProgress: reducedMotion ? stillProgress : startProgress,
      duration: travelDuration(),
    })
  );

  const excerpt = note.length > 46 ? `${note.slice(0, 45).trimEnd()}…` : note;
  noteInput.value = '';
  noteInput.removeAttribute('aria-invalid');
  updateCounter();
  showStatus(`“${excerpt}” is on the water.`, { hideAfter: 7000 });
  bumpFleetBadge();

  if (reducedMotion) paint();
}

form.addEventListener('submit', launchBoat);

noteInput.addEventListener('input', () => {
  clearInvalidState();
  updateCounter();
});

noteInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    form.requestSubmit();
  }
});

window.addEventListener('resize', resizeCanvas, { passive: true });
window.addEventListener('orientationchange', () => {
  window.setTimeout(resizeCanvas, 120);
});

if (typeof motionQuery.addEventListener === 'function') {
  motionQuery.addEventListener('change', handleMotionPreference);
} else if (typeof motionQuery.addListener === 'function') {
  motionQuery.addListener(handleMotionPreference);
}

fleetBadge.addEventListener('animationend', () => {
  fleetBadge.classList.remove('is-bumped');
});

resizeCanvas();
seedAmbientBoats();
updateCounter();
paint();
startLoop();
