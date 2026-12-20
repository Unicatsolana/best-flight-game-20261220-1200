// aircraft.js — a motor-glider courier. The engine is weak and thirsty on
// purpose: throttle buys escape from sink, thermals buy altitude for free.
'use strict';

function newCourier() {
  return {
    x: 0, z: -1400, alt: 330, heading: 0, bank: 0, pitch: 0,
    speed: 38, vSpeed: 0, throttle: 0.45, fuel: 100, hull: 100,
    vario: 0, lift: 0, stalled: false, gearDown: true,
  };
}

function stepCourier(plane, input, dt) {
  const turnInput = input.turn + input.mouseTurn;
  plane.bank += (turnInput * 0.85 - plane.bank) * Math.min(1, dt * 3.2);
  plane.heading += Math.sin(plane.bank) * dt * (30 / Math.max(18, plane.speed)) * 1.9;

  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
  if (input.throttleDown) plane.throttle = Math.max(0, plane.throttle - dt * 0.55);
  const pitchTarget = input.pitch * 0.42 + input.mousePitch * 0.3;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 2.6);

  const engineOn = plane.fuel > 0;
  const thrust = engineOn ? plane.throttle * 19 : 0;
  if (engineOn) plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.5);
  const drag = 0.0062 * plane.speed * plane.speed * (1 + Math.abs(plane.bank) * 0.7);
  plane.speed += (thrust - drag - Math.sin(plane.pitch) * 26) * dt;
  plane.speed = Math.max(9, Math.min(88, plane.speed));
  plane.stalled = plane.speed < 21;

  plane.lift = thermalLiftAt(plane.x, plane.z, plane.alt);
  const sink = sinkBetweenThermals(plane.x, plane.z);
  const glideSink = 0.75 + Math.max(0, 30 - plane.speed) * 0.16
    + Math.abs(plane.bank) * 1.5 + (plane.stalled ? 6.5 : 0);
  const climbFromPitch = Math.sin(plane.pitch) * plane.speed * 0.8;
  plane.vSpeed = plane.lift - sink - glideSink + climbFromPitch
    + (engineOn ? plane.throttle * 3.4 : 0);
  plane.vario += (plane.vSpeed - plane.vario) * Math.min(1, dt * 2.2);

  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.alt += plane.vSpeed * dt;
  if (plane.alt > 1400) plane.alt = 1400;

  const ground = terrainHeight(plane.x, plane.z);
  if (plane.alt <= ground + 2) {
    plane.alt = ground + 2;
    return 'ground';
  }
  return null;
}

function scrapeHull(plane, amount) {
  plane.hull = Math.max(0, plane.hull - amount);
  return plane.hull <= 0;
}
