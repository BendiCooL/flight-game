// hud.js — the instruments: every number the pilot needs, lit and readable at
// a glance. Airspeed left, altitude right, heading on top, throttle and fuel
// below, and a little artificial horizon so a banked turn reads instantly.

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 18, 30, 0.62)';
  ctx.strokeStyle = 'rgba(140, 220, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, color) {
  ctx.fillStyle = color;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(4, w * Math.max(0, Math.min(1, frac))), h, 4);
  ctx.fill();
}

const KNOTS = 1.94384; // m/s to knots
const FEET = 3.28084; // metres to feet

function compassLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

/** Draw the whole instrument panel for the current flight state. */
export function drawHud(ctx, g, W, H) {
  const p = g.plane;
  const speedKt = Math.round(p.speed * KNOTS);
  const altFt = Math.round((p.y - 4) * FEET);
  const headingDeg = ((p.heading * 180) / Math.PI % 360 + 360) % 360;

  // Airspeed, top left.
  panel(ctx, 16, 14, 150, 62);
  label(ctx, 'AIRSPEED', 28, 32, '#8cdcff');
  value(ctx, `${speedKt}`, 28, 64, 30, speedKt < 70 ? '#ffb14e' : '#eaf7ff');
  ctx.fillStyle = '#8cdcff';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('KT', 118, 64);

  // Altitude, top right.
  panel(ctx, W - 166, 14, 150, 62);
  label(ctx, 'ALTITUDE', W - 154, 32, '#8cdcff');
  value(ctx, `${altFt}`, W - 154, 64, 30, '#eaf7ff');
  ctx.fillStyle = '#8cdcff';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('FT', W - 52, 64);
  const vs = p.verticalSpeed * FEET * 60;
  ctx.fillStyle = vs > 60 ? '#7dff9e' : vs < -60 ? '#ff8d7d' : '#8cdcff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(vs >= 0 ? `▲ ${Math.round(vs)}` : `▼ ${Math.round(-vs)}`, W - 28, 32);
  ctx.textAlign = 'left';

  // Heading tape, top centre.
  panel(ctx, W / 2 - 190, 14, 380, 62);
  label(ctx, 'HEADING', W / 2 - 178, 32, '#8cdcff');
  ctx.save();
  ctx.beginPath();
  ctx.rect(W / 2 - 178, 38, 356, 30);
  ctx.clip();
  ctx.strokeStyle = 'rgba(140, 220, 255, 0.5)';
  ctx.fillStyle = '#eaf7ff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  for (let d = -90; d <= 90; d += 15) {
    const deg = Math.round((headingDeg + d) / 15) * 15;
    const norm = ((deg % 360) + 360) % 360;
    const x = W / 2 + ((norm - headingDeg + 540) % 360 - 180) * 2.1;
    if (x < W / 2 - 190 || x > W / 2 + 190) continue;
    const major = norm % 45 === 0;
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x, major ? 52 : 58);
    ctx.stroke();
    if (major) ctx.fillText(norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : `${norm}°`, x, 48);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd25e';
  ctx.beginPath();
  ctx.moveTo(W / 2, 38);
  ctx.lineTo(W / 2 - 6, 30);
  ctx.lineTo(W / 2 + 6, 30);
  ctx.closePath();
  ctx.fill();
  value(ctx, `${Math.round(headingDeg)}° ${compassLabel(headingDeg)}`, W / 2 - 34, 64, 15, '#ffd25e');

  // Throttle and fuel, bottom left.
  panel(ctx, 16, H - 92, 210, 76);
  label(ctx, 'THROTTLE', 28, H - 72, '#8cdcff');
  bar(ctx, 28, H - 64, 186, 10, p.throttle, '#4ec9ff', 'rgba(255,255,255,0.14)');
  label(ctx, 'FUEL', 28, H - 38, p.fuel < 25 ? '#ff8d7d' : '#8cdcff');
  bar(ctx, 28, H - 30, 186, 10, p.fuel / 100, p.fuel < 25 ? '#ff5e4d' : '#ffb14e', 'rgba(255,255,255,0.14)');
  if (p.fuel < 25) {
    ctx.fillStyle = '#ff8d7d';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('LOW FUEL', 150, H - 38);
  }

  // Damage and the artificial horizon, bottom right.
  panel(ctx, W - 226, H - 92, 210, 76);
  label(ctx, 'DAMAGE', W - 214, H - 72, p.damage > 60 ? '#ff8d7d' : '#8cdcff');
  bar(ctx, W - 214, H - 64, 120, 10, p.damage / 100, p.damage > 60 ? '#ff5e4d' : '#7dff9e', 'rgba(255,255,255,0.14)');
  const hx = W - 62;
  const hy = H - 52;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, 24, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-p.roll);
  ctx.translate(0, p.pitch * 40);
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-26, -26, 52, 26);
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(-26, 0, 52, 26);
  ctx.restore();
  ctx.strokeStyle = 'rgba(140, 220, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(hx, hy, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd25e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx - 18, hy);
  ctx.lineTo(hx - 6, hy);
  ctx.moveTo(hx + 6, hy);
  ctx.lineTo(hx + 18, hy);
  ctx.stroke();
  ctx.lineWidth = 1;

  // Mission line and score, centre top under the heading tape: a dark strip
  // keeps the text readable against sky and cloud.
  ctx.fillStyle = 'rgba(8, 18, 30, 0.55)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 260, 92, 520, 48, 8);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf7ff';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(g.missionTitle, W / 2, 108);
  ctx.fillStyle = '#ffd25e';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`${g.objectiveText}   ·   SCORE ${g.score}`, W / 2, 130);
  ctx.textAlign = 'left';

  // Flash messages in the middle of the screen.
  if (g.flash && g.flashTime > 0) {
    ctx.globalAlpha = Math.min(1, g.flashTime);
    ctx.textAlign = 'center';
    ctx.fillStyle = g.flashColor;
    ctx.font = 'bold 30px monospace';
    ctx.fillText(g.flash, W / 2, H * 0.32);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}
