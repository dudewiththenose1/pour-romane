// Tous les objets 3D du salon. Chaque fonction renvoie un THREE.Group posé au sol (y = 0).
window.Models = window.THREE && (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
  const cache = {};
  const mat = (color, o = {}) => {
    const k = color + JSON.stringify(o);
    return cache[k] ||= new T.MeshStandardMaterial({ color, roughness: .82, metalness: 0, ...o });
  };
  const glow = color => cache['g' + color] ||= new T.MeshBasicMaterial({ color, toneMapped: false });
  const shiny = []; // matériaux qui reçoivent la carte d'environnement
  const gloss = (color, o = {}) => { const m = mat(color, { roughness: .28, metalness: .6, ...o }); shiny.includes(m) || shiny.push(m); return m; };

  const mesh = (g, m, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(g, m); o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; return o;
  };
  // Boîte à arêtes arrondies, UV en unités du monde.
  const rgeo = (w, h, d, r = .06, s = 7) => {
    r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const v = V(), q = V(), half = .5 / s, b = [w / 2 - r, h / 2 - r, d / 2 - r];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      q.set(...['x', 'y', 'z'].map(a => v[a] - Math.sign(v[a]) * half)).normalize();
      const P = ['x', 'y', 'z'].map((a, j) => b[j] * Math.sign(v[a]) + q[a] * r);
      p.setXYZ(i, ...P); n.setXYZ(i, q.x, q.y, q.z);
      const f = Math.floor(i / ((s + 1) ** 2));
      uv.setXY(i, f < 2 ? P[2] : P[0], f === 2 || f === 3 ? -P[2] : P[1]);
    }
    return g;
  };
  const rbox = (w, h, d, r, m, x, y, z) => mesh(rgeo(w, h, d, r), m, x, y, z);
  const cyl = (a, b, h, m, x, y, z, s = 28) => mesh(new T.CylinderGeometry(a, b, h, s), m, x, y, z);
  const ball = (r, m, x, y, z, s = 22) => mesh(new T.SphereGeometry(r, s, Math.round(s * .7)), m, x, y, z);
  const lathe = (pts, m, s = 36) => mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), s), m);
  const group = (...c) => { const g = new T.Group(); if (c.length) g.add(...c); return g; };

  const canvasTex = (w, h, draw, repeat) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const spriteTex = canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  });
  const halo = (color, size, x = 0, y = 0, z = 0, opacity = .5) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(size); s.position.set(x, y, z); s.raycast = () => {}; return s;
  };

  /* ---------- La pièce vide ---------- */
  const room = () => {
    const g = group();
    const planks = canvasTex(512, 512, (x, w, h) => {
      for (let r = 0; r < 8; r++) for (let c = -1; c < 3; c++) {
        x.fillStyle = ['#b9774b', '#c28254', '#b06f45', '#c98b5d'][Math.floor(rnd() * 4)];
        const X = c * 256 + (r % 2) * 128; x.fillRect(X, r * 64, 256, 64);
        x.strokeStyle = '#8d5433'; x.lineWidth = 2.5; x.strokeRect(X, r * 64, 256, 64);
        x.strokeStyle = 'rgba(110,60,34,.22)'; x.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) { const y = r * 64 + 12 + k * 18; x.beginPath(); x.moveTo(X + 8, y); x.bezierCurveTo(X + 80, y + 7, X + 160, y - 7, X + 246, y); x.stroke(); }
      }
    }, [.5, .5]);
    const floor = rbox(6.3, .36, 6.3, .1, mat('#fff', { roughness: .62 }).clone(), 0, -.18, 0); floor.material.map = planks;
    g.add(floor, rbox(6.44, .3, 6.44, .12, mat('#fff3e4'), 0, -.44, 0));
    const wall = mat('#f0b29c'), trim = mat('#fff3e4');
    g.add(rbox(.24, 5, 6.3, .08, wall, -3.03, 2.5, 0), rbox(6.3, 5, .24, .08, wall, 0, 2.5, -3.03));
    // Soubassement et moulures
    g.add(rbox(.1, 1.15, 5.95, .03, trim, -2.88, .57, .06), rbox(5.95, 1.15, .1, .03, trim, .06, .57, -2.88));
    g.add(rbox(.17, .09, 6, .04, trim, -2.86, 1.18, .06), rbox(6, .09, .17, .04, trim, .06, 1.18, -2.86));
    for (let i = 0; i < 5; i++) {
      const p = -2.2 + i * 1.15, m = mat('#f6dfcf');
      g.add(rbox(.03, .74, .86, .012, m, -2.825, .6, p), rbox(.86, .74, .03, .012, m, p, .6, -2.825));
    }
    g.add(rbox(.34, .1, 6.42, .05, trim, -3.03, 5.02, 0), rbox(6.42, .1, .34, .05, trim, 0, 5.02, -3.03));
    // Fenêtre sur la nuit
    const view = canvasTex(384, 512, (x, w, h) => {
      const s = x.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#16264f'); s.addColorStop(.7, '#41599a'); x.fillStyle = s; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff4d2'; x.beginPath(); x.arc(282, 104, 38, 0, 7); x.fill();
      x.fillStyle = '#1d2f5e'; x.beginPath(); x.arc(264, 94, 34, 0, 7); x.fill();
      x.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { x.globalAlpha = .4 + rnd() * .6; x.beginPath(); x.arc(rnd() * w, rnd() * 340, 1 + rnd() * 2.6, 0, 7); x.fill(); } x.globalAlpha = 1;
      x.fillStyle = '#8fa3d6'; x.beginPath(); x.moveTo(0, 380); x.quadraticCurveTo(110, 300, 230, 372); x.quadraticCurveTo(310, 330, 384, 360); x.lineTo(384, 512); x.lineTo(0, 512); x.fill();
      [[60, 372, 58], [150, 392, 46], [262, 376, 64]].forEach(([X, Y, S]) => {
        x.fillStyle = '#5a2a44'; x.fillRect(X, Y, S, S); x.fillStyle = '#f3f6ff'; x.beginPath(); x.moveTo(X - 8, Y + 2); x.lineTo(X + S / 2, Y - S * .62); x.lineTo(X + S + 8, Y + 2); x.fill();
        x.fillStyle = '#ffcf6b'; x.fillRect(X + S * .2, Y + S * .3, S * .22, S * .26); x.fillRect(X + S * .58, Y + S * .3, S * .22, S * .26);
      });
      x.fillStyle = '#e6edff'; x.beginPath(); x.moveTo(0, 440); x.quadraticCurveTo(190, 396, 384, 446); x.lineTo(384, 512); x.lineTo(0, 512); x.fill();
    });
    const pane = mesh(new T.PlaneGeometry(1.72, 2.2), new T.MeshBasicMaterial({ map: view, toneMapped: false }), -2.89, 2.95, .95); pane.rotation.y = PI / 2; g.add(pane);
    [[-.92, 0], [.92, 0], [0, 0]].forEach(([z]) => g.add(rbox(.14, 2.42, z ? .12 : .06, .03, trim, -2.85, 2.95, .95 + z)));
    [1.18, .32, -1.16].forEach((y, i) => g.add(rbox(i === 1 ? .1 : .16, i === 1 ? .06 : .12, 1.96, .03, trim, -2.85, 2.95 + y, .95)));
    g.add(rbox(.36, .09, 2.16, .04, trim, -2.74, 1.74, .95));
    const snow = rbox(.22, .09, 1.7, .045, mat('#ffffff'), -2.74, 1.82, .95); g.add(snow);
    return g;
  };

  /* ---------- Le paquet ---------- */
  const B = 1.7, H = 1.45; // largeur et hauteur de la boîte
  const paper = canvasTex(512, 512, (x, w) => {
    x.fillStyle = '#fff4e6'; x.fillRect(0, 0, w, w);
    const house = (X, Y, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(X - 38, Y); x.lineTo(X, Y - 36); x.lineTo(X + 38, Y); x.lineTo(X + 28, Y); x.lineTo(X + 28, Y + 38); x.lineTo(X - 28, Y + 38); x.lineTo(X - 28, Y); x.fill(); x.fillRect(X + 13, Y - 40, 10, 24); x.fillStyle = '#fff4e6'; x.fillRect(X - 8, Y + 12, 16, 26); };
    const star = (X, Y, r) => { x.strokeStyle = '#e0a03a'; x.lineWidth = 7; x.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = i * PI / 3 + PI / 6; x.beginPath(); x.moveTo(X - Math.cos(a) * r, Y - Math.sin(a) * r); x.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); x.stroke(); } };
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      house(74 + i * 256, 78 + j * 256, (i + j) % 2 ? '#e2795a' : '#b32a48'); star(202 + i * 256, 78 + j * 256, 22);
      star(74 + i * 256, 206 + j * 256, 22); house(202 + i * 256, 206 + j * 256, (i + j) % 2 ? '#b32a48' : '#e2795a');
    }
  }, [.72, .72]);

  // Bande de tissu le long d'une courbe ; se redessine en place à chaque image.
  const strip = (n, m) => {
    const g = new T.BufferGeometry(), a = new Float32Array(n * 6), idx = [];
    for (let i = 0; i < n - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setIndex(idx);
    const o = mesh(g, m); o.frustumCulled = false; o.receiveShadow = false;
    const p = V(), s = V();
    o.shape = fn => { // fn(u, point, côté) avec |côté| = demi-largeur
      for (let i = 0; i < n; i++) { fn(i / (n - 1), p, s); a.set([p.x - s.x, p.y - s.y, p.z - s.z, p.x + s.x, p.y + s.y, p.z + s.z], i * 6); }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    };
    return o;
  };
  const smooth = t => t * t * (3 - 2 * t), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  const gift = () => {
    const g = group(), sat = mat('#c4223f', { roughness: .42, metalness: .05, envMapIntensity: .5, side: T.DoubleSide }); shiny.push(sat);
    const out = new T.MeshStandardMaterial({ map: paper, roughness: .7 }), kraft = mat('#ffd98c', { emissive: '#ff9f3a', emissiveIntensity: 0 });
    const w = .05, body = group();
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, z]) => {
      const L = x ? B - .002 : B - w * 2, o = x ? rbox(w, H, L, .015, out, x * (B / 2 - w / 2), H / 2, 0) : rbox(L, H, w, .015, out, 0, H / 2, z * (B / 2 - w / 2));
      const i = mesh(new T.PlaneGeometry(B - w * 2, H - .04), kraft, x * (B / 2 - w - .004), H / 2, z * (B / 2 - w - .004)); i.rotation.y = x ? -x * PI / 2 : z > 0 ? PI : 0; i.castShadow = false;
      body.add(o, i);
    });
    const bottom = rbox(B - .04, .05, B - .04, .01, kraft, 0, .03, 0); body.add(bottom);
    const lid = group(rbox(B + .1, .3, B + .1, .03, out, 0, .15, 0)); lid.position.y = H - .16;
    g.add(body, lid);

    const top = H + .16, h = B / 2 + .07;
    const bands = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z], k) => {
      const s = strip(40, sat), len = h + top, lat = k % 2 ? .22 : -.18;
      s.fall = t => s.shape((u, p, side) => {
        const d = u * len, e = smooth(clamp(t * 1.7 - (1 - u) * .7));
        const wr = d < h ? d : h, wy = d < h ? top : top - (d - h);
        const fr = B / 2 + .16 + u * 1.25, fy = .035 + Math.abs(Math.sin(u * 7 + k)) * .1 * (1 - u * .4), sw = Math.sin(u * 5 + k) * lat;
        const r = wr + (fr - wr) * e + Math.sin(e * PI) * .35, y = Math.max(.03, wy + (fy - wy) * e + Math.sin(e * PI) * .3);
        p.set(x * r - z * sw * e, y, z * r + x * sw * e);
        const W = .15 * (1 - clamp(t - 1.0) );
        side.set(z * W, 0, x * W);
      });
      g.add(s); return s;
    });
    const bow = group(); bow.position.y = top; bow.rotation.y = PI / 4;
    const loops = [1, -1].map(s => { const o = strip(36, sat); o.s = s; bow.add(o); return o; });
    const loops2 = [1, -1].map(s => { const o = strip(36, sat); o.s = s; bow.add(o); return o; });
    const tails = [1, -1].map(s => { const o = strip(26, sat); o.s = s; bow.add(o); return o; });
    const knot = ball(.15, sat, 0, .1, .02); knot.scale.set(1, .8, 1); bow.add(knot);
    const tie = t => {
      const L = Math.max(.02, 1 - t);
      loops.forEach(o => o.shape((u, p, sd) => { const a = Math.sin(PI * u); p.set(o.s * a * .82 * L, .1 + (Math.sin(2 * PI * u) * .24 + a * .3) * Math.sqrt(L), .06 * a); sd.set(0, 0, .23 * (.35 + .65 * a)); }));
      loops2.forEach(o => o.shape((u, p, sd) => { const a = Math.sin(PI * u); p.set(o.s * a * .5 * L, .12 + (Math.sin(2 * PI * u) * .2 + a * .5) * Math.sqrt(L), -.16 * a); sd.set(0, 0, .2 * (.35 + .65 * a)); }));
      tails.forEach(o => { const k = 1 + t * (o.s > 0 ? 1.3 : .5); o.shape((u, p, sd) => {
        const z = u * .98 * k, over = Math.max(0, z - 1.02);
        p.set(o.s * (.08 + u * .55), .08 * (1 - u) + .04 + Math.sin(u * 9) * .035 - over * 1.05, Math.min(z, 1.02 + over * .25) + .02);
        sd.set(.13 * (u > .97 ? .4 : 1), 0, .04 * o.s); }); });
      knot.scale.setScalar(1 - t * .55);
    };
    g.add(bow); tie(0); bands.forEach(b => b.fall(0));

    // Étiquette
    const tag = mesh(new T.PlaneGeometry(.82, .42), new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide, map: canvasTex(410, 210, (x, w, h) => {
      x.fillStyle = '#fffdf8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e0a03a'; x.lineWidth = 6; x.strokeRect(12, 12, w - 24, h - 24);
      x.fillStyle = '#a3243f'; x.font = '700 78px "Josefin Sans","Avenir Next",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Romane', w / 2, h / 2 + 8); }) }), .42, .95, B / 2 + .1);
    tag.rotation.z = -.1; g.add(tag);
    return Object.assign(g, { body, lid, bands, bow, tie, tag, kraft });
  };

  /* ---------- Les meubles ---------- */
  const rug = () => {
    const g = group(), cols = ['#b32a48', '#fff3e4', '#e98a5c', '#fff3e4', '#b32a48', '#f4c7a8'];
    cols.forEach((c, i) => g.add(cyl(2.02 - i * .32, 2.02 - i * .32, .05 + i * .004, mat(c, { roughness: 1 }), 0, .026 + i * .002, 0, 60)));
    const fr = new T.InstancedMesh(new T.BoxGeometry(.16, .03, .035), mat('#fff3e4'), 70), m = new T.Matrix4();
    for (let i = 0; i < 70; i++) { const a = i / 70 * PI * 2; m.makeRotationY(-a).setPosition(Math.cos(a) * 2.06, .02, Math.sin(a) * 2.06); fr.setMatrixAt(i, m); }
    g.add(fr); return g;
  };
  const sofa = () => {
    const g = group(), f = mat('#fbeedd', { roughness: 1 }), f2 = mat('#f3dfc9', { roughness: 1 }), leg = mat('#7a452a');
    g.add(rbox(2.7, .42, 1.12, .16, f2, 0, .42, 0), rbox(2.7, .95, .36, .17, f, 0, .82, -.42));
    [-1, 1].forEach(s => { g.add(rbox(.36, .72, 1.14, .17, f, s * 1.24, .62, .02), rbox(1.02, .28, .86, .12, f, s * .53, .74, .12));
      [-.38, .4].forEach(z => g.add(cyl(.05, .035, .22, leg, s * 1.15, .11, z))); });
    return g;
  };
  const cushions = () => {
    const g = group();
    [[-.86, '#b32a48', .16, .25], [-.42, '#e9a33b', -.1, -.12], [.84, '#e2795a', -.16, -.22]].forEach(([x, c, y, r], i) => { const p = rbox(.56, .52, .24, .115, mat(c, { roughness: 1 }), x, 1.12, .02 + (i === 1) * .16); p.rotation.set(-.3, y, r); g.add(p); });
    const plaid = canvasTex(128, 128, (x) => { x.fillStyle = '#c23b50'; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,240,220,.75)'; [18, 74].forEach(p => { x.fillRect(p, 0, 14, 128); x.fillRect(0, p, 128, 14); }); }, [2.2, 2.2]);
    const m = new T.MeshStandardMaterial({ map: plaid, roughness: 1 });
    g.add(rbox(.62, .07, .5, .03, m, .5, .92, .34), rbox(.62, .52, .07, .03, m, .5, .66, .6)); return g;
  };
  const fire = () => {
    const g = group(), w = mat('#fff6ea'), brick = mat('#8c3b34'), dark = mat('#2a1014');
    g.add(rbox(.42, 1.6, .55, .04, w, -.86, .8, 0), rbox(.42, 1.6, .55, .04, w, .86, .8, 0), rbox(2.1, .42, .55, .04, w, 0, 1.42, 0), rbox(2.44, .15, .74, .05, w, 0, 1.7, .04), rbox(2.34, .09, .86, .03, mat('#caa38f'), 0, .045, .1));
    g.add(rbox(1.34, 1.3, .05, .01, dark, 0, .68, -.2));
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) g.add(rbox(.4, .15, .05, .02, brick, -.46 + c * .46 + (r % 2 ? .1 : -.06), .2 + r * .19, -.16));
    [-.18, .16].forEach((x, i) => { const l = cyl(.08, .08, .74, mat('#6d3d26'), x * .3, .17 + i * .1, .02 + i * .05, 12); l.rotation.set(0, i ? .5 : -.35, PI / 2); g.add(l); });
    const flames = [[-.18, .5, '#ff7a2e'], [.17, .56, '#ff8f36'], [0, .72, '#ffb64a'], [.02, .42, '#ffe9a3']].map(([x, h, c], i) => { const f = lathe([[0, 0], [.13, .06], [.17, .2], [.11, .42], [.04, .7], [0, .9]].map(([a, b]) => [a, b * h * 1.1]), glow(c), 16); f.position.set(x, .24, .04 + i * .035); g.add(f); return f; });
    const h = halo('#ff8a3a', 2.4, 0, .55, .42, .5); g.add(h);
    // Chaussettes et bougies
    [['#b32a48', -.42, 'R'], ['#e2795a', .42, 'L']].forEach(([c, x, l]) => {
      const m = mat(c, { roughness: 1 }), s = group(rbox(.2, .4, .13, .06, m, 0, -.2, 0), rbox(.32, .18, .13, .065, m, .07, -.4, 0), rbox(.26, .13, .17, .05, mat('#ffffff', { roughness: 1 }), 0, -.01, 0)); s.position.set(x, 1.6, .38); s.rotation.z = x * .15; g.add(s);
      const t = mesh(new T.PlaneGeometry(.16, .16), new T.MeshBasicMaterial({ transparent: true, map: canvasTex(64, 64, X => { X.fillStyle = '#fff'; X.font = '700 60px "Josefin Sans",sans-serif'; X.textAlign = 'center'; X.fillText(l, 32, 52); }) }), 0, -.2, .072); t.castShadow = false; s.add(t);
    });
    const wicks = [[-1.02, .3], [-.86, .2], [1.04, .24]].map(([x, h]) => { g.add(cyl(.065, .065, h, mat('#ffe7c4'), x, 1.78 + h / 2, .05, 14)); const f = ball(.035, glow('#ffd873'), x, 1.84 + h, .05, 10); f.scale.y = 1.8; g.add(f, halo('#ffb04a', .6, x, 1.84 + h, .08, .55)); return f; });
    return Object.assign(g, { flames, glowSprite: h, wicks });
  };
  const mirror = () => {
    const ring = mesh(new T.TorusGeometry(.58, .05, 12, 48), gloss('#d9a04a')), glass = mesh(new T.CircleGeometry(.57, 48), gloss('#ffe3d2', { metalness: .9, roughness: .12 }), 0, 0, .01);
    const g = group(ring, glass);
    for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2, L = i % 2 ? .2 : .3, r = cyl(.018, .012, L, gloss('#d9a04a'), Math.cos(a) * (.64 + L / 2), Math.sin(a) * (.64 + L / 2), 0, 6); r.rotation.z = a - PI / 2; g.add(r); }
    return g;
  };
  const plant = () => {
    const g = group(lathe([[0, 0], [.24, 0], [.33, .2], [.31, .5], [.26, .56], [.22, .5], [0, .5]], mat('#fff6ea')), cyl(.335, .32, .1, mat('#e2795a'), 0, .24, 0));
    const leaf = new T.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, up = 1.0 + (i % 5) * .26, out = .28 + (i % 3) * .16, m = mat(['#2f7d5b', '#3b9068', '#256a50'][i % 3]);
      const c = new T.QuadraticBezierCurve3(V(0, .5, 0), V(0, up * .9, 0), V(Math.cos(a) * out, up + .1, Math.sin(a) * out));
      g.add(mesh(new T.TubeGeometry(c, 8, .018, 5), m));
      const l = mesh(leaf, m, Math.cos(a) * (out + .16), up + .12, Math.sin(a) * (out + .16)); l.scale.set(.3, .035, .17); l.rotation.set(0, -a, -.5 + (i % 4) * .22, 'YXZ'); g.add(l);
    }
    return g;
  };
  const lamp = () => {
    const wood = mat('#8a5230'), g = group(), top = V(0, 1.75, 0);
    [0, 1, 2].forEach(i => { const a = i * PI * 2 / 3 + .5, b = V(Math.cos(a) * .42, 0, Math.sin(a) * .42), l = cyl(.028, .034, b.distanceTo(top), wood, ...b.clone().add(top).multiplyScalar(.5), 10); l.quaternion.setFromUnitVectors(V(0, 1, 0), top.clone().sub(b).normalize()); g.add(l); });
    const m = new T.MeshStandardMaterial({ color: '#fff0d6', emissive: '#ffb860', emissiveIntensity: .05, roughness: .9 });
    const p = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * PI; p.push([Math.max(.02, Math.sin(a) * .46 * (1 + .025 * Math.cos(i * PI))), -Math.cos(a) * .42]); }
    const s = lathe(p, m); s.position.y = 2.08; s.castShadow = false; g.add(s, cyl(.09, .09, .05, wood, 0, 2.5, 0));
    const h = halo('#ffb860', 2.6, 0, 2.08, 0, 0); g.add(h);
    return Object.assign(g, { shade: m, h, isOn: false });
  };
  const pouf = () => {
    const pts = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * PI; pts.push([Math.sin(a) ** .62 * .52, .29 - Math.cos(a) * .29]); }
    const o = lathe(pts, mat('#e9a33b', { roughness: 1 }), 72), p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + .045 * Math.abs(Math.sin(Math.atan2(z, x) * 9)); p.setX(i, x * k); p.setZ(i, z * k); }
    o.geometry.computeVertexNormals();
    const book = rbox(.5, .07, .36, .02, mat('#b32a48'), 0, .62, 0), b2 = rbox(.44, .06, .32, .02, mat('#fff3e4'), .02, .685, 0); book.rotation.y = .4; b2.rotation.y = .1;
    const cup = group(lathe([[0, 0], [.08, 0], [.1, .16], [.085, .16], [.075, .03], [0, .03]], mat('#fff')), cyl(.08, .08, .01, mat('#6a3520'), 0, .13, 0)); cup.position.set(.02, .715, 0);
    const hd = mesh(new T.TorusGeometry(.05, .016, 8, 16), mat('#fff'), .11, .08, 0); cup.add(hd);
    return group(o, book, b2, cup);
  };
  const star = r => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, R = i % 2 ? r * .46 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); } const g = new T.ExtrudeGeometry(s, { depth: .07, bevelSize: .025, bevelThickness: .025, bevelSegments: 2 }); g.center(); return g; };
  const BULBS = ['#ffd873', '#ff9a5c', '#fff1c9', '#ff6f7d'].map(c => new T.Color(c));
  const tree = () => {
    const g = group(), sway = group(); g.add(lathe([[0, 0], [.36, 0], [.42, .4], [.36, .4], [0, .36]], mat('#c98b5d', { roughness: 1 })), cyl(.09, .12, .5, mat('#6d3d26'), 0, .55, 0), sway);
    const tiers = [[1.12, 1.25, .62], [.94, 1.12, 1.2], [.73, 1, 1.76], [.5, .84, 2.3]];
    tiers.forEach(([r, h, y], k) => {
      const c = new T.ConeGeometry(r, h, 64, 8), p = c.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), Y = p.getY(i), z = p.getZ(i), u = .5 - Y / h, a = Math.atan2(z, x), q = 1 + .09 * u * u * Math.sin(a * 9 + k); p.setXYZ(i, x * q, Y - .1 * u * u * Math.cos(a * 9 + k) - u * u * .06, z * q); }
      c.computeVertexNormals(); sway.add(mesh(c, mat(['#1f6a4f', '#25775a', '#2c8463', '#33916d'][k], { roughness: 1 }), 0, y + h / 2, 0));
    });
    const at = (k, a, u) => { const [r, h, y] = tiers[k]; return V(Math.cos(a) * (r * u + .035), y + h * (1 - u), Math.sin(a) * (r * u + .035)); };
    const balls = [gloss('#c4223f'), gloss('#e6b04e'), gloss('#ffe3d2'), gloss('#e2795a')];
    for (let i = 0; i < 26; i++) { const k = i % 4, v = at(k, i * 2.399, .84 + (i % 3) * .05); sway.add(ball(.085 - k * .008, balls[(i + k) % 4], v.x, v.y - .05, v.z, 14)); }
    const N = 64, bulbs = new T.InstancedMesh(new T.SphereGeometry(.034, 8, 6), new T.MeshBasicMaterial({ toneMapped: false }), N), m = new T.Matrix4();
    for (let i = 0; i < N; i++) { const k = Math.floor(i / 16), u = .55 + ((i % 16) / 16) * .36, v = at(k, i * .98 + k, u); bulbs.setMatrixAt(i, m.makeTranslation(v.x, v.y, v.z)); bulbs.setColorAt(i, BULBS[i % 4]); }
    const st = mesh(star(.25), glow('#ffd566'), 0, 3.3, 0); st.rotation.y = PI / 4;
    sway.add(bulbs, st, halo('#ffc24d', 1.6, 0, 3.3, 0, .6));
    return Object.assign(g, { bulbs, star: st, sway });
  };
  const presents = () => {
    const g = group();
    [[.55, .4, .5, 0, 0, '#b32a48', '#ffd98c', .2], [.38, .56, .38, .56, .1, '#fff3e4', '#c4223f', -.3], [.34, .24, .34, .02, .02, '#e9a33b', '#fff3e4', .7]].forEach(([w, h, d, x, z, c, r, a], i) => {
      const y = i === 2 ? .41 : 0, m = mat(r, { roughness: .4 }), p = group(rbox(w, h, d, .03, mat(c), 0, h / 2, 0), rbox(w + .012, h + .012, .08, .02, m, 0, h / 2, 0), rbox(.08, h + .012, d + .012, .02, m, 0, h / 2, 0));
      [-1, 1].forEach(s => { const t = mesh(new T.TorusGeometry(.07, .022, 8, 18), m, s * .07, h + .06, 0); t.rotation.z = s * .5; p.add(t); });
      p.position.set(x, y, z); p.rotation.y = a; g.add(p);
    }); return g;
  };
  const garland = () => {
    const g = group(), pts = [];
    const sag = (a, b, n) => { for (let i = 0; i <= n; i++) { const u = i / n; pts.push(a.clone().lerp(b, u).add(V(0, -Math.sin(u * PI) * .42, 0))); } };
    sag(V(-2.8, 4.75, 2.95), V(-2.8, 4.75, .95), 9); sag(V(-2.8, 4.75, .95), V(-2.8, 4.75, -1), 9); sag(V(-2.8, 4.75, -1), V(-2.75, 4.75, -2.75), 7);
    sag(V(-2.75, 4.75, -2.75), V(-1, 4.75, -2.8), 7); sag(V(-1, 4.75, -2.8), V(.95, 4.75, -2.8), 9); sag(V(.95, 4.75, -2.8), V(2.95, 4.75, -2.8), 9);
    const wire = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, .014, 5), mat('#5a2331')); wire.castShadow = false;
    const bulbs = new T.InstancedMesh(new T.SphereGeometry(.06, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), pts.length), m = new T.Matrix4();
    pts.forEach((p, i) => { bulbs.setMatrixAt(i, m.makeScale(1, 1.35, 1).setPosition(p.x, p.y - .08, p.z)); bulbs.setColorAt(i, BULBS[i % 4]); if (i % 2) g.add(halo('#ffb45e', .55, p.x, p.y - .08, p.z, .5)); });
    g.add(wire, bulbs); return Object.assign(g, { bulbs });
  };
  const cat = () => {
    const g = group(), o = mat('#f0a35a', { roughness: 1 }), w = mat('#fff6ea', { roughness: 1 }), k = mat('#33131d', { roughness: .3 });
    const head = group(); const sk = ball(.36, o, 0, 0, 0, 28); sk.scale.set(1.1, .92, .95); head.add(sk);
    const mz = ball(.15, w, 0, -.1, .27); mz.scale.set(1.25, .85, .8); head.add(mz, ball(.035, mat('#d8546a'), 0, -.04, .39, 10));
    const ears = [-1, 1].map(s => { const e = mesh(new T.ConeGeometry(.14, .26, 4), o, s * .24, .32, 0); e.rotation.set(0, PI / 4, 0); e.rotation.z = -s * .28; const i = mesh(new T.ConeGeometry(.08, .17, 4), mat('#f7c0b0'), s * .235, .3, .05); i.rotation.copy(e.rotation); head.add(e, i); return e; });
    const eyes = [-1, 1].map(s => { const e = ball(.05, k, s * .145, .04, .315, 12); e.scale.y = 1.25; e.add(ball(.016, glow('#ffffff'), .012, .018, .042, 6)); head.add(e); return e; });
    [-1, 0, 1].forEach(s => { const b = rbox(.045, .13, .05, .02, mat('#c96f33'), s * .085, .3 - Math.abs(s) * .01, .16); b.rotation.x = -.75; head.add(b); });
    const hat = group(mesh(new T.ConeGeometry(.17, .36, 20), mat('#c4223f', { roughness: 1 }), 0, .18, 0), mesh(new T.TorusGeometry(.16, .045, 10, 24), w, 0, .01, 0), ball(.065, w, 0, .38, 0, 12)); hat.children[1].rotation.x = PI / 2; hat.position.set(0, .33, -.03); head.add(hat);
    const body = ball(.36, o, 0, -.42, -.12); body.scale.set(1, 1.1, .9);
    const paws = [-1, 1].map(s => { const p = ball(.1, w, s * .24, -.36, .33, 14); p.scale.set(1, .8, 1.25); return p; });
    g.add(head, body, ...paws); return Object.assign(g, { head, eyes, ears });
  };

  /* ---------- La carte ---------- */
  const cardTex = (d, back) => canvasTex(1024, 646, (x, w, h) => {
    const F = '"Josefin Sans","Avenir Next",Futura,sans-serif';
    x.fillStyle = back ? '#a3243f' : '#fff6ea'; x.fillRect(0, 0, w, h);
    if (back) { x.fillStyle = '#ffe6c9'; x.textAlign = 'center'; x.font = `700 118px ${F}`; x.fillText('Joyeux Noël !', w / 2, 330); x.font = `600 50px ${F}`; x.fillText('Léo', w / 2, 420); return; }
    // Petit village au pied de la carte
    x.fillStyle = '#f4c7a8'; x.beginPath(); x.moveTo(0, 470); x.quadraticCurveTo(300, 380, 560, 470); x.quadraticCurveTo(800, 400, 1024, 450); x.lineTo(1024, 646); x.lineTo(0, 646); x.fill();
    [[560, 150, '#b32a48'], [716, 118, '#e2795a'], [842, 176, '#a3243f']].forEach(([X, S, c]) => { const Y = 590 - S; x.fillStyle = c; x.fillRect(X, Y, S * .86, S); x.beginPath(); x.moveTo(X - 14, Y + 1); x.lineTo(X + S * .43, Y - S * .55); x.lineTo(X + S * .86 + 14, Y + 1); x.fill(); x.fillStyle = '#ffd98c'; x.fillRect(X + S * .16, Y + S * .22, S * .2, S * .24); x.fillRect(X + S * .5, Y + S * .22, S * .2, S * .24); });
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 580); x.quadraticCurveTo(500, 540, 1024, 584); x.lineTo(1024, 646); x.lineTo(0, 646); x.fill();
    x.fillStyle = '#e0a03a'; [[640, 90, 9], [770, 170, 6], [900, 80, 11], [950, 230, 7], [560, 220, 6], [830, 270, 5]].forEach(([X, Y, r]) => { x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); });
    x.fillStyle = '#a3243f'; x.textAlign = 'left'; x.font = `700 220px ${F}`; x.fillText(d.amount, 58, 262);
    x.fillStyle = '#3f0f20'; x.font = `700 50px ${F}`; x.fillText('Carte cadeau', 66, 342); x.font = `600 42px ${F}`; x.fillText(d.shop, 66, 396);
  });
  const card = d => {
    const W = 1.9, Hh = 1.2, r = .09, s = new T.Shape(), x = W / 2, y = Hh / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const face = new T.ShapeGeometry(s, 8), p = face.attributes.position, uv = face.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + .5, p.getY(i) / Hh + .5);
    const M = t => { const m = new T.MeshStandardMaterial({ map: t, color: '#ffffff', roughness: .5, envMapIntensity: .5 }); shiny.push(m); return m; };
    const core = mesh(new T.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false, curveSegments: 8 }), gloss('#e6b04e'), 0, 0, -.015);
    const a = mesh(face, M(cardTex(d)), 0, 0, .0165), b = mesh(face, M(cardTex(d, true)), 0, 0, -.0165); b.rotation.y = PI;
    return group(core, a, b);
  };

  return { mat, shiny, room, gift, rug, sofa, cushions, fire, mirror, plant, lamp, pouf, tree, presents, garland, cat, card, halo, spriteTex, BULBS, B, H, V, clamp, smooth };
})();
