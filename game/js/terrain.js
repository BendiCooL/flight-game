// terrain.js — the world of Nusa Wings: islands, sea, runways, the sky, and the
// mode-7 ground renderer that paints the view under the plane.
//
// The world is a heightmap: four islands rising out of the sea, two of them with
// flat runways. Everything is a pure function of (x, z), so the ground, the
// physics and the screenshots all agree about where the land is.

export const SEA_LEVEL = 0;
export const RUNWAY_ALT = 4;

// The islands: home island (runway NUSA), the volcano island (runway KARANG),
// a ridge island to the west and a small island to the east. x east, z north,
// distances in metres, heights in metres above the sea.
const ISLANDS = [
  { x: 0, z: 0, r: 2600, peak: 32 },
  { x: 0, z: 5200, r: 2300, peak: 48 },
  { x: -2600, z: 2600, r: 1800, peak: 40 },
  { x: 2400, z: 3200, r: 1200, peak: 22 },
];

// Flat landing strips. The game lands on these, never on rough ground.
export const RUNWAYS = [
  { x0: -25, x1: 25, z0: -450, z1: 450, alt: RUNWAY_ALT, code: 'NUSA' },
  { x0: -25, x1: 25, z0: 4750, z1: 5650, alt: RUNWAY_ALT, code: 'KARANG' },
];

// A little town of grey blocks beside the home runway, for a recognisable landmark.
const TOWN = { x0: 220, x1: 540, z0: -320, z1: 20 };

/** A deterministic 0..1 hash of a grid cell, for field patches and town blocks. */
function cellHash(gx, gz) {
  const s = Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Distance from a point to a runway rectangle, in metres (0 inside it). */
function runwayDistance(x, z, rw) {
  const dx = Math.max(rw.x0 - x, 0, x - rw.x1);
  const dz = Math.max(rw.z0 - z, 0, z - rw.z1);
  return Math.hypot(dx, dz);
}

/** Height of the ground at (x, z), in metres above the sea. */
export function heightAt(x, z) {
  let h = -8;
  for (const isl of ISLANDS) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    const d2 = (dx * dx + dz * dz) / (isl.r * isl.r);
    if (d2 < 1) {
      const t = 1 - d2;
      const profile = (isl.peak + 8) * t * t * (3 - 2 * t);
      if (-8 + profile > h) h = -8 + profile;
    }
  }
  if (h > 0) {
    h += 5 * Math.sin(x * 0.004 + 1.3) * Math.cos(z * 0.0035)
      + 2.5 * Math.sin(x * 0.011 + 0.7) * Math.sin(z * 0.008 + 2.1);
  }
  // Valleys: flat approach corridors, so a takeoff or a landing never meets a
  // cliff. The ceiling falls gently toward the runway it serves.
  const VALLEYS = [
    { x0: -180, x1: 180, z0: 450, z1: 2200, c0: 26, c1: 8 }, // north of NUSA
    { x0: -180, x1: 180, z0: 3300, z1: 5750, c0: 30, c1: 4 }, // south of KARANG
  ];
  for (const v of VALLEYS) {
    if (x >= v.x0 - 120 && x <= v.x1 + 120 && z >= v.z0 && z <= v.z1) {
      const t = (z - v.z0) / (v.z1 - v.z0);
      const ceiling = v.c0 + (v.c1 - v.c0) * t;
      const edge = Math.min(x - (v.x0 - 120), (v.x1 + 120) - x);
      h = lerp(h, Math.min(h, ceiling), smoothstep(0, 120, edge));
    }
  }
  // Flatten the ground into a level strip around each runway.
  for (const rw of RUNWAYS) {
    const d = runwayDistance(x, z, rw);
    if (d < 70) h = lerp(rw.alt, h, smoothstep(0, 70, d));
  }
  return h;
}

/** The runway whose strip contains (x, z), or null. */
export function runwayAt(x, z) {
  for (const rw of RUNWAYS) {
    if (x >= rw.x0 && x <= rw.x1 && z >= rw.z0 && z <= rw.z1) return rw;
  }
  return null;
}

const FIELD_GREENS = [
  [93, 162, 68], [111, 175, 78], [78, 143, 58], [127, 184, 79],
];

