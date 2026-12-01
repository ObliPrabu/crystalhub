/* Scene, arena, core, characters, weapons (visuals only). */
(function () {
  var W = CC.W;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 1400);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('gl').appendChild(renderer.domElement);
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  var hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(80, 140, 50); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 10; sc.far = 400;
  scene.add(sun); scene.add(sun.target);
  var coreLight = new THREE.PointLight(0x2fd8f7, 3, 120, 1.4); coreLight.position.set(0, 14, 0); scene.add(coreLight);

  function lam(c, o) { var m = new THREE.MeshLambertMaterial({ color: c }); if (o) for (var k in o) m[k] = o[k]; return m; }
  function box(w, h, d, mat, shadow) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = !!shadow; m.receiveShadow = true; return m; }
  CC.lam = lam; CC.box = box;

  /* ---- ground ---- */
  var A = W.ARENA;
  var far = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), lam(0x2f4a2c));
  far.rotation.x = -Math.PI / 2; far.position.y = -0.3; scene.add(far);

  function studTexture(hex) {
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
    var base = new THREE.Color(hex);
    g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, 64, 64);
    var hi = base.clone().offsetHSL(0, 0, 0.05), lo = base.clone().offsetHSL(0, 0, -0.06);
    g.fillStyle = '#' + lo.getHexString(); g.beginPath(); g.arc(32, 34, 10, 0, 7); g.fill();
    g.fillStyle = '#' + hi.getHexString(); g.beginPath(); g.arc(32, 32, 10, 0, 7); g.fill();
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(A * 2 / 4, A * 2 / 4);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4; return t;
  }
  var floorMat = new THREE.MeshLambertMaterial({ map: studTexture(0x59626d) });
  var floor = new THREE.Mesh(new THREE.BoxGeometry(A * 2, 1, A * 2), floorMat);
  floor.position.y = -0.5; floor.receiveShadow = true; scene.add(floor);

  /* ---- core pad + rings ---- */
  var pad = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.3, 48),
    new THREE.MeshStandardMaterial({ color: 0x0e2c42, emissive: 0x2fd8f7, emissiveIntensity: 0.35, roughness: 0.4 }));
  pad.position.y = 0.15; pad.receiveShadow = true; scene.add(pad);
  var ring = new THREE.Mesh(new THREE.TorusGeometry(24, 0.35, 8, 64), new THREE.MeshBasicMaterial({ color: 0x54e3ff }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.4; scene.add(ring);
  var ring2 = new THREE.Mesh(new THREE.TorusGeometry(12, 0.25, 8, 48), new THREE.MeshBasicMaterial({ color: 0x2a7ea6 }));
  ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.4; scene.add(ring2);

  /* ---- the Crystal Core ---- */
  var coreGroup = new THREE.Group(); scene.add(coreGroup);
  var ped = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 7, 3, 8), lam(0x39434f)); ped.position.y = 1.5; ped.castShadow = true; ped.receiveShadow = true; coreGroup.add(ped);
  var pedTop = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x123447, emissive: 0x2fd8f7, emissiveIntensity: 0.7, roughness: 0.35 }));
  pedTop.position.y = 3.2; coreGroup.add(pedTop);
  var crystalMat = new THREE.MeshStandardMaterial({ color: 0x54e3ff, emissive: 0x1fb9dd, emissiveIntensity: 1.2, roughness: 0.15, transparent: true, opacity: 0.95 });
  var crystal = new THREE.Mesh(new THREE.OctahedronGeometry(5.2), crystalMat);
  crystal.scale.set(1, 1.6, 1); crystal.position.y = 12; crystal.castShadow = true; coreGroup.add(crystal);
  var inner = new THREE.Mesh(new THREE.OctahedronGeometry(2.8), new THREE.MeshBasicMaterial({ color: 0xd9fbff }));
  inner.scale.set(1, 1.6, 1); inner.position.y = 12; coreGroup.add(inner);

  /* ---- walls, towers, torches, spawn gates ---- */
  var wallMat = lam(0x5b6b7d), capMat = lam(0x2fd8f7, { emissive: 0x1a7d99 });
  function wall(w, d, x, z) {
    var b = box(w, 14, d, wallMat); b.position.set(x, 7, z); scene.add(b);
    var t = box(w + 0.6, 1.2, d + 0.6, capMat); t.position.set(x, 14.6, z); t.receiveShadow = false; scene.add(t);
  }
  wall(A * 2 + 12, 6, 0, -A - 3); wall(A * 2 + 12, 6, 0, A + 3); wall(6, A * 2 + 12, -A - 3, 0); wall(6, A * 2 + 12, A + 3, 0);
  var torches = [];
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
    var tw = box(14, 34, 14, lam(0x6b7a8c), true); tw.position.set(s[0] * (A + 6), 17, s[1] * (A + 6)); scene.add(tw);
    var cap = box(16, 2, 16, capMat); cap.position.set(tw.position.x, 35, tw.position.z); scene.add(cap);
  });
  for (var i = -3; i <= 3; i++) {
    [[i * 100, -A + 6], [i * 100, A - 6], [-A + 6, i * 100], [A - 6, i * 100]].forEach(function (p) {
      var pil = box(3, 9, 3, lam(0x3c4654), false); pil.position.set(p[0], 4.5, p[1]); scene.add(pil);
      var fire = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), new THREE.MeshBasicMaterial({ color: 0xffa13a }));
      fire.position.set(p[0], 10.5, p[1]); scene.add(fire); torches.push(fire);
    });
  }
  var gateMat = new THREE.MeshStandardMaterial({ color: 0x57131c, emissive: 0xff4757, emissiveIntensity: 0.8, roughness: 0.5 });
  CC.spawnPoints = [[0, -W.SPAWN_DIST], [0, W.SPAWN_DIST], [-W.SPAWN_DIST, 0], [W.SPAWN_DIST, 0]];
  CC.spawnPoints.forEach(function (p) {
    var g = new THREE.Mesh(new THREE.BoxGeometry(24, 0.6, 24), gateMat); g.position.set(p[0], 0.3, p[1]); scene.add(g);
  });

  /* ---- sky decorations: stars for night ---- */
  var stars = new THREE.Points(
    (function () { var g = new THREE.BufferGeometry(), v = []; for (var i = 0; i < 500; i++) { var a = Math.random() * 6.28, e = 0.15 + Math.random() * 1.2, r = 1100; v.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g; })(),
    new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, fog: false }));
  scene.add(stars);

  CC.applyTheme = function (name) {
    var t = CC.THEMES[name]; if (!t) return;
    scene.background = new THREE.Color(t.sky);
    scene.fog = new THREE.Fog(t.fog, 220, 900);
    far.material.color.setHex(t.ground);
    floorMat.map = studTexture(t.plate); floorMat.needsUpdate = true;
    hemi.color.setHex(t.hemiSky); hemi.groundColor.setHex(t.hemiGround); hemi.intensity = t.hemi;
    sun.color.setHex(t.sun); sun.intensity = t.sunI;
    stars.visible = name === 'Night';
  };
  CC.applyTheme('Night');

  /* ---- avatar (classic blocky look) ---- */
  function faceTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d');
    g.fillStyle = '#f5cd30'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1a1a1a';
    g.beginPath(); g.ellipse(42, 52, 7, 11, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(86, 52, 7, 11, 0, 0, 7); g.fill();
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(64, 70, 24, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    var t = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function limb(w, h, d, mat, x, y, shadow) {
    var m = box(w, h, d, mat, shadow); m.geometry.translate(0, -h / 2, 0); m.position.set(x, y, 0); return m;
  }
  CC.buildAvatar = function () {
    var g = new THREE.Group();
    var yellow = lam(0xf5cd30), blue = lam(0x0d69ac), green = lam(0xa4bd47);
    var legL = limb(1, 2, 1, green, -0.5, 2, true), legR = limb(1, 2, 1, green, 0.5, 2, true);
    var torso = box(2, 2, 1, blue, true); torso.position.y = 3;
    var armL = limb(1, 2, 1, yellow, -1.5, 4, true), armR = limb(1, 2, 1, yellow, 1.5, 4, true);
    var side = lam(0xf5cd30), face = new THREE.MeshLambertMaterial({ map: faceTexture() });
    var head = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), [side, side, side, side, face, side]); head.position.y = 4.5; head.castShadow = true;
    var hand = new THREE.Group(); hand.position.set(0, -1.7, 0); armR.add(hand);
    g.add(legL, legR, torso, armL, armR, head);
    g.userData = { legL: legL, legR: legR, armL: armL, armR: armR, hand: hand };
    return g;
  };

  /* ---- weapon meshes (parts copied from WeaponManager LOOKS; handle +Z = blade end, guns point to -Z) ---- */
  function part(grp, sx, sy, sz, color, x, y, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshLambertMaterial({ color: color })); m.position.set(x, y, z); m.castShadow = true; grp.add(m); return m;
  }
  CC.buildWeaponMesh = function (id) {
    var g = new THREE.Group(), muzzle = null;
    function mz(sx, sy, sz, col, x, y, z) { muzzle = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color: col })); muzzle.position.set(x, y, z); g.add(muzzle); }
    if (id === 'Sword') { part(g, .5, .5, 4, 0xc8c8d7, 0, 0, 0); }
    else if (id === 'Katana') { part(g, .3, .35, 4.8, 0xe1e1f0, 0, 0, 0); part(g, .42, .45, 1.4, 0x8c1e28, 0, 0, -1.7); part(g, 1.1, .2, .25, 0xf0be3c, 0, 0, -.9); }
    else if (id === 'Axe') { part(g, .4, .4, 4, 0x78502d, 0, 0, 0); part(g, 1.7, .35, 1.4, 0xaaafbe, .8, 0, 1.5); part(g, .3, .3, .9, 0xaaafbe, -.4, 0, 1.5); }
    else if (id === 'Hammer') { part(g, .45, .45, 4.2, 0x78502d, 0, 0, 0); part(g, 1.3, 1.3, 2.2, 0x6e7382, 0, 0, 1.9); }
    else if (id === 'Blaster') { part(g, .6, .9, 2, 0x2d2d37, 0, 0, 0); mz(.3, .3, .4, 0xffc828, 0, .1, -1.1); }
    else if (id === 'Rapid') { part(g, .5, .8, 2.2, 0x28466e, 0, 0, 0); part(g, .4, 1, .5, 0x1e1e28, 0, -.8, .1); mz(.3, .3, .4, 0x50dcff, 0, .1, -1.2); }
    else if (id === 'Scatter') { part(g, .7, .8, 2.8, 0x6e4628, 0, 0, 0); part(g, .6, .6, 1.2, 0x28282f, 0, .1, -1.8); mz(.45, .45, .3, 0xff8c28, 0, .1, -2.55); }
    else if (id === 'Longshot') { part(g, .45, .6, 3.6, 0x285032, 0, 0, 0); part(g, .35, .35, 1.2, 0x0f0f14, 0, .5, -.3); mz(.25, .25, .4, 0xff4646, 0, .1, -2); }
    g.userData.muzzle = muzzle; return g;
  };

  /* ---- monsters: blocky, all one colour like the Roblox enemies ---- */
  function labelSprite(text, w, h, font, fill) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
    g.font = font; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, w / 2, h * .7); g.fillStyle = fill; g.fillText(text, w / 2, h * .7);
    return c;
  }
  CC.buildMonster = function (kind) {
    var g = new THREE.Group(), col = lam(kind.color), dark = lam(new THREE.Color(kind.color).multiplyScalar(0.75).getHex());
    var eye = new THREE.MeshBasicMaterial({ color: 0x14181d });
    var legL = limb(1, 2, 1, dark, -0.5, 2), legR = limb(1, 2, 1, dark, 0.5, 2);
    var torso = box(2, 2, 1, col); torso.position.y = 3;
    var armL = limb(1, 2, 1, col, -1.5, 4), armR = limb(1, 2, 1, col, 1.5, 4);
    var head = box(2, 1, 1, col); head.position.y = 4.5;
    var e1 = new THREE.Mesh(new THREE.BoxGeometry(.28, .3, .06), eye); e1.position.set(-.45, 4.55, .52);
    var e2 = e1.clone(); e2.position.x = .45;
    var mouth = new THREE.Mesh(new THREE.BoxGeometry(.7, .12, .06), eye); mouth.position.set(0, 4.15, .52);
    armL.rotation.x = armR.rotation.x = -1.35; // zombie arms out
    g.add(legL, legR, torso, armL, armR, head, e1, e2, mouth);
    if (kind.exploder) { var pack = box(1.4, 1.2, .5, lam(0xffe14a, { emissive: 0x884400 })); pack.position.set(0, 3.2, -.8); g.add(pack); }
    if (kind.boss) { var crown = box(2.2, .5, 1.2, lam(0xffd23c, { emissive: 0x665500 })); crown.position.y = 5.2; g.add(crown); }
    g.scale.setScalar(kind.scale);
    g.userData = { legL: legL, legR: legR, armL: armL, armR: armR };
    return g;
  };
  // floating name + health bar over an enemy
  CC.makeBar = function (kind) {
    var c = document.createElement('canvas'); c.width = 192; c.height = 56;
    var tex = new THREE.CanvasTexture(c); if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    spr.scale.set(8 * kind.scale + 3, (8 * kind.scale + 3) * 56 / 192, 1);
    spr.userData = { canvas: c, tex: tex };
    CC.drawBar(spr, kind, 1, false); return spr;
  };
  CC.drawBar = function (spr, kind, frac, showBar) {
    var c = spr.userData.canvas, g = c.getContext('2d'); g.clearRect(0, 0, 192, 56);
    if (kind.name !== 'Zombie') { g.font = '800 24px Rubik, sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(kind.name, 96, 24); g.fillStyle = kind.boss ? '#e0a8ff' : '#fff'; g.fillText(kind.name, 96, 24); }
    if (showBar) {
      g.fillStyle = 'rgba(8,12,18,.85)'; g.fillRect(16, 32, 160, 16);
      g.fillStyle = frac > .5 ? '#42d96b' : frac > .25 ? '#ffcb2e' : '#ff4757'; g.fillRect(19, 35, 154 * Math.max(0, frac), 10);
    }
    spr.userData.tex.needsUpdate = true;
  };

  /* ---- turret ---- */
  CC.buildTurret = function () {
    var g = new THREE.Group();
    var base = box(3.5, 2, 3.5, new THREE.MeshStandardMaterial({ color: 0x3c3c46, metalness: .6, roughness: .5 }), true); base.position.y = 1;
    var head = new THREE.Group(); head.position.y = 2.7;
    var hb = box(2.2, 1.4, 2.6, new THREE.MeshStandardMaterial({ color: 0x46c8ff, emissive: 0x2288cc, emissiveIntensity: 1 }), true); head.add(hb);
    var bar = box(.6, .6, 2.2, lam(0x282832)); bar.position.z = 2.4; head.add(bar);
    g.add(base, head); g.userData = { head: head, muzzle: bar }; return g;
  };

  CC.scene = scene; CC.camera = camera; CC.renderer = renderer; CC.sun = sun; CC.coreGroup = coreGroup;
  CC.crystal = crystal; CC.inner = inner; CC.coreLight = coreLight; CC.torches = torches; CC.crystalMat = crystalMat;
})();
