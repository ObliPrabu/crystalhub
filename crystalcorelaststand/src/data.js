/* Numbers copied from the Roblox game (WaveManager, WeaponData, ShopManager). Units = studs. */
var CC = {};

CC.DIFFICULTIES = {
  Easy:       { coreHealth:300, enemyDamage:1, playerDamage:5,  hpBase:20, hpPerWave:6,  speedBase:8,  speedMax:14, countBase:2, countPerWave:1, reward:15, betweenWaves:12, timeLimit:2100, goalWaves:30 },
  Hard:       { coreHealth:150, enemyDamage:3, playerDamage:10, hpBase:40, hpPerWave:12, speedBase:11, speedMax:18, countBase:4, countPerWave:2, reward:10, betweenWaves:8,  timeLimit:2400, goalWaves:30 },
  Impossible: { coreHealth:60,  enemyDamage:6, playerDamage:18, hpBase:80, hpPerWave:25, speedBase:14, speedMax:22, countBase:6, countPerWave:3, reward:8,  betweenWaves:5,  timeLimit:2400, goalWaves:30 }
};

CC.ENEMY_TYPES = {
  Zombie:   { name:'Zombie',   color:0x508c46, scale:1,    hp:1,   speed:1,    dmg:1, reward:1,   pitch:1,    fast:false },
  Runner:   { name:'Runner',   color:0xeb8c28, scale:0.85, hp:0.5, speed:1.6,  dmg:1, reward:1.3, pitch:1.1,  fast:true },
  Tank:     { name:'Tank',     color:0x783232, scale:1.4,  hp:3,   speed:0.65, dmg:2, reward:3,   pitch:0.75, fast:false },
  Exploder: { name:'Exploder', color:0xff5a28, scale:0.9,  hp:0.6, speed:1.5,  dmg:1, reward:2,   pitch:1.25, fast:true, exploder:true },
  Spitter:  { name:'Spitter',  color:0x46c8a0, scale:0.95, hp:0.7, speed:0.9,  dmg:1, reward:2.5, pitch:0.9,  fast:false, ranged:true },
  Boss:     { name:'BOSS',     color:0x823cbe, scale:2.3,  hp:12,  speed:0.7,  dmg:4, reward:25,  pitch:0.6,  fast:false, boss:true }
};

CC.pickType = function (w) {
  var r = Math.random(), T = CC.ENEMY_TYPES;
  if (w >= 3 && r < 0.10) return T.Tank;
  if (w >= 4 && r < 0.22) return T.Exploder;
  if (w >= 6 && r < 0.32) return T.Spitter;
  if (w >= 2 && r < 0.55) return T.Runner;
  return T.Zombie;
};

CC.W = { // world constants
  ATTACK_RANGE:12, ATTACK_COOLDOWN:1, PLAYER_ATTACK_COOLDOWN:1.2, AGGRO_RANGE:35,
  FIRST_WAVE_DELAY:5, MAX_ENEMIES_PER_WAVE:40, BOSS_EVERY:5, LOW_CORE_FRACTION:0.3,
  RANGED_RANGE:32, RANGED_COOLDOWN:3, ARENA:350, SPAWN_DIST:300, WALK:16, JUMP:50, GRAVITY:196.2,
  PLAYER_HP:100, RESPAWN:5
};

CC.SHOP = { MAX_TURRETS:8, TURRET_RANGE:55, TURRET_DAMAGE:10, TURRET_INTERVAL:0.8, MAX_LEVEL:5, REPAIR_COST:40, REPAIR_AMOUNT:60 };

