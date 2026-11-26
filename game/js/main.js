// main.js — Nusa Wings: boot, game loop, states, missions and the render
// pipeline. The game is one canvas: sky, mode-7 ground, rings, the plane,
// particles, then the instruments on top.
//
// States: title (attract camera over the islands), flying, paused,
// missionDone, crashed, campaignDone. ?shot=<scene> jumps straight into a
// live moment of the game — the same rendering the player sees, from a set
// starting position — which is how the entry's screenshots are taken.

import { drawSky, renderGround, heightAt, runwayAt, project, RUNWAYS } from './terrain.js';
import { createPlane, updatePlane, drawPlane } from './plane.js';
import { nextRing, checkRingPass, drawRings, drawBeacon } from './rings.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createFx } from './fx.js';
import { MISSIONS, freshMission } from './missions.js';

const W = 1280;
const H = 720;
const FOCAL = W * 0.55;
const GROUND_W = 480;
const GROUND_H = 270;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const fx = createFx();

// Low-resolution ground buffer, scaled up: the terrain's look at 60 fps.
const groundCanvas = document.createElement('canvas');
groundCanvas.width = GROUND_W;
groundCanvas.height = GROUND_H;
const groundCtx = groundCanvas.getContext('2d');
const groundImg = groundCtx.createImageData(GROUND_W, GROUND_H);

const params = new URLSearchParams(window.location.search);
const shotScene = params.get('shot');

const g = {
  state: 'title',
  plane: createPlane(),
  missionIndex: 0,
  mission: null,
  missionTitle: '',
  objectiveText: '',
  score: 0,
  totalScore: 0,
  missionTime: 0,
  time: 0,
  flash: '',
  flashColor: '#ffd25e',
  flashTime: 0,
  crashTimer: 0,
  warnTimer: 0,
  titleAngle: 0,
};
window.__nusa = g;

/** The camera follows the plane: at its position, looking where it points. */
function flightCamera() {
  const p = g.plane;
  return { x: p.x, y: Math.max(2, p.y), z: p.z, heading: p.heading, pitch: p.pitch - 0.05 };
}

function flash(text, color = '#ffd25e', seconds = 2) {
  g.flash = text;
  g.flashColor = color;
  g.flashTime = seconds;
}

function startMission(index) {
  g.missionIndex = index;
  g.mission = freshMission(MISSIONS[index]);
  const m = g.mission;
  g.plane = createPlane();
  g.plane.x = m.start.x;
  g.plane.z = m.start.z;
  g.plane.y = m.start.y;
  g.plane.heading = m.start.heading;
  g.missionTitle = m.title;
  g.missionTime = 0;
  g.crashTimer = 0;
  g.warnTimer = 0;
  g.autoPilot = null;
  fx.clear();
  g.state = 'flying';
  updateObjective();
  audio.ensure();
}

function updateObjective() {
  const m = g.mission;
  if (!m) return;
  const ring = nextRing(m.rings);
  if (ring) {
    const done = m.rings.filter((r) => r.passed).length;
    g.objectiveText = `FLY THE RINGS ${done}/${m.rings.length}`;
  } else {
    const rw = RUNWAYS[m.landRunway];
    g.objectiveText = `LAND ON RUNWAY ${rw.code} — GENTLE AND SLOW`;
  }
}

/** Wind now: the mission's base wind plus its gusts. */
function currentWind() {
  const w = g.mission ? g.mission.wind : { x: 0, z: 0, gust: 0 };
  const gust = w.gust * Math.sin(g.time * 0.7) + w.gust * 0.5 * Math.sin(g.time * 1.9);
  return { x: w.x + gust, z: w.z + gust * 0.4 };
}

function completeMission() {
  const m = g.mission;
  const fuelBonus = Math.round(g.plane.fuel * 2);
  const timeBonus = Math.max(0, Math.round((300 - g.missionTime) * 2));
  const bonus = 500 + fuelBonus + timeBonus;
  g.score += bonus;
  g.totalScore += g.score;
  flash(`MISSION COMPLETE  +${bonus}`, '#7dff9e', 2.5);
  audio.chime(1046, 0.3);
  g.state = 'missionDone';
}

function crashPlane() {
  const p = g.plane;
  fx.burst(p.x, p.y + 4, p.z, '255,120,40', 40, 90);
  fx.smoke(p.x, p.y + 4, p.z, 36);
  audio.warn();
  g.state = 'crashed';
  g.crashTimer = 0;
}

