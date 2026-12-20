// missions.js — one sortie, three different jobs: thread the rings on
// thermal lift, drop the cargo crate on the marked field, then land the
// courier on the strip with whatever fuel and hull you have left.
'use strict';

const RINGS = [
  { x: -650, y: 380, z: 1500, r: 62, done: false },
  { x: 800, y: 470, z: 2600, r: 58, done: false },
  { x: -1100, y: 560, z: 3800, r: 54, done: false },
];
const DROP_ZONE = { x: 500, z: 5000, r: 150 };
const SORTIE = [
  { id: 'rings', label: 'MISSION 1 · THREAD 3 RINGS ON THERMAL LIFT' },
  { id: 'drop', label: 'MISSION 2 · DROP THE CARGO ON THE ORANGE FIELD (F)' },
  { id: 'land', label: 'MISSION 3 · LAND ON THE STRIP — FUEL AND HULL COUNT' },
];

function newSortieState() {
  for (const ring of RINGS) ring.done = false;
  return {
    stage: 0, score: 0, ringsHit: 0, cargoDropped: false,
    dropError: null, landed: false, crashed: false, finished: false,
    message: '', messageUntil: 0, startedAt: performance.now(),
  };
}

function checkRingThreading(plane, sortie, now) {
  if (sortie.stage !== 0) return;
  for (const ring of RINGS) {
    if (ring.done) continue;
    const dz = Math.abs(plane.z - ring.z);
    const radial = Math.hypot(plane.x - ring.x, plane.alt - ring.y);
    if (dz < 26 && radial < ring.r) {
      ring.done = true;
      sortie.ringsHit += 1;
      const centred = 1 - radial / ring.r;
      sortie.score += 300 + Math.round(centred * 300);
      sortie.message = centred > 0.7 ? 'DEAD CENTRE +' + (300 + Math.round(centred * 300))
        : 'RING ' + sortie.ringsHit + ' OF 3 THREADED';
      sortie.messageUntil = now + 2600;
      if (sortie.ringsHit === 3) {
        sortie.stage = 1;
        sortie.message = 'ALL RINGS THREADED — CARGO FIELD AHEAD';
        sortie.messageUntil = now + 3400;
      }
    }
  }
}

function dropCargo(plane, sortie, now) {
  if (sortie.stage !== 1 || sortie.cargoDropped) return null;
  sortie.cargoDropped = true;
  const fallTime = Math.sqrt(Math.max(1, plane.alt) / 4.9);
  const drift = plane.speed * 0.55 * fallTime;
  const hitX = plane.x + Math.sin(plane.heading) * drift;
  const hitZ = plane.z + Math.cos(plane.heading) * drift;
  sortie.dropError = Math.round(Math.hypot(hitX - DROP_ZONE.x, hitZ - DROP_ZONE.z));
  const points = Math.max(0, 900 - sortie.dropError * 3);
  sortie.score += points;
  sortie.stage = 2;
  sortie.message = sortie.dropError < 60
    ? 'CARGO ON THE MARK +' + points
    : 'CARGO ' + sortie.dropError + ' M OFF +' + points;
  sortie.messageUntil = now + 3600;
  return { x: hitX, z: hitZ };
}

function judgeLanding(plane, sortie) {
  const onStrip = Math.abs(plane.x - WORLD.runway.x) < WORLD.runway.width
    && plane.z > -80 && plane.z < WORLD.runway.length;
  const gentle = plane.vSpeed > -4.5 && plane.speed < 46;
  if (onStrip && gentle) {
    sortie.landed = true;
    sortie.score += 800 + Math.round(plane.fuel * 6) + Math.round(plane.hull * 4);
  } else {
    sortie.crashed = true;
    sortie.score += onStrip ? 150 : 0;
  }
  sortie.finished = true;
}
