/* 汇界 · 逆命 v2 — 冒烟/核心机制测试（Node VM，无浏览器） */
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const code = fs.readFileSync(path.join(dir, 'data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(dir, 'game.js'), 'utf8');

function makeEl(id) {
  return {
    id, style: {}, textContent: '', innerHTML: '', dataset: {}, onclick: null,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, appendChild() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
  };
}
const els = {};
const canvas = makeEl('game');
const ctx = new Proxy({ canvas }, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'measureText') return () => ({ width: 0 });
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (k === 'getImageData') return () => ({ data: [] });
    const f = () => {}; t[k] = f; return f;
  },
  set(t, k, v) { t[k] = v; return true; },
});
canvas.getContext = () => ctx;
canvas.addEventListener = () => {};

const documentObj = {
  getElementById(id) { if (id === 'game') return canvas; if (!els[id]) els[id] = makeEl(id); return els[id]; },
  createElement(tag) { return makeEl('created-' + tag); },
  addEventListener() {},
};
const store = {};
const localStorageObj = { getItem(k) { return k in store ? store[k] : null; }, setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } };

let domReady = null;
const windowObj = {
  addEventListener(type, fn) { if (type === 'DOMContentLoaded') domReady = fn; },
};
windowObj.window = windowObj;

const sandbox = {
  window: windowObj, document: documentObj, localStorage: localStorageObj,
  console, Math, Date, JSON, Object, Array, Number, String, Boolean, Set, Map, Proxy, Reflect, Infinity, NaN, isFinite, isNaN,
  parseInt, parseFloat, Error, TypeError, RangeError, setTimeout, clearTimeout,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'v2-bundle.js' });
if (domReady) domReady();
const g = windowObj.__game;
if (!g) { console.error('FAIL: game not created'); process.exit(1); }
function must(cond, msg) { if (!cond) { console.error('FAIL: ' + msg); process.exit(1); } }

// ---------- 标题 & 开局 ----------
must(g.state === 'title', 'title state');
g.startRun('fist');
must(g.state === 'play' && g.waveIdx === 0, 'startRun');
must(g.spawns.length === 7, 'wave 1 spawns = ' + g.spawns.length);
for (let i = 0; i < 40; i++) g.update(0.05);
must(g.enemies.length === 7, 'spawns resolved ' + g.enemies.length);
console.log('START_OK spawns->enemies=' + g.enemies.length);

// ---------- 普通攻击 / 伤害 / 能量 / 击杀 ----------
g.enemies = []; g.spawns = [];
const e1 = g.spawnEnemy('chaser', g.player.x + 55, g.player.y);
g.mouse.x = g.player.x + 200; g.mouse.y = g.player.y; g.mouse.down = false; g.mouse.right = false;
g.updatePlayer(0.016);
const hp0 = e1.hp, en0 = g.player.energy;
g.basicAttack();
must(e1.hp < hp0, 'fist damage ' + e1.hp + ' < ' + hp0);
must(g.player.energy > en0, 'energy gain');
const h1 = e1.hp;
for (let i = 0; i < 12 && !e1.dead; i++) { e1.x = g.player.x + 55; e1.y = g.player.y; g.player.atkCd = 0; g.updatePlayer(0.001); g.basicAttack(); }
must(g.kills >= 1, 'kill counted');
console.log('ATTACK_OK dmg=' + (hp0 - e1.hp) + ' kills=' + g.kills);