CC.WEAPONS = [
  { id:'Sword',    name:'Sword',        kind:'melee', price:0,   damage:25, desc:'Balanced starter blade',
    s:{ Cooldown:0.65, Windup:0.16, Slash:0.18, Recover:0.22, HitX:8,  HitY:6, HitZ:7 } },
  { id:'Katana',   name:'Katana',       kind:'melee', price:350, damage:18, desc:'Lightning-fast slashes',
    s:{ Cooldown:0.38, Windup:0.07, Slash:0.10, Recover:0.12, HitX:6,  HitY:6, HitZ:7 } },
  { id:'Axe',      name:'Battle Axe',   kind:'melee', price:500, damage:45, desc:'Heavy hits with a wide swing',
    s:{ Cooldown:0.95, Windup:0.22, Slash:0.24, Recover:0.30, HitX:10, HitY:6, HitZ:8 } },
  { id:'Hammer',   name:'War Hammer',   kind:'melee', price:900, damage:90, desc:'Crushing overhead slam',
    s:{ Cooldown:1.40, Windup:0.30, Slash:0.20, Recover:0.40, HitX:11, HitY:7, HitZ:9 } },
  { id:'Blaster',  name:'Blaster',      kind:'gun', price:0,   damage:20, desc:'Reliable starter gun',
    s:{ MagSize:12, StartReserve:36, MaxReserve:120, CrateAmmo:24, FireRate:0.25, ReloadTime:1.4, Range:250, Pellets:1, Spread:0 } },
  { id:'Rapid',    name:'Rapid Blaster',kind:'gun', price:400, damage:8,  desc:'Sprays bullets, very fast',
    s:{ MagSize:30, StartReserve:90, MaxReserve:300, CrateAmmo:60, FireRate:0.09, ReloadTime:1.8, Range:220, Pellets:1, Spread:1.5 } },
  { id:'Scatter',  name:'Scatter Gun',  kind:'gun', price:600, damage:11, desc:'6 pellets, deadly up close',
    s:{ MagSize:6,  StartReserve:24, MaxReserve:72,  CrateAmmo:12, FireRate:0.80, ReloadTime:2.2, Range:80,  Pellets:6, Spread:7 } },
  { id:'Longshot', name:'Longshot',     kind:'gun', price:900, damage:80, desc:'One huge shot, huge range',
    s:{ MagSize:4,  StartReserve:12, MaxReserve:36,  CrateAmmo:8,  FireRate:1.00, ReloadTime:2.5, Range:600, Pellets:1, Spread:0 } }
];
CC.WEAPON_BY_ID = {};
CC.WEAPONS.forEach(function (w) { CC.WEAPON_BY_ID[w.id] = w; });
CC.LEVEL_BONUS = 0.2; CC.MAX_WLEVEL = 5; CC.MAG_BONUS = 0.25; CC.MAX_MAG = 5;
CC.upgradeCost = function (w, lvl) { return Math.floor((w.price > 0 ? w.price * 0.35 : 80) * (lvl + 1)); };
CC.damageAt = function (w, lvl) { return Math.floor(w.damage * (1 + CC.LEVEL_BONUS * lvl) + 0.5); };
CC.magSizeAt = function (w, lvl) { return Math.floor(w.s.MagSize * (1 + CC.MAG_BONUS * lvl) + 0.5); };
CC.magCost = function (w, lvl) { return Math.floor((w.price > 0 ? w.price * 0.25 : 60) * (lvl + 1)); };

CC.POWERUPS = [
  { id:'Speed',  text:'SPEED',    color:0x50c8ff },
  { id:'Shield', text:'SHIELD',   color:0xffe15a },
  { id:'Double', text:'x2 COINS', color:0xffaa28 },
  { id:'Repair', text:'REPAIR',   color:0x5aff82 },
  { id:'Damage', text:'x2 DAMAGE',color:0xff3c3c }
];
CC.AMMO_RINGS = [ { radius:70, count:6, offset:20 }, { radius:160, count:8, offset:10 }, { radius:260, count:8, offset:30 } ];

CC.THEMES = {
  Night:  { label:'Night Fields', sky:0x16233f, fog:0x16233f, ground:0x2f4a2c, plate:0x59626d, hemiSky:0x6f86b8, hemiGround:0x1d2a1d, hemi:0.9, sun:0xb8c8ff, sunI:0.8 },
  Frozen: { label:'Frozen Fields',sky:0xb9d7f5, fog:0xb9d7f5, ground:0xd7e8f8, plate:0x9fb7cf, hemiSky:0xdcecff, hemiGround:0x7f93aa, hemi:1.15, sun:0xe8f3ff, sunI:1.2 },
  Ember:  { label:'Ember Dusk',   sky:0xff9f6b, fog:0xe0805a, ground:0x704637, plate:0x5a4038, hemiSky:0xffc09a, hemiGround:0x4a2a22, hemi:0.95, sun:0xffb070, sunI:1.2 }
};
