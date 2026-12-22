'use strict';
const fs = require('fs');
const vm = require('vm');
const code = fs.readFileSync('E:/projects/games/原型/data.js', 'utf8') + '\n' + fs.readFileSync('E:/projects/games/原型/game.js', 'utf8');
const noop = () => {};
function makeCtx() {
  const grad = { addColorStop: noop };
  const strict = (...names) => {
    const fn = (...a) => {
      if (a.some(v => typeof v === 'number' && Number.isNaN(v))) {
        throw new Error('NaN passed to strict ctx method: ' + fn._name);
      }
    };
    return fn;
  };
  const strictMap = {};
  for (const n of ['ellipse', 'arc', 'fillRect', 'strokeRect', 'clearRect', 'moveTo', 'lineTo', 'translate', 'rotate', 'scale', 'setTransform', 'fillText', 'arcTo', 'rect']) {
    strictMap[n] = strict(n);
    strictMap[n]._name = n;
  }
  return new Proxy({ canvas: {} }, {
    get(t, k) {
      if (k in t) return t[k];
      if (strictMap[k]) return strictMap[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'measureText') return () => ({ width: 10 });
      return noop;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const els = {
  game: { style: {}, getContext: () => makeCtx(), addEventListener: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) },
  wrap: { style: {} },
  startBtn: { addEventListener: noop },
  hpfill: { style: {} },
  hptext: { textContent: '' },
  info: { textContent: '' },
  overlay: { style: {}, querySelector: () => ({ textContent: '' }) },
  hint: { textContent: '' },
  energy: { textContent: '' },
  loadout: { textContent: '' },
  altarPanel: { style: {}, querySelectorAll: () => [], addEventListener: noop, querySelector: () => ({ textContent: '' }) },
  refreshBtn: { addEventListener: noop },
  leaveBtn: { addEventListener: noop },
  talentBtn: { addEventListener: noop, style: {} },
  talentClose: { addEventListener: noop },
  talentPanel: { style: {}, querySelectorAll: () => [], addEventListener: noop, querySelector: () => ({ textContent: '' }) },
  xp: { textContent: '' },
  menuBtn: { addEventListener: noop, style: {} },
  modeNormal: { addEventListener: noop, style: {} },
  modeEndless: { addEventListener: noop, style: {} },
  resumeBtn: { addEventListener: noop },
  pauseMenuBtn: { addEventListener: noop },
  pausePanel: { style: {} },
  levelPanel: { style: {}, querySelectorAll: () => [], addEventListener: noop, querySelector: () => ({ textContent: '' }) },
  cEnergy: { addEventListener: noop },
  cConverge: { addEventListener: noop },
  cAltar: { addEventListener: noop },
  cStability: { addEventListener: noop },
  cLevel: { addEventListener: noop },
  consolePanel: { style: {} },
  extractPanel: { style: {} },
  continueBtn: { addEventListener: noop },
  extractBtn: { addEventListener: noop },
  touchUI: { style: {} },
  btnDash: { addEventListener: noop },
  btnSwap: { addEventListener: noop },
  btnInteract: { addEventListener: noop },
  btnPause: { addEventListener: noop },
  affixPanel: { style: {}, querySelectorAll: () => [], querySelector: () => ({ textContent: '' }) },
  affixSkip: { addEventListener: noop },
  shopPanel: { style: {}, querySelectorAll: () => [], querySelector: () => ({ textContent: '' }) },
  shopClose: { addEventListener: noop },
  weaponPanel: { style: {}, querySelectorAll: () => [], querySelector: () => ({ textContent: '' }) },
  btnDrop: { addEventListener: noop },
  modeBack: { addEventListener: noop },
  modePick: { style: {} },
  menuMain: { style: {} },
  menuProfile: { textContent: '' },
  ultPanel: { style: {}, querySelectorAll: () => [], querySelector: () => ({ textContent: '' }) },
  ultSkip: { addEventListener: noop },
  btnUlt: { addEventListener: noop },
  reforgePanel: { style: {}, querySelector: () => ({ innerHTML: '' }), addEventListener: noop },
  reforgeClose: { addEventListener: noop },
  roomChoicePanel: { style: {}, querySelectorAll: () => [], querySelector: () => ({ textContent: '' }) },
};
let rafCb = null;
let domReady = null;
const windowObj = {
  innerWidth: 1280, innerHeight: 720, __game: null,
  addEventListener: (ev, fn) => { if (ev === 'DOMContentLoaded') domReady = fn; },
};
const lsStore = {};
const sandbox = {
  console, Math, JSON,
  performance: { now: () => 0 },
  requestAnimationFrame: (cb) => { rafCb = cb; },
  document: { getElementById: (id) => els[id] || null, addEventListener: noop },
  window: windowObj,
  localStorage: { getItem: (k) => (k in lsStore ? lsStore[k] : null), setItem: (k, v) => { lsStore[k] = String(v); } },
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
domReady();
const g = windowObj.__game;
const flush = () => { if (g.wavePending) g.flushWave(); };
// 钩子1：观察 hurtPlayer 调用
const origHurt = g.hurtPlayer.bind(g);
let hurtCalls = 0;
g.hurtPlayer = function (dmg) { hurtCalls++; console.log('HURT_CALL dmg=' + dmg + ' state=' + g.state + ' iframe=' + g.player.iframe.toFixed(2)); origHurt(dmg); };
// 钩子2：观察更新敌人时与玩家的真实距离
const origUpd = g.updateEnemies.bind(g);
g.updateEnemies = function (dt) {
  const e0 = g.enemies[0];
  if (e0) {
    const d = Math.hypot(g.player.x - e0.x, g.player.y - e0.y) || 1;
    if (d < 45) console.log('CLOSE d=' + d.toFixed(2) + ' cd=' + e0.contactCd.toFixed(2) + ' thr=' + (g.player.r + e0.r + 4));
  }
  return origUpd(dt);
};
g.reset();
g.mouse.down = true;
g.mouse.x = 900; g.mouse.y = 340;
const snap = (tag) => console.log(tag,
  'state=' + g.state,
  'hp=' + g.player.hp.toFixed(0),
  'kills=' + g.kills,
  'enemies=' + g.enemies.length,
  'bullets=' + g.bullets.length,
  'player=(' + g.player.x.toFixed(0) + ',' + g.player.y.toFixed(0) + ')',
  'e0=' + (g.enemies[0] ? '(' + g.enemies[0].x.toFixed(0) + ',' + g.enemies[0].y.toFixed(0) + ') hp=' + g.enemies[0].hp : 'none'));
for (let i = 0; i < 600; i++) {
  // 自动瞄准第一个敌人，验证子弹碰撞
  if (g.enemies[0]) {
    g.mouse.x = g.enemies[0].x;
    g.mouse.y = g.enemies[0].y * 0.66;
  }
  rafCb(2000 + i * 16.7);
  if (i === 30 || i === 60 || i === 120 || i === 300) snap('frame' + (i + 1) + ':');
}
snap('final:');
console.log('TOTAL_HURT_CALLS=' + hurtCalls);

// 祭坛/汇能聚变流程测试
g.roomIdx = 2;
g.spawnRoom();
if (!g.altar || g.enemies.length !== 0) { console.error('FAIL: altar room setup'); process.exit(1); }
g.openAltar();
if (g.state !== 'altar' || g.altarOptions.length !== 3) { console.error('FAIL: altar open/roll'); process.exit(1); }
const before = g.player.energy;
g.chooseConverge(0);
if (g.player.converges.length !== 1 || g.state !== 'playing') { console.error('FAIL: choose hex'); process.exit(1); }
g.openAltar();
g.player.energy = 20;
g.refreshConverges();
if (g.player.energy !== 0 || g.altarOptions.length !== 3) { console.error('FAIL: refresh'); process.exit(1); }
g.closeAltar();
if (g.state !== 'playing') { console.error('FAIL: close altar'); process.exit(1); }
console.log('ALTAR_OK converges=' + g.player.converges.length + ' energy=' + g.player.energy + ' killEnergy=' + before);

// 武器 / 近战 / 技能石突变测试
const dummy = { type: 'chaser', x: g.player.x + 60, y: g.player.y, r: 12, hp: 100, maxHp: 100, speed: 0, dmg: 5, color: '#e05b4a', name: 'T', fireT: 0, spawnT: 0, contactCd: 0, adds: 0, vx: 0, vy: 0, hurtT: 0, burnT: 0, burnDps: 0, slowT: 0, slowF: 0, poisonT: 0, poisonDps: 0 };
g.enemies.push(dummy);
g.player.weapons = ['pistol', 'hammer'];
g.player.weapon = 'hammer';
g.tryMelee();
if (dummy.hp >= 100) { console.error('FAIL: melee hit'); process.exit(1); }
console.log('MELEE_OK hp=' + dummy.hp.toFixed(0));
g.player.weapon = 'pistol';
g.player.stones.pistol = 'fire';
dummy.hp = 100; dummy.burnT = 0;
g.damageEnemy(dummy, 10, 'fire');
if (!(dummy.burnT > 0)) { console.error('FAIL: burn applied'); process.exit(1); }
console.log('STONE_OK burn=' + dummy.burnT.toFixed(1) + ' hp=' + dummy.hp.toFixed(0));
// 冰冻减速
g.player.stones.pistol = 'frost';
dummy.slowT = 0;
g.damageEnemy(dummy, 10, 'frost');
if (!(dummy.slowT > 0)) { console.error('FAIL: slow applied'); process.exit(1); }
console.log('FROST_OK slow=' + dummy.slowT.toFixed(1));

// 精英 / Boss / 结算 / 天赋 测试
g.roomIdx = 4;
g.spawnRoom();
const elite = g.enemies.find(e => e.type === 'elite');
if (!elite) { console.error('FAIL: elite spawn'); process.exit(1); }
console.log('ELITE_OK hp=' + elite.hp);
g.roomIdx = 10;
g.spawnRoom();
const boss = g.enemies.find(e => e.type === 'boss');
if (!boss) { console.error('FAIL: boss spawn'); process.exit(1); }
boss.hp = 1;
g.damageEnemy(boss, 50, null);
if (g.enemies.some(e => e.type === 'boss')) { console.error('FAIL: boss kill'); process.exit(1); }
g.checkRoomState();
if (g.roomState !== 'clear') { console.error('FAIL: room clear after boss'); process.exit(1); }
console.log('BOSS_OK roomState=' + g.roomState);
// 通关结算
g.finishRun('clear');
if (g.state !== 'victory' || g.runStability !== 27) { console.error('FAIL: finish run pts=' + g.runStability); process.exit(1); }
console.log('RUN_OK pts=' + g.runStability + ' total=' + g.loadSave().stability);
// 天赋树 30 层：链式解锁
g.buyTalent('a1');
if (!g.loadSave().talents.a1) { console.error('FAIL: talent a1'); process.exit(1); }
g.buyTalent('a2');
if (!g.loadSave().talents.a2) { console.error('FAIL: talent a2 chain'); process.exit(1); }
g.buyTalent('a3');
if (!g.loadSave().talents.a3) { console.error('FAIL: talent a3 chain'); process.exit(1); }
console.log('TALENT_OK a1+a2+a3 stability=' + g.loadSave().stability);

// 升级系统（Brotato 式）测试
g.reset();
g.gainXp(200);
if (g.level < 2 || g.state !== 'levelup' || g.levelOptions.length !== 4) {
  console.error('FAIL: levelup state=' + g.state + ' lv=' + g.level + ' opts=' + (g.levelOptions ? g.levelOptions.length : 0));
  process.exit(1);
}
g.chooseLevel(0); g.chooseLevel(0); g.chooseLevel(0);
if (g.state !== 'playing') { console.error('FAIL: close level'); process.exit(1); }
console.log('LEVEL_OK lv=' + g.level + ' xp=' + g.xp + '/' + g.xpNeed());

// 暂停测试
g.togglePause();
if (g.state !== 'paused') { console.error('FAIL: pause on'); process.exit(1); }
g.togglePause();
if (g.state !== 'playing') { console.error('FAIL: pause off'); process.exit(1); }
console.log('PAUSE_OK');

// 调试控制台测试
g.consoleEnergy();
if (g.player.energy < 50) { console.error('FAIL: console energy'); process.exit(1); }
g.consoleConverge();
if (g.player.converges.length < 1) { console.error('FAIL: console hex'); process.exit(1); }
g.consoleStability();
if ((g.loadSave().stability || 0) < 50) { console.error('FAIL: console stability'); process.exit(1); }
g.consoleLevel();
if (g.state !== 'levelup') { console.error('FAIL: console level'); process.exit(1); }
g.chooseLevel(0);
if (g.state !== 'playing') { console.error('FAIL: console level close'); process.exit(1); }
console.log('CONSOLE_OK energy=' + g.player.energy + ' converges=' + g.player.converges.length);

// 弹射机制验证（聚变 ricochet）
g.reset();
const e1 = g.makeEnemy('chaser', 400, 340, null);
const e2 = g.makeEnemy('chaser', 460, 340, null);
g.enemies.push(e1, e2);
const hp2 = e2.hp;
g.player.converges.push({ fx: { ricochet: 1 } });
g.damageEnemy(e1, 10, null);
if (e2.hp >= hp2) { console.error('FAIL: ricochet bounce'); process.exit(1); }
console.log('RICOCHET_OK e2hp=' + e2.hp.toFixed(1));

// 无尽模式测试
g.endless = true;
g.roomIdx = 8;
g.spawnEndlessRoom();
flush();
if (g.endlessWave !== 1 || g.enemies.length === 0) { console.error('FAIL: endless wave1'); process.exit(1); }
console.log('ENDLESS_OK wave=' + g.endlessWave + ' mobs=' + g.enemies.length);
g.endlessWave = 3;
g.spawnEndlessRoom();
if (!g.altar || g.roomState !== 'clear') { console.error('FAIL: endless altar wave4'); process.exit(1); }
console.log('ENDLESS_ALTAR_OK wave=' + g.endlessWave);
g.endlessWave = 9;
g.spawnEndlessRoom();
flush();
if (!g.enemies.some(e => e.type === 'boss')) { console.error('FAIL: endless boss wave10'); process.exit(1); }
console.log('ENDLESS_BOSS_OK wave=' + g.endlessWave);

// 同稀有度聚变抽取（10 次全查）
for (let t = 0; t < 10; t++) {
  g.rollConverges();
  const qs = new Set(g.altarOptions.map(o => o.q));
  if (qs.size !== 1 || g.altarOptions.length !== 3) { console.error('FAIL: converge same-rarity'); process.exit(1); }
}
console.log('SAME_RARITY_OK sample q=' + g.altarOptions[0].q);

// 升级选项不重复（10 次全查）
for (let t = 0; t < 10; t++) {
  g.rollLevelOptions();
  const ids = g.levelOptions.map(o => o.id);
  if (new Set(ids).size !== 4) { console.error('FAIL: level dup'); process.exit(1); }
}
console.log('LEVEL_NODUP_OK');

// 分裂聚变
g.reset();
g.player.converges.push({ fx: { split: 2 } });
const te = g.makeEnemy('chaser', 300, 340, null);
g.enemies.push(te);
g.bullets.push({ x: 300, y: 340, vx: 0, vy: 0, r: 4, dmg: 12, t: 0, pierce: 0, lastHit: null, bounce: 0, color: null });
g.updateBullets(0.016);
if (g.bullets.length < 2) { console.error('FAIL: split'); process.exit(1); }
console.log('SPLIT_OK bullets=' + g.bullets.length);

// 弹墙聚变
g.bullets = [];
g.player.converges.push({ fx: { bounce: 1 } });
g.bullets.push({ x: 1, y: 300, vx: -100, vy: 0, r: 4, dmg: 12, t: 0, pierce: 0, lastHit: null, bounce: 1, color: null });
g.updateBullets(0.016);
if (g.bullets.length !== 1 || g.bullets[0].vx <= 0) { console.error('FAIL: wall bounce'); process.exit(1); }
console.log('BOUNCE_OK vx=' + g.bullets[0].vx.toFixed(0));

// 不死聚变
g.reset();
g.player.converges.push({ fx: { revive: true } });
g.player.hp = 10;
g.hurtPlayer(50);
if (g.state !== 'playing' || g.player.hp <= 0 || g.revived !== true) { console.error('FAIL: revive'); process.exit(1); }
console.log('REVIVE_OK hp=' + g.player.hp);

// 静电场聚变
g.reset();
g.player.converges.push({ fx: { aura: 100 } });
const ae = g.makeEnemy('chaser', 180, 340, null);
g.enemies.push(ae);
g.auraTick(0.1);
if (ae.hp >= ae.maxHp) { console.error('FAIL: aura'); process.exit(1); }
console.log('AURA_OK hp=' + ae.hp.toFixed(0));

// 撤离点选择（继续 / 结算）
g.reset();
g.openExtractChoice();
if (g.state !== 'choice') { console.error('FAIL: extract choice open'); process.exit(1); }
g.chooseContinue();
if (g.state !== 'playing') { console.error('FAIL: extract continue'); process.exit(1); }
g.openExtractChoice();
g.chooseExtract();
if (g.state !== 'victory' || g.victoryType !== 'extract') { console.error('FAIL: extract settle'); process.exit(1); }
console.log('EXTRACT_CHOICE_OK pts=' + g.runStability);

// 击杀爆炸递归回归（BUG-007 左脚踩右脚）
g.reset();
g.enemies = [];      // 清掉房间小怪，只测爆炸链本身
g.player.converges.push({ fx: { killExplode: 50 } });
const k1 = g.makeEnemy('chaser', 300, 340, null);
const k2 = g.makeEnemy('chaser', 330, 340, null);
g.enemies.push(k1, k2);
try {
  g.damageEnemy(k1, 999, null);
} catch (err) {
  console.error('FAIL: kill explode recursion threw: ' + err.message);
  process.exit(1);
}
if (g.enemies.length !== 0 || k1.dead !== true || k2.dead !== true) {
  console.error('FAIL: kill explode chain (left=' + g.enemies.length + ')');
  process.exit(1);
}
const killsBefore = g.kills;
g.killEnemy(k1);
if (g.kills !== killsBefore) { console.error('FAIL: double kill guard'); process.exit(1); }
console.log('KILL_EXPLODE_OK kills=' + g.kills);

// 特殊天赋：处刑者 / 不死之身 / 聚变大师
const sv = g.loadSave();
sv.talents = sv.talents || {};
sv.talents.a10 = 1; sv.talents.b10 = 1; sv.talents.c10 = 1;
g.saveGame(sv);
g.reset();
g.roomIdx = 10;
g.spawnRoom();
const boss2 = g.enemies.find(e => e.type === 'boss');
if (!boss2 || boss2.maxHp > 401 || boss2.maxHp >= 800) { console.error('FAIL: firstBossExecute hp=' + (boss2 ? boss2.maxHp : 'none')); process.exit(1); }
console.log('BOSS_EXEC_OK hp=' + boss2.hp + '/' + boss2.maxHp);
g.player.hp = 10;
g.hurtPlayer(50);
if (g.state !== 'playing' || g.player.hp < g.player.maxHp - 1 || g.deathImmuneUsed !== true) {
  console.error('FAIL: deathImmune'); process.exit(1);
}
console.log('DEATH_IMMUNE_OK hp=' + g.player.hp);
g.freeRefreshUsed = false;
g.roomIdx = 2;
g.spawnRoom();
g.openAltar();
g.player.energy = 0;
g.refreshConverges();
if (g.freeRefreshUsed !== true || g.player.energy !== 0) { console.error('FAIL: altarFreeRefresh'); process.exit(1); }
console.log('FREE_REFRESH_OK');

// 触控层测试（摇杆移动 + 瞄准自动开火）
g.reset();
g.touchActive = true;
g.touch.moveVec = { x: 1, y: 0 };
g.touch.aimVec = { x: 1, y: 0 };
g.touch.aiming = true;
g.mouse.down = false;
g.keys.clear();
const px0 = g.player.x;
g.updatePlayer(0.5);
if (g.player.x <= px0) { console.error('FAIL: touch move'); process.exit(1); }
if (g.bullets.length === 0) { console.error('FAIL: touch fire'); process.exit(1); }
console.log('TOUCH_OK x=' + g.player.x.toFixed(0) + ' bullets=' + g.bullets.length);

// 敌人词条系统
g.reset();
g.roomIdx = 0;
g.spawnRoom(true);
if (g.state !== 'affix' || g.affixOptions.length !== 3) { console.error('FAIL: affix open'); process.exit(1); }
if (new Set(g.affixOptions.map(a => a.name)).size !== 3) { console.error('FAIL: affix distinct'); process.exit(1); }
g.skipAffix();
if (g.state !== 'playing' || g.roomFx !== null) { console.error('FAIL: affix skip'); process.exit(1); }
g.roomIdx = 0;
g.spawnRoom(true);
g.chooseAffix(0);
if (g.state !== 'playing' || !g.roomFx || !g.roomAffixName) { console.error('FAIL: affix choose'); process.exit(1); }
console.log('AFFIX_OK pick=' + g.roomAffixName);

// 武器体系：切换
g.reset();
g.player.weapons = ['pistol', 'shotgun'];
g.player.weapon = 'pistol';
g.swapWeapon();
if (g.player.weapon !== 'shotgun') { console.error('FAIL: swap'); process.exit(1); }
console.log('SWAP_OK ' + g.player.weapon);

// 商店房
g.reset();
g.roomIdx = 7;
g.spawnRoom();
if (!g.shop) { console.error('FAIL: shop spawn'); process.exit(1); }
g.player.energy = 100;
g.openShop();
if (g.state !== 'shop' || g.shopOffers.length !== 3) { console.error('FAIL: shop open'); process.exit(1); }
g.buyShop(1);
if (g.player.energy !== 80 || !g.shopOffers[1].sold) { console.error('FAIL: shop buy'); process.exit(1); }
g.closeShop();
console.log('SHOP_OK energy=' + g.player.energy);

// 宝箱房
g.reset();
g.roomIdx = 5;
g.spawnRoom();
if (!g.chest) { console.error('FAIL: chest spawn'); process.exit(1); }
g.player.x = g.chest.x; g.player.y = g.chest.y;
g.updatePlayer(0.016);
if (!g.chest.opened) { console.error('FAIL: chest open'); process.exit(1); }
console.log('CHEST_OK');

// 陷阱房
g.reset();
g.roomIdx = 6;
g.spawnRoom();
flush();
if (!g.hazards || g.hazards.length !== 3 || g.enemies.length === 0) { console.error('FAIL: hazard room'); process.exit(1); }
const hp0 = g.player.hp;
g.player.x = g.hazards[0].x; g.player.y = g.hazards[0].y;
g.updatePlayer(0.016);
if (g.player.hp >= hp0) { console.error('FAIL: hazard damage'); process.exit(1); }
console.log('HAZARD_OK hp=' + g.player.hp.toFixed(1));

// 无武器流派（拳脚）
g.reset();
g.enemies = [];
const ue = g.makeEnemy('chaser', 150, 340, null);
g.enemies.push(ue);
g.player.weapons = [];
g.player.weapon = null;
const uhp = ue.hp;
g.tryUnarmed();
if (ue.hp >= uhp) { console.error('FAIL: unarmed'); process.exit(1); }
console.log('UNARMED_OK hp=' + ue.hp.toFixed(1));

// 丢弃武器
g.reset();
g.player.weapons = ['pistol', 'shotgun'];
g.player.weapon = 'pistol';
g.dropWeapon();
if (g.player.weapons.length !== 1 || g.player.weapon !== 'shotgun') { console.error('FAIL: drop weapon'); process.exit(1); }
console.log('DROP_OK');

// 满栏拾取选择
g.reset();
g.player.weapons = ['pistol', 'shotgun'];
g.openWeaponChoice('sniper');
if (g.state !== 'weaponChoice') { console.error('FAIL: weapon choice open'); process.exit(1); }
g.chooseWeaponSlot(0);
if (g.state !== 'playing' || g.player.weapons[0] !== 'sniper') { console.error('FAIL: weapon choice'); process.exit(1); }
console.log('WCHOICE_OK');

// 无尽继续不重开（Boss 门 → 无尽波，聚变保留）
g.endless = true;
g.reset();
g.roomIdx = 10;
g.roomState = 'clear';
g.player.weapons = ['pistol'];
g.player.converges = [{ fx: { move: 0.1 } }];
g.player.x = 1175; g.player.y = 340;
g.updatePlayer(0.016);
if (g.state !== 'transition' || g.nextIsEndless !== true) { console.error('FAIL: endless continue state=' + g.state); process.exit(1); }
for (let i = 0; i < 30; i++) g.update(0.1);
if (g.state === 'affix') g.skipAffix();
if (g.state !== 'playing' || g.endlessWave < 1) { console.error('FAIL: endless wave=' + g.endlessWave + ' state=' + g.state); process.exit(1); }
if (g.player.converges.length !== 1) { console.error('FAIL: converges cleared'); process.exit(1); }
console.log('ENDLESS_KEEP_OK wave=' + g.endlessWave);
g.endless = false;

// 波次结束后发放武器（每房限 1）
g.reset();
g.roomIdx = 0;
g.spawnRoom();
g.enemies = [];
g.wavePending = null;
g.waveIndex = g.totalWaves;
g.pendingWeapons = ['sniper'];  // 波次结束后发放武器（每房限 1）
g.checkRoomState();
if (!g.player.weapons.includes('sniper')) { console.error('FAIL: weapon reward'); process.exit(1); }
console.log('WREWARD_OK weapons=' + g.player.weapons.join(','));

// 撤离门只在 Boss 房前（无尽：第 9 波）
g.endless = true;
g.reset();
g.roomIdx = 10;
g.endlessWave = 8;
g.roomState = 'clear';
g.player.x = 600; g.player.y = 20;
g.updatePlayer(0.016);
if (g.state === 'choice') { console.error('FAIL: extract door too early'); process.exit(1); }
g.endlessWave = 9;
g.updatePlayer(0.016);
if (g.state !== 'choice') { console.error('FAIL: pre-boss extract missing state=' + g.state); process.exit(1); }
g.chooseContinue();
console.log('EXTRACTGATE_OK');
g.endless = false;

// 新敌种：重装（坦克追击）与杀手（突进）
g.reset();
g.enemies = [g.makeEnemy('tank', 400, 340, null), g.makeEnemy('assassin', 520, 340, null)];
for (let i = 0; i < 120; i++) g.updateEnemies(0.016);
if (g.enemies.length !== 2) { console.error('FAIL: new enemies'); process.exit(1); }
if (g.enemies[0].x >= 400) { console.error('FAIL: tank chase'); process.exit(1); }
console.log('ENEMY2_OK tankX=' + g.enemies[0].x.toFixed(0));

// 新系统：地形碰撞 / 视线 / 潜行
g.reset();
g.terrain = { walls: [{ x: 500, y: 300, w: 60, h: 60 }], covers: [{ x: 300, y: 500, w: 80, h: 40, kind: 'wall' }], bushes: [{ x: 300, y: 340, r: 60 }], pits: [], spikes: [] };
if (!g.circleBlocked(520, 320, 10) || g.circleBlocked(200, 200, 10)) { console.error('FAIL: terrain block'); process.exit(1); }
if (g.hasLOS(100, 340, 560, 330) || !g.hasLOS(100, 340, 100, 500)) { console.error('FAIL: LOS'); process.exit(1); }
const ent = { x: 505, y: 330 };
g.resolveTerrain(ent, 14);
if (g.circleRectHit(ent.x, ent.y, 13, g.terrain.walls[0])) { console.error('FAIL: terrain resolve'); process.exit(1); }
g.enemies = [];
g.player.x = 300; g.player.y = 340;
g.updatePlayer(0.016);
if (!g.hidden) { console.error('FAIL: hidden'); process.exit(1); }
g.revealT = 1.5;
g.updatePlayer(0.016);
if (g.hidden) { console.error('FAIL: reveal'); process.exit(1); }
console.log('TERRAIN_HIDE_OK');

// 波次推进
g.reset();
g.roomIdx = 0;
g.spawnRoom();
if (g.totalWaves !== 2 || g.waveIndex !== 1 || !g.wavePending) { console.error('FAIL: waves init ' + g.totalWaves + '/' + g.waveIndex); process.exit(1); }
g.flushWave();
if (g.enemies.length === 0) { console.error('FAIL: wave1 flush'); process.exit(1); }
g.enemies = [];
g.checkRoomState(1.5);
if (g.waveIndex !== 2 || !g.wavePending) { console.error('FAIL: wave2 pending'); process.exit(1); }
g.flushWave();
if (g.enemies.length === 0) { console.error('FAIL: wave2'); process.exit(1); }
g.enemies = [];
g.checkRoomState(0.1);
if (g.roomState !== 'clear') { console.error('FAIL: wave clear'); process.exit(1); }
console.log('WAVES_OK');

// 计时侵蚀 & 快速奖励
g.reset();
g.roomIdx = 0;
g.spawnRoom();
g.enemies = [];
g.wavePending = null;
g.waveIndex = g.totalWaves;
g.roomTimer = 20;
const en0 = g.player.energy;
g.checkRoomState(0.1);
if (g.player.energy !== en0 + 15) { console.error('FAIL: fast reward'); process.exit(1); }
g.roomTimer = 50; g.roomCleared = false; g.timerActive = true; g.enemies = [];
const hp0t = g.player.hp;
g.updatePlayer(0.016);
if (g.corruption < 1) { console.error('FAIL: corruption'); process.exit(1); }
if (!(g.player.hp < hp0t)) { console.error('FAIL: corruption dmg'); process.exit(1); }
console.log('TIMER_OK corruption=' + g.corruption + ' hp=' + g.player.hp.toFixed(1));
g.touch.aiming = false;
g.touch.moveVec = { x: 0, y: 0 };
g.touchActive = false;
g.reset();

// 渲染冒烟：新 2D 模型 / 地形 / 潜行绘制
g.reset();
g.roomIdx = 0;
g.spawnRoom();
g.render();
g.hidden = true;
g.render();
g.update(0.016);
console.log('RENDER_OK');

// ===== P1 新功能 =====
// 波次出生预警
g.reset(); g.roomIdx = 0; g.spawnRoom();
if (!g.wavePending || g.wavePending.markers.length === 0 || g.enemies.some(e => e.type !== 'enchanter')) { console.error('FAIL: wave telegraph'); process.exit(1); }
g.wavePending.t = 0.02; g.update(0.03);
if (g.enemies.length === 0) { console.error('FAIL: wave flush by timer'); process.exit(1); }
console.log('TELEGRAPH_OK');

// 草丛回血 + 敌人随机搜索
g.reset(); g.enemies = []; g.wavePending = null;
g.terrain = { walls: [], covers: [], bushes: [{ x: 300, y: 340, r: 60 }], pits: [], spikes: [] };
g.player.x = 300; g.player.y = 340; g.player.hp = 50;
g.updatePlayer(0.5);
if (!g.hidden || !(g.player.hp > 50)) { console.error('FAIL: grass heal'); process.exit(1); }
console.log('GRASS_HEAL_OK hp=' + g.player.hp.toFixed(1));
g.enemies = [g.makeEnemy('chaser', 500, 340, null)];
const sx0 = g.enemies[0].x, sy0 = g.enemies[0].y;
for (let i = 0; i < 60; i++) g.updateEnemies(0.016);
if (g.enemies[0].x === sx0 && g.enemies[0].y === sy0) { console.error('FAIL: enemy search wander'); process.exit(1); }
console.log('SEARCH_OK');

// 可破坏场景 + 深渊（玩家/敌人）
g.terrain = { walls: [], covers: [{ x: 500, y: 300, w: 60, h: 60, kind: 'crate', hp: 20 }], bushes: [], pits: [], spikes: [] };
g.damageProp(g.terrain.covers[0], 25);
if (g.terrain.covers.length !== 0) { console.error('FAIL: destructible'); process.exit(1); }
g.terrain = { walls: [], covers: [], bushes: [], pits: [{ x: 500, y: 300, w: 60, h: 60 }], spikes: [] };
g.player.x = 520; g.player.y = 320;
g.updatePlayer(0.016);
if (g.state !== 'gameover') { console.error('FAIL: abyss player'); process.exit(1); }
g.reset(); g.enemies = [g.makeEnemy('chaser', 520, 320, null)];
g.terrain = { walls: [], covers: [], bushes: [], pits: [{ x: 500, y: 300, w: 60, h: 60 }], spikes: [] };
g.updateEnemies(0.016);
if (g.enemies.length !== 0) { console.error('FAIL: abyss enemy'); process.exit(1); }
console.log('TERRAIN_KILL_OK');

// 局外等级存档
g.reset();
const lv0 = g.loadSave().level || 1;
g.grantMetaXp(500);
if (!(g.loadSave().level > lv0)) { console.error('FAIL: meta level'); process.exit(1); }
console.log('META_LEVEL_OK level=' + g.loadSave().level);

// ===== 大招系统 =====
g.reset();
g.killDists = [100, 120, 140, 160, 180, 200, 220, 240];
g.ultCharge = 99;
g.addUltCharge(1);
if (g.state !== 'ultChoice' || g.ultStyle !== 'bruiser' || g.ultOptions.length !== 3) { console.error('FAIL: ult choice open'); process.exit(1); }
g.chooseUltEnh(0);
if (g.state !== 'playing' || !g.ultReady) { console.error('FAIL: ult choose'); process.exit(1); }
g.player.weapon = 'pistol'; g.player.stones.pistol = 'thunder'; g.player.weapons = ['pistol'];
g.enemies = [g.makeEnemy('chaser', 400, 340, null)];
g.ultCharge = 100;
g.castUlt();
if (g.ultCharge !== 0 || g.bullets.length === 0) { console.error('FAIL: ult cast'); process.exit(1); }
console.log('ULT_OK style=' + g.ultStyle);

// 技巧风格 + 32 套大招名称
g.reset();
g.killDists = [500, 500, 500, 500, 500, 500, 500, 500];
g.ultCharge = 99; g.addUltCharge(1);
if (g.ultStyle !== 'finesse') { console.error('FAIL: finesse style'); process.exit(1); }
g.skipUltChoice();
let ucount = 0;
for (const w of ['pistol','smg','shotgun','sniper','staff','grenade','hammer','blade']) for (const st of ['thunder','fire','chain','frost']) { g.player.weapon = w; g.player.stones[w] = st; if (g.ultName()) ucount++; }
if (ucount !== 32) { console.error('FAIL: ult names count'); process.exit(1); }
console.log('ULT_NAMES_OK ' + ucount);

// 重铸房
g.reset();
g.ultEnh = { bsplit: 1 };
g.roomIdx = 8;
g.spawnRoom();
if (g.state !== 'reforge' || !g.reforge) { console.error('FAIL: reforge enter'); process.exit(1); }
g.reforgeEnh('bsplit');
if (g.ultEnh.bsplit || Object.keys(g.ultEnh).length !== 1) { console.error('FAIL: reforge reroll'); process.exit(1); }
g.closeReforge();
if (g.state !== 'playing') { console.error('FAIL: reforge close'); process.exit(1); }
console.log('REFORGE_OK');

// 附魔石（技能石合并后）：附魔怪掉高阶附魔石
g.reset();
const ench = g.rollStoneWeighted(0.9);
if (!ench || !ench.id || typeof ench.r !== 'number') { console.error('FAIL: rollStoneWeighted'); process.exit(1); }
g.attachStone('pistol', ench);
if (!g.player.stones.pistol) { console.error('FAIL: enchant attach'); process.exit(1); }
g.enchanterLeft = 2; g.enchantDropped = false;
g.player.x = 100; g.player.y = 340; g.enemies = [];
g.spawnEnchanter();
if (g.enemies.length !== 1 || g.enemies[0].type !== 'enchanter' || g.enchanterLeft !== 1) { console.error('FAIL: enchanter spawn'); process.exit(1); }
g.enemies[0].escapeT = 0.001;
g.updateEnemies(0.01);
if (g.enemies.length !== 0 || !g.pickups.some(k => k.kind === 'stone') || !g.enchantDropped) { console.error('FAIL: enchanter escape drop'); process.exit(1); }
const ep = g.pickups.find(k => k.kind === 'stone');
g.player.x = ep.x; g.player.y = ep.y;
g.updatePickups(0.016);
console.log('ENCHANT_OK ' + g.stoneLabel(g.player.stones.pistol));

// 血包每房最多 2 个
g.reset(); g.roomIdx = 0; g.spawnRoom(); g.wavePending = null; g.enemies = [];
if (g.healDropThisRoom !== 0) { console.error('FAIL: heal counter init'); process.exit(1); }
g.pickups = []; g.healDropThisRoom = 0;
const origRandom = Math.random;
Math.random = () => 0.25;
for (let i = 0; i < 6; i++) { const e = g.makeEnemy('add', 200 + i * 10, 200, null); g.enemies.push(e); g.killEnemy(e); }
Math.random = origRandom;
const healCount = g.pickups.filter(k => k.kind === 'heal').length;
if (healCount !== 2) { console.error('FAIL: heal cap got ' + healCount); process.exit(1); }
console.log('HEAL_CAP_OK ' + healCount);

// ===== 技能石稀有度 + 合成 / 房间选择 / 机关门 =====
g.reset();
g.player.stones.pistol = 'fire';
g.attachStone('pistol', { id: 'water', r: 0, parts: ['water'] });
if (!g.player.stones.pistol || g.player.stones.pistol.id !== 'obsidian') { console.error('FAIL: stone combo'); process.exit(1); }
g.attachStone('pistol', { id: 'obsidian', r: 0, parts: ['fire','water'] });
if (g.player.stones.pistol.r !== 1) { console.error('FAIL: stone rarity up'); process.exit(1); }
console.log('STONE_FUSE_OK ' + g.stoneLabel(g.player.stones.pistol));

// 房间选择
g.reset(); g.roomIdx = 0; g.spawnRoom(); g.flushWave(); g.enemies = []; g.checkRoomState(1.5); g.flushWave(); g.enemies = []; g.checkRoomState(0.1);
if (g.roomState !== 'clear') { console.error('FAIL: room choice setup'); process.exit(1); }
g.player.x = 1175; g.player.y = 340; g.updatePlayer(0.016);
if (g.state !== 'roomChoice' || g.roomOptions.length !== 3) { console.error('FAIL: room choice open ' + g.state); process.exit(1); }
const chosen = g.roomOptions[0];
g.chooseRoomOption(0);
if (g.state !== 'transition' || g.roomIdx !== chosen - 1) { console.error('FAIL: room choice pick'); process.exit(1); }
console.log('ROOM_CHOICE_OK -> ' + chosen);

// 机关箱顺序 → 隐藏门
g.reset(); g.terrain = { walls: [], covers: [{ x: 400, y: 200, w: 30, h: 30, kind: 'rune', hp: 16, maxHp: 16, order: 1 }, { x: 500, y: 200, w: 30, h: 30, kind: 'rune', hp: 16, maxHp: 16, order: 2 }, { x: 600, y: 200, w: 30, h: 30, kind: 'rune', hp: 16, maxHp: 16, order: 3 }], bushes: [], pits: [], spikes: [] };
g.runeProgress = 0; g.sealSolved = false; g.secretDoor = null;
g.damageProp(g.terrain.covers[1], 99);
if (g.runeProgress !== 0) { console.error('FAIL: rune wrong order'); process.exit(1); }
g.terrain.covers = [{ x: 400, y: 200, w: 30, h: 30, kind: 'rune', hp: 16, maxHp: 16, order: 1 }, { x: 500, y: 200, w: 30, h: 30, kind: 'rune', hp: 16, maxHp: 16, order: 2 }, { x: 600, y: 200, w: 30, h: 30, kind: 'rune', hp: 16, maxHp: 16, order: 3 }];
g.runeProgress = 0; g.sealSolved = false; g.secretDoor = null;
const r1 = g.terrain.covers[0], r2 = g.terrain.covers[1], r3 = g.terrain.covers[2];
g.damageProp(r1, 99); g.damageProp(r2, 99); g.damageProp(r3, 99);
if (!g.sealSolved || !g.secretDoor) { console.error('FAIL: rune solve'); process.exit(1); }
console.log('RUNE_OK');

// ===== 蓄力 + 新武器 =====
g.reset(); g.player.weapon = 'railgun'; g.player.weapons = ['railgun']; g.enemies = []; g.wavePending = null;
g.mouse.down = true;
g.updatePlayer(0.1); g.updatePlayer(0.1); g.updatePlayer(0.1);
const ct = g.player.chargeT;
if (!(ct > 0.25) || !g.player.charging) { console.error('FAIL: charge build ' + ct); process.exit(1); }
g.mouse.down = false; g.updatePlayer(0.016);
if (g.bullets.length === 0 || g.player.charging) { console.error('FAIL: charge release'); process.exit(1); }
console.log('CHARGE_OK ct=' + ct.toFixed(2) + ' bullets=' + g.bullets.length);
g.reset(); g.player.weapon = 'mine'; g.player.weapons = ['mine']; g.enemies = []; g.wavePending = null;
g.mouse.down = true; g.updatePlayer(0.016); g.mouse.down = false; g.updatePlayer(0.016);
if (!g.mines || g.mines.length === 0) { console.error('FAIL: mine place'); process.exit(1); }
console.log('MINE_OK');
g.reset(); g.player.weapon = 'gust'; g.player.weapons = ['gust']; g.enemies = [g.makeEnemy('chaser', 200, 340, null)]; g.wavePending = null; g.player.x = 100; g.player.y = 340; g.player.face = 0;
g.mouse.down = true; g.updatePlayer(0.016); g.mouse.down = false; g.updatePlayer(0.016);
if (g.enemies.length && g.enemies[0].x <= 200) { console.error('FAIL: gust push'); process.exit(1); }
console.log('GUST_OK');

// 回归：过门 transition 完成后词条面板必须弹出（QA bug #1）
g.reset(); g.roomIdx = 0; g.state = 'transition'; g.fade = 1; g.fadeMode = 'out'; g.nextIsEndless = false;
g.update(0.01);
if (g.state !== 'affix' || !g.affixOptions || g.affixOptions.length !== 3) { console.error('FAIL: affix after transition state=' + g.state); process.exit(1); }
g.skipAffix();
console.log('AFFIX_TRANSITION_OK');

// ===== 大地图 + 镜头跟随 =====
g.reset(); g.roomIdx = 1; g.spawnRoom();
if (g.CFG.roomW !== 2400 || g.CFG.roomH !== 1360) { console.error('FAIL: big room size'); process.exit(1); }
g.player.x = 1800; g.player.y = 1000; g.updateCamera();
if (!(g.camX > 0 && g.camY > 0)) { console.error('FAIL: camera follow'); process.exit(1); }
g.render();
g.roomIdx = 0; g.spawnRoom();
if (g.CFG.roomW !== 1200 || g.CFG.roomH !== 680) { console.error('FAIL: small room restore'); process.exit(1); }
g.updateCamera();
if (g.camX !== 0 || g.camY !== 0) { console.error('FAIL: small camera zero'); process.exit(1); }
console.log('BIGMAP_CAMERA_OK');

// 大地图瞄准需加镜头偏移 (用户反馈)
g.reset(); g.roomIdx = 1; g.spawnRoom(); g.enemies = []; g.wavePending = null; g.keys.clear(); g.mouse.down = false;
g.player.x = 1800; g.player.y = 1000; g.updateCamera();
if (!(g.camX > 0)) { console.error('FAIL: camera not moved'); process.exit(1); }
g.mouse.x = 1900 - g.camX; g.mouse.y = (1000 - g.camY) * g.CFG.squash;
g.updatePlayer(0.016);
if (Math.abs(g.player.face) > 0.05) { console.error('FAIL: camera aim face=' + g.player.face.toFixed(2)); process.exit(1); }
console.log('CAMERA_AIM_OK');

// 词条与上一战用时挂钩（快→好，慢→坏）
g.reset(); g.roomIdx = 1; g.spawnRoom(); g.wavePending = null; g.enemies = [g.makeEnemy('chaser', 400, 340, null)]; g.state = 'playing';
g.lastBattleTime = 20; g.beginRoomAffix();
const goodFast = g.affixOptions.filter(a => a.good).length;
if (goodFast < 2) { console.error('FAIL: fast affix good=' + goodFast); process.exit(1); }
g.chooseAffix(0);
g.enemies = [g.makeEnemy('chaser', 400, 340, null)]; g.wavePending = null; g.state = 'playing';
g.lastBattleTime = 100; g.beginRoomAffix();
const goodSlow = g.affixOptions.filter(a => a.good).length;
if (goodSlow > 1) { console.error('FAIL: slow affix good=' + goodSlow); process.exit(1); }
g.chooseAffix(0);
if (typeof g.sfx !== 'function') { console.error('FAIL: sfx missing'); process.exit(1); }
g.sfx('shoot');
console.log('AFFIX_TIME_OK fastGood=' + goodFast + ' slowGood=' + goodSlow);

// 元素反应（复合石 1+1>2，飘字提示）
g.reset(); const re = g.makeEnemy('chaser', 300, 340, null); re.hp = 9999; re.maxHp = 9999; g.enemies = [re];
const shockedStone = { id: 'shocked', r: 2, parts: ['thunder', 'water'] };
let seenReact = false;
for (let i = 0; i < 25 && !seenReact; i++) { g.floaters = []; g.applyStoneEffects(re, shockedStone, 30); seenReact = g.floaters.some(fl => fl.text === '感电！'); }
if (!seenReact) { console.error('FAIL: element reaction'); process.exit(1); }
console.log('REACTION_OK');