// ---------- 命线（不暴毙 / 断线重续） ----------
g.startRun('gun'); g.spawns = []; g.enemies = []; g.ebullets = [];
g.player.hp = 10; g.player.invulnT = 0; g.player.threads = 1;
g.hurt(999);
must(g.state === 'play', 'thread keeps alive');
must(g.player.hp > 0 && g.player.threads === 0, 'thread consumed hp=' + g.player.hp);
must(g.player.invulnT > 2, 'revive invuln');
console.log('THREAD_OK hp=' + Math.round(g.player.hp) + ' threads=' + g.player.threads);
g.player.invulnT = 0;
g.hurt(999);
if (g.state === 'play') { g.player.invulnT = 0; g.hurt(999); }
if (g.state === 'play') { g.player.invulnT = 0; g.hurt(999); }
must(g.state === 'over', 'death without thread state=' + g.state);
console.log('DEATH_OK');
g.startRun('gun'); g.spawns = []; g.enemies = []; g.ebullets = [];

// ---------- 受伤上限（不暴毙） ----------
g.player.hp = 100; g.player.invulnT = 0;
g.hurt(9999);
must(g.player.hp > 60, 'hit cap works hp=' + g.player.hp);
console.log('HITCAP_OK hp=' + Math.round(g.player.hp));

// ---------- 极限闪避 ----------
g.startRun('gun'); g.spawns = []; g.enemies = []; g.ebullets = []; g.player.energy = 0;
g.player.face = 0; g.mouse.x = g.player.x + 100; g.mouse.y = g.player.y;
g.updatePlayer(0.001);
g.tryDash();
must(g.player.dashT > 0, 'dash started');
g.ebullets.push({ x: g.player.x + g.player.dashX * 14, y: g.player.y + g.player.dashY * 14, vx: 0, vy: 0, r: 6, dmg: 10, t: 0 });
g.update(0.016);
must(g.dodges === 1, 'perfect dodge counted ' + g.dodges);
must(g.player.energy > 0, 'perfect dodge energy');
must(g.slowT > 0, 'perfect dodge slowmo');
console.log('DODGE_OK energy=' + Math.round(g.player.energy));

// ---------- 擦弹 ----------
g.startRun('gun'); g.spawns = []; g.enemies = []; g.ebullets = []; g.player.energy = 0;
g.ebullets.push({ x: g.player.x + 30, y: g.player.y, vx: 0, vy: 0, r: 5, dmg: 10, t: 0 });
g.update(0.016);
must(g.grazes === 1, 'graze counted ' + g.grazes);
must(g.player.energy > 0, 'graze energy');
console.log('GRAZE_OK energy=' + Math.round(g.player.energy));

// ---------- 残响大招（清弹/无敌/伤害/回复） ----------
g.startRun('fist'); g.spawns = []; g.enemies = []; g.ebullets = [];
const eb1 = g.spawnEnemy('chaser', g.player.x + 70, g.player.y);
g.ebullets.push({ x: g.player.x + 40, y: g.player.y, vx: 0, vy: 0, r: 5, dmg: 10, t: 0 });
g.player.energy = 100; g.player.hp = 50;
g.castUlt();
must(g.player.energy < 100, 'ult spends energy ' + g.player.energy);
must(g.player.invulnT > 1, 'ult invuln');
must(g.ebullets.length === 0, 'ult clears bullets');
must(eb1.hp < eb1.maxHp, 'ult damage');
must(g.player.hp > 50, 'ult heals');
console.log('ULT_OK enemyHp=' + eb1.hp + ' hp=' + g.player.hp);

// ---------- 聚变 + 三选一 + 波次推进 ----------
g.startRun('fist'); g.spawns = []; g.enemies = [];
g.update(0.7);
must(g.state === 'choice', 'choice state ' + g.state);
must(g.choices.length === 3, '3 choices');
g.player.up.split = 1; g.player.up.bounce = 1;
g.recalcFusions(true);
must(g.fusions.swarm === true, 'fusion swarm');
must(g.save.fusions.includes('swarm'), 'fusion saved');
g.chooseCard(g.choices[0]);
must(g.state === 'play' && g.waveIdx === 1, 'next wave after choice ' + g.state + ' ' + g.waveIdx);
must(g.spawns.length > 0, 'wave2 spawns');
console.log('FUSION_OK wave=' + g.waveIdx + ' fusions=' + Object.keys(g.fusions).join(','));