/** RGB colour of the ground at (x, z) with height h, at time t (seconds). */
export function groundColor(x, z, h, t) {
  // Runway asphalt first: it is the flattest, most recognisable ground.
  for (const rw of RUNWAYS) {
    if (x >= rw.x0 - 2 && x <= rw.x1 + 2 && z >= rw.z0 && z <= rw.z1) {
      const ax = Math.abs(x);
      if (ax >= 21 && ax <= 25) return [235, 235, 228]; // edge lines
      if (ax < 2 && ((z % 120) + 120) % 120 < 70) return [235, 235, 228]; // centreline
      const nearEnd = Math.min(Math.abs(z - rw.z0), Math.abs(z - rw.z1));
      if (nearEnd < 36 && ((z % 24) + 24) % 24 < 12) return [225, 225, 218]; // threshold bars
      const n = 6 * Math.sin(x * 0.9) * Math.sin(z * 0.7);
      return [62 + n, 66 + n, 74 + n];
    }
  }
  // Apron concrete around the home runway.
  if (Math.abs(x) < 95 && z > -560 && z < 560 && h < 8) {
    const n = 5 * Math.sin(x * 0.5) * Math.sin(z * 0.45);
    return [118 + n, 122 + n, 128 + n];
  }
  // Town blocks.
  if (x >= TOWN.x0 && x <= TOWN.x1 && z >= TOWN.z0 && z <= TOWN.z1 && h > 0) {
    const gx = Math.floor(x / 42);
    const gz = Math.floor(z / 42);
    const hh = cellHash(gx, gz);
    if (hh < 0.42) return hh < 0.21 ? [148, 142, 132] : [120, 116, 110];
  }
  // Sea, with a slow shimmer.
  if (h < 0.3) {
    const shimmer = 7 * Math.sin(x * 0.11 + t * 1.5) * Math.sin(z * 0.09 - t * 1.1);
    if (h > -1.2) return [46 + shimmer, 134 + shimmer, 171 + shimmer]; // shallows
    return [26 + shimmer, 92 + shimmer, 138 + shimmer]; // deep water
  }
  const grain = 6 * Math.sin(x * 0.35) * Math.sin(z * 0.31);
  if (h < 1.4) return [217 + grain, 192 + grain, 138 + grain]; // sand
  if (h < 16) {
    const patch = FIELD_GREENS[Math.floor(cellHash(Math.floor(x / 100), Math.floor(z / 100)) * 4)];
    return [patch[0] + grain, patch[1] + grain, patch[2] + grain]; // fields
  }
  if (h < 30) return [47 + grain, 107 + grain, 47 + grain]; // forest
  return [122 + grain, 106 + grain, 88 + grain]; // bare rock on the high cone
}

// ---------------------------------------------------------------- the sky

const CLOUDS = [];
for (let i = 0; i < 14; i++) {
  CLOUDS.push({
    x: ((i * 379) % 1280) / 1280,
    y: 0.03 + ((i * 173) % 100) / 100 * 0.13,
    s: 30 + ((i * 97) % 50),
    v: 0.002 + ((i * 53) % 10) / 1000,
  });
}

/** Paint the sky: gradient, sun and drifting clouds. */
export function drawSky(ctx, W, H, heading, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, '#1c4f92');
  grad.addColorStop(0.55, '#6fa8d8');
  grad.addColorStop(1, '#cfe4ef');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H * 0.62);
  // Sun, fixed in the western sky.
  const sunX = W * 0.8;
  const sunY = H * 0.13;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  glow.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
  glow.addColorStop(0.25, 'rgba(255, 230, 150, 0.55)');
  glow.addColorStop(1, 'rgba(255, 230, 150, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
  ctx.fillStyle = '#fff6c8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift with time and slide a little with the heading.
  const slide = ((heading % (Math.PI * 2)) / (Math.PI * 2)) * 140;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (const c of CLOUDS) {
    const cx = (((c.x * W + time * c.v * W - slide) % (W + 260)) + W + 260) % (W + 260) - 130;
    const cy = c.y * H;
    ctx.beginPath();
    ctx.ellipse(cx, cy, c.s, c.s * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - c.s * 0.5, cy + 5, c.s * 0.55, c.s * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + c.s * 0.5, cy + 5, c.s * 0.55, c.s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- the ground

/**
 * Paint the terrain into a low-resolution offscreen buffer, mode-7 style: each
 * screen row below the horizon is one distance out, sampled across the heading.
 * `cam` is {x, y, z, heading, pitch} with y the camera height above the sea.
 */
export function renderGround(offCtx, img, W, H, cam, time) {
  const data = img.data;
  const focal = W * 0.55;
  const horizonY = H / 2 + Math.tan(cam.pitch) * focal;
  const top = Math.max(0, Math.ceil(horizonY));
  const sh = Math.sin(cam.heading);
  const ch = Math.cos(cam.heading);
  const camY = Math.max(2, cam.y);
  for (let y = top; y < H; y++) {
    const p = y - horizonY + 0.5;
    const dist = (camY * focal) / p;
    const scale = dist / focal;
    const fx = cam.x + sh * dist;
    const fz = cam.z + ch * dist;
    const fog = Math.min(1, dist / 5200);
    const haze = [207, 228, 239]; // horizon haze, pale blue
    let idx = (y * W) * 4;
    for (let px = 0; px < W; px++) {
      const off = (px - W / 2) * scale;
      const wx = fx + ch * off;
      const wz = fz - sh * off;
      const h = heightAt(wx, wz);
      const c = groundColor(wx, wz, h, time);
      data[idx] = c[0] + (haze[0] - c[0]) * fog;
      data[idx + 1] = c[1] + (haze[1] - c[1]) * fog;
      data[idx + 2] = c[2] + (haze[2] - c[2]) * fog;
      data[idx + 3] = 255;
      idx += 4;
    }
  }
  offCtx.putImageData(img, 0, 0);
}

/**
 * Project a world point into screen space for a camera at `cam` looking along
 * its heading and pitch. Returns {x, y, scale, behind}.
 */
export function project(cam, wx, wy, wz, W, H, focal) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;
  const sh = Math.sin(cam.heading);
  const ch = Math.cos(cam.heading);
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const cx = dx * ch + dz * -sh;
  const cy = dx * (-sh * sp) + dy * cp + dz * (-ch * sp);
  const cz = dx * sh * cp + dy * sp + dz * ch * cp;
  if (cz < 2) return { x: 0, y: 0, scale: 0, behind: true };
  return {
    x: W / 2 + (cx * focal) / cz,
    y: H / 2 - (cy * focal) / cz,
    scale: focal / cz,
    behind: false,
  };
}
