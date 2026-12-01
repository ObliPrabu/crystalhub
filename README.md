# Crystal Core: Last Stand — browser version

Open `index.html` through any static server (e.g. `python3 -m http.server`) and play.

- `src/data.js`  numbers copied from the Roblox game (difficulties, enemies, weapons, shop, power-ups)
- `src/world.js` 3D scene: arena, Core, avatar, monsters, weapons, turrets (Three.js, bundled in `src/three-bundle.js`)
- `src/game.js`  rules: waves, enemy AI, combat, shop, armory, ammo crates, power-ups, input
- `original-page.html` and `src/game-old.js` are the earlier, simpler web version

Not ported (needs Roblox/online): Robux skips, game pass, hats, daily challenges, world leaderboard, co-op/Versus.
