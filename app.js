{
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get: () => { try { return localStorage.getItem('cadeau-code') } catch { return null } }, set: v => { try { localStorage.setItem('cadeau-code', v) } catch {} }, del: () => { try { localStorage.removeItem('cadeau-code') } catch {} } };

/* ---------- La carte est chiffrée : sans le code, cette page ne contient rien d'utilisable ---------- */
const SEALED = {"salt":"zsC0lyRkuxWkH6Hm4IHZSg==","iv":"clc7vC5MxKzGo+As","ct":"l0KHCXnq3ozUn8Rj4rKfoX83ZDPc8H2zbEPdtHQJlKyh1lYols1Bc3S2LDGWhfCnBBc30bRXUXBPra50oErYs2LitR7CxAAQoE57VPFuaW5rbN6wA0opNmKmnEo/t3wwZAVTrch7xB2K/0oL1iDSEVHPs7sFwAzcO5oMIiQEyG4="};
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const tidy = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/).filter(Boolean).join('-');
async function unseal(code) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SEALED.salt), iterations: 2e6 }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(SEALED.iv) }, key, bytes(SEALED.ct))));
}
let data = null;

/* ---------- Son (voir sound.js) ---------- */
const { wake, ting, fx } = Sound;
const E5 = 659.25, G5 = 783.99, C5 = 523.25, D5 = 587.33;
const TUNE = [E5, E5, E5, E5, E5, E5, E5, G5, C5, D5, E5], BEATS = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11.5, 12];

/* ---------- Écrans ---------- */
const PANELS = ['intro', 'wish', 'gate', 'back', 'pull', 'reveal', 'dock'];
const show = (...ids) => PANELS.forEach(p => $(p).classList.toggle('off', !ids.includes(p)));
const say = t => $('live').textContent = t;
let lastFocus;
const openSheet = () => { lastFocus = document.activeElement; $('sheet').classList.remove('off'); $('card').scrollTop = 0; $('close').focus({ preventScroll: true }); fx.slide(); };
let onClose = () => {};
const closeSheet = () => { $('sheet').classList.add('off'); lastFocus?.focus?.({ preventScroll: true }); onClose(); };

function barcode(n) { // EAN-13
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const inv = s => s.replace(/./g, c => 1 - c), R = d => inv(L[d]), G = d => [...R(d)].reverse().join('');
  const bits = '101' + [...n.slice(1, 7)].map((d, i) => P[n[0]][i] === 'L' ? L[d] : G(d)).join('') + '01010' + [...n.slice(7)].map(R).join('') + '101';
  let h = '<rect width="117" height="60" fill="#fff"/>';
  for (let i = 0; i < 95; i++) if (bits[i] === '1') { let w = 1; while (bits[i + w] === '1') w++; h += `<rect x="${12 + i}" y="2" width="${w}" height="${i < 3 || i > 91 || (i > 44 && i < 50) ? 50 : 45}"/>`; i += w; }
  const t = (x, s, w) => `<text x="${x}" y="57" font-size="10" font-family="ui-monospace,Menlo,monospace" ${w ? `textLength="${w}"` : ''}>${s}</text>`;
  $('bars').setAttribute('viewBox', '0 0 117 60'); $('bars').setAttribute('shape-rendering', 'crispEdges');
  $('bars').innerHTML = h + t(3, n[0]) + t(16, n.slice(1, 7), 39) + t(63, n.slice(7), 39);
}
function fill(d) {
  data = d; $('amount').textContent = d.amount; $('shop').textContent = d.shop; $('until').textContent = d.until; $('pin').textContent = d.pin;
  barcode(d.number);
}
const copy = (btn, get) => btn.onclick = async () => { const t = btn.textContent; let ok = true; try { await navigator.clipboard.writeText(get()); } catch { ok = false; } btn.textContent = ok ? 'Copié' : 'Copie refusée'; setTimeout(() => btn.textContent = t, 1500); };
copy($('cn'), () => data.number); copy($('cp'), () => data.pin);
$('close').onclick = closeSheet;
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
addEventListener('keydown', e => {
  if ($('sheet').classList.contains('off')) return;
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Tab') { const f = [...$('sheet').querySelectorAll('button,a')], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
});
const soundUi = () => { $('sound').setAttribute('aria-pressed', Sound.isOn()); $('sound').setAttribute('aria-label', Sound.isOn() ? 'Couper le son' : 'Activer le son'); };
$('sound').onclick = () => { Sound.toggle(); soundUi(); }; soundUi();
// iOS n'autorise le son qu'après un geste : le premier toucher, où qu'il soit, lance l'ambiance.
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, wake, { passive: true });
document.addEventListener('visibilitychange', () => document.hidden ? Sound.sleep() : wake());

