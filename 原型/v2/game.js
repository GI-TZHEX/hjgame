/* 汇界 · 逆命 v2.0 —— 游戏逻辑（推倒重做）
 * 设计：血线蹦迪（险境/命线/不暴毙） + 技巧（擦弹/极限闪避/蓄力） + 无限聚变（刻印/自动聚变/源器淬炼/残响）
 */
(() => {
  'use strict';
  const W = D.W, H = D.H, A = D.arena;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const dist2 = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };
  const $ = id => (typeof document !== 'undefined' ? document.getElementById(id) : null);
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const SAVE_KEY = 'hujie_v2_save';
  const WLV_MAX = 5;

  class Game {
    constructor(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.state = 'title';
      this.realT = 0; this.time = 0;
      this.keys = new Set();
      this.mouse = { x: W / 2, y: H / 2, down: false, right: false };
      this.assets = {};
      this.upById = {}; D.upgrades.forEach(u => { this.upById[u.id] = u; });
      this.save = this.loadSave();
      this.menuWeapon = 'fist';
      this.ui = {
        screen: $('screen'), hpBox: $('hpBox'), hpFill: $('hpFill'), hpGhost: $('hpGhost'), hpNum: $('hpNum'),
        threads: $('threads'), waveNum: $('waveNum'), waveName: $('waveName'), enBox: $('enBox'), enFill: $('enFill'), enNum: $('enNum'),
        bossBox: $('bossBox'), bossName: $('bossName'), bossFill: $('bossFill'), bossPct: $('bossPct'), hud: $('hud'), build: $('buildBar'), tip: $('tipLine'),
      };
      this.loadAssets();
      this.bindInput();
      this.bindTouch();
      this.showTitle();
      this._lastTs = 0;
      this.raf = this.raf.bind(this);
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(this.raf);
    }

    /* ---------------- 资源 / 存档 ---------------- */
    loadAssets() {
      if (typeof Image === 'undefined') return;
      const files = {
        hero: '../assets/q/hero.png', chaser: '../assets/q/enemy_chaser.png', shooter: '../assets/q/enemy_shooter.png',
        mage: '../assets/q/enemy_mage.png', tank: '../assets/q/enemy_tank.png', boss: '../assets/q/enemy_boss.png',
        assassin: '../assets/q/enemy_assassin.png', portrait: '../assets/q/portrait_hero.png',
      };
      for (const k in files) { try { const im = new Image(); im.src = files[k]; this.assets[k] = im; } catch (e) { /* ignore */ } }
    }
    loadSave() {
      try {
        const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem(SAVE_KEY) : null;
        return Object.assign({ best: 0, runs: 0, wins: 0, embers: 0, fusions: [] }, raw ? JSON.parse(raw) : {});
      } catch (e) { return { best: 0, runs: 0, wins: 0, embers: 0, fusions: [] }; }
    }
    saveNow() { try { if (typeof localStorage !== 'undefined') localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { /* ignore */ } }

    /* ---------------- 输入 ---------------- */
    bindInput() {
      window.addEventListener('keydown', e => {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
        if (e.code === 'Escape') { if (this.state === 'play') this.paused = !this.paused; return; }
        if (e.code === 'KeyH' && this.state === 'title') { this.showHelp(); return; }
        if (e.repeat) return;
        this.keys.add(e.code);
        if (e.code === 'Space') this.tryDash();
        else if (e.code === 'KeyF') this.castUlt();
      else if (e.code === 'KeyE') this.burnBlood();
      });
      window.addEventListener('keyup', e => this.keys.delete(e.code));
      this.cv.addEventListener('mousemove', e => {
        const r = this.cv.getBoundingClientRect();
        this.mouse.x = (e.clientX - r.left) * (W / (r.width || W));
        this.mouse.y = (e.clientY - r.top) * (H / (r.height || H));
      });
      this.cv.addEventListener('mousedown', e => {
        if (this.touch && this.touch.on) return;
        e.preventDefault();
        if (e.button === 0) this.mouse.down = true;
        if (e.button === 2) this.mouse.right = true;
      });
      window.addEventListener('mouseup', e => {
        if (e.button === 0) this.mouse.down = false;
        if (e.button === 2) this.mouse.right = false;
      });
      this.cv.addEventListener('contextmenu', e => e.preventDefault());
      window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.mouse.right = false; if (this.player) { this.player.charging = false; this.player.chargeT = 0; } if (this.state === 'play') this.paused = true; });
    }

    /* ---------------- 触屏：左侧浮动摇杆 + 右下按钮（自动瞄准） ---------------- */
    bindTouch() {
      const stage = document.getElementById('stage');
      if (!stage || !stage.addEventListener) return;
      const joy = document.getElementById('joy'), knob = document.getElementById('joyKnob'), tui = document.getElementById('touchUI');
      this.touch = { on: false, id: null, ox: 0, oy: 0, mx: 0, my: 0 };
      const activate = () => { if (!this.touch.on) { this.touch.on = true; if (tui) tui.classList.add('on'); } };
      window.addEventListener('touchstart', activate, { passive: true });
      stage.addEventListener('touchstart', e => {
        if (this.state !== 'play' || this.touch.id !== null) return;
        const t = e.changedTouches[0]; const r = stage.getBoundingClientRect();
        const x = t.clientX - r.left, y = t.clientY - r.top;
        if (x > r.width * 0.5) return;
        e.preventDefault();
        this.touch.id = t.identifier; this.touch.ox = x; this.touch.oy = y; this.touch.mx = 0; this.touch.my = 0;
        if (joy) { joy.style.left = x + 'px'; joy.style.top = y + 'px'; joy.classList.add('on'); }
        if (knob) knob.style.transform = 'translate(-50%, -50%)';
      }, { passive: false });
      stage.addEventListener('touchmove', e => {
        if (this.touch.id === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier !== this.touch.id) continue;
          const r = stage.getBoundingClientRect();
          const dx = t.clientX - r.left - this.touch.ox, dy = t.clientY - r.top - this.touch.oy;
          const m = Math.hypot(dx, dy) || 1; const k = Math.min(1, m / 52);
          this.touch.mx = dx / m * k; this.touch.my = dy / m * k;
          if (knob) knob.style.transform = 'translate(calc(-50% + ' + (dx / m * k * 36) + 'px), calc(-50% + ' + (dy / m * k * 36) + 'px))';
        }
      }, { passive: true });
      const end = e => {
        if (this.touch.id === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier !== this.touch.id) continue;
          this.touch.id = null; this.touch.mx = 0; this.touch.my = 0;
          if (joy) joy.classList.remove('on');
          if (knob) knob.style.transform = 'translate(-50%, -50%)';
        }
      };
      stage.addEventListener('touchend', end); stage.addEventListener('touchcancel', end);
      const bindBtn = (id, down, up) => {
        const el = document.getElementById(id); if (!el || !el.addEventListener) return;
        el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); activate(); down(); }, { passive: false });
        const uf = e => { if (e) { e.preventDefault(); e.stopPropagation(); } if (up) up(); };
        el.addEventListener('touchend', uf, { passive: false });
        el.addEventListener('touchcancel', uf, { passive: false });
      };
      bindBtn('tbAttack', () => { this.mouse.down = true; }, () => { this.mouse.down = false; });
      bindBtn('tbCharge', () => { this.mouse.right = true; }, () => { this.mouse.right = false; });
      bindBtn('tbDash', () => this.tryDash());
      bindBtn('tbUlt', () => this.castUlt());
      bindBtn('tbBurn', () => this.burnBlood());
      bindBtn('tbPause', () => { this.paused = !this.paused; });
    }

    /* ---------------- 音效（WebAudio 合成，无素材） ---------------- */
    sfx(kind) {
      if (!this.audio) {
        try {
          const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
          if (AC) this.audio = new AC();
        } catch (e) { this.audio = null; }
      }
      if (!this.audio) return;
      try {
        const a = this.audio;
        if (a.state === 'suspended') a.resume();
        const now = a.currentTime;
        const o = a.createOscillator(), g = a.createGain();
        let f0 = 440, f1 = 220, dur = .08, type = 'square', vol = .04;
        if (kind === 'shoot') { f0 = 900; f1 = 320; dur = .05; vol = .025; }
        else if (kind === 'swing') { f0 = 520; f1 = 180; dur = .07; type = 'triangle'; vol = .035; }
        else if (kind === 'hit') { f0 = 240; f1 = 110; dur = .045; type = 'triangle'; vol = .035; }
        else if (kind === 'hurt') { f0 = 210; f1 = 70; dur = .17; type = 'sawtooth'; vol = .07; }
        else if (kind === 'dash') { f0 = 300; f1 = 820; dur = .1; type = 'sine'; vol = .04; }
        else if (kind === 'boom') { f0 = 120; f1 = 40; dur = .22; type = 'sawtooth'; vol = .07; }
        else if (kind === 'ult') { f0 = 220; f1 = 900; dur = .36; type = 'sawtooth'; vol = .06; }
        else if (kind === 'pick') { f0 = 620; f1 = 1040; dur = .09; type = 'sine'; vol = .04; }
        else if (kind === 'fuse') { f0 = 520; f1 = 1240; dur = .32; type = 'triangle'; vol = .055; }
        else if (kind === 'kill') { f0 = 300; f1 = 110; dur = .07; vol = .035; }
        else if (kind === 'heavy') { f0 = 420; f1 = 90; dur = .13; type = 'sawtooth'; vol = .055; }
        else if (kind === 'wave') { f0 = 330; f1 = 660; dur = .22; type = 'sine'; vol = .045; }
        else if (kind === 'eshot') { f0 = 520; f1 = 260; dur = .08; vol = .03; }
        else if (kind === 'cast') { f0 = 250; f1 = 540; dur = .2; type = 'triangle'; vol = .04; }
        else if (kind === 'slam') { f0 = 95; f1 = 40; dur = .26; type = 'sawtooth'; vol = .065; }
        else if (kind === 'freeze') { f0 = 900; f1 = 1400; dur = .12; type = 'sine'; vol = .04; }
        else if (kind === 'revive') { f0 = 180; f1 = 760; dur = .5; type = 'sine'; vol = .07; }
        else if (kind === 'victory') { f0 = 440; f1 = 1320; dur = .6; type = 'triangle'; vol = .06; }
        else if (kind === 'deny') { f0 = 160; f1 = 120; dur = .08; vol = .025; }
        o.type = type;
        o.frequency.setValueAtTime(f0, now);
        o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + dur);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.connect(g); g.connect(a.destination);
        o.start(now); o.stop(now + dur + .02);
      } catch (e) { /* silent */ }
    }

    /* ---------------- 标题 / 开局 ---------------- */
    showTitle() {
      this.state = 'title';
      this.paused = false;
      if (this.ui.hud) this.ui.hud.style.display = 'none';
      if (this.ui.build) this.ui.build.style.display = 'none';
      this.player = null;
      const sc = this.ui.screen; if (!sc) return;
      this.menuWeapon = this.menuWeapon || 'fist';
      const ws = D.weapons;
      const btns = Object.keys(ws).map(id => {
        const w = ws[id];
        return `<button class="wbtn${id === this.menuWeapon ? ' on' : ''}" data-weapon="${id}"><b>${w.name}</b><span>${w.tag}　·　${w.skill}</span></button>`;
      }).join('');
      const sf = (this.save.fusions || []).length;
      const meta = this.save.best ? `最高波次 <b>${this.save.best}</b>　·　聚变图鉴 <b>${sf}/${D.fusions.length}</b>　·　余烬 <b>${this.save.embers || 0}</b>` : '第一次踏入 —— 每一局都是新的自己';
      const dk = this.todayKey();
      const dBest = (this.save.daily && this.save.daily[dk]) || 0;
      const dailyLine = dBest ? `今日挑战 ${dk} · 最佳 <b>${dBest}</b> 波` : `今日挑战 ${dk} · 同一套选项与刷怪，和大家比一比`;
      sc.innerHTML = `
        <div class="titleWrap">
          <img class="titlePortrait" src="../assets/q/portrait_hero.png" alt="">
          <div class="titleLeft">
            <div class="eyebrow">THE INTERCEPT · 逆命</div>
            <h1>汇界 <em>逆命</em></h1>
            <p class="tag">血线之上，命悬一线。</p>
            <p class="blurb">擦弹、极限闪避、蓄力一击——把死局走成捷径。<br>聚变不设上限：赤手一拳、万剑归宗、魔法弹幕，全由你这一局的抉择拼出来。</p>
            <div class="wsel">${btns}</div>
            <div class="titleBtns"><button id="startRunBtn" class="primary">踏入汇界</button><button id="dailyBtn" class="ghostBtn">今日挑战</button><button id="helpBtn" class="ghostBtn">玩法说明</button></div>
            <div class="meta">${meta}</div>
            <div class="meta">${dailyLine}</div>
            <div class="fusionDex">${D.fusions.map(f => {
              const got = (this.save.fusions || []).includes(f.id);
              if (got) return `<span class="fchip got" title="条件：${f.need.map(x => this.upById[x].name).join(' + ')}　—　${f.desc}">${f.name}</span>`;
              return `<span class="fchip blind">？？</span>`;
            }).join('')}</div>
          </div>
        </div>`;
      sc.classList.add('show');
      sc.querySelectorAll('[data-weapon]').forEach(b => b.addEventListener('click', () => {
        this.menuWeapon = b.dataset.weapon;
        sc.querySelectorAll('[data-weapon]').forEach(x => x.classList.toggle('on', x === b));
        this.sfx('pick');
      }));
      const sb = sc.querySelector('#startRunBtn');
      if (sb) sb.addEventListener('click', () => this.startRun(this.menuWeapon));
      const hb = sc.querySelector('#helpBtn');
      if (hb) hb.addEventListener('click', () => this.showHelp());
      const db = sc.querySelector('#dailyBtn');
      if (db) db.addEventListener('click', () => this.startRun(this.menuWeapon, true));
    }

    showHelp() {
      const sc = this.ui.screen; if (!sc) return;
      sc.innerHTML = `<div class="helpWrap">
        <div class="choiceKicker">HOW TO PLAY</div>
        <h2>玩法说明</h2>
        <div class="helpGrid">
          <div class="helpBox"><b>操作</b><p>WASD 移动　鼠标瞄准<br>左键 攻击（按住连打 / 连射）<br>右键 按住蓄力 → 松开重击<br>空格 闪避（有无敌帧）<br>F 残响（能量满 100% 才能放）<br>E 燃血　·　Esc 暂停<br><br>触屏：左侧拖动移动（自动瞄准）<br>右下 攻击 / 蓄力 / 闪避 / 残响 / 燃血</p></div>
          <div class="helpBox"><b>血线</b><p>单次受伤 ≤ 最大生命 30%<br>命线：致死时「断线重续」——回 35% 血 / 2.6s 无敌 / 清空弹幕<br>险境（&lt;40% 生命）：沸腾 + 逆血生效<br>燃血：花 9% 生命换 26 能量 + 3 秒沸腾<br>回血很少，别指望回满</p></div>
          <div class="helpBox"><b>技巧</b><p>极限闪避：无敌帧里本来会中的弹 → +12 能量 / 慢动作 / 下一发必暴击<br>擦弹：子弹擦身 30px → +2 能量<br>蓄力：满蓄约 6 倍威力；<b>蓄力中闪避不会丢蓄力</b><br>残响：瞬发无敌 + 清空弹幕 + 回 6 血</p></div>
          <div class="helpBox"><b>构筑</b><p>每清一波 → 三选一（可跳过换 20 血）<br>24 个刻印可叠；凑齐两个自动触发「聚变」（16 条）<br>「源器淬炼」使源器 Lv+1（上限 5）<br>卡面上的「聚变线索」会提示能凑什么</p></div>
          <div class="helpBox"><b>敌人</b><p>红线 / 瞄准线 / 落点圈 = 攻击前摇，能读就能躲<br>汇界坍缩：第 2 波起安全区逐波缩小，场外持续掉血<br>敌意沸腾：一波超过 22 秒，全体敌人加速</p></div>
          <div class="helpBox"><b>目标</b><p>撑过前 7 波，击败第 8 波 Boss「投影·你」。<br>每局记录下来：最高波次、聚变图鉴、余烬。<br>去凑一套只属于你的套路。</p></div>
        </div>
        <button class="primary" id="helpBack">明白了</button>
      </div>`;
      sc.classList.add('show');
      const bk = sc.querySelector('#helpBack');
      if (bk) bk.addEventListener('click', () => this.showTitle());
    }

    todayKey() {
      const d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    drnd() { return this._drng ? this._drng() : Math.random(); }
    srnd() { return this._srng ? this._srng() : Math.random(); }

    startRun(wid, daily) {
      if (!D.weapons[wid]) wid = 'fist';
      this.wid = wid;
      this.daily = !!daily;
      this.dailyKey = this.daily ? this.todayKey() : '';
      this._drng = this.daily ? mulberry32(hashStr('hj-v2-daily-' + this.dailyKey)) : null;
      this._srng = this.daily ? mulberry32(hashStr('hj-v2-spawn-' + this.dailyKey)) : null;
      this.player = {
        x: W / 2, y: H * 0.64, r: D.player.r, hp: 100, maxHp: 100, threads: 1, energy: 0, shield: 0,
        face: -Math.PI / 2, invulnT: 0.8, dashT: 0, dashCd: 0, dashX: 0, dashY: 0,
        atkCd: 0, chargeT: 0, charging: false, wlv: 1, up: {}, combo: 0, hitN: 0,
        bloodrageT: 0, windT: 0, aegisT: 0, grazeN: 0, critReady: false, dodgeRewarded: false,
      };
      this.enemies = []; this.bullets = []; this.ebullets = []; this.teles = []; this.spawns = [];
      this.parts = []; this.floats = []; this.slashes = []; this.rings = []; this.lines = []; this.pickups = [];
      this.kills = 0; this.dealt = 0; this.time = 0; this.waveIdx = 0; this.waveActive = false; this.clearT = 0;
      this.fusions = {}; this.slowT = 0; this.hitStop = 0; this.shake = 0; this.flash = 0; this.hurtFlash = 0;
      this.bannerText = ''; this.bannerT = 0; this.bannerColor = '#7cf2c8';
      this.victoryT = 0; this.won = false; this.paused = false; this.ultLockT = 0; this.choices = []; this.dodges = 0; this.grazes = 0; this.ults = 0;
      if (this.touch) { this.touch.mx = 0; this.touch.my = 0; this.touch.id = null; }
      this.safe = null; this.collapseT = 0;
      this.waveName = D.waves[0].name;
      this.calc();
      this.state = 'play';
      if (this.ui.hud) this.ui.hud.style.display = '';
      if (this.ui.build) this.ui.build.style.display = 'flex';
      const sc = this.ui.screen;
      if (sc) { sc.classList.remove('show'); sc.innerHTML = ''; }
      this.startWave(0);
    }

    /* ---------------- 数值 ---------------- */
    calc() {
      const p = this.player; if (!p) return;
      const s = { dmg: 1, rate: 1, crit: 0, critMul: 2, shots: 0, pierce: 0, bounce: 0, homing: 0, split: 0, explode: 0, arc: 0, burn: 0, frost: 0, leech: 0, boil: 0, frenzy: 0, dashCd: 0, dashIframe: 0, graze: 0, energy: 0, ult: 0, taken: 0, feast: 0, bloodrage: 0, magnet: 0 };
      for (const id in p.up) {
        const def = this.upById[id]; if (!def) continue;
        const n = p.up[id] || 0; if (n <= 0) continue;
        const fx = def.fx;
        for (const k in fx) { if (k === 'thread' || k === 'maxHp') continue; s[k] = (s[k] || 0) + fx[k] * n; }
      }
      const f = this.fusions || {};
      s.edge = p.hp / p.maxHp < D.edgeFrac || (p.boilT || 0) > 0;
      if (s.edge) { s.dmg += s.boil; s.rate += s.frenzy; if (f.bloodmoon) { s.dmg += 0.2; s.rate += 0.2; } }
      if (p.bloodrageT > 0 && (p.up.bloodrage || 0) > 0) s.dmg += 0.35;
      if (p.aegisT > 0) s.dmg += 0.5;
      if (f.wind && p.windT > 0) s.rate += 0.4;
      if (f.vampire) s.leech *= 2;
      if (f.backwater) s.critMul = 2.5;
      if (f.fury && p.bloodrageT > 0) s.rate += 0.3;
      if (f.swallow && p.swallowT > 0) s.crit += 0.35;
      this.st = s;
    }
    recalcFusions(announce) {
      const p = this.player; if (!p) return;
      const got = {};
      for (const f of D.fusions) if (f.need.every(id => (p.up[id] || 0) > 0)) got[f.id] = true;
      if (announce) {
        for (const f of D.fusions) {
          if (got[f.id] && !this.fusions[f.id]) {
            this.banner('聚变 · ' + f.name, '#ffd27c');
            this.flash = Math.max(this.flash, 0.35);
            this.sfx('fuse');
            if (this.save && Array.isArray(this.save.fusions) && !this.save.fusions.includes(f.id)) { this.save.fusions.push(f.id); this.saveNow(); }
          }
        }
      }
      this.fusions = got;
      this.calc();
    }
    addEnergy(v) {
      const p = this.player; if (!p || this.state !== 'play') return;
      if ((this.ultLockT || 0) > 0) return;
      const st = this.st || {};
      p.energy = Math.min(100, p.energy + v * (1 + (st.energy || 0)) * (st.edge ? 1.25 : 1));
    }
    heal(v) {
      const p = this.player; if (!p || v <= 0) return;
      const before = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + v);
      const over = v - (p.hp - before);
      if (this.fusions && this.fusions.vampire && over > 0) p.shield = Math.min(30, (p.shield || 0) + over);
      if (p.hp - before >= 1) this.floats.push({ x: p.x, y: p.y - 24, vy: -42, life: 0.5, max: 0.5, text: '+' + Math.round(p.hp - before), color: '#7cf2c8', size: 14 });
    }
    banner(text, color) { this.bannerText = text; this.bannerColor = color || '#7cf2c8'; this.bannerT = 1.35; }

    /* ---------------- 波次 / 敌人 ---------------- */
    randSpawnPos() {
      const cx = A.x + A.w / 2, cy = A.y + A.h / 2;
      if (!this.daily) {
        for (let k = 0; k < 80; k++) {
          const x = A.x + 70 + Math.random() * (A.w - 140), y = A.y + 58 + Math.random() * (A.h - 116);
          if (Math.hypot(x - this.player.x, y - this.player.y) < 250) continue;
          if (this.spawns.some(s => Math.hypot(s.x - x, s.y - y) < 56)) continue;
          return { x, y };
        }
        return { x: A.x + 110, y: A.y + 110 };
      }
      // 每日挑战：独立 srng 的环形刷怪（与玩家站位无关 → 同一天同刷怪）
      for (let k = 0; k < 40; k++) {
        const ang = this.srnd() * TAU;
        const rx = 360 + this.srnd() * 150, ry = 190 + this.srnd() * 90;
        const x = clamp(cx + Math.cos(ang) * rx, A.x + 70, A.x + A.w - 70);
        const y = clamp(cy + Math.sin(ang) * ry, A.y + 58, A.y + A.h - 58);
        if (this.spawns.some(s => Math.hypot(s.x - x, s.y - y) < 56)) continue;
        return { x, y };
      }
      return { x: cx, y: cy - 180 };
    }
    startWave(i) {
      this.waveIdx = i;
      const w = D.waves[i]; if (!w) return;
      this.waveName = w.name;
      this.waveStartTime = this.realTimeForWaves || 0;
      this.waveActive = true; this.clearT = 0; this.choices = []; this.waveTime = 0; this._enrageDone = false;
      const insets = [0, 30, 70, 110, 150, 190, 220, 250];
      const ins = insets[i] || 0;
      this.safe = { x: A.x + ins, y: A.y + ins, w: Math.max(600, A.w - ins * 2), h: Math.max(280, A.h - ins * 2) };
      this.collapseT = 0;
      this.waveNumEl && (this.waveNumEl.textContent = '');
      if (w.boss) {
        this.spawns.push({ type: 'boss', x: W / 2, y: A.y + 170, t: 1.2 });
        this.banner('投影 · 你', '#7cf2c8');
        this.sfx('ult');
      } else {
        let delay = 0.65;
        for (const type in w.comp) {
          for (let k = 0; k < w.comp[type]; k++) {
            const pos = this.randSpawnPos();
            this.spawns.push({ type, x: pos.x, y: pos.y, t: delay });
            delay += 0.055;
          }
        }
        this.sfx('wave');
      }
      this.updateHud();
    }
    spawnEnemy(type, x, y) {
      const def = D.enemies[type];
      const e = { type, name: def.name, x, y, r: def.r, hp: def.hp, maxHp: def.hp, speed: def.speed, dmg: def.dmg, color: def.color,
        state: 'move', t: 0, cd: rand(0.5, 1.2), contactCd: 0, hurtT: 0, burnT: 0, burnDps: 0, slowT: 0, slowF: 0, stunT: 0, frostN: 0,
        aimT: 0, aimAng: 0, dirA: 0, phase: 1, pat: 0, next: '', dead: false };
      if (type === 'boss') { e.cd = 1.2; e.state = 'move'; }
      if (type === 'shooter') e.cd = rand(0.7, 1.5);
      this.enemies.push(e);
      this.rings.push({ x, y, r: 8, maxR: 38, t: 0, dur: 0.3, color: def.color });
      return e;
    }
    updateSpawns(dt) {
      for (let i = this.spawns.length - 1; i >= 0; i--) {
        const s = this.spawns[i]; s.t -= dt;
        if (s.t <= 0) { this.spawns.splice(i, 1); this.spawnEnemy(s.type, s.x, s.y); }
      }
    }
    checkWave(dt) {
      if (this.waveActive && !this.spawns.length && !this.enemies.length) { this.waveActive = false; this.clearT = 0.55; }
      if (this.clearT > 0) { this.clearT -= dt; if (this.clearT <= 0) this.onWaveClear(); }
    }
    onWaveClear() {
      if (this.state !== 'play') return;
      if (this.waveIdx >= D.waves.length - 1) { this.finish(true); return; }
      this.showChoice();
    }

    /* ---------------- 升级三选一 ---------------- */
    cardInfo(id) {
      if (id === 'wlvup') {
        return { id, name: '源器淬炼', tag: '器', cls: 'wlv', desc: `当前源器「${D.weapons[this.wid].name}」等级 +1（每级伤害 +22%、冷却 -5%）`, syn: '', wlv: this.player.wlv };
      }
      const u = this.upById[id];
      return { id, name: u.name, tag: u.tag, cls: '', desc: u.desc, syn: this.synergyText(id) };
    }
    synergyText(id) {
      const p = this.player; const out = [];
      for (const f of D.fusions) {
        if (this.fusions[f.id] || !f.need.includes(id)) continue;
        const others = f.need.filter(x => x !== id);
        if (others.every(x => (p.up[x] || 0) > 0)) out.push('⚡ 选它立刻聚变 →「' + f.name + '」');
        else if (others.length === 1) out.push('聚变线索：「' + this.upById[others[0]].name + '」→ ' + f.name);
        else out.push('聚变线索：' + others.map(x => '「' + this.upById[x].name + '」').join('') + ' → ' + f.name);
      }
      return out.slice(0, 2).join('　');
    }
    rollChoices() {
      const p = this.player;
      const pool = D.upgrades.filter(u => !u.max || (p.up[u.id] || 0) < u.max).map(u => u.id);
      const out = [];
      while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(this.drnd() * pool.length), 1)[0]);
      if (p.wlv < WLV_MAX && this.drnd() < 0.7) out[Math.floor(this.drnd() * out.length)] = 'wlvup';
      this.choices = out;
    }
    showChoice() {
      this.state = 'choice';
      this.rollChoices();
      const sc = this.ui.screen; if (!sc) return;
      const cards = this.choices.map(id => {
        const c = this.cardInfo(id);
        return `<button class="card" data-pick="${id}">
          <div class="ctop"><span class="ctag ${c.cls || ''}">${c.tag}</span>${c.wlv ? `<span class="cwlv">Lv.${c.wlv} → Lv.${Math.min(WLV_MAX, c.wlv + 1)}</span>` : ''}</div>
          <div class="cname">${c.name}</div>
          <div class="cdesc">${c.desc}</div>
          ${c.syn ? `<div class="csyn">${c.syn}</div>` : ''}
        </button>`;
      }).join('');
      sc.innerHTML = `<div class="choiceWrap">
        <div class="choiceKicker">WAVE CLEAR · 第 ${this.waveIdx + 1} 波清除</div>
        <h2>选择你的共振</h2>
        <div class="choiceSub">只取其一 · 刻印会自动组合成聚变</div>
        <div class="cards">${cards}</div>
        <div class="fuseHint">${Object.keys(this.fusions || {}).length ? '已激活聚变：' + D.fusions.filter(f => this.fusions[f.id]).map(f => f.name).join(' / ') : ''}</div>
        <div class="choiceFoot"><button class="skipBtn" id="skipBtn">跳过这次选择，回复 20 生命</button></div>
      </div>`;
      sc.classList.add('show');
      sc.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => this.chooseCard(b.dataset.pick)));
      const sk = sc.querySelector('#skipBtn');
      if (sk) sk.addEventListener('click', () => this.skipChoice());
    }
    chooseCard(id) {
      if (this.state !== 'choice') return;
      const p = this.player;
      if (id === 'wlvup') { p.wlv = Math.min(WLV_MAX, p.wlv + 1); this.sfx('heavy'); }
      else {
        const def = this.upById[id]; if (!def) return;
        p.up[id] = (p.up[id] || 0) + 1;
        if (def.fx.maxHp) {
          p.maxHp = Math.max(30, p.maxHp + def.fx.maxHp);
          if (def.fx.maxHp > 0) p.hp = Math.min(p.maxHp, p.hp + def.fx.maxHp);
          else p.hp = Math.min(p.hp, p.maxHp);
        }
        if (def.fx.thread) p.threads += def.fx.thread;
        this.sfx('pick');
      }
      this.recalcFusions(true);
      this.calc();
      this.afterChoice();
    }
    skipChoice() {
      if (this.state !== 'choice') return;
      this.heal(20);
      this.afterChoice();
    }
    afterChoice() {
      this.state = 'play';
      if (this.ui.hud) this.ui.hud.style.display = '';
      if (this.ui.build) this.ui.build.style.display = 'flex';
      const sc = this.ui.screen;
      if (sc) { sc.classList.remove('show'); sc.innerHTML = ''; }
      if (this.waveIdx + 1 >= D.waves.length) { this.finish(true); return; }
      this.waveIdx++;
      this.startWave(this.waveIdx);
    }

    /* ---------------- 玩家 ---------------- */
    tryDash() {
      const p = this.player; if (!p || this.state !== 'play') return;
      if (p.dashT > 0 || p.dashCd > 0) return;
      this.calc();
      let dx = 0, dy = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
      if (!dx && !dy) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
      const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      p.dashX = dx; p.dashY = dy; p.dashT = D.player.dashTime; p.dodgeRewarded = false;
      p.dashCd = D.player.dashCd * (1 + (this.st.dashCd || 0));
      p.invulnT = Math.max(p.invulnT, D.player.iframe + (this.st.dashIframe || 0));
      if (this.fusions && this.fusions.wind) p.windT = 1.5;
      for (let k = 0; k < 5; k++) this.parts.push({ x: p.x + rand(-6, 6), y: p.y + rand(-6, 6), vx: -dx * rand(30, 90), vy: -dy * rand(30, 90), life: 0.24, max: 0.24, color: '#7cf2c8', r: 2.4 });
      this.sfx('dash');
    }
    checkPerfectDodge() {
      const p = this.player; if (!p || p.dodgeRewarded || p.dashT <= 0) return;
      let hit = false;
      for (const b of this.ebullets) { if (dist2(b.x, b.y, p.x, p.y) < (p.r + b.r + 6) * (p.r + b.r + 6)) { hit = true; break; } }
      if (!hit) for (const e of this.enemies) { if (dist2(e.x, e.y, p.x, p.y) < (e.r + p.r + 14) * (e.r + p.r + 14)) { hit = true; break; } }
      if (!hit) for (const t of this.teles) { if (!t.friendly && dist2(t.x, t.y, p.x, p.y) < (t.r + p.r) * (t.r + p.r)) { hit = true; break; } }
      if (hit) {
        p.dodgeRewarded = true; this.dodges++;
        this.addEnergy(12);
        this.slowT = Math.max(this.slowT, 0.34);
        p.critReady = true;
        p.swallowT = 1.5;
        this.banner('极限闪避', '#ffe9a0');
        this.sfx('dash');
        this.floats.push({ x: p.x, y: p.y - 30, vy: -50, life: 0.6, max: 0.6, text: '极限闪避', color: '#ffe9a0', size: 16 });
      }
    }
    checkGraze() {
      const p = this.player, st = this.st;
      const base = 30 * (1 + (st.graze ? 0.4 : 0));
      const mul = st.graze ? 2 : 1;
      for (const b of this.ebullets) {
        if (b.grazed) continue;
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < base + b.r && d > p.r + b.r) {
          b.grazed = true; this.grazes++;
          this.addEnergy(2 * mul);
          this.parts.push({ x: b.x, y: b.y, vx: 0, vy: -24, life: 0.25, max: 0.25, color: '#ffe9a0', r: 2 });
        }
      }
    }
    updatePlayer(dt) {
      const p = this.player;
      this.calc();
      const st = this.st;
      p.invulnT = Math.max(0, p.invulnT - dt);
      p.bloodrageT = Math.max(0, p.bloodrageT - dt);
      p.windT = Math.max(0, p.windT - dt);
      p.boilT = Math.max(0, (p.boilT || 0) - dt);
      p.swallowT = Math.max(0, (p.swallowT || 0) - dt);
      p.aegisT = Math.max(0, p.aegisT - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.atkCd = Math.max(0, p.atkCd - dt);
      if (this.touch && this.touch.on) {
        let ne = null, nd = Infinity;
        for (const te of this.enemies) { const dd = dist2(te.x, te.y, p.x, p.y); if (dd < nd) { nd = dd; ne = te; } }
        if (ne) p.face = Math.atan2(ne.y - p.y, ne.x - p.x);
        else if (this.touch.mx || this.touch.my) p.face = Math.atan2(this.touch.my, this.touch.mx);
      } else p.face = Math.atan2(this.mouse.y - p.y, this.mouse.x - p.x);
      let mx = 0, my = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
      if (this.touch && this.touch.on && (this.touch.mx || this.touch.my)) { mx = this.touch.mx; my = this.touch.my; }
      const ml = Math.hypot(mx, my);
      if (p.dashT > 0) {
        p.dashT -= dt;
        p.x += p.dashX * D.player.dashSpeed * dt;
        p.y += p.dashY * D.player.dashSpeed * dt;
        this.checkPerfectDodge();
      } else if (ml > 0) {
        p.x += (mx / ml) * D.player.speed * dt;
        p.y += (my / ml) * D.player.speed * dt;
      }
      p.x = clamp(p.x, A.x + p.r + 6, A.x + A.w - p.r - 6);
      p.y = clamp(p.y, A.y + p.r + 6, A.y + A.h - p.r - 6);

      // 蓄力 / 普通攻击
      const w = D.weapons[this.wid];
      if (this.mouse.right) {
        if (!p.charging && p.atkCd <= 0) { p.charging = true; p.chargeT = 0; }
        if (p.charging) p.chargeT = Math.min(w.chargeMax, p.chargeT + dt);
      } else if (p.charging) {
        p.charging = false;
        const hcf = p.chargeT / w.chargeMax;
        p.chargeT = 0;
        if (hcf >= 0.5) this.releaseHeavy(hcf);   // 至少蓄到 50% 才放重击（防轻点连发）
      }
      if (!p.charging && this.mouse.down && p.atkCd <= 0 && p.dashT <= 0) this.basicAttack();
      this.checkGraze();
    }
    basicAttack() {
      const p = this.player, st = this.st, w = D.weapons[this.wid];
      const base = w.dmg * (1 + 0.22 * (p.wlv - 1));
      const rate = Math.max(0.4, st.rate);
      p.combo = (p.combo || 0) + 1;
      if (this.wid === 'fist') {
        const third = p.combo % 3 === 0;
        p.atkCd = w.interval * (1 - 0.05 * (p.wlv - 1)) / rate;
        this.doSwing(p.face, w.range + (third ? 12 : 0), w.arc, base * (third ? 1.8 : 1), { knock: third ? 70 : 8, color: w.color, big: third });
        if (st.shots) this.doSwing(p.face, w.range, w.arc, base * 0.5, { silent: true, color: '#b8fff0', knock: 0 });
        this.sfx(third ? 'heavy' : 'swing');
      } else if (this.wid === 'blade') {
        p.atkCd = w.interval * (1 - 0.05 * (p.wlv - 1)) / rate;
        const lunge = w.lunge * (1 + 0.06 * (p.wlv - 1));
        const ox = p.x, oy = p.y;
        this.doSwing(p.face, w.range + lunge, w.arc, base, { knock: 14, color: w.color });
        if (st.shots) this.doSwing(p.face, w.range + lunge, w.arc, base * 0.5, { silent: true, color: '#ffd4f5', knock: 0 });
        if (p.combo % 3 === 0) this.spawnBullet({ x: ox, y: oy, vx: Math.cos(p.face) * 820, vy: Math.sin(p.face) * 820, r: 9, dmg: base * 0.75, pierce: 2 + (st.pierce || 0), color: w.color });
        p.x = clamp(ox + Math.cos(p.face) * lunge, A.x + p.r + 4, A.x + A.w - p.r - 4);
        p.y = clamp(oy + Math.sin(p.face) * lunge, A.y + p.r + 4, A.y + A.h - p.r - 4);
        this.sfx('swing');
      } else if (this.wid === 'gun') {
        p.atkCd = w.interval * (1 - 0.05 * (p.wlv - 1)) / rate;
        const n = 1 + (st.shots || 0);
        for (let i = 0; i < n; i++) {
          const a = p.face + (i - (n - 1) / 2) * 0.085;
          this.spawnBullet({ x: p.x + Math.cos(a) * (p.r + 8), y: p.y + Math.sin(a) * (p.r + 8), vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.r, dmg: base, color: w.color });
        }
        this.shake = Math.max(this.shake, 0.8);
        this.sfx('shoot');
      } else if (this.wid === 'boomerang') {
        p.atkCd = w.interval * (1 - 0.05 * (p.wlv - 1)) / rate;
        const n = 1 + (st.shots || 0);
        for (let i = 0; i < n; i++) {
          const a = p.face + (i - (n - 1) / 2) * 0.22;
          this.spawnBullet({ x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.r, dmg: base, pierce: 30 + (st.pierce || 0), homing: false, color: w.color, boomerang: true, boomOut: 0.55, boomSpeed: w.speed });
        }
        this.sfx('swing');
      } else {
        p.atkCd = w.interval * (1 - 0.05 * (p.wlv - 1)) / rate;
        const n = 1 + (st.shots || 0);
        for (let i = 0; i < n; i++) {
          const a = p.face + (i - (n - 1) / 2) * 0.3;
          this.spawnBullet({ x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, r: w.r, dmg: base, homing: true, speed: w.speed, color: w.color });
        }
        this.sfx('cast');
      }
    }
    releaseHeavy(cf) {
      const p = this.player, st = this.st, w = D.weapons[this.wid];
      const base = w.dmg * (1 + 0.22 * (p.wlv - 1));
      cf = clamp(cf, 0, 1);
      if (p.atkCd > 0) return;
      p.atkCd = w.interval * 1.1 * (1 - 0.05 * (p.wlv - 1)) / Math.max(0.4, st.rate || 1);
      this.shake = Math.max(this.shake, 5 + cf * 8);
      this.hitStop = Math.max(this.hitStop, 0.045);
      this.sfx('heavy');
      if (this.wid === 'fist') {
        this.doSwing(p.face, 150 + cf * 50, 1.9, base * (1.2 + cf * 5.5), { knock: 90, color: '#7cf2c8', big: true, silent: true });
        if (cf >= 0.85) this.aoe(p.x + Math.cos(p.face) * 50, p.y + Math.sin(p.face) * 50, 110, base * 3.5);
        this.flash = Math.max(this.flash, 0.22);
      } else if (this.wid === 'blade') {
        // 先原地横扫 + 放剑气，再突进：贴脸也能斩中
        const dist = 150 + cf * 90;
        const ox = p.x, oy = p.y;
        this.doSwing(p.face, 120 + dist, 2.4, base * (1.0 + cf * 4.6), { knock: 40, color: '#e08ad8', big: true, silent: true });
        for (let k = -1; k <= 1; k++) this.spawnBullet({ x: ox, y: oy, vx: Math.cos(p.face + k * 0.12) * 900, vy: Math.sin(p.face + k * 0.12) * 900, r: 12, dmg: base * (0.8 + cf * 1.5), pierce: 4, color: '#e08ad8' });
        p.x = clamp(ox + Math.cos(p.face) * dist, A.x + p.r + 4, A.x + A.w - p.r - 4);
        p.y = clamp(oy + Math.sin(p.face) * dist, A.y + p.r + 4, A.y + A.h - p.r - 4);
        // 落点回身斩（360°）：穿越后身后的敌人也吃伤害
        this.doSwing(p.face, 170, TAU, base * (0.6 + cf * 1.2), { knock: 24, color: '#e08ad8', silent: true });
      } else if (this.wid === 'gun') {
        this.spawnBullet({ x: p.x + Math.cos(p.face) * 20, y: p.y + Math.sin(p.face) * 20, vx: Math.cos(p.face) * 1100, vy: Math.sin(p.face) * 1100, r: 11, dmg: base * (1.5 + cf * 4.5), pierce: 99, explode: 10 + cf * 60, color: '#9ad8ff' });
        this.shake = Math.max(this.shake, 10);
      } else if (this.wid === 'boomerang') {
        this.spawnBullet({ x: p.x + Math.cos(p.face) * 22, y: p.y + Math.sin(p.face) * 22, vx: Math.cos(p.face) * 820, vy: Math.sin(p.face) * 820, r: 22, dmg: base * (1.8 + cf * 5.2), pierce: 60, homing: false, color: '#9be8ff', boomerang: true, boomOut: 0.65, boomSpeed: 820, explode: 15 + cf * 45 + (st.explode || 0) });
        this.shake = Math.max(this.shake, 8);
      } else {
        const targets = this.enemies.slice(0, 5);
        for (let i = 0; i < 5; i++) {
          const t = targets[i];
          const tx = t ? t.x : clamp(p.x + rand(-180, 180), A.x + 50, A.x + A.w - 50);
          const ty = t ? t.y : clamp(p.y + rand(-100, 100), A.y + 50, A.y + A.h - 50);
          this.teles.push({ x: tx, y: ty, r: 72, t: 0.55 + i * 0.09, dur: 0.55 + i * 0.09, dmg: 12 + cf * 30, friendly: true });
        }
      }
    }
    doSwing(angle, range, arc, dmg, opts) {
      opts = opts || {};
      const p = this.player;
      this.slashes.push({ x: p.x, y: p.y, a: angle, range, arc, life: 0.16, max: 0.16, color: opts.color || '#7cf2c8', big: !!opts.big });
      const hits = [];
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > range + e.r) continue;
        let da = Math.atan2(e.y - p.y, e.x - p.x) - angle;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        if (Math.abs(da) < arc / 2 + (e.r / Math.max(60, d)) * 1.2) hits.push(e);
      }
      for (const e of hits) {
        this.dealDamage(e, dmg, { melee: true });
        if (opts.knock && !e.dead) {
          const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
          e.x = clamp(e.x + (e.x - p.x) / d * opts.knock, A.x + 18, A.x + A.w - 18);
          e.y = clamp(e.y + (e.y - p.y) / d * opts.knock, A.y + 18, A.y + A.h - 18);
        }
      }
      if (!opts.silent && !opts.silentSfx) this.sfx('swing');
    }
    spawnBullet(o) {
      const st = this.st || {}, p = this.player;
      const b = Object.assign({ x: p.x, y: p.y, vx: 0, vy: 0, r: 4, dmg: 10, t: 0, life: 2.6, pierce: st.pierce || 0, bounce: st.bounce || 0, homing: !!st.homing, explode: 0, burn: st.burn || 0, frost: st.frost || 0, arc: st.arc || 0, split: st.split || 0, tier: 0, speed: 0, lastHit: null, grazed: false, color: '#7cf2c8' }, o);
      this.bullets.push(b);
      return b;
    }
    updateBullets(dt) {
      const p = this.player;
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.t += dt;
        if (b.boomerang) {
          b.bt = (b.bt || 0) + dt;
          if (b.bt > b.boomOut) {
            if (!b.turned) { b.turned = true; b.lastHit = null; b.pierce = Math.max(b.pierce, 10); }
            const sp = b.boomSpeed || Math.hypot(b.vx, b.vy) || 600;
            const want = Math.atan2(p.y - b.y, p.x - b.x);
            b.vx = Math.cos(want) * sp; b.vy = Math.sin(want) * sp;
            if (b.bt > b.boomOut + 0.25 && dist2(b.x, b.y, p.x, p.y) < 34 * 34) { this.bullets.splice(i, 1); continue; }
          }
        }
        if (b.homing) {
          let best = null, bd = Infinity;
          for (const e of this.enemies) { if (e.dead || e === b.lastHit) continue; const dd = dist2(b.x, b.y, e.x, e.y); if (dd < bd) { bd = dd; best = e; } }
          if (best) {
            const sp = b.speed || Math.hypot(b.vx, b.vy) || 300;
            const want = Math.atan2(best.y - b.y, best.x - b.x);
            const cur = Math.atan2(b.vy, b.vx);
            let da = want - cur; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
            const na = cur + da * Math.min(1, dt * 5.5);
            b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
          }
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.t > b.life || b.x < A.x - 50 || b.x > A.x + A.w + 50 || b.y < A.y - 50 || b.y > A.y + A.h + 50) { this.bullets.splice(i, 1); continue; }
        let dead = false;
        for (const e of this.enemies) {
          if (e.dead || e === b.lastHit) continue;
          if (dist2(b.x, b.y, e.x, e.y) < (e.r + b.r) * (e.r + b.r)) {
            this.bulletHit(b, e);
            if (b.pierce > 0) { b.pierce--; b.lastHit = e; }
            else if (b.bounce > 0) {
              b.bounce--; b.lastHit = e;
              let best = null, bd = Infinity;
              for (const o of this.enemies) { if (o.dead || o === e || o === b.lastHit) continue; const dd = dist2(b.x, b.y, o.x, o.y); if (dd < bd) { bd = dd; best = o; } }
              if (best) { const sp = Math.hypot(b.vx, b.vy) || 300; const a = Math.atan2(best.y - b.y, best.x - b.x); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; }
              else dead = true;
            } else dead = true;
            break;
          }
        }
        if (dead) this.bullets.splice(i, 1);
      }
    }

    /* ---------------- 伤害 / 击杀 ---------------- */
    dealDamage(e, base, o) {
      o = o || {};
      if (!e || e.dead) return 0;
      const p = this.player, st = this.st || {};
      let dmg = base * st.dmg;
      let crit = false;
      if (o.crit || Math.random() < (st.crit || 0)) crit = true;
      if (p.critReady && !o.aoe) { crit = true; p.critReady = false; }
      if (crit) dmg *= (st.critMul || 2);
      dmg = Math.max(1, Math.round(dmg));
      e.hp -= dmg; e.hurtT = 0.12;
      this.dealt += dmg;
      this.addEnergy(dmg * 0.14);
      if (st.leech) this.heal(dmg * st.leech);
      this.floats.push({ x: e.x + rand(-8, 8), y: e.y - e.r - 10, vy: -46, life: 0.55, max: 0.55, text: String(dmg) + (crit ? '!' : ''), color: crit ? '#ffd27c' : '#f2f5ff', size: crit ? 22 : 15 });
      if (!o.aoe) {
        this.hitStop = Math.max(this.hitStop, crit ? 0.045 : 0.016);
        if (st.explode) {
          this.aoe(e.x, e.y, 55, st.explode);
          if (this.fusions && this.fusions.detonate) { for (const o of this.enemies) if (!o.dead && dist2(o.x, o.y, e.x, e.y) < 55 * 55) { o.burnT = Math.max(o.burnT || 0, 2); o.burnDps = Math.max(o.burnDps || 0, 4); } }
        }
        if (st.burn) { e.burnT = Math.max(e.burnT || 0, 2); e.burnDps = Math.max(e.burnDps || 0, 4 * st.burn); }
        if (st.frost) {
          const need = st.frost >= 2 ? 2 : 3;
          e.slowT = Math.max(e.slowT || 0, 1.4 + 0.2 * (st.frost - 1)); e.slowF = Math.max(e.slowF || 0, 0.35 + 0.05 * (st.frost - 1));
          e.frostN = (e.frostN || 0) + 1;
          if (e.frostN >= need && !(e.stunT > 0)) { e.frostN = 0; e.stunT = 0.85 + 0.15 * (st.frost - 1); this.floats.push({ x: e.x, y: e.y - e.r - 26, vy: -30, life: 0.6, max: 0.6, text: '冻结', color: '#bfe9ff', size: 14 }); this.sfx('freeze'); }
        }
        if (st.arc) {
          p.hitN = (p.hitN || 0) + 1;
          const thr = (this.fusions && this.fusions.storm) ? 3 : 4;
          if (p.hitN >= thr) { p.hitN = 0; this.chainLightning(e, st.arc >= 2 ? 3 : 2, 12 + 4 * ((st.arc || 1) - 1)); }
        }
      }
      if (e.hp <= 0) this.killEnemy(e);
      return dmg;
    }
    bulletHit(b, e) {
      this.dealDamage(e, b.dmg, {});
      if (b.explode && !b.exploded) { b.exploded = true; this.aoe(b.x, b.y, 60, b.explode); }
      if (b.split && b.tier === 0) {
        for (let k = 0; k < 2; k++) {
          const a = rand(0, TAU);
          const nb = this.spawnBullet({ x: b.x, y: b.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: 5, dmg: b.dmg * 0.5, tier: 1, split: 0, color: b.color, pierce: 0, bounce: (this.fusions && this.fusions.swarm) ? 2 : 0, homing: !!(this.fusions && this.fusions.starfall && b.homing), explode: 0, burn: b.burn, frost: b.frost, arc: b.arc, life: 1.5, speed: 380 });
          nb.lastHit = e;
        }
      }
    }
    aoe(x, y, r, dmg, o) {
      o = o || {};
      this.rings.push({ x, y, r: r * 0.45, maxR: r, t: 0, dur: 0.22, color: o.color || '#ffd27c' });
      for (const e of this.enemies.slice()) {
        if (e.dead) continue;
        if (dist2(e.x, e.y, x, y) <= (r + e.r) * (r + e.r)) this.dealDamage(e, dmg, { aoe: true });
      }
    }
    chainLightning(from, n, dmg) {
      const n2 = n + ((this.fusions && this.fusions.stormchain) ? 1 : 0);
      const cands = this.enemies.filter(e => e !== from && !e.dead).sort((a, b) => dist2(from.x, from.y, a.x, a.y) - dist2(from.x, from.y, b.x, b.y)).slice(0, n2);
      for (const e of cands) {
        this.lines.push({ x1: from.x, y1: from.y, x2: e.x, y2: e.y, life: 0.16, max: 0.16 });
        const crit = !!(this.fusions && this.fusions.supercon && (e.stunT > 0 || e.frostN >= 3));
        this.dealDamage(e, dmg, { aoe: true, crit });
      }
      if (this.fusions && this.fusions.overload && from.burnT > 0) {
        from.burnT = 0;
        this.aoe(from.x, from.y, 70, 22);
      }
    }
    killEnemy(e) {
      if (e.dead) return;
      e.dead = true;
      const i = this.enemies.indexOf(e); if (i >= 0) this.enemies.splice(i, 1);
      this.kills++;
      this.addEnergy(3);
      const st = this.st || {};
      if (st.feast) this.heal(st.feast);
      if (this.fusions && this.fusions.detonate && e.burnT > 0) this.aoe(e.x, e.y, 60, 22);
      if (this.fusions && this.fusions.iceburst && (e.stunT > 0 || e.frostN >= 3)) this.aoe(e.x, e.y, 70, 24);
      if (Math.random() < 0.07) this.pickups.push({ kind: 'heal', x: e.x, y: e.y, r: 9, heal: 7, t: 0 });
      for (let k = 0; k < 6; k++) this.parts.push({ x: e.x + rand(-6, 6), y: e.y + rand(-6, 6), vx: rand(-70, 70), vy: rand(-80, 20), life: 0.4, max: 0.4, color: e.color, r: rand(1.5, 3.5) });
      if (e.type === 'boss') {
        this.victoryT = 1.5;
        this.banner('投影 · 消散', '#7cf2c8');
        this.flash = 0.8; this.shake = 16;
        this.ebullets.length = 0;
        this.player.invulnT = Math.max(this.player.invulnT, 2.5);
        this.sfx('victory');
      } else this.sfx('kill');
    }
    hurt(raw) {
      const p = this.player, st = this.st || {};
      if (this.state !== 'play' || p.invulnT > 0 || p.dashT > 0) return false;
      this.hurtN = (this.hurtN || 0) + 1;
      let dmg = raw * (1 + (st.taken || 0));
      dmg = Math.min(dmg, p.maxHp * D.hitCapFrac);
      if (p.shield > 0) { const ab = Math.min(p.shield, dmg); p.shield -= ab; dmg -= ab; }
      if (dmg > 0) p.hp -= dmg;
      p.invulnT = 0.55;
      p.bloodrageT = 4;
      this.shake = Math.max(this.shake, 5);
      this.hurtFlash = 0.35;
      this.addEnergy(5);
      if (dmg >= 1) this.floats.push({ x: p.x, y: p.y - 26, vy: -46, life: 0.5, max: 0.5, text: '-' + Math.round(dmg), color: '#ff8a6a', size: 17 });
      this.sfx('hurt');
      if (p.hp <= 0) this.onLethal();
      return true;
    }
    onLethal() {
      const p = this.player;
      if (p.threads > 0) {
        p.threads--; p.hp = Math.ceil(p.maxHp * D.reviveFrac); p.invulnT = 2.6;
        this.slowT = Math.max(this.slowT, 0.8); this.flash = 0.7; this.shake = 14;
        this.ebullets.length = 0;
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
          e.x = clamp(e.x + (e.x - p.x) / d * 120, A.x + 18, A.x + A.w - 18);
          e.y = clamp(e.y + (e.y - p.y) / d * 120, A.y + 18, A.y + A.h - 18);
        }
        this.addEnergy(25);
        this.banner('断线重续', '#ffd27c');
        p.aegisT = (this.fusions && this.fusions.aegis) ? 5 : 0;
        this.sfx('revive');
        return;
      }
      p.hp = 0;
      this.finish(false);
    }

    /* ---------------- 敌人 ---------------- */
    updateEnemies(dt) {
      const p = this.player;
      if (!this._enrageDone && (this.waveTime || 0) > 22 && this.enemies.length) {
        this._enrageDone = true;
        for (const e of this.enemies) e.speed *= 1.3;
        this.banner('敌意沸腾 · 加速', '#ff8a6a');
        this.sfx('boom');
      }
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.dead) continue;
        e.hurtT = Math.max(0, e.hurtT - dt);
        e.contactCd = Math.max(0, (e.contactCd || 0) - dt);
        e.stunT = Math.max(0, e.stunT - dt);
        e.slowT = Math.max(0, (e.slowT || 0) - dt);
        if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burnDps * dt; if (e.hp <= 0) { this.killEnemy(e); continue; } }
        if (e.stunT > 0) continue;
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
        const sf = 1 - (e.slowT > 0 ? (e.slowF || 0) : 0);
        if (e.aimT > 0) e.aimT = Math.max(0, e.aimT - dt);
        if (e.type === 'chaser' || e.type === 'add') {
          if (e.state === 'windup') {
            e.t -= dt; e.aimT = e.t;
            if (e.t <= 0) { e.state = 'lunge'; e.t = 0.26; e.dirA = e.aimAng; e.aimT = 0; }
          } else if (e.state === 'lunge') {
            e.t -= dt;
            e.x += Math.cos(e.dirA) * 560 * sf * dt; e.y += Math.sin(e.dirA) * 560 * sf * dt;
            if (e.t <= 0) { e.state = 'move'; e.cd = 1.3; }
          } else {
            e.cd -= dt;
            e.x += nx * e.speed * sf * dt; e.y += ny * e.speed * sf * dt;
            if (e.cd <= 0 && d < 300 && d > 40) { e.state = 'windup'; e.t = 0.45; e.aimAng = Math.atan2(dy, dx); e.cd = 1.15; }
          }
        } else if (e.type === 'shooter') {
          if (e.state === 'aim') {
            e.t -= dt; e.aimT = e.t;
            if (e.t <= 0) {
              for (let k = -2; k <= 2; k++) { const a = e.aimAng + k * 0.13; this.ebullets.push({ x: e.x + Math.cos(a) * 16, y: e.y + Math.sin(a) * 16, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, r: 5, dmg: 10, t: 0 }); }
              this.sfx('eshot');
              e.state = 'move'; e.aimT = 0; e.cd = 1.5;
            }
          } else {
            e.cd -= dt;
            if (d < 320) { e.x -= nx * e.speed * sf * dt; e.y -= ny * e.speed * sf * dt; }
            else if (d > 470) { e.x += nx * e.speed * sf * dt; e.y += ny * e.speed * sf * dt; }
            else { e.x += -ny * e.speed * 0.6 * sf * dt; e.y += nx * e.speed * 0.6 * sf * dt; }
            if (e.cd <= 0) { e.state = 'aim'; e.t = 0.55; e.aimAng = Math.atan2(dy, dx); }
          }
        } else if (e.type === 'mage') {
          e.cd -= dt;
          if (d < 300) { e.x -= nx * e.speed * sf * dt; e.y -= ny * e.speed * sf * dt; }
          else if (d > 460) { e.x += nx * e.speed * sf * dt; e.y += ny * e.speed * sf * dt; }
          else { e.x += -ny * e.speed * 0.5 * sf * dt; e.y += nx * e.speed * 0.5 * sf * dt; }
          if (e.cd <= 0 && d < 620) {
            e.cd = 2.1;
            this.teles.push({ x: p.x, y: p.y, r: 84, t: 0.85, dur: 0.85, dmg: 16 });
            this.teles.push({ x: clamp(p.x + rand(-70, 70), A.x + 40, A.x + A.w - 40), y: clamp(p.y + rand(-50, 50), A.y + 40, A.y + A.h - 40), r: 60, t: 1.15, dur: 1.15, dmg: 12 });
            this.sfx('cast');
          }
        } else if (e.type === 'tank' || e.type === 'elite') {
          e.cd -= dt;
          if (d > 70) { e.x += nx * e.speed * sf * dt; e.y += ny * e.speed * sf * dt; }
          if (e.cd <= 0 && d < 155) {
            e.cd = e.type === 'elite' ? 1.8 : 2.1;
            this.teles.push({ x: e.x, y: e.y, r: e.type === 'elite' ? 125 : 110, t: 0.75, dur: 0.75, dmg: e.type === 'elite' ? 24 : 22 });
            { const nk = e.type === 'elite' ? 12 : 8; for (let k = 0; k < nk; k++) { const a = k / nk * TAU; this.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 5, dmg: 9, t: 0 }); } }
            this.sfx('slam');
          }
        } else if (e.type === 'boss') {
          if (e.hp < e.maxHp * 0.5 && e.phase === 1) {
            e.phase = 2; e.cd = Math.min(e.cd, 0.7);
            this.banner('投影·你 · 失控', '#ff8a6a');
            this.flash = 0.5; this.shake = 12;
          }
          if (e.state === 'aim') {
            e.t -= dt; e.aimT = e.t;
            if (e.t <= 0) {
              e.aimT = 0;
              if (e.next === 'dash') { e.state = 'dash'; e.t = 0.34; e.dirA = e.aimAng; e.cd = e.phase === 2 ? 1.4 : 1.7; }
              else {
                for (let k = -2; k <= 2; k++) { const a = e.aimAng + k * 0.14; this.ebullets.push({ x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 20, vx: Math.cos(a) * 310, vy: Math.sin(a) * 310, r: 5, dmg: 10, t: 0 }); }
                this.sfx('eshot');
                e.state = 'move'; e.cd = e.phase === 2 ? 1.2 : 1.5;
              }
              e.next = '';
            }
          } else if (e.state === 'dash') {
            e.t -= dt;
            e.x += Math.cos(e.dirA) * 680 * dt; e.y += Math.sin(e.dirA) * 680 * dt;
            if (e.t <= 0) { e.state = 'move'; }
          } else {
            e.cd -= dt;
            if (d > 300) { e.x += nx * e.speed * dt; e.y += ny * e.speed * dt; }
            else if (d < 200) { e.x -= nx * e.speed * 0.7 * dt; e.y -= ny * e.speed * 0.7 * dt; }
            else { e.x += -ny * e.speed * 0.6 * dt; e.y += nx * e.speed * 0.6 * dt; }
            if (e.cd <= 0) {
              e.pat = (e.pat || 0) + 1;
              const m = e.pat % (e.phase === 2 ? 4 : 3);
              if (m === 1) {
                const n = e.phase === 2 ? 24 : 16;
                for (let k = 0; k < n; k++) { const a = k / n * TAU + e.pat * 0.2; this.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 6, dmg: 10, t: 0 }); }
                e.cd = e.phase === 2 ? 1.1 : 1.5; this.sfx('eshot');
              } else if (m === 2) { e.state = 'aim'; e.next = 'fan'; e.t = 0.55; e.aimAng = Math.atan2(dy, dx); }
              else if (m === 3) { e.state = 'aim'; e.next = 'dash'; e.t = 0.5; e.aimAng = Math.atan2(dy, dx); }
              else {
                for (let k = 0; k < 3; k++) {
                  const a = rand(0, TAU);
                  this.spawns.push({ type: 'add', x: clamp(e.x + Math.cos(a) * 80, A.x + 40, A.x + A.w - 40), y: clamp(e.y + Math.sin(a) * 80, A.y + 40, A.y + A.h - 40), t: 0.8 });
                }
                e.cd = 1.8;
              }
            }
          }
        }
        // 边界
        e.x = clamp(e.x, A.x + e.r, A.x + A.w - e.r);
        e.y = clamp(e.y, A.y + e.r, A.y + A.h - e.r);
        // 接触伤害
        if (e.contactCd <= 0 && dist2(e.x, e.y, p.x, p.y) < (e.r + p.r + 3) * (e.r + p.r + 3)) {
          e.contactCd = 0.8;
          this.hurt(e.dmg * 0.62);
        }
      }
      // 清掉死亡的
      for (let i = this.enemies.length - 1; i >= 0; i--) if (this.enemies[i].dead) this.enemies.splice(i, 1);
    }
    updateEBullets(dt) {
      const p = this.player;
      for (let i = this.ebullets.length - 1; i >= 0; i--) {
        const b = this.ebullets[i];
        if (!b) continue;
        b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.t > 7 || b.x < A.x - 80 || b.x > A.x + A.w + 80 || b.y < A.y - 80 || b.y > A.y + A.h + 80) { this.ebullets.splice(i, 1); continue; }
        if (dist2(b.x, b.y, p.x, p.y) < (p.r + b.r) * (p.r + b.r)) {
          if (p.dashT > 0) continue;
          if (p.invulnT > 0) continue;
          const prevLen = this.ebullets.length;
          this.hurt(b.dmg);
          if (this.state !== 'play') return;
          if (this.ebullets.length !== prevLen) break; // 命线清弹后数组被清空
          this.ebullets.splice(i, 1);
        }
      }
    }
    updateTeles(dt) {
      const p = this.player;
      for (let i = this.teles.length - 1; i >= 0; i--) {
        const t = this.teles[i];
        t.t -= dt;
        if (t.t <= 0) {
          if (t.friendly) this.aoe(t.x, t.y, t.r, t.dmg);
          else if (Math.hypot(p.x - t.x, p.y - t.y) < t.r) this.hurt(t.dmg);
          this.teles.splice(i, 1);
        }
      }
    }
    updatePickups(dt) {
      const p = this.player;
      const st = this.st || {};
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const k = this.pickups[i];
        k.t = (k.t || 0) + dt;
        const d = Math.hypot(k.x - p.x, k.y - p.y) || 1;
        if (d < 110 + (st.magnet ? 70 : 0)) { k.x += (p.x - k.x) / d * 280 * dt; k.y += (p.y - k.y) / d * 280 * dt; }
        if (d < 26) { this.heal(k.heal || 7); this.sfx('pick'); this.rings.push({ x: k.x, y: k.y, r: 4, maxR: 22, t: 0, dur: 0.2, color: '#7cf2c8' }); this.pickups.splice(i, 1); }
      }
    }
    updateEffects(dt) {
      for (let i = this.floats.length - 1; i >= 0; i--) { const f = this.floats[i]; f.y += f.vy * dt; f.life -= dt; if (f.life <= 0) this.floats.splice(i, 1); }
      for (let i = this.parts.length - 1; i >= 0; i--) { const q = this.parts[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.94; q.vy *= 0.94; q.life -= dt; if (q.life <= 0) this.parts.splice(i, 1); }
      for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t >= r.dur) this.rings.splice(i, 1); }
      for (let i = this.slashes.length - 1; i >= 0; i--) { const s = this.slashes[i]; s.life -= dt; if (s.life <= 0) this.slashes.splice(i, 1); }
      for (let i = this.lines.length - 1; i >= 0; i--) { const l = this.lines[i]; l.life -= dt; if (l.life <= 0) this.lines.splice(i, 1); }
    }

    /* ---------------- 燃血：以生命换能量 + 沸腾 ---------------- */
    burnBlood() {
      const p = this.player;
      if (this.state !== 'play' || !p) return;
      if ((this.ultLockT || 0) > 0) { this.sfx('deny'); return; }
      if (p.energy >= 100) { this.sfx('deny'); return; }
      const cost = Math.max(6, Math.round(p.maxHp * 0.09));
      if (p.hp <= cost + 8) { this.sfx('deny'); this.floats.push({ x: p.x, y: p.y - 30, vy: -36, life: .5, max: .5, text: '生命不足', color: '#ff8a6a', size: 13 }); return; }
      p.hp -= cost;
      this.addEnergy(26);
      p.boilT = Math.max(p.boilT || 0, 3);
      this.floats.push({ x: p.x, y: p.y - 30, vy: -40, life: .6, max: .6, text: '燃血 -' + cost, color: '#ff8a6a', size: 14 });
      this.rings.push({ x: p.x, y: p.y, r: 10, maxR: 52, t: 0, dur: .25, color: '#ff8a6a' });
      this.sfx('heavy');
    }

    /* ---------------- 残响（大招） ---------------- */
    castUlt() {
      const p = this.player;
      if (!p || this.state !== 'play' || p.energy < 100) return;
      this.calc();
      const st = this.st;
      const gain = 1 + (st.ult || 0);
      p.energy = 0;
      this.ultLockT = 1.2;   // 残响期间不回能，防止 F 连发
      p.invulnT = Math.max(p.invulnT, 1.2 + 0.4 * (p.up.ult || 0));
      this.ebullets.length = 0;
      this.shake = 14; this.flash = 0.45; this.hitStop = 0.05;
      this.ults++;
      this.sfx('ult');
      this.banner('残响 · ' + D.weapons[this.wid].ult, '#ffe9a0');
      this.heal(6);
      if (this.wid === 'fist') {
        this.aoe(p.x, p.y, 175, 95 * gain, { color: '#7cf2c8' });
        for (const e of this.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y) || 1; if (d < 260) { e.x = clamp(e.x + (e.x - p.x) / d * 90, A.x + 18, A.x + A.w - 18); e.y = clamp(e.y + (e.y - p.y) / d * 90, A.y + 18, A.y + A.h - 18); } }
      } else if (this.wid === 'blade') {
        this.aoe(p.x, p.y, 230, 72 * gain, { color: '#e08ad8' });
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.2; this.spawnBullet({ x: p.x, y: p.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, r: 11, dmg: 24 * gain, pierce: 3, color: '#e08ad8' }); }
      } else if (this.wid === 'gun') {
        for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; this.spawnBullet({ x: p.x, y: p.y, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, r: 5, dmg: 22 * gain, pierce: 2, color: '#7cc8ff' }); }
      } else if (this.wid === 'boomerang') {
        for (let k = 0; k < 10; k++) {
          const a = k / 10 * TAU;
          this.spawnBullet({ x: p.x, y: p.y, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, r: 13, dmg: 28 * gain, pierce: 30, homing: false, color: '#9be8ff', boomerang: true, boomOut: 0.5, boomSpeed: 760 });
        }
      } else {
        const targets = this.enemies.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 6);
        for (let i = 0; i < 6; i++) {
          const t = targets[i];
          const tx = t ? t.x : clamp(p.x + rand(-200, 200), A.x + 50, A.x + A.w - 50);
          const ty = t ? t.y : clamp(p.y + rand(-120, 120), A.y + 50, A.y + A.h - 50);
          this.teles.push({ x: tx, y: ty, r: 80, t: 0.5 + i * 0.07, dur: 0.5 + i * 0.07, dmg: 42 * gain, friendly: true });
        }
      }
      if (this.fusions && this.fusions.echo) p.energy = Math.max(p.energy, 25);
      this.updateHud();
    }

    /* ---------------- 结束 / 存档 ---------------- */
    finish(win) {
      if (this.state === 'over') return;
      this.state = 'over';
      this.won = win;
      this.save.runs = (this.save.runs || 0) + 1;
      if (win) this.save.wins = (this.save.wins || 0) + 1;
      this.save.best = Math.max(this.save.best || 0, this.waveIdx + 1);
      this.save.embers = (this.save.embers || 0) + this.waveIdx * 2 + (win ? 30 : 0);
      for (const f in this.fusions) if (Array.isArray(this.save.fusions) && !this.save.fusions.includes(f)) this.save.fusions.push(f);
      if (this.daily && this.dailyKey) {
        this.save.daily = this.save.daily || {};
        if (!this.save.daily[this.dailyKey] || this.save.daily[this.dailyKey] < this.waveIdx + 1) this.save.daily[this.dailyKey] = this.waveIdx + 1;
      }
      this.saveNow();
      this.showEnd(win);
    }
    showEnd(win) {
      const sc = this.ui.screen; if (!sc) return;
      const fu = D.fusions.filter(f => this.fusions && this.fusions[f.id]).map(f => f.name);
      const mm = Math.floor(this.time / 60), ss = Math.floor(this.time % 60);
      sc.innerHTML = `<div class="endWrap">
        <div class="endTitle ${win ? 'win' : 'lose'}">${win ? '投影消散' : '被同化'}</div>
        <div class="endSub">${win ? '你走过了自己的影子。' : '血线断了 —— 但这一局的回响还在。'}</div>
        <div class="endStats">
          <div class="endStat"><em>${this.waveIdx + 1}</em><span>到达波次</span></div>
          <div class="endStat"><em>${this.kills}</em><span>击杀</span></div>
          <div class="endStat"><em>${mm}:${ss < 10 ? '0' : ''}${ss}</em><span>用时</span></div>
          <div class="endStat"><em>${Math.round(this.dealt)}</em><span>总伤害</span></div>
          <div class="endStat"><em>${this.dodges}</em><span>极限闪避</span></div>
          <div class="endStat"><em>${this.grazes}</em><span>擦弹</span></div>
        </div>
        <div class="endFuses">${fu.length ? '已激活聚变：' + fu.join(' / ') : '这一局还没有触发聚变 —— 试试凑齐两个刻印。'}</div>
        <div class="endSub" style="margin-top:8px">源器：${D.weapons[this.wid].name} · Lv.${this.player.wlv}</div>
        <div class="endBtns"><button class="primary" id="againBtn">再入汇界</button><button class="ghostBtn" id="titleBtn">回到标题</button></div>
      </div>`;
      sc.classList.add('show');
      const ag = sc.querySelector('#againBtn'); if (ag) ag.addEventListener('click', () => this.startRun(this.wid, this.daily));
      const tb = sc.querySelector('#titleBtn'); if (tb) tb.addEventListener('click', () => { this.player = null; this.showTitle(); });
    }

    /* ---------------- 主循环 ---------------- */
    raf(ts) {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(this.raf);
      if (!this._lastTs) this._lastTs = ts;
      let raw = (ts - this._lastTs) / 1000; this._lastTs = ts;
      if (!isFinite(raw) || raw < 0) raw = 0.016;
      if (raw > 0.05) raw = 0.05;
      this.realT += raw;
      if (this.state === 'play' && !this.paused) this.update(raw);
      this.render();
      this.updateHud();
    }
    update(raw) {
      if (this.state !== 'play') return;
      this.realT += 0; // realT handled in raf
      if (this.hitStop > 0) { this.hitStop -= raw; return; }
      if (this.slowT > 0) this.slowT -= raw;
      const dt = raw * (this.slowT > 0 ? 0.35 : 1);
      this.time += dt;
      this.waveTime = (this.waveTime || 0) + dt;
      this.ultLockT = Math.max(0, (this.ultLockT || 0) - dt);
      this.shake = Math.max(0, this.shake - raw * 26);
      this.flash = Math.max(0, this.flash - raw * 2.6);
      this.hurtFlash = Math.max(0, this.hurtFlash - raw * 2.6);
      if (this.bannerT > 0) this.bannerT -= raw;
      if (this.victoryT > 0) { this.victoryT -= raw; if (this.victoryT <= 0) { this.finish(true); return; } }
      this.updateSpawns(dt);
      this.updatePlayer(dt);
      this.updateBullets(dt);
      this.updateEnemies(dt);
      this.updateEBullets(dt);
      this.updateTeles(dt);
      this.updateEffects(dt);
      this.updatePickups(dt);
      if (this.safe) {
        const s = this.safe, pp = this.player;
        if (pp.x < s.x || pp.x > s.x + s.w || pp.y < s.y || pp.y > s.y + s.h) {
          this.collapseT += dt;
          if (this.collapseT > 0.5) { this.collapseT = 0; this.hurt(7); this.floats.push({ x: pp.x, y: pp.y - 30, vy: -36, life: .5, max: .5, text: '坍缩', color: '#ff8a6a', size: 13 }); }
        } else this.collapseT = 0;
      }
      this.checkWave(dt);
    }

    /* ---------------- 渲染 ---------------- */
    drawUnit(c, img, x, y, size, flip, alpha) {
      if (img && img.complete && img.naturalWidth) {
        c.save(); c.globalAlpha *= (alpha === undefined ? 1 : alpha);
        if (flip) { c.translate(x, 0); c.scale(-1, 1); c.drawImage(img, -size / 2, y - size * 0.6, size, size); }
        else c.drawImage(img, x - size / 2, y - size * 0.6, size, size);
        c.restore();
      } else {
        c.save(); c.globalAlpha *= (alpha === undefined ? 1 : alpha);
        c.fillStyle = '#e05b4a'; c.beginPath(); c.arc(x, y, size * 0.26, 0, TAU); c.fill(); c.restore();
      }
    }
    render() {
      const c = this.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, W, H);
      const bg = c.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.42, 760);
      bg.addColorStop(0, '#101a33'); bg.addColorStop(0.55, '#0a0f1f'); bg.addColorStop(1, '#05070e');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.save();
      c.strokeStyle = 'rgba(100,120,190,0.055)'; c.lineWidth = 1;
      for (let x = A.x; x <= A.x + A.w; x += 48) { c.beginPath(); c.moveTo(x, A.y); c.lineTo(x, A.y + A.h); c.stroke(); }
      for (let y = A.y; y <= A.y + A.h; y += 48) { c.beginPath(); c.moveTo(A.x, y); c.lineTo(A.x + A.w, y); c.stroke(); }
      c.restore();
      c.save();
      c.strokeStyle = 'rgba(124,242,200,0.16)'; c.lineWidth = 2; c.strokeRect(A.x, A.y, A.w, A.h);
      c.strokeStyle = 'rgba(124,242,200,0.05)'; c.lineWidth = 8; c.strokeRect(A.x, A.y, A.w, A.h);
      c.restore();
      if (this.safe && (this.safe.x > A.x + 1 || this.safe.y > A.y + 1)) {
        c.save();
        c.fillStyle = 'rgba(255,70,50,0.06)';
        c.fillRect(A.x, A.y, A.w, this.safe.y - A.y);
        c.fillRect(A.x, this.safe.y + this.safe.h, A.w, (A.y + A.h) - (this.safe.y + this.safe.h));
        c.fillRect(A.x, this.safe.y, this.safe.x - A.x, this.safe.h);
        c.fillRect(this.safe.x + this.safe.w, this.safe.y, (A.x + A.w) - (this.safe.x + this.safe.w), this.safe.h);
        c.strokeStyle = 'rgba(255,150,100,0.55)'; c.lineWidth = 2; c.setLineDash([10, 8]);
        c.strokeRect(this.safe.x, this.safe.y, this.safe.w, this.safe.h);
        c.setLineDash([]);
        c.fillStyle = 'rgba(255,170,130,0.65)'; c.font = '12px "Microsoft YaHei"'; c.textAlign = 'left';
        c.fillText('安全区 · 场外持续坍缩', this.safe.x + 10, this.safe.y + 18);
        c.restore();
      }
      if (this.state === 'title' || !this.player) return;

      const p = this.player;
      c.save();
      if (this.shake > 0) c.translate(rand(-1, 1) * this.shake, rand(-1, 1) * this.shake);

      // 危险区域提示
      for (const t of this.teles) {
        const k = 1 - Math.max(0, t.t) / t.dur;
        c.save();
        c.fillStyle = t.friendly ? 'rgba(255,210,124,0.06)' : 'rgba(255,90,70,0.085)';
        c.beginPath(); c.arc(t.x, t.y, t.r, 0, TAU); c.fill();
        c.strokeStyle = t.friendly ? 'rgba(255,210,124,0.5)' : 'rgba(255,110,90,0.62)';
        c.lineWidth = 2; c.stroke();
        c.fillStyle = t.friendly ? 'rgba(255,210,124,0.14)' : 'rgba(255,90,70,0.2)';
        c.beginPath(); c.arc(t.x, t.y, t.r * k, 0, TAU); c.fill();
        c.restore();
      }
      // 出生预警
      for (const s of this.spawns) {
        const k = clamp(1 - s.t / 1.0, 0, 1);
        c.save();
        c.strokeStyle = 'rgba(124,242,200,0.45)'; c.lineWidth = 2;
        c.beginPath(); c.arc(s.x, s.y, 12 + 18 * k, 0, TAU); c.stroke();
        c.fillStyle = 'rgba(124,242,200,0.08)'; c.beginPath(); c.arc(s.x, s.y, 12 + 18 * k, 0, TAU); c.fill();
        c.restore();
      }
      // 拾取
      for (const k of this.pickups) {
        c.save();
        c.fillStyle = 'rgba(124,242,200,0.16)'; c.beginPath(); c.arc(k.x, k.y, 13, 0, TAU); c.fill();
        c.fillStyle = '#7cf2c8'; c.beginPath(); c.arc(k.x, k.y, 5, 0, TAU); c.fill();
        c.restore();
      }
      // 敌人
      for (const e of this.enemies) {
        c.save();
        c.fillStyle = 'rgba(0,0,0,0.36)'; c.beginPath(); c.ellipse(e.x, e.y + e.r * 0.72, e.r * 0.95, e.r * 0.38, 0, 0, TAU); c.fill();
        c.restore();
        // 前摇
        if (e.state === 'windup' && e.t > 0) {
          const ex = e.x + Math.cos(e.aimAng) * 250, ey = e.y + Math.sin(e.aimAng) * 250;
          c.save(); c.strokeStyle = 'rgba(255,120,90,0.4)'; c.lineWidth = 2; c.setLineDash([8, 8]);
          c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]); c.restore();
        }
        if (e.aimT > 0 && e.aimAng !== undefined && e.state === 'aim') {
          const ex = e.x + Math.cos(e.aimAng) * 700, ey = e.y + Math.sin(e.aimAng) * 700;
          c.save(); c.strokeStyle = 'rgba(255,120,90,0.42)'; c.lineWidth = 2; c.setLineDash([9, 9]);
          c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]); c.restore();
        }
        // 被冻 / 灼烧
        if (e.stunT > 0) { c.save(); c.fillStyle = 'rgba(150,220,255,0.22)'; c.beginPath(); c.arc(e.x, e.y, e.r + 8, 0, TAU); c.fill(); c.restore(); }
        if (e.burnT > 0) { c.save(); c.fillStyle = 'rgba(255,130,60,0.16)'; c.beginPath(); c.arc(e.x, e.y, e.r + 7, 0, TAU); c.fill(); c.restore(); }
        const sp = D.enemies[e.type].sprite;
        const flip = (p.x - e.x) > 0;
        this.drawUnit(c, this.assets[sp], e.x, e.y, e.r * (e.type === 'boss' ? 5.0 : 4.4), flip, e.hurtT > 0 ? 0.72 : 1);
        // 血条
        if (e.hp < e.maxHp && e.type !== 'boss') {
          const bw = Math.max(26, e.r * 2.2), bx = e.x - bw / 2, by = e.y - e.r * 1.42 - 12;
          c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(bx, by, bw, 3.5);
          c.fillStyle = e.stunT > 0 ? '#a8e8ff' : '#ff7a6a'; c.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 3.5);
        }
      }
      // 玩家
      const blink = p.invulnT > 0 && Math.floor(this.realT * 18) % 2 === 0;
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(p.x, p.y + p.r * 0.7, p.r * 1.0, p.r * 0.4, 0, 0, TAU); c.fill();
      c.restore();
      if (p.dashT > 0) {
        for (let k = 1; k <= 2; k++) this.drawUnit(c, this.assets.hero, p.x - p.dashX * 26 * k, p.y - p.dashY * 26 * k, p.r * 4.7, Math.cos(p.face) > 0, 0.16);
      }
      this.drawUnit(c, this.assets.hero, p.x, p.y, p.r * 4.7, Math.cos(p.face) > 0, blink ? 0.45 : 1);
      // 蓄力环
      if (p.charging) {
        const w = D.weapons[this.wid];
        const cf = clamp(p.chargeT / w.chargeMax, 0, 1);
        c.save();
        c.strokeStyle = 'rgba(255,210,124,0.25)'; c.lineWidth = 4;
        c.beginPath(); c.arc(p.x, p.y, p.r + 18, 0, TAU); c.stroke();
        c.strokeStyle = cf >= 1 ? '#fff2b0' : '#ffd27c'; c.lineWidth = 4;
        c.beginPath(); c.arc(p.x, p.y, p.r + 18, -Math.PI / 2, -Math.PI / 2 + TAU * cf); c.stroke();
        c.restore();
      }
      if (p.shield > 0) { c.save(); c.strokeStyle = 'rgba(255,210,124,0.5)'; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, p.r + 13, 0, TAU); c.stroke(); c.restore(); }
      // 子弹
      for (const b of this.bullets) {
        c.save();
        if (b.boomerang) {
          c.translate(b.x, b.y); c.rotate((b.bt || 0) * 16);
          c.strokeStyle = b.color; c.lineWidth = 4; c.shadowColor = b.color; c.shadowBlur = 12;
          c.beginPath(); c.arc(0, 0, b.r, 0, Math.PI * 1.35); c.stroke();
          c.beginPath(); c.arc(0, 0, b.r * 0.66, Math.PI, Math.PI * 2.2); c.stroke();
        } else {
          c.fillStyle = b.color; c.shadowColor = b.color; c.shadowBlur = 10;
          c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
        }
        c.restore();
      }
      for (const b of this.ebullets) {
        c.save();
        c.fillStyle = '#ff8a6a'; c.shadowColor = '#ff6b5e'; c.shadowBlur = 12;
        c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
        c.fillStyle = '#fff2e8'; c.beginPath(); c.arc(b.x, b.y, b.r * 0.42, 0, TAU); c.fill();
        c.restore();
      }
      // 斩击
      for (const s of this.slashes) {
        const k = 1 - s.life / s.max;
        c.save(); c.globalAlpha = Math.max(0, 1 - k) * 0.8;
        c.strokeStyle = s.color; c.lineWidth = s.big ? 12 : 6; c.lineCap = 'round';
        c.beginPath(); c.arc(s.x, s.y, s.range * (0.55 + 0.45 * k), s.a - s.arc / 2, s.a + s.arc / 2); c.stroke();
        c.restore();
      }
      // 闪电
      for (const l of this.lines) {
        c.save(); c.globalAlpha = l.life / l.max;
        c.strokeStyle = '#9ad8ff'; c.lineWidth = 2; c.shadowColor = '#7cc8ff'; c.shadowBlur = 12;
        c.beginPath(); c.moveTo(l.x1, l.y1); c.lineTo(l.x2, l.y2); c.stroke(); c.restore();
      }
      // 扩散环
      for (const r of this.rings) {
        const k = r.t / r.dur;
        c.save(); c.globalAlpha = (1 - k) * 0.7; c.strokeStyle = r.color; c.lineWidth = 3;
        c.beginPath(); c.arc(r.x, r.y, r.r + (r.maxR - r.r) * k, 0, TAU); c.stroke(); c.restore();
      }
      // 粒子
      for (const q of this.parts) {
        c.save(); c.globalAlpha = Math.max(0, q.life / q.max); c.fillStyle = q.color;
        c.beginPath(); c.arc(q.x, q.y, q.r || 2, 0, TAU); c.fill(); c.restore();
      }
      // 伤害数字
      for (const f of this.floats) {
        c.save(); c.globalAlpha = Math.max(0, Math.min(1, f.life / f.max * 1.4));
        c.fillStyle = f.color; c.font = `bold ${f.size || 15}px "Microsoft YaHei"`; c.textAlign = 'center';
        c.fillText(f.text, f.x, f.y); c.restore();
      }
      c.restore();

      // 险境红边
      if (this.st && this.st.edge && this.state === 'play') {
        const vg = c.createRadialGradient(W / 2, H / 2, 240, W / 2, H / 2, 760);
        vg.addColorStop(0, 'rgba(255,60,40,0)'); vg.addColorStop(1, `rgba(255,70,50,${0.17 + Math.sin(this.realT * 6) * 0.07})`);
        c.fillStyle = vg; c.fillRect(0, 0, W, H);
      }
      if (this.slowT > 0) { c.fillStyle = 'rgba(110,160,255,0.06)'; c.fillRect(0, 0, W, H); }
      if (this.hurtFlash > 0) { c.fillStyle = `rgba(255,70,55,${this.hurtFlash * 0.55})`; c.fillRect(0, 0, W, H); }
      if (this.flash > 0) { c.fillStyle = `rgba(255,240,210,${this.flash * 0.28})`; c.fillRect(0, 0, W, H); }
      if (this.paused) {
        c.fillStyle = 'rgba(4,6,12,0.6)'; c.fillRect(0, 0, W, H);
        c.textAlign = 'center';
        c.fillStyle = '#eaf2ff'; c.font = '700 44px "Microsoft YaHei"'; c.fillText('已暂停', W / 2, H / 2 - 12);
        c.fillStyle = '#9aa3c7'; c.font = '15px "Microsoft YaHei"'; c.fillText('按 Esc 继续（触屏点「暂停」键）', W / 2, H / 2 + 34);
        c.fillStyle = '#6f78a0'; c.font = '13px "Microsoft YaHei"'; c.fillText('左键攻击 · 右键蓄力 · 空格闪避 · F 残响 · E 燃血', W / 2, H / 2 + 66);
      }
      if (this.bannerT > 0) {
        const a = Math.min(1, this.bannerT / 0.35);
        c.save(); c.globalAlpha = a; c.textAlign = 'center';
        c.fillStyle = this.bannerColor; c.font = '700 36px "Microsoft YaHei"';
        c.shadowColor = this.bannerColor; c.shadowBlur = 26;
        c.fillText(this.bannerText, W / 2, 175);
        c.restore();
      }
    }

    /* ---------------- HUD ---------------- */
    updateHud() {
      const p = this.player; const u = this.ui;
      if (!u.hpFill) return;
      if (!p) return;
      const ratio = clamp(p.hp / p.maxHp, 0, 1);
      u.hpFill.style.width = (ratio * 100) + '%';
      if (u.hpGhost) u.hpGhost.style.width = (ratio * 100) + '%';
      if (u.hpNum) u.hpNum.textContent = Math.ceil(p.hp) + ' / ' + p.maxHp;
      if (u.hpBox) u.hpBox.classList.toggle('edge', ratio < D.edgeFrac);
      if (u.threads) u.threads.textContent = p.threads > 0 ? '◆'.repeat(p.threads) : '—';
      if (u.waveNum) u.waveNum.textContent = (this.daily ? '今日挑战 · ' : '') + '第 ' + (this.waveIdx + 1) + ' / ' + D.waves.length + ' 波';
      if (u.tip && this.state === 'play') {
        const tips = [
          '空格闪避：贴着子弹按 → 极限闪避（+能量 · 慢动作 · 必暴击）',
          '右键按住蓄力，松开释放重击；蓄力时闪避不会丢蓄力',
          'E 燃血：烧 9% 生命换 26 能量 + 3 秒沸腾',
          'F 残响：满能量释放 —— 无敌 + 清空弹幕 + 回血',
          '凑齐两个刻印自动聚变；卡面有「聚变线索」',
          '险境（生命 < 40%）：沸腾 / 逆血生效，伤害与攻速暴涨',
          '汇界坍缩：安全区外的红区会持续掉血，别站外面',
          '残响之后还能再攒能量 —— 别省，用它保命',
        ];
        u.tip.textContent = tips[Math.floor(this.realT / 8) % tips.length];
      }
      if (u.waveName) u.waveName.textContent = (this.waveName || '') + (this.state === 'choice' ? ' · 已清除' : (this.state === 'play' && this.waveActive ? ' · 剩余 ' + (this.enemies.length + this.spawns.length) : ''));
      if (u.build) {
        let bh = '<span class="bchip w">' + D.weapons[this.wid].name + ' Lv.' + p.wlv + '</span>';
        for (const id in p.up) { const def = this.upById[id]; if (def) bh += '<span class="bchip">' + def.name + (p.up[id] > 1 ? '×' + p.up[id] : '') + '</span>'; }
        for (const fid in this.fusions) { const fd = D.fusions.find(x => x.id === fid); if (fd) bh += '<span class="bchip f">聚变·' + fd.name + '</span>'; }
        u.build.innerHTML = bh;
      }
      if (u.enFill) u.enFill.style.width = clamp(p.energy || 0, 0, 100) + '%';
      if (u.enNum) u.enNum.textContent = Math.floor(p.energy || 0) + '%';
      if (u.enBox) u.enBox.classList.toggle('full', (p.energy || 0) >= 100);
      const boss = this.enemies && this.enemies.find(e => e.type === 'boss');
      if (u.bossBox) u.bossBox.style.display = boss ? 'block' : 'none';
      if (boss) {
        if (u.bossFill) u.bossFill.style.width = clamp(boss.hp / boss.maxHp, 0, 1) * 100 + '%';
        if (u.bossPct) u.bossPct.textContent = Math.max(0, Math.ceil(boss.hp / boss.maxHp * 100)) + '%';
        if (u.bossName) u.bossName.textContent = '投影·你' + (boss.phase === 2 ? ' · 失控' : '');
      }
    }
  }

  window.HJGame = Game;
  window.addEventListener('DOMContentLoaded', () => {
    const cv = document.getElementById('game');
    if (cv) window.__game = new Game(cv);
  });
})();
