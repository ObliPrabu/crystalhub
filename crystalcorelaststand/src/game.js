/* Crystal Core: Last Stand — browser version. Same rules and numbers as the Roblox game. */
(function () {
  var W = CC.W, S = CC.SHOP, scene = CC.scene, camera = CC.camera, THREEv = THREE;
  var $ = function (id) { return document.getElementById(id); };
  var rnd = Math.random;

  /* ================= audio (tiny synth, no files) ================= */
  var actx = null, soundOn = true;
  function ac() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
  function tone(f, d, type, vol, slide) {
    if (!soundOn || !ac()) return;
    var t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
    g.gain.setValueAtTime(vol || .05, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d);
  }
  function noise(d, vol) {
    if (!soundOn || !ac()) return;
    var n = Math.floor(actx.sampleRate * d), b = actx.createBuffer(1, n, actx.sampleRate), x = b.getChannelData(0);
    for (var i = 0; i < n; i++) x[i] = (rnd() * 2 - 1) * (1 - i / n);
    var s = actx.createBufferSource(), g = actx.createGain(); s.buffer = b; g.gain.value = vol || .15; s.connect(g); g.connect(actx.destination); s.start();
  }
  var SFX = {
    shoot: function (id) { tone(id === 'Longshot' ? 140 : id === 'Scatter' ? 110 : 520, .12, 'square', .05, .35); },
    swing: function () { tone(300, .1, 'sawtooth', .03, 1.8); },
    hit: function () { tone(180, .06, 'square', .04, .6); },
    kill: function () { tone(330, .08, 'triangle', .05, 1.6); },
    coin: function () { tone(880, .07, 'square', .03); setTimeout(function () { tone(1320, .08, 'square', .03); }, 60); },
    core: function () { tone(90, .25, 'sawtooth', .09, .5); },
    hurt: function () { tone(220, .18, 'sawtooth', .07, .5); },
    boom: function () { noise(.5, .25); tone(70, .4, 'sawtooth', .1, .4); },
    roar: function () { tone(70, .9, 'sawtooth', .1, 1.5); },
    alarm: function () { tone(740, .25, 'square', .04, .8); },
    reload: function () { tone(260, .06, 'square', .04); setTimeout(function () { tone(390, .06, 'square', .04); }, 140); },
    buy: function () { tone(520, .06, 'triangle', .06); setTimeout(function () { tone(780, .09, 'triangle', .06); }, 70); },
    pick: function () { tone(660, .1, 'triangle', .06, 1.8); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, .25, 'triangle', .07); }, i * 140); }); },
    lose: function () { [330, 262, 196, 130].forEach(function (f, i) { setTimeout(function () { tone(f, .3, 'sawtooth', .06); }, i * 200); }); }
  };

  /* ================= state ================= */
  var G = { phase: 'menu', diff: null, diffName: '', endless: false, endMin: 0, wave: 0, alive: 0, kills: 0, coins: 0, dmgLevel: 0,
    coreHp: 0, coreMax: 1, timeLeft: 0, theme: 'Night', spawnQ: 0, spawnT: 0, waveState: 'delay', delayT: 0, bossPending: false, paused: false, time: 0, reached: 0, totalCoins: 0 };
  var P = { x: 0, y: 0, z: 40, vy: 0, hp: W.PLAYER_HP, dead: 0, face: 0, walk: 0, grounded: true, speedT: 0, shieldT: 0, doubleT: 0, dmgT: 0, dmgBoost: 1, swing: 0, flash: 0 };
  var enemies = [], turrets = [], orbs = [], crates = [], blobs = [], fx = [];
  var inv = {};            // weapon id -> { owned, level, mag, ammo, reserve, reloading }
  var order = [];          // owned ids in hotbar order
  var cur = 'Sword';
  var keys = {}, mouse = { dx: 0, dy: 0, down: false, nx: 0, ny: 0, locked: false }, cam = { yaw: Math.PI, pitch: 0.35, dist: 13 };
  var joy = { x: 0, y: 0 }, touchFire = false, isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  var lastAtk = -9, alarmT = 0, best = {};
  try { best = JSON.parse(localStorage.getItem('ccls_best') || '{}'); } catch (e) {}

  var avatar = CC.buildAvatar(); scene.add(avatar); avatar.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  var weaponMeshes = {}, heldMesh = null;
  var shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe15a, transparent: true, opacity: .25, depthWrite: false }));
  shieldBubble.visible = false; scene.add(shieldBubble);

  function toast(t) {
    var d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('toasts').appendChild(d);
    while ($('toasts').children.length > 4) $('toasts').removeChild($('toasts').firstChild);
    setTimeout(function () { d.style.transition = 'opacity .4s'; d.style.opacity = 0; setTimeout(function () { d.remove(); }, 400); }, 3200);
  }

  /* ================= weapons / inventory ================= */
  function resetInventory() {
    inv = {}; order = [];
    CC.WEAPONS.forEach(function (w) {
      var starter = w.price === 0;
      inv[w.id] = { owned: starter, level: 0, mag: 0, ammo: w.kind === 'gun' ? w.s.MagSize : 0, reserve: w.kind === 'gun' ? w.s.StartReserve : 0, reloading: 0 };
      if (starter) order.push(w.id);
    });
    cur = 'Sword'; equip('Sword'); buildHotbar();
  }
  function wdef() { return CC.WEAPON_BY_ID[cur]; }
  function magOf(id) { return CC.magSizeAt(CC.WEAPON_BY_ID[id], inv[id].mag); }
  function weaponDamage(id) {
    var w = CC.WEAPON_BY_ID[id], base = CC.damageAt(w, inv[id].level);
    return Math.max(1, Math.round(base * (1 + 0.25 * G.dmgLevel) * P.dmgBoost));
  }
  function equip(id) {
    if (!inv[id] || !inv[id].owned) return;
    if (cur && inv[cur]) inv[cur].reloading = 0;
    cur = id;
    if (heldMesh) { heldMesh.parent && heldMesh.parent.remove(heldMesh); }
    if (!weaponMeshes[id]) weaponMeshes[id] = CC.buildWeaponMesh(id);
    heldMesh = weaponMeshes[id];
    var w = CC.WEAPON_BY_ID[id], hand = avatar.userData.hand;
    heldMesh.position.set(0, 0, 0); heldMesh.rotation.set(0, 0, 0);
    if (w.kind === 'melee') { heldMesh.rotation.x = -Math.PI / 2; heldMesh.position.set(0, 0.2, 1.5); }  // blade points forward when arm is raised
    else { heldMesh.rotation.y = 0; heldMesh.position.set(0, 0, -0.3); }
    hand.add(heldMesh);
    refreshHotbar();
  }
  function startReload() {
    var w = wdef(), s = inv[cur];
    if (w.kind !== 'gun' || s.reloading > 0 || s.ammo >= magOf(cur) || s.reserve <= 0) return;
    s.reloading = w.s.ReloadTime; SFX.reload();
  }
  function cycle(dir) {
    var i = order.indexOf(cur); i = (i + dir + order.length) % order.length; equip(order[i]);
  }
  function buildHotbar() {
    var h = $('hotbar'); h.innerHTML = '';
    order.forEach(function (id, i) {
      var d = document.createElement('div'); d.className = 'slot'; d.id = 'slot_' + id;
      d.innerHTML = (i + 1) + ' · ' + CC.WEAPON_BY_ID[id].name + '<small></small>';
      d.onclick = function () { equip(id); }; h.appendChild(d);
    });
    refreshHotbar();
  }
  function refreshHotbar() {
    order.forEach(function (id) {
      var d = $('slot_' + id); if (!d) return; d.className = 'slot' + (id === cur ? ' on' : '');
      var w = CC.WEAPON_BY_ID[id], s = inv[id];
      d.querySelector('small').textContent = w.kind === 'gun' ? (s.ammo + ' / ' + s.reserve) : 'Lv ' + (s.level + 1);
    });
    var w = wdef(), s = inv[cur];
    $('ammo').textContent = w.kind === 'gun' ? (s.reloading > 0 ? 'RELOADING…' : s.ammo + ' / ' + s.reserve) : '';
    $('crosshair').className = w.kind === 'gun' ? 'on' : '';
  }

  /* ================= round control ================= */
  function showMenu() {
    G.phase = 'menu'; $('menu').hidden = false; $('hud').hidden = true; $('endScreen').hidden = true;
    var b = ''; if (best.Easy || best.Hard || best.Impossible) b = 'Best waves — Easy ' + (best.Easy || 0) + ' · Hard ' + (best.Hard || 0) + ' · Impossible ' + (best.Impossible || 0);
    if (best.Endless) b += (b ? ' · ' : '') + 'Endless ' + best.Endless;
    $('bestLine').textContent = b;
    enemies.forEach(function (e) { removeEnemy(e); }); enemies = []; clearTurrets(); clearOrbs(); blobs.forEach(function (b) { scene.remove(b.m); }); blobs = [];
    CC.coreGroup.visible = true;
  }
  var chosenDiff = 'Easy';
  function buildMenu() {
    var d = $('diffs'); d.innerHTML = '';
    Object.keys(CC.DIFFICULTIES).forEach(function (n) {
      var c = CC.DIFFICULTIES[n], b = document.createElement('button'); b.className = 'diff ' + n + (n === chosenDiff ? ' sel' : '');
      b.innerHTML = '<b>' + n + '</b><small>Core HP ' + c.coreHealth + '<br>Enemy damage x' + c.enemyDamage + '<br>' + c.reward + ' coins per kill (base)<br>Reach wave ' + c.goalWaves + ' to win</small>';
      b.onclick = function () { chosenDiff = n; startRound(n, false, 0); };
      b.onmouseenter = function () { chosenDiff = n; Array.prototype.forEach.call(d.children, function (x) { x.classList.toggle('sel', x === b); }); };
      d.appendChild(b);
    });
  }
  $('endBtn').onclick = function () {
    var m = Math.min(60, Math.max(1, Math.floor(+$('endMin').value || 10)));
    startRound(chosenDiff, true, m);
  };

  function startRound(name, endless, minutes) {
    ac();
    G.diffName = name; G.diff = Object.assign({}, CC.DIFFICULTIES[name]); G.endless = endless; G.endMin = minutes;
    if (endless) { G.diff.goalWaves = Infinity; G.diff.timeLimit = minutes * 60; }
    G.wave = 0; G.alive = 0; G.kills = 0; G.coins = 0; G.totalCoins = 0; G.dmgLevel = 0; G.coreMax = G.diff.coreHealth; G.coreHp = G.diff.coreHealth;
    G.timeLeft = G.diff.timeLimit; G.waveState = 'delay'; G.delayT = W.FIRST_WAVE_DELAY; G.spawnQ = 0; G.over = false; G.won = false; G.time = 0;
    P.x = 0; P.z = 40; P.y = 0; P.vy = 0; P.hp = W.PLAYER_HP; P.dead = 0; P.speedT = P.shieldT = P.doubleT = P.dmgT = 0; P.dmgBoost = 1;
    cam.yaw = Math.PI; cam.pitch = 0.35;
    enemies.forEach(removeEnemy); enemies = []; clearTurrets(); clearOrbs(); blobs.forEach(function (b) { scene.remove(b.m); }); blobs = [];
    resetInventory(); resetCrates();
    var themes = Object.keys(CC.THEMES), t; do { t = themes[Math.floor(rnd() * themes.length)]; } while (t === G.theme && themes.length > 1);
    G.theme = t; CC.applyTheme(t);
    $('menu').hidden = true; $('endScreen').hidden = true; $('hud').hidden = false; $('touch').hidden = !isTouch;
    G.phase = 'play'; closePanels();
    toast(endless ? 'ENDLESS ' + name + ' - survive ' + minutes + ' min. How many waves can you clear?' : name + ' mode - reach wave ' + G.diff.goalWaves + ' within ' + Math.floor(G.diff.timeLimit / 60) + ' minutes!');
    setTimeout(function () { toast('Map: ' + CC.THEMES[t].label); }, 1500);
  }

  function endRound(won) {
    if (G.over) return; G.over = true; G.won = won; G.phase = 'over';
    var reached = (won && !G.endless) ? G.wave : Math.max(0, G.wave - 1);
    G.reached = reached;
    var key = G.endless ? 'Endless' : G.diffName;
    if (reached > (best[key] || 0)) { best[key] = reached; try { localStorage.setItem('ccls_best', JSON.stringify(best)); } catch (e) {} }
    won ? SFX.win() : SFX.lose();
    if (!won) SFX.boom();
    setTimeout(function () {
      $('endScreen').hidden = false;
      $('endTitle').textContent = G.endless ? (won ? "TIME'S UP!" : 'GAME OVER') : (won ? 'VICTORY!' : 'GAME OVER');
      $('endText').textContent = G.endless ? ('Endless ' + G.diffName + ' (' + G.endMin + ' min) — you cleared ' + reached + ' waves.')
        : won ? 'You survived ' + G.wave + ' waves. The Crystal Core is safe!' : 'The Crystal Core fell. You survived ' + reached + ' waves on ' + G.diffName + '.';
      $('endStats').innerHTML = '<div><b>' + reached + '</b><span>Waves</span></div><div><b>' + G.kills + '</b><span>Defeated</span></div><div><b>' + G.totalCoins + '</b><span>Coins earned</span></div>';
    }, 1200);
  }
  $('againBtn').onclick = showMenu;

  /* ================= enemies ================= */
  function spawnEnemy(kind) {
    var sp = CC.spawnPoints[Math.floor(rnd() * 4)];
    var x = sp[0] + (rnd() * 16 - 8), z = sp[1] + (rnd() * 16 - 8);
    var d = G.diff, hp = Math.max(1, Math.floor((d.hpBase + G.wave * d.hpPerWave) * kind.hp));
    var mesh = CC.buildMonster(kind); mesh.position.set(x, 0, z); scene.add(mesh);
    var bar = CC.makeBar(kind); scene.add(bar);
    var e = { kind: kind, x: x, z: z, hp: hp, max: hp, speed: Math.min(d.speedBase + G.wave, d.speedMax) * kind.speed,
      coreDmg: Math.max(1, Math.floor(d.enemyDamage * kind.dmg + 0.5)), plDmg: Math.min(40, Math.max(1, Math.floor(d.playerDamage * kind.dmg + 0.5))),
      reward: Math.max(1, Math.floor(d.reward * kind.reward)), meleeRange: 5 + kind.scale * 1.5, r: 2.2 * kind.scale, h: 5 * kind.scale,
      coreAtk: 0, plAtk: 0, rangedAtk: rnd() * 1.5, mesh: mesh, bar: bar, showBar: false, walk: rnd() * 6, flash: 0, dying: 0, growl: 1 + rnd() * 2, fuse: 0 };
    enemies.push(e); G.alive++;
    if (kind.boss) SFX.roar();
    return e;
  }
  function removeEnemy(e) { scene.remove(e.mesh); scene.remove(e.bar); }
  function killEnemy(e, noReward, byPlayer) {
    if (e.dead) return; e.dead = true; G.alive--; e.dying = 0.5;
    if (!noReward) {
      var mult = P.doubleT > 0 ? 2 : 1; G.coins += e.reward * mult; G.totalCoins += e.reward * mult;
      if (byPlayer !== false) G.kills++; SFX.kill();
      if (e.kind.boss || rnd() < 0.08) dropOrb(e.x, e.z, CC.POWERUPS[Math.floor(rnd() * CC.POWERUPS.length)]);
    }
    spark(e.x, 2.5 * e.kind.scale, e.z, e.kind.color, 10);
    e.bar.visible = false;
  }
  function hurtEnemy(e, dmg, byPlayer) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 0.12; e.showBar = true; CC.drawBar(e.bar, e.kind, e.hp / e.max, true);
    spark(e.x, 3 * e.kind.scale, e.z, 0xffffff, 3); SFX.hit();
    if (e.hp <= 0) killEnemy(e, false, byPlayer);
  }
  function damageCore(n) {
    if (G.over) return;
    G.coreHp = Math.max(0, G.coreHp - n); SFX.core(); CC.crystalMat.emissiveIntensity = 3;
    if (G.coreHp <= 0) endRound(false);
  }
  function hurtPlayer(n) {
    if (P.dead > 0 || P.shieldT > 0 || G.over) return;
    P.hp -= n; P.flash = 0.2; SFX.hurt();
    if (P.hp <= 0) { P.hp = 0; P.dead = W.RESPAWN; P.vy = 0; }
  }
  function explode(e) {
    var rad = 12;
    if (dist2(P.x, P.z, e.x, e.z) <= rad * rad) hurtPlayer(Math.min(80, e.plDmg * 2));
    if (Math.sqrt(dist2(0, 0, e.x, e.z)) <= rad + 8 + 6) damageCore(e.coreDmg * 3);
    SFX.boom(); spark(e.x, 3, e.z, 0xff8a28, 40); spark(e.x, 3, e.z, 0xffe14a, 20);
    var ring = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff8a28, transparent: true, opacity: .5, depthWrite: false }));
    ring.position.set(e.x, 3, e.z); scene.add(ring); fx.push({ m: ring, life: .3, max: .3, kind: 'ring' });
    killEnemy(e, true, false);
  }
  function dist2(ax, az, bx, bz) { return (ax - bx) * (ax - bx) + (az - bz) * (az - bz); }

  function updateEnemies(dt) {
    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i];
      if (e.dead) {
        e.dying -= dt; e.mesh.rotation.x = Math.min(1.5, e.mesh.rotation.x + dt * 6); e.mesh.position.y = Math.max(-0.5, e.mesh.position.y - dt * 2);
        if (e.dying <= 0) { removeEnemy(e); enemies.splice(i, 1); }
        continue;
      }
      var k = e.kind, now = G.time;
      e.growl -= dt; if (e.growl <= 0) { e.growl = 3 + rnd() * 3; if (dist2(P.x, P.z, e.x, e.z) < 100 * 100) tone(k.pitch * 110, .35, 'sawtooth', .015, .8); }
      var pd = Math.sqrt(dist2(P.x, P.z, e.x, e.z)), chase = P.dead <= 0 && pd <= W.AGGRO_RANGE;
      var tx, tz, move = true, dd;
      if (chase) {
        tx = P.x; tz = P.z;
        if (k.ranged && pd <= W.RANGED_RANGE) { move = false; shoot(e, P.x, P.z, true); }
        else if (pd <= e.meleeRange) {
          move = false;
          if (k.exploder) { explode(e); continue; }
          if (now - e.plAtk >= W.PLAYER_ATTACK_COOLDOWN) { e.plAtk = now; hurtPlayer(e.plDmg); }
        }
      } else {
        tx = 0; tz = 0; dd = Math.sqrt(e.x * e.x + e.z * e.z);
        if (k.ranged && dd <= W.RANGED_RANGE) { move = false; shoot(e, 0, 0, false); }
        else if (dd <= W.ATTACK_RANGE + k.scale * 2) {
          move = false;
          if (k.exploder) { explode(e); continue; }
          if (now - e.coreAtk >= W.ATTACK_COOLDOWN) { e.coreAtk = now; damageCore(e.coreDmg); e.armSwing = 0.25; }
        }
      }
      var dx = tx - e.x, dz = tz - e.z, l = Math.sqrt(dx * dx + dz * dz) || 1;
      if (move) { e.x += dx / l * e.speed * dt; e.z += dz / l * e.speed * dt; e.walk += dt * e.speed * 0.5; }
      // soft separation so they don't stack
      for (var j = 0; j < enemies.length; j += 3) {
        var o = enemies[(i + j + 1) % enemies.length]; if (o === e || o.dead) continue;
        var sx = e.x - o.x, sz = e.z - o.z, sd = sx * sx + sz * sz, mn = (e.r + o.r) * 0.7;
        if (sd < mn * mn && sd > 0.0001) { var s = Math.sqrt(sd); e.x += sx / s * dt * 6; e.z += sz / s * dt * 6; }
      }
      e.mesh.position.set(e.x, 0, e.z);
      e.mesh.rotation.y = Math.atan2(dx, dz);
      var sw = Math.sin(e.walk * 2) * 0.7; e.mesh.userData.legL.rotation.x = move ? sw : 0; e.mesh.userData.legR.rotation.x = move ? -sw : 0;
      if (e.armSwing > 0) { e.armSwing -= dt; e.mesh.userData.armL.rotation.x = e.mesh.userData.armR.rotation.x = -1.35 + Math.sin(e.armSwing * 25) * .7; }
      if (e.flash > 0) { e.flash -= dt; e.mesh.scale.setScalar(k.scale * (1 + e.flash * 0.6)); }
      if (k.exploder) e.mesh.scale.setScalar(k.scale * (1 + Math.sin(G.time * 12) * 0.06));
      e.bar.visible = e.showBar || k.name !== 'Zombie';
      e.bar.position.set(e.x, 5.3 * k.scale + 1.6, e.z);
    }
  }
  function shoot(e, tx, tz, atPlayer) {
    if (G.time - e.rangedAtk < W.RANGED_COOLDOWN) return; e.rangedAtk = G.time;
    var m = new THREE.Mesh(new THREE.SphereGeometry(.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0x78ff5a })); m.position.set(e.x, 4, e.z); scene.add(m);
    blobs.push({ m: m, x0: e.x, z0: e.z, x1: tx, z1: tz, t: 0, atPlayer: atPlayer, dmg: e.plDmg, cdmg: e.coreDmg });
    tone(300, .15, 'sine', .04, 2);
  }
  function updateBlobs(dt) {
    for (var i = blobs.length - 1; i >= 0; i--) {
      var b = blobs[i]; b.t += dt / 0.7; var t = Math.min(1, b.t);
      b.m.position.set(b.x0 + (b.x1 - b.x0) * t, 4 + Math.sin(t * Math.PI) * 5 - t * 2, b.z0 + (b.z1 - b.z0) * t);
      if (t >= 1) {
        scene.remove(b.m); blobs.splice(i, 1);
        if (G.over) continue;
        if (b.atPlayer) { if (P.dead <= 0 && dist2(P.x, P.z, b.x1, b.z1) < 49) hurtPlayer(b.dmg); }
        else damageCore(b.cdmg);
        spark(b.x1, 1, b.z1, 0x78ff5a, 6);
      }
    }
  }

  /* ================= waves ================= */
  function updateWaves(dt) {
    var d = G.diff;
    G.timeLeft -= dt;
    if (G.timeLeft <= 0) { endRound(true); return; }
    if (G.waveState === 'delay') {
      G.delayT -= dt;
      if (G.delayT <= 0) {
        G.wave++; var boss = G.wave % W.BOSS_EVERY === 0;
        toast(boss ? 'WAVE ' + G.wave + ' - BOSS INCOMING!' : 'Wave ' + G.wave);
        G.spawnQ = Math.min(d.countBase + G.wave * d.countPerWave, W.MAX_ENEMIES_PER_WAVE); G.spawnT = 0; G.bossPending = boss; G.waveState = 'spawn';
      }
    } else if (G.waveState === 'spawn') {
      G.spawnT -= dt;
      if (G.spawnT <= 0) {
        if (G.spawnQ > 0) { spawnEnemy(CC.pickType(G.wave)); G.spawnQ--; G.spawnT = 1; }
        else { if (G.bossPending) { spawnEnemy(CC.ENEMY_TYPES.Boss); G.bossPending = false; } G.waveState = 'clear'; }
      }
    } else if (G.waveState === 'clear') {
      if (G.alive <= 0) {
        toast('Wave ' + G.wave + ' cleared!');
        if (G.wave >= d.goalWaves) { endRound(true); return; }
        G.waveState = 'delay'; G.delayT = d.betweenWaves;
      }
    }
  }

  /* ================= shooting / melee ================= */
  var ray = new THREE.Raycaster(), v3 = new THREE.Vector3(), v3b = new THREE.Vector3();
  function aimPoint() {
    // target point under the crosshair / mouse
    var nx = mouse.locked || isTouch ? 0 : mouse.nx, ny = mouse.locked || isTouch ? 0 : mouse.ny;
    ray.setFromCamera({ x: nx, y: ny }, camera);
    var best = null, bd = 1e9;
    for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.dead) continue; var t = rayHit(ray.ray.origin, ray.ray.direction, e, 1.15); if (t !== null && t < bd) { bd = t; best = e; } }
    if (best) return ray.ray.at(bd, new THREE.Vector3());
    var o = ray.ray.origin, dr = ray.ray.direction;
    if (dr.y < -0.001) { var t2 = (2 - o.y) / dr.y; if (t2 > 5 && t2 < 700) return ray.ray.at(t2, new THREE.Vector3()); }
    return ray.ray.at(300, new THREE.Vector3());
  }
  // closest hit distance along a ray against an enemy's body sphere
  function rayHit(o, d, e, pad) {
    var cx = e.x - o.x, cy = e.h * 0.5 - o.y, cz = e.z - o.z, t = cx * d.x + cy * d.y + cz * d.z; if (t < 0) return null;
    var px = o.x + d.x * t - e.x, py = o.y + d.y * t - e.h * 0.5, pz = o.z + d.z * t - e.z, rr = e.r * (pad || 1);
    var dy = Math.max(0, Math.abs(py) - e.h * 0.25); // tall capsule-ish
    return (px * px + dy * dy + pz * pz) <= rr * rr ? t : null;
  }
  function muzzlePos() {
    var m = heldMesh && heldMesh.userData.muzzle; if (m) { m.getWorldPosition(v3b); return v3b.clone(); }
    return new THREE.Vector3(P.x, 3.5, P.z);
  }
  function fireGun() {
    var w = wdef(), s = inv[cur]; if (w.kind !== 'gun' || P.dead > 0 || G.over) return;
    if (G.time - lastAtk < w.s.FireRate) return;
    if (s.reloading > 0) return;
    if (s.ammo <= 0) { startReload(); return; }
    lastAtk = G.time; s.ammo--; if (s.ammo <= 0) startReload();
    var tgt = aimPoint(), org = muzzlePos(), dir = tgt.clone().sub(org);
    if (dir.length() < 6) { camera.getWorldDirection(dir); }
    dir.normalize();
    P.face = Math.atan2(dir.x, dir.z);
    var dmg = weaponDamage(cur), pellets = w.s.Pellets;
    for (var p = 0; p < pellets; p++) {
      var d = dir.clone();
      if (w.s.Spread > 0) { var sp = w.s.Spread * Math.PI / 180; d.x += (rnd() * 2 - 1) * sp; d.y += (rnd() * 2 - 1) * sp * .6; d.z += (rnd() * 2 - 1) * sp; d.normalize(); }
      var hit = null, hd = w.s.Range;
      for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (e.dead) continue; var t = rayHit(org, d, e, 1); if (t !== null && t < hd) { hd = t; hit = e; } }
      tracer(org, d, hit ? hd : Math.min(hd, w.s.Range), w);
      if (hit) hurtEnemy(hit, dmg, true);
    }
    SFX.shoot(cur); camera.userData.kick = (cur === 'Scatter' ? .5 : cur === 'Longshot' ? .4 : .12);
    heldMesh.userData.muzzle && (heldMesh.userData.muzzle.material.color.setHex(0xffffff));
    P.swing = -1; refreshHotbar();
  }
  function tracer(org, dir, len, w) {
    var col = cur === 'Longshot' ? 0xff6a6a : cur === 'Rapid' ? 0x6ae3ff : cur === 'Scatter' ? 0xffaa44 : 0xffe066;
    var m = new THREE.Mesh(new THREE.BoxGeometry(.18, .18, len), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9 }));
    var mid = org.clone().add(dir.clone().multiplyScalar(len / 2)); m.position.copy(mid); m.lookAt(mid.clone().add(dir)); scene.add(m);
    fx.push({ m: m, life: .08, max: .08, kind: 'tracer' });
  }
  function swingMelee() {
    var w = wdef(); if (w.kind !== 'melee' || P.dead > 0 || G.over) return;
    if (G.time - lastAtk < w.s.Cooldown) return; lastAtk = G.time;
    P.face = cam.yaw + Math.PI; // face where the camera looks
    P.face = Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw));
    P.swing = w.s.Windup + w.s.Slash + w.s.Recover; P.swingMax = P.swing; P.swingDef = w.s; SFX.swing();
    var dmg = weaponDamage(cur), fx_ = Math.sin(P.face), fz_ = Math.cos(P.face), s = w.s;
    setTimeout(function () {
      if (G.over) return;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i]; if (e.dead) continue;
        var rx = e.x - P.x, rz = e.z - P.z, fwd = rx * fx_ + rz * fz_, side = rx * fz_ - rz * fx_;
        if (fwd > -2 && fwd < s.HitZ + 2 + e.r * 0.6 && Math.abs(side) < s.HitX / 2 + e.r * 0.8) hurtEnemy(e, dmg, true);
      }
    }, s.Windup * 1000);
  }
  function attack() { wdef().kind === 'gun' ? fireGun() : swingMelee(); }

  /* ================= turrets ================= */
  function clearTurrets() { turrets.forEach(function (t) { scene.remove(t.m); }); turrets = []; }
  function turretCost() { return 60 + 40 * turrets.length; }
  function upgradeCostNow() { return 80 + 60 * G.dmgLevel; }
  function buildTurretNow() {
    var used = {}; turrets.forEach(function (t) { used[t.slot] = 1; }); var slot = 0;
    for (var i = 1; i <= S.MAX_TURRETS; i++) if (!used[i]) { slot = i; break; }
    if (!slot) return toast('Max turrets built!');
    var c = turretCost(); if (G.coins < c) return toast('Need ' + c + ' coins for a turret');
    G.coins -= c; var a = (slot - 1) * Math.PI / 4, g = CC.buildTurret(); g.position.set(Math.cos(a) * 18, 0, Math.sin(a) * 18); scene.add(g);
    turrets.push({ slot: slot, m: g, cd: 0, x: g.position.x, z: g.position.z }); SFX.buy(); toast('Turret built!'); refreshShop();
  }
  function updateTurrets(dt) {
    turrets.forEach(function (t) {
      t.cd -= dt; if (t.cd > 0) return;
      var best = null, bd = S.TURRET_RANGE;
      enemies.forEach(function (e) { if (e.dead) return; var d = Math.sqrt(dist2(e.x, e.z, t.x, t.z)); if (d < bd) { bd = d; best = e; } });
      if (!best) return; t.cd = S.TURRET_INTERVAL;
      var hd = t.m.userData.head; hd.rotation.y = Math.atan2(best.x - t.x, best.z - t.z);
      hurtEnemy(best, S.TURRET_DAMAGE * (1 + 0.25 * G.dmgLevel), true);
      var org = new THREE.Vector3(t.x, 2.7, t.z), dir = new THREE.Vector3(best.x, best.h / 2, best.z).sub(org), len = dir.length(); dir.normalize();
      var m = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, len), new THREE.MeshBasicMaterial({ color: 0x5adcff }));
      var mid = org.clone().add(dir.clone().multiplyScalar(len / 2)); m.position.copy(mid); m.lookAt(mid.clone().add(dir)); scene.add(m); fx.push({ m: m, life: .07, max: .07, kind: 'tracer' });
    });
  }

  /* ================= shop + armory UI ================= */
  function refreshShop() {
    $('coins').textContent = G.coins;
    $('turretInfo').textContent = turrets.length >= S.MAX_TURRETS ? 'All 8 turrets built' : 'Cost ' + turretCost() + ' coins · ' + turrets.length + '/' + S.MAX_TURRETS + ' built · 10 damage / 0.8 s, range 55';
    $('buyTurret').textContent = turrets.length >= S.MAX_TURRETS ? 'MAX' : turretCost() + ' 🪙'; $('buyTurret').disabled = turrets.length >= S.MAX_TURRETS || G.coins < turretCost();
    var max = G.dmgLevel >= S.MAX_LEVEL;
    $('upInfo').textContent = 'Level ' + G.dmgLevel + '/' + S.MAX_LEVEL + ' · applies to all your weapons and turrets';
    $('buyUp').textContent = max ? 'MAX' : upgradeCostNow() + ' 🪙'; $('buyUp').disabled = max || G.coins < upgradeCostNow();
    $('buyRepair').disabled = G.coins < S.REPAIR_COST || G.coreHp >= G.coreMax;
    if (!$('armory').hidden) buildArmory();
  }
  $('buyTurret').onclick = buildTurretNow;
  $('buyUp').onclick = function () {
    if (G.dmgLevel >= S.MAX_LEVEL) return toast('Weapons are maxed out!'); var c = upgradeCostNow(); if (G.coins < c) return toast('Need ' + c + ' coins to upgrade');
    G.coins -= c; G.dmgLevel++; SFX.buy(); toast('Weapon damage +25%! (Level ' + G.dmgLevel + ')'); refreshShop();
  };
  $('buyRepair').onclick = function () {
    if (G.coreHp >= G.coreMax) return toast('Core is already at full health'); if (G.coins < S.REPAIR_COST) return toast('Need ' + S.REPAIR_COST + ' coins to repair');
    G.coins -= S.REPAIR_COST; G.coreHp = Math.min(G.coreMax, G.coreHp + S.REPAIR_AMOUNT); SFX.buy(); toast('Core repaired +' + S.REPAIR_AMOUNT); refreshShop();
  };
  function buildArmory() {
    var L = $('armList'); L.innerHTML = '';
    CC.WEAPONS.forEach(function (w) {
      var s = inv[w.id], c = document.createElement('div'); c.className = 'wc';
      var lv = s.level, dmg = CC.damageAt(w, lv), html = '<span class="k">' + w.kind + '</span><h3>' + w.name + (s.owned ? ' · Lv ' + (lv + 1) : '') + '</h3><p>' + w.desc + ' · Damage ' + dmg;
      if (w.kind === 'gun') html += ' · Mag ' + magOf(w.id) + ' · ' + w.s.Pellets + ' pellet' + (w.s.Pellets > 1 ? 's' : '');
      html += '</p><div class="b"></div>'; c.innerHTML = html; var b = c.querySelector('.b');
      function btn(t, dis, fn) { var x = document.createElement('button'); x.textContent = t; x.disabled = dis; x.onclick = fn; b.appendChild(x); }
      if (!s.owned) btn('Buy ' + w.price + ' 🪙', G.coins < w.price, function () {
        G.coins -= w.price; s.owned = true; s.ammo = w.kind === 'gun' ? magOf(w.id) : 0; s.reserve = w.kind === 'gun' ? w.s.StartReserve : 0; order.push(w.id); SFX.buy(); toast(w.name + ' bought!'); buildHotbar(); equip(w.id); refreshShop();
      });
      else {
        var cost = CC.upgradeCost(w, lv);
        btn(lv >= CC.MAX_WLEVEL ? 'MAX LEVEL' : 'Upgrade +20% · ' + cost + ' 🪙', lv >= CC.MAX_WLEVEL || G.coins < cost, function () { G.coins -= cost; s.level++; SFX.buy(); toast(w.name + ' upgraded!'); refreshShop(); refreshHotbar(); });
        if (w.kind === 'gun') { var mc = CC.magCost(w, s.mag);
          btn(s.mag >= CC.MAX_MAG ? 'MAG MAX' : 'Bigger mag · ' + mc + ' 🪙', s.mag >= CC.MAX_MAG || G.coins < mc, function () { G.coins -= mc; s.mag++; SFX.buy(); toast(w.name + ' magazine upgraded!'); refreshShop(); refreshHotbar(); }); }
        if (id_ok(w.id)) btn('Equip', cur === w.id, function () { equip(w.id); buildArmory(); });
      }
      L.appendChild(c);
    });
  }
  function id_ok(id) { return inv[id] && inv[id].owned; }
  function openPanel(id) { closePanels(); $(id).hidden = false; if (document.pointerLockElement) document.exitPointerLock(); id === 'armory' ? buildArmory() : refreshShop(); }
  function closePanels() { $('shop').hidden = true; $('armory').hidden = true; }
  $('shopBtn').onclick = function () { $('shop').hidden ? openPanel('shop') : closePanels(); };
  $('armBtn').onclick = function () { $('armory').hidden ? openPanel('armory') : closePanels(); };
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) { b.onclick = closePanels; });
  [$('shop'), $('armory')].forEach(function (o) { o.addEventListener('mousedown', function (e) { if (e.target === o) closePanels(); }); });

  /* ================= ammo crates + power-ups ================= */
  function resetCrates() {
    crates.forEach(function (c) { scene.remove(c.m); }); crates = [];
    CC.AMMO_RINGS.forEach(function (r) {
      for (var i = 0; i < r.count; i++) {
        var a = (r.offset + i * 360 / r.count) * Math.PI / 180, m = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 2.2), new THREE.MeshBasicMaterial({ color: 0x46e66e }));
        m.position.set(Math.cos(a) * r.radius, 1.2, Math.sin(a) * r.radius); scene.add(m);
        var l = new THREE.PointLight(0x46e66e, 1.2, 14); l.position.y = 2; m.add(l);
        crates.push({ m: m, x: m.position.x, z: m.position.z, ready: true, t: 0, light: l });
      }
    });
  }
  function updateCrates(dt) {
    crates.forEach(function (c) {
      if (!c.ready) { c.t -= dt; if (c.t <= 0) { c.ready = true; c.m.visible = true; } return; }
      c.m.rotation.y += dt; if (P.dead > 0 || dist2(P.x, P.z, c.x, c.z) > 25) return;
      var got = false;
      CC.WEAPONS.forEach(function (w) { var s = inv[w.id]; if (w.kind === 'gun' && s.owned && s.reserve < w.s.MaxReserve) { s.reserve = Math.min(w.s.MaxReserve, s.reserve + w.s.CrateAmmo); got = true; } });
      if (got) { c.ready = false; c.t = 25; c.m.visible = false; SFX.pick(); toast('Ammo refilled!'); refreshHotbar(); }
    });
  }
  function dropOrb(x, z, kind) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10), new THREE.MeshBasicMaterial({ color: kind.color })); m.position.set(x, 3, z); scene.add(m);
    var c = document.createElement('canvas'); c.width = 192; c.height = 48; var g = c.getContext('2d'); g.font = '800 30px Rubik, sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#000b'; g.strokeText(kind.text, 96, 34); g.fillStyle = '#fff'; g.fillText(kind.text, 96, 34);
    var t = new THREE.CanvasTexture(c), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); sp.scale.set(8, 2, 1); sp.position.y = 3.2; m.add(sp);
    var l = new THREE.PointLight(kind.color, 2, 16); m.add(l); orbs.push({ m: m, kind: kind, x: x, z: z, life: 20 });
  }
  function clearOrbs() { orbs.forEach(function (o) { scene.remove(o.m); }); orbs = []; }
  function applyPower(k) {
    if (k.id === 'Speed') { P.speedT = 12; toast('SPEED boost! (12 seconds)'); }
    else if (k.id === 'Shield') { P.shieldT = 8; toast('SHIELD! You cannot be hurt for 8 seconds'); }
    else if (k.id === 'Double') { P.doubleT = 20; toast('DOUBLE COINS for 20 seconds!'); }
    else if (k.id === 'Damage') { P.dmgBoost = Math.min(4, P.dmgBoost * 2); P.dmgT = 15; toast(P.dmgBoost >= 4 ? 'DAMAGE x4! (15 seconds, the maximum)' : 'DOUBLE DAMAGE! (15 seconds)'); }
    else if (k.id === 'Repair') { G.coreHp = Math.min(G.coreMax, G.coreHp + Math.ceil(G.coreMax * 0.15)); toast('The Core was repaired!'); }
    SFX.pick();
  }
  function updateOrbs(dt) {
    for (var i = orbs.length - 1; i >= 0; i--) {
      var o = orbs[i]; o.life -= dt; o.m.position.y = 3 + Math.sin(G.time * 3 + i) * .6;
      if (o.life <= 0 || (P.dead <= 0 && dist2(P.x, P.z, o.x, o.z) < 30)) { if (o.life > 0) applyPower(o.kind); scene.remove(o.m); orbs.splice(i, 1); }
    }
  }

  /* ================= fx ================= */
  var partGeo = new THREE.BoxGeometry(.5, .5, .5);
  function spark(x, y, z, col, n) {
    for (var i = 0; i < n; i++) {
      var m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); scene.add(m);
      var a = rnd() * 6.28, s = 6 + rnd() * 14; fx.push({ m: m, vx: Math.cos(a) * s, vy: 5 + rnd() * 12, vz: Math.sin(a) * s, life: .55, max: .55, kind: 'p' });
    }
  }
  function updateFx(dt) {
    for (var i = fx.length - 1; i >= 0; i--) {
      var f = fx[i]; f.life -= dt;
      if (f.kind === 'p') { f.vy -= 60 * dt; f.m.position.x += f.vx * dt; f.m.position.y = Math.max(0.3, f.m.position.y + f.vy * dt); f.m.position.z += f.vz * dt; f.m.scale.setScalar(Math.max(.1, f.life / f.max)); }
      else if (f.kind === 'ring') { var t = 1 - f.life / f.max; f.m.scale.setScalar(.3 + t * .8); f.m.material.opacity = .5 * (1 - t); }
      if (f.life <= 0) { scene.remove(f.m); if (f.m.material) f.m.material.dispose(); fx.splice(i, 1); }
    }
  }

  /* ================= input ================= */
  var cv = CC.renderer.domElement;
  window.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    keys[e.code] = true;
    if (G.phase !== 'play') return;
    if (e.code === 'KeyR') startReload();
    else if (e.code === 'KeyB') $('shopBtn').click();
    else if (e.code === 'KeyV') $('armBtn').click();
    else if (e.code === 'KeyQ') cycle(1);
    else if (e.code === 'Escape') closePanels();
    else if (/^Digit[1-9]$/.test(e.code)) { var id = order[+e.code.slice(5) - 1]; if (id) equip(id); }
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  cv.addEventListener('mousedown', function (e) {
    ac();
    if (e.button === 0) { if (!mouse.locked && !isTouch && G.phase === 'play' && !document.pointerLockElement && cv.requestPointerLock) { try { cv.requestPointerLock(); } catch (x) {} } mouse.down = true; }
    if (e.button === 2) mouse.rot = true;
  });
  window.addEventListener('mouseup', function (e) { if (e.button === 0) mouse.down = false; if (e.button === 2) mouse.rot = false; });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('pointerlockchange', function () { mouse.locked = document.pointerLockElement === cv; if (!mouse.locked) mouse.down = false; });
  window.addEventListener('mousemove', function (e) {
    mouse.nx = (e.clientX / window.innerWidth) * 2 - 1; mouse.ny = -(e.clientY / window.innerHeight) * 2 + 1;
    if (mouse.locked || mouse.rot) { cam.yaw -= (e.movementX || 0) * 0.0035; cam.pitch = Math.max(-0.35, Math.min(1.3, cam.pitch + (e.movementY || 0) * 0.0035)); }
  });
  window.addEventListener('wheel', function (e) { if (G.phase === 'play' && $('shop').hidden && $('armory').hidden) cam.dist = Math.max(6, Math.min(45, cam.dist + e.deltaY * 0.02)); }, { passive: true });
  window.addEventListener('blur', function () { keys = {}; mouse.down = false; });

  // touch
  (function () {
    var joyEl = $('joy'), knob = $('knob'), jid = null, jc = null, lid = null, lx = 0, ly = 0;
    joyEl.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; jid = t.identifier; var r = joyEl.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; e.preventDefault(); }, { passive: false });
    function mv(e) { for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i];
      if (t.identifier === jid) { var dx = t.clientX - jc.x, dy = t.clientY - jc.y, l = Math.min(1, Math.hypot(dx, dy) / 55), a = Math.atan2(dy, dx); joy.x = Math.cos(a) * l; joy.y = Math.sin(a) * l; knob.style.transform = 'translate(' + joy.x * 40 + 'px,' + joy.y * 40 + 'px)'; }
      else if (t.identifier === lid) { cam.yaw -= (t.clientX - lx) * 0.006; cam.pitch = Math.max(-.35, Math.min(1.3, cam.pitch + (t.clientY - ly) * 0.006)); lx = t.clientX; ly = t.clientY; } } e.preventDefault(); }
    function en(e) { for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; if (t.identifier === jid) { jid = null; joy.x = joy.y = 0; knob.style.transform = ''; } if (t.identifier === lid) lid = null; } }
    window.addEventListener('touchmove', mv, { passive: false }); window.addEventListener('touchend', en); window.addEventListener('touchcancel', en);
    cv.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; ac(); }, { passive: true });
    function hold(el, on, off) { el.addEventListener('touchstart', function (e) { on(); e.preventDefault(); }, { passive: false }); el.addEventListener('touchend', function () { off && off(); }); }
    hold($('tFire'), function () { touchFire = true; }, function () { touchFire = false; });
    hold($('tJump'), function () { keys.Space = true; }, function () { keys.Space = false; });
    hold($('tReload'), startReload); hold($('tSwap'), function () { cycle(1); });
  })();

  /* ================= player ================= */
  function updatePlayer(dt) {
    if (P.dead > 0) {
      P.dead -= dt; $('respawn').hidden = false; avatar.visible = false;
      if (P.dead <= 0) { P.hp = W.PLAYER_HP; P.x = 0; P.z = 40; P.y = 0; $('respawn').hidden = true; avatar.visible = true; P.shieldT = Math.max(P.shieldT, 3); }
      return;
    }
    var mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1; if (keys.KeyA || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
    mx += joy.x; mz -= joy.y;
    var fx_ = Math.sin(cam.yaw), fz_ = Math.cos(cam.yaw), rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
    var wx = fx_ * mz + rx * mx, wz = fz_ * mz + rz * mx, l = Math.hypot(wx, wz), moving = l > 0.05;
    var spd = W.WALK * (P.speedT > 0 ? 1.4 : 1);
    if (moving) { var s = Math.min(1, l) / l; P.x += wx * s * spd * dt; P.z += wz * s * spd * dt; P.face = lerpAngle(P.face, Math.atan2(wx, wz), Math.min(1, dt * 14)); P.walk += dt * spd * 0.55; }
    // jump + gravity
    if (keys.Space && P.y <= 0.001) { P.vy = W.JUMP; }
    P.vy -= W.GRAVITY * dt; P.y += P.vy * dt; if (P.y < 0) { P.y = 0; P.vy = 0; }
    // solid core + turrets, arena wall
    var cd = Math.hypot(P.x, P.z), cr = 7.5; if (cd < cr && cd > 0.001 && P.y < 3.5) { P.x *= cr / cd; P.z *= cr / cd; }
    turrets.forEach(function (t) { var d = Math.hypot(P.x - t.x, P.z - t.z); if (d < 3 && d > 0.001 && P.y < 3.5) { P.x = t.x + (P.x - t.x) / d * 3; P.z = t.z + (P.z - t.z) / d * 3; } });
    var A = W.ARENA - 2; P.x = Math.max(-A, Math.min(A, P.x)); P.z = Math.max(-A, Math.min(A, P.z));
    // attacking
    if ((mouse.down || touchFire) && $('shop').hidden && $('armory').hidden) {
      if (wdef().kind === 'gun') { P.face = lerpAngle(P.face, cam.yaw, 1); }
      attack();
    }
    // timers
    P.speedT = Math.max(0, P.speedT - dt); P.shieldT = Math.max(0, P.shieldT - dt); P.doubleT = Math.max(0, P.doubleT - dt);
    if (P.dmgT > 0) { P.dmgT -= dt; if (P.dmgT <= 0) P.dmgBoost = 1; }
    var s_ = inv[cur]; if (s_ && s_.reloading > 0) { s_.reloading -= dt; if (s_.reloading <= 0) { var take = Math.min(magOf(cur) - s_.ammo, s_.reserve); s_.ammo += take; s_.reserve -= take; s_.reloading = 0; refreshHotbar(); } }
    P.flash = Math.max(0, P.flash - dt);

    // avatar pose
    avatar.position.set(P.x, P.y, P.z); avatar.rotation.y = P.face;
    var u = avatar.userData, sw = moving && P.y < 0.1 ? Math.sin(P.walk * 2) * 0.8 : 0, melee = wdef().kind === 'melee';
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw; u.armL.rotation.x = -sw * 0.8;
    if (melee) {
      var base = -0.25, ang = base;
      if (P.swing > 0) { P.swing -= dt; var sd = P.swingDef, t = P.swingMax - P.swing;
        if (t < sd.Windup) ang = base - 1.5 * (t / sd.Windup) - 0.6 * 0; else if (t < sd.Windup + sd.Slash) ang = -2.1 + 2.9 * ((t - sd.Windup) / sd.Slash); else ang = 0.8 - (0.8 - base) * ((t - sd.Windup - sd.Slash) / sd.Recover);
        if (wdef().id === 'Hammer') ang = t < sd.Windup ? -3 * (t / sd.Windup) : (t < sd.Windup + sd.Slash ? -3 + 3.6 * ((t - sd.Windup) / sd.Slash) : 0.6 - 0.85 * ((t - sd.Windup - sd.Slash) / sd.Recover)); }
      u.armR.rotation.x = ang - Math.PI / 2 + 0.2;
    } else { u.armR.rotation.x = -Math.PI / 2 + 0.05 + (P.swing < 0 ? 0.18 : 0); if (P.swing < 0) P.swing = Math.min(0, P.swing + dt * 6); u.armR.rotation.x = -Math.PI / 2 + (G.time - lastAtk < .06 ? 0.2 : 0); }
    if (heldMesh && heldMesh.userData.muzzle) heldMesh.userData.muzzle.material.color.lerp(new THREE.Color(0xffc828), 0.2);
    shieldBubble.visible = P.shieldT > 0; shieldBubble.position.set(P.x, P.y + 2.5, P.z); shieldBubble.rotation.y += dt;
  }
  function lerpAngle(a, b, t) { var d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }

  /* ================= camera + HUD ================= */
  function updateCamera(dt) {
    var f = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), -Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    var pivot = new THREE.Vector3(P.x, P.y + 4.2, P.z), pos = pivot.clone().sub(f.clone().multiplyScalar(cam.dist));
    // shoulder offset so the crosshair isn't hidden by the avatar
    var rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw); pos.x += rx * 1.6; pos.z += rz * 1.6; pivot.x += rx * 1.6; pivot.z += rz * 1.6;
    pos.y = Math.max(1.2, pos.y);
    var k = camera.userData.kick || 0; camera.userData.kick = k * Math.pow(0.001, dt);
    camera.position.copy(pos); camera.position.y += k * .5; camera.lookAt(pivot.clone().add(f.clone().multiplyScalar(30)));
    CC.sun.position.set(P.x + 80, 140, P.z + 50); CC.sun.target.position.set(P.x, 0, P.z); CC.sun.target.updateMatrixWorld();
  }
  var lastHud = 0;
  function updateHud() {
    $('coins').textContent = G.coins; $('plBar').style.width = (P.hp / W.PLAYER_HP * 100) + '%';
    $('coreBar').style.width = (G.coreHp / G.coreMax * 100) + '%'; $('coreText').textContent = 'Core HP ' + Math.ceil(G.coreHp) + ' / ' + G.coreMax;
    $('waveLine').textContent = G.endless ? 'Wave ' + G.wave + ' · Endless' : 'Wave ' + G.wave + ' / ' + G.diff.goalWaves;
    var tl = Math.max(0, Math.ceil(G.timeLeft)), m = Math.floor(tl / 60), s = tl % 60; $('timer').textContent = '⏱ ' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    $('kills').textContent = G.kills + ' defeated · ' + G.alive + ' alive';
    var low = G.coreHp > 0 && G.coreHp <= G.coreMax * W.LOW_CORE_FRACTION; $('lowCore').hidden = !low;
    var b = []; if (P.speedT > 0) b.push(['SPEED', P.speedT, '#50c8ff']); if (P.shieldT > 0) b.push(['SHIELD', P.shieldT, '#ffe15a']); if (P.doubleT > 0) b.push(['x2 COINS', P.doubleT, '#ffaa28']); if (P.dmgT > 0) b.push(['x' + P.dmgBoost + ' DAMAGE', P.dmgT, '#ff3c3c']);
    $('boosts').innerHTML = b.map(function (x) { return '<span style="--c:' + x[2] + '">' + x[0] + ' ' + Math.ceil(x[1]) + 's</span>'; }).join('');
    refreshHotbar(); if (!$('shop').hidden) refreshShop();
  }

  /* ================= main loop ================= */
  function sim(dt) { G.time += dt; updateWaves(dt); updatePlayer(dt); updateEnemies(dt); updateBlobs(dt); updateTurrets(dt); updateCrates(dt); updateOrbs(dt); }
  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    // idle spin even in menu
    CC.crystal.rotation.y += dt * 0.8; CC.inner.rotation.y -= dt * 1.2; CC.crystal.position.y = 12 + Math.sin(now / 700) * 0.8; CC.inner.position.y = CC.crystal.position.y;
    CC.crystalMat.emissiveIntensity += (1.2 - CC.crystalMat.emissiveIntensity) * Math.min(1, dt * 6);
    CC.torches.forEach(function (t, i) { t.rotation.y += dt * 2; t.scale.setScalar(1 + Math.sin(now / 120 + i) * 0.12); });
    if (G.phase === 'menu') { cam.yaw += dt * 0.15; P.x = 0; P.z = 0; var r = 70; camera.position.set(Math.sin(cam.yaw) * r, 30, Math.cos(cam.yaw) * r); camera.lookAt(0, 8, 0); avatar.visible = false; CC.renderer.render(scene, camera); return; }
    avatar.visible = P.dead <= 0;
    if (G.phase === 'play') {
      sim(dt);
      alarmT -= dt; if (G.coreHp > 0 && G.coreHp <= G.coreMax * W.LOW_CORE_FRACTION && alarmT <= 0) { alarmT = 1.2; SFX.alarm(); }
    } else if (G.phase === 'over') { G.time += dt; updateEnemies(dt); updateBlobs(dt); updatePlayer(dt); }
    updateFx(dt); updateCamera(dt);
    if (now - lastHud > 80) { lastHud = now; updateHud(); }
    CC.renderer.render(scene, camera);
  }

  buildMenu(); resetInventory(); showMenu();
  requestAnimationFrame(frame);
  window.CCgame = { sim: function (dt) { if (G.phase === 'play') sim(dt); }, spawn: function (n, x, z) { var e = spawnEnemy(CC.ENEMY_TYPES[n]); e.x = x; e.z = z; return e; }, equip: equip, G: G, P: P, enemies: function () { return enemies; }, startRound: startRound, hurtEnemy: hurtEnemy };
})();
