// missions.js — the campaign: three sorties over the Nusa islands, each with a
// different goal. A sortie is won by flying it, not by reading about it.
//
// 1. RING RUN — thread five hoops over Teluk Nusa, then come home.
// 2. ISLAND HOP — cross the strait to Pulau Karang and put the plane down on
//    its runway, gentle and slow.
// 3. STORM RUN — six hoops in a gusting crosswind, then land back home.
//
// Rings hand out fuel, so a pilot who flies the course never runs dry; a
// pilot who wanders does.

import { makeRingCourse } from './rings.js';

export const MISSIONS = [
  {
    id: 1,
    title: 'MISSION 1 — RING RUN',
    briefing: 'Thread all 5 rings over Teluk Nusa. Each ring pays 100 points and 12 fuel. Then land back on runway NUSA.',
    start: { x: 0, z: -300, y: 4, heading: 0 },
    rings: makeRingCourse([
      { x: 60, y: 90, z: 700, r: 42 },
      { x: -260, y: 130, z: 1400, r: 42 },
      { x: 240, y: 170, z: 2100, r: 42 },
      { x: -160, y: 120, z: 2800, r: 42 },
      { x: 40, y: 90, z: 3500, r: 46 },
    ]),
    landRunway: 0, // runway NUSA, the one we took off from
    wind: { x: 0, z: 0, gust: 0 },
  },
  {
    id: 2,
    title: 'MISSION 2 — ISLAND HOP',
    briefing: 'Cross the strait to Pulau Karang and land on its runway. Three rings mark the way and pay fuel. Touch down gentle and slower than 145 KT.',
    start: { x: 0, z: -300, y: 4, heading: 0 },
    rings: makeRingCourse([
      { x: 120, y: 110, z: 1200, r: 42 },
      { x: -180, y: 150, z: 2800, r: 42 },
      { x: 60, y: 120, z: 4200, r: 46 },
    ]),
    landRunway: 1, // runway KARANG
    wind: { x: 3, z: 0, gust: 0 },
  },
  {
    id: 3,
    title: 'MISSION 3 — STORM RUN',
    briefing: 'Six rings in a gusting crosswind, then land back on NUSA. The wind pushes the nose around — fly ahead of it. Land gentle and slow.',
    start: { x: 0, z: -300, y: 4, heading: 0 },
    rings: makeRingCourse([
      { x: -300, y: 110, z: 800, r: 42 },
      { x: 300, y: 160, z: 1600, r: 42 },
      { x: -420, y: 140, z: 2400, r: 42 },
      { x: 200, y: 180, z: 3200, r: 42 },
      { x: -260, y: 120, z: 4000, r: 42 },
      { x: 0, y: 100, z: 4700, r: 46 },
    ]),
    landRunway: 0,
    wind: { x: 9, z: -4, gust: 6 },
  },
];

/** A fresh copy of a mission, so replays never share ring state. */
export function freshMission(def) {
  const rings = makeRingCourse(
    def.rings.map((r) => ({ x: r.x, y: r.y, z: r.z, r: r.r })),
  );
  return { ...def, rings };
}
