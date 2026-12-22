/* 汇界 · 逆命 v2.0 —— 数据定义
 * 设计核心：血线蹦迪 + 技巧(擦弹/极限闪避/蓄力) + 无限聚变
 */
const D = {
  W: 1280, H: 720,
  arena: { x: 36, y: 96, w: 1208, h: 596 },
  player: { hp: 100, speed: 258, r: 13, dashCd: 0.9, dashTime: 0.16, dashSpeed: 1450, iframe: 0.26 },
  edgeFrac: 0.40,          // 险境（沸腾）阈值
  hitCapFrac: 0.30,        // 单次受伤上限（不暴毙）
  reviveFrac: 0.35,        // 命线触发后回复比例

  weapons: {
    fist:  { name: '崩拳', kind: 'melee', color: '#7cf2c8',
      interval: 0.22, dmg: 22, range: 88, arc: 2.1, chargeMax: 1.0,
      tag: '近战 · 蓄力', skill: '第 3 击「崩」· 蓄意轰拳', heavy: '蓄意轰拳', ult: '崩天',
      desc: '贴脸连打，第 3 击「崩」1.8× 伤害并击退。按住右键蓄力，满蓄轰出冲击波。' },
    blade: { name: '星刃', kind: 'melee', color: '#e08ad8',
      interval: 0.28, dmg: 28, range: 70, arc: 1.8, lunge: 46, chargeMax: 0.8,
      tag: '近战 · 突进', skill: '第 3 击放剑气 · 斩月', heavy: '斩月', ult: '千刃',
      desc: '前冲斩击；第 3 击放出一道穿透剑气。右键蓄力「斩月」横扫前方。' },
    gun:   { name: '脉冲铳', kind: 'ranged', color: '#7cc8ff',
      interval: 0.13, dmg: 11, speed: 920, r: 4, chargeMax: 0.7,
      tag: '远程 · 连射', skill: '高速连射 · 过载弹', heavy: '过载弹', ult: '弹幕',
      desc: '按住左键高速连射。右键蓄力「过载弹」：穿透一切并爆炸。' },
    staff: { name: '星杖', kind: 'ranged', color: '#ffd27c',
      interval: 0.40, dmg: 20, speed: 380, r: 7, homing: true, chargeMax: 0.7,
      tag: '远程 · 追踪', skill: '追踪星弹 · 陨星', heavy: '陨星', ult: '星陨',
      desc: '放出自动追踪的星弹。右键蓄力「陨星」：召唤 5 枚星陨轰炸。' },
    boomerang: { name: '回旋刃', kind: 'ranged', color: '#9be8ff',
      interval: 0.42, dmg: 26, speed: 760, r: 9, chargeMax: 0.8,
      tag: '中距 · 回旋', skill: '回旋双段 · 断空', heavy: '断空', ult: '千旋',
      desc: '掷出回旋刃：去程与回程各割一次。右键蓄力「断空」：巨型回旋刃横穿全场并爆炸。' },
  },

  /* 常规强化：可以重复叠加的成长刻印 */
  upgrades: [
    { id: 'power',  name: '力之刻印', tag: '力', desc: '伤害 +25%', fx: { dmg: .25 } },
    { id: 'haste',  name: '疾风刻印', tag: '技', desc: '攻击速度 +20%', fx: { rate: .2 } },
    { id: 'crit',   name: '锐眼',     tag: '技', desc: '暴击率 +15%（暴击 ×2）', fx: { crit: .15 } },
    { id: 'split',  name: '分裂',     tag: '射', desc: '攻击 +1 发；子弹命中时分裂出 2 枚 50% 子弹', fx: { shots: 1, split: 1 }, max: 1 },
    { id: 'bounce', name: '弹射',     tag: '射', desc: '子弹弹射 +2 次', fx: { bounce: 2 }, max: 2 },
    { id: 'homing', name: '追踪',     tag: '射', desc: '子弹自动追踪敌人', fx: { homing: 1 }, max: 1 },
    { id: 'explode', name: '爆裂',    tag: '火', desc: '命中引发 55 范围爆炸（12 伤）', fx: { explode: 12 }, max: 2 },
    { id: 'arc',    name: '雷引',     tag: '雷', desc: '每 4 次命中降下连锁闪电（12 伤）', fx: { arc: 1 }, max: 2 },
    { id: 'burn',   name: '焰蚀',     tag: '火', desc: '命中灼烧 4/秒 × 2 秒', fx: { burn: 1 }, max: 2 },
    { id: 'frost',  name: '冰结',     tag: '冰', desc: '命中减速；叠 3 层冻结', fx: { frost: 1 }, max: 2 },
    { id: 'leech',  name: '血饮',     tag: '血', desc: '造成伤害的 2% 转为治疗', fx: { leech: .02 }, max: 2 },
    { id: 'vigor',  name: '铁骨',     tag: '命', desc: '最大生命 +25 并回复 25', fx: { maxHp: 25 }, max: 2 },
    { id: 'thread', name: '续命线',   tag: '命', desc: '命线 +1（断线时以 35% 生命续命）', fx: { thread: 1 }, max: 1 },
    { id: 'boil',   name: '沸腾',     tag: '血', desc: '险境（<40% 生命）时伤害 +30%', fx: { boil: .3 }, max: 2 },
    { id: 'frenzy', name: '逆血',     tag: '血', desc: '险境时攻击速度 +30%', fx: { frenzy: .3 }, max: 2 },
    { id: 'dash',   name: '影步',     tag: '技', desc: '冲刺冷却 -20%，无敌帧 +0.04s', fx: { dashCd: -.2, dashIframe: .04 }, max: 2 },
    { id: 'graze',  name: '擦弹',     tag: '技', desc: '擦弹范围 +40%，擦弹充能 ×2', fx: { graze: 1 }, max: 1 },
    { id: 'energy', name: '蓄能',     tag: '技', desc: '能量获取 +30%', fx: { energy: .3 }, max: 2 },
    { id: 'ult',    name: '残响',     tag: '技', desc: '残响伤害 +30%，保命时间 +0.4s', fx: { ult: .3 }, max: 2 },
    { id: 'glass',  name: '玻璃大炮', tag: '血', desc: '伤害 +35%，受到伤害 +20%', fx: { dmg: .35, taken: .2 }, max: 1 },
    { id: 'pact',   name: '血契',     tag: '血', desc: '最大生命 -15，伤害 +30%', fx: { maxHp: -15, dmg: .3 }, max: 2 },
    { id: 'feast',  name: '嗜血',     tag: '血', desc: '击杀回复 1 生命', fx: { feast: 1 }, max: 2 },
    { id: 'bloodrage', name: '血怒',  tag: '血', desc: '受伤后 4 秒内伤害 +35%', fx: { bloodrage: 1 }, max: 1 },
    { id: 'magnet', name: '磁引',     tag: '技', desc: '拾取范围 +80%', fx: { magnet: 1 }, max: 1 },
  ],

  /* 隐藏聚变：凑齐 need 里的刻印自动触发（不占卡位、不设上限） */
  fusions: [
    { id: 'swarm',    name: '蜂群', need: ['split', 'bounce'],   desc: '分裂弹也可以弹射 +2 次' },
    { id: 'overload', name: '过载', need: ['arc', 'burn'],        desc: '雷击引爆灼烧，造成 70 范围爆炸' },
    { id: 'supercon', name: '超导', need: ['arc', 'frost'],       desc: '雷击冻结目标必定暴击' },
    { id: 'starfall', name: '星落', need: ['homing', 'split'],    desc: '追踪弹命中后再分裂出 2 枚追踪弹' },
    { id: 'bloodmoon', name: '血月', need: ['boil', 'frenzy'],     desc: '险境时伤害与攻速再 +20%' },
    { id: 'wind',     name: '疾风', need: ['haste', 'dash'],      desc: '冲刺后 1.5 秒攻速 +40%' },
    { id: 'aegis',    name: '不屈', need: ['thread', 'boil'],     desc: '断线重续后 5 秒伤害 +50%' },
    { id: 'vampire',  name: '血魔', need: ['leech', 'feast'],     desc: '吸血翻倍；溢出治疗转为护盾（≤30）' },
    { id: 'detonate', name: '殉爆', need: ['explode', 'burn'],    desc: '爆炸附带灼烧；灼烧敌人死亡时爆炸' },
    { id: 'iceburst', name: '冰爆', need: ['frost', 'explode'],   desc: '冻结敌人死亡时冰爆 70 范围' },
    { id: 'storm',    name: '雷暴', need: ['arc', 'haste'],       desc: '雷引改为每 3 次命中触发' },
    { id: 'backwater', name: '背水', need: ['crit', 'glass'],     desc: '暴击伤害 ×2.5（更赌命）' },
    { id: 'echo',     name: '回响', need: ['energy', 'ult'],      desc: '残响结束后返还 25 能量' },
    { id: 'fury',     name: '狂血', need: ['bloodrage', 'frenzy'], desc: '受伤后 3 秒内攻速 +30%' },
    { id: 'swallow',  name: '燕返', need: ['dash', 'graze'],      desc: '极限闪避后 1.5 秒暴击率 +35%' },
    { id: 'stormchain', name: '连锁', need: ['arc', 'bounce'],    desc: '雷引额外多弹射 1 个目标' },
  ],

  enemies: {
    chaser:  { name: '暴徒',  sprite: 'chaser',  hp: 180, r: 13, speed: 150, dmg: 16, color: '#ff7a6a' },
    shooter: { name: '射手',  sprite: 'shooter', hp: 140, r: 14, speed: 112, dmg: 13, color: '#7cc8ff' },
    mage:    { name: '术士',  sprite: 'mage',    hp: 130, r: 14, speed: 96,  dmg: 20, color: '#e08ad8' },
    tank:    { name: '重装',  sprite: 'tank',    hp: 480, r: 19, speed: 70,  dmg: 29, color: '#e0a14a' },
    elite:   { name: '精英',  sprite: 'tank',    hp: 950, r: 22, speed: 90,  dmg: 26, color: '#ffd27c' },
    add:     { name: '残影',  sprite: 'assassin',hp: 90,  r: 10, speed: 175, dmg: 10,  color: '#e08ad8' },
    boss:    { name: '投影·你', sprite: 'boss',  hp: 4500, r: 30, speed: 100, dmg: 19, color: '#7cf2c8' },
  },

  /* 8 波：前 7 波混编，第 8 波 Boss「投影·你」 */
  waves: [
    { name: '试探',     comp: { chaser: 5, shooter: 2 } },
    { name: '合围',     comp: { chaser: 6, shooter: 3, mage: 2 } },
    { name: '铁壁',     comp: { chaser: 6, shooter: 4, mage: 3, tank: 1 } },
    { name: '交错',     comp: { chaser: 8, shooter: 5, mage: 4 } },
    { name: '精英·壹',  comp: { elite: 1, chaser: 6, shooter: 3, mage: 2 } },
    { name: '箭雨',     comp: { shooter: 6, mage: 5, chaser: 6 } },
    { name: '终末前夜', comp: { tank: 2, elite: 1, mage: 4, chaser: 6, shooter: 4 } },
    { name: '投影·你',  boss: true },
  ],
};
