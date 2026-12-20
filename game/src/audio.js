// audio.js — the variometer sings in lift and groans in sink, the engine
// note follows the throttle. No audio files, two oscillators.
'use strict';

let audioCtx = null, varioOsc = null, varioGain = null, engineOsc = null, engineGain = null;

function startAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    varioOsc = audioCtx.createOscillator();
    varioGain = audioCtx.createGain();
    varioOsc.type = 'sine';
    varioGain.gain.value = 0;
    varioOsc.connect(varioGain).connect(audioCtx.destination);
    varioOsc.start();
    engineOsc = audioCtx.createOscillator();
    engineGain = audioCtx.createGain();
    engineOsc.type = 'sawtooth';
    engineGain.gain.value = 0;
    const muffle = audioCtx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 420;
    engineOsc.connect(muffle).connect(engineGain).connect(audioCtx.destination);
    engineOsc.start();
  } catch (err) { audioCtx = null; }
}

function updateAudio(plane, now) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  if (plane.vario > 0.4) {
    const beep = (now % Math.max(160, 620 - plane.vario * 55)) < 90;
    varioOsc.frequency.setTargetAtTime(620 + plane.vario * 70, t, 0.03);
    varioGain.gain.setTargetAtTime(beep ? 0.045 : 0.004, t, 0.02);
  } else if (plane.vario < -2.6) {
    varioOsc.frequency.setTargetAtTime(210, t, 0.05);
    varioGain.gain.setTargetAtTime(0.02, t, 0.05);
  } else {
    varioGain.gain.setTargetAtTime(0, t, 0.05);
  }
  engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 66, t, 0.06);
  engineGain.gain.setTargetAtTime(plane.fuel > 0 ? 0.012 + plane.throttle * 0.03 : 0, t, 0.08);
}