/* ---------- Scène ---------- */
let scene3d = null;
function buildScene() {
  const T = THREE, M = Models, { V, clamp, smooth, B, H } = M;
  const canvas = $('c'), R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 80);

  // Reflets doux pour le satin, le laiton et la carte
  { const e = new T.Scene(), add = (c, x, y, z, w, h) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(3), side: T.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); e.add(p); };
    e.background = new T.Color('#5a2a30'); add('#fff1dc', 0, 6, 2, 5, 5); add('#ffd9b0', 6, 2, 4, 3, 6); add('#b9c8ff', -6, 3, 3, 2, 6);
    const pm = new T.PMREMGenerator(R); M.env = pm.fromScene(e, .04).texture; pm.dispose(); }
  const shine = () => M.shiny.forEach(m => { m.envMap = M.env; m.needsUpdate = true; });

  const hemi = new T.HemisphereLight('#fff0e0', '#a8584a', 1), sun = new T.DirectionalLight('#ffe9cf', 1);
  sun.position.set(5.5, 10, 7.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6.5, bottom: -5, near: 1, far: 26 });
  const moon = new T.DirectionalLight('#8fa6ff', 1); moon.position.set(-3, 6, 5);
  const fireL = new T.PointLight('#ff7a30', 0, 6, 1.6), lampL = new T.PointLight('#ffb560', 0, 7, 1.6), boxL = new T.PointLight('#ffb64f', 0, 7, 1.5);
  const spot = new T.SpotLight('#ffd9a0', 0, 14, .36, .85, 1.2); spot.position.set(3.2, 7.4, 4.6); spot.target.position.set(.35, .7, .4); S.add(spot, spot.target);
  fireL.position.set(.95, .8, -1.7); lampL.position.set(-2.1, 2.1, 2.6);
  S.add(hemi, sun, moon, fireL, lampL, boxL, M.room());

  // Neige tout autour de la maison, jamais dedans
  const NS = 320, sp = new Float32Array(NS * 3), sv = [];
  const flake = (i, y) => { let x, z; do { x = Math.random() * 20 - 10; z = Math.random() * 20 - 10; } while (Math.abs(x) < 3.7 && Math.abs(z) < 3.7); sp.set([x, y, z], i * 3); sv[i] = .5 + Math.random() * .7; };
  for (let i = 0; i < NS; i++) flake(i, Math.random() * 20 - 8);
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const snow = new T.Points(sg, new T.PointsMaterial({ size: .36, map: M.spriteTex, transparent: true, depthWrite: false, opacity: .95, color: '#fff' })); snow.frustumCulled = false; S.add(snow);

  // Étincelles et confettis
  const NP = 170, conf = new T.InstancedMesh(new T.PlaneGeometry(.1, .065), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), NP), cp = []; conf.frustumCulled = false; conf.visible = false;
  const CC = ['#ffc65c', '#fff3e4', '#ff8f78', '#c4223f', '#ffe39a'].map(c => new T.Color(c)); for (let i = 0; i < NP; i++) conf.setColorAt(i, CC[i % 5]); S.add(conf);
  const burst = (o, n = NP, pow = 1) => { if (reduce) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * 2.1 * pow; cp[i] = { p: o.clone(), v: V(Math.cos(a) * r, (3.6 + Math.random() * 4) * pow, Math.sin(a) * r), r: Math.random() * 6, s: 3 + Math.random() * 8, l: 2.4 + Math.random() * 1.6, w: Math.random() * 6 }; } conf.visible = true; };

  const G0 = V(.35, .062, .4);
  const beam = new T.Mesh(new T.CylinderGeometry(1.5, .72, 4.4, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float o;varying float y;void main(){gl_FragColor=vec4(1.,.72,.32,o*.34*pow(1.-y,1.6));}' }));
  beam.position.copy(G0).add(V(0, H + 2.1, 0)); beam.visible = false; S.add(beam); boxL.position.copy(G0).add(V(0, H + .4, 0));
  const inner = M.halo('#ffb64f', 3.6, G0.x, G0.y + H, G0.z, 0); S.add(inner);

  const def = (g, x, y, z, ry = 0, name = '') => { g.position.set(x, y, z); g.rotation.y = ry; g.userData = { home: g.position.clone(), ry, name, bounce: 0 }; g.visible = false; S.add(g); return g; };
  const Q = Math.PI / 2;
  const rug = def(M.rug(), .35, 0, .4, 0, 'rug'), sofa = def(M.sofa(), -2.18, 0, .95, Q, 'sofa'), cush = def(M.cushions(), -2.18, 0, .95, Q, 'cushions'), fire = def(M.fire(), .95, 0, -2.52, 0, 'fire'), mirror = def(M.mirror(), .95, 3.15, -2.84, 0, 'mirror'),
    plant = def(M.plant(), 2.6, 0, -2.0, 0, 'plant'), lamp = def(M.lamp(), -2.4, 0, 2.62, 0, 'lamp'), pouf = def(M.pouf(), 2.35, .04, 1.35, -.5, 'pouf'), tree = def(M.tree(), -1.72, 0, -1.72, 0, 'tree'), pres = def(M.presents(), -.72, .06, -.8, .5, 'presents'), garl = def(M.garland(), 0, 0, 0, 0, 'garland');
  const things = [rug, sofa, cush, fire, mirror, plant, lamp, pouf, tree, pres, garl];
  const cat = def(M.cat(), G0.x, G0.y + H, G0.z, Math.PI / 4, 'cat');
  let gift, card;

  /* -- animations -- */
  let now = 0, run = 0; const tw = new Set();
  const tween = (d, fn, delay = 0, ease = smooth) => new Promise(ok => { const t = { s: now + delay, d: reduce ? Math.min(d, .25) : d, fn, ease, ok }; tw.add(t); });
  const back = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
  const wait = s => tween(.001, () => {}, s);

  const view = { az: Q / 2, el: .5, w: 5.4, h: 6.2, y: .95, x: .35, z: .4 }, user = { az: 0, el: 0, vaz: 0 };
  const CLOSE = { el: .46, w: 4.9, h: 5.6, y: .95, x: .35, z: .4 }, WIDE = { el: .5, w: 9.7, h: 9.2, y: 2.05, x: 0, z: 0 };
  const go = (to, d) => { const f = { ...view }; return tween(d, t => { for (const k in to) view[k] = f[k] + (to[k] - f[k]) * t; }); };
  const L = { mood: 0, box: 0, fire: 0, lamp: 0, dim: 0 };
  const to = (k, v, d = .8, delay = 0) => { let f = null; return tween(d, t => { f ??= L[k]; L[k] = f + (v - f) * t; }, delay); };

  let stage = 'gate', pull = 0, lift = 0, cardK = 0, cardOn = false, cardFrom = V(0, 0, 0), spin = 0, vspin = 0, tilt = 0, id = 0;
  const cardQ = new T.Quaternion(), restQ = new T.Quaternion(), tmpQ = new T.Quaternion(), eu = new T.Euler(), rest = V(1.3, 2.23, -2.34); restQ.setFromEuler(new T.Euler(-.14, -.12, 0));

  const reset = () => {
    id++; tw.clear(); if (gift) S.remove(gift); if (card) S.remove(card); card = null; cardOn = false; cardK = 0; spin = vspin = tilt = pull = lift = 0;
    gift = M.gift(); gift.position.copy(G0); S.add(gift); shine();
    things.forEach(o => o.visible = false); cat.visible = false; lamp.isOn = false; conf.visible = false; beam.visible = false; inner.material.opacity = 0;
    Object.assign(view, CLOSE); Object.assign(user, { az: 0, el: 0, vaz: 0 }); Object.assign(L, { mood: 0, box: 0, fire: 0, lamp: 0, dim: 0 });
  };

  const setHint = up => { $('hint').classList.toggle('up', up); $('arrow').setAttribute('d', up ? 'M17 29V6M7 15 17 5l10 10' : 'M17 5v23M7 19l10 10 10-10'); $('hintText').textContent = up ? 'Soulève le couvercle' : 'Tire sur le ruban'; };
  const begin = () => { stage = 'ribbon'; setHint(false); show('pull'); say('Tire sur le ruban pour ouvrir le paquet.'); tween(.5, t => { gift.position.y = G0.y + Math.sin(t * Math.PI) * .35; }).then(() => { fx.thud(); fx.knock(); }); fx.rustle(); };

  const untie = async () => {
    if (stage !== 'ribbon') return; stage = 'busy'; const me = id, p0 = pull; show(); fx.untie();
    await tween(.35, t => { pull = p0 + (1 - p0) * t; });
    if (me !== id) return;
    const by = gift.bow.position.y;
    tween(.6, t => { gift.bow.position.set(t * .9, by + Math.sin(t * 2.6) * .7 - t * 1.4, t * 1.1); gift.bow.rotation.z = -t * 2; gift.bow.scale.setScalar(Math.max(.001, 1 - t * t)); }).then(() => gift.bow.visible = false);
    tween(.7, t => { gift.tag.position.y = .95 - .86 * t; gift.tag.position.z = B / 2 + .1 + t * .7; gift.tag.rotation.x = -t * 1.5; }, .1);
    await tween(1.25, t => gift.bands.forEach(b => b.fall(t)), 0, t => t); if (me !== id) return;
    stage = 'lid'; setHint(true); show('pull'); say('Soulève le couvercle.'); to('box', .25, .6);
  };

  const place = (o, s = 1, y = 0) => { const u = o.userData; o.position.copy(u.home); o.position.y += y; o.rotation.set(0, u.ry, 0); o.scale.setScalar(s); };
  const land = o => { const u = o.userData; tween(.55, t => { const k = Math.sin(t * Math.PI * 2.5) * (1 - t) * .16; o.scale.set(1 + k, 1 - k, 1 + k); }, 0, t => t).then(() => o.scale.set(1, 1, 1)); };
  const arrive = (o, at, air) => {
    if (reduce) { return tween(.3, t => { o.visible = true; place(o, Math.max(.01, t)); }, at); }
    const u = o.userData, from = G0.clone().add(V(0, H * .7, 0)), hang = o === garl || o === mirror;
    tween(.001, () => {}, at).then(() => { if (stage === 'busy') fx.fly(); });
    return tween(air, t => {
      o.visible = true; const e = smooth(t), a = Math.sin(t * Math.PI);
      o.position.lerpVectors(from, u.home, e); o.position.y += a * (hang ? 1 : 2.6 - u.home.y * .3); o.rotation.set(0, u.ry + (1 - e) * (o === garl ? 0 : 5), a * (o === garl ? 0 : .22)); o.scale.setScalar(.04 + .96 * smooth(clamp(t * 1.15)));
    }, at, t => t).then(() => { place(o); land(o); Sound.land(u.name); });
  };

  const open = async () => {
    if (stage !== 'lid') return; stage = 'busy'; const me = id; show(); fx.open();
    const lid = gift.lid, a = lid.position.clone(), rx = lid.rotation.x, end = V(-.12, 0, 1.83);
    tween(1.15, t => { const e = smooth(t); lid.position.set(a.x + (end.x - a.x) * e, a.y + (end.y - a.y) * t * t + Math.sin(t * Math.PI) * 2.3, a.z + (end.z - a.z) * e); lid.rotation.set(rx * (1 - e) + e * Math.PI * 2, e * .35, 0); }, 0, t => t).then(() => fx.thud());
    beam.visible = true; to('box', 1, .5); burst(G0.clone().add(V(0, H, 0)));
    tween(.6, t => gift.bands.forEach(b => b.fall(1 + t)), .5);
    go(WIDE, 2.2); await wait(1.15); if (me !== id) return; to('box', .3, 1.6);
    const beat = .37, air = .95; to('mood', 1, beat * 13 + 1);
    things.forEach((o, i) => { arrive(o, BEATS[i] * beat, air).then(() => { if (me !== id) return; ting(TUNE[i], .34); if (reduce) return; if (o === fire) to('fire', 1, .5); if (o === lamp) { lamp.isOn = true; to('lamp', 1, .4); } }); });
    if (reduce) { to('fire', 1); lamp.isOn = true; to('lamp', 1); }
    await wait(BEATS[10] * beat + air + .7); if (me !== id) return;
    // La carte sort en dernier
    card = M.card(data); shine(); S.add(card); cardOn = true; cardFrom = G0.clone().add(V(0, H * .5, 0)); restQ.identity(); cardK = 0; fx.card();
    tween(1.7, t => { cardK = t; spin = (1 - t) * Math.PI * (reduce ? 0 : 5); }); to('dim', 1, 1.2, .3);
    burst(G0.clone().add(V(0, H, 0)), NP, 1.15);
    await wait(1.2); if (me !== id) return;
    stage = 'card'; show('wish', 'reveal'); say(`Joyeux Noël ! Une carte cadeau de ${data.amount}, de la part de Léo.`);
    to('box', .1, 1.4);
  };

  const settle = (fast) => { // la carte va se poser sur la cheminée
    const me = id, d = fast ? .01 : 1.3; stage = 'home'; cardFrom = rest; restQ.setFromEuler(new T.Euler(-.14, -.12, 0));
    const s0 = Math.round(spin / (Math.PI * 2)) * Math.PI * 2, s1 = spin, k0 = cardK; vspin = 0;
    tween(d, t => { cardK = k0 * (1 - t); spin = s1 + (s0 - s1) * t; tilt *= 1 - t; }); to('dim', 0, d); show('wish', 'dock');
    tween(.8, t => { cat.visible = true; cat.position.y = G0.y + H - .95 + .98 * t; }, fast ? 0 : .8, back).then(() => { if (me === id) { fx.meow(); fx.rustle(.6); } });
  };
  const home = () => { // salon déjà ouvert
    reset(); gift.bow.visible = gift.tag.visible = false; gift.bands.forEach(b => b.visible = false); gift.lid.position.set(-.12, 0, 1.83); gift.lid.rotation.y = .35;
    things.forEach(o => { o.visible = true; place(o); }); lamp.isOn = true; Object.assign(L, { mood: 1, fire: 1, lamp: 1, box: .12, dim: 0 }); Object.assign(view, WIDE);
    card = M.card(data); shine(); S.add(card); cardOn = true; cardK = 0; settle(true);
  };

  /* -- gestes -- */
  const ray = new T.Raycaster(), pt = new T.Vector2(); let drag = null;
  const poke = (x, y) => {
    const r = canvas.getBoundingClientRect(); pt.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(pt, cam);
    const list = [...things, cat, ...(card ? [card] : [])].filter(o => o.visible), hit = ray.intersectObjects(list, true)[0]; if (!hit) return;
    let o = hit.object; while (o.parent !== S) o = o.parent;
    if (o === card) return openSheet();
    const n = o.userData.name; if (n === 'lamp') fx.click(); else if (n === 'sofa' || n === 'cushions' || n === 'pouf') fx.poof(); else if (n !== 'cat') Sound.land(n); ting([C5, D5, E5, G5, C5 * 2][Math.random() * 5 | 0], .22);
    if (n === 'cat') { fx.meow(); fx.purr(); tween(.5, t => cat.position.y = G0.y + H + .03 + Math.sin(t * Math.PI) * .3); return; }
    if (n === 'lamp') { lamp.isOn = !lamp.isOn; to('lamp', lamp.isOn ? 1 : 0, .25); }
    if (n === 'tree') { tree.userData.party = now + 3; burst(V(-1.72, 3.3, -1.72), 60, .55); }
    if (n === 'fire') { L.fire = 1.9; to('fire', 1, 1.6); }
    if (n === 'garland') garl.userData.party = now + 3; else if (o !== rug) land(o);
  };
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, p: pull, l: lift, far: 0, t: performance.now() }; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY; const X = e.clientX - drag.x, Y = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(X, Y));
    if (stage === 'ribbon') { const was = pull; pull = clamp(drag.p + Math.hypot(X, Math.max(0, Y)) / 230); if ((pull * 9 | 0) > (was * 9 | 0)) { ting(420 + pull * 500, .09, 0, .3); } if (Math.abs(pull - was) > .008) fx.rub(pull); if (pull >= 1) { drag = null; untie(); } }
    else if (stage === 'lid') { const was = lift; lift = clamp(drag.l + Math.max(0, -Y) / 170); if ((lift * 14 | 0) !== (was * 14 | 0)) fx.creak(lift); if (lift >= 1) { drag = null; open(); } }
    else if (stage === 'card') { spin += dx * .012; vspin = dx * .6; tilt = clamp(tilt + dy * .006, -.6, .6); }
    else if (stage === 'home') { user.az = clamp(user.az - dx * .006, -.62, .62); user.el = clamp(user.el + dy * .004, -.28, .5); user.vaz = -dx * .25; }
  });
  const up = e => {
    if (!drag) return; const tap = drag.far < 9 && performance.now() - drag.t < 500 && e.type === 'pointerup'; const p0 = pull, l0 = lift; drag = null;
    if (stage === 'ribbon') { if (pull > .55) untie(); else { if (tap) tween(.45, t => { if (stage === 'ribbon' && !drag) pull = Math.sin(t * Math.PI) * .28; }); else tween(.4, t => { if (stage === 'ribbon' && !drag) pull = p0 * (1 - t); }); } }
    else if (stage === 'lid') { if (tap || lift > .4) open(); else tween(.3, t => { if (stage === 'lid' && !drag) lift = l0 * (1 - t); }); }
    else if (stage === 'card' && tap) openSheet();
    else if (stage === 'home' && tap) poke(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  $('hint').onclick = () => { wake(); stage === 'ribbon' ? untie() : open(); };

  /* -- rendu -- */
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  const col = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), one = V(1, 1, 1), zero = V(0, 0, 0), tgt = V(0, 0, 0), p3 = V(0, 0, 0);
  const twinkle = (o, n, fast) => { for (let i = 0; i < n; i++) { const on = fast ? (Math.sin(now * 14 + i * 2.1) > 0 ? 1.5 : .25) : reduce ? 1 : .72 + .42 * Math.sin(now * 2.2 + i * 1.9); o.setColorAt(i, col.copy(M.BULBS[fast ? (i + (now * 8 | 0)) % 4 : i % 4]).multiplyScalar(on)); } o.instanceColor.needsUpdate = true; };
  const step = dt => {
    now += dt; for (const t of [...tw]) { if (now < t.s) continue; const k = clamp((now - t.s) / t.d); t.fn(t.ease(k), k); if (k >= 1) { tw.delete(t); t.ok(); } }
    // paquet
    gift.tie(pull);
    if (stage === 'lid') { gift.lid.position.y = H - .16 + lift * .55 + (drag || reduce ? 0 : Math.max(0, Math.sin(now * 3)) * .05); gift.lid.rotation.x = -lift * .25; }
    if ((stage === 'gate' || stage === 'ribbon') && !reduce && !drag) { const c = now % 2.8, j = c < .5 ? Math.sin(c / .5 * Math.PI * 4) * (1 - c / .5) : 0; gift.rotation.z = j * .028; gift.rotation.y = j * .03; } else gift.rotation.set(0, 0, 0);
    // ambiance sonore : le vent s'efface quand le salon se réchauffe
    { const c = now % 2.8; if (stage === 'ribbon' && !drag && c < dt) fx.knock(.45); }
    Sound.mix({ wind: 1 - .82 * L.mood, fire: L.fire * (stage === 'card' ? .6 : 1), magic: stage === 'gate' || stage === 'ribbon' || stage === 'lid' ? 1 : 0, music: stage === 'card' || stage === 'home' ? 1 : 0 });
    // lumières
    const f = reduce ? 1 : .86 + .1 * Math.sin(now * 11) + .07 * Math.sin(now * 17.3), dim = 1 - L.dim * .45;
    R.toneMappingExposure = 1.05; spot.intensity = 125 * (1 - L.mood); hemi.intensity = (.3 + 1.6 * L.mood) * dim; sun.intensity = (.5 + 1.95 * L.mood) * dim; moon.intensity = (1.5 - 1.3 * L.mood) * dim;
    fireL.intensity = 12 * L.fire * f * dim; lampL.intensity = 11 * L.lamp * dim; boxL.intensity = 16 * L.box; gift.kraft.emissiveIntensity = .15 + L.box * 1.1; beam.material.uniforms.o.value = L.box * (.9 + .1 * f); beam.visible = L.box > .01 && stage !== 'lid'; inner.material.opacity = L.box * .5; inner.visible = L.box > .01;
    lamp.shade.emissiveIntensity = .05 + L.lamp * 1.0; lamp.h.material.opacity = L.lamp * .42; $('warm').style.opacity = L.mood;
    if (fire.visible) { fire.flames.forEach((o, i) => { o.scale.set(1, L.fire * (reduce ? 1 : .88 + .16 * Math.sin(now * (9 + i * 2.3) + i * 2)), 1); o.rotation.y = now * (1 + i); }); fire.glowSprite.material.opacity = .34 * L.fire * f; }
    if (tree.visible) { twinkle(tree.bulbs, 64, now < tree.userData.party); if (!reduce) { tree.sway.rotation.z = Math.sin(now * .9) * .008; tree.star.rotation.y = Math.PI / 4 + Math.sin(now) * .35; } }
    if (garl.visible) twinkle(garl.bulbs, garl.bulbs.count, now < garl.userData.party);
    if (cat.visible) { const b = now % 3.7 < .13 ? .1 : 1.25; cat.eyes.forEach(e => e.scale.y = b); if (!reduce) { cat.head.rotation.set(Math.sin(now * .8) * .05, Math.sin(now * .55) * .35, Math.sin(now * .9) * .1); cat.ears[0].rotation.x = now % 5 < .25 ? Math.sin(now * 40) * .15 : 0; } }
    // neige
    if (!reduce) { for (let i = 0; i < NS; i++) { sp[i * 3 + 1] -= sv[i] * dt; sp[i * 3] += Math.sin(now * .8 + i) * dt * .14; if (sp[i * 3 + 1] < -8) flake(i, 12); } sg.attributes.position.needsUpdate = true; }
    if (conf.visible) { let live = 0; cp.forEach((c, i) => { c.l -= dt; if (c.l > 0) { live++; c.v.y -= 6.2 * dt; c.v.y = Math.max(c.v.y, -1.15); c.v.x *= 1 - .7 * dt; c.v.z *= 1 - .7 * dt; c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(now * 3 + c.w) * dt * .4; q.setFromEuler(eu.set(c.r + now * c.s, c.w, now * c.s * .6)); } m4.compose(c.p, q, c.l > 0 ? p3.copy(one).multiplyScalar(Math.min(1, c.l * 2)) : zero); conf.setMatrixAt(i, m4); }); conf.instanceMatrix.needsUpdate = true; conf.visible = live > 0; }
    // caméra
    if (!drag) { user.vaz *= Math.exp(-4 * dt); user.az = clamp(user.az + user.vaz * dt, -.62, .62); }
    const az = view.az + user.az + (reduce || stage === 'home' ? 0 : Math.sin(now * .4) * .025), el = view.el + user.el, k = Math.tan(cam.fov * Math.PI / 360), px = canvas.clientHeight || 1, D = Math.max(view.w / cam.aspect, view.h * px / Math.max(px - 235, px * .6)) / 2 / k;
    cam.position.set(view.x + Math.sin(az) * Math.cos(el) * D, view.y + Math.sin(el) * D, view.z + Math.cos(az) * Math.cos(el) * D); cam.lookAt(view.x, view.y, view.z); cam.updateMatrixWorld();
    // carte
    if (cardOn) {
      if (stage === 'card' && !drag) { vspin *= Math.exp(-2.2 * dt); spin += vspin * dt; if (Math.abs(vspin) < .6) { const n = Math.round(spin / Math.PI) * Math.PI; spin += (n - spin) * Math.min(1, dt * 5); } tilt *= Math.exp(-3 * dt); }
      const e = cardK, dc = Math.max(2.5 / cam.aspect, 3.9) / 2 / k; tgt.set(0, 0, -dc).applyMatrix4(cam.matrixWorld);
      card.position.lerpVectors(cardFrom, tgt, e); card.position.y += Math.sin(e * Math.PI) * 1.2;
      cardQ.copy(cam.quaternion).multiply(tmpQ.setFromEuler(eu.set(tilt + (reduce ? 0 : Math.sin(now * 1.3) * .05 * e), spin + (reduce ? 0 : Math.sin(now * .9) * .13 * e), 0)));
      card.quaternion.slerpQuaternions(restQ, cardQ, e); card.scale.setScalar(.38 + .62 * e);
      if (e < .02) card.scale.setScalar(.38);
    }
    R.render(S, cam);
  };
  let last = 0; const loop = t => { run = requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if ($('sheet').classList.contains('off')) step(dt); };
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(run); if (!document.hidden) { last = performance.now(); run = requestAnimationFrame(loop); } });
  onClose = () => { if (stage === 'card') settle(); };
  reset(); run = requestAnimationFrame(loop);
  return { begin, home, reset, stage: () => stage };
}