function updateFlying(dt) {
  const p = g.plane;
  const m = g.mission;
  g.missionTime += dt;
  input.poll(W, H);
  // A staged scene holds its attitude on its own, so the shot is steady.
  if (g.autoPilot) {
    input.pitch = g.autoPilot.pitch;
    input.roll = g.autoPilot.roll;
  }
  const prev = { x: p.x, y: p.y, z: p.z };
  const wind = currentWind();
  const event = updatePlane(p, input, dt, wind);
  const ring = checkRingPass(m.rings, prev, p);
  if (ring) {
    g.score += 100;
    p.fuel = Math.min(100, p.fuel + 12);
    fx.burst(ring.x, ring.y, ring.z, '255,200,70', 26, 60);
    flash('RING!  +100', '#ffd25e', 1.4);
    audio.chime(880, 0.16);
    updateObjective();
  }
  if (event === 'landed') {
    const rw = runwayAt(p.x, p.z);
    const target = RUNWAYS[m.landRunway];
    if (rw === target && !nextRing(m.rings)) {
      completeMission();
    } else if (rw) {
      flash('LANDED — FINISH THE COURSE, THEN LAND HERE', '#8cdcff', 2.2);
      audio.chime(660, 0.2);
    } else {
      flash('LANDED OFF-RUNWAY — THROTTLE UP TO GO AGAIN', '#8cdcff', 2.2);
    }
  }
  if (event === 'crashed') crashPlane();
  if (event === 'stall') flash('STALL! NOSE DOWN, THROTTLE UP', '#ff8d7d', 1.6);
  if (p.fuel < 25 && p.airborne) {
    g.warnTimer -= dt;
    if (g.warnTimer <= 0) {
      g.warnTimer = 5;
      audio.warn();
      flash('LOW FUEL — FLY A RING', '#ff8d7d', 1.8);
    }
  }
  if (p.landed && p.speed <= 0 && input.pressed('Enter')) {
    startMission(g.missionIndex);
  }
  if (input.pressed('p') || input.pressed('Escape')) g.state = 'paused';
  if (input.pressed('r')) startMission(g.missionIndex);
  if (input.pressed('m')) audio.toggleMute();
  audio.setEngine(p.throttle, p.speed, p.airborne);
  if (g.flashTime > 0) g.flashTime -= dt;
  fx.update(dt);
}

// ---------------------------------------------------------------- rendering

function renderWorld(cam) {
  drawSky(ctx, W, H, cam.heading, g.time);
  groundImg.data.fill(0);
  renderGround(groundCtx, groundImg, GROUND_W, GROUND_H, cam, g.time);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(groundCanvas, 0, 0, W, H);
  const m = g.mission;
  if (m) {
    drawRings(ctx, cam, m.rings, W, H, FOCAL, g.time);
    const ring = nextRing(m.rings);
    if (ring) {
      drawBeacon(ctx, cam, ring.x, ring.y, ring.z, 'RING', W, H, FOCAL, '#ffd25e');
    } else {
      const rw = RUNWAYS[m.landRunway];
      const rz = (rw.z0 + rw.z1) / 2;
      drawBeacon(ctx, cam, 0, rw.alt + 30, rz, `RUNWAY ${rw.code}`, W, H, FOCAL, '#7dff9e');
    }
  }
}

