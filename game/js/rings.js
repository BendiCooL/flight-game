// rings.js — the target rings: where they float, how they look, and when the
// plane has flown through one.
//
// A ring is a glowing hoop standing in the sky. Its normal points along the
// course, so a pilot flying the course meets it face-on. Passing one is the
// game's main verb: points, fuel and a chime.

import { project } from './terrain.js';

/** Build a ring course: a gentle S-curve of hoops from a start point. */
export function makeRingCourse(waypoints) {
  const rings = [];
  for (let i = 0; i < waypoints.length; i++) {
    const w = waypoints[i];
    const prev = waypoints[Math.max(0, i - 1)];
    const next = waypoints[Math.min(waypoints.length - 1, i + 1)];
    let nx = next.x - prev.x;
    let nz = next.z - prev.z;
    const len = Math.hypot(nx, nz) || 1;
    nx /= len;
    nz /= len;
    rings.push({
      x: w.x, y: w.y, z: w.z, r: w.r ?? 42,
      nx, nz, // horizontal normal, along the course
      passed: false,
      pulse: 0,
    });
  }
  return rings;
}

/** The next ring the pilot has not passed yet, or null when the course is done. */
export function nextRing(rings) {
  for (const r of rings) if (!r.passed) return r;
  return null;
}

/**
 * Check whether the plane crossed a ring's plane this step. `prev` is the
 * plane's position before the step, `cur` after it. Returns the ring passed,
 * or null.
 */
export function checkRingPass(rings, prev, cur) {
  for (const r of rings) {
    if (r.passed) continue;
    const dPrev = (prev.x - r.x) * r.nx + (prev.z - r.z) * r.nz;
    const dCur = (cur.x - r.x) * r.nx + (cur.z - r.z) * r.nz;
    if (dPrev <= 0 && dCur > 0) {
      const lateral = Math.hypot(cur.x - r.x, cur.y - r.y, cur.z - r.z);
      if (lateral < r.r * 0.95) {
        r.passed = true;
        r.pulse = 1;
        return r;
      }
    }
  }
  return null;
}

/** Draw every ring that is ahead of the camera, nearest last. */
export function drawRings(ctx, cam, rings, W, H, focal, time) {
  const visible = [];
  for (const r of rings) {
    const p = project(cam, r.x, r.y, r.z, W, H, focal);
    if (!p.behind) visible.push({ r, p });
  }
  visible.sort((a, b) => b.p.scale - a.p.scale);
  for (const { r, p } of visible) {
    const radius = r.r * p.scale;
    if (radius < 2) continue;
    const facing = Math.abs(
      Math.sin(cam.heading) * r.nx + Math.cos(cam.heading) * r.nz,
    );
    const squash = Math.max(0.3, facing);
    ctx.save();
    ctx.translate(p.x, p.y);
    const glow = r.passed ? 'rgba(80, 255, 140, ' : 'rgba(255, 190, 60, ';
    ctx.strokeStyle = `${glow}0.28)`;
    ctx.lineWidth = Math.max(3, radius * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * squash, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = r.passed
      ? 'rgba(120, 255, 170, 0.95)'
      : `rgba(255, 200, 70, ${0.75 + 0.25 * Math.sin(time * 4)})`;
    ctx.lineWidth = Math.max(2, radius * 0.07);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * squash, 0, 0, Math.PI * 2);
    ctx.stroke();
    // A small chevron above the next ring, so the pilot can find it.
    if (!r.passed && nextRing(rings) === r) {
      ctx.fillStyle = 'rgba(255, 210, 90, 0.9)';
      ctx.beginPath();
      ctx.moveTo(0, -radius - 26);
      ctx.lineTo(-10, -radius - 44);
      ctx.lineTo(10, -radius - 44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Draw a beacon over a distant target (the next ring, or a runway). */
export function drawBeacon(ctx, cam, wx, wy, wz, label, W, H, focal, color) {
  const p = project(cam, wx, wy, wz, W, H, focal);
  if (p.behind || p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(9, 6);
  ctx.lineTo(-9, 6);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 28);
  ctx.restore();
}
