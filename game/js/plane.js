// plane.js — the aircraft: arcade flight physics and the chase-view drawing.
//
// The model is deliberately simple and forgiving: throttle sets a target speed,
// pitch and roll steer, lift comes from speed, and a slow plane sinks. A
// sortie is about throttle and turn discipline, not about fighting the model.

import { heightAt, runwayAt } from './terrain.js';

export const MAX_SPEED = 130; // metres per second at full throttle
export const STALL_SPEED = 30; // below this the wings stop flying
export const MIN_LANDING_SPEED = 75; // touchdown must be slower than this

/** A fresh aircraft sitting on the home runway, engine off. */
export function createPlane() {
  return {
    x: 0, z: -300, y: 4, // on runway NUSA, facing north (+z)
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    verticalSpeed: 0,
    fuel: 100, damage: 0,
    airborne: false, landed: false, crashed: false,
    bankTarget: 0, pitchTarget: 0,
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Advance the plane one step. `input` is {pitch, roll, throttleUp, throttleDown,
 * brake} with pitch/roll in -1..1; `wind` is {x, z} in m/s, gusting by mission.
 * Returns an event string ('landed' | 'crashed' | 'stall' | null).
 */
export function updatePlane(p, input, dt, wind) {
  if (p.crashed) return null;
  let event = null;

  // Throttle: Shift/E raises it, Ctrl/Q lowers it, Space brakes.
  if (input.throttleUp) p.throttle = clamp(p.throttle + 0.55 * dt, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - 0.55 * dt, 0, 1);
  if (input.brake) p.throttle = clamp(p.throttle - 1.2 * dt, 0, 1);

  // Roll and pitch ease toward the pilot's input, so the plane feels weighted.
  const rollAuthority = p.speed < STALL_SPEED ? 0.45 : 1;
  p.roll += (input.roll * 0.62 * rollAuthority - p.roll) * Math.min(1, 4.5 * dt);
  p.pitch += (input.pitch * 0.42 - p.pitch) * Math.min(1, 3.5 * dt);

  // A banked plane turns: the steeper the bank and the faster the flight, the
  // tighter the turn. Level the wings and the heading holds.
  p.heading += -p.roll * (0.35 + p.speed / 260) * dt;

  // Speed chases the throttle; drag grows with the square of speed.
  const targetSpeed = p.throttle * MAX_SPEED;
  const drag = 0.12 + (p.speed / MAX_SPEED) * 0.25;
  p.speed += (targetSpeed - p.speed) * Math.min(1, drag * dt * 2.2);

  // Lift: climbing trades speed for height; a stalled plane sinks and its nose
  // drops on its own.
  let vs = p.speed * Math.sin(p.pitch);
  if (p.speed < STALL_SPEED) {
    vs -= (STALL_SPEED - p.speed) * 0.22;
    p.pitch += (0.12 - p.pitch) * Math.min(1, 1.2 * dt);
    if (p.speed < STALL_SPEED * 0.7 && p.airborne) event = 'stall';
  }
  if (p.speed > 110) vs -= (p.speed - 110) * 0.05; // draggy at the top end
  p.verticalSpeed = vs;
  p.y += vs * dt;

  // Move over the ground, pushed a little by the wind.
  const sh = Math.sin(p.heading);
  const ch = Math.cos(p.heading);
  p.x += (sh * p.speed + wind.x) * dt;
  p.z += (ch * p.speed + wind.z) * dt;

  // The ground is where sorties end, one way or another.
  const ground = heightAt(p.x, p.z);
  if (p.y <= ground + 0.5) {
    p.y = ground + 0.5;
    const rw = runwayAt(p.x, p.z);
    const gentle = p.verticalSpeed > -10 && p.speed < MIN_LANDING_SPEED;
    if (rw && gentle && p.airborne) {
      p.landed = true;
      p.airborne = false;
      p.speed *= 0.92;
      p.pitch = 0;
      p.roll = 0;
      event = 'landed';
      if (p.speed < 8) p.speed = 0;
    } else if (p.airborne) {
      const impact = Math.abs(p.verticalSpeed) + p.speed * 0.12;
      p.damage += impact * 2.4;
      p.verticalSpeed = Math.abs(p.verticalSpeed) * 0.3;
      p.y = ground + 2;
      p.speed *= 0.55;
      if (p.damage >= 100) {
        p.crashed = true;
        event = 'crashed';
      }
    } else if (!rw && p.speed > 50) {
      // Tearing across rough ground at speed wrecks the undercarriage.
      p.damage += 25 * dt;
      if (p.damage >= 100) {
        p.crashed = true;
        event = 'crashed';
      }
    }
  }
  if (p.y > 8) p.airborne = true;
  if (p.landed && p.speed <= 0) p.throttle = 0;

  // Fuel burns with the throttle; empty tanks mean a glider.
  if (p.airborne) {
    p.fuel -= (0.22 + p.throttle * 0.75) * dt;
    if (p.fuel <= 0) {
      p.fuel = 0;
      p.throttle = Math.max(0, p.throttle - 0.4 * dt);
    }
  }
  return event;
}

/** Draw the aircraft in chase view, banked with its roll, at screen centre. */
export function drawPlane(ctx, p, cx, cy, scale, time) {
  const bank = p.roll;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-bank);
  ctx.scale(scale, scale);
  const W = 150; // half wingspan, in drawing units
  const L = 92; // fuselage length

  // Shadow of the wing on the fuselage, then the wings.
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(-W, 6);
  ctx.lineTo(-W * 0.55, -4);
  ctx.lineTo(W * 0.55, -4);
  ctx.lineTo(W, 6);
  ctx.lineTo(W * 0.55, 16);
  ctx.lineTo(-W * 0.55, 16);
  ctx.closePath();
  ctx.fill();
  // White wing tips.
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.moveTo(-W, 6);
  ctx.lineTo(-W + 26, 3);
  ctx.lineTo(-W + 26, 11);
  ctx.lineTo(-W, 12);
  ctx.closePath();
  ctx.moveTo(W, 6);
  ctx.lineTo(W - 26, 3);
  ctx.lineTo(W - 26, 11);
  ctx.lineTo(W, 12);
  ctx.closePath();
  ctx.fill();
  // Fuselage, seen from behind and above: nose away, tail toward us.
  const body = ctx.createLinearGradient(0, -L, 0, L);
  body.addColorStop(0, '#e8e2d2');
  body.addColorStop(0.55, '#d8442f');
  body.addColorStop(1, '#a52a1c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-16, -L);
  ctx.quadraticCurveTo(0, -L - 14, 16, -L);
  ctx.lineTo(24, L * 0.55);
  ctx.quadraticCurveTo(0, L * 0.8, -24, L * 0.55);
  ctx.closePath();
  ctx.fill();
  // Cockpit canopy, catching the sun.
  ctx.fillStyle = '#9fd8ef';
  ctx.beginPath();
  ctx.ellipse(0, -L * 0.45, 13, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-4, -L * 0.55, 5, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tailplane and fin.
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(-58, L * 0.42);
  ctx.lineTo(-58, L * 0.62);
  ctx.lineTo(-16, L * 0.52);
  ctx.lineTo(-16, L * 0.38);
  ctx.closePath();
  ctx.moveTo(58, L * 0.42);
  ctx.lineTo(58, L * 0.62);
  ctx.lineTo(16, L * 0.52);
  ctx.lineTo(16, L * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8442f';
  ctx.beginPath();
  ctx.moveTo(0, L * 0.35);
  ctx.lineTo(-14, L * 0.78);
  ctx.lineTo(14, L * 0.78);
  ctx.closePath();
  ctx.fill();
  // Registration on the fin.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NW', 0, L * 0.68);
  // Navigation lights: red left, green right, blinking white tail strobe.
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath();
  ctx.arc(-W, 8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2dff5e';
  ctx.beginPath();
  ctx.arc(W, 8, 5, 0, Math.PI * 2);
  ctx.fill();
  if (Math.floor(time * 1.4) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, L * 0.8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
