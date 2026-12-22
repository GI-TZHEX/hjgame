'use strict';
/* ============================================================
 * 汇界 The Intercept · 2D 原型 V0（白盒战斗）
 * 45° 斜视视觉 + 俯视逻辑；纯 Canvas，零依赖。
 * 控制：WASD 移动 / 鼠标瞄准 / 左键射击 / 空格闪避
 * ============================================================ */

/* ---------- 全局配置 ---------- */
const CFG = {
  squash: 0.66,                 // 45° 视觉压扁系数（世界→屏幕 Y 缩放）
  W: 1280, H: 720,
  roomW: 1200, roomH: 680,      // 房间（世界坐标）
  door: { x: 1190, y0: 290, y1: 390 },
  player: { hp: 100, speed: 240, r: 14 },
  dash:  { speed: 980, time: 0.15, cd: 1.1, iframe: 0.28 },
  gun:   { interval: 0.13, speed: 760, dmg: 12, spread: 0.05, r: 4 },
  rooms: [
    { name: '第一街区', mobs: [['chaser', 3]], waves: 2 },
    { name: '第二街区', mobs: [['chaser', 3], ['shooter', 2]], waves: 2 },
    { name: '共鸣祭坛', altar: true },
    { name: '第三街区', mobs: [['shooter', 2], ['assassin', 1]], waves: 3 },
    { name: '精英街区', elite: true },
    { name: '宝箱房', treasure: true },
    { name: '陷阱街区', hazard: true, mobs: [['chaser', 3], ['tank', 1], ['shooter', 1]], waves: 3 },
    { name: '商店', shop: true },
    { name: '重铸房', reforge: true },
    { name: '集结区', staging: true },
    { name: '投影之间', boss: true },
    { name: '撤离点', extract: true },
  ],
  enemies: {
    chaser:  { r: 12, hp: 36, speed: 150, dmg: 10,  color: '#e05b4a', name: '暴徒' },
    shooter: { r: 12, hp: 50, speed: 92,  dmg: 8,  color: '#4a7fe0', name: '士兵',
               fireCd: 1.7, bulletSpeed: 260, keep: [260, 380] },
    mage:    { r: 13, hp: 60, speed: 60,  dmg: 8,  color: '#9b5be0', name: '术士',
               spawnCd: 3.2, maxAdds: 3, keepDist: 430 },
    tank:    { r: 18, hp: 130, speed: 58, dmg: 14, color: '#8a7a5a', name: '重装' },
    assassin:{ r: 11, hp: 38,  speed: 170, dmg: 12, color: '#d05be0', name: '杀手',
               dashCd: 2.6 },
    enchanter:{ r: 15, hp: 600, speed: 150, dmg: 12, color: '#f2d47c', name: '附魔怪' },
    add:     { r: 7,  hp: 12, speed: 175, dmg: 5,  color: '#c77be8', name: '使魔' },
  },
  refreshCost: 20,        // 祭坛刷新消耗能量
  energyOnKill: 5,        // 击杀获得能量
  convergeWeights: [0.4, 0.3, 0.2, 0.1],   // 普通 / 稀有 / 史诗 / 传说
  rarityNames: ['普通', '稀有', '史诗', '传说'],
  rarityColors: ['#9aa3c7', '#4a9fe0', '#9b5be0', '#e0a14a'],
  converges: [
    // 普通 16
    { id: 'c01', name: '轻身',     q: 0, desc: '移速 +12%',                        fx: { move: 0.12 } },
    { id: 'c02', name: '疾射',     q: 0, desc: '射速 +15%',                        fx: { fireRate: 0.15 } },
    { id: 'c03', name: '强化弹',   q: 0, desc: '伤害 +15%',                        fx: { dmg: 0.15 } },
    { id: 'c04', name: '迅捷弹',   q: 0, desc: '弹速 +25%',                        fx: { bulletSpeed: 0.25 } },
    { id: 'c05', name: '大弹丸',   q: 0, desc: '子弹变大且伤害 +10%',               fx: { bulletSize: 3, dmg: 0.10 } },
    { id: 'c06', name: '铁壁',     q: 0, desc: '最大生命 +20',                     fx: { hp: 20 } },
    { id: 'c07', name: '轻盈',     q: 0, desc: '闪避冷却 -12%',                    fx: { dashCd: -0.12 } },
    { id: 'c08', name: '汲能',     q: 0, desc: '能量获取 +50%',                    fx: { energyGain: 0.5 } },
    { id: 'c09', name: '长臂',     q: 0, desc: '近战范围 +25',                     fx: { meleeRange: 25 } },
    { id: 'c10', name: '重锤',     q: 0, desc: '近战伤害 +20%',                    fx: { meleeDmg: 0.2 } },
    { id: 'c11', name: '收束',     q: 0, desc: '弹道散布 -40%',                    fx: { spread: -0.4 } },
    { id: 'c12', name: '流星步',   q: 0, desc: '闪避距离 +20%',                    fx: { dashDist: 0.2 } },
    { id: 'c13', name: '磁力靴',   q: 0, desc: '拾取范围 +60',                     fx: { magnet: 60 } },
    { id: 'c14', name: '汲血',     q: 0, desc: '伤害 5% 转生命',                   fx: { leech: 0.05 } },
    { id: 'c15', name: '缓速弹',   q: 0, desc: '命中减速 20%（1.5s）',              fx: { slowHit: 1, slowF: 0.2 } },
    { id: 'c16', name: '灼热弹',   q: 0, desc: '命中点燃（3/秒×2s）',               fx: { burnDps: 3, burnDur: 2 } },
    // 稀有 14
    { id: 'c17', name: '双发',     q: 1, desc: '每次射击 +1 发',                   fx: { shots: 1 } },
    { id: 'c18', name: '弹射',     q: 1, desc: '子弹命中后弹射 1 次',               fx: { ricochet: 1 } },
    { id: 'c19', name: '分裂',     q: 1, desc: '命中分裂出 2 颗小弹',               fx: { split: 2 } },
    { id: 'c20', name: '弹墙',     q: 1, desc: '子弹可在墙面反弹 1 次',             fx: { bounce: 1 } },
    { id: 'c21', name: '静电链',   q: 1, desc: '命中连锁闪电（10伤）',              fx: { chain: 10 } },
    { id: 'c22', name: '剧毒',     q: 1, desc: '命中中毒（5/秒×3s，可叠加）',       fx: { poisonDps: 5, poisonDur: 3 } },
    { id: 'c23', name: '冰霜',     q: 1, desc: '命中减速 50%（1.5s）',              fx: { slowHit: 1, slowF: 0.5 } },
    { id: 'c24', name: '烈焰',     q: 1, desc: '命中点燃；燃烧敌人死亡爆炸（20伤）', fx: { burnDps: 6, burnDur: 2.5, killExplode: 20 } },
    { id: 'c25', name: '处决',     q: 1, desc: '击杀恢复 4 生命',                   fx: { killHeal: 4 } },
    { id: 'c26', name: '狂潮',     q: 1, desc: '击杀后 1 秒射速大增',               fx: { frenzy: true } },
    { id: 'c27', name: '绝境',     q: 1, desc: '生命<30% 时伤害 +30%',              fx: { berserk: 0.3 } },
    { id: 'c28', name: '弹幕',     q: 1, desc: '射速 +25%、散布 +30%',              fx: { fireRate: 0.25, spread: 0.3 } },
    { id: 'c29', name: '吸血',     q: 1, desc: '伤害 12% 转生命',                   fx: { leech: 0.12 } },
    { id: 'c30', name: '穿甲',     q: 1, desc: '子弹穿透 1 个敌人',                 fx: { pierce: 1 } },
    // 史诗 12
    { id: 'c31', name: '三连发',   q: 2, desc: '每次射击 +2 发',                   fx: { shots: 2 } },
    { id: 'c32', name: '散弹化',   q: 2, desc: '武器散弹化（5 发扇形）',            fx: { pellets: 5 } },
    { id: 'c33', name: '巨化',     q: 2, desc: '体型 +35%、伤害 +20%、近战范围 +30', fx: { scale: 0.35, dmg: 0.2, meleeRange: 30 } },
    { id: 'c34', name: '微缩',     q: 2, desc: '体型 -25%、移速 +25%（更难被命中）', fx: { scale: -0.25, move: 0.25 } },
    { id: 'c35', name: '连锁大师', q: 2, desc: '子弹弹射 +2 次',                   fx: { ricochet: 2 } },
    { id: 'c36', name: '分裂狂潮', q: 2, desc: '命中分裂 4 颗',                     fx: { split: 4 } },
    { id: 'c37', name: '弹墙大师', q: 2, desc: '墙面反弹 2 次、伤害 +15%',          fx: { bounce: 2, dmg: 0.15 } },
    { id: 'c38', name: '雷霆',     q: 2, desc: '命中 25% 落雷（20伤）',             fx: { thunderChance: 0.25, thunderDmg: 20 } },
    { id: 'c39', name: '毒爆',     q: 2, desc: '中毒敌人死亡爆毒（15伤）',          fx: { poisonDps: 4, poisonDur: 3, poisonExplode: 15 } },
    { id: 'c40', name: '时缓跃迁', q: 2, desc: '闪避时周围敌人减速（2.5s）',        fx: { dashSlow: 1 } },
    { id: 'c41', name: '自动炮台', q: 2, desc: '每 0.9 秒自动射击最近敌人',         fx: { autoShot: 0.9 } },
    { id: 'c42', name: '磁暴',     q: 2, desc: '周身静电场（8/秒）',                fx: { aura: 8 } },
    // 传说 8
    { id: 'c43', name: '毁灭弹',   q: 3, desc: '子弹命中爆炸（20范围伤）',          fx: { hitExplode: 20 } },
    { id: 'c44', name: '玻璃大炮', q: 3, desc: '伤害 +60%、最大生命 -20',           fx: { dmg: 0.6, hp: -20 } },
    { id: 'c45', name: '无限分裂', q: 3, desc: '命中分裂 3 颗；子弹可弹墙 1 次',    fx: { split: 3, bounce: 1 } },
    { id: 'c46', name: '弹幕风暴', q: 3, desc: '射速 +60%、散布 +50%',              fx: { fireRate: 0.6, spread: 0.5 } },
    { id: 'c47', name: '领域展开', q: 3, desc: '静电场 15/秒并减速 30%',            fx: { aura: 15, auraSlow: 0.3 } },
    { id: 'c48', name: '不死',     q: 3, desc: '每局可复活一次（50% 生命）',        fx: { revive: true } },
    { id: 'c49', name: '巨神化',   q: 3, desc: '体型 +60%、伤害 +40%、生命 +30',    fx: { scale: 0.6, dmg: 0.4, hp: 30 } },
    { id: 'c50', name: '时之沙',   q: 3, desc: '闪避冷却 -40%、距离 +40%、无敌 +0.2s', fx: { dashCd: -0.4, dashDist: 0.4, dashIFrame: 0.2 } },
    // 无武器流派
    { id: 'c51', name: '铁拳',     q: 1, desc: '空手伤害 +30%',                     fx: { unarmedDmg: 0.3 } },
    { id: 'c52', name: '拳脚宗师', q: 2, desc: '空手攻速 +40%、伤害 +50%',           fx: { unarmedRate: 0.4, unarmedDmg: 0.5 } },
    { id: 'c53', name: '气劲',     q: 2, desc: '空手命中释放冲击波（60范围·60%伤害）', fx: { unarmedShock: 0.6 } },
    { id: 'c54', name: '无武器大师', q: 3, desc: '每空武器槽 +25% 全局伤害',           fx: { emptySlotDmg: 0.25 } },
    { id: 'c55', name: '疾风步',   q: 0, desc: '空手时移速 +15%',                   fx: { unarmedMove: 0.15 } },
  ],
  weaponDrop: 0.08,   // 敌人掉武器概率（与附魔石/治疗互斥；每房间最多 1 把）
  stoneDrop: 0.06,    // 敌人掉附魔石概率
  weapons: {
    pistol:  { name: '手枪',   interval: 0.13, speed: 760, dmg: 11, spread: 0.05, r: 4 },
    smg:     { name: '冲锋枪', interval: 0.07, speed: 820, dmg: 6,  spread: 0.05, r: 3 },
    shotgun: { name: '散弹枪', interval: 0.7,  speed: 700, dmg: 14, spread: 0.05, r: 4, pellets: 5 },
    sniper:  { name: '狙击枪', interval: 1.1,  speed: 1400, dmg: 58, spread: 0.01, r: 3, pierce: 2, charge: true, chargeTime: 0.9 },
    staff:   { name: '法杖',   interval: 0.4,  speed: 480, dmg: 22, spread: 0.02, r: 6, homing: true, charge: true, chargeTime: 0.3 },
    grenade: { name: '榴弹枪', interval: 0.9,  speed: 600, dmg: 30, spread: 0.02, r: 5, explode: 25, charge: true, chargeTime: 1.0 },
    hammer:  { name: '锤',     melee: true, cd: 0.55, range: 80, arc: 1.9, dmg: 34, charge: true, chargeTime: 0.5 },
    blade:   { name: '短刀',   melee: true, cd: 0.28, range: 55, arc: 1.4, dmg: 18, charge: true, chargeTime: 0.25 },
    sword:   { name: '长剑',   melee: true, cd: 0.45, range: 95, arc: 2.4, dmg: 22 },
    nailgun: { name: '钉枪',   interval: 0.09, speed: 900, dmg: 5, spread: 0.06, r: 2, pierce: 1 },
    crossbow:{ name: '十字弩', interval: 0.8,  speed: 1100, dmg: 40, spread: 0.01, r: 3, pierce: 2 },
    fireAxe: { name: '烈焰战斧', melee: true, cd: 0.6, range: 85, arc: 2.2, dmg: 26, charge: true, chargeTime: 0.5 },
    bow:     { name: '蓄能长弓', interval: 0.9, speed: 1000, dmg: 30, spread: 0.01, r: 3, pierce: 1, charge: true, chargeTime: 0.9 },
    railgun: { name: '电磁炮', interval: 1.5, speed: 2400, dmg: 70, spread: 0.005, r: 6, pierce: 99, charge: true, chargeTime: 1.0 },
    ram:     { name: '撞击盾', melee: true, cd: 0.5, range: 60, arc: 2.0, dmg: 22, special: 'ram' },
    mine:    { name: '地雷匣', interval: 0.7, special: 'mine', dmg: 40 },
    gust:    { name: '风压炮', interval: 0.8, special: 'gust', dmg: 14 },
    boomerang:{ name: '回旋刃', interval: 0.55, speed: 800, dmg: 24, spread: 0.01, r: 7, pierce: 99, boomerang: true },
    grapple: { name: '钩索枪', interval: 0.9, special: 'grapple', dmg: 22 },
  },
  enchantTiers: [
    { name: '普通', color: '#c9cdf2', affixes: 1, uniques: 0 },
    { name: '稀有', color: '#6fb6ff', affixes: 2, uniques: 0 },
    { name: '史诗', color: '#b580ff', affixes: 3, uniques: 0 },
    { name: '传说', color: '#ffb347', affixes: 3, uniques: 1 },
    { name: '超神', color: '#ff6ad5', affixes: 4, uniques: 2 },
  ],
  enchantAffixes: [
    { id: 'thunder', word: '雷纹', fx: { thunderChance: 0.12, thunderDmg: 10 } },
    { id: 'fire', word: '炎心', fx: { burnDps: 4, burnDur: 2 } },
    { id: 'frost', word: '霜华', fx: { slowF: 0.3, slowHit: true } },
    { id: 'chain', word: '回响', fx: { chain: 1 } },
    { id: 'split', word: '裂变', fx: { split: 1 } },
    { id: 'pierce', word: '穿魂', fx: { pierce: 1 } },
    { id: 'ricochet', word: '弹返', fx: { ricochet: 1 } },
    { id: 'leech', word: '噬血', fx: { leech: 0.04 } },
    { id: 'boom', word: '爆裂', fx: { hitExplode: 8 } },
    { id: 'rapid', word: '疾影', fx: { fireRate: 0.08 } },
    { id: 'might', word: '巨力', fx: { dmg: 0.08 } },
    { id: 'feet', word: '风足', fx: { move: 0.06 } },
  ],
  enchantUniques: [
    { name: '雷罚', fx: { thunderChance: 0.2, thunderDmg: 18 } },
    { name: '焚身', fx: { burnDps: 10, burnDur: 2.5 } },
    { name: '裂空', fx: { split: 2 } },
    { name: '连弹', fx: { ricochet: 2 } },
    { name: '贯星', fx: { pierce: 2 } },
    { name: '爆裂', fx: { hitExplode: 18 } },
    { name: '噬魂', fx: { leech: 0.08 } },
    { name: '霜咬', fx: { slowF: 0.45, slowHit: true } },
    { name: '链狱', fx: { chain: 2 } },
    { name: '齐射', fx: { shots: 1 } },
  ],
  ultNames: { pistol: '连珠', smg: '弹幕风暴', shotgun: '霰爆', sniper: '穿星', staff: '星陨', grenade: '赤焰洗礼', hammer: '震地', blade: '千刃', sword: '剑气', nailgun: '钉雨', crossbow: '穿云', fireAxe: '烈焰旋风', bow: '贯日', railgun: '电磁炮击', ram: '盾冲', mine: '连雷阵', gust: '飓风', boomerang: '回旋刃舞', grapple: '钩索' },
  ultDesc: {
    pistol: '向四周射出 8 发追踪弹（每发 20 伤）',
    smg: '环形扫射 30 发弹幕（每发 9 伤）',
    shotgun: '前方扇形 20 发霰弹（每发 14 伤）',
    sniper: '一条穿透光束（95 伤，穿透一切）',
    staff: '对至多 5 个敌人降下星陨（36 伤/发）',
    grenade: '周围随机 5 次爆炸（每次 30 伤）',
    hammer: '170 范围震地（45 伤）并击退敌人',
    blade: '对 150 范围内敌人连斩 5 次（每次 12 伤）',
    unarmed: '拳气爆发：自身 130 范围冲击（30 伤）',
    ram: '盾冲：180 范围冲击（45 伤）并击退',
    mine: '连雷阵：180 范围连环爆炸（45 伤）',
    gust: '飓风：吹退四周敌人并造成 45 伤害',
    boomerang: '回旋刃舞：扇形 24 把飞刃（每把 15 伤，穿透）',
    grapple: '钩索：把附近敌人拉到一起并爆破（45 伤）',
    sword: '剑气横扫：160 范围横扫（45 伤）',
    nailgun: '钉雨：四散 24 发钢钉（每发 8 伤）',
    crossbow: '穿云：射出 3 支穿透弩箭（每支 26 伤）',
    fireAxe: '烈焰旋风：130 范围旋斩 3 次 + 全体灼烧',
    bow: '贯日：蓄满一箭贯穿全场（120 伤）',
    railgun: '电磁炮击：贯穿全场的电磁弹（130 伤）+ 感电',
  },
  ultElDesc: { thunder: '雷链：触电 2.5s + 2 次连锁', fire: '焚焰：3.5s 灼烧', chain: '回响：3 次随机弹射', frost: '霜结：2s 减速 70%', water: '水：2s 减速 35%' },
  ultElNames: { thunder: '雷链', fire: '焚焰', chain: '回响', frost: '霜结' },
  ultEnh: {
    bruiser: [
      { id: 'bsplit', name: '裂空', desc: '大招额外分裂出 2 个次级冲击波' },
      { id: 'breturn', name: '回旋', desc: '大招回旋再来一次（50% 伤害）' },
      { id: 'brange', name: '崩山', desc: '大招伤害与范围 +30%' },
      { id: 'bzone', name: '余震', desc: '大招后 220 范围灼烧 3s（8/秒）' },
      { id: 'bshield', name: '铁壁', desc: '释放大招瞬间获得 1.2s 无敌' },
      { id: 'bleech', name: '嗜血', desc: '大招回复 20% 最大生命' },
      { id: 'bvortex', name: '吸涡', desc: '大招把 200px 内敌人拉向中心' },
      { id: 'bexec', name: '处决', desc: '对生命<30% 的敌人追加一次 60 范围小爆炸' },
      { id: 'bhaste', name: '连携', desc: '大招后 3s 内攻速 +30%' },
      { id: 'bstun', name: '震击', desc: '大招使 260 范围敌人减速 40% / 2s' },
    ],
    finesse: [
      { id: 'fpierce', name: '贯穿', desc: '大招子弹穿透所有目标（仅子弹类大招）' },
      { id: 'fsplit', name: '分裂', desc: '大招分叉出 2 支' },
      { id: 'freturn', name: '回旋', desc: '大招弹道回转再打一次' },
      { id: 'fhoming', name: '追踪', desc: '大招子弹自动追踪（仅子弹类大招）' },
      { id: 'fricochet', name: '弹射', desc: '大招子弹命中后再弹射 3 次' },
      { id: 'fslow', name: '冰缓', desc: '大招命中减速 40% / 2s' },
      { id: 'fvolley', name: '齐射', desc: '大招子弹数量 +50%' },
      { id: 'faim', name: '狙心', desc: '大招全部伤害 +40%' },
      { id: 'ftimestop', name: '时停', desc: '大招期间敌人减速 50% / 2s' },
      { id: 'fwide', name: '广域', desc: '大招射程/范围 +35%' },
    ],
  },
  unarmed: { cd: 0.16, range: 45, arc: 1.7, dmg: 8, kickEvery: 3, kickDmg: 14, charge: true, chargeTime: 0.3 },
  stones: {
    thunder: { name: '雷电', color: '#8fe8ff' },
    fire:    { name: '火焰', color: '#ff9a5e' },
    chain:   { name: '连锁', color: '#7cf2c8' },
    frost:   { name: '冰霜', color: '#a8c8ff' },
    water:   { name: '水', color: '#6fd3ff' },
  },
  stoneRar: [
    { name: '普通', color: '#c9cdf2' }, { name: '稀有', color: '#6fb6ff' },
    { name: '史诗', color: '#b580ff' }, { name: '传说', color: '#ffb347' },
    { name: '超神', color: '#ff6ad5' },
  ],
  combos: [
    { a: 'fire', b: 'water', id: 'obsidian', name: '黑曜', color: '#9a7bff' },
    { a: 'thunder', b: 'fire', id: 'plasma', name: '等离子', color: '#ff9c6a' },
    { a: 'thunder', b: 'water', id: 'shocked', name: '感电', color: '#8fe8ff' },
    { a: 'thunder', b: 'frost', id: 'supercon', name: '超导', color: '#b8e0ff' },
    { a: 'thunder', b: 'chain', id: 'magstorm', name: '磁暴', color: '#c9f0ff' },
    { a: 'fire', b: 'chain', id: 'molten', name: '熔链', color: '#ffb05a' },
    { a: 'fire', b: 'frost', id: 'steam', name: '蒸汽', color: '#dfe8ff' },
    { a: 'chain', b: 'frost', id: 'crystal', name: '晶链', color: '#a8e8ff' },
    { a: 'chain', b: 'water', id: 'vortex', name: '漩涡', color: '#7ce8d0' },
    { a: 'frost', b: 'water', id: 'glacier', name: '极寒', color: '#c8f0ff' },
  ],
  affixes: [
    // 负面（敌人变强）
    { id: 'af1', name: '狂怒', good: false, desc: '敌人移速 +30%', fx: { spdMul: 1.3 } },
    { id: 'af2', name: '钢皮', good: false, desc: '敌人生命 +40%', fx: { hpMul: 1.4 } },
    { id: 'af3', name: '暴虐', good: false, desc: '敌人伤害 +40%', fx: { dmgMul: 1.4 } },
    { id: 'af4', name: '巨化', good: false, desc: '敌人体型 +25%', fx: { hpMul: 1.15, dmgMul: 1.15, sizeMul: 1.25 } },
    { id: 'af5', name: '速射', good: false, desc: '远程敌人开火更快', fx: { fireCdMul: 0.6 } },
    // 正面（对玩家有利）
    { id: 'af6', name: '脆化', good: true, desc: '敌人生命 -30%', fx: { hpMul: 0.7 } },
    { id: 'af7', name: '慷慨', good: true, desc: '掉落率 +100%', fx: { dropMul: 2 } },
    { id: 'af8', name: '迟缓', good: true, desc: '敌人移速 -30%', fx: { spdMul: 0.7 } },
    { id: 'af9', name: '易伤', good: true, desc: '敌人受到伤害 +25%', fx: { takeDmgMul: 1.25 } },
    { id: 'af10', name: '失准', good: true, desc: '远程敌人开火更慢', fx: { fireCdMul: 1.6 } },
  ],
  elite: { r: 22, hp: 320, speed: 115, dmg: 15, color: '#ff6b5e', name: '重装精英' },
  boss:  { r: 24, hp: 800, speed: 130, dmg: 12, color: '#7cf2c8', name: '投影·你', fireCd: 0.85, bulletSpeed: 340, dashCd: 4 },
  talents: [
    // 分支 A · 火力线
    { id: 'a1', name: '强化弹', branch: 0, layer: 1, desc: '伤害 +8%', fx: { dmg: 0.08 } },
    { id: 'a2', name: '疾射', branch: 0, layer: 2, desc: '射速 +8%', fx: { fireRate: 0.08 } },
    { id: 'a3', name: '穿甲', branch: 0, layer: 3, desc: '子弹穿透 +1', fx: { pierce: 1 } },
    { id: 'a4', name: '双发', branch: 0, layer: 4, desc: '每次射击 +1 发', fx: { shots: 1 } },
    { id: 'a5', name: '重锤', branch: 0, layer: 5, desc: '近战伤害 +15%', fx: { meleeDmg: 0.15 } },
    { id: 'a6', name: '迅捷弹', branch: 0, layer: 6, desc: '弹速 +12%', fx: { bulletSpeed: 0.12 } },
    { id: 'a7', name: '分裂', branch: 0, layer: 7, desc: '命中分裂 2 颗', fx: { split: 2 } },
    { id: 'a8', name: '弹射', branch: 0, layer: 8, desc: '子弹弹射 1 次', fx: { ricochet: 1 } },
    { id: 'a9', name: '毁灭弹', branch: 0, layer: 9, desc: '命中爆炸（15 范围伤）', fx: { hitExplode: 15 } },
    { id: 'a10', name: '处刑者', branch: 0, layer: 10, desc: '每局首个 Boss 生命上限减半', special: 'firstBossExecute' },
    // 分支 B · 生存线
    { id: 'b1', name: '铁壁', branch: 1, layer: 1, desc: '最大生命 +15', fx: { hp: 15 } },
    { id: 'b2', name: '处决回血', branch: 1, layer: 2, desc: '击杀恢复 2 生命', fx: { killHeal: 2 } },
    { id: 'b3', name: '汲血', branch: 1, layer: 3, desc: '伤害 4% 转生命', fx: { leech: 0.04 } },
    { id: 'b4', name: '轻盈', branch: 1, layer: 4, desc: '闪避冷却 -8%', fx: { dashCd: -0.08 } },
    { id: 'b5', name: '神速', branch: 1, layer: 5, desc: '移速 +8%', fx: { move: 0.08 } },
    { id: 'b6', name: '磁力靴', branch: 1, layer: 6, desc: '拾取范围 +50', fx: { magnet: 50 } },
    { id: 'b7', name: '再生', branch: 1, layer: 7, desc: '每秒恢复 1 生命', fx: { regen: 1 } },
    { id: 'b8', name: '荆棘', branch: 1, layer: 8, desc: '受近战攻击反弹 10 伤害', fx: { thorns: 10 } },
    { id: 'b9', name: '钢躯', branch: 1, layer: 9, desc: '受到伤害 -15%', fx: { dr: 0.15 } },
    { id: 'b10', name: '不死之身', branch: 1, layer: 10, desc: '每局可免疫一次死亡（满血复活）', special: 'deathImmune' },
    // 分支 C · 机制线
    { id: 'c1', name: '汲能', branch: 2, layer: 1, desc: '能量获取 +30%', fx: { energyGain: 0.3 } },
    { id: 'c2', name: '幸运', branch: 2, layer: 2, desc: '掉落率 +50%', fx: { dropRate: 0.5 } },
    { id: 'c3', name: '开局聚变', branch: 2, layer: 3, desc: '每局开局获得 1 个随机汇能聚变', special: 'gift', val: 1 },
    { id: 'c4', name: '时之沙', branch: 2, layer: 4, desc: '闪避无敌 +0.08s', fx: { dashIFrame: 0.08 } },
    { id: 'c5', name: '静电链', branch: 2, layer: 5, desc: '命中连锁闪电（8伤）', fx: { chain: 8 } },
    { id: 'c6', name: '灼热', branch: 2, layer: 6, desc: '命中点燃（2/秒×1.5s）', fx: { burnDps: 2, burnDur: 1.5 } },
    { id: 'c7', name: '冰霜', branch: 2, layer: 7, desc: '命中减速 35%', fx: { slowHit: 1, slowF: 0.35 } },
    { id: 'c8', name: '静电场', branch: 2, layer: 8, desc: '周身静电场（5/秒）', fx: { aura: 5 } },
    { id: 'c9', name: '自动炮台', branch: 2, layer: 9, desc: '每 1.2 秒自动射击最近敌人', fx: { autoShot: 1.2 } },
    { id: 'c10', name: '聚变大师', branch: 2, layer: 10, desc: '每局祭坛首次刷新免费', special: 'altarFreeRefresh' },
  ],
  levelRarity: [0.6, 0.25, 0.12, 0.03],   // 普通/稀有/史诗/传说
  levelMult: [1, 1.6, 2.4, 3.5],
  levelStats: [
    { id: 'dmg',         name: '伤害',     base: 0.08, flat: false },
    { id: 'fireRate',    name: '射速',     base: 0.08, flat: false },
    { id: 'meleeDmg',    name: '近战伤害', base: 0.12, flat: false },
    { id: 'move',        name: '移速',     base: 0.06, flat: false },
    { id: 'bulletSpeed', name: '弹速',     base: 0.10, flat: false },
    { id: 'dashCd',      name: '闪避冷却', base: -0.08, flat: false },
    { id: 'maxHp',       name: '生命上限', base: 12,  flat: true },
  ],
  xpBase: 40, xpGrowth: 20,
  xpReward: { chaser: 10, shooter: 14, mage: 20, add: 6, elite: 60, boss: 200 },
  endless: {
    waveMobBase: 2, waveMobStep: 1.5, hpStep: 0.25, spdStep: 0.03, dmgStep: 0.1,
    eliteEvery: 5, bossEvery: 10, altarEvery: 4,
  },
};

