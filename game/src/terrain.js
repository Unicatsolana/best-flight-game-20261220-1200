// terrain.js — the valley the courier flies over: analytic hills, a river
// bend, one runway strip, and the thermals that rise off sunlit fields.
'use strict';

const WORLD = {
  runway: { x: 0, z: 0, heading: 0, length: 900, width: 46 },
  thermals: [
    { x: -650, z: 1500, radius: 190, strength: 7.5 },
    { x: 800, z: 2600, radius: 230, strength: 9.0 },
    { x: -1100, z: 3800, radius: 260, strength: 10.5 },
    { x: 500, z: 5000, radius: 240, strength: 9.5 },
    { x: -300, z: 6300, radius: 300, strength: 12.0 },
  ],
  clouds: [],
};
for (let i = 0; i < 46; i++) {
  const a = i * 2.399963; // golden-angle scatter, same sky every flight
  WORLD.clouds.push({
    x: Math.cos(a) * (900 + (i % 7) * 620),
    z: 600 + ((i * 1733) % 7200),
    y: 620 + (i % 5) * 130,
    s: 90 + (i % 4) * 55,
  });
}

function terrainHeight(x, z) {
  const ridge = Math.max(0, Math.abs(x) - 1500) * 0.16;
  const hills =
    55 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0011) +
    34 * Math.sin((x + z) * 0.0028) +
    16 * Math.sin(x * 0.007) * Math.sin(z * 0.005);
  const valleyFloor = Math.min(1, Math.abs(x) / 1400);
  let h = hills * (0.25 + valleyFloor) + ridge * ridge * 0.0016 + ridge;
  const nearRunway = Math.hypot(x, z - 450);
  if (nearRunway < 900) h *= Math.max(0, (nearRunway - 260) / 640);
  return h;
}

function terrainColor(h, slope, x, z) {
  const riverX = 620 * Math.sin(z * 0.00045 + 0.6) - 350;
  if (Math.abs(x - riverX) < 55 && h < 46) return '#2e7fa8';
  if (h > 330) return slope > 0.55 ? '#8d97a3' : '#dfe7ee';
  if (h > 210) return '#7d8f6a';
  if (h > 120) return '#5d8a4c';
  const field = Math.sin(x * 0.004) * Math.sin(z * 0.0031);
  if (field > 0.45) return '#c9a94e'; // ripe wheat catching the sun
  if (field < -0.5) return '#4a7a3e';
  return '#679c50';
}

function thermalLiftAt(x, z, alt) {
  let lift = 0;
  for (const t of WORLD.thermals) {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < t.radius && alt < 1150) {
      const core = 1 - d / t.radius;
      lift = Math.max(lift, t.strength * core * core);
    }
  }
  return lift;
}

function sinkBetweenThermals(x, z) {
  // The air between thermals goes down. That is the whole game.
  return 1.05 + 0.7 * Math.sin(x * 0.0011 + z * 0.0007);
}
