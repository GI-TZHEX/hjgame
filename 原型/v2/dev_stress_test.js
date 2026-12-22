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
let errors = 0;
for (let run = 0; run < 80; run++) {
  try {
    g.startRun(['fist', 'blade', 'gun', 'staff', 'boomerang'][run % 5]);
    let steps = 0;
    while (steps < 14000 && g.state !== 'over') {
      steps++;
      if (g.state === 'choice') { g.chooseCard(g.choices[Math.floor(Math.random() * g.choices.length)]); continue; }
      if (g.state !== 'play') break;
      g.keys.clear();
      if (Math.random() < 0.35) g.keys.add('KeyW');
      if (Math.random() < 0.35) g.keys.add('KeyS');
      if (Math.random() < 0.35) g.keys.add('KeyA');
      if (Math.random() < 0.35) g.keys.add('KeyD');
      g.mouse.x = Math.random() * 1280; g.mouse.y = Math.random() * 720;
      g.mouse.down = Math.random() < 0.65;
      g.mouse.right = Math.random() < 0.12;
      if (Math.random() < 0.03) g.tryDash();
      if (Math.random() < 0.05) g.castUlt();
      if (Math.random() < 0.02) g.burnBlood();
      g.update(0.016);
      if (!isFinite(g.player.x) || !isFinite(g.player.y) || !isFinite(g.player.hp) || !isFinite(g.player.energy)) throw new Error('NaN player');
      if (!isFinite(g.dealt) || !isFinite(g.time) || !isFinite(g.player.energy)) throw new Error('NaN game');
      if (g.enemies.length > 120) throw new Error('enemy explosion ' + g.enemies.length);
      if (g.bullets.length > 500) throw new Error('bullet explosion ' + g.bullets.length);
    }
    if (run % 20 === 0) console.log('run ' + run + ' state=' + g.state + ' wave=' + (g.waveIdx + 1) + ' t=' + Math.round(g.time) + ' hp=' + Math.round(g.player.hp));
  } catch (e) {
    errors++;
    console.log('RUN ' + run + ' ERROR ' + (e && e.stack || e));
    if (errors > 5) break;
  }
}
console.log('V2_STRESS_DONE errors=' + errors);
process.exit(errors ? 1 : 0);