/* ---------- 工具 ---------- */
function hash2(i, j) {
  let h = (i * 374761393 + j * 668265263) >>> 0;
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
// 圆角矩形路径（2D 模型 / 贴图用）
function rrPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
const TAU = Math.PI * 2;

/* ---------- 主游戏 ---------- */
class Game {
  constructor(canvas) {
    this.cv = canvas;
    this.CFG = CFG;
    this.audio = null;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.audio = new AC(); } catch (e) { this.audio = null; }
    this.ctx = canvas.getContext('2d');
    this.state = 'title';          // title | playing | clear | transition | victory | gameover
    this.touch = { moveVec: { x: 0, y: 0 }, aimVec: { x: 1, y: 0 }, aiming: false, moveId: null, aimId: null, moveOx: 0, moveOy: 0, aimOx: 0, aimOy: 0 };
    this.touchActive = false;
    this.roomIdx = 0;
    this.kills = 0;
    this.time = 0;
    this.fade = 0;                 // 过渡遮罩 0=无
    this.fadeMode = 'in';
    this.clearBanner = 0;
    this.mouse = { x: 640, y: 360, down: false };
    this.keys = new Set();
    this.setupEvents();
    this.reset();
    this.state = 'title';       // 初始停在标题界面，等点击开始
    this.endless = false;       // 无尽模式开关（标题界面切换）
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setupEvents() {
    const cv = this.cv;
    // 画布自适应窗口：整体缩放，避免小窗口裁掉画面边缘（主角出生在左侧）
    const fit = () => {
      const wrap = document.getElementById('wrap');
      const scale = Math.min(window.innerWidth / CFG.W, window.innerHeight / CFG.H);
      wrap.style.transform = `scale(${scale})`;
    };
    window.addEventListener('resize', fit);
    fit();
    // 全局错误提示（原型阶段方便报错）
    window.addEventListener('error', e => {
      const el = document.getElementById('info');
      if (el) el.textContent = '脚本错误：' + (e.message || '未知');
    });
    cv.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (CFG.W / r.width);
      this.mouse.y = (e.clientY - r.top) * (CFG.H / r.height);
    });
    cv.addEventListener('mousedown', e => { if (e.button === 0) this.mouse.down = true; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    // 触控（Pointer Events，兼容 iOS Safari）：左半屏=移动摇杆，右半屏=瞄准摇杆（自动开火）
    cv.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      this.touchActive = true;
      const r = cv.getBoundingClientRect();
      const lx = (e.clientX - r.left) / r.width;
      const ly = (e.clientY - r.top) / r.height;
      if (lx < 0.38 && this.touch.moveId === null) {
        this.touch.moveId = e.pointerId;
        this.touch.moveOx = lx * CFG.W;
        this.touch.moveOy = ly * CFG.H;
        this.touch.moveVec = { x: 0, y: 0 };
      } else if (lx > 0.62 && this.touch.aimId === null) {
        this.touch.aimId = e.pointerId;
        this.touch.aimOx = lx * CFG.W;
        this.touch.aimOy = ly * CFG.H;
        this.touch.aimVec = { x: 1, y: 0 };
        this.touch.aiming = true;
      }
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType !== 'touch') return;
      const r = cv.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * CFG.W;
      const y = (e.clientY - r.top) / r.height * CFG.H;
      if (e.pointerId === this.touch.moveId) {
        let dx = (x - this.touch.moveOx) / 60, dy = (y - this.touch.moveOy) / 60;
        const l = Math.hypot(dx, dy);
        if (l > 1) { dx /= l; dy /= l; }
        this.touch.moveVec = { x: dx, y: dy };
      } else if (e.pointerId === this.touch.aimId) {
        let dx = (x - this.touch.aimOx) / 60, dy = (y - this.touch.aimOy) / 60;
        const l = Math.hypot(dx, dy);
        if (l > 1) { dx /= l; dy /= l; }
        if (l < 0.12) { dx = 1; dy = 0; }
        this.touch.aimVec = { x: dx, y: dy };
      }
    });
    const releaseTouch = e => {
      if (e.pointerId === this.touch.moveId) {
        this.touch.moveId = null;
        this.touch.moveVec = { x: 0, y: 0 };
      }
      if (e.pointerId === this.touch.aimId) {
        this.touch.aimId = null;
        this.touch.aiming = false;
      }
    };
    cv.addEventListener('pointerup', releaseTouch);
    cv.addEventListener('pointercancel', releaseTouch);
    window.addEventListener('keydown', e => {
      this.keys.add(e.code);
      if (e.code === 'Space') { e.preventDefault(); this.tryDash(); }
      if (e.code === 'KeyE') this.tryInteract();
      if (e.code === 'KeyQ') this.swapWeapon();
    if (e.code === 'KeyH') this.toast(this.ultDescText());
      if (e.code === 'KeyG') this.dropWeapon();
      if (e.code === 'KeyF') this.castUlt();
      if (e.code === 'KeyP') this.togglePause();
      if (e.code === 'Escape') {
        this.closeAltar();
        if (this.state === 'choice') this.chooseContinue();
      }
      if ((this.state === 'gameover' || this.state === 'victory') && e.code === 'KeyR') this.reset();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    document.getElementById('startBtn').addEventListener('click', () => {
      if (this.state === 'title') { this.menuPick = true; return; }
      if (this.state === 'gameover' || this.state === 'victory') this.reset();
    });
    document.getElementById('modeBack').addEventListener('click', () => { this.menuPick = false; });
    // 共鸣祭坛面板
    const panel = document.getElementById('altarPanel');
    if (panel) {
      panel.querySelectorAll('.card').forEach(card => {
        const i = Number(card.dataset.i);
        card.querySelector('.pick').addEventListener('click', () => this.chooseConverge(i));
      });
      document.getElementById('refreshBtn').addEventListener('click', () => this.refreshConverges());
      document.getElementById('leaveBtn').addEventListener('click', () => this.closeAltar());
    }
    // 天赋树面板
    const tpanel = document.getElementById('talentPanel');
    if (tpanel) {
      document.getElementById('talentBtn').addEventListener('click', () => this.openTalent());
      document.getElementById('talentClose').addEventListener('click', () => this.closeTalent());
      tpanel.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('.up') : null;
        if (btn && btn.dataset && btn.dataset.id) this.buyTalent(btn.dataset.id);
      });
    }
    // 升级面板
    const lpanel = document.getElementById('levelPanel');
    if (lpanel) {
      lpanel.querySelectorAll('.card').forEach(card => {
        const i = Number(card.dataset.i);
        card.querySelector('.pick').addEventListener('click', () => this.chooseLevel(i));
      });
    }
    // 暂停与主菜单
    document.getElementById('resumeBtn').addEventListener('click', () => this.togglePause());
    document.getElementById('pauseMenuBtn').addEventListener('click', () => this.toMenu());
    document.getElementById('menuBtn').addEventListener('click', () => this.toMenu());
    // 撤离点选择
    document.getElementById('continueBtn').addEventListener('click', () => this.chooseContinue());
    document.getElementById('extractBtn').addEventListener('click', () => this.chooseExtract());
    // 模式选择（开始游戏 → 选择普通/无尽）
    document.getElementById('modeNormal').addEventListener('click', () => { this.endless = false; this.menuPick = false; this.reset(); });
    document.getElementById('modeEndless').addEventListener('click', () => { this.endless = true; this.menuPick = false; this.reset(); });
    // 调试控制台
    document.getElementById('cEnergy').addEventListener('click', () => this.consoleEnergy());
    document.getElementById('cConverge').addEventListener('click', () => this.consoleConverge());
    document.getElementById('cAltar').addEventListener('click', () => this.openAltar());
    document.getElementById('cStability').addEventListener('click', () => this.consoleStability());
    document.getElementById('cLevel').addEventListener('click', () => this.consoleLevel());
    // 触控按钮
    document.getElementById('btnDash').addEventListener('click', () => this.tryDash());
    document.getElementById('btnSwap').addEventListener('click', () => this.swapWeapon());
    document.getElementById('btnInteract').addEventListener('click', () => this.tryInteract());
    document.getElementById('btnPause').addEventListener('click', () => this.togglePause());
    document.getElementById('btnDrop').addEventListener('click', () => this.dropWeapon());
    document.getElementById('btnUlt').addEventListener('click', () => this.castUlt());
    // 大招强化面板
    const ulp = document.getElementById('ultPanel');
    if (ulp) {
      ulp.querySelectorAll('.card').forEach(card => {
        const i = Number(card.dataset.i);
        card.querySelector('.pick').addEventListener('click', () => this.chooseUltEnh(i));
      });
      document.getElementById('ultSkip').addEventListener('click', () => this.skipUltChoice());
    }
    // 房间选择
    const rcp = document.getElementById('roomChoicePanel');
    if (rcp) {
      rcp.querySelectorAll('.card').forEach(card => {
        const i = Number(card.dataset.i);
        card.querySelector('.pick').addEventListener('click', () => this.chooseRoomOption(i));
      });
    }
    // 重铸房
    const rfp = document.getElementById('reforgePanel');
    if (rfp) {
      document.getElementById('reforgeClose').addEventListener('click', () => this.closeReforge());
      rfp.addEventListener('click', (ev) => {
        const b = ev.target && ev.target.closest ? ev.target.closest('.rf-btn') : null;
        if (b && b.dataset && b.dataset.id) this.reforgeEnh(b.dataset.id);
      });
    }
    // 武器替换面板
    const wpn = document.getElementById('weaponPanel');
    if (wpn) {
      wpn.querySelectorAll('.card').forEach(card => {
        const i = Number(card.dataset.i);
        card.querySelector('.pick').addEventListener('click', () => this.chooseWeaponSlot(i));
      });
    }
    // 敌人词条面板
    const ap = document.getElementById('affixPanel');
    if (ap) {
      ap.querySelectorAll('.card').forEach(card => {
        const i = Number(card.dataset.i);
        card.querySelector('.pick').addEventListener('click', () => this.chooseAffix(i));
      });
      document.getElementById('affixSkip').addEventListener('click', () => this.skipAffix());
    }
    // 商店面板
    const sp = document.getElementById('shopPanel');
    if (sp) {
      sp.querySelectorAll('.card').forEach(card => {
        const i = Number(card.dataset.i);
        card.querySelector('.pick').addEventListener('click', () => this.buyShop(i));
      });
      document.getElementById('shopClose').addEventListener('click', () => this.closeShop());
    }
  }

  reset() {
    this.roomIdx = 0;
    this.kills = 0;
    this.runStability = 0;
    this.victoryType = 'clear';
    const save = this.loadSave();
    this.metaLevel = Math.max(1, Math.floor(save.level || 1));
    this.metaXp = save.xp || 0;
    this.menuPick = false;
    const t = save.talents || {};
    this.talentFx = {};
    this.talentGift = 0;
    this.deathImmuneUsed = false;
    this.bossExecUsed = false;
    this.freeRefreshUsed = false;
    for (const def of CFG.talents) {
      if (!t[def.id]) continue;
      if (def.special === 'gift') { this.talentGift += (def.val || 1); continue; }
      if (def.special === 'firstBossExecute') { this.talentFx.firstBossExecute = true; continue; }
      if (def.special === 'deathImmune') { this.talentFx.deathImmune = true; continue; }
      if (def.special === 'altarFreeRefresh') { this.talentFx.altarFreeRefresh = true; continue; }
      const f = def.fx;
      for (const k in f) this.talentFx[k] = (this.talentFx[k] || 0) + f[k];
    }
    this.level = 1; this.xp = 0; this.pendingLevels = 0;
    this.levelStats = { dmg: 0, fireRate: 0, meleeDmg: 0, move: 0, bulletSpeed: 0, dashCd: 0, maxHp: 0 };
    this.endlessWave = 0;
    this.nextIsEndless = false;
    this.pendingWeapons = [];
    this.pendingStones = [];
    this.weaponDropThisRoom = 0;
    this.healDropThisRoom = 0;
    this.roomFx = null;
    this.roomAffixName = null;
    this.affixOptions = [];
    this.lastBattleTime = null;
    this.revived = false;
    this.autoT = 0;
    this.touch.aiming = false;
    this.touch.moveVec = { x: 0, y: 0 };
    this.touch.moveId = null;
    this.touch.aimId = null;
    this.player = {
      x: 100, y: CFG.roomH / 2, r: CFG.player.r, hp: CFG.player.hp, maxHp: CFG.player.hp,
      fireT: 0, dashT: 0, dashCd: 0, iframe: 0, face: 0, spawnT: 2,
      energy: 0, converges: [], weapon: 'pistol', weapons: ['pistol'],
      stones: {}, enchant: null, meleeCd: 0, scale: 1,
    };
    if (this.metaLevel > 1) { this.player.maxHp += (this.metaLevel - 1); this.player.hp = this.player.maxHp; }
    this.bullets = [];
    this.ebullets = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.meleeFx = [];
    this.floaters = [];
    this.shake = 0;
    this.mines = [];
    this.camX = 0; this.camY = 0;
    this.roomTimer = 0; this.corruption = 0; this.timerActive = false; this.roomCleared = false;
    this.waveIndex = 0; this.totalWaves = 0; this.waveT = 0; this.wavePlan = [];
    this.wavePending = null;
    this.ultCharge = 0; this.ultReady = false; this.ultStyle = null; this.ultEnh = {}; this.ultOptions = []; this.ultEcho = null; this.killDists = []; this.ultCasting = false;
    this.enchanterLeft = 2; this.enchanterPity = 0; this.enchanterQueued = false; this.enchantDropped = false;
    this.terrain = { walls: [], covers: [], bushes: [], pits: [], spikes: [] };
    this.runeProgress = 0; this.sealSolved = false; this.secretDoor = null;
    this.hidden = false; this.inBush = false; this.revealT = 0;
    this.roomState = 'fight';     // fight | clear
    this.state = 'playing';
    this.fade = 1; this.fadeMode = 'in';
    this.frenzyT = 0;
    this.toastT = 0; this.toastMsg = '';
    this.streak = 0; this.streakT = 0; this.barkT = 0; this.barkMsg = '';
    this.altar = null; this.altarOptions = [];
    const panel = document.getElementById('altarPanel');
    if (panel) panel.style.display = 'none';
    const tpanel = document.getElementById('talentPanel');
    if (tpanel) tpanel.style.display = 'none';
    for (const id of ['levelPanel', 'pausePanel', 'extractPanel', 'affixPanel', 'shopPanel', 'ultPanel', 'weaponPanel', 'reforgePanel']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
    for (let i = 0; i < this.talentGift; i++) this.player.converges.push(this.rollConverge());
    this.spawnRoom(false);
    this.bark('三世界线重叠 · 你是平行世界的来客 — 击败「投影·你」');
  }

  toTitle() { this.state = 'title'; }

  /* ---------- 房间生成 ---------- */
  spawnRoom(withAffix) {
    this.enemies = [];
    this.ebullets = [];
    this.pickups = [];
    this.roomState = 'fight';
    const def = CFG.rooms[this.roomIdx];
    const bigRoom = [1, 3, 6].includes(this.roomIdx);
    CFG.roomW = bigRoom ? 2400 : 1200;
    CFG.roomH = bigRoom ? 1360 : 680;
    CFG.door.x = CFG.roomW - 10;
    this.roomBig = bigRoom;
    this.camX = 0; this.camY = 0;
    this.roomBg = (def.boss || def.altar) ? 'bg_zone2' : 'bg_zone1';
    this.player.x = 100; this.player.y = CFG.roomH / 2;
    this.chest = null;
    this.shop = null;
    this.reforge = null;
    this.hazards = [];
    this.mines = [];
    this.pendingWeapons = [];
    this.weaponDropThisRoom = 0;
    this.healDropThisRoom = 0;
    this.altar = null;
    this.revealT = 0; this.hidden = false; this.inBush = false;
    this.roomTimer = 0; this.corruption = 0; this.timerActive = false; this.roomCleared = false;
    this.waveIndex = 0; this.totalWaves = 0; this.waveT = 0; this.wavePlan = []; this.wavePending = null;
    this.runeProgress = 0; this.sealSolved = false; this.secretDoor = null;
    this.genTerrain(def);
    if (def.altar) {
      this.altar = { x: CFG.roomW / 2, y: CFG.roomH / 2 };
      this.roomState = 'clear';
      return;
    }
    if (def.elite) {
      this.enemies.push(this.makeElite());
      this.enemies.push(this.makeEnemy('chaser', CFG.roomW * 0.4, CFG.roomH * 0.3, null));
      this.enemies.push(this.makeEnemy('chaser', CFG.roomW * 0.4, CFG.roomH * 0.7, null));
      this.totalWaves = 1; this.waveIndex = 1; this.timerActive = true;
      return;
    }
    if (def.boss) {
      const b = this.makeBoss();
      if (this.talentFx.firstBossExecute && !this.bossExecUsed) {
        this.bossExecUsed = true;
        b.hp = Math.ceil(b.hp / 2);
        b.maxHp = Math.ceil(b.maxHp / 2);
        this.toast('处刑者：首个 Boss 生命减半！');
      }
      this.enemies.push(b);
      this.totalWaves = 1; this.waveIndex = 1; this.timerActive = true;
      return;
    }
    if (def.treasure) {
      this.chest = { x: CFG.roomW / 2, y: CFG.roomH / 2, opened: false };
      this.roomState = 'clear';
      return;
    }
    if (def.shop) {
      this.shop = { x: CFG.roomW / 2, y: CFG.roomH / 2 };
      this.shopOffers = this.rollShopOffers();
      this.roomState = 'clear';
      return;
    }
    if (def.reforge) {
      this.reforge = { x: CFG.roomW / 2, y: CFG.roomH / 2 };
      this.roomState = 'clear';
      this.openReforge();
      return;
    }
    if (def.hazard) {
      this.hazards = [
        { x: CFG.roomW * 0.35, y: CFG.roomH * 0.3, r: 55 },
        { x: CFG.roomW * 0.6, y: CFG.roomH * 0.65, r: 55 },
        { x: CFG.roomW * 0.75, y: CFG.roomH * 0.25, r: 50 },
      ];
    }
    if (def.staging || def.extract) {
      this.roomState = 'clear';
      return;
    }
    this.timerActive = true;
    this.totalWaves = Math.max(1, def.waves || 1);
    this.wavePlan = this.buildWavePlan(def.mobs, this.totalWaves);
    this.spawnWave(1);
    if (def.mobs) this.rollEnchanter();
    if (withAffix && def.mobs) this.beginRoomAffix();
  }

  buildWavePlan(mobs, n) {
    if (n <= 1) return [mobs.map(m => [m[0], m[1]])];
    const buckets = [];
    for (let w = 0; w < n; w++) buckets.push(new Map());
    for (const [type, cnt] of mobs) {
      for (let k = 0; k < cnt; k++) {
        const w = Math.min(n - 1, Math.floor(k * n / cnt));
        buckets[w].set(type, (buckets[w].get(type) || 0) + 1);
      }
    }
    return buckets.map(m => Array.from(m.entries()));
  }

  spawnWave(n) {
    this.waveIndex = n;
    const plan = this.wavePlan[n - 1] || [];
    const markers = [];
    for (const [type, cnt] of plan) {
      for (let i = 0; i < cnt; i++) {
        let x = CFG.roomW * 0.7, y = CFG.roomH / 2;
        for (let t = 0; t < 40; t++) {
          x = rand(CFG.roomW * 0.45, CFG.roomW - 60);
          y = rand(50, CFG.roomH - 50);
          if (dist2(x, y, this.player.x, this.player.y) > 200 * 200 && !this.circleBlocked(x, y, 24)) break;
        }
        markers.push({ x, y, type });
      }
    }
    this.wavePending = { n, markers, t: 0.9 };
    if (n > 1) this.toast('第 ' + n + ' 波即将来袭——注意出生预警');
  }

  flushWave() {
    const wp = this.wavePending;
    if (!wp) return;
    this.wavePending = null;
    for (const m of wp.markers) {
      let e;
      if (m.type === 'boss') {
        e = this.makeBoss();
        if (m.hpM) { e.hp *= m.hpM; e.maxHp *= m.hpM; e.dmg *= m.dmgM; e.speed *= m.spdM; }
        if (this.talentFx.firstBossExecute && !this.bossExecUsed) {
          this.bossExecUsed = true;
          e.hp = Math.ceil(e.hp / 2); e.maxHp = Math.ceil(e.maxHp / 2);
          this.toast('处刑者：首个 Boss 生命减半！');
        }
      } else if (m.type === 'elite') {
        e = this.makeElite();
        if (m.hpM) { e.hp *= m.hpM; e.maxHp *= m.hpM; e.dmg *= m.dmgM; e.speed *= m.spdM; }
      } else {
        e = this.makeEnemy(m.type, m.x, m.y, null);
        if (m.hpM) { e.hp *= m.hpM; e.maxHp *= m.hpM; e.dmg *= m.dmgM; e.speed *= m.spdM; }
      }
      this.enemies.push(e);
    }
    if (wp.n > 1) this.toast('第 ' + wp.n + ' 波来袭！');
  }

  /* ---------- 地形（墙块/掩体/草丛/深渊/尖刺） ---------- */
  genTerrain(def) {
    const t = { walls: [], covers: [], bushes: [], pits: [], spikes: [] };
    this.terrain = t;
    if (!(def.mobs || def.elite)) return;   // 祭坛/商店/宝箱/集结/Boss 房保持空旷
    const templates = [
      { walls: [[320, 200, 56, 56], [320, 440, 56, 56], [760, 200, 56, 56], [760, 440, 56, 56]],
        covers: [[420, 300, 110, 32, 'wall'], [660, 380, 110, 32, 'wall'], [600, 120, 48, 48, 'crate']] },
      { walls: [],
        covers: [[300, 250, 120, 36, 'wall'], [300, 470, 120, 36, 'wall'], [700, 180, 36, 90, 'wall'], [700, 420, 36, 90, 'wall'], [540, 300, 64, 64, 'crate'], [820, 300, 64, 64, 'barrel']],
        bushes: [[980, 340, 50]] },
      { walls: [], covers: [[600, 320, 70, 36, 'wall'], [420, 520, 64, 64, 'crate']],
        bushes: [[280, 340, 56], [520, 180, 54], [720, 500, 54], [920, 260, 54]] },
      { walls: [[560, 220, 80, 120]], covers: [[400, 420, 110, 34, 'wall'], [800, 220, 110, 34, 'wall'], [900, 420, 64, 64, 'barrel']],
        bushes: [[280, 560, 50], [980, 520, 50], [280, 180, 50]] },
      { walls: [[340, 120, 50, 160], [340, 400, 50, 160], [780, 120, 50, 160], [780, 400, 50, 160]],
        covers: [[470, 300, 64, 64, 'crate'], [640, 300, 64, 64, 'crate']], bushes: [[580, 560, 50]] },
      { walls: [], covers: [[300, 250, 64, 64, 'crate'], [860, 350, 64, 64, 'crate'], [540, 140, 120, 36, 'wall']],
        bushes: [[980, 540, 50], [220, 500, 50]],
        pits: [[520, 430, 120, 90], [780, 150, 100, 80]],
        spikes: [[400, 300, 120, 36]] },
    ];
    const tpl = templates[Math.floor(Math.random() * templates.length)];
    const sc = CFG.roomW >= 2000 ? 2 : 1;
    for (const w of (tpl.walls || [])) t.walls.push({ x: w[0] * sc, y: w[1] * sc, w: w[2] * sc, h: w[3] * sc });
    for (const cv of (tpl.covers || [])) {
      const kind = cv[4];
      const cobj = { x: cv[0] * sc, y: cv[1] * sc, w: cv[2] * sc, h: cv[3] * sc, kind };
      if (kind === 'crate') { cobj.hp = 40; cobj.maxHp = 40; }
      else if (kind === 'barrel') { cobj.hp = 30; cobj.maxHp = 30; }
      t.covers.push(cobj);
    }
    for (const b of (tpl.bushes || [])) t.bushes.push({ x: b[0] * sc, y: b[1] * sc, r: b[2] * sc });
    for (const pt of (tpl.pits || [])) t.pits.push({ x: pt[0] * sc, y: pt[1] * sc, w: pt[2] * sc, h: pt[3] * sc });
    for (const sp of (tpl.spikes || [])) t.spikes.push({ x: sp[0] * sc, y: sp[1] * sc, w: sp[2] * sc, h: sp[3] * sc });
    this.spawnRunes(t);
  }
  spawnRunes(t) {
    this.runeProgress = 0; this.sealSolved = false; this.secretDoor = null;
    if (Math.random() > 0.5) return;   // 约一半战斗房有机关
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 60; i++) {
        const x = rand(280, CFG.roomW - 200), y = rand(90, CFG.roomH - 90);
        if (this.circleBlocked(x, y, 30)) continue;
        if (dist2(x + 15, y + 15, this.player.x, this.player.y) < 150 * 150) continue;
        let overlap = false;
        for (const cv of t.covers) if (x < cv.x + cv.w + 14 && x + 30 > cv.x - 14 && y < cv.y + cv.h + 14 && y + 30 > cv.y - 14) { overlap = true; break; }
        if (overlap) continue;
        t.covers.push({ x, y, w: 30, h: 30, kind: 'rune', hp: 16, maxHp: 16, order: k + 1 });
        break;
      }
    }
  }
  onRuneBroken(rc) {
    if (this.sealSolved) return;
    if ((rc.order || 0) === (this.runeProgress || 0) + 1) {
      this.runeProgress = (this.runeProgress || 0) + 1;
      if (this.runeProgress >= 3) { this.sealSolved = true; this.secretDoor = { x: 26, y: CFG.roomH / 2 - 50, w: 36, h: 100 }; this.toast('机关解除！隐藏门开启（左侧）'); }
      else this.toast('机关箱正确 ' + this.runeProgress + '/3');
    } else { this.runeProgress = 0; this.toast('顺序错误！机关重置'); }
  }

  circleRectHit(x, y, r, rc) {
    const cx = clamp(x, rc.x, rc.x + rc.w), cy = clamp(y, rc.y, rc.y + rc.h);
    const dx = x - cx, dy = y - cy;
    return dx * dx + dy * dy < r * r;
  }
  circleBlocked(x, y, r) {
    for (const w of this.terrain.walls) if (this.circleRectHit(x, y, r, w)) return true;
    for (const cv of this.terrain.covers) if (this.circleRectHit(x, y, r, cv)) return true;
    return false;
  }
  resolveTerrain(ent, r) {
    for (const list of [this.terrain.walls, this.terrain.covers]) {
      for (const rc of list) {
        const cx = clamp(ent.x, rc.x, rc.x + rc.w), cy = clamp(ent.y, rc.y, rc.y + rc.h);
        const dx = ent.x - cx, dy = ent.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          if (d2 < 0.0001) {
            const l = ent.x - rc.x, rt = rc.x + rc.w - ent.x, tp = ent.y - rc.y, bt = rc.y + rc.h - ent.y;
            const m = Math.min(l, rt, tp, bt);
            if (m === l) ent.x = rc.x - r; else if (m === rt) ent.x = rc.x + rc.w + r;
            else if (m === tp) ent.y = rc.y - r; else ent.y = rc.y + rc.h + r;
          } else {
            const d = Math.sqrt(d2);
            ent.x += dx / d * (r - d); ent.y += dy / d * (r - d);
          }
        }
      }
    }
  }
  blockAt(x, y) {
    for (const w of this.terrain.walls) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return w;
    for (const cv of this.terrain.covers) if (x > cv.x && x < cv.x + cv.w && y > cv.y && y < cv.y + cv.h) return cv;
    return null;
  }
  pointBlocked(x, y) {
    return !!this.blockAt(x, y);
  }
  damageProp(rc, dmg) {
    if (rc.hp === undefined) return;
    rc.hp -= dmg;
    this.spawnSpark(rc.x + rc.w / 2, rc.y + rc.h / 2, '#ffd27c');
    if (rc.hp <= 0) {
      const idx = this.terrain.covers.indexOf(rc);
      if (idx >= 0) this.terrain.covers.splice(idx, 1);
      this.spawnShards(rc.x + rc.w / 2, rc.y + rc.h / 2, rc.kind === 'barrel' ? '#e05b4a' : '#b98a52', 14);
      if (rc.kind === 'barrel') { this.aoeDamage(rc.x + rc.w / 2, rc.y + rc.h / 2, 90, 30); this.toast('油桶爆炸！'); }
      if (rc.kind === 'rune') this.onRuneBroken(rc);
    }
  }
  hasLOS(x1, y1, x2, y2) {
    const steps = 18;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.pointBlocked(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
    }
    return true;
  }

  /* ---------- 汇能聚变（局内强化） ---------- */
  derived() {
    const r = {};
    const add = (fx) => {
      if (!fx) return;
      for (const k in fx) {
        const v = fx[k];
        if (typeof v === 'boolean') r[k] = true;
        else r[k] = (r[k] || 0) + v;
      }
    };
    add(this.talentFx);
    for (const h of this.player.converges) add(h.fx);
    return r;
  }

  chainLightning(target, dmg) {
    let best = null, bd = Infinity;
    for (const o of this.enemies) {
      if (o === target) continue;
      const dd = dist2(target.x, target.y, o.x, o.y);
      if (dd < bd) { bd = dd; best = o; }
    }
    if (best && bd < 130 * 130) {
      best.hp -= dmg; best.hurtT = 0.12;
      this.particles.push({ kind: 'bolt', x: target.x, y: target.y, x2: best.x, y2: best.y, vx: 0, vy: 0, life: 0.18, maxLife: 0.18, size: 0, color: '#8fe8ff' });
      if (best.hp <= 0) {
        const idx = this.enemies.indexOf(best);
        if (idx >= 0) {
          this.enemies.splice(idx, 1);
          this.killEnemy(best);
        }
      }
    }
  }

  /* ---------- 武器 / 附魔石 / 突变技 ---------- */
  swapWeapon() {
    const p = this.player;
    if (p.weapons.length < 2) return;
    const i = p.weapons.indexOf(p.weapon);
    p.weapon = p.weapons[(i + 1) % p.weapons.length];
    p.charging = false; p.chargeT = 0;
    this.toast('切换武器：' + CFG.weapons[p.weapon].name);
  }

  dropWeapon() {
    const p = this.player;
    if (!p.weapon) return;
    p.charging = false; p.chargeT = 0;
    const wid = p.weapon;
    this.pickups.push({ kind: 'weapon', wid, fromPlayer: true, x: p.x, y: p.y, r: 11, t: 0, color: '#e0a14a' });
    const idx = p.weapons.indexOf(wid);
    if (idx >= 0) p.weapons.splice(idx, 1);
    if (p.stones[wid]) delete p.stones[wid];
    p.weapon = p.weapons.length ? p.weapons[0] : null;
    this.toast(p.weapon ? '丢弃武器：' + CFG.weapons[wid].name : '丢弃武器：' + CFG.weapons[wid].name + '（空手状态）');
  }

  openWeaponChoice(wid) {
    this.pendingWeapon = wid;
    this.state = 'weaponChoice';
    this.renderWeaponChoice();
    const panel = document.getElementById('weaponPanel');
    if (panel) panel.style.display = 'flex';
  }
  renderWeaponChoice() {
    const panel = document.getElementById('weaponPanel');
    if (!panel) return;
    const p = this.player;
    const nm = panel.querySelector('#weaponNew');
    if (nm) nm.textContent = '获得新武器：' + CFG.weapons[this.pendingWeapon].name;
    const opts = p.weapons.slice();
    opts.push(null);
    const cards = panel.querySelectorAll('.card');
    for (let i = 0; i < cards.length; i++) {
      const wid = opts[i];
      const card = cards[i];
      if (i >= opts.length) { card.style.display = 'none'; continue; }
      card.style.display = 'flex';
      card.querySelector('.nm').textContent = wid ? '替换 ' + CFG.weapons[wid].name : '放弃';
      card.querySelector('.dc').textContent = wid ? '被替换的武器将消失' : '不获得该武器';
      card.querySelector('.pick').disabled = false;
      card.querySelector('.pick').textContent = '选择';
    }
  }
  chooseWeaponSlot(i) {
    if (this.state !== 'weaponChoice') return;
    const p = this.player;
    const opts = p.weapons.slice();
    opts.push(null);
    const wid = opts[i];
    if (wid === undefined) return;
    if (wid) {
      const idx = p.weapons.indexOf(wid);
      if (idx >= 0) {
        p.weapons[idx] = this.pendingWeapon;
        if (p.stones[wid]) delete p.stones[wid];
        p.weapon = this.pendingWeapon;
        this.toast('替换武器：' + CFG.weapons[wid].name + ' → ' + CFG.weapons[this.pendingWeapon].name);
      }
    } else {
      this.toast('放弃武器');
    }
    this.pendingWeapon = null;
    this.state = 'playing';
    const panel = document.getElementById('weaponPanel');
    if (panel) panel.style.display = 'none';
    if (this.pendingWeapons.length) this.openWeaponReward();
  }

  tryUnarmed(cmul) {
    const p = this.player;
    const u = CFG.unarmed;
    const d = this.derived();
    const range = (u.range + (d.meleeRange || 0)) * (p.scale || 1);
    this.punchCount = (this.punchCount || 0) + 1;
    const kick = this.punchCount % u.kickEvery === 0;
    this.meleeFx.push({ x: p.x, y: p.y, a: p.face, life: 0.12, maxLife: 0.12, range });
    const dmg = (kick ? u.kickDmg : u.dmg) * (cmul || 1) * (1 + this.levelStats.meleeDmg + (d.unarmedDmg || 0));
    const hitList = [];
    for (const e of this.enemies) {
      const dd = Math.hypot(e.x - p.x, e.y - p.y);
      if (dd < range + e.r) {
        let da = Math.atan2(e.y - p.y, e.x - p.x) - p.face;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        if (Math.abs(da) < u.arc / 2) hitList.push(e);
      }
    }
    for (const e of hitList) {
      this.damageEnemy(e, dmg, null);
      if (kick) { e.x += Math.cos(p.face) * 20; e.y += Math.sin(p.face) * 20; }
    }
    if (d.unarmedShock && hitList.length) {
      const a = hitList[0];
      this.aoeDamage((p.x + a.x) / 2, (p.y + a.y) / 2, 60, dmg * d.unarmedShock);
    }
  }

  fireSpecial(wp) {
    const p = this.player;
    const d = this.derived();
    const sp = wp.special;
    const stone = p.stones[p.weapon];
    const cx = p.x, cy = p.y;
    if (sp === 'ram') { this.tryMelee(p.weapon); return; }
    if (sp === 'mine') {
      this.mines = this.mines || [];
      if (this.mines.length >= 4) this.mines.shift();
      this.mines.push({ x: cx, y: cy, r: 22, t: 0, dmg: (wp.dmg || 40) * (1 + (d.dmg || 0)) });
      return;
    }
    if (sp === 'gust') {
      const a = p.face;
      for (const e of this.enemies) {
        const dx = e.x - cx, dy = e.y - cy; const dd = Math.hypot(dx, dy) || 1;
        if (dd < 230) {
          let da = Math.atan2(dy, dx) - a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
          if (Math.abs(da) < 0.9) { e.x += dx / dd * 46; e.y += dy / dd * 46; this.damageEnemy(e, (wp.dmg || 6) * (1 + (d.dmg || 0)), stone); }
        }
      }
      this.spawnRing(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80, '#aee8ff');
      return;
    }
    if (sp === 'grapple') {
      let best = null, bd = Infinity;
      for (const e of this.enemies) { const dd = dist2(e.x, e.y, cx, cy); if (dd < 480 * 480 && dd < bd) { bd = dd; best = e; } }
      if (best) {
        const dd = Math.sqrt(bd) || 1;
        const pull = Math.min(70, Math.max(0, dd - 30));
        best.x += (cx - best.x) / dd * pull; best.y += (cy - best.y) / dd * pull;
        this.particles.push({ kind: 'bolt', x: cx, y: cy, x2: best.x, y2: best.y, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, size: 0, color: '#c9cdf2' });
        this.damageEnemy(best, (wp.dmg || 14) * (1 + (d.dmg || 0)), stone);
      }
      return;
    }
  }

  releaseCharge(cf, wp) {
    const p = this.player;
    if (this.state !== 'playing') return;
    this.revealT = 1.5;
    p.atkAnim = 0.16;
    this.sfx('shoot');
    if (wp === CFG.weapons.railgun && cf >= 1) this.bark('电磁炮 · 全功率！');
    const mul = 1 + cf * 1.5;
    if (!wp || wp.melee) {
      if (wp) this.tryMelee(p.weapon, mul); else this.tryUnarmed(mul);
      if (wp === CFG.weapons.fireAxe) {
        for (const e of this.enemies) if (Math.hypot(e.x - p.x, e.y - p.y) < 150) { e.burnT = Math.max(e.burnT || 0, 2.5); e.burnDps = Math.max(e.burnDps || 0, 8); }
        this.spawnRing(p.x, p.y, '#ff9a5e');
      }
      return;
    }
    const d = this.derived();
    const nShots = 1 + (d.shots || 0);
    const pr = p.r * (p.scale || 1);
    const stone = p.stones[p.weapon];
    const a = p.face;
    const sp = (wp.speed || 700) * (1 + (d.bulletSpeed || 0) + this.levelStats.bulletSpeed);
    for (let i = 0; i < nShots; i++) this.bullets.push({
      x: p.x + Math.cos(a) * (pr + 6), y: p.y + Math.sin(a) * (pr + 6),
      vx: Math.cos(a + (i - (nShots - 1) / 2) * 0.08) * sp, vy: Math.sin(a + (i - (nShots - 1) / 2) * 0.08) * sp,
      r: (wp.r || 4) + (d.bulletSize || 0) + 3, dmg: wp.dmg * mul, t: 0,
      pierce: (wp.pierce || 0) + (d.pierce || 0) + (cf >= 1 ? 4 : 1), lastHit: null, bounce: d.bounce || 0,
      explode: (wp.explode || 0) * mul + (d.hitExplode || 0), homing: !!wp.homing,
      color: stone ? this.stoneColor(stone) : '#ffe9a0',
    });
    this.shake = Math.max(this.shake, 2 + cf * 5);
    this.spawnRing(p.x, p.y, '#ffe9a0');
  }

  tryMelee(wid, cmul) {
    const p = this.player;
    const w = CFG.weapons[wid || p.weapon];
    const stone = p.stones[wid || p.weapon];
    const d0 = this.derived();
    const range = (w.range + (d0.meleeRange || 0)) * (p.scale || 1);
    this.meleeFx.push({ x: p.x, y: p.y, a: p.face, life: 0.18, maxLife: 0.18, range });
    const hitList = [];
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < range + e.r) {
        let da = Math.atan2(e.y - p.y, e.x - p.x) - p.face;
        while (da > Math.PI) da -= TAU;
        while (da < -Math.PI) da += TAU;
        if (Math.abs(da) < w.arc / 2) hitList.push(e);
      }
    }
    for (const e of hitList) this.damageEnemy(e, w.dmg * (cmul || 1) * (1 + this.levelStats.meleeDmg), stone);
    // 近战也能劈碎木箱 / 油桶 / 机关符文箱
    for (const rc of this.terrain.covers.slice()) {
      if (rc.hp === undefined) continue;
      const cx = rc.x + rc.w / 2, cy = rc.y + rc.h / 2;
      const dd = Math.hypot(cx - p.x, cy - p.y);
      if (dd > range + Math.max(rc.w, rc.h) * 0.6) continue;
      let da = Math.atan2(cy - p.y, cx - p.x) - p.face;
      while (da > Math.PI) da -= TAU;
      while (da < -Math.PI) da += TAU;
      if (Math.abs(da) < w.arc / 2 + 0.3) this.damageProp(rc, w.dmg * (cmul || 1));
    }
    const sdo = this.stoneObj(stone);
    if (sdo && (sdo.parts || [sdo.id]).includes('thunder')) {
      for (const e of this.enemies) {
        if (hitList.includes(e)) continue;
        if (dist2(e.x, e.y, p.x, p.y) < 130 * 130) {
          this.particles.push({ kind: 'bolt', x: p.x, y: p.y, x2: e.x, y2: e.y, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, size: 0, color: '#8fe8ff' });
          this.damageEnemy(e, 12, null);
        }
      }
    }
  }

  damageEnemy(e, dmg, stone, ric) {
    if (e.dead) return;
    const d = this.derived();
    const p = this.player;
    let dm = dmg * (1 + this.levelStats.dmg) * (1 + (d.dmg || 0));
    if (this.roomFx && this.roomFx.takeDmgMul) dm *= this.roomFx.takeDmgMul;
    dm *= (1 + ((d.emptySlotDmg || 0) * (2 - p.weapons.length)));
    dm *= 1 + Math.min(0.3, Math.max(0, (this.metaLevel || 1) - 1) * 0.01);
    if ((d.berserk || 0) > 0 && p.hp < p.maxHp * 0.3) {
      dm *= (1 + d.berserk);
    }
    e.hp -= dm; e.hurtT = 0.12;
    this.addUltCharge(Math.min(dm, Math.max(0, e.maxHp)) * 0.15);
    this.floaters.push({ x: e.x + rand(-10, 10), y: e.y - e.r - 2, vy: -55, life: 0.55, maxLife: 0.55, text: String(Math.max(1, Math.round(dm))), color: stone ? '#ffd27c' : '#ffffff', size: dm >= 25 ? 18 : 13 });
    if (dm >= 25) this.shake = Math.max(this.shake, 4);
    this.spawnSpark(e.x, e.y, '#fff2b0');
    if (!this._hitSfx || this.time - this._hitSfx > 0.055) { this._hitSfx = this.time; this.sfx('hit'); }
    if ((d.leech || 0) > 0) p.hp = Math.min(p.maxHp, p.hp + dm * d.leech);
    if ((d.chain || 0) > 0) this.chainLightning(e, d.chain);
    // 附魔石突变（含稀有度与合成石）
    this.applyStoneEffects(e, stone, dmg);
    // 聚变：元素与异常
    if (d.burnDps) { e.burnT = d.burnDur || 2; e.burnDps = d.burnDps; }
    if (d.poisonDps) { e.poisonT = d.poisonDur || 3; e.poisonDps = d.poisonDps; }
    if (d.slowHit) { e.slowT = 1.5; e.slowF = d.slowF || 0.4; }
    if (d.thunderChance && Math.random() < d.thunderChance) {
      this.particles.push({ kind: 'bolt', x: e.x, y: e.y - 24, x2: e.x, y2: e.y, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, size: 0, color: '#8fe8ff' });
      e.hp -= d.thunderDmg; e.hurtT = 0.12;
    }
    // 弹射（天赋 + 聚变，金色链）
    const totalR = (d.ricochet || 0);
    const sParts = stone ? (this.stoneObj(stone).parts || [this.stoneObj(stone).id]) : [];
    if (totalR > 0 && !sParts.includes('chain')) {
      const left = (ric === undefined ? totalR : ric) - 1;
      if (left >= 0) {
        let best = null, bd = Infinity;
        for (const o of this.enemies) {
          if (o === e) continue;
          const dd = dist2(e.x, e.y, o.x, o.y);
          if (dd < bd) { bd = dd; best = o; }
        }
        if (best && bd < 170 * 170) {
          this.particles.push({ kind: 'bolt', x: e.x, y: e.y, x2: best.x, y2: best.y, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, size: 0, color: '#e0a14a' });
          this.damageEnemy(best, dmg * 0.6, null, left);
        }
      }
    }
    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx >= 0) {
        this.enemies.splice(idx, 1);   // 先移出数组，再结算（防止死亡爆炸打到自己）
        this.killEnemy(e);
      }
    }
  }

  aoeDamage(x, y, r, dmg) {
    if (!this._boomSfx || this.time - this._boomSfx > 0.06) { this._boomSfx = this.time; this.sfx('boom'); }
    for (const e of this.enemies) {
      if (dist2(e.x, e.y, x, y) < r * r) {
        this.damageEnemy(e, dmg, null, -99);
      }
    }
  }

  pistolChain(e, dmg) {
    let best = null, bd = Infinity;
    for (const o of this.enemies) {
      if (o === e) continue;
      const dd = dist2(e.x, e.y, o.x, o.y);
      if (dd < bd) { bd = dd; best = o; }
    }
    if (best && bd < 150 * 150) {
      this.particles.push({ kind: 'bolt', x: e.x, y: e.y, x2: best.x, y2: best.y, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, size: 0, color: '#7cf2c8' });
      this.damageEnemy(best, Math.max(1, dmg * 0.6), null);
    }
  }

  tryAltar() {
    if (this.state !== 'playing' || !this.altar) return;
    const dx = this.player.x - this.altar.x, dy = this.player.y - this.altar.y;
    if (dx * dx + dy * dy < 96 * 96) this.openAltar();
  }

  pickQuality() {
    const w = CFG.convergeWeights;
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < w.length; i++) { acc += w[i]; if (r < acc) return i; }
    return w.length - 1;
  }

  rollConverge() {
    const q = this.pickQuality();
    const cands = CFG.converges.filter(h => h.q === q);
    return cands.length ? cands[Math.floor(Math.random() * cands.length)] : CFG.converges[Math.floor(Math.random() * CFG.converges.length)];
  }

  rollConverges() {
    // 同稀有度抽取：先抽稀有度，再在该稀有度内取 3 个不重复
    const q = this.pickQuality();
    this.altarQuality = q;
    const cands = CFG.converges.filter(h => h.q === q);
    const pool = cands.slice();
    const opts = [];
    while (opts.length < 3 && pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      opts.push(pool.splice(i, 1)[0]);
    }
    this.altarOptions = opts;
  }

  openAltar() {
    if (this.state !== 'playing') return;
    this.state = 'altar';
    this.rollConverges();
    this.renderConvergeCards();
    const panel = document.getElementById('altarPanel');
    if (panel) panel.style.display = 'flex';
  }

  closeAltar() {
    if (this.state !== 'altar') return;
    this.state = 'playing';
    const panel = document.getElementById('altarPanel');
    if (panel) panel.style.display = 'none';
  }

  refreshConverges() {
    if (this.talentFx.altarFreeRefresh && !this.freeRefreshUsed) {
      this.freeRefreshUsed = true;
      this.rollConverges();
      this.renderConvergeCards();
      this.toast('聚变大师：本次刷新免费');
      return;
    }
    if (this.player.energy < CFG.refreshCost) { this.toast('能量不足（需 ' + CFG.refreshCost + '）'); return; }
    this.player.energy -= CFG.refreshCost;
    this.rollConverges();
    this.renderConvergeCards();
  }

  chooseConverge(i) {
    const h = this.altarOptions[i];
    if (!h) return;
    this.player.converges.push(h);
    if (h.fx && h.fx.hp) {
      const total = CFG.player.hp + this.derived().hp;
      this.player.maxHp = Math.max(20, total);
      this.player.hp = clamp(this.player.hp + h.fx.hp, 1, this.player.maxHp);
    }
    this.toast('汇能聚变「' + h.name + '」：' + h.desc);
    this.closeAltar();
  }

  renderConvergeCards() {
    const panel = document.getElementById('altarPanel');
    if (!panel) return;
    const cards = panel.querySelectorAll('.card');
    for (let i = 0; i < cards.length; i++) {
      const h = this.altarOptions[i];
      const card = cards[i];
      if (!h) { card.style.display = 'none'; continue; }
      card.style.display = 'flex';
      card.style.borderColor = CFG.rarityColors[h.q];
      const q = card.querySelector('.q');
      q.textContent = CFG.rarityNames[h.q];
      q.style.color = CFG.rarityColors[h.q];
      card.querySelector('.nm').textContent = h.name;
      card.querySelector('.dc').textContent = h.desc;
    }
    const sub = panel.querySelector('.altar-sub');
    if (sub && this.altarOptions[0]) sub.textContent = '本次为「' + CFG.rarityNames[this.altarOptions[0].q] + '」级 · 刷新消耗 20 能量';
    const eb = document.getElementById('energy');
    if (eb) eb.textContent = '能量 ' + this.player.energy + ' · 汇能聚变 ' + this.player.converges.length;
  }

  toast(msg) {
    this.toastMsg = msg;
    this.toastT = 2.5;
  }

  /* ---------- 局外：稳定度 / 天赋 ---------- */
  loadSave() {
    try { return JSON.parse(localStorage.getItem('hujie_save') || '{}'); } catch (e) { return {}; }
  }
  saveGame(s) {
    try { localStorage.setItem('hujie_save', JSON.stringify(s)); } catch (e) { /* 存储失败忽略 */ }
  }
  xpNeedMeta(lv) { return 80 + (lv - 1) * 60; }
  grantMetaXp(amount) {
    const save = this.loadSave();
    save.xp = (save.xp || 0) + Math.max(0, Math.floor(amount));
    save.level = Math.max(1, save.level || 1);
    while (save.xp >= this.xpNeedMeta(save.level)) { save.xp -= this.xpNeedMeta(save.level); save.level++; }
    this.saveGame(save);
    this.metaLevel = save.level;
    this.metaXp = save.xp;
  }
  buyTalent(id) {
    const save = this.loadSave();
    if (!save.talents) save.talents = {};
    if (save.talents[id]) return;
    const def = CFG.talents.find(x => x.id === id);
    if (!def) return;
    const cost = def.layer * 3;
    if (def.layer > 1) {
      const prev = CFG.talents.find(x => x.branch === def.branch && x.layer === def.layer - 1);
      if (prev && !save.talents[prev.id]) { this.toast('需先解锁：' + prev.name); return; }
    }
    if ((save.stability || 0) < cost) { this.toast('稳定度不足（需 ' + cost + '）'); return; }
    save.stability -= cost;
    save.talents[id] = 1;
    this.saveGame(save);
    this.renderTalent();
    this.toast('解锁天赋：' + def.name + '（L' + def.layer + '）');
  }
  renderTalent() {
    const panel = document.getElementById('talentPanel');
    if (!panel) return;
    const save = this.loadSave();
    const owned = save.talents || {};
    const st = panel.querySelector('#talentStability');
    if (st) st.textContent = '稳定度：' + (save.stability || 0);
    const cols = panel.querySelectorAll('.branch');
    if (!cols || cols.length !== 3) return;
    const names = ['火力线', '生存线', '机制线'];
    for (let b = 0; b < 3; b++) {
      const nodes = CFG.talents.filter(x => x.branch === b);
      let html = '<div class="branch-title">' + names[b] + '</div>';
      for (const def of nodes) {
        const ownedNow = !!owned[def.id];
        const prev = def.layer > 1 ? CFG.talents.find(x => x.branch === b && x.layer === def.layer - 1) : null;
        const unlocked = !prev || !!owned[prev.id];
        const cost = def.layer * 3;
        let cls = 'talent-node';
        if (ownedNow) cls += ' owned';
        else if (unlocked) cls += ' can-buy';
        else cls += ' locked';
        html += '<div class="' + cls + '">'
          + '<div class="tn-name">L' + def.layer + ' · ' + def.name + '</div>'
          + '<div class="tn-desc">' + def.desc + '</div>'
          + (ownedNow
            ? '<div class="tn-state">已解锁</div>'
            : (unlocked
              ? '<button class="up" data-id="' + def.id + '">解锁 (-' + cost + ')</button>'
              : '<div class="tn-state">锁定（需上层）</div>'))
          + '</div>';
      }
      cols[b].innerHTML = html;
    }
  }
  openTalent() {
    if (this.state !== 'title') return;
    const panel = document.getElementById('talentPanel');
    if (panel) panel.style.display = 'flex';
    this.renderTalent();
  }
  closeTalent() {
    const panel = document.getElementById('talentPanel');
    if (panel) panel.style.display = 'none';
  }

  /* ---------- 升级系统（Brotato 式） ---------- */
  xpNeed() { return CFG.xpBase + (this.level - 1) * CFG.xpGrowth; }
  gainXp(v) {
    if (this.state !== 'playing') return;
    this.xp += v;
    while (this.xp >= this.xpNeed()) {
      this.xp -= this.xpNeed();
      this.level++;
      this.pendingLevels++;
    }
    if (this.pendingLevels > 0) this.openLevel();
  }
  pickRarity() {
    const w = CFG.levelRarity, r = Math.random();
    let acc = 0;
    for (let i = 0; i < w.length; i++) { acc += w[i]; if (r < acc) return i; }
    return w.length - 1;
  }
  rollLevelOptions() {
    // 升级选项不重复：从属性池抽 4 个不同属性
    const pool = CFG.levelStats.slice();
    this.levelOptions = [];
    for (let i = 0; i < 4; i++) {
      const st = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      const q = this.pickRarity();
      const val = st.flat ? Math.round(st.base * CFG.levelMult[q]) : st.base * CFG.levelMult[q];
      this.levelOptions.push({ id: st.id, name: st.name, q, val });
    }
  }
  openLevel() {
    if (this.pendingLevels <= 0 || this.state !== 'playing') return;
    this.state = 'levelup';
    this.rollLevelOptions();
    this.renderLevel();
    const panel = document.getElementById('levelPanel');
    if (panel) panel.style.display = 'flex';
  }
  renderLevel() {
    const panel = document.getElementById('levelPanel');
    if (!panel) return;
    const title = panel.querySelector('#levelTitle');
    if (title) title.textContent = '升级！Lv.' + this.level + '（剩余 ' + this.pendingLevels + ' 次）';
    const cards = panel.querySelectorAll('.card');
    for (let i = 0; i < cards.length; i++) {
      const o = this.levelOptions[i];
      const card = cards[i];
      if (!o) { card.style.display = 'none'; continue; }
      card.style.display = 'flex';
      card.style.borderColor = CFG.rarityColors[o.q];
      const q = card.querySelector('.q');
      q.textContent = CFG.rarityNames[o.q];
      q.style.color = CFG.rarityColors[o.q];
      const st = CFG.levelStats.find(s => s.id === o.id);
      card.querySelector('.nm').textContent = o.name;
      card.querySelector('.dc').textContent = (st && st.flat)
        ? '+' + o.val + ' ' + o.name
        : (o.val >= 0 ? '+' : '') + (o.val * 100).toFixed(1) + '% ' + o.name;
    }
  }
  chooseLevel(i) {
    const o = this.levelOptions[i];
    if (!o) return;
    if (o.id === 'maxHp') {
      this.player.maxHp += o.val;
      this.player.hp += o.val;
    } else {
      this.levelStats[o.id] += o.val;
    }
    const st = CFG.levelStats.find(s => s.id === o.id);
    const txt = (st && st.flat) ? ('+' + o.val) : ((o.val >= 0 ? '+' : '') + (o.val * 100).toFixed(1) + '%');
    this.toast('升级属性：' + txt + ' ' + o.name);
    this.pendingLevels--;
    if (this.pendingLevels > 0) {
      this.rollLevelOptions();
      this.renderLevel();
    } else {
      this.closeLevel();
    }
  }
  closeLevel() {
    if (this.state !== 'levelup') return;
    this.state = 'playing';
    const panel = document.getElementById('levelPanel');
    if (panel) panel.style.display = 'none';
  }

  /* ---------- 敌人词条（房间级） ---------- */
  applyRoomFx(e) {
    if (e.type === 'elite' || e.type === 'boss') return;
    const f = this.roomFx;
    if (!f) return;
    if (f.hpMul) { e.hp *= f.hpMul; e.maxHp *= f.hpMul; }
    if (f.spdMul) e.speed *= f.spdMul;
    if (f.dmgMul) e.dmg *= f.dmgMul;
    if (f.sizeMul) e.r *= f.sizeMul;
  }
  beginRoomAffix() {
    if (this.state !== 'playing' || (this.enemies.length === 0 && !this.wavePending)) return;
    // 词条与上一战用时挂钩：快 → 好词条多；慢 → 坏词条多
    const good = CFG.affixes.filter(a => a.good);
    const bad = CFG.affixes.filter(a => !a.good);
    const t = this.lastBattleTime;
    let nGood;
    if (t === undefined || t === null) nGood = 1 + Math.floor(Math.random() * 2);
    else if (t <= 30) nGood = 2 + Math.floor(Math.random() * 2);
    else if (t <= 60) nGood = 1 + Math.floor(Math.random() * 2);
    else nGood = Math.floor(Math.random() * 2);
    nGood = Math.min(3, nGood);
    const opts = [];
    for (let i = 0; i < nGood && good.length; i++) opts.push(good.splice(Math.floor(Math.random() * good.length), 1)[0]);
    while (opts.length < 3 && bad.length) opts.push(bad.splice(Math.floor(Math.random() * bad.length), 1)[0]);
    this.affixOptions = opts;
    if (t !== null && t !== undefined) this.toast('上一战用时 ' + Math.round(t) + 's → 词条：' + (t <= 30 ? '好词条居多' : t <= 60 ? '好坏参半' : '坏词条居多'));
    this.state = 'affix';
    this.renderAffixes();
    const panel = document.getElementById('affixPanel');
    if (panel) panel.style.display = 'flex';
  }
  renderAffixes() {
    const panel = document.getElementById('affixPanel');
    if (!panel) return;
    const cards = panel.querySelectorAll('.card');
    for (let i = 0; i < cards.length; i++) {
      const a = this.affixOptions[i];
      const card = cards[i];
      if (!a) { card.style.display = 'none'; continue; }
      card.style.display = 'flex';
      card.style.borderColor = a.good ? '#3fd6a0' : '#e05b4a';
      const nm = card.querySelector('.nm');
      nm.textContent = a.name;
      nm.style.color = a.good ? '#7cf2c8' : '#ff8a6a';
      card.querySelector('.q').textContent = a.good ? '增益' : '风险';
      card.querySelector('.q').style.color = a.good ? '#7cf2c8' : '#ff8a6a';
      card.querySelector('.dc').textContent = a.desc;
    }
  }
  chooseAffix(i) {
    const a = this.affixOptions[i];
    if (!a || this.state !== 'affix') return;
    const f = { hpMul: 1, spdMul: 1, dmgMul: 1, sizeMul: 1, dropMul: 1, takeDmgMul: 1, fireCdMul: 1 };
    Object.assign(f, a.fx);
    this.roomFx = f;
    this.roomAffixName = a.name;
    for (const e of this.enemies) this.applyRoomFx(e);
    this.toast('本房间词条：' + a.name + '（' + (a.good ? '增益' : '风险') + '）');
    this.closeAffix();
  }
  skipAffix() {
    if (this.state !== 'affix') return;
    this.roomFx = null;
    this.roomAffixName = null;
    this.closeAffix();
  }
  closeAffix() {
    if (this.state !== 'affix') return;
    this.state = 'playing';
    const panel = document.getElementById('affixPanel');
    if (panel) panel.style.display = 'none';
  }

  /* ---------- 商店 / 宝箱 / 交互 ---------- */
  /* ---------- 附魔石：稀有度 / 合成 ---------- */
  stoneObj(s) {
    if (!s) return null;
    if (typeof s === 'string') return { id: s, r: 0, parts: [s] };
    return s;
  }
  stoneLabel(s) {
    const o = this.stoneObj(s);
    if (!o) return '';
    const rn = (CFG.stoneRar[o.r || 0] || {}).name || '';
    const nm = o.name || (CFG.stones[o.id] ? CFG.stones[o.id].name : o.id);
    return (rn ? rn + '·' : '') + nm;
  }
  stoneColor(s) {
    const o = this.stoneObj(s);
    if (!o) return null;
    return o.color || (CFG.stones[o.id] ? CFG.stones[o.id].color : '#ffffff');
  }
  rollRarity() { const r = Math.random(); return r < 0.65 ? 0 : r < 0.9 ? 1 : r < 0.98 ? 2 : r < 0.997 ? 3 : 4; }
  rollStone() {
    const ids = Object.keys(CFG.stones);
    const id = ids[Math.floor(Math.random() * ids.length)];
    return { id, r: this.rollRarity(), parts: [id] };
  }
  attachStone(wid, stone) {
    const s = this.stoneObj(stone);
    if (!wid) { this.pendingStones = this.pendingStones || []; this.pendingStones.push(s); this.toast('空手：附魔石已暂存，装备武器后自动镶嵌'); return; }
    const p = this.player;
    const cur = this.stoneObj(p.stones[wid]);
    if (!cur) { p.stones[wid] = s; this.toast('附魔石：' + this.stoneLabel(s)); return; }
    const merged = this.fuseStones(cur, s);
    p.stones[wid] = merged;
    this.toast('附魔石合成 → ' + this.stoneLabel(merged));
  }
  fuseStones(a, b) {
    a = this.stoneObj(a); b = this.stoneObj(b);
    if (a.id === b.id) return { id: a.id, r: Math.min(3, Math.max(a.r || 0, b.r || 0) + 1), parts: a.parts || [a.id], name: a.name, color: a.color };
    const ap = a.parts || [a.id], bp = b.parts || [b.id];
    if (ap.length === 1 && bp.length === 1) {
      const cb = (CFG.combos || []).find(c => (c.a === a.id && c.b === b.id) || (c.a === b.id && c.b === a.id));
      if (cb) return { id: cb.id, r: Math.max(a.r || 0, b.r || 0), parts: [a.id, b.id], name: cb.name, color: cb.color };
    }
    return (b.r || 0) > (a.r || 0) ? b : a;
  }
  applyStoneEffects(e, stone, dmg) {
    const o = this.stoneObj(stone);
    if (!o) return;
    const r = o.r || 0;
    const parts = o.parts || [o.id];
    if (parts.includes('thunder')) {
      if (Math.random() < 0.15 + r * 0.05) {
        const td = 15 + r * 8;
        this.particles.push({ kind: 'bolt', x: e.x, y: e.y - 24, x2: e.x, y2: e.y, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, size: 0, color: '#8fe8ff' });
        e.hp -= td; e.hurtT = 0.12;
        if (r >= 2) this.aoeDamage(e.x, e.y, 60, td * 0.5);
      }
    }
    if (parts.includes('fire')) {
      e.burnT = Math.max(e.burnT || 0, 2 + r * 0.3); e.burnDps = Math.max(e.burnDps || 0, 5 + r * 3);
      if (r >= 2) this.aoeDamage(e.x, e.y, 55, 10 + r * 4);
    }
    if (parts.includes('chain')) this.pistolChain(e, dmg);
    if (parts.includes('frost')) {
      e.slowT = Math.max(e.slowT || 0, 1.5 + r * 0.3); e.slowF = Math.max(e.slowF || 0, 0.4 + r * 0.05);
      if (r >= 2) e.hp -= 8 + r * 3;
    }
    if (parts.includes('water')) { e.slowT = Math.max(e.slowT || 0, 1.2 + r * 0.2); e.slowF = Math.max(e.slowF || 0, 0.25 + r * 0.04); }
  }
  rollShopOffers() {
    const p = this.player;
    const offers = [];
    const wPool = Object.keys(CFG.weapons).filter(w => !p.weapons.includes(w));
    if (wPool.length) {
      const wid = wPool[Math.floor(Math.random() * wPool.length)];
      offers.push({ kind: 'weapon', wid, name: CFG.weapons[wid].name, desc: '获得武器（替换当前）', price: 30, sold: false });
    }
    const sst = this.rollStone();
    offers.push({ kind: 'stone', stone: sst, name: this.stoneLabel(sst), desc: '附魔石→当前武器（可合成）', price: 20, sold: false });
    offers.push({ kind: 'heal', name: '治疗', desc: '恢复 25 生命', price: 15, sold: false });
    return offers;
  }
  tryInteract() {
    this.tryAltar();
    this.tryShop();
    this.tryReforge();
  }
  /* ---------- 重铸房 ---------- */
  openReforge() {
    if (this.state !== 'playing' && this.state !== 'reforge') return;
    if (!this.reforge) return;
    this.state = 'reforge';
    this.renderReforge();
    const p = document.getElementById('reforgePanel');
    if (p) p.style.display = 'flex';
  }
  tryReforge() {
    if (this.state !== 'playing' || !this.reforge) return;
    const dx = this.player.x - this.reforge.x, dy = this.player.y - this.reforge.y;
    if (dx * dx + dy * dy < 96 * 96) this.openReforge();
  }
  renderReforge() {
    const p = document.getElementById('reforgePanel');
    if (!p) return;
    const list = p.querySelector('#reforgeList');
    if (!list) return;
    const own = Object.keys(this.ultEnh || {});
    const all = [].concat(CFG.ultEnh.bruiser, CFG.ultEnh.finesse);
    if (!own.length) { list.innerHTML = '<div class="small">还没有大招强化。去战斗房攒满大招充能，满槽时会三选一。</div>'; return; }
    list.innerHTML = own.map(id => { const o = all.find(x => x.id === id); return o ? '<div class="rf-row"><b>' + o.name + '</b> — ' + o.desc + ' <button class="rf-btn" data-id="' + id + '">重随</button></div>' : ''; }).join('');
  }
  reforgeEnh(id) {
    if (this.state !== 'reforge' || !this.ultEnh[id]) return;
    const style = String(id).charAt(0) === 'b' ? 'bruiser' : 'finesse';
    const pool = CFG.ultEnh[style].filter(o => !this.ultEnh[o.id]);
    if (!pool.length) { this.toast('没有可重随的强化了'); return; }
    const o = pool[Math.floor(Math.random() * pool.length)];
    delete this.ultEnh[id]; this.ultEnh[o.id] = 1;
    this.renderReforge();
    this.toast('重随为：' + o.name);
  }
  closeReforge() {
    if (this.state !== 'reforge') return;
    this.state = 'playing';
    const p = document.getElementById('reforgePanel');
    if (p) p.style.display = 'none';
  }
  tryShop() {
    if (this.state !== 'playing' || !this.shop) return;
    const dx = this.player.x - this.shop.x, dy = this.player.y - this.shop.y;
    if (dx * dx + dy * dy < 96 * 96) this.openShop();
  }
  openShop() {
    if (this.state !== 'playing') return;
    this.state = 'shop';
    this.renderShop();
    const panel = document.getElementById('shopPanel');
    if (panel) panel.style.display = 'flex';
  }
  renderShop() {
    const panel = document.getElementById('shopPanel');
    if (!panel) return;
    const en = panel.querySelector('#shopEnergy');
    if (en) en.textContent = '能量：' + this.player.energy;
    const cards = panel.querySelectorAll('.card');
    for (let i = 0; i < cards.length; i++) {
      const o = this.shopOffers[i];
      const card = cards[i];
      if (!o) { card.style.display = 'none'; continue; }
      card.style.display = 'flex';
      card.querySelector('.nm').textContent = o.name;
      card.querySelector('.dc').textContent = o.desc;
      const btn = card.querySelector('.pick');
      btn.textContent = o.sold ? '已售' : '购买 (' + o.price + ' 能量)';
      btn.disabled = !!o.sold;
    }
  }
  buyShop(i) {
    const o = this.shopOffers[i];
    if (!o || o.sold || this.state !== 'shop') return;
    if (this.player.energy < o.price) { this.toast('能量不足（需 ' + o.price + '）'); return; }
    this.player.energy -= o.price;
    o.sold = true;
    if (o.kind === 'weapon') {
      if (this.player.weapons.length < 2) this.player.weapons.push(o.wid);
      else this.player.weapons[this.player.weapons.indexOf(this.player.weapon)] = o.wid;
      this.player.weapon = o.wid;
      this.toast('购买武器：' + o.name);
    } else if (o.kind === 'stone') {
      this.attachStone(this.player.weapon, o.stone || o.sid);
    } else {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
      this.toast('购买治疗 +25');
    }
    this.renderShop();
  }
  closeShop() {
    if (this.state !== 'shop') return;
    this.state = 'playing';
    const panel = document.getElementById('shopPanel');
    if (panel) panel.style.display = 'none';
  }

  /* ---------- 暂停 / 主菜单 ---------- */
  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      const p = document.getElementById('pausePanel');
      if (p) p.style.display = 'flex';
    } else if (this.state === 'paused') {
      this.state = 'playing';
      const p = document.getElementById('pausePanel');
      if (p) p.style.display = 'none';
    }
  }
  toMenu() {
    this.state = 'title';
    for (const id of ['altarPanel', 'levelPanel', 'pausePanel', 'talentPanel', 'extractPanel', 'shopPanel', 'ultPanel', 'affixPanel', 'weaponPanel', 'reforgePanel']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
  }

  /* ---------- 撤离点选择（无尽/集结区） ---------- */
  openExtractChoice() {
    if (this.state !== 'playing') return;
    this.state = 'choice';
    const panel = document.getElementById('extractPanel');
    if (panel) panel.style.display = 'flex';
  }
  chooseContinue() {
    if (this.state !== 'choice') return;
    this.state = 'playing';
    const panel = document.getElementById('extractPanel');
    if (panel) panel.style.display = 'none';
  }
  chooseExtract() {
    if (this.state !== 'choice') return;
    const panel = document.getElementById('extractPanel');
    if (panel) panel.style.display = 'none';
    this.finishRun('extract');
  }

  /* ---------- 调试控制台 ---------- */
  consoleEnergy() { this.player.energy += 50; this.toast('调试：能量 +50'); }
  consoleConverge() {
    const h = this.rollConverge();
    this.player.converges.push(h);
    this.toast('调试：获得汇能聚变「' + h.name + '」');
  }
  consoleStability() {
    const s = this.loadSave();
    s.stability = (s.stability || 0) + 50;
    this.saveGame(s);
    this.toast('调试：天赋点 +50（当前 ' + s.stability + '）');
  }
  consoleLevel() {
    this.pendingLevels++;
    this.openLevel();
  }

  /* ---------- 无尽模式 ---------- */
  spawnEndlessRoom(withAffix) {
    this.enemies = [];
    this.ebullets = [];
    this.pickups = [];
    this.roomState = 'fight';
    this.altar = null;
    CFG.roomW = 1200; CFG.roomH = 680; CFG.door.x = 1190;
    this.roomBig = false;
    this.player.x = 100; this.player.y = CFG.roomH / 2;
    this.revealT = 0; this.hidden = false; this.inBush = false;
    this.roomTimer = 0; this.corruption = 0; this.timerActive = false; this.roomCleared = false;
    this.waveIndex = 0; this.totalWaves = 0; this.waveT = 0; this.wavePlan = []; this.wavePending = null;
    this.weaponDropThisRoom = 0; this.healDropThisRoom = 0;
    this.runeProgress = 0; this.sealSolved = false; this.secretDoor = null;
    this.mines = [];
    this.roomBg = 'bg_zone1';
    this.terrain = { walls: [], covers: [], bushes: [], pits: [], spikes: [] };
    this.endlessWave++;
    const w = this.endlessWave;
    const ec = CFG.endless;
    const hpM = 1 + (w - 1) * ec.hpStep;
    const spdM = 1 + (w - 1) * ec.spdStep;
    const dmgM = 1 + (w - 1) * ec.dmgStep;
    if (w % ec.altarEvery === 0) {
      this.altar = { x: CFG.roomW / 2, y: CFG.roomH / 2 };
      this.roomState = 'clear';
      return;
    }
    if (w % ec.bossEvery === 0) {
      this.wavePending = { n: w, markers: [{ x: CFG.roomW * 0.62, y: CFG.roomH / 2, type: 'boss', hpM, dmgM, spdM }], t: 0.9 };
      return;
    }
    this.genTerrain({ mobs: [['chaser', 1]] });
    this.timerActive = true; this.totalWaves = 1; this.waveIndex = 1;
    const markers = [];
    if (w % ec.eliteEvery === 0) {
      markers.push({ x: CFG.roomW * 0.62, y: CFG.roomH / 2, type: 'elite', hpM, dmgM, spdM });
    }
    const n = Math.min(12, Math.round(ec.waveMobBase + (w - 1) * ec.waveMobStep));
    const types = ['chaser', 'shooter', 'mage', 'assassin', 'tank'];
    for (let i = 0; i < n; i++) {
      const type = types[Math.floor(Math.random() * types.length)];
      let x, y;
      for (let t = 0; t < 24; t++) {
        x = rand(CFG.roomW * 0.45, CFG.roomW - 60);
        y = rand(50, CFG.roomH - 50);
        if (dist2(x, y, this.player.x, this.player.y) > 200 * 200 && !this.circleBlocked(x, y, 24)) break;
      }
      markers.push({ x, y, type, hpM, dmgM, spdM });
    }
    this.wavePending = { n: w, markers, t: 0.9 };
    if (withAffix) this.beginRoomAffix();
  }

  /* ---------- 敌人构造 ---------- */
  makeEnemy(type, x, y, owner) {
    const ec = CFG.enemies[type];
    const e = {
      type, owner: owner || null, x, y, r: ec.r, hp: ec.hp, maxHp: ec.hp, speed: ec.speed,
      dmg: ec.dmg, color: ec.color, name: ec.name,
      fireT: rand(0.6, 1.6), spawnT: rand(1, 2.5), contactCd: 0,
      adds: 0, vx: 0, vy: 0, hurtT: 0, burnT: 0, burnDps: 0, slowT: 0, slowF: 0, poisonT: 0, poisonDps: 0,
      dashT: 0, dashCd: 1.5, dx: 0, dy: 0,
    };
    this.applyRoomFx(e);
    return e;
  }
  makeElite() {
    const b = CFG.elite;
    return { type: 'elite', x: CFG.roomW * 0.62, y: CFG.roomH / 2, r: b.r, hp: b.hp, maxHp: b.hp, speed: b.speed, dmg: b.dmg, color: b.color, name: b.name, fireT: 0, spawnT: 0, contactCd: 0, adds: 0, vx: 0, vy: 0, hurtT: 0, burnT: 0, burnDps: 0, slowT: 0, slowF: 0, poisonT: 0, poisonDps: 0 };
  }
  makeBoss() {
    const b = CFG.boss;
    return { type: 'boss', x: CFG.roomW * 0.62, y: CFG.roomH / 2, r: b.r, hp: b.hp, maxHp: b.hp, speed: b.speed, dmg: b.dmg, color: b.color, name: b.name, fireT: 1, spawnT: 0, contactCd: 0, adds: 0, vx: 0, vy: 0, hurtT: 0, burnT: 0, burnDps: 0, slowT: 0, slowF: 0, poisonT: 0, poisonDps: 0, dashT: 0, dashCd: 3, dx: 0, dy: 0 };
  }

  tryDash() {
    const p = this.player;
    if (this.state !== 'playing' || p.dashCd > 0 || p.dashT > 0) return;
    let dx = 0, dy = 0;
    if (!this.touchActive) {
      if (this.keys.has('KeyW')) dy -= 1;
      if (this.keys.has('KeyS')) dy += 1;
      if (this.keys.has('KeyA')) dx -= 1;
      if (this.keys.has('KeyD')) dx += 1;
    } else {
      if (this.touch.moveVec.x || this.touch.moveVec.y) { dx = this.touch.moveVec.x; dy = this.touch.moveVec.y; }
      else if (this.touch.aiming) { dx = this.touch.aimVec.x; dy = this.touch.aimVec.y; }
    }
    if (dx === 0 && dy === 0) {
      dx = this.mouse.x + (this.camX || 0) - p.x;
      dy = (this.mouse.y / CFG.squash) + (this.camY || 0) - p.y;
    }
    const l = Math.hypot(dx, dy) || 1;
    p.dx = dx / l; p.dy = dy / l;
    p.dashT = CFG.dash.time;
    this.sfx('dash');
    p.dashCd = Math.max(0.2, CFG.dash.cd * (1 + this.levelStats.dashCd + (this.derived().dashCd || 0)));
    p.iframe = Math.max(p.iframe, CFG.dash.iframe + (this.derived().dashIFrame || 0));
    if (this.derived().dashSlow) {
      for (const e of this.enemies) {
        if (dist2(e.x, e.y, p.x, p.y) < 220 * 220) { e.slowT = 2.5; e.slowF = 0.5; }
      }
    }
    this.spawnRing(p.x, p.y, '#7cf2c8');
  }

  /* ---------- 伤害 ---------- */
  hurtPlayer(dmg) {
    const p = this.player;
    if (p.iframe > 0 || this.state !== 'playing') return;
    const d = this.derived();
    p.hp -= dmg * (1 - Math.min(0.8, d.dr || 0));
    p.iframe = 0.35;
    this.sfx('hurt');
    this.shake = Math.max(this.shake, 8);
    this.revealT = 1.5;
    this.spawnRing(p.x, p.y, '#ff6b5e');
    if (p.hp <= 0) {
      if (d.deathImmune && !this.deathImmuneUsed) {
        this.deathImmuneUsed = true;
        p.hp = p.maxHp;
        p.iframe = 2;
        this.toast('不死之身：免疫本次死亡！');
        this.spawnRing(p.x, p.y, '#7cf2c8');
      } else if (d.revive && !this.revived) {
        this.revived = true;
        p.hp = Math.round(p.maxHp * 0.5);
        p.iframe = 1.5;
        this.toast('不死聚变触发：复活！');
        this.spawnRing(p.x, p.y, '#7cf2c8');
      } else {
        p.hp = 0;
        this.die();
      }
    }
  }

  hurtPlayerDirect(dmg) {
    const p = this.player;
    if (this.state !== 'playing') return;
    const d = this.derived();
    p.hp -= dmg * (1 - Math.min(0.8, d.dr || 0));
    if (p.hp <= 0) {
      if (d.deathImmune && !this.deathImmuneUsed) {
        this.deathImmuneUsed = true;
        p.hp = p.maxHp;
        p.iframe = 2;
        this.toast('不死之身：免疫本次死亡！');
      } else if (d.revive && !this.revived) {
        this.revived = true;
        p.hp = Math.round(p.maxHp * 0.5);
        p.iframe = 1.5;
        this.toast('不死聚变触发：复活！');
      } else {
        p.hp = 0;
        this.die();
      }
    }
  }

  die() {
    this.state = 'gameover';
    const pts = Math.max(1, Math.floor((this.roomIdx + 1) / 2));
    this.runStability = pts;
    this.runMetaXp = this.kills * 3 + this.roomIdx * 4 + 2;
    this.grantMetaXp(this.runMetaXp);
    const save = this.loadSave();
    save.stability = (save.stability || 0) + pts;
    this.saveGame(save);
    this.spawnShards(this.player.x, this.player.y, '#7cf2c8', 40);
  }

  finishRun(type) {
    if (this.state === 'victory' || this.state === 'gameover') return;
    const cleared = this.roomIdx + 1;
    const pts = type === 'clear' ? cleared * 2 + 5 : Math.max(2, cleared * 2);
    this.runStability = pts;
    this.victoryType = type;
    this.state = 'victory';
    this.runMetaXp = this.kills * 3 + this.roomIdx * 4 + (type === 'clear' ? 25 : 10);
    this.grantMetaXp(this.runMetaXp);
    const save = this.loadSave();
    save.stability = (save.stability || 0) + pts;
    this.saveGame(save);
  }

  killEnemy(e) {
    if (e.dead) return;      // 防重入：击杀爆炸递归的"左脚踩右脚"护栏
    e.dead = true;
    if (e.type === 'enchanter') this.dropEnchant(e, true);
    this.killDists = this.killDists || [];
    this.killDists.push(Math.hypot(e.x - this.player.x, e.y - this.player.y));
    if (this.killDists.length > 20) this.killDists.shift();
    this.addUltCharge(8);
    this.kills++;
    this.streakT = 2.5;
    this.streak = (this.streak || 0) + 1;
    if (this.streak === 3) this.bark('三连！');
    else if (this.streak === 5) this.bark('五连绝世！');
    else if (this.streak === 8) this.bark('八连超凡！');
    else if (this.streak >= 10) this.bark('十连·超神！');
    const d = this.derived();
    const p = this.player;
    p.energy += CFG.energyOnKill * (1 + (d.energyGain || 0));
    if (d.frenzy) this.frenzyT = 1.0;
    this.gainXp(CFG.xpReward[e.type] || 10);
    const heal = (d.killHeal || 0);
    if (heal > 0) p.hp = Math.min(p.maxHp, p.hp + heal);
    if (d.killExplode) this.aoeDamage(e.x, e.y, 90, d.killExplode);
    if (d.poisonExplode && e.poisonT > 0) this.aoeDamage(e.x, e.y, 90, d.poisonExplode);
    this.spawnShards(e.x, e.y, e.color, 16);
    const drp = (1 + (this.derived().dropRate || 0)) * ((this.roomFx && this.roomFx.dropMul) || 1);
    const roll = Math.random();
    const dropHeal = (x, y) => {
      if (this.healDropThisRoom >= 2) return;   // 每房间血包最多 2 个
      this.healDropThisRoom++;
      this.pickups.push({ kind: 'heal', x, y, heal: 25, r: 9, t: 0 });
    };
    if (roll < CFG.stoneDrop * drp) {
      const st = this.rollStone();
      this.pickups.push({ kind: 'stone', stone: st, sid: st.id, x: e.x, y: e.y, r: 9, t: 0, color: this.stoneColor(st) });
    } else if (roll < (CFG.stoneDrop + CFG.weaponDrop) * drp) {
      const pool = Object.keys(CFG.weapons).filter(w => !this.player.weapons.includes(w));
      if (pool.length && this.weaponDropThisRoom < 1) {
        this.weaponDropThisRoom++;
        const wid = pool[Math.floor(Math.random() * pool.length)];
        this.pickups.push({ kind: 'weapon', wid, fromEnemy: true, x: e.x, y: e.y, r: 11, t: 0, color: '#e0a14a' });
      } else {
        dropHeal(e.x, e.y);
      }
    } else if (roll < (CFG.stoneDrop + CFG.weaponDrop) * drp + 0.2) {
      dropHeal(e.x, e.y);
    }
    // 精英必掉：50% 武器 / 50% 附魔石（武器同样每房限 1）
    if (e.type === 'elite') {
      const pool = Object.keys(CFG.weapons).filter(w => !this.player.weapons.includes(w));
      if (pool.length && this.weaponDropThisRoom < 1 && Math.random() < 0.5) {
        this.weaponDropThisRoom++;
        const wid = pool[Math.floor(Math.random() * pool.length)];
        this.pickups.push({ kind: 'weapon', wid, fromEnemy: true, x: e.x, y: e.y, r: 11, t: 0, color: '#e0a14a' });
      } else {
        const st = this.rollStone();
        this.pickups.push({ kind: 'stone', stone: st, sid: st.id, x: e.x, y: e.y, r: 9, t: 0, color: this.stoneColor(st) });
      }
    }
    if (e.type === 'add' && e.owner) e.owner.adds--;
  }

  spawnShards(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), sp = rand(60, 260);
      this.particles.push({
        kind: 'shard', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(0.4, 0.9), maxLife: 0.9, size: rand(3, 7), color,
      });
    }
  }

  spawnRing(x, y, color) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      this.particles.push({
        kind: 'ring', x, y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120,
        life: 0.25, maxLife: 0.25, size: 3, color,
      });
    }
  }

  spawnSpark(x, y, color) {
    for (let i = 0; i < 5; i++) {
      const a = rand(0, TAU), sp = rand(40, 140);
      this.particles.push({
        kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.2, maxLife: 0.2, size: 2, color,
      });
    }
  }

  /* ---------- 更新 ---------- */
  updateCamera() {
    const vw = CFG.W, vh = CFG.H / CFG.squash;
    const maxX = Math.max(0, CFG.roomW - vw), maxY = Math.max(0, CFG.roomH - vh);
    this.camX = clamp(this.player.x - vw / 2, 0, maxX);
    this.camY = clamp(this.player.y - vh / 2, 0, maxY);
  }
  update(dt) {
    this.time += dt;
    this.updateCamera();
    this.frenzyT = Math.max(0, this.frenzyT - dt);
    this.toastT = Math.max(0, this.toastT - dt);
    for (let i = this.meleeFx.length - 1; i >= 0; i--) {
      this.meleeFx[i].life -= dt;
      if (this.meleeFx[i].life <= 0) this.meleeFx.splice(i, 1);
    }
    if (this.state === 'playing') {
      if (this.roomState === 'clear' && this.pendingWeapons && this.pendingWeapons.length) this.openWeaponReward();
      if (this.player.weapon && this.pendingStones && this.pendingStones.length) this.attachStone(this.player.weapon, this.pendingStones.shift());
      if (this.wavePending) { this.wavePending.t -= dt; if (this.wavePending.t <= 0) this.flushWave(); }
      if (this.ultEcho) { this.ultEcho.t -= dt; if (this.ultEcho.t <= 0) { const u = this.ultEcho; this.ultEcho = null; this.aoeDamage(u.x, u.y, u.r, u.dmg); } }
      if (this.mines && this.mines.length) {
        for (let i = this.mines.length - 1; i >= 0; i--) {
          const m = this.mines[i]; m.t += dt;
          let boom = false;
          for (const e of this.enemies) if (dist2(e.x, e.y, m.x, m.y) < (m.r + e.r) * (m.r + e.r)) { boom = true; break; }
          if (boom || m.t > 25) { if (boom) this.aoeDamage(m.x, m.y, 110, m.dmg); this.mines.splice(i, 1); }
        }
      }
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateBullets(dt);
      this.updatePickups(dt);
      this.auraTick(dt);
      this.checkRoomState(dt);
    }
    this.updateParticles(dt);
    // 过渡遮罩
    if (this.state === 'transition') {
      if (this.fadeMode === 'out') {
        this.fade = Math.min(1, this.fade + dt * 2.8);
        if (this.fade >= 1) {
          this.roomIdx++;
          this.state = 'playing';
          if (this.nextIsEndless) { this.spawnEndlessRoom(true); } else { this.spawnRoom(true); }
          this.nextIsEndless = false;
          this.fadeMode = 'in';
        }
      } else {
        this.fade = Math.max(0, this.fade - dt * 2.8);
        if (this.fade <= 0) this.fadeMode = null;
      }
    } else if (this.fadeMode === 'in') {
      this.fade = Math.max(0, this.fade - dt * 2.8);
      if (this.fade <= 0) this.fadeMode = null;
    }
    if (this.clearBanner > 0) this.clearBanner -= dt;
    this.barkT = Math.max(0, (this.barkT || 0) - dt);
    this.streakT = Math.max(0, (this.streakT || 0) - dt);
    if (this.streakT <= 0) this.streak = 0;
  }

  updatePlayer(dt) {
    const p = this.player;
    const d = this.derived();
    p.scale = clamp(1 + (d.scale || 0), 0.5, 2);
    let mx = 0, my = 0;
    let fire = false;
    if (this.touchActive) {
      mx = this.touch.moveVec.x; my = this.touch.moveVec.y;
      fire = this.touch.aiming;
    } else {
      if (this.keys.has('KeyW')) my -= 1;
      if (this.keys.has('KeyS')) my += 1;
      if (this.keys.has('KeyA')) mx -= 1;
      if (this.keys.has('KeyD')) mx += 1;
      fire = this.mouse.down;
    }
    const l = Math.hypot(mx, my);
    if (l > 0) { mx /= l; my /= l; }

    if (p.dashT > 0) {
      p.dashT -= dt;
      const dspd = CFG.dash.speed * (1 + (d.dashDist || 0));
      p.x += p.dx * dspd * dt;
      p.y += p.dy * dspd * dt;
    } else {
      const un = p.weapon ? 0 : (this.derived().unarmedMove || 0);
      const spd = CFG.player.speed * (1 + (this.derived().move || 0) + un) * (1 + this.levelStats.move) * (p.charging ? 0.4 : 1);
      p.x += mx * spd * dt;
      p.y += my * spd * dt;
    }
    p.x = clamp(p.x, 20, CFG.roomW - 20);
    p.y = clamp(p.y, 20, CFG.roomH - 20);
    this.resolveTerrain(p, p.r * (p.scale || 1));
    if (p.dashT > 0 && p.weapon === 'ram') {
      for (const e of this.enemies.slice()) {
        if ((e.ramCd || 0) > 0) continue;
        if (dist2(p.x, p.y, e.x, e.y) < (p.r + e.r + 14) * (p.r + e.r + 14)) {
          e.ramCd = 0.4;
          this.damageEnemy(e, 24, p.stones[p.weapon]);
          const dx = e.x - p.x, dy = e.y - p.y, dd = Math.hypot(dx, dy) || 1;
          e.x += dx / dd * 30; e.y += dy / dd * 30;
        }
      }
    }
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.iframe = Math.max(0, p.iframe - dt);
    p.spawnT = Math.max(0, p.spawnT - dt);
    if (d.regen) p.hp = Math.min(p.maxHp, p.hp + d.regen * dt);
    // 陷阱区
    for (const h of this.hazards) {
      if (dist2(p.x, p.y, h.x, h.y) < h.r * h.r) { this.hurtPlayer(6); break; }
    }
    // 宝箱
    if (this.chest && !this.chest.opened && dist2(p.x, p.y, this.chest.x, this.chest.y) < 50 * 50) {
      this.chest.opened = true;
      const st = this.rollStone(); st.r = Math.min(3, (st.r || 0) + 1);
      this.attachStone(p.weapon, st);
      p.energy += 40;
      p.hp = Math.min(p.maxHp, p.hp + 30);
      this.toast('宝箱：高稀有度附魔石 + 能量 40 + 生命 30！');
    }

    // 瞄准方向（触控摇杆优先）
    if (this.touchActive && this.touch.aiming) {
      p.face = Math.atan2(this.touch.aimVec.y / CFG.squash, this.touch.aimVec.x);
    } else {
      const wx = this.mouse.x + (this.camX || 0), wy = this.mouse.y / CFG.squash + (this.camY || 0);
      p.face = Math.atan2(wy - p.y, wx - p.x);
    }

    // 潜行判定（草丛）+ 计时/侵蚀
    this.revealT = Math.max(0, (this.revealT || 0) - dt);
    let inBush = false;
    for (const b of this.terrain.bushes) {
      if (dist2(p.x, p.y, b.x, b.y) < b.r * b.r) { inBush = true; break; }
    }
    this.inBush = inBush;
    this.hidden = inBush && this.revealT <= 0;
    if (this.hidden) p.hp = Math.min(p.maxHp, p.hp + 1.5 * dt);
    for (const pt of this.terrain.pits) {
      if (p.x > pt.x && p.x < pt.x + pt.w && p.y > pt.y && p.y < pt.y + pt.h) { this.toast('坠入深渊……'); this.die(); return; }
    }
    for (const sp of this.terrain.spikes) {
      if (p.x > sp.x && p.x < sp.x + sp.w && p.y > sp.y && p.y < sp.y + sp.h) { this.hurtPlayer(8); break; }
    }
    if (this.secretDoor && p.x < 70 && p.y > this.secretDoor.y && p.y < this.secretDoor.y + this.secretDoor.h) {
      this.secretDoor = null;
      const st = this.rollStone(); st.r = Math.min(3, (st.r || 0) + 1); this.attachStone(p.weapon, st);
      p.energy += 60; p.hp = Math.min(p.maxHp, p.hp + 40);
      this.toast('进入隐藏门：宝库！高稀有度附魔石 + 能量 60 + 生命 40');
    }
    if (this.timerActive && !this.roomCleared) {
      this.roomTimer += dt;
      const t = this.roomTimer;
      let st = 0;
      if (t >= 30) st += 1 + Math.floor((t - 30) / 5);
      if (t >= 60) st += 2 * (1 + Math.floor((t - 60) / 5));
      const prevC = this.corruption;
      this.corruption = Math.min(10, st);
      if (this.corruption > prevC) this.toast('侵蚀 ' + this.corruption + ' 层：每秒受到 ' + this.corruption + ' 点伤害');
      if (this.corruption > 0) this.hurtPlayerDirect(this.corruption * dt);
    }

    // 攻击
    p.fireT -= dt;
    p.atkAnim = Math.max(0, (p.atkAnim || 0) - dt);
    p.meleeCd = Math.max(0, p.meleeCd - dt);
    const wp = p.weapon ? CFG.weapons[p.weapon] : null;
    // 蓄力：按住积攒（移速降到 40%），松手释放
    const chargeW = wp ? !!wp.charge : true;
    if (chargeW) {
      const ctMax = (wp && wp.chargeTime) || (wp ? 1.5 : 0.3);
      if (!p.charging && fire && p.fireT <= 0 && p.meleeCd <= 0) { p.charging = true; p.chargeT = 0; }
      if (p.charging) {
        if (fire) {
          p.chargeT = Math.min(ctMax, (p.chargeT || 0) + dt);
        } else {
          const cf = Math.min(1, (p.chargeT || 0) / ctMax);
          p.charging = false; p.chargeT = 0;
          this.releaseCharge(cf, wp);
          if (wp) { if (wp.melee) p.meleeCd = wp.cd; else p.fireT = wp.interval / (1 + (d.fireRate || 0) + this.levelStats.fireRate); }
          else p.meleeCd = CFG.unarmed.cd;
        }
      }
    }
    if (!chargeW && fire && p.fireT <= 0) {
      this.revealT = 1.5;
      p.atkAnim = 0.12;
      this.sfx('shoot');
      if (wp && wp.special) {
        p.fireT = wp.interval || 0.6;
        this.fireSpecial(wp);
      } else if (!wp || wp.melee) {
        const cd = wp ? wp.cd : (CFG.unarmed.cd / (1 + (this.derived().unarmedRate || 0)));
        if (p.meleeCd <= 0) {
          p.meleeCd = cd;
          if (wp) this.tryMelee(p.weapon); else this.tryUnarmed();
        }
      } else {
        const interval = wp.interval / (1 + (d.fireRate || 0) + this.levelStats.fireRate) * (this.frenzyT > 0 ? 0.6 : 1);
        p.fireT = interval;
        let count = (wp.pellets || 1) + (d.shots || 0);
        let spreadBase = (wp.spread || 0.05) * (1 + (d.spread || 0));
        if (d.pellets) { count = d.pellets; spreadBase = 0.35; }
        for (let s = 0; s < count; s++) {
          const off = count > 1 ? (s - (count - 1) / 2) * (d.pellets ? 0.14 : 0.08) : 0;
          const a = p.face + off + rand(-spreadBase, spreadBase);
          const stone = p.stones[p.weapon];
          const pr = p.r * (p.scale || 1);
          this.bullets.push({
            x: p.x + Math.cos(p.face) * (pr + 6),
            y: p.y + Math.sin(p.face) * (pr + 6),
            vx: Math.cos(a) * wp.speed * (1 + (d.bulletSpeed || 0) + this.levelStats.bulletSpeed),
            vy: Math.sin(a) * wp.speed * (1 + (d.bulletSpeed || 0) + this.levelStats.bulletSpeed),
            r: (wp.r || 4) + (d.bulletSize || 0), dmg: wp.dmg, t: 0,
            pierce: (wp.pierce || 0) + (d.pierce || 0), lastHit: null, bounce: d.bounce || 0,
            explode: wp.explode || 0, homing: !!wp.homing, boomerang: !!wp.boomerang,
            color: stone ? this.stoneColor(stone) : null,
          });
          this.particles.push({ kind: 'spark', x: p.x + Math.cos(p.face) * (pr + 10), y: p.y + Math.sin(p.face) * (pr + 10), vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.08, maxLife: 0.08, size: 3, color: '#ffe9a0' });
        }
      }
    }
    // 自动炮台
    if (d.autoShot) {
      this.autoT -= dt;
      if (this.autoT <= 0 && this.enemies.length) {
        this.autoT = d.autoShot;
        let best = null, bd = Infinity;
        for (const e of this.enemies) {
          const dd = dist2(e.x, e.y, p.x, p.y);
          if (dd < bd) { bd = dd; best = e; }
        }
        if (best && bd < 620 * 620) {
          const a = Math.atan2(best.y - p.y, best.x - p.x);
          const pr = p.r * (p.scale || 1);
          this.bullets.push({
            x: p.x + Math.cos(a) * (pr + 6), y: p.y + Math.sin(a) * (pr + 6),
            vx: Math.cos(a) * CFG.gun.speed * (1 + (d.bulletSpeed || 0) + this.levelStats.bulletSpeed),
            vy: Math.sin(a) * CFG.gun.speed * (1 + (d.bulletSpeed || 0) + this.levelStats.bulletSpeed),
            r: CFG.gun.r + (d.bulletSize || 0), dmg: CFG.gun.dmg, t: 0,
            pierce: d.pierce || 0, lastHit: null, bounce: d.bounce || 0, color: '#ffd27c',
          });
        }
      }
    }

    // 门（撤离 / 推进 / 结算 / 无尽）
    if (this.roomState === 'clear') {
      const def = CFG.rooms[this.roomIdx];
      const preBossWave = this.endless && this.endlessWave > 0 && this.endlessWave % 10 === 9;
      const topDoor = (def && def.staging) || preBossWave;
      if (topDoor && p.y < 40 && Math.abs(p.x - CFG.roomW / 2) < 60) {
        this.openExtractChoice();
        return;
      }
      if (p.x > CFG.door.x - 30 && p.y > CFG.door.y0 && p.y < CFG.door.y1) {
        if (this.endless && this.roomIdx >= CFG.rooms.length - 1) {
          this.state = 'transition';
          this.fadeMode = 'out';
          this.nextIsEndless = true;
        } else {
          const next = CFG.rooms[this.roomIdx + 1];
          if (!next || next.extract) {
            if (this.endless) {
              this.state = 'transition';
              this.fadeMode = 'out';
              this.nextIsEndless = true;
            } else {
              this.finishRun('clear');
            }
          } else if (!this.endless && def && def.mobs && !def.elite && !def.boss) {
            this.openRoomChoice();
            return;
          } else {
            this.state = 'transition';
            this.fadeMode = 'out';
            this.nextIsEndless = false;
          }
        }
      }
    }
  }

  /* ---------- 通关后的下一间房选择 ---------- */
  openRoomChoice() {
    if (this.state !== 'playing') return;
    // 只允许向前 1~3 间（不回头、不跳过 Boss/撤离），够不着就少给
    const pool = [1, 2, 3].map(k => this.roomIdx + k).filter(i => i > this.roomIdx && i < 10 && i < CFG.rooms.length);
    const opts = [];
    while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    this.roomOptions = opts;
    this.state = 'roomChoice';
    this.renderRoomChoice();
    const panel = document.getElementById('roomChoicePanel');
    if (panel) panel.style.display = 'flex';
  }
  renderRoomChoice() {
    const panel = document.getElementById('roomChoicePanel');
    if (!panel) return;
    const cards = panel.querySelectorAll('.card');
    for (let i = 0; i < cards.length; i++) {
      const ri = this.roomOptions[i];
      const card = cards[i];
      if (ri === undefined) { card.style.display = 'none'; continue; }
      card.style.display = 'flex';
      const d = CFG.rooms[ri];
      card.querySelector('.nm').textContent = d.name;
      card.querySelector('.dc').textContent = d.altar ? '汇能聚变三选一' : d.shop ? '花能量买东西' : d.treasure ? '高稀有度附魔石宝箱' : d.reforge ? '重随已选大招强化' : d.elite ? '精英 + 2 暴徒' : d.hazard ? '深渊尖刺 + 3 波怪' : '战斗（' + (d.waves || 1) + ' 波）';
    }
  }
  chooseRoomOption(i) {
    if (this.state !== 'roomChoice') return;
    const ri = this.roomOptions[i];
    if (ri === undefined) return;
    this.state = 'transition';
    this.fadeMode = 'out';
    this.nextIsEndless = false;
    this.roomIdx = ri - 1;
    const panel = document.getElementById('roomChoicePanel');
    if (panel) panel.style.display = 'none';
    this.toast('前往：' + CFG.rooms[ri].name);
  }

  updateEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies) {
      e.hurtT = Math.max(0, e.hurtT - dt);
      e.atkAnim = Math.max(0, (e.atkAnim || 0) - dt);
      e.ramCd = Math.max(0, (e.ramCd || 0) - dt);
      e.contactCd = Math.max(0, e.contactCd - dt);
      e.slowT = Math.max(0, (e.slowT || 0) - dt);
      if (e.burnT > 0) {
        e.burnT -= dt;
        e.hp -= (e.burnDps || 5) * dt;
        if (e.hp <= 0) {
          const idx = this.enemies.indexOf(e);
          if (idx >= 0) {
            this.enemies.splice(idx, 1);
            this.killEnemy(e);
          }
          continue;
        }
      }
      if (e.poisonT > 0) {
        e.poisonT -= dt;
        e.hp -= (e.poisonDps || 4) * dt;
        if (e.hp <= 0) {
          const idx = this.enemies.indexOf(e);
          if (idx >= 0) {
            this.enemies.splice(idx, 1);
            this.killEnemy(e);
          }
          continue;
        }
      }
      const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
      const nx = (p.x - e.x) / d, ny = (p.y - e.y) / d;
      let vx = 0, vy = 0;
      const los = this.hasLOS(e.x, e.y, p.x, p.y);
      const hidden = this.hidden;
      if (hidden) {
        // 丢失目标：随机游走搜索
        if ((e.searchT || 0) <= 0 || Math.hypot((e.sx || 0) - e.x, (e.sy || 0) - e.y) < 24) {
          e.sx = rand(60, CFG.roomW - 60); e.sy = rand(60, CFG.roomH - 60);
          e.searchT = rand(1.2, 2.8);
        }
        e.searchT -= dt;
        const sd = Math.hypot(e.sx - e.x, e.sy - e.y) || 1;
        vx = (e.sx - e.x) / sd * e.speed * 0.55;
        vy = (e.sy - e.y) / sd * e.speed * 0.55;
      }

      if (e.type === 'enchanter') {
        e.escapeT -= dt;
        if (e.escapeT <= 0) { this.enchanterEscape(e); continue; }
        e.fleeT = (e.fleeT || 0) - dt;
        if (e.fleeT <= 0) {
          let bestA = Math.atan2(e.y - p.y, e.x - p.x), bestScore = -99999;
          for (let k = 0; k < 12; k++) {
            const a = k / 12 * TAU;
            const tx = e.x + Math.cos(a) * 70, ty = e.y + Math.sin(a) * 70;
            if (tx < 50 || tx > CFG.roomW - 50 || ty < 50 || ty > CFG.roomH - 50) continue;
            if (this.circleBlocked(e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, e.r + 4)) continue;
            const score = (Math.cos(a) * (e.x - p.x) + Math.sin(a) * (e.y - p.y)) + Math.random() * 60;
            if (score > bestScore) { bestScore = score; bestA = a; }
          }
          e.fleeA = bestA; e.fleeT = 0.45;
        }
        vx = Math.cos(e.fleeA) * e.speed; vy = Math.sin(e.fleeA) * e.speed;
      }

      if (e.type === 'chaser' || e.type === 'add' || e.type === 'elite' || e.type === 'tank') {
        if (!hidden) { vx = nx * e.speed; vy = ny * e.speed; }
      } else if (e.type === 'assassin') {
        if (!hidden) {
          if (e.dashT > 0) {
            e.dashT -= dt;
            vx = e.dx * 520; vy = e.dy * 520;
          } else {
            e.dashCd = Math.max(0, (e.dashCd === undefined ? 2 : e.dashCd) - dt);
            const want = 190;
            if (d > want + 30) { vx = nx * e.speed; vy = ny * e.speed; }
            else if (d < want - 30) { vx = -nx * e.speed * 0.7; vy = -ny * e.speed * 0.7; }
            else { vx = -ny * e.speed * 0.8; vy = nx * e.speed * 0.8; }
            if (e.dashCd <= 0 && d < 420 && d > 90) {
              e.dashCd = CFG.enemies.assassin.dashCd;
              e.dashT = 0.22;
              e.atkAnim = 0.15;
              e.dx = nx; e.dy = ny;
            }
          }
        }
      } else if (e.type === 'boss') {
        if (!hidden) {
          if (e.dashT > 0) {
            e.dashT -= dt;
            vx = e.dx * 420; vy = e.dy * 420;
          } else {
            e.dashCd = Math.max(0, e.dashCd - dt);
            if (d > 300) { vx = nx * e.speed; vy = ny * e.speed; }
            else if (d < 170) { vx = -nx * e.speed * 0.8; vy = -ny * e.speed * 0.8; }
            else { vx = -ny * e.speed * 0.5; vy = nx * e.speed * 0.5; }
            e.fireT -= dt;
            if (e.fireT <= 0 && d < 660 && los) {
              e.fireT = CFG.boss.fireCd * ((this.roomFx && this.roomFx.fireCdMul) || 1);
              e.atkAnim = 0.18;
              const a = Math.atan2(ny, nx);
              this.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * CFG.boss.bulletSpeed, vy: Math.sin(a) * CFG.boss.bulletSpeed, r: 6, dmg: e.dmg, color: '#7cf2c8', t: 0 });
            }
            if (e.dashCd <= 0 && d > 130 && d < 520 && los) {
              e.dashCd = CFG.boss.dashCd;
              e.dashT = 0.45;
              e.atkAnim = 0.2;
              e.dx = nx; e.dy = ny;
            }
          }
        }
      } else if (e.type === 'shooter') {
        if (!hidden) {
          const [kmin, kmax] = CFG.enemies.shooter.keep;
          if (d > kmax) { vx = nx * e.speed; vy = ny * e.speed; }
          else if (d < kmin) { vx = -nx * e.speed; vy = -ny * e.speed; }
          else { vx = -ny * e.speed * 0.55; vy = nx * e.speed * 0.55; }  // 侧移
          e.fireT -= dt;
          if (e.fireT <= 0 && d < 620 && los) {
            e.fireT = CFG.enemies.shooter.fireCd * ((this.roomFx && this.roomFx.fireCdMul) || 1);
            e.atkAnim = 0.15;
            const a = Math.atan2(ny, nx);
            this.ebullets.push({
              x: e.x, y: e.y, vx: Math.cos(a) * CFG.enemies.shooter.bulletSpeed,
              vy: Math.sin(a) * CFG.enemies.shooter.bulletSpeed,
              r: 5, dmg: e.dmg, color: '#ff8a6a', t: 0,
            });
          }
        }
      } else if (e.type === 'mage') {
        if (!hidden) {
          const kd = CFG.enemies.mage.keepDist;
          if (d > kd + 40) { vx = nx * e.speed; vy = ny * e.speed; }
          else if (d < kd - 40) { vx = -nx * e.speed; vy = -ny * e.speed; }
          else { vx = -ny * e.speed * 0.4; vy = nx * e.speed * 0.4; }
          e.spawnT -= dt;
          if (e.spawnT <= 0 && e.adds < CFG.enemies.mage.maxAdds) {
            e.spawnT = CFG.enemies.mage.spawnCd;
            e.atkAnim = 0.2;
            e.adds++;
            const a = rand(0, TAU);
            this.enemies.push(this.makeEnemy('add', e.x + Math.cos(a) * 34, e.y + Math.sin(a) * 34, e));
          }
        }
      }

      // 同族分离
      for (const o of this.enemies) {
        if (o === e) continue;
        const dd = Math.hypot(o.x - e.x, o.y - e.y);
        if (dd > 0 && dd < (e.r + o.r) + 6) {
          const pxn = (e.x - o.x) / dd, pyn = (e.y - o.y) / dd;
          e.x += pxn * 30 * dt * 4; e.y += pyn * 30 * dt * 4;
        }
      }

      const sf = e.slowT > 0 ? (1 - (e.slowF || 0.4)) : 1;
      e.x = clamp(e.x + vx * dt * sf, 22, CFG.roomW - 22);
      e.y = clamp(e.y + vy * dt * sf, 22, CFG.roomH - 22);
      this.resolveTerrain(e, e.r);
      // 地形杀：深渊
      let fell = false;
      for (const pt of this.terrain.pits) {
        if (e.x > pt.x && e.x < pt.x + pt.w && e.y > pt.y && e.y < pt.y + pt.h) { fell = true; break; }
      }
      if (fell) {
        const idx = this.enemies.indexOf(e);
        if (idx >= 0) { this.enemies.splice(idx, 1); this.killEnemy(e); }
        continue;
      }
      for (const sp of this.terrain.spikes) {
        if (e.x > sp.x && e.x < sp.x + sp.w && e.y > sp.y && e.y < sp.y + sp.h) {
          e.hp -= 12 * dt; e.hurtT = 0.08;
          if (e.hp <= 0) { const idx = this.enemies.indexOf(e); if (idx >= 0) { this.enemies.splice(idx, 1); this.killEnemy(e); } }
          break;
        }
      }
      if (e.dead) continue;

      // 接触伤害
      if (d < p.r * (p.scale || 1) + e.r + 4 && e.contactCd <= 0) {
        this.hurtPlayer(e.dmg);
        e.contactCd = 0.6;
        e.atkAnim = 0.15;
        const th = this.derived().thorns;
        if (th) this.damageEnemy(e, th, null, -99);
      }
    }
  }

  updateBullets(dt) {
    const p = this.player;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.boomerang && b.t > 0.4) {
        const a = Math.atan2(p.y - b.y, p.x - b.x);
        const sp = Math.hypot(b.vx, b.vy) || 1;
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
        if (dist2(b.x, b.y, p.x, p.y) < 30 * 30) { this.bullets.splice(i, 1); continue; }
      }
      if (b.homing && this.enemies.length) {
        let best = null, bd = Infinity;
        for (const e of this.enemies) {
          if (e === b.lastHit) continue;
          const dd = dist2(b.x, b.y, e.x, e.y);
          if (dd < bd) { bd = dd; best = e; }
        }
        if (best && bd < 500 * 500) {
          const spd = Math.hypot(b.vx, b.vy) || 1;
          let da = Math.atan2(best.y - b.y, best.x - b.x) - Math.atan2(b.vy, b.vx);
          while (da > Math.PI) da -= TAU;
          while (da < -Math.PI) da += TAU;
          const na = Math.atan2(b.vy, b.vx) + clamp(da, -3 * dt, 3 * dt);
          b.vx = Math.cos(na) * spd;
          b.vy = Math.sin(na) * spd;
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
      if (b.x < 0 || b.x > CFG.roomW || b.y < 0 || b.y > CFG.roomH) {
        if (b.bounce > 0) {
          b.bounce--;
          if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
          if (b.x > CFG.roomW) { b.x = CFG.roomW; b.vx = -Math.abs(b.vx); }
          if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
          if (b.y > CFG.roomH) { b.y = CFG.roomH; b.vy = -Math.abs(b.vy); }
        } else {
          this.bullets.splice(i, 1);
          continue;
        }
      }
      if (b.t > 2.5) { this.bullets.splice(i, 1); continue; }
      const blk = this.blockAt(b.x, b.y);
      if (blk) {
        this.spawnSpark(b.x, b.y, b.color || '#fff2b0');
        this.damageProp(blk, b.dmg || 10);
        this.bullets.splice(i, 1);
        continue;
      }
      let hit = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (e === b.lastHit) continue;
        if (dist2(b.x, b.y, e.x, e.y) < (e.r + b.r) * (e.r + b.r)) {
          const stone = this.player.stones[this.player.weapon];
          const ultWas = this.ultCasting;
          if (b.ult) this.ultCasting = true;
          this.damageEnemy(e, b.dmg, stone);
          if (b.explode) this.aoeDamage(b.x, b.y, 70, b.explode);
          const d2 = this.derived();
          if (d2.split) {
            for (let s = 0; s < d2.split; s++) {
              const a = rand(0, TAU);
              this.bullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * CFG.gun.speed * 0.7, vy: Math.sin(a) * CFG.gun.speed * 0.7, r: 3, dmg: b.dmg * 0.5, t: 0, pierce: 0, lastHit: null, bounce: 0, color: '#e0a14a' });
            }
          }
          if (d2.hitExplode) this.aoeDamage(b.x, b.y, 80, d2.hitExplode);
          if (b.ult) this.ultCasting = ultWas;
          if (b.pierce > 0) { b.pierce--; b.lastHit = e; }
          else { hit = true; }
          break;
        }
      }
      if (hit) this.bullets.splice(i, 1);
    }
    for (let i = this.ebullets.length - 1; i >= 0; i--) {
      const b = this.ebullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
      if (b.x < 0 || b.x > CFG.roomW || b.y < 0 || b.y > CFG.roomH || b.t > 4) {
        this.ebullets.splice(i, 1); continue;
      }
      const eblk = this.blockAt(b.x, b.y);
      if (eblk) {
        this.spawnSpark(b.x, b.y, '#ff8a6a');
        this.damageProp(eblk, 12);
        this.ebullets.splice(i, 1); continue;
      }
      if (dist2(b.x, b.y, p.x, p.y) < (p.r * (p.scale || 1) + b.r) * (p.r * (p.scale || 1) + b.r)) {
        this.hurtPlayer(b.dmg);
        this.spawnSpark(b.x, b.y, '#ff6b5e');
        this.ebullets.splice(i, 1);
      }
    }
  }

  updatePickups(dt) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      k.t += dt;
      const rng = p.r + k.r + 8 + (this.derived().magnet || 0);
      if (dist2(k.x, k.y, p.x, p.y) < rng * rng) {
        if (k.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + k.heal);
          this.spawnRing(k.x, k.y, '#3fd6a0');
        } else if (k.kind === 'weapon') {
          if (k.t < 1.2) { continue; }   // 丢弃后短暂不可拾取
          if (this.pendingWeapons.length < 2) {
            this.pendingWeapons.push(k.wid);
            this.toast('拾取武器：' + CFG.weapons[k.wid].name + '（房间结束后选择）');
          }
          this.spawnRing(k.x, k.y, '#e0a14a');
        } else if (k.kind === 'stone') {
          this.attachStone(p.weapon, k.stone || k.sid);
          this.spawnRing(k.x, k.y, k.color);
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  checkRoomState(dt) {
    if (this.roomState !== 'fight') return;
    if (this.wavePending) return;
    if (this.enemies.length > 0) { this.waveT = 0; return; }
    if (this.waveIndex < this.totalWaves) {
      this.waveT += (dt || 0);
      if (this.waveT >= 0.6) { this.waveT = 0; this.spawnWave(this.waveIndex + 1); }
      return;
    }
    this.roomState = 'clear';
    this.roomCleared = true;
    this.clearBanner = 1.4;
    if (this.timerActive) this.lastBattleTime = this.roomTimer;
    if (this.timerActive && this.roomTimer <= 35) {
      this.player.energy += 15;
      this.toast('快速通关（' + this.roomTimer.toFixed(1) + 's）：能量 +15');
    }
    // 波次结束：结算本房间掉落的武器
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      if (k.kind === 'weapon' && k.fromEnemy) {
        this.pendingWeapons.push(k.wid);
        this.pickups.splice(i, 1);
      }
    }
    if (this.pendingWeapons.length) this.openWeaponReward();
  }

  openWeaponReward() {
    if (this.state !== 'playing' && this.state !== 'clear') return;
    const wid = this.pendingWeapons.shift();
    if (!wid) return;
    const p = this.player;
    if (p.weapons.includes(wid)) {
      p.energy += 10;
      this.toast('已拥有该武器，转化能量 +10');
      if (this.pendingWeapons.length) this.openWeaponReward();
      return;
    }
    if (p.weapons.length < 2) {
      p.weapons.push(wid);
      p.weapon = wid;
      this.toast('获得武器「' + CFG.weapons[wid].name + '」（Q 切换）');
      if (this.pendingWeapons.length) this.openWeaponReward();
    } else {
      this.openWeaponChoice(wid);
    }
  }

  auraTick(dt) {
    const d = this.derived();
    if (!d.aura) return;
    const p = this.player;
    for (const e of this.enemies) {
      if (dist2(e.x, e.y, p.x, p.y) < 110 * 110) {
        e.hp -= d.aura * dt;
        e.hurtT = 0.1;
        if (d.auraSlow) { e.slowT = 0.3; e.slowF = d.auraSlow; }
        if (e.hp <= 0) {
          const idx = this.enemies.indexOf(e);
          if (idx >= 0) {
            this.enemies.splice(idx, 1);
            this.killEnemy(e);
          }
        }
      }
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life -= dt;
      if (q.life <= 0) { this.particles.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vx *= 0.94; q.vy *= 0.94;
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { this.floaters.splice(i, 1); continue; }
      f.y += f.vy * dt;
      f.vy *= 0.96;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 40);
  }

  /* ---------- 渲染 ---------- */
  loop(now) {
    try {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.state !== 'title') this.update(dt);
      this.render();
      this.updateHud();
    } catch (err) {
      const el = document.getElementById('info');
      if (el) el.textContent = '运行错误：' + (err && err.message ? err.message : err);
    }
    requestAnimationFrame(this.loop);
  }

  render() {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, CFG.W, CFG.H);
    const sh = this.shake || 0;
    if (sh > 0) c.translate(rand(-sh, sh), rand(-sh, sh));
    const s = CFG.squash;
    c.save();
    c.scale(1, s);
    c.translate(-(this.camX || 0), -(this.camY || 0));
    this.renderWorld(c, s);
    c.restore();
    if (this.roomBig) this.renderMinimap(c);
    // 伤害数字（屏幕空间绘制，避免被压扁）
    for (const f of this.floaters) {
      const a = Math.max(0, f.life / f.maxLife);
      c.globalAlpha = a;
      c.font = 'bold ' + f.size + 'px "Microsoft YaHei"';
      c.textAlign = 'center';
      c.fillStyle = f.color;
      c.fillText(f.text, f.x - (this.camX || 0), (f.y - (this.camY || 0)) * s);
    }
    c.globalAlpha = 1;
    // 暗角
    const vg = c.createRadialGradient(CFG.W / 2, CFG.H / 2, CFG.H * 0.35, CFG.W / 2, CFG.H / 2, CFG.W * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    c.fillStyle = vg;
    c.fillRect(0, 0, CFG.W, CFG.H);
    this.renderTouchUI(c);
    // HUD 文本由 DOM 承担；画布内画过渡遮罩
    if (this.fade > 0) {
      c.fillStyle = `rgba(10,12,24,${this.fade})`;
      c.fillRect(0, 0, CFG.W, CFG.H);
    }
    if (this.state === 'clear' && this.clearBanner > 0) {
      c.fillStyle = 'rgba(124,242,200,0.9)';
      c.font = 'bold 30px "Microsoft YaHei"';
      c.textAlign = 'center';
      c.fillText('房间肃清 · 走右侧发光门', CFG.W / 2, CFG.H / 2 - 60);
    }
    if (this.barkT > 0) {
      c.globalAlpha = Math.min(1, this.barkT);
      c.fillStyle = '#ffd27c'; c.font = 'bold 34px "Microsoft YaHei"'; c.textAlign = 'center';
      c.fillText(this.barkMsg, CFG.W / 2, 150);
      c.globalAlpha = 1;
    }
    if (this.toastT > 0) {
      c.fillStyle = 'rgba(232,236,255,' + Math.min(1, this.toastT) + ')';
      c.font = 'bold 18px "Microsoft YaHei"';
      c.textAlign = 'center';
      c.fillText(this.toastMsg, CFG.W / 2, CFG.H - 70);
    }
  }

  /* ---------- 附魔怪 → 掉一颗高阶附魔石（与附魔石统一） ---------- */
  rollStoneWeighted(hpFrac) {
    const w = hpFrac > 0.8 ? [5, 15, 25, 30, 25] : hpFrac > 0.5 ? [15, 25, 30, 20, 10] : hpFrac > 0.2 ? [30, 30, 25, 12, 3] : [45, 30, 18, 6, 1];
    let r = Math.random() * w.reduce((a, b) => a + b, 0), qi = 0;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) { qi = i; break; } }
    const ids = Object.keys(CFG.stones);
    const id = ids[Math.floor(Math.random() * ids.length)];
    return { id, r: Math.min(4, qi), parts: [id] };
  }
  rollEnchanter() {
    if (this.enchanterLeft <= 0 || this.enchantDropped) return;
    const chance = 0.2 + 0.15 * this.enchanterPity;
    if (Math.random() < chance) { this.enchanterPity = 0; this.spawnEnchanter(); }
    else this.enchanterPity++;
  }
  spawnEnchanter() {
    if (this.enchanterLeft <= 0 || this.enchantDropped) return;
    this.enchanterLeft--;
    let x = CFG.roomW * 0.7, y = CFG.roomH / 2;
    for (let i = 0; i < 30; i++) {
      x = rand(CFG.roomW * 0.5, CFG.roomW - 80); y = rand(60, CFG.roomH - 60);
      if (!this.circleBlocked(x, y, 20) && dist2(x, y, this.player.x, this.player.y) > 220 * 220) break;
    }
    const e = this.makeEnemy('enchanter', x, y, null);
    e.escapeT = 30;
    this.enemies.push(e);
    this.toast('附魔怪出现了！30 秒内击败它（逃跑时按剩余血量掉附魔石）');
  }
  dropEnchant(e, killed) {
    if (this.enchantDropped) return;
    this.enchantDropped = true;
    const frac = killed ? 1 : Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
    const st = this.rollStoneWeighted(frac);
    this.pickups.push({ kind: 'stone', stone: st, sid: st.id, x: e.x, y: e.y, r: 12, t: 0, color: this.stoneColor(st) });
    this.toast('附魔怪掉落附魔石：' + this.stoneLabel(st));
  }
  enchanterEscape(e) {
    const idx = this.enemies.indexOf(e);
    if (idx >= 0) this.enemies.splice(idx, 1);
    e.dead = true;
    this.dropEnchant(e, false);
    this.toast('附魔怪逃走了……留下了附魔石');
  }

  /* ---------- 大招系统（充能 / 武断·技巧 / 强化三选一 / F 释放） ---------- */
  /* ---------- WebAudio 合成音效（无外部素材、无 BGM） ---------- */
  sfx(kind) {
    if (!this.audio) return;
    try {
      const A = this.audio;
      if (A.state === 'suspended') A.resume();
      const now = A.currentTime;
      const o = A.createOscillator(), g = A.createGain();
      let f0 = 440, f1 = 220, dur = 0.08, type = 'square', vol = 0.045;
      if (kind === 'shoot') { f0 = 900; f1 = 300; dur = 0.05; vol = 0.03; }
      else if (kind === 'hit') { f0 = 240; f1 = 120; dur = 0.05; type = 'triangle'; vol = 0.045; }
      else if (kind === 'hurt') { f0 = 200; f1 = 70; dur = 0.18; type = 'sawtooth'; vol = 0.07; }
      else if (kind === 'dash') { f0 = 300; f1 = 900; dur = 0.12; type = 'sine'; vol = 0.045; }
      else if (kind === 'boom') { f0 = 120; f1 = 40; dur = 0.25; type = 'sawtooth'; vol = 0.08; }
      else if (kind === 'ult') { f0 = 220; f1 = 880; dur = 0.35; type = 'sawtooth'; vol = 0.065; }
      else if (kind === 'pick') { f0 = 600; f1 = 1000; dur = 0.08; type = 'sine'; vol = 0.045; }
      o.type = type;
      o.frequency.setValueAtTime(f0, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(A.destination);
      o.start(now); o.stop(now + dur + 0.02);
    } catch (e) { /* silent */ }
  }
  bark(msg) { this.barkMsg = msg; this.barkT = 1.6; }
  addUltCharge(v) {
    if (this.state !== 'playing' || this.ultReady || this.ultCasting) return;
    this.ultCharge = Math.min(100, (this.ultCharge || 0) + v);
    if (this.ultCharge >= 100) this.openUltChoice();
  }
  ultName() {
    const p = this.player;
    const wid = p.weapon || 'unarmed';
    const st = p.weapon ? p.stones[p.weapon] : null;
    const so = this.stoneObj(st);
    const el = so ? (CFG.ultElNames[so.id] || so.name || '') : '';
    return (el ? el + '·' : '') + (CFG.ultNames[wid] || '拳气爆发');
  }
  ultDescText() {
    const p = this.player;
    const wid = p.weapon || 'unarmed';
    const st = p.weapon ? p.stones[p.weapon] : null;
    const parts = st ? (this.stoneObj(st).parts || [this.stoneObj(st).id]) : [];
    let d = '「' + this.ultName() + '」' + (CFG.ultDesc[wid] || CFG.ultDesc.unarmed);
    for (const it of parts) if (CFG.ultElDesc[it]) d += ' + ' + CFG.ultElDesc[it];
    const enh = Object.keys(this.ultEnh || {});
    if (enh.length) {
      const all = [].concat(CFG.ultEnh.bruiser, CFG.ultEnh.finesse);
      d += ' ｜ 强化：' + enh.map(id => { const o = all.find(x => x.id === id); return o ? o.name : id; }).join('、');
    }
    return d;
  }
  openUltChoice() {
    if (this.state !== 'playing') return;
    // 每次满槽都按最近 8 杀距离重新判定风格（不再一局锁死）
    {
      const kd = (this.killDists || []).slice(-8);
      const avg = kd.length ? kd.reduce((a, b) => a + b, 0) / kd.length : 999;
      this.ultStyle = avg <= 260 ? 'bruiser' : 'finesse';
    }
    const pool = CFG.ultEnh[this.ultStyle].filter(o => !this.ultEnh[o.id]);
    if (!pool.length) { this.ultReady = true; return; }
    const opts = [];
    while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    this.ultOptions = opts;
    this.state = 'ultChoice';
    this.renderUltChoice();
    const panel = document.getElementById('ultPanel');
    if (panel) panel.style.display = 'flex';
  }
  renderUltChoice() {
    const panel = document.getElementById('ultPanel');
    if (!panel) return;
    const sl = panel.querySelector('#ultStyleLabel');
    if (sl) sl.textContent = this.ultStyle === 'bruiser' ? '武断（近距）' : '技巧（远程）';
    const cards = panel.querySelectorAll('.card');
    for (let i = 0; i < cards.length; i++) {
      const o = this.ultOptions[i];
      const card = cards[i];
      if (!o) { card.style.display = 'none'; continue; }
      card.style.display = 'flex';
      card.querySelector('.nm').textContent = o.name;
      card.querySelector('.dc').textContent = o.desc;
      const q = card.querySelector('.q');
      if (q) q.textContent = this.ultStyle === 'bruiser' ? '武断' : '技巧';
    }
  }
  chooseUltEnh(i) {
    if (this.state !== 'ultChoice') return;
    const o = this.ultOptions[i];
    if (!o) return;
    this.ultEnh[o.id] = 1;
    this.ultReady = true;
    this.state = 'playing';
    const panel = document.getElementById('ultPanel');
    if (panel) panel.style.display = 'none';
    this.toast('大招强化：' + o.name);
  }
  skipUltChoice() {
    if (this.state !== 'ultChoice') return;
    this.ultReady = true;
    this.state = 'playing';
    const panel = document.getElementById('ultPanel');
    if (panel) panel.style.display = 'none';
  }
  castUlt() {
    if (this.state !== 'playing' || this.ultCharge < 100) return;
    const p = this.player;
    const wid = p.weapon || 'unarmed';
    const st = p.weapon ? (p.stones[p.weapon] || null) : null;
    const sParts = st ? (this.stoneObj(st).parts || [this.stoneObj(st).id]) : [];
    const E = this.ultEnh || {};
    const mul = 1 + 0.3 * (E.brange || 0) + 0.35 * (E.fwide || 0) + 0.4 * (E.faim || 0);
    const cnt = 1 + 0.5 * (E.fvolley || 0);
    this.ultCharge = 0; this.ultReady = false; this.revealT = 1.5;
    this.shake = Math.max(this.shake, 10);
    this.sfx('ult');
    this.ultCasting = true;
    this.toast('大招 · ' + this.ultName() + '！');
    const addB = (o) => this.bullets.push(Object.assign({ x: p.x, y: p.y, vx: 0, vy: 0, r: 4, dmg: 10, t: 0, pierce: 0, lastHit: null, bounce: 0, explode: 0, homing: false, color: st ? this.stoneColor(st) : '#ffe9a0' }, o));
    const beforeCount = this.bullets.length;
    const cx = p.x, cy = p.y;
    if (wid === 'pistol') {
      const n = Math.round(8 * cnt);
      for (let i = 0; i < n; i++) { const a = i / n * TAU; addB({ vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, dmg: 20 * mul, r: 5, homing: true }); }
    } else if (wid === 'smg') {
      const n = Math.round(30 * cnt);
      for (let i = 0; i < n; i++) { const a = i / n * TAU; addB({ vx: Math.cos(a) * 680, vy: Math.sin(a) * 680, dmg: 9 * mul, r: 3 }); }
    } else if (wid === 'shotgun') {
      const n = Math.round(20 * cnt);
      for (let i = 0; i < n; i++) { const a = p.face + (i / Math.max(1, n - 1) - 0.5) * 1.7; addB({ vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, dmg: 14 * mul, r: 4 }); }
    } else if (wid === 'sniper') {
      addB({ x: cx + Math.cos(p.face) * 30, y: cy + Math.sin(p.face) * 30, vx: Math.cos(p.face) * 2400, vy: Math.sin(p.face) * 2400, dmg: 95 * mul, r: 8, pierce: 99 });
    } else if (wid === 'staff') {
      const ts = this.enemies.slice(0, 5);
      const pts = ts.length ? ts.map(e => [e.x, e.y]) : [[cx + 150, cy]];
      for (const pt of pts) this.aoeDamage(pt[0], pt[1], 80 * (1 + 0.3 * (E.brange || 0)), 36 * mul);
    } else if (wid === 'grenade') {
      for (let i = 0; i < 5; i++) { const a = rand(0, TAU), d = rand(40, 200); this.aoeDamage(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 70, 30 * mul); }
    } else if (wid === 'hammer') {
      this.aoeDamage(cx, cy, 170 * (1 + 0.3 * (E.brange || 0)), 45 * mul);
      for (const e of this.enemies) { const d = Math.hypot(e.x - cx, e.y - cy) || 1; if (d < 220) { e.x += (e.x - cx) / d * 28; e.y += (e.y - cy) / d * 28; } }
    } else if (wid === 'blade') {
      const ts = this.enemies.filter(e => Math.hypot(e.x - cx, e.y - cy) < 150);
      for (let i = 0; i < 5; i++) for (const e of ts.slice()) this.damageEnemy(e, 12 * mul, st);
    } else if (wid === 'ram') {
      this.aoeDamage(cx, cy, 180, 45 * mul);
      for (const e of this.enemies) { const d = Math.hypot(e.x - cx, e.y - cy) || 1; if (d < 240) { e.x += (e.x - cx) / d * 40; e.y += (e.y - cy) / d * 40; } }
    } else if (wid === 'mine') {
      this.aoeDamage(cx, cy, 180, 45 * mul);
    } else if (wid === 'gust') {
      this.aoeDamage(cx, cy, 220, 45 * mul);
      for (const e of this.enemies) { const d = Math.hypot(e.x - cx, e.y - cy) || 1; if (d < 260) { e.x += (e.x - cx) / d * 70; e.y += (e.y - cy) / d * 70; } }
    } else if (wid === 'boomerang') {
      const nb = Math.round(24 * cnt);
      for (let i = 0; i < nb; i++) { const a = p.face + (i / Math.max(1, nb - 1) - 0.5) * 1.8; addB({ vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, dmg: 15 * mul, r: 4, pierce: 99, boomerang: true }); }
    } else if (wid === 'grapple') {
      for (const e of this.enemies) { const d = Math.hypot(e.x - cx, e.y - cy) || 1; if (d < 400) { e.x += (cx - e.x) / d * Math.min(70, Math.max(0, d - 24)); e.y += (cy - e.y) / d * Math.min(70, Math.max(0, d - 24)); } }
      this.aoeDamage(cx, cy, 180, 45 * mul);
    } else if (wid === 'sword') {
      this.aoeDamage(cx, cy, 160, 45 * mul);
    } else if (wid === 'nailgun') {
      const n2 = Math.round(24 * cnt);
      for (let i = 0; i < n2; i++) { const a = i / n2 * TAU; addB({ vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, dmg: 8 * mul, r: 2, pierce: 1 }); }
    } else if (wid === 'crossbow') {
      for (let i = 0; i < 3; i++) { const a = p.face + (i - 1) * 0.09; addB({ vx: Math.cos(a) * 1400, vy: Math.sin(a) * 1400, dmg: 26 * mul, r: 5, pierce: 99 }); }
    } else if (wid === 'fireAxe') {
      for (let i = 0; i < 3; i++) this.aoeDamage(cx + rand(-40, 40), cy + rand(-40, 40), 130, 30 * mul);
      for (const e of this.enemies) { e.burnT = Math.max(e.burnT || 0, 3); e.burnDps = Math.max(e.burnDps || 0, 10); }
    } else if (wid === 'bow') {
      addB({ x: cx + Math.cos(p.face) * 30, y: cy + Math.sin(p.face) * 30, vx: Math.cos(p.face) * 2000, vy: Math.sin(p.face) * 2000, dmg: 120 * mul, r: 7, pierce: 99 });
    } else if (wid === 'railgun') {
      addB({ x: cx + Math.cos(p.face) * 30, y: cy + Math.sin(p.face) * 30, vx: Math.cos(p.face) * 3000, vy: Math.sin(p.face) * 3000, dmg: 130 * mul, r: 9, pierce: 99 });
      for (const e of this.enemies.slice(0, 6)) { e.burnT = Math.max(e.burnT || 0, 2); e.burnDps = Math.max(e.burnDps || 0, 8); }
    } else {
      this.aoeDamage(cx, cy, 130, 30 * mul);   // 空手：拳气爆发
    }
    // 元素追加
    if (sParts.includes('thunder')) {
      for (const e of this.enemies.slice(0, 8)) { e.burnT = Math.max(e.burnT || 0, 2.5); e.burnDps = Math.max(e.burnDps || 0, 10); }
      for (const e of this.enemies.slice(0, 2)) this.aoeDamage(e.x, e.y, 60, 15 * mul);
    }
    if (sParts.includes('fire')) {
      for (const e of this.enemies.slice(0, 8)) { e.burnT = Math.max(e.burnT || 0, 3.5); e.burnDps = Math.max(e.burnDps || 0, 12); }
    }
    if (sParts.includes('chain')) {
      for (let k = 0; k < 3; k++) { const e = this.enemies[Math.floor(Math.random() * this.enemies.length)]; if (e) { e.slowT = Math.max(e.slowT || 0, 0.4); this.damageEnemy(e, 15 * mul, null); } }
    }
    if (sParts.includes('frost')) {
      for (const e of this.enemies.slice(0, 8)) { e.slowT = Math.max(e.slowT || 0, 2); e.slowF = Math.max(e.slowF || 0, 0.7); }
    }
    if (sParts.includes('water')) {
      for (const e of this.enemies.slice(0, 8)) { e.slowT = Math.max(e.slowT || 0, 2); e.slowF = Math.max(e.slowF || 0, 0.35); }
    }
    // 强化效果
    if (E.bzone) { for (const e of this.enemies) if (Math.hypot(e.x - cx, e.y - cy) < 220) { e.burnT = Math.max(e.burnT || 0, 3); e.burnDps = Math.max(e.burnDps || 0, 8); } }
    if (E.bshield) p.iframe = Math.max(p.iframe, 1.2);
    if (E.bleech) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2);
    if (E.bhaste) this.frenzyT = Math.max(this.frenzyT, 3);
    if (E.bvortex) { for (const e of this.enemies) { const d = Math.hypot(e.x - cx, e.y - cy) || 1; if (d < 200) { e.x += (cx - e.x) / d * Math.min(40, Math.max(0, d - 20)); e.y += (cy - e.y) / d * Math.min(40, Math.max(0, d - 20)); } } }
    if (E.bstun || E.fslow || E.ftimestop) { const f = E.ftimestop ? 0.5 : 0.4; for (const e of this.enemies) { if (Math.hypot(e.x - cx, e.y - cy) < 260) { e.slowT = Math.max(e.slowT || 0, 2); e.slowF = Math.max(e.slowF || 0, f); } } }
    if (E.bexec) { for (const e of this.enemies) if (e.hp / e.maxHp < 0.3) this.aoeDamage(e.x, e.y, 60, 20 * mul); }
    if (E.bsplit || E.fsplit) this.aoeDamage(cx, cy, 150, 18 * mul);
    if (E.breturn || E.freturn) this.ultEcho = { t: 0.5, x: cx, y: cy, r: 170, dmg: 25 * mul };
    for (let i = beforeCount; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      b.ult = true;
      if (E.fpierce) b.pierce = 99;
      if (E.fhoming) b.homing = true;
      if (E.fricochet) b.bounce = 3;
    }
    this.ultCasting = false;
    this.spawnRing(cx, cy, '#ffd27c');
  }

  /* ---------- 地形 / 2D 模型绘制 ---------- */
  floorCache() {
    const key = CFG.roomW + 'x' + CFG.roomH;
    this._floorCvs = this._floorCvs || {};
    if (this._floorCvs[key] !== undefined) return this._floorCvs[key];
    try {
      const cv = document.createElement('canvas');
      cv.width = CFG.roomW; cv.height = CFG.roomH;
      const fc = cv.getContext('2d');
      const T = 40;
      for (let j = 0; j < CFG.roomH / T; j++) for (let i = 0; i < CFG.roomW / T; i++) this.floorTile(fc, i * T, j * T, T, i, j);
      this._floorCvs[key] = cv;
    } catch (e) { this._floorCvs[key] = null; }
    return this._floorCvs[key];
  }
  floorTile(c, x, y, T, i, j) {
    const h = hash2(i, j);
    if (h < 0.5) {
      c.fillStyle = '#1c2138'; c.fillRect(x, y, T, T);
      c.strokeStyle = 'rgba(90,105,160,0.22)'; c.lineWidth = 1;
      c.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
      if (h < 0.2) { c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.arc(x + 8 + h * 20, y + 10 + h * 18, 3, 0, TAU); c.fill(); }
    } else {
      c.fillStyle = '#1a1f36'; c.fillRect(x, y, T, T);
      c.strokeStyle = 'rgba(70,82,130,0.25)'; c.lineWidth = 1;
      c.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
      c.fillStyle = 'rgba(150,165,220,0.28)';
      c.fillRect(x + 4, y + 4, 2, 2); c.fillRect(x + T - 6, y + 4, 2, 2);
      c.fillRect(x + 4, y + T - 6, 2, 2); c.fillRect(x + T - 6, y + T - 6, 2, 2);
      if (h > 0.82) { c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 6, y + T - 8); c.lineTo(x + 16, y + 8); c.lineTo(x + 24, y + T - 12); c.stroke(); }
    }
  }
  drawBush(c, x, y, r) {
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * TAU + (k % 2) * 0.3;
      c.fillStyle = k % 2 ? '#245c45' : '#2d7354';
      c.beginPath(); c.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.45, r * 0.52, 0, TAU); c.fill();
    }
    c.fillStyle = '#3a8f68'; c.beginPath(); c.ellipse(x, y, r * 0.7, r * 0.55, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(150,240,190,0.28)';
    for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x - 20 + k * 10, y - 14 + (k % 2) * 8, 3, 0, TAU); c.fill(); }
  }
  drawCrate(c, x, y, w, h) {
    c.fillStyle = '#7a5a34'; rrPath(c, x, y, w, h, 4); c.fill();
    c.strokeStyle = '#4a3520'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(255,220,160,0.25)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + 4, y + 4); c.lineTo(x + w - 4, y + h - 4); c.moveTo(x + w - 4, y + 4); c.lineTo(x + 4, y + h - 4); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x + 3, y + 3, w - 6, 4);
  }
  drawBarrel(c, x, y, w, h) {
    c.fillStyle = '#9b4a3a'; rrPath(c, x, y, w, h, 10); c.fill();
    c.strokeStyle = '#5a2a22'; c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 4, y + h * 0.3, w - 8, 5); c.fillRect(x + 4, y + h * 0.65, w - 8, 5);
    c.fillStyle = 'rgba(255,220,180,0.25)'; c.fillRect(x + 6, y + 5, 5, h - 10);
  }
  drawRune(c, rc) {
    c.fillStyle = '#3a2f1a'; rrPath(c, rc.x, rc.y, rc.w, rc.h, 4); c.fill();
    c.strokeStyle = '#ffd27c'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#ffd27c'; c.font = 'bold 16px "Microsoft YaHei"'; c.textAlign = 'center';
    c.fillText(String(rc.order), rc.x + rc.w / 2, rc.y + rc.h / 2 + 6);
  }
  drawLowWall(c, x, y, w, h) {
    c.fillStyle = '#4a5170'; rrPath(c, x, y, w, h, 6); c.fill();
    c.strokeStyle = '#2c3150'; c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x + 4, y + 4, w - 8, 5);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x + w * 0.3, y + 8); c.lineTo(x + w * 0.38, y + h - 6); c.lineTo(x + w * 0.5, y + 10); c.stroke();
  }
  drawWallBlock(c, x, y, w, h) {
    c.fillStyle = '#232845'; rrPath(c, x, y, w, h, 6); c.fill();
    c.strokeStyle = '#3a4076'; c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x + 5, y + 5, w - 10, 5);
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + 5, y + h - 12, w - 10, 6);
  }

  renderWorld(c, s) {
    // 地板贴图（40px 格子，按 hash 随机变体；离屏缓存）
    const T = 40;
    const fcv = this.floorCache();
    if (fcv) c.drawImage(fcv, 0, 0);
    else {
      for (let j = 0; j < CFG.roomH / T; j++) {
        for (let i = 0; i < CFG.roomW / T; i++) this.floorTile(c, i * T, j * T, T, i, j);
      }
    }
    // 背景主题图（ComfyUI 生成，低透明度叠加）
    const bgA = (typeof ASSETS !== 'undefined') ? ASSETS[this.roomBg || 'bg_zone1'] : null;
    if (bgA && bgA.complete && bgA.naturalWidth) {
      c.save(); c.globalAlpha = 0.22; c.drawImage(bgA, 0, 0, CFG.roomW, CFG.roomH); c.restore();
    }
    // 地形：草丛 / 掩体 / 墙块 / 深渊 / 尖刺
    for (const b of this.terrain.bushes) this.drawBush(c, b.x, b.y, b.r);
    for (const cv of this.terrain.covers) {
      if (cv.kind === 'crate') this.drawCrate(c, cv.x, cv.y, cv.w, cv.h);
      else if (cv.kind === 'barrel') this.drawBarrel(c, cv.x, cv.y, cv.w, cv.h);
      else if (cv.kind === 'rune') this.drawRune(c, cv);
      else this.drawLowWall(c, cv.x, cv.y, cv.w, cv.h);
    }
    if (this.secretDoor) {
      const sd = this.secretDoor;
      c.fillStyle = 'rgba(255,210,124,0.9)'; c.shadowColor = '#ffd27c'; c.shadowBlur = 16;
      c.fillRect(sd.x, sd.y, sd.w, sd.h); c.shadowBlur = 0; c.shadowColor = 'transparent';
      c.fillStyle = '#0d0f1a'; c.font = 'bold 13px "Microsoft YaHei"'; c.textAlign = 'center';
      c.fillText('隐', sd.x + sd.w / 2, sd.y + 28); c.fillText('藏', sd.x + sd.w / 2, sd.y + 48); c.fillText('门', sd.x + sd.w / 2, sd.y + 68);
    }
    for (const w of this.terrain.walls) this.drawWallBlock(c, w.x, w.y, w.w, w.h);
    for (const pt of this.terrain.pits) {
      c.fillStyle = '#05070f'; c.fillRect(pt.x, pt.y, pt.w, pt.h);
      c.strokeStyle = 'rgba(155,91,224,0.65)'; c.lineWidth = 3; c.strokeRect(pt.x, pt.y, pt.w, pt.h);
      c.fillStyle = 'rgba(155,91,224,0.16)'; c.fillRect(pt.x + 4, pt.y + 4, pt.w - 8, pt.h - 8);
      c.fillStyle = '#9a90c8'; c.font = 'bold 12px "Microsoft YaHei"'; c.textAlign = 'center';
      c.fillText('深渊', pt.x + pt.w / 2, pt.y + pt.h / 2 + 4);
    }
    for (const sp of this.terrain.spikes) {
      c.fillStyle = 'rgba(224,91,74,0.25)'; c.fillRect(sp.x, sp.y, sp.w, sp.h);
      c.strokeStyle = 'rgba(224,91,74,0.65)'; c.lineWidth = 2; c.strokeRect(sp.x, sp.y, sp.w, sp.h);
    }
    // 波次出生预警（1.5s）
    if (this.wavePending) {
      for (const m of this.wavePending.markers) {
        const pulse = 1 + Math.sin(this.time * 10) * 0.15;
        c.strokeStyle = 'rgba(255,120,90,0.9)'; c.lineWidth = 2.5;
        c.beginPath(); c.arc(m.x, m.y, 26 * pulse, 0, TAU); c.stroke();
        c.fillStyle = 'rgba(255,120,90,0.2)'; c.beginPath(); c.arc(m.x, m.y, 26 * pulse, 0, TAU); c.fill();
        c.fillStyle = '#ffd27c'; c.font = 'bold 13px "Microsoft YaHei"'; c.textAlign = 'center';
        c.fillText(({ chaser: '暴', shooter: '兵', mage: '术', assassin: '杀', tank: '重', add: '魔', elite: '精', boss: '王' }[m.type] || '?'), m.x, m.y + 4);
      }
    }
    // 房间边框 + 内发光
    c.strokeStyle = '#3a4076'; c.lineWidth = 4;
    c.strokeRect(2, 2, CFG.roomW - 4, CFG.roomH - 4);
    c.strokeStyle = 'rgba(124,242,200,0.10)'; c.lineWidth = 10;
    c.strokeRect(8, 8, CFG.roomW - 16, CFG.roomH - 16);
    // 门（发光）
    const doorOpen = this.roomState === 'clear';
    const dcol = doorOpen ? 'rgba(124,242,200,0.95)' : 'rgba(224,91,74,0.9)';
    c.fillStyle = dcol;
    c.shadowColor = dcol; c.shadowBlur = 16;
    c.fillRect(CFG.door.x - 6, CFG.door.y0, 8, CFG.door.y1 - CFG.door.y0);
    c.shadowBlur = 0; c.shadowColor = 'transparent';
    // 集结区：上方撤离门
    const rdef = CFG.rooms[this.roomIdx];
    if (rdef && rdef.staging) {
      const cx = CFG.roomW / 2;
      c.fillStyle = 'rgba(124,242,200,0.85)';
      c.fillRect(cx - 50, 0, 100, 8);
      c.font = 'bold 13px "Microsoft YaHei"';
      c.textAlign = 'center'; c.fillStyle = '#c9cdf2';
      c.fillText('撤离（提前结算）', cx, 32);
      c.fillText('→ 挑战投影 Boss', CFG.door.x - 46, CFG.door.y0 - 16);
    }
    if (this.endless && this.endlessWave > 0 && this.endlessWave % 10 === 9) {
      const cx = CFG.roomW / 2;
      c.fillStyle = this.roomState === 'clear' ? 'rgba(124,242,200,0.85)' : 'rgba(224,91,74,0.75)';
      c.fillRect(cx - 50, 0, 100, 8);
      c.font = 'bold 13px "Microsoft YaHei"';
      c.textAlign = 'center'; c.fillStyle = '#c9cdf2';
      c.fillText('撤离（结算）', cx, 32);
    }
    // 商店摊位 / 宝箱 / 陷阱区
    if (this.shop) {
      c.fillStyle = '#e0a14a';
      c.fillRect(this.shop.x - 40, this.shop.y - 30, 80, 60);
      c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.strokeRect(this.shop.x - 40, this.shop.y - 30, 80, 60);
      c.font = 'bold 16px "Microsoft YaHei"'; c.textAlign = 'center'; c.fillStyle = '#0d0f1a';
      c.fillText('商店', this.shop.x, this.shop.y + 6);
      if (this.state === 'playing') {
        c.fillStyle = '#c9cdf2';
        c.fillText('按 E 交易', this.shop.x, this.shop.y + 54);
      }
    }
    if (this.chest) {
      c.fillStyle = this.chest.opened ? '#55586a' : '#c9a227';
      c.fillRect(this.chest.x - 22, this.chest.y - 18, 44, 36);
      c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.strokeRect(this.chest.x - 22, this.chest.y - 18, 44, 36);
      c.fillStyle = this.chest.opened ? '#888' : '#5a4a12';
      c.fillRect(this.chest.x - 4, this.chest.y - 6, 8, 8);
      c.font = 'bold 12px "Microsoft YaHei"'; c.textAlign = 'center';
      c.fillStyle = '#c9cdf2';
      c.fillText(this.chest.opened ? '已开启' : '靠近开启', this.chest.x, this.chest.y + 44);
    }
    for (const h of this.hazards) {
      c.fillStyle = 'rgba(224,91,74,0.22)';
      c.beginPath(); c.arc(h.x, h.y, h.r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(224,91,74,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.arc(h.x, h.y, h.r, 0, TAU); c.stroke();
    }
    if (this.mines) for (const m of this.mines) {
      c.fillStyle = '#ffd27c'; c.beginPath(); c.arc(m.x, m.y, 6, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,210,124,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.arc(m.x, m.y, 14, 0, TAU); c.stroke();
    }
    // Boss 血条
    const boss = this.enemies.find(e => e.type === 'boss');
    if (boss) {
      const bw = 400, bx = CFG.roomW / 2 - bw / 2, by = 30;
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.fillRect(bx - 2, by - 2, bw + 4, 18);
      c.fillStyle = '#7cf2c8';
      c.fillRect(bx, by, bw * Math.max(0, boss.hp / boss.maxHp), 14);
      c.font = 'bold 13px "Microsoft YaHei"';
      c.textAlign = 'center'; c.fillStyle = '#ffffff';
      c.fillText('投影 · 你  ' + Math.max(0, Math.ceil(boss.hp)) + '/' + boss.maxHp, CFG.roomW / 2, by + 11);
    }
    // 共鸣祭坛
    if (this.altar) {
      const a = this.altar;
      c.strokeStyle = 'rgba(124,242,200,0.35)'; c.lineWidth = 10;
      c.beginPath(); c.arc(a.x, a.y, 46, 0, TAU); c.stroke();
      c.fillStyle = '#1e2240';
      c.beginPath(); c.arc(a.x, a.y, 30, 0, TAU); c.fill();
      c.strokeStyle = '#7cf2c8'; c.lineWidth = 3;
      c.beginPath(); c.arc(a.x, a.y, 30 + Math.sin(this.time * 3) * 4, 0, TAU); c.stroke();
      c.fillStyle = '#7cf2c8';
      c.beginPath(); c.arc(a.x, a.y, 12, 0, TAU); c.fill();
      if (this.state === 'playing') {
        c.font = 'bold 14px "Microsoft YaHei"';
        c.textAlign = 'center';
        c.fillStyle = '#c9cdf2';
        c.fillText('按 E 触碰共鸣祭坛', a.x, a.y + 68);
      }
    }

    // 拾取物（浮动 + 发光）
    for (const k of this.pickups) {
      const ky = k.y + Math.sin(this.time * 4 + k.x * 0.05) * 3;
      c.save();
      if (k.kind === 'heal') {
        c.shadowColor = '#3fd6a0'; c.shadowBlur = 10;
        c.fillStyle = '#3fd6a0';
        c.beginPath(); c.arc(k.x, ky, k.r, 0, TAU); c.fill();
        c.shadowBlur = 0;
        c.fillStyle = '#eafff6';
        c.fillRect(k.x - 1.5, ky - 5, 3, 10);
        c.fillRect(k.x - 5, ky - 1.5, 10, 3);
      } else {
        const col = k.color || '#e0a14a';
        c.shadowColor = col; c.shadowBlur = 10;
        c.fillStyle = col;
        c.beginPath(); c.arc(k.x, ky, k.r, 0, TAU); c.fill();
        c.shadowBlur = 0;
        c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
        c.font = 'bold 11px "Microsoft YaHei"';
        c.textAlign = 'center'; c.fillStyle = '#0d0f1a';
        c.fillText(k.kind === 'weapon' ? '武' : (k.kind === 'enchant' ? '附' : '石'), k.x, ky + 4);
      }
      c.restore();
    }

    // 影子
    for (const e of this.enemies) this.shadow(c, e.x, e.y, e.r);
    this.shadow(c, this.player.x, this.player.y, this.player.r * (this.player.scale || 1));

    // 敌人
    for (const e of this.enemies) this.drawEnemy(c, e);
    // 敌人前摇提示：射手/Boss 瞄准线、刺客/Boss 突进圈
    for (const e of this.enemies) {
      if ((e.type === 'shooter' || e.type === 'boss') && e.fireT > 0 && e.fireT < 0.45) {
        c.strokeStyle = 'rgba(255,110,90,0.42)'; c.lineWidth = 2; c.setLineDash([7, 7]);
        c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(this.player.x, this.player.y); c.stroke();
        c.setLineDash([]);
      }
      if ((e.type === 'assassin' || e.type === 'boss') && e.dashCd !== undefined && e.dashCd > 0 && e.dashCd < 0.4) {
        c.strokeStyle = 'rgba(255,90,90,0.65)'; c.lineWidth = 3;
        c.beginPath(); c.arc(e.x, e.y, e.r + 16, 0, TAU); c.stroke();
      }
    }
    // 潜行：敌人丢失目标的「?」
    if (this.hidden) {
      for (const e of this.enemies) {
        c.fillStyle = 'rgba(255,255,255,0.92)';
        c.beginPath(); c.arc(e.x, e.y - e.r - 22, 11, 0, TAU); c.fill();
        c.fillStyle = '#10131f'; c.font = 'bold 14px "Microsoft YaHei"'; c.textAlign = 'center';
        c.fillText('?', e.x, e.y - e.r - 17);
      }
    }
    // 玩家
    this.drawPlayer(c);
    // 静电场光环
    if (this.derived().aura) {
      c.strokeStyle = 'rgba(155,91,224,0.35)'; c.lineWidth = 3;
      c.beginPath(); c.arc(this.player.x, this.player.y, 110, 0, TAU); c.stroke();
    }
    // 子弹（拖尾 + 发光）
    for (const b of this.bullets) {
      const col = b.color || '#fff2b0';
      c.strokeStyle = col; c.lineWidth = Math.max(2, b.r * 1.1); c.globalAlpha = 0.35;
      c.beginPath(); c.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); c.lineTo(b.x, b.y); c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 8;
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
      c.shadowBlur = 0; c.shadowColor = 'transparent';
    }
    for (const b of this.ebullets) {
      const col = b.color || '#ff8a6a';
      c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 8;
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
      c.shadowBlur = 0; c.shadowColor = 'transparent';
    }
    // 近战挥击特效
    for (const f of this.meleeFx) {
      const a = f.life / f.maxLife;
      c.fillStyle = 'rgba(224,161,74,' + (0.35 * a) + ')';
      c.beginPath();
      c.moveTo(f.x, f.y);
      c.arc(f.x, f.y, f.range || CFG.weapons.hammer.range, f.a - CFG.weapons.hammer.arc / 2, f.a + CFG.weapons.hammer.arc / 2);
      c.closePath();
      c.fill();
    }
    // 粒子
    for (const q of this.particles) {
      const a = Math.max(0, q.life / q.maxLife);
      c.globalAlpha = a;
      c.fillStyle = q.color;
      if (q.kind === 'bolt') {
        c.strokeStyle = q.color; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x2, q.y2); c.stroke();
      } else if (q.kind === 'shard') {
        c.save();
        c.translate(q.x, q.y);
        c.rotate(Math.atan2(q.vy, q.vx));
        c.fillRect(-q.size / 2, -q.size / 2, q.size, q.size * 0.55);
        c.restore();
      } else {
        c.beginPath(); c.arc(q.x, q.y, q.size, 0, TAU); c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  shadow(c, x, y, r) {
    if (!r || r <= 0) return;
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(x, y + r * 0.55, r * 0.9, r * 0.4, 0, 0, TAU);
    c.fill();
  }

  renderMinimap(c) {
    const mw = 150, mh = Math.max(60, Math.round(150 * CFG.roomH / CFG.roomW));
    const mx = CFG.W - mw - 18, my = 64;
    c.save();
    c.fillStyle = 'rgba(8,10,24,0.7)'; c.fillRect(mx, my, mw, mh);
    c.strokeStyle = 'rgba(124,242,200,0.55)'; c.lineWidth = 1.5; c.strokeRect(mx, my, mw, mh);
    const sx = mw / CFG.roomW, sy = mh / CFG.roomH;
    for (const e of this.enemies) { c.fillStyle = e.type === 'boss' ? '#ff6b5e' : '#ff9a6a'; c.fillRect(mx + e.x * sx - 2, my + e.y * sy - 2, 4, 4); }
    c.fillStyle = '#7cf2c8'; c.fillRect(mx + this.player.x * sx - 2, my + this.player.y * sy - 2, 5, 5);
    c.restore();
  }
  drawEnemy(c, e) {
    const artKey = e.type === 'elite' ? 'enemy_tank' : e.type === 'add' ? 'enemy_mage' : ('enemy_' + e.type);
    const artImg = (typeof ASSETS !== 'undefined') ? ASSETS[artKey] : null;
    if (artImg && artImg.complete && artImg.naturalWidth) {
      const ak = e.atkAnim > 0 ? Math.min(1, e.atkAnim / 0.15) : 0;
      const size = e.r * 5.4 * (1 + ak * 0.14);
      c.save();
      if (e.hurtT > 0) c.globalAlpha = 0.65;
      c.drawImage(artImg, e.x - size / 2, e.y - size * 0.6, size, size);
      c.restore();
    } else {
    const ms = e.r / 13;
    const tint = e.hurtT > 0;
    const col = e.color || '#e05b4a';
    c.save();
    c.translate(e.x, e.y);
    c.scale(ms, ms);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0, 10, 14, 5, 0, 0, TAU); c.fill();
    c.shadowColor = e.type === 'elite' ? '#e0a14a' : e.type === 'boss' ? '#7cf2c8' : col;
    c.shadowBlur = (e.type === 'elite' || e.type === 'boss') ? 18 : 8;
    if (e.type === 'tank') {
      c.fillStyle = tint ? '#ffffff' : col; rrPath(c, -18, -14, 36, 30, 10); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; rrPath(c, -18, -2, 36, 6, 2); c.fill();
      c.fillStyle = '#d8c9a0'; c.beginPath(); c.arc(-10, -10, 5, 0, TAU); c.arc(10, -10, 5, 0, TAU); c.fill();
      c.fillStyle = '#2a2438'; c.beginPath(); c.arc(-5, -6, 1.8, 0, TAU); c.arc(5, -6, 1.8, 0, TAU); c.fill();
    } else if (e.type === 'mage') {
      c.fillStyle = '#4d2f80'; c.beginPath(); c.moveTo(-14, 12); c.lineTo(0, -16); c.lineTo(14, 12); c.closePath(); c.fill();
      c.fillStyle = tint ? '#ffffff' : col; c.beginPath(); c.moveTo(-8, 12); c.lineTo(0, -4); c.lineTo(8, 12); c.closePath(); c.fill();
      c.fillStyle = '#2a1a4d'; c.beginPath(); c.moveTo(-10, -12); c.lineTo(0, -30); c.lineTo(10, -12); c.closePath(); c.fill();
      c.strokeStyle = '#c9a227'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, -4); c.lineTo(20, -30); c.stroke();
      c.fillStyle = '#e0e8ff'; c.shadowColor = '#aef'; c.shadowBlur = 8; c.beginPath(); c.arc(20, -32, 4, 0, TAU); c.fill(); c.shadowBlur = 0;
    } else if (e.type === 'assassin') {
      c.fillStyle = '#5a1f5c'; rrPath(c, -10, -10, 20, 22, 8); c.fill();
      c.fillStyle = tint ? '#ffffff' : col; c.beginPath(); c.arc(0, -14, 10, 0, TAU); c.fill();
      c.fillStyle = '#2a1030'; c.beginPath(); c.arc(0, -16, 10, Math.PI, TAU); c.fill();
      c.strokeStyle = '#ffd2ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-10, -2); c.lineTo(-22, 4); c.moveTo(10, -2); c.lineTo(22, 4); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-4, -13, 1.6, 0, TAU); c.arc(4, -13, 1.6, 0, TAU); c.fill();
    } else if (e.type === 'shooter') {
      c.fillStyle = tint ? '#ffffff' : col; rrPath(c, -11, -8, 22, 20, 8); c.fill();
      c.fillStyle = '#2c3f6e'; c.beginPath(); c.arc(0, -20, 10, Math.PI, TAU); c.fill();
      c.fillStyle = '#f2e9d8'; c.beginPath(); c.arc(0, -16, 8, 0, TAU); c.fill();
      c.fillStyle = '#17243a'; c.beginPath(); c.arc(-3, -16, 1.5, 0, TAU); c.arc(3, -16, 1.5, 0, TAU); c.fill();
      c.strokeStyle = '#10131f'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-6, -2); c.lineTo(-24, -2); c.stroke();
    } else {
      c.fillStyle = tint ? '#ffffff' : col; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(0, 2, 13, 0, Math.PI); c.fill();
      c.fillStyle = '#2a1020'; c.beginPath(); c.arc(-5, -3, 1.8, 0, TAU); c.arc(5, -3, 1.8, 0, TAU); c.fill();
      c.strokeStyle = '#2a1020'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-8, -9); c.lineTo(-2, -6); c.moveTo(8, -9); c.lineTo(2, -6); c.stroke();
      if (e.type === 'boss') { c.strokeStyle = 'rgba(124,242,200,0.8)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.stroke(); }
      if (e.type === 'elite') { c.strokeStyle = '#e0a14a'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.stroke(); }
    }
    c.shadowBlur = 0; c.shadowColor = 'transparent';
    c.restore();
    }
    if (e.type === 'elite') {
      c.strokeStyle = '#e0a14a'; c.lineWidth = 3;
      c.beginPath(); c.arc(e.x, e.y, e.r + 6, 0, TAU); c.stroke();
      c.font = 'bold 11px "Microsoft YaHei"'; c.textAlign = 'center'; c.fillStyle = '#e0a14a';
      c.fillText('精英', e.x, e.y - e.r - 16);
    }
    if (e.type === 'boss') {
      c.strokeStyle = 'rgba(124,242,200,0.8)'; c.lineWidth = 3;
      c.beginPath(); c.arc(e.x, e.y, e.r + 8, 0, TAU); c.stroke();
    }
    // 血条
    if (e.hp < e.maxHp) {
      const w = e.r * 2;
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(e.x - w / 2, e.y - e.r - 10, w, 4);
      c.fillStyle = '#ff6b5e';
      c.fillRect(e.x - w / 2, e.y - e.r - 10, w * (e.hp / e.maxHp), 4);
    }
    // 术士光环
    if (e.type === 'mage') {
      c.strokeStyle = 'rgba(155,91,224,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.arc(e.x, e.y, e.r + 7, 0, TAU); c.stroke();
    }
    if (e.type === 'enchanter') {
      const pulse = 1 + Math.sin(this.time * 9) * 0.15;
      c.strokeStyle = 'rgba(255,215,90,0.95)'; c.lineWidth = 3;
      c.beginPath(); c.arc(e.x, e.y, (e.r + 14) * pulse, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(20,16,8,0.9)'; rrPath(c, e.x - 48, e.y - e.r - 40, 96, 22, 5); c.fill();
      c.strokeStyle = '#ffd27c'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#ffd27c'; c.font = 'bold 13px "Microsoft YaHei"'; c.textAlign = 'center';
      c.fillText('附魔怪 ' + Math.ceil(e.escapeT) + 's', e.x, e.y - e.r - 25);
    }
  }

  drawPlayer(c) {
    const p = this.player;
    const pr = p.r * (p.scale || 1);
    const blink = p.iframe > 0 && Math.floor(this.time * 20) % 2 === 0;
    const hidd = this.hidden;
    const fx = Math.cos(p.face), fy = Math.sin(p.face);
    // 出生光圈
    if (p.spawnT > 0) {
      c.strokeStyle = `rgba(124,242,200,${Math.min(1, p.spawnT)})`;
      c.lineWidth = 3;
      c.beginPath(); c.arc(p.x, p.y, pr + 14 + (2 - p.spawnT) * 14, 0, TAU); c.stroke();
    }
    // 冲刺残影
    if (p.dashT > 0) {
      c.globalAlpha = 0.25;
      c.fillStyle = '#7cf2c8';
      c.beginPath();
      c.ellipse(p.x - (p.dx || 0) * pr * 2.2, p.y - (p.dy || 0) * pr * 2.2, pr * 1.1, pr * 0.8, p.face, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }
    c.globalAlpha = hidd ? 0.45 : (blink ? 0.4 : 1);
    const heroImg = (typeof ASSETS !== 'undefined') ? ASSETS.hero : null;
    if (heroImg && heroImg.complete && heroImg.naturalWidth) {
      const aa = p.atkAnim > 0 ? Math.min(1, p.atkAnim / 0.12) : 0;
      const hsize = pr * 5.0 * (1 + aa * 0.12);
      const hx = p.x - hsize / 2 + fx * aa * 5;
      c.drawImage(heroImg, hx, p.y - hsize * 0.58, hsize, hsize);
    } else {
    // 2D 模型：兜帽主角
    const s = pr / 14;
    c.save();
    c.translate(p.x, p.y);
    c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0, 10, 15, 6, 0, 0, TAU); c.fill();
    c.shadowColor = '#7cf2c8'; c.shadowBlur = 16;
    c.fillStyle = '#1f6f5c'; rrPath(c, -13, -8, 26, 22, 9); c.fill();
    c.fillStyle = '#3fd6a0'; rrPath(c, -10, -6, 20, 18, 8); c.fill();
    c.shadowBlur = 0; c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-10, -1, 20, 3);
    c.fillStyle = '#f2e9d8'; c.beginPath(); c.arc(0, -20, 11, 0, TAU); c.fill();
    c.fillStyle = '#7cf2c8'; c.beginPath(); c.arc(0, -24, 11, Math.PI, TAU); c.fill();
    c.fillStyle = '#17243a'; c.beginPath(); c.arc(-4, -19, 1.6, 0, TAU); c.arc(4, -19, 1.6, 0, TAU); c.fill();
    c.restore();
    }
    c.globalAlpha = 1;
    // 枪口朝向
    c.strokeStyle = '#10131f'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(p.x + fx * pr * 0.35, p.y + fy * pr * 0.35);
    c.lineTo(p.x + fx * (pr + 12), p.y + fy * (pr + 12));
    c.stroke();
    c.fillStyle = '#e0a14a';
    c.fillRect(p.x + fx * pr * 1.05 - 2, p.y + fy * pr * 1.05 - 2, 5, 5);
    // 高亮白圈
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.arc(p.x, p.y, pr + 4, 0, TAU); c.stroke();
    // 「你」标签
    c.font = 'bold 13px "Microsoft YaHei"';
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.fillText('你', p.x, p.y - pr - 16);
    // 潜行标签
    if (hidd) {
      c.fillStyle = 'rgba(14,16,32,0.85)'; rrPath(c, p.x - 30, p.y - pr - 44, 60, 22, 6); c.fill();
      c.strokeStyle = '#7cf2c8'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#7cf2c8'; c.font = 'bold 12px "Microsoft YaHei"'; c.textAlign = 'center';
      c.fillText('潜行中', p.x, p.y - pr - 28);
    }
    // 蓄力环
    if (p.charging) {
      const cw = (p.weapon && CFG.weapons[p.weapon]) ? CFG.weapons[p.weapon] : CFG.unarmed;
      const ctf = cw.chargeTime || 1.5;
      const cf = Math.min(1, (p.chargeT || 0) / ctf);
      c.strokeStyle = 'rgba(255,210,124,0.3)'; c.lineWidth = 4;
      c.beginPath(); c.arc(p.x, p.y, pr + 18, 0, TAU); c.stroke();
      c.strokeStyle = cf >= 1 ? '#fff2b0' : '#ffd27c'; c.lineWidth = 4;
      c.beginPath(); c.arc(p.x, p.y, pr + 18, -Math.PI / 2, -Math.PI / 2 + TAU * cf); c.stroke();
    }
    // 冲刺冷却圈
    if (p.dashCd > 0) {
      const r = pr + 10;
      c.strokeStyle = 'rgba(255,255,255,0.18)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.dashCd / CFG.dash.cd));
      c.stroke();
    }
  }

  renderTouchUI(c) {
    if (!this.touchActive) return;
    const R = 60;
    const draw = (ox, oy, vx, vy, col) => {
      c.strokeStyle = 'rgba(255,255,255,0.25)';
      c.lineWidth = 2;
      c.beginPath(); c.arc(ox, oy, R, 0, TAU); c.stroke();
      c.fillStyle = col;
      c.beginPath(); c.arc(ox + vx * R, oy + vy * R, 22, 0, TAU); c.fill();
    };
    if (this.touch.moveId !== null) draw(this.touch.moveOx, this.touch.moveOy, this.touch.moveVec.x, this.touch.moveVec.y, 'rgba(124,242,200,0.6)');
    if (this.touch.aimId !== null) draw(this.touch.aimOx, this.touch.aimOy, this.touch.aimVec.x, this.touch.aimVec.y, 'rgba(224,161,74,0.6)');
  }

  updateHud() {
    const p = this.player;
    const hpEl = document.getElementById('hpfill');
    const hpTxt = document.getElementById('hptext');
    const info = document.getElementById('info');
    const ov = document.getElementById('overlay');
    const ratio = clamp(p.hp / p.maxHp, 0, 1);
    hpEl.style.width = (ratio * 100) + '%';
    hpEl.style.background = ratio > 0.5 ? 'linear-gradient(90deg,#3fd6a0,#7cf2c8)'
      : ratio > 0.25 ? 'linear-gradient(90deg,#e0a14a,#f2d47c)' : 'linear-gradient(90deg,#e05b4a,#ff8a6a)';
    hpTxt.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
    const mm = Math.floor(this.roomTimer / 60), ss = Math.floor(this.roomTimer % 60);
    const timeStr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    info.textContent = (this.endless ? '无尽·第' + Math.max(1, this.endlessWave) + '波 · ' : '') +
      (this.endless && this.roomIdx >= CFG.rooms.length ? '无尽深处' : `房间 ${this.roomIdx + 1}/${CFG.rooms.length}`) +
      (this.totalWaves > 1 ? ' · 波次 ' + Math.min(this.waveIndex, this.totalWaves) + '/' + this.totalWaves : '') +
      ` · 击杀 ${this.kills}` +
      (this.roomAffixName ? ' · 词条:' + this.roomAffixName : '') +
      (this.timerActive ? ' · ⏱ ' + timeStr + (this.corruption > 0 ? ' · 侵蚀 ' + this.corruption + '层(-' + this.corruption + '/s)' : '') : '') +
      ' · 大招 ' + Math.floor(this.ultCharge || 0) + '%' + (this.ultReady ? ' 就绪(F)' : '') + (this.ultStyle ? ' [' + (this.ultStyle === 'bruiser' ? '武断' : '技巧') + ']' : '');
    if (p.charging) {
      const cw = (p.weapon && CFG.weapons[p.weapon]) ? CFG.weapons[p.weapon] : CFG.unarmed;
      info.textContent += ' · 蓄力 ' + Math.round(Math.min(1, (p.chargeT || 0) / (cw.chargeTime || 1.5)) * 100) + '%';
    }
    const enchE = this.enemies && this.enemies.find(e => e.type === 'enchanter');
    if (enchE) info.textContent += ' · 附魔怪 ' + Math.ceil(enchE.escapeT) + 's';
    const eb = document.getElementById('energy');
    if (eb) eb.textContent = '能量 ' + p.energy + ' · 汇能聚变 ' + p.converges.length;
    const xpEl = document.getElementById('xp');
    if (xpEl) xpEl.textContent = 'Lv.' + this.level + ' · XP ' + this.xp + '/' + this.xpNeed();
    const cp = document.getElementById('consolePanel');
    if (cp) cp.style.display = this.state === 'playing' ? 'flex' : 'none';
    const tu = document.getElementById('touchUI');
    if (tu) tu.style.display = (this.touchActive && this.state === 'playing') ? 'flex' : 'none';
    const mb = document.getElementById('menuBtn');
    if (mb) mb.style.display = (this.state === 'gameover' || this.state === 'victory') ? 'inline-block' : 'none';
    const mn = document.getElementById('modeNormal');
    const me = document.getElementById('modeEndless');
    if (mn) mn.style.borderColor = this.endless ? '#4a4f7d' : '#7cf2c8';
    if (me) me.style.borderColor = this.endless ? '#7cf2c8' : '#4a4f7d';
    const lb = document.getElementById('loadout');
    if (lb) {
      const w = CFG.weapons[p.weapon];
      if (!w) {
        lb.textContent = '空手 · 拳脚（无武器流派）｜ G 丢弃 / Q 切换';
      } else {
        const s = p.stones[p.weapon];
        lb.textContent = '武器：' + w.name + (s ? ' × 附魔石「' + this.stoneLabel(s) + '」' : '（无附魔石）') + ' ｜ Q 切换（' + p.weapons.length + ' 把）｜ G 丢弃';
      }
      if (this.state === 'ultChoice') lb.textContent += ' ｜ ' + this.ultDescText();
      else if (this.state === 'playing') lb.textContent += ' ｜ 大招: ' + this.ultName() + '（H 看说明）';
    }

    if (this.state === 'title' || this.state === 'gameover' || this.state === 'victory') {
      ov.style.display = 'flex';
      const h1 = ov.querySelector('h1');
      const p1 = ov.querySelector('p');
      const btn = document.getElementById('startBtn');
      if (this.state === 'title') {
        h1.textContent = '汇界 · 白盒原型';
        p1.textContent = '45° 斜视 · 房间制 Roguelite · Lv.' + (this.metaLevel || 1) + ' · 累计稳定度 ' + (this.loadSave().stability || 0);
        btn.textContent = '开始游戏';
      } else if (this.state === 'gameover') {
        h1.textContent = '投影崩解';
        p1.textContent = '本轮获得稳定度 ' + this.runStability + ' · 累计 ' + (this.loadSave().stability || 0) + ' · 经验 +' + (this.runMetaXp || 0);
        btn.textContent = '重新挑战（R）';
      } else {
        h1.textContent = this.victoryType === 'extract' ? '提前撤离' : '区域肃清 · 撤离点到达';
        p1.textContent = '本轮获得稳定度 ' + this.runStability + ' · 累计 ' + (this.loadSave().stability || 0) + ' · 击杀 ' + this.kills + ' · 经验 +' + (this.runMetaXp || 0);
        btn.textContent = '再来一局（R）';
      }
    } else {
      ov.style.display = 'none';
    }
    const mp = document.getElementById('modePick');
    const mmain = document.getElementById('menuMain');
    if (mp && mmain) {
      const picking = this.state === 'title' && this.menuPick;
      mp.style.display = picking ? 'block' : 'none';
      mmain.style.display = (this.state === 'title' && picking) ? 'none' : 'block';
    }
    const mprof = document.getElementById('menuProfile');
    if (mprof) {
      const sv = this.loadSave();
      mprof.textContent = 'Lv.' + (sv.level || 1) + ' · 经验 ' + (sv.xp || 0) + '/' + this.xpNeedMeta(sv.level || 1) + ' · 稳定度 ' + (sv.stability || 0) + ' · 天赋 ' + Object.keys(sv.talents || {}).length + '/30';
    }
    const tb = document.getElementById('talentBtn');
    if (tb) tb.style.display = this.state === 'title' ? 'inline-block' : 'none';
  }
}

/* ---------- 美术资源（ComfyUI 生成，加载失败自动回退程序化绘制） ---------- */
const ASSETS = {};
(function loadArtAssets() {
  if (typeof Image === 'undefined') return;
  const files = {
    hero: 'assets/hero.png',
    enemy_chaser: 'assets/enemy_chaser.png', enemy_shooter: 'assets/enemy_shooter.png',
    enemy_mage: 'assets/enemy_mage.png', enemy_assassin: 'assets/enemy_assassin.png',
    enemy_tank: 'assets/enemy_tank.png', enemy_boss: 'assets/enemy_boss.png',
    enemy_enchanter: 'assets/enemy_enchanter.png',
    bg_zone1: 'assets/bg_zone1.png', bg_zone2: 'assets/bg_zone2.png',
  };
  for (const k in files) {
    try { const im = new Image(); im.src = files[k]; ASSETS[k] = im; } catch (e) { /* ignore */ }
  }
})();

/* ---------- 启动 ---------- */
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  window.__game = new Game(canvas);
});