function renderPlane() {
  const p = g.plane;
  // Soft shadow on the ground below, fading with height.
  const groundY = heightAt(p.x, p.z);
  const alt = p.y - groundY;
  if (alt < 220) {
    const s = project(flightCamera(), p.x, groundY + 1, p.z, W, H, FOCAL);
    if (!s.behind) {
      ctx.globalAlpha = Math.max(0, 0.3 - alt * 0.0012);
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 46 * s.scale * 4, 12 * s.scale * 4, -p.roll * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  drawPlane(ctx, p, W / 2, H * 0.52, 1, g.time);
}

function render() {
  ctx.clearRect(0, 0, W, H);
  if (g.state === 'title') {
    const a = g.titleAngle;
    const cam = {
      x: 1500 * Math.cos(a), y: 280, z: 1500 * Math.sin(a),
      heading: Math.atan2(-Math.sin(a), Math.cos(a)),
      pitch: -0.08,
    };
    renderWorld(cam);
    drawTitle();
    return;
  }
  const cam = flightCamera();
  renderWorld(cam);
  if (!g.plane.crashed) renderPlane();
  fx.draw(ctx, (x, y, z) => project(cam, x, y, z, W, H, FOCAL));
  drawHud(ctx, g, W, H);
  if (g.state === 'paused') drawOverlay('PAUSED', 'P — resume · R — restart mission · M — mute');
  if (g.state === 'missionDone') {
    const next = g.missionIndex + 1;
    drawOverlay(
      'MISSION COMPLETE',
      next < MISSIONS.length
        ? `Score ${g.score} — press ENTER for mission ${next + 1}`
        : `Campaign score ${g.totalScore} — press ENTER to fly again`,
    );
  }
  if (g.state === 'crashed') {
    drawOverlay('CRASHED', 'The sortie is over — R to retry the mission, ENTER for the title');
  }
  if (g.state === 'campaignDone') {
    drawOverlay('CAMPAIGN COMPLETE', `Total score ${g.totalScore} — press ENTER to fly again`);
  }
}

function drawOverlay(title, sub) {
  ctx.fillStyle = 'rgba(6, 14, 24, 0.55)';
  ctx.fillRect(0, H * 0.36, W, 150);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd25e';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(title, W / 2, H * 0.36 + 62);
  ctx.fillStyle = '#eaf7ff';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(sub, W / 2, H * 0.36 + 104);
  ctx.textAlign = 'left';
}

function drawTitle() {
  ctx.fillStyle = 'rgba(6, 14, 24, 0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd25e';
  ctx.font = 'bold 84px monospace';
  ctx.fillText('NUSA WINGS', W / 2, 170);
  ctx.fillStyle = '#eaf7ff';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('I S L A N D   H O P P E R', W / 2, 210);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText('Fly the rings. Mind the fuel. Land it gentle.', W / 2, 248);
  ctx.fillStyle = '#eaf7ff';
  ctx.font = 'bold 17px monospace';
  MISSIONS.forEach((m, i) => {
    ctx.fillText(`${i + 1}. ${m.title.slice(11)}`, W / 2, 300 + i * 30);
  });
  ctx.font = '15px monospace';
  ctx.fillStyle = '#bfe3ff';
  ctx.fillText('↑↓ pitch · ←→ bank · SHIFT throttle up · CTRL throttle down · SPACE brake', W / 2, 420);
  ctx.fillText('Mouse steers too · P pause · R restart · M mute', W / 2, 446);
  if (Math.floor(g.time * 1.6) % 2 === 0) {
    ctx.fillStyle = '#ffd25e';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('PRESS ENTER OR CLICK TO FLY', W / 2, 510);
  }
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- shot scenes

/** Jump straight into a live moment: the same rendering a player sees, from a
 * set starting position. Used for the entry's screenshots (?shot=...). */
function applyShotScene(scene) {
  const place = (missionIndex, x, y, z, heading, pitch, speed, throttle, ringsPassed) => {
    startMission(missionIndex);
    const p = g.plane;
    p.x = x; p.y = y; p.z = z;
    p.heading = heading; p.pitch = pitch;
    p.speed = speed; p.throttle = throttle;
    p.airborne = true;
    g.autoPilot = { pitch, roll: 0 };
    const m = g.mission;
    for (let i = 0; i < ringsPassed; i++) {
      m.rings[i].passed = true;
      g.score += 100;
    }
    updateObjective();
  };
  if (scene === 'takeoff') {
    place(0, 0, 14, -260, 0, 0.06, 55, 0.9, 0);
    flash('', '#ffd25e', 0);
  } else if (scene === 'rings') {
    place(0, 40, 95, 560, 0.05, 0.05, 85, 0.75, 0);
  } else if (scene === 'coast') {
    place(1, 500, 150, 2900, -0.15, 0, 90, 0.7, 2);
  } else if (scene === 'landing') {
    place(1, 0, 70, 4450, 0, -0.06, 65, 0.45, 3);
  } else {
    startMission(0);
  }
}

// ---------------------------------------------------------------- the loop

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.time += dt;

  if (g.state === 'title') {
    g.titleAngle += dt * 0.03;
    if (input.pressed('Enter') || input.clicked) {
      input.consumeClick();
      audio.ensure();
      startMission(0);
    }
  } else if (g.state === 'flying') {
    updateFlying(dt);
  } else if (g.state === 'paused') {
    if (input.pressed('p') || input.pressed('Escape')) g.state = 'flying';
    if (input.pressed('r')) startMission(g.missionIndex);
  } else if (g.state === 'missionDone') {
    if (input.pressed('Enter') || input.clickedIn(W / 2 - 200, H * 0.36, 400, 150)) {
      input.consumeClick();
      const next = g.missionIndex + 1;
      if (next < MISSIONS.length) {
        g.score = 0;
        startMission(next);
      } else {
        g.state = 'campaignDone';
      }
    }
  } else if (g.state === 'crashed') {
    g.crashTimer += dt;
    fx.update(dt);
    if (g.crashTimer > 1 && (input.pressed('r') || input.pressed('Enter'))) {
      if (input.pressed('Enter')) {
        g.state = 'title';
        g.score = 0;
      } else {
        startMission(g.missionIndex);
      }
    }
  } else if (g.state === 'campaignDone') {
    if (input.pressed('Enter') || input.clicked) {
      input.consumeClick();
      g.score = 0;
      g.totalScore = 0;
      startMission(0);
    }
  }
  render();
  requestAnimationFrame(frame);
}

if (shotScene) {
  applyShotScene(shotScene);
} else {
  g.state = 'title';
}
requestAnimationFrame(frame);
