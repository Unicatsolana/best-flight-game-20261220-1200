// main.js — chase camera over the valley. The world is projected from the
// courier's own frame, so banking rolls the horizon and the rings, the
// thermal columns and the strip all sit where the pilot sees them.
'use strict';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
let plane = newCourier();
let sortie = newSortieState();
let cargo = null;
let lastFrame = performance.now();

function project(x, y, z) {
  const dx = x - plane.x, dz = z - plane.z;
  const sin = Math.sin(-plane.heading), cos = Math.cos(-plane.heading);
  const right = dx * cos - dz * sin;
  const forward = dx * sin + dz * cos;
  if (forward < 12) return null;
  const focal = 760;
  const horizon = H * 0.46 + plane.pitch * 190;
  return {
    x: W / 2 + (right / forward) * focal,
    y: horizon + ((plane.alt + 16 - y) / forward) * focal,
    scale: focal / forward,
    forward,
  };
}

function drawSky(now) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#2a6db0');
  sky.addColorStop(0.55, '#7db8dd');
  sky.addColorStop(1, '#dceef5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const groundHaze = ctx.createLinearGradient(0, H * 0.44, 0, H);
  groundHaze.addColorStop(0, '#a8c8b8');
  groundHaze.addColorStop(0.4, '#6f9e5e');
  groundHaze.addColorStop(1, '#4a7a3e');
  ctx.fillStyle = groundHaze;
  ctx.fillRect(0, H * 0.44, W, H * 0.56);
  const sunX = W * 0.8 - Math.sin(plane.heading) * 240;
  const glow = ctx.createRadialGradient(sunX, 96, 8, sunX, 96, 190);
  glow.addColorStop(0, 'rgba(255,244,190,.95)');
  glow.addColorStop(0.25, 'rgba(255,226,140,.55)');
  glow.addColorStop(1, 'rgba(255,226,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, -110, 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, 96, 34, 0, Math.PI * 2); ctx.fill();
  // far ridge line, snow on the high teeth
  ctx.fillStyle = '#5d7f9c';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.47);
  for (let x = 0; x <= W; x += 64) {
    const peak = 60 + 74 * Math.abs(Math.sin(x * 0.006 + plane.heading * 2.2));
    ctx.lineTo(x, H * 0.47 - peak);
  }
  ctx.lineTo(W, H * 0.47);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(240,247,250,.9)';
  for (let x = 32; x <= W; x += 128) {
    const peak = 60 + 74 * Math.abs(Math.sin(x * 0.006 + plane.heading * 2.2));
    if (peak > 104) {
      ctx.beginPath();
      ctx.moveTo(x - 17, H * 0.47 - peak + 24);
      ctx.lineTo(x, H * 0.47 - peak);
      ctx.lineTo(x + 17, H * 0.47 - peak + 24);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawTerrain() {
  const rows = [];
  for (let i = 0; i < 30; i++) rows.push(34 * Math.pow(1.2, i));
  const cols = [];
  for (let c = -17; c <= 17; c++) cols.push(c);
  const sin = Math.sin(plane.heading), cos = Math.cos(plane.heading);
  const pointAt = (forward, side) => {
    const wx = plane.x + sin * forward + cos * side;
    const wz = plane.z + cos * forward - sin * side;
    const h = terrainHeight(wx, wz);
    return { p: project(wx, h, wz), h, wx, wz };
  };
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols.length - 1; c++) {
      const spreadA = rows[r] * 1.3, spreadB = rows[r + 1] * 1.3;
      const a = pointAt(rows[r], cols[c] / 17 * spreadA);
      const b = pointAt(rows[r], cols[c + 1] / 17 * spreadA);
      const d = pointAt(rows[r + 1], cols[c] / 17 * spreadB);
      const e = pointAt(rows[r + 1], cols[c + 1] / 17 * spreadB);
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const slope = Math.abs(e.h - a.h) / Math.max(1, rows[r + 1] - rows[r]);
      ctx.fillStyle = terrainColor((a.h + e.h) / 2, slope, (a.wx + e.wx) / 2, (a.wz + e.wz) / 2);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(e.p.x, e.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawRunwayAndDropZone(now) {
  const rw = WORLD.runway;
  const corners = [
    project(rw.x - rw.width, 2, -60), project(rw.x + rw.width, 2, -60),
    project(rw.x + rw.width, 2, rw.length), project(rw.x - rw.width, 2, rw.length),
  ];
  if (corners.every(Boolean)) {
    ctx.fillStyle = '#33393f';
    ctx.beginPath();
    corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 3; ctx.stroke();
    for (let z = 40; z < rw.length; z += 110) {
      const a = project(rw.x, 3, z), b = project(rw.x, 3, z + 55);
      if (a && b) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, a.scale * 4);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    for (let i = 0; i < 6; i++) {
      const p = project(rw.x - rw.width - 14, 6, i * 170);
      if (p) {
        ctx.fillStyle = i % 2 ? '#57d977' : '#ffb02e';
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.scale * 3), 0, Math.PI * 2); ctx.fill();
      }
    }
    const label = project(rw.x, 30, 450);
    if (label && label.forward < 2600) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + Math.max(13, label.scale * 30) + 'px Verdana';
      ctx.textAlign = 'center';
      ctx.fillText('COURIER STRIP 09', label.x, label.y);
    }
  }
  const dz = project(DROP_ZONE.x, 4, DROP_ZONE.z);
  if (dz && dz.forward < 4200) {
    ctx.strokeStyle = '#e8641e';
    ctx.lineWidth = Math.max(2, dz.scale * 7);
    ctx.beginPath();
    ctx.ellipse(dz.x, dz.y, DROP_ZONE.r * dz.scale, DROP_ZONE.r * dz.scale * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8641e';
    ctx.font = 'bold ' + Math.max(13, dz.scale * 34) + 'px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText('CARGO DROP', dz.x, dz.y - DROP_ZONE.r * dz.scale * 0.42);
  }
}

function drawThermals(now) {
  for (const t of WORLD.thermals) {
    const base = project(t.x, terrainHeight(t.x, t.z), t.z);
    if (!base || base.forward > 5200) continue;
    for (let i = 0; i < 7; i++) {
      const y = 60 + i * 130 + ((now * 0.05 + i * 47) % 90);
      const p = project(t.x, y, t.z);
      if (!p) continue;
      ctx.strokeStyle = 'rgba(120,240,170,' + (0.34 - i * 0.035) + ')';
      ctx.lineWidth = Math.max(1.5, p.scale * 5);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, t.radius * p.scale * (0.55 + i * 0.07),
        t.radius * p.scale * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // birds circling the core mark the lift before the vario does
    for (let b = 0; b < 5; b++) {
      const a = now * 0.0009 + b * 1.256;
      const bx = t.x + Math.cos(a) * t.radius * 0.45;
      const bz = t.z + Math.sin(a) * t.radius * 0.45;
      const p = project(bx, 480 + b * 55 + Math.sin(now * 0.002 + b) * 12, bz);
      if (!p || p.scale < 0.05) continue;
      const s = Math.min(30, Math.max(4, p.scale * 26));
      ctx.strokeStyle = '#20303c';
      ctx.lineWidth = Math.max(1.5, s * 0.16);
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y);
      ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.55, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.55, p.x + s, p.y);
      ctx.stroke();
    }
    const label = project(t.x, 1010, t.z);
    if (label && label.forward < 3600) {
      ctx.fillStyle = 'rgba(20,90,50,.92)';
      ctx.font = 'bold ' + Math.max(13, label.scale * 36) + 'px Verdana';
      ctx.textAlign = 'center';
      ctx.fillText('THERMAL +' + t.strength.toFixed(0) + ' M/S', label.x, label.y);
    }
  }
}

function drawRings(now) {
  for (const ring of RINGS) {
    const p = project(ring.x, ring.y, ring.z);
    if (!p || p.forward > 4600) continue;
    const pulse = 1 + Math.sin(now * 0.005) * 0.03;
    ctx.strokeStyle = ring.done ? '#57d977' : '#ffb02e';
    ctx.lineWidth = Math.max(3, p.scale * 11);
    ctx.beginPath();
    ctx.arc(p.x, p.y, ring.r * p.scale * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = Math.max(1.5, p.scale * 3.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, ring.r * p.scale * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    if (!ring.done && p.forward < 3000) {
      ctx.fillStyle = '#7a4a00';
      ctx.font = 'bold ' + Math.max(13, p.scale * 34) + 'px Verdana';
      ctx.textAlign = 'center';
      ctx.fillText('RING ' + (RINGS.indexOf(ring) + 1), p.x, p.y - ring.r * p.scale - 12);
    }
  }
}

function drawClouds() {
  for (const cloud of WORLD.clouds) {
    const p = project(cloud.x, cloud.y, cloud.z);
    if (!p || p.forward > 6500 || p.forward < 750 || p.scale > 1.05) continue;
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * cloud.s * p.scale * 0.55;
      const oy = Math.sin(i * 2.1) * cloud.s * p.scale * 0.14;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, cloud.s * p.scale * 0.62,
        cloud.s * p.scale * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCargo(now) {
  if (!cargo) return;
  const p = project(cargo.x, cargo.y, cargo.z);
  if (!p) return;
  const s = Math.max(5, p.scale * 22);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x - s, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
  ctx.moveTo(p.x + s, p.y - s * 1.5); ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.fillStyle = '#e8641e';
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 1.5, s, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(p.x - s * 0.45, p.y, s * 0.9, s * 0.9);
}

function drawTitle() {
  ctx.fillStyle = 'rgba(8,20,32,.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 76px Verdana';
  ctx.fillText('THERMAL COURIER', W / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 25px Verdana';
  ctx.fillText('Ride rising thermals for free altitude. Burn fuel only to escape the sink.', W / 2, 240);
  ctx.font = '21px Verdana';
  ctx.fillStyle = '#cfe3ee';
  const lines = [
    'One sortie, three jobs: thread 3 rings, drop the cargo, land on the strip.',
    'The air between thermals sinks. Birds circling mark the lift.',
    '',
    'A / D or drag mouse — bank and turn      W / S — throttle',
    'Arrow Up / Down — pitch      F — drop cargo      R — new sortie',
    '',
    'Press any key to fly',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 318 + i * 38));
}

function drawDebrief() {
  ctx.fillStyle = 'rgba(8,20,32,.68)';
  ctx.fillRect(W / 2 - 340, 150, 680, 380);
  ctx.strokeStyle = sortie.landed ? '#57d977' : '#e8452c';
  ctx.lineWidth = 4;
  ctx.strokeRect(W / 2 - 340, 150, 680, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 46px Verdana';
  ctx.fillText(sortie.landed ? 'SORTIE COMPLETE' : 'COURIER DOWN', W / 2, 230);
  ctx.font = 'bold 24px Verdana';
  ctx.fillStyle = '#cfe3ee';
  const rows = [
    'Rings threaded: ' + sortie.ringsHit + ' of 3',
    'Cargo error: ' + (sortie.dropError === null ? 'never dropped' : sortie.dropError + ' m'),
    'Fuel left: ' + Math.round(plane.fuel) + '%    Hull: ' + Math.round(plane.hull) + '%',
    sortie.landed ? 'Landing: on the strip, gentle' : 'Landing: rough — hull paid for it',
  ];
  rows.forEach((row, i) => ctx.fillText(row, W / 2, 300 + i * 44));
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 40px Verdana';
  ctx.fillText(sortie.score + ' PTS', W / 2, 492);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px Verdana';
  ctx.fillText('Press R to fly the sortie again', W / 2, 516);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  pollInput();
  if (input.restartQueued) {
    input.restartQueued = false;
    plane = newCourier();
    sortie = newSortieState();
    cargo = null;
  }
  if (input.started && !sortie.finished && !shot) {
    startAudio();
    const hit = stepCourier(plane, input, dt);
    checkRingThreading(plane, sortie, now);
    if (input.dropQueued) {
      input.dropQueued = false;
      const hitPoint = dropCargo(plane, sortie, now);
      if (hitPoint) cargo = { x: plane.x, y: plane.alt - 8, z: plane.z, vy: 0 };
    }
    if (hit === 'ground') judgeLanding(plane, sortie);
    if (plane.hull <= 0) { sortie.crashed = true; sortie.finished = true; }
  }
  if (cargo && cargo.y > terrainHeight(cargo.x, cargo.z) + 4) {
    cargo.vy = Math.min(16, cargo.vy + dt * 9);
    cargo.y -= cargo.vy * dt;
    cargo.x += Math.sin(plane.heading) * plane.speed * 0.3 * dt;
    cargo.z += Math.cos(plane.heading) * plane.speed * 0.3 * dt;
  }
  updateAudio(plane, now);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-plane.bank * 0.38);
  ctx.translate(-W / 2, -H / 2);
  drawSky(now);
  drawTerrain();
  drawRunwayAndDropZone(now);
  drawThermals(now);
  drawRings(now);
  drawClouds();
  drawCargo(now);
  ctx.restore();

  drawCourier(ctx, W / 2, H * 0.66, plane, now);
  drawHud(ctx, W, H, plane, sortie, now);
  drawMinimap(ctx, W, H, plane, sortie);
  if (!input.started) drawTitle();
  if (sortie.finished) drawDebrief();
  requestAnimationFrame(frame);
}

// Screenshot poses: the same game, parked at four moments of the sortie so
// the cover sheet shows rings, thermal lift, cargo and the strip landing.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  input.started = true;
  if (shot === '1') {
    Object.assign(plane, { x: -590, z: 880, alt: 408, heading: -0.06, bank: -0.34, pitch: 0.08, speed: 41, throttle: 0.28, fuel: 86, hull: 100, vario: 4.6, lift: 6.2 });
    sortie.score = 0;
    sortie.message = 'THERMAL LIFT +6.2 M/S — ENGINE IDLE, ALTITUDE FREE';
    sortie.messageUntil = performance.now() + 60000;
  } else if (shot === '2') {
    Object.assign(plane, { x: 745, z: 1880, alt: 540, heading: 0.07, bank: 0.42, pitch: 0.12, speed: 44, throttle: 0.18, fuel: 74, hull: 96, vario: 5.8, lift: 7.4 });
    RINGS[0].done = true; sortie.ringsHit = 1; sortie.score = 540;
    sortie.message = 'RING 1 THREADED — BANK INTO THE NEXT THERMAL';
    sortie.messageUntil = performance.now() + 60000;
  } else if (shot === '3') {
    Object.assign(plane, { x: 405, z: 4020, alt: 505, heading: 0.1, bank: 0.12, pitch: 0.02, speed: 39, throttle: 0.4, fuel: 52, hull: 92, vario: 1.8, lift: 3.1 });
    RINGS.forEach((r) => { r.done = true; });
    sortie.stage = 1; sortie.ringsHit = 3; sortie.score = 1710;
    cargo = { x: 462, y: 392, z: 4720, vy: 12 };
    sortie.message = 'CARGO AWAY — PARACHUTE OVER THE ORANGE FIELD';
    sortie.messageUntil = performance.now() + 60000;
  } else if (shot === '4') {
    Object.assign(plane, { x: 6, z: -620, alt: 120, heading: 0.01, bank: 0.03, pitch: -0.1, speed: 33, throttle: 0.22, fuel: 38, hull: 92, vario: -1.4, lift: 0 });
    RINGS.forEach((r) => { r.done = true; });
    sortie.stage = 2; sortie.ringsHit = 3; sortie.score = 2480; sortie.dropError = 34;
    sortie.message = 'FINAL APPROACH — STRIP AHEAD, FUEL 38% IN RESERVE';
    sortie.messageUntil = performance.now() + 60000;
  }
}
requestAnimationFrame(frame);
