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
console.log('STRESS_START');
let errors = 0;
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
for (let run = 0; run < 300; run++) {
  try {
    g.endless = Math.random() < 0.4;
    g.reset();
    let frames = 0;
    const maxFrames = 450;
    while (frames < maxFrames) {
      frames++;
      const st = g.state;
      if (st === 'affix') { g.chooseAffix(0); continue; }
      if (st === 'levelup') { g.chooseLevel(0); continue; }
      if (st === 'ultChoice') { if (Math.random()<0.5) g.chooseUltEnh(0); else g.skipUltChoice(); continue; }
      if (st === 'altar') { if (Math.random()<0.5) g.chooseConverge(0); else g.closeAltar(); continue; }
      if (st === 'shop') { g.closeShop(); continue; }
      if (st === 'roomChoice') { g.chooseRoomOption(Math.floor(Math.random()*g.roomOptions.length)); continue; }
      if (st === 'weaponChoice') { g.chooseWeaponSlot(0); continue; }
      if (st === 'reforge') { g.closeReforge(); continue; }
      if (st === 'choice') { g.chooseContinue(); continue; }
      if (st === 'paused') { g.togglePause(); continue; }
      if (st === 'gameover' || st === 'victory' || st === 'title') break;
      if (Math.random() < 0.12) g.keys.add(pick(['KeyW','KeyA','KeyS','KeyD']));
      if (Math.random() < 0.1 && g.keys.size) g.keys.delete(pick(Array.from(g.keys)));
      if (Math.random() < 0.08) g.mouse.down = !g.mouse.down;
      g.mouse.x = Math.random()*1280; g.mouse.y = Math.random()*720;
      if (Math.random() < 0.05) g.swapWeapon();
      if (Math.random() < 0.02) g.tryDash();
      if (Math.random() < 0.03) g.castUlt();
      if (Math.random() < 0.03) g.dropWeapon();
      g.update(0.016);
      if (frames % 25 === 0) { g.render(); g.updateHud(); }
      if (!isFinite(g.player.x) || !isFinite(g.player.y) || !isFinite(g.player.hp)) throw new Error('NaN player');
      if (g.enemies.length > 200) throw new Error('enemy explosion ' + g.enemies.length);
    }
    if (run % 50 === 0) console.log('run ' + run + ' ok state=' + g.state + ' room=' + g.roomIdx + ' kills=' + g.kills);
  } catch (e) {
    errors++;
    console.log('RUN ' + run + ' ERROR: ' + (e && e.stack || e));
    if (errors > 8) break;
  }
}
console.log('STRESS_DONE errors=' + errors);
process.exit(errors ? 1 : 0);
