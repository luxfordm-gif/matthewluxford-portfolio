// Cargo Run: every sound is made here, no files.
export function createAudio() {
  let ac, out, noise, engine, falls, muted = false, birdAt = 0;
  try { muted = localStorage.getItem('playground:muted') === '1'; } catch (e) { /* private mode */ }

  function start() {
    if (ac) { ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.8;
    out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const f = ac.createBiquadFilter(), g = ac.createGain(), a = ac.createOscillator(), b = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 260;
    a.type = 'sawtooth'; b.type = 'square';
    g.gain.value = 0.05;
    lfo.frequency.value = 17; lg.gain.value = 0.018;
    lfo.connect(lg).connect(g.gain);
    a.connect(f); b.connect(f); f.connect(g).connect(out);
    a.start(); b.start(); lfo.start();
    engine = { a, b, f, g, lfo };

    const src = ac.createBufferSource(), ff = ac.createBiquadFilter();
    falls = ac.createGain();
    src.buffer = noise; src.loop = true;
    ff.type = 'lowpass'; ff.frequency.value = 900;
    falls.gain.value = 0;
    src.connect(ff).connect(falls).connect(out);
    src.start();
  }

  function burst(dur, type, freq, q, vol, sweep, when = 0) {
    const t = ac.currentTime + when, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random(), dur + 0.05);
  }
  function tone(type, from, to, dur, vol, when = 0) {
    const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  const sounds = {
    splash: (p = 0.5) => { burst(0.5, 'bandpass', 1400, 0.7, 0.25 + p * 0.3, 400); burst(0.3, 'highpass', 3000, 0.5, 0.12, null, 0.05); },
    crate: () => { tone('triangle', 190, 60, 0.22, 0.4); burst(0.12, 'bandpass', 900, 2, 0.4); burst(0.1, 'bandpass', 600, 2, 0.25, null, 0.2); },
    thud: () => tone('sine', 120, 45, 0.18, 0.4),
    creak: (bad) => { tone('sawtooth', bad ? 150 : 230, bad ? 90 : 170, bad ? 0.5 : 0.25, bad ? 0.09 : 0.04); if (bad) burst(0.08, 'bandpass', 1800, 6, 0.4, null, 0.3); },
    horn: () => { for (const f of [311, 392]) { tone('square', f, f * 0.99, 0.16, 0.08); tone('square', f, f * 0.99, 0.3, 0.08, 0.2); } },
    winch: () => { for (let i = 0; i < 22; i++) burst(0.035, 'bandpass', 2200, 5, 0.3, null, i * 0.08); },
    fell: () => { burst(0.3, 'bandpass', 500, 3, 0.5); tone('sine', 700, 90, 0.9, 0.18, 0.1); burst(0.8, 'lowpass', 900, 0.5, 0.45, 150, 1); },
    tipped: () => { tone('sine', 130, 40, 0.3, 0.5); burst(0.35, 'bandpass', 700, 1, 0.45, 250, 0.08); },
    flooded: () => { for (let i = 0; i < 6; i++) tone('sine', 260 - i * 25, 420 - i * 30, 0.09, 0.14, i * 0.11); },
    section: () => { tone('sine', 660, 660, 0.14, 0.12); tone('sine', 880, 880, 0.24, 0.12, 0.12); },
    finish: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.45, 0.18, i * 0.14)),
  };

  return {
    start,
    play(name, arg) { if (ac && !muted && sounds[name]) sounds[name](arg); },
    drive(speed, throttle, s, playing) {
      if (!ac) return;
      const t = ac.currentTime, rev = Math.abs(speed) / 9, push = Math.abs(throttle);
      const f = 38 + rev * 62 + push * 18;
      engine.a.frequency.setTargetAtTime(f, t, 0.08);
      engine.b.frequency.setTargetAtTime(f * 0.502, t, 0.08);
      engine.f.frequency.setTargetAtTime(220 + push * 420 + rev * 300, t, 0.1);
      engine.lfo.frequency.setTargetAtTime(12 + rev * 22, t, 0.1);
      engine.g.gain.setTargetAtTime(playing ? 0.045 + push * 0.035 : 0, t, 0.15);
      falls.gain.setTargetAtTime(playing ? Math.max(0, (s - 290) / 45) * 0.22 : 0, t, 0.3);
      if (playing && !muted && t > birdAt) {
        birdAt = t + 2 + Math.random() * 5;
        const n = 2 + (Math.random() * 3) | 0, base = 1800 + Math.random() * 1600;
        for (let i = 0; i < n; i++) tone('sine', base, base * (1.15 + Math.random() * 0.3), 0.09, 0.035, i * 0.13);
      }
    },
    hush() { if (ac) ac.suspend(); },
    close() { if (ac) ac.close(); ac = null; },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      if (out) out.gain.value = muted ? 0 : 0.8;
      try { localStorage.setItem('playground:muted', muted ? '1' : '0'); } catch (e) { /* private mode */ }
      return muted;
    },
  };
}
