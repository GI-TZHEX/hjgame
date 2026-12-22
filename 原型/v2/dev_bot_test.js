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
function botRun(wid) {
  g.startRun(wid);
  let frames = 0; let minHp = 100;
  while (frames < 60000 && g.state !== 'over') {
    frames++;
    if (g.state === 'choice') {
      const opts = g.choices;
      const pick = (process.argv[2] === 'random') ? opts[Math.floor(Math.random() * opts.length)] : (opts.includes('wlvup') ? 'wlvup' : opts[Math.floor(Math.random() * opts.length)]);
      g.chooseCard(pick);
      continue;
    }
    if (g.state !== 'play') break;
    const p = g.player;
    let ne = null, nd = 1e9;
    for (const e of g.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; ne = e; } }
    if (ne) { g.mouse.x = ne.x; g.mouse.y = ne.y; g.mouse.down = true; } else g.mouse.down = false;
    g.keys.clear();
    let fx = 0, fy = 0;
    const melee = (wid === 'fist' || wid === 'blade');
    for (const e of g.enemies) { const dx = p.x - e.x, dy = p.y - e.y; const d = Math.hypot(dx, dy) || 1; const R = melee ? 72 : 210; if (d < R) { fx += dx / d * (R - d); fy += dy / d * (R - d); } }
    if (melee && ne && nd > 76) { fx += (ne.x - p.x) / nd * 90; fy += (ne.y - p.y) / nd * 90; }
    if (p.x < 36 + 90) fx += 60; if (p.x > 1244 - 90) fx -= 60;
    if (p.y < 96 + 80) fy += 60; if (p.y > 692 - 80) fy -= 60;
    if (fx > 12) g.keys.add('KeyD'); if (fx < -12) g.keys.add('KeyA');
    if (fy > 12) g.keys.add('KeyS'); if (fy < -12) g.keys.add('KeyW');
    let danger = nd < 58;
    for (const b of g.ebullets) if (Math.hypot(b.x - p.x, b.y - p.y) < 42) danger = true;
    for (const t of g.teles) if (!t.friendly && Math.hypot(t.x - p.x, t.y - p.y) < t.r + 18) danger = true;
    if (danger && p.dashCd <= 0) g.tryDash();
    if (p.energy >= 100) g.castUlt();
    g.update(0.016);
    if (g.state === 'play' && g.player.hp < minHp) minHp = g.player.hp;
  }
  return { won: !!g.won, state: g.state, wave: g.waveIdx + 1, time: g.time, kills: g.kills, hp: Math.max(0, Math.round(g.player.hp)), threads: g.player.threads, wlv: g.player.wlv, hurtN: g.hurtN || 0, minHp: Math.round(minHp) }; 
}
const N = 10;
let all = [];
for (const wid of ['fist', 'blade', 'gun', 'staff', 'boomerang']) {
  let wins = 0, waves = 0, times = 0, hps = 0, low = 0, hurts = 0, mins = 0;
  for (let i = 0; i < N; i++) {
    const r = botRun(wid);
    all.push(r);
    if (r.won) wins++;
    if (r.hp <= 35) low++;
    waves += r.wave; times += r.time; hps += r.hp; hurts += r.hurtN; mins += r.minHp;
  }
  console.log(`${wid}: wins ${wins}/${N}  avgWave ${(waves/N).toFixed(1)}  avgTime ${(times/N).toFixed(0)}s  minHp ${(mins/N).toFixed(0)}  endHp ${(hps/N).toFixed(0)}  lowEnds ${low}`);
}
console.log('BOT_DONE');