// ---------- 强化数值 ----------
g.startRun('fist'); g.spawns = []; g.enemies = [];
g.player.up.power = 1; g.calc();
must(Math.abs(g.st.dmg - 1.25) < 1e-9, 'power dmg=' + g.st.dmg);
g.player.up.boil = 1; g.player.hp = 20; g.calc();
must(g.st.edge === true && g.st.dmg > 1.5, 'edge boil dmg=' + g.st.dmg);
g.chooseCard('wlvup'); // may fail because state not choice; call direct check after forcing state
console.log('STATS_OK dmg=' + g.st.dmg);

// ---------- 武器淬炼 ----------
g.startRun('gun'); g.spawns = []; g.enemies = [];
g.state = 'choice'; g.choices = ['wlvup'];
g.chooseCard('wlvup');
must(g.player.wlv === 2, 'wlv 2');
console.log('WLV_OK wlv=' + g.player.wlv);

// ---------- Boss 波 ----------
g.startRun('fist');
g.waveIdx = 7; g.spawns = []; g.enemies = []; g.startWave(7);
for (let i = 0; i < 30; i++) g.update(0.05);
const boss = g.enemies.find(e => e.type === 'boss');
must(boss, 'boss spawned');
g.dealDamage(boss, 9999, { crit: true });
must(g.victoryT > 0, 'victory timer');
for (let i = 0; i < 40 && g.state === 'play'; i++) g.update(0.05);
must(g.state === 'over', 'victory state ' + g.state);
console.log('BOSS_OK hp=' + Math.round(boss.hp) + ' state=' + g.state);

// ---------- 死亡结算写存档 ----------
g.startRun('blade'); g.spawns = []; g.enemies = []; g.player.threads = 0; g.player.invulnT = 0; g.player.hp = 5;
g.hurt(999);
must(g.state === 'over', 'lose state');
console.log('END_OK runs=' + g.save.runs + ' best=' + g.save.best);


