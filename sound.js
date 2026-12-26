// Toute l'ambiance sonore est synthétisée en direct : aucun fichier audio à charger.
window.Sound = (() => {
  let ac, out, amb, wet, noise, on = true, timer;
  try { on = localStorage.getItem('cadeau-son') !== 'non'; } catch {}
  const level = { wind: 0, fire: 0, music: 0, magic: 0 }, bus = {};
  const rand = (a, b) => a + Math.random() * (b - a), C5 = 523.25, step = n => C5 * 2 ** (n / 12);

  const build = () => {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = on ? 1.7 : 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; out.connect(comp).connect(ac.destination);
    // Bruit de base, partagé par tous les frottements et souffles
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // Résonance d'une petite pièce
    const ir = ac.createBuffer(2, ac.sampleRate * 2.2, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
    const rev = ac.createConvolver(); rev.buffer = ir; wet = ac.createGain(); wet.gain.value = .22; wet.connect(rev).connect(out);
    amb = ac.createGain(); amb.gain.value = 1; amb.connect(out);
    for (const k in level) { bus[k] = ac.createGain(); bus[k].gain.value = 0; bus[k].connect(amb); }
    bus.music.connect(wet); bus.magic.connect(wet);
    // Vent : deux souffles filtrés qui montent et descendent lentement
    [[420, 1.6, .5, .11, 180], [900, 3.2, .16, .073, 420]].forEach(([f, q, v, speed, depth], i) => {
      const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), a = ac.createGain(), lg = ac.createOscillator(), ag = ac.createGain();
      s.buffer = noise; s.loop = true; s.playbackRate.value = .8 + i * .15; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v * .6;
      l.frequency.value = speed; a.gain.value = depth; l.connect(a).connect(b.frequency); lg.frequency.value = speed * 1.7; ag.gain.value = v * .4; lg.connect(ag).connect(g.gain);
      s.connect(b).connect(g).connect(bus.wind); [s, l, lg].forEach(n => n.start());
    });
    // Ronflement du feu
    { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = .5; b.type = 'lowpass'; b.frequency.value = 230; g.gain.value = .5; s.connect(b).connect(g).connect(bus.fire); s.start(); }
    timer = setInterval(tick, 120); apply();
  };
  const wake = () => { try { if (!ac) build(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch (e) { console.warn(e); } };
  const sleep = () => { ac?.suspend().catch(() => {}); };
  const live = () => ac && ac.state === 'running' && on;

  /* -- briques -- */
  const env = (g, t, v, a, len) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + len); };
  const osc = (type, f0, f1, v, len, { at = 0, a = .005, to = out, echo = false } = {}) => { if (!live()) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len); env(g, t, v, a, len); o.connect(g).connect(to); if (echo) g.connect(wet); o.start(t); o.stop(t + len + .02); };
  const air = (type, f0, f1, q, v, len, { at = 0, a = len * .3, to = out, echo = false } = {}) => { if (!live()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); env(g, t, v, a, len); s.connect(b).connect(g).connect(to); if (echo) g.connect(wet); s.start(t, Math.random() * 1.5); s.stop(t + len + .02); };
  const ting = (f, v = .3, at = 0, len = 1.6, to) => [[1, 1], [3.01, .22], [5.4, .07]].forEach(([k, a]) => osc('sine', f * k, f * k, v * a * .55, len / k ** .5, { at, echo: !to, to: to || out }));

  /* -- effets -- */
  const fx = {
    rustle(v = 1) { for (let i = 0; i < 7; i++) air('highpass', rand(2200, 5200), rand(2500, 6500), .8, rand(.05, .13) * v, rand(.03, .09), { at: i * .045 + rand(0, .03), a: .004 }); },
    knock(v = 1) { [0, .11, .2].forEach((at, i) => osc('sine', 210 - i * 18, 95, (.2 - i * .04) * v, .1, { at })); fx.rustle(.45 * v); },
    rub(k) { air('bandpass', 1500 + k * 1500, 2100 + k * 1700, 1.4, .16 + k * .1, .13, { a: .03 }); },
    creak(k) { osc('sawtooth', 95 + k * 70, 120 + k * 95, .06, .09); air('bandpass', 620 + k * 300, 760 + k * 340, 3, .5, .12, { a: .02 }); },
    untie() { air('bandpass', 900, 5200, 1.1, .3, .6, { echo: true }); osc('sine', 330, 1050, .09, .5, { a: .1, echo: true }); air('highpass', 2400, 1200, .7, .1, .5, { at: .65 }); [0, 4, 7].forEach((n, i) => ting(step(n), .22, .3 + i * .1)); },
    open() {
      air('bandpass', 300, 4200, .9, .4, .5, { a: .38, echo: true }); osc('sine', 130, 40, .6, .5, { at: .1 }); osc('triangle', 520, 1250, .2, .09, { at: .09, echo: true });
      [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 28].forEach((n, i) => ting(step(n), .2 - i * .008, .16 + i * .055, 1.9)); fx.sparkle(16, .6);
      [-24, -12, -8, -5, 0].forEach(n => osc('triangle', step(n), step(n), .06, 3.4, { at: .15, a: .5, echo: true }));
    },
    sparkle(n = 10, span = .8) { for (let i = 0; i < n; i++) ting(step(24 + [0, 2, 4, 7, 9][Math.random() * 5 | 0] + (Math.random() < .4 ? 12 : 0)), rand(.025, .07), .2 + rand(0, span * 2), .7); },
    fly() { air('bandpass', rand(500, 700), rand(1700, 2400), 1.5, .13, .6, { a: .3 }); },
    thud(v = 1) { osc('sine', 150, 50, .34 * v, .2); air('lowpass', 500, 160, .7, .18 * v, .12, { a: .004 }); },
    poof() { air('lowpass', 1300, 260, .7, .45, .34, { a: .02 }); osc('sine', 120, 62, .2, .2); },
    ignite() { fx.thud(.8); air('bandpass', 240, 1100, .7, .55, .75, { a: .22 }); for (let i = 0; i < 9; i++) crackle(rand(.3, 1.2)); },
    chime() { [1, 1.52, 2.27, 3.1].forEach((k, i) => osc('sine', 1240 * k, 1240 * k, .06 / (i + 1), 1.5, { echo: true })); },
    leaves() { fx.thud(.6); for (let i = 0; i < 6; i++) air('bandpass', rand(2600, 4800), rand(1800, 3000), 1.6, rand(.05, .11), rand(.06, .14), { at: i * .06, a: .02 }); },
    click() { air('highpass', 3200, 2600, 1, .3, .025, { a: .001 }); osc('square', 1500, 700, .05, .025); },
    bells(n = 4) { for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const f = [4150, 5230, 6170, 7480][k] * rand(.985, 1.015); osc('sine', f, f, .03, .16, { at: i * .15 + rand(0, .015), a: .002, echo: true }); } },
    card() { air('bandpass', 500, 5200, 1.2, .24, 1, { a: .75, echo: true }); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => ting(step(n), .2, .95 + i * .085, 2.4)); [-12, -5, 0, 4].forEach(n => osc('triangle', step(n), step(n), .07, 3.6, { at: 1, a: .35, echo: true })); fx.sparkle(14, .7); },
    slide() { air('bandpass', 1900, 3600, 1.5, .1, .2); ting(step(7), .14, .05); },
    boing() { osc('sine', 260, 620, .22, .16, { a: .01 }); fx.rustle(.8); },
    meow() { if (!live()) return; const t = ac.currentTime, o = ac.createOscillator(), q = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(780, t + .14); o.frequency.linearRampToValueAtTime(430, t + .5); q.type = 'bandpass'; q.Q.value = 3; q.frequency.setValueAtTime(900, t); q.frequency.linearRampToValueAtTime(1900, t + .16); q.frequency.linearRampToValueAtTime(800, t + .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.24, t + .07); g.gain.linearRampToValueAtTime(0, t + .52); o.connect(q).connect(g).connect(out); g.connect(wet); o.start(t); o.stop(t + .55); },
    purr() { for (let i = 0; i < 34; i++) air('lowpass', 420, 210, 1, (i % 17 < 9 ? .3 : .2) * Math.sin((i + 1) / 35 * Math.PI), .045, { at: .55 + i * .046, a: .012 }); }
  };
  // Bruit de chaque objet quand il touche le sol, puis quand on le touche du doigt
  const LAND = { rug: 'poof', sofa: 'poof', cushions: 'poof', fire: 'ignite', mirror: 'chime', plant: 'leaves', lamp: 'click', pouf: 'poof', tree: 'bells', presents: 'rustle', garland: 'sparkle' };
  const land = n => { if (n === 'tree' || n === 'lamp' || n === 'presents') fx.thud(.8); fx[LAND[n]]?.(); };

  /* -- ambiance continue -- */
  const crackle = (at = 0) => { const v = Math.random() ** 3; air('bandpass', rand(1400, 5200), rand(900, 2600), 1.2, .1 + v * .5, rand(.008, .035), { at, a: .001, to: bus.fire }); };
  // « Douce nuit » (F. X. Gruber, 1818) en boîte à musique : [note, durée en croches]
  const SONG = [[7, 1.5], [9, .5], [7, 1], [4, 3], [7, 1.5], [9, .5], [7, 1], [4, 3], [14, 2], [14, 1], [11, 3], [12, 2], [12, 1], [7, 3], [9, 2], [9, 1], [12, 1.5], [11, .5], [9, 1], [7, 1.5], [9, .5], [7, 1], [4, 3], [9, 2], [9, 1], [12, 1.5], [11, .5], [9, 1], [7, 1.5], [9, .5], [7, 1], [4, 3], [14, 2], [14, 1], [17, 1.5], [14, .5], [11, 1], [12, 3], [16, 3], [12, 1], [7, 1], [4, 1], [7, 1.5], [5, .5], [2, 1], [0, 6], [null, 6]];
  const CHORDS = [[0, 4, 7], [0, 4, 7], [-5, 2, 5], [0, 4, 7], [5, 9, 12], [0, 4, 7], [5, 9, 12], [0, 4, 7], [-5, 2, 5], [0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]];
  const Q = .43; let ni = 0, tn = 0, bar = 0, tb = 0, playing = false;
  const music = () => {
    const now = ac.currentTime;
    if (!playing) { playing = true; ni = bar = 0; tn = tb = now + 2.6; }
    while (tn < now + .5) { const [n, d] = SONG[ni]; if (n !== null) ting(step(n + 12), .2, tn - now, 1.9, bus.music); tn += d * Q; ni = (ni + 1) % SONG.length; }
    while (tb < now + .5) { CHORDS[bar % 13].forEach((n, i) => { ting(step(n - 12), .1, tb - now + i * Q, 1.6, bus.music); ting(step(n - 12), .07, tb - now + (i + 3) * Q, 1.6, bus.music); osc('triangle', step(n - 12), step(n - 12), .03, 6 * Q + .6, { at: tb - now, a: .7, to: bus.music }); }); tb += 6 * Q; bar++; }
  };
  const tick = () => {
    if (!live()) return;
    if (level.fire > .05 && Math.random() < .75 * Math.min(1.3, level.fire)) for (let i = 0; i < rand(1, 3); i++) crackle(rand(0, .12));
    if (level.magic > .05 && Math.random() < .07) ting(step(24 + [0, 4, 7, 9, 12][Math.random() * 5 | 0]), rand(.08, .16), 0, 1.8, bus.magic);
    if (level.music > .05) music(); else playing = false;
  };
  const MAX = { wind: .34, fire: .3, music: .75, magic: .5 }, SLOW = { wind: .8, fire: .5, music: .7, magic: .8 };
  const apply = k => { if (!ac) return; (k ? [k] : Object.keys(level)).forEach(k => bus[k].gain.setTargetAtTime(level[k] * MAX[k], ac.currentTime, SLOW[k])); };
  const mix = o => { for (const k in o) if (Math.abs(o[k] - level[k]) > .02 || (!o[k] && level[k])) { level[k] = o[k]; apply(k); } };
  const toggle = () => { on = !on; try { localStorage.setItem('cadeau-son', on ? 'oui' : 'non'); } catch {} wake(); out?.gain.setTargetAtTime(on ? 1.7 : 0, ac.currentTime, .06); if (on) setTimeout(() => ting(step(4), .25), 90); return on; };
  return { wake, sleep, ting, fx, land, mix, toggle, isOn: () => on };
})();
