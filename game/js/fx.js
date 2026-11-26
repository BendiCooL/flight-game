// fx.js — small celebrations: the sparkle burst when a ring is passed and the
// smoke and fire of a crash. Pure canvas, no assets.

/** A particle field; spawn bursts, update them, draw them. */
export function createFx() {
  const parts = [];
  return {
    /** A burst of sparks at a world point, drawn through `project`. */
    burst(wx, wy, wz, color, count = 26, speed = 60) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const b = Math.random() * Math.PI - Math.PI / 2;
        parts.push({
          x: wx, y: wy, z: wz,
          vx: Math.cos(a) * Math.cos(b) * speed * (0.4 + Math.random() * 0.8),
          vy: Math.sin(b) * speed * (0.4 + Math.random() * 0.8),
          vz: Math.sin(a) * Math.cos(b) * speed * (0.4 + Math.random() * 0.8),
          life: 0.9 + Math.random() * 0.5,
          age: 0,
          color,
          size: 2 + Math.random() * 3,
        });
      }
    },
    /** A plume of dark smoke at a world point. */
    smoke(wx, wy, wz, count = 30) {
      for (let i = 0; i < count; i++) {
        parts.push({
          x: wx + (Math.random() - 0.5) * 8,
          y: wy + Math.random() * 4,
          z: wz + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 6,
          vy: 8 + Math.random() * 14,
          vz: (Math.random() - 0.5) * 6,
          life: 1.6 + Math.random() * 1.2,
          age: 0,
          color: '80,80,80',
          size: 5 + Math.random() * 9,
        });
      }
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const pt = parts[i];
        pt.age += dt;
        if (pt.age >= pt.life) {
          parts.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        pt.vy -= 12 * dt;
      }
    },
    draw(ctx, projectFn) {
      for (const pt of parts) {
        const s = projectFn(pt.x, pt.y, pt.z);
        if (s.behind) continue;
        const alpha = 1 - pt.age / pt.life;
        const size = pt.size * s.scale * 8 + 1;
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = `rgb(${pt.color})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(1, size), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    clear() {
      parts.length = 0;
    },
  };
}