/* ---------- Déroulé ---------- */
const start = () => { if (scene3d) scene3d.begin(); else { show('intro', 'reveal'); $('sub').textContent = 'Joyeux Noël ! De la part de Léo.'; openSheet(); } };
$('f').onsubmit = async e => {
  e.preventDefault(); if ($('go').disabled) return; wake(); const code = tidy($('code').value), b = $('go'), err = $('err');
  const fail = t => { err.textContent = t; err.hidden = false; $('f').classList.remove('shake'); void $('f').offsetWidth; $('f').classList.add('shake'); };
  if (!code) return fail('Écris le mot de passe reçu de Léo.');
  if (!window.crypto?.subtle) return fail('Ouvre cette page dans Safari pour lire ta carte.');
  b.disabled = true; b.textContent = 'Un instant…';
  try { fill(await unseal(code)); store.set(code); err.hidden = true; $('code').blur(); scrollTo(0, 0); start(); }
  catch { fail('Ce n’est pas le bon mot de passe. Vérifie les quatre mots.'); }
  b.disabled = false; b.textContent = 'Entrer dans le salon';
};
$('see').onclick = $('mine').onclick = openSheet;
$('again').onclick = () => { wake(); start(); };
$('direct').onclick = () => { wake(); if (scene3d) scene3d.home(); openSheet(); };
$('replay').onclick = () => { wake(); scene3d.reset(); scene3d.begin(); };

(async () => {
  const known = store.get(); let ready = false;
  if (known && window.crypto?.subtle) { $('go').disabled = true; try { fill(await unseal(known)); ready = true; } catch { store.del(); } $('go').disabled = false; }
  if (ready) { $('sub').textContent = 'Ton salon t’attend, ta carte aussi.'; show('intro', 'back'); }
  try { await Promise.race([Promise.all(['700 40px "Josefin Sans"', '600 40px "Josefin Sans"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch {}
  try { if (window.THREE && window.Models) scene3d = buildScene(); } catch (e) { console.error(e); }
  if (!scene3d) { $('c').hidden = true; $('warm').style.opacity = 1; $('go').textContent = 'Voir mon cadeau'; }
})();
}