// ---------- 燃血（以血换能量 + 沸腾） ----------
g.startRun('fist'); g.spawns = []; g.enemies = []; g.player.energy = 0; g.player.hp = 100; g.player.boilT = 0;
g.burnBlood();
must(g.player.energy > 0 && g.player.hp < 100 && g.player.boilT > 0, 'burn blood');
g.calc();
must(g.st.edge === true, 'boilT makes edge');
console.log('BURNBLOOD_OK hp=' + Math.round(g.player.hp) + ' energy=' + Math.round(g.player.energy));
// ---------- 聚变实际生效检查 ----------
g.startRun('fist'); g.spawns = []; g.enemies = [];
g.player.up.haste = 1; g.player.up.dash = 1; g.recalcFusions(false);
must(g.fusions.wind === true, 'wind fusion on');
g.player.dashCd = 0; g.tryDash();
must(g.player.windT > 0, 'wind triggers on dash');
g.startRun('staff'); g.spawns = []; g.enemies = [];
g.player.up.homing = 1; g.player.up.split = 1; g.recalcFusions(false);
must(g.fusions.starfall === true, 'starfall on');
const tgt = g.spawnEnemy('chaser', 600, 360); tgt.hp = 9999; tgt.maxHp = 9999;
const bb = g.spawnBullet({ x: tgt.x - 10, y: tgt.y, vx: 100, vy: 0, dmg: 5, homing: true, split: 1, tier: 0 });
g.bulletHit(bb, tgt);
must(g.bullets.some(x => x.homing && x.tier === 1), 'starfall mini homing');
g.startRun('gun'); g.spawns = []; g.enemies = [];
g.player.up.arc = 1; g.player.up.burn = 1; g.recalcFusions(false);
must(g.fusions.overload === true, 'overload on');
const e2 = g.spawnEnemy('chaser', 400, 360); e2.burnT = 2; e2.burnDps = 4;
const e3 = g.spawnEnemy('chaser', 460, 360);
g.chainLightning(e2, 1, 10);
must(e2.burnT === 0, 'overload consumes burn');
must(e3.hp < e3.maxHp, 'overload aoe hits');
g.startRun('gun'); g.spawns = []; g.enemies = [];
g.player.up.explode = 1; g.player.up.burn = 1; g.recalcFusions(false);
must(g.fusions.detonate === true, 'detonate on');
const d1 = g.spawnEnemy('chaser', 400, 360); const d2 = g.spawnEnemy('chaser', 430, 360);
d1.hp = 9999; d1.maxHp = 9999; d2.hp = 9999; d2.maxHp = 9999;
g.calc(); g.dealDamage(d1, 5, {});
must(d2.burnT > 0, 'detonate burn spread');
console.log('FUSION_FX_OK');
// ---------- 命线清弹后 updateEBullets 不崩（fuzz 回归） ----------
g.startRun('gun'); g.spawns = []; g.enemies = [];
g.player.threads = 1; g.player.hp = 5; g.player.invulnT = 0;
g.ebullets.push({ x: g.player.x, y: g.player.y, vx: 0, vy: 0, r: 5, dmg: 20, t: 0 });
g.ebullets.push({ x: g.player.x + 2, y: g.player.y, vx: 0, vy: 0, r: 5, dmg: 20, t: 0 });
g.update(0.016);
must(g.player.threads === 0 && g.player.hp > 0, 'revive on ebullet');
must(g.ebullets.length === 0, 'ebullets cleared');
console.log('EBULLET_REVIVE_OK hp=' + Math.round(g.player.hp));
// ---------- 深层聚变：背水/回响/狂血/燕返/连锁 ----------
g.startRun('gun'); g.spawns = []; g.enemies = [];
g.player.up.crit = 1; g.player.up.glass = 1; g.recalcFusions(false);
must(g.fusions.backwater === true, 'backwater on'); g.calc();
must(g.st.critMul === 2.5, 'backwater crit mul ' + g.st.critMul);
g.player.up.energy = 1; g.player.up.ult = 1; g.recalcFusions(false);
must(g.fusions.echo === true, 'echo on');
g.player.energy = 100; g.castUlt();
must(g.player.energy >= 25, 'echo energy ' + g.player.energy);
g.startRun('fist'); g.spawns = []; g.enemies = [];
g.player.up.bloodrage = 1; g.player.up.frenzy = 1; g.recalcFusions(false);
must(g.fusions.fury === true, 'fury on'); g.player.bloodrageT = 3; g.calc();
must(g.st.rate >= 1.3, 'fury rate ' + g.st.rate);
g.startRun('fist'); g.spawns = []; g.enemies = [];
g.player.up.dash = 1; g.player.up.graze = 1; g.recalcFusions(false);
must(g.fusions.swallow === true, 'swallow on'); g.player.swallowT = 1; g.calc();
must(g.st.crit >= 0.35, 'swallow crit ' + g.st.crit);
g.player.up.arc = 1; g.player.up.bounce = 1; g.recalcFusions(false);
must(g.fusions.stormchain === true, 'stormchain on');
console.log('DEEP_FUSION_OK');
// ---------- 一拳超人：满配崩拳满蓄必暴击可一拳带走精英 ----------
g.startRun('fist'); g.spawns = []; g.enemies = [];
{
  const p = g.player;
  p.wlv = 5; p.up = { power: 3, boil: 2, bloodrage: 1, glass: 1, crit: 3, backwater: 1 };
  g.recalcFusions(false); p.bloodrageT = 4; p.hp = 20; p.critReady = true; g.calc();
  const el = g.spawnEnemy('elite', p.x + 50, p.y);
  g.mouse.x = p.x + 100; g.mouse.y = p.y; g.updatePlayer(0.001);
  const before = el.hp; g.releaseHeavy(1);
  must(el.dead === true, 'one punch elite');
  console.log('ONE_PUNCH_OK dmg=' + Math.round(before - el.hp));
}
// ---------- 隐藏技巧：蓄力中闪避不会丢蓄力 ----------
g.startRun('fist'); g.spawns = []; g.enemies = []; g.keys.clear();
g.mouse.down = false; g.mouse.right = true;
g.updatePlayer(0.02); g.updatePlayer(0.02);
must(g.player.charging && g.player.chargeT > 0.03, 'charge started');
g.player.dashCd = 0; g.tryDash();
for (let i = 0; i < 8; i++) g.updatePlayer(0.01);
must(g.player.charging === true && g.player.chargeT > 0.1, 'charge kept through dash ct=' + g.player.chargeT);
g.mouse.right = false; g.updatePlayer(0.01);
must(g.player.charging === false, 'charge released');
console.log('CHARGE_DASH_OK ct=' + g.player.chargeT.toFixed(2));
// ---------- 触屏：摇杆移动 + 自动瞄准 ----------
g.startRun('fist'); g.spawns = []; g.enemies = [];
g.touch.on = true; g.touch.mx = 1; g.touch.my = 0; g.keys.clear();
const tx0 = g.player.x;
const tgtT = g.spawnEnemy('chaser', g.player.x, g.player.y - 100);
g.updatePlayer(0.05);
must(g.player.x > tx0, 'touch move');
must(Math.abs(g.player.face + Math.PI / 2) < 0.1, 'touch auto aim ' + g.player.face.toFixed(2));
g.touch.on = false; g.touch.mx = 0; g.touch.my = 0; g.enemies = [];
console.log('TOUCH_OK');
// ---------- 回旋刃：去程+回程两段、回手消失 ----------
g.startRun('boomerang'); g.spawns = []; g.enemies = []; g.keys.clear();
const bm = g.spawnEnemy('chaser', g.player.x + 200, g.player.y);
bm.hp = 99999; bm.maxHp = 99999; bm.stunT = 999; bm.speed = 0;
g.mouse.x = g.player.x + 100; g.mouse.y = g.player.y; g.mouse.down = false; g.mouse.right = false;
g.updatePlayer(0.001);
g.basicAttack();
let hitCount = 0; let lastHp = bm.hp;
for (let i = 0; i < 80; i++) { g.update(0.016); if (bm.hp < lastHp) { hitCount++; lastHp = bm.hp; } }
must(hitCount >= 1, 'boomerang hit');
for (let i = 0; i < 120; i++) g.update(0.016);
must(g.bullets.filter(b => b.boomerang).length === 0, 'boomerang returned');
g.player.energy = 100; g.castUlt();
must(g.bullets.filter(b => b.boomerang).length > 0, 'boomerang ult');
console.log('BOOMERANG_OK hits=' + hitCount + ' dmg=' + (99999 - bm.hp));
// ---------- 每日挑战：同日期同刷怪位置 / 同选项 ----------
g.startRun('fist', true);
must(g.daily === true && g.dailyKey.length >= 8, 'daily flag');
const ds1 = g.spawns.map(s => Math.round(s.x) + ',' + Math.round(s.y)).join('|');
g.spawns = []; g.enemies = []; g.update(0.7);
const dopt1 = g.choices.join(',');
g.startRun('fist', true);
const ds2 = g.spawns.map(s => Math.round(s.x) + ',' + Math.round(s.y)).join('|');
must(ds1 === ds2, 'daily spawns equal');
g.spawns = []; g.enemies = []; g.update(0.7);
const dopt2 = g.choices.join(',');
must(dopt1 === dopt2, 'daily choices equal ' + dopt1 + ' vs ' + dopt2);
g.startRun('fist'); must(g.daily === false && g.dailyKey === '', 'normal not daily');
console.log('DAILY_OK ' + dopt1 + ' spawns=' + ds1.split('|').length);
console.log('ALL_V2_OK');
