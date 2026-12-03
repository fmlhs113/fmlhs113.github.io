/* 마을지키기 — 옆 시점 성채 전투 엔진 (화면과 분리: 브라우저·시뮬레이터 공용) */
(function (G) {
  'use strict';
  const D = G.MJD, E = {};
  const rngMake = seed => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  E.rngMake = rngMake; E.hash = hash; E.points = () => 0; // render.js 호환
  const fxp = (B, f) => { f.sk = B.cur || null; B.fx.push(f); };

  /* ================= 저장 데이터 ================= */
  E.newSave = () => {
    const s = {
      v: 1, at: Date.now(), gold: 300, wave: 1, best: 0, kills: 0,
      heroes: {}, slots: { g: [null, null, null], f2: [null, null, null], f3: [null, null, null], f4: [null, null, null] },
      merc: null, castle: { lvl: 1, eq: { g: null } }, archers: { n: 0, lvl: 1 },
      items: [], runes: new Array(33).fill(0), gems: {}, hammers: 0, rwMade: {}, nextUid: 1, bossKilled: {},
      opts: { auto: false, repeat: false, autoSkill: true, speed: 1 }
    };
    D.GEMS.forEach(g => (s.gems[g] = [0, 0, 0, 0, 0, 0]));
    D.START_HEROES.forEach(id => (s.heroes[id] = { lvl: 1, eq: { w: null, a: null } }));
    s.slots.f2[0] = 'fsor'; s.slots.f2[1] = 'bama'; s.slots.g[0] = 'wbar';
    return s;
  };
  E.fixSave = s => {
    if (!s.gems) { s.gems = {}; D.GEMS.forEach(g => (s.gems[g] = [0, 0, 0, 0, 0, 0])); }
    D.GEMS.forEach(g => { s.gems[g] = s.gems[g] || [0, 0, 0, 0, 0, 0]; while (s.gems[g].length < 6) s.gems[g].push(0); }); s.wards = s.wards || {};
    if (!s.runes || s.runes.length !== 33) s.runes = new Array(33).fill(0);
    s.opts = Object.assign({ auto: false, repeat: false, autoSkill: true, speed: 1 }, s.opts || {});
    for (const id in s.heroes) { const q = s.heroes[id].eq = s.heroes[id].eq || {}; for (const k of D.HERO_SLOTS) if (!(k in q)) q[k] = null; }
    if (s.merc && !s.merc.kind) s.merc.kind = 'a1';
    { const seen = new Set(); for (const c of (s.charms || [])) { if (!c.uid || seen.has(c.uid)) c.uid = Date.now() * 100 + Math.floor(Math.random() * 1e4); seen.add(c.uid); } }
    if (!s.shardInit) { s.shardInit = 1; s.shards = (s.shards || 0) + Math.floor((s.best || 0) / 10) * D.SHARD_SRC.wave10 + Object.keys(s.bossKilled || {}).length * D.SHARD_SRC.boss; s.shardBoss = s.shardBoss || {}; for (const b in (s.bossKilled || {})) s.shardBoss['0:' + b] = 1; }
    // 용병 3종 각각 육성: mercs[kind], merc = 출전 중인 용병(같은 객체)
    if (!s.mercs) { s.mercs = {}; if (s.merc) s.mercs[s.merc.kind] = s.merc; s.mercSel = s.merc ? s.merc.kind : null; }
    s.merc = s.mercSel && s.mercs[s.mercSel] ? s.mercs[s.mercSel] : null;
    // 궁수대 폐지 → 쓴 골드 환불
    if (s.archers && (s.archers.n > 0 || s.archers.lvl > 1)) { let g = 0; for (let i = 0; i < s.archers.n; i++) g += D.archerCost(i); for (let l = 1; l < s.archers.lvl; l++) g += D.archerLvCost(l); s.gold += g; s.archers = { n: 0, lvl: 1 }; s._refund = g; }
    return s;
  };
  E.charmOwner = (s2, uid) => { for (const id in s2.heroes) { const cs = s2.heroes[id].charm || {}; if (cs.a === uid) return [id, 'a']; if (cs.t === uid) return [id, 't']; } return null; };
  E.hireCount = s => Object.keys(s.heroes).length - D.START_HEROES.length;
  E.itemBy = (s, uid) => s.items.find(i => i.uid === uid);
  E.floorOk = (s, f) => f === 'g' || f === 'f2' || s.castle.lvl >= D.FLOOR_UNLOCK[+f[1]];
  E.slotOf = (s, id) => { for (const f in s.slots) { const i = s.slots[f].indexOf(id); if (i >= 0) return [f, i]; } return null; };

  /* ================= 장비·효과 집계 ================= */
  const addTo = (o, k, v) => (o[k] = (o[k] || 0) + v);
  E.rwOf = it => (it && it.rw ? D.RW[it.rw] : null);
  E.itemFx = (it, slot) => {
    const fx = {}; if (!it) return fx;
    const rw = E.rwOf(it);
    const um = D.UP_MUL[it.up || 0];
    if (it.uniq) { const u = D.UNIQUES[it.uniq]; for (const k in u.fx) addTo(fx, k, u.fx[k] * um); }
    else if (it.set) { const p = D.SETS[it.set].pieces[it.base][1]; for (const k in p) addTo(fx, k, p[k] * um); }
    else if (rw) { const m = D.GRADE_EQ[it.grade || 0]; for (const k in rw.eq) addTo(fx, k, rw.eq[k] * m); }
    else if (D.BASES[it.base].acc) { const t = D.ACC_FX[it.base]; for (const k in t) addTo(fx, k, t[k][it.grade || 0]); }
    else for (const s of it.ins) if (s.t === 'gem') { const t = D.GEM_FX[slot] && D.GEM_FX[slot][s.g]; if (t) addTo(fx, t[0], t[1][s.q]); }
    if (it.craft) { const C = D.CRAFT[it.craft], m = D.GRADE_EQ[it.grade || 0]; for (const k in C.fx) addTo(fx, k, C.fx[k] * m); }
    if (it.cor && it.cor.mod !== undefined) { const M = D.CORRUPT_MODS[it.cor.mod]; for (const k in M.fx) addTo(fx, k, M.fx[k]); }
    if (it.cor && it.cor.k === 'brick') for (const k in fx) fx[k] *= 0.8;
    return fx;
  };
  E.stats = s => {
    const glob = {}, hero = {}, auras = {}, castle = {};
    // 보유 효과 (같은 룬워드는 최고 등급 1개)
    const best = {};
    for (const it of s.items) if (it.rw) best[it.rw] = Math.max(best[it.rw] ?? -1, it.grade || 0);
    for (const id in best) { const rw = D.RW[id], m = D.GRADE_OWN[best[id]]; for (const k in rw.own) addTo(glob, k, rw.own[k] * m); }
    const made = Object.keys(s.rwMade).length;
    for (const c of D.CHRON) if (made >= c.n) for (const k in c.fx) addTo(glob, k, c.fx[k]);
    // 장착품
    const take = (who, uid, slot) => {
      const it = E.itemBy(s, uid); if (!it) return;
      const fx = E.itemFx(it, slot);
      for (const k in fx) {
        if (k.startsWith('aura')) auras[k] = Math.max(auras[k] || 0, fx[k]);
        else if (['hp', 'physRed', 'regen', 'find', 'resFire', 'resCold', 'resLit', 'resPoi', 'resAll', 'def', 'thorns'].includes(k)) addTo(castle, k, fx[k]);
        else addTo(who, k, fx[k]);
      }
    };
    for (const id in s.heroes) { hero[id] = {}; const e = s.heroes[id].eq || {}; for (const k in e) take(hero[id], e[k], D.slotType(k));
      const sc = {}; for (const k in e) { const it = e[k] && E.itemBy(s, e[k]); if (it && it.set) sc[it.set] = (sc[it.set] || 0) + 1; }
      for (const sid in sc) for (const [n, fx] of D.SETS[sid].bonus) if (sc[sid] >= n) for (const k in fx) { if (['hp', 'physRed', 'resAll', 'resFire', 'resCold', 'resLit', 'resPoi'].includes(k)) addTo(castle, k, fx[k]); else addTo(hero[id], k, fx[k]); } }
    hero.merc = {}; if (s.merc) { const e = s.merc.eq; take(hero.merc, e.w, 'w'); take(hero.merc, e.h, 'h'); take(hero.merc, e.a, 'a'); }
    take(castle, s.castle.eq.g, 'g');
    // 보유 효과 중 성채 관련은 성채로
    for (const k of ['hp', 'physRed', 'resAll', 'find']) if (glob[k]) { addTo(castle, k, glob[k]); delete glob[k]; }
    // 애니참·횃불: 영웅마다 1개씩 장착 (애니 칸 + 횃불 칸, 횃불은 같은 직업만)
    const ch = s.charms || []; let maxA = 0, maxT = 0;
    for (const id in s.heroes) { const cs = s.heroes[id].charm || {}, a = cs.a && ch.find(c => c.uid === cs.a), t = cs.t && ch.find(c => c.uid === cs.t);
      if (a) { addTo(hero[id], 'dmg', a.v * 2); addTo(hero[id], 'crit', a.v / 4); maxA = Math.max(maxA, a.v); }
      if (t && t.cls === D.HERO[id].cls) { addTo(hero[id], 'dmg', t.v * 3); addTo(hero[id], 'cdr', t.v / 4); maxT = Math.max(maxT, t.v); } }
    if (maxA) addTo(castle, 'resAll', maxA); if (maxT) addTo(castle, 'resAll', maxT / 2);
    // 보스 각인 · 성물 (환생해도 유지)
    const CK = ['hp', 'physRed', 'resAll', 'resFire', 'resCold', 'resLit', 'resPoi', 'find'];
    const bonus = (k, v) => { if (!v) return; if (CK.includes(k)) addTo(castle, k, v); else if (k === 'gold' || k === 'bossDmg') addTo(glob, k, v);
      else for (const id in s.heroes) { const H = D.HERO[id]; if (k === 'melee') { if (H.melee) addTo(hero[id], 'dmg', v); } else if (k === 'ranged') { if (!H.melee) addTo(hero[id], 'aspd', v); } else addTo(hero[id], k, v); } };
    for (const id in (s.engr || {})) { const L = s.engr[id] || 0, G = D.ENGR[id]; if (G && L) for (const k in G.per) bonus(k, G.per[k] * L); }
    const rl = s.relics || {}; for (const r of D.RELICS) if (rl[r.id]) for (const k in r.fx) bonus(k, r.fx[k] * E.relicPower(s, r.id));
    for (let a = 1; a <= 5; a++) if (D.RELICS.filter(r => r.act === a).every(r => rl[r.id])) { const S = D.RELIC_SET[a][1]; for (const k in S) bonus(k, S[k]); }
    return { glob, hero, auras, castle, made };
  };

  /* ================= 웨이브 구성 ================= */
  const pickW = (r, w) => { const ks = Object.keys(w); let t = ks.reduce((a, k) => a + w[k], 0) * r(); for (const k of ks) { t -= w[k]; if (t <= 0) return k; } return ks[0]; };
  E.pool = w => D.ACT1_POOL.filter(p => p.from <= w).pop().mon;
  E.buildWave = w => {
    const r = rngMake(hash('wave' + w)), q = [], pool = E.pool(w);
    const named = D.NAMED_WAVES[w];
    const n = Math.min(45, 8 + Math.floor(w * 0.75)) - (named ? 4 : 0);
    for (let i = 0; i < n; i++) q.push({ sp: pickW(r, pool), grade: 'normal', gap: 0.45 + r() * 0.45 });
    if (w % 5 === 0 && !named) { const sp = pickW(r, pool), c = D.CHAMP[Math.floor(r() * D.CHAMP.length)]; for (let i = 0; i < 3; i++) q.splice(Math.floor(n / 2) + i, 0, { sp, grade: 'champion', champ: c, gap: 0.5 }); }
    if (w % 10 === 7) {
      const sp = pickW(r, pool), md = D.MOD_POOL[Math.floor(r() * D.MOD_POOL.length)];
      q.push({ sp, grade: 'unique', mods: [md], uname: D.UNIQ_PRE[Math.floor(r() * 10)] + ' ' + D.UNIQ_SUF[Math.floor(r() * 8)], gap: 1 });
      for (let i = 0; i < 4; i++) q.push({ sp, grade: 'minion', mods: [md], gap: 0.35 });
    }
    if (named) {
      const sup = D.SUPER[named];
      q.push({ sup: named, grade: sup.boss ? 'boss' : 'super', gap: 1.2 });
      if (!sup.boss) for (let i = 0; i < 4; i++) q.push({ sp: sup.base, grade: 'minion', mods: sup.mods.slice(0, 1), gap: 0.35 });
    }
    return q;
  };

  /* 보스 던전 구성: 그 액트 후반 몬스터 + 챔피언 2무리 + 보스 */
  E.buildDungeon = (id, w) => {
    if (id === 'cow') { const r = rngMake(hash('cow' + w)), q = []; for (let i = 0; i < 34; i++) q.push({ sp: 'cow', grade: r() < 0.2 ? 'champion' : 'normal', champ: D.CHAMP[1], gap: 0.3 }); q.splice(20, 0, { sup: 'cowking', grade: 'super', gap: 1 }); return q; }
    if (id === 'countess') { const r = rngMake(hash('ct' + w)), q = [], P0 = E.pool(45), P = {}; for (const k in P0) if (D.MON[k] && D.MON[k].undead) P[k] = P0[k]; if (!Object.keys(P).length) Object.assign(P, P0); for (let i = 0; i < 18; i++) q.push({ sp: pickW(r, P), grade: r() < 0.2 ? 'champion' : 'normal', champ: D.CHAMP[0], gap: 0.4 }); q.push({ sup: 'countess', grade: 'super', gap: 1.2 }); for (let i = 0; i < 6; i++) q.push({ sp: pickW(r, P), grade: 'normal', gap: 0.4 }); return q; }
    if (id === 'uber' || id === 'torch') { const r = rngMake(hash('ub' + id + w)), q = []; const pool = E.pool(id === 'uber' ? 195 : 245);
      const pack = n => { for (let i = 0; i < n; i++) q.push({ sp: pickW(r, pool), grade: r() < 0.25 ? 'champion' : 'normal', champ: D.CHAMP[0], gap: 0.4 }); };
      if (id === 'uber') { pack(14); q.push({ sup: 'uberdiablo', grade: 'boss', gap: 1.5 }); } else { pack(8); q.push({ sup: 'ubermeph', grade: 'boss', gap: 1.2 }); pack(6); q.push({ sup: 'uberbaal', grade: 'boss', gap: 1.2 }); pack(6); q.push({ sup: 'uberdiablo', grade: 'boss', gap: 1.5 }); }
      return q; }
    const dg = D.DUNGEONS.find(x => x.id === id), r = rngMake(hash('dun' + id + w)), pool = E.pool(dg.wave - 5), q = [];
    for (let i = 0; i < 16; i++) q.push({ sp: pickW(r, pool), grade: 'normal', gap: 0.4 + r() * 0.4 });
    for (let k = 0; k < 2; k++) { const sp = pickW(r, pool), c = D.CHAMP[Math.floor(r() * D.CHAMP.length)]; for (let i = 0; i < 3; i++) q.splice(5 + k * 6 + i, 0, { sp, grade: 'champion', champ: c, gap: 0.5 }); }
    q.push({ sup: id, grade: 'boss', gap: 1.5 });
    return q;
  };
  /* 던전 일일 상태 */
  E.today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  E.dunState = s => {
    if (!s.dun) s.dun = { day: '', left: {}, tier: {}, tokens: {}, clears: {} };
    const day = E.today(); if (s.dun.day !== day) { s.dun.day = day; for (const d of D.DUNGEONS) s.dun.left[d.id] = D.DUN_PER_DAY; }
    for (const d of D.DUNGEONS) { if (s.dun.left[d.id] === undefined) s.dun.left[d.id] = D.DUN_PER_DAY; s.dun.tier[d.id] = s.dun.tier[d.id] || 1; s.dun.tokens[d.id] = s.dun.tokens[d.id] || 0; s.dun.clears[d.id] = s.dun.clears[d.id] || 0; }
    return s.dun;
  };
  E.dunOpen = (s, id) => !!(s.bossKilled && s.bossKilled[id]);
  E.uberState = s => { const st = E.dunState(s); if (!st.uber || st.uber.day !== st.day) st.uber = { day: st.day, uber: 1, torch: 1 }; for (const k in D.UBER) if (st.uber[k] === undefined) st.uber[k] = 1; st.utier = st.utier || {}; s.organs = s.organs || { brain: 0, horn: 0, eye: 0 }; s.charms = s.charms || []; return st.uber; };
  E.uberOpen = (s, id) => D.UBER[id].needBoss ? !!(s.bossKilled && s.bossKilled[D.UBER[id].needBoss]) : Object.keys(D.ORGANS).every(k => (s.organs || {})[k] > 0);
  E.uberTier = (s, id) => (E.dunState(s).utier || {})[id] || 0;
  E.uberEnter = (s, id) => { const u = E.uberState(s); if (!(u[id] > 0) || !E.uberOpen(s, id)) return 0; u[id]--; if (id === 'torch') for (const k in D.ORGANS) s.organs[k]--; return D.UBER[id].wave; };
  E.uberReward = (s, id, win, diff) => { E.uberState(s); if (!win) return null; const st = E.dunState(s), T = st.utier[id] || 0; st.utier[id] = T + 1; if (D.UBER[id].special) return { special: true, tier: T + 1 }; const [lo, hi] = D.dif(diff || 0).charm, v = lo + Math.floor(Math.random() * (hi - lo + 1)) + Math.min(20, T);
    const cu = Date.now() * 100 + Math.floor(Math.random() * 100), c = id === 'uber' ? { uid: cu, type: 'anni', v } : { uid: cu, type: 'torch', v, cls: ['sor', 'ama', 'nec', 'pal', 'bar', 'dru', 'asn', 'war'][Math.floor(Math.random() * 8)] }; s.charms.push(c); return c; };
  E.dunEnter = (s, id) => { const st = E.dunState(s); if (!E.dunOpen(s, id) || st.left[id] <= 0) return 0; st.left[id]--; return D.dunWave(D.DUNGEONS.find(x => x.id === id), st.tier[id]); };
  E.dunReward = (s, id, win) => { const st = E.dunState(s); if (!win) return null; const n = (1 + (st.tier[id] >= 5 ? 1 : 0) + (st.tier[id] >= 10 ? 1 : 0)) * D.dunTokMul(s.diff || 0); st.tokens[id] += n; st.clears[id]++; st.tier[id]++; const dg = D.DUNGEONS.find(x => x.id === id); let organ = null; if (dg.organ && Math.random() < D.ORGAN_DROP) { E.uberState(s); s.organs[dg.organ]++; organ = dg.organ; } return { tokens: n, tier: st.tier[id], organ }; };
  E.dunBuy = (s, id, shopId) => {
    const st = E.dunState(s), it = D.DUN_SHOP.find(x => x.id === shopId), dg = D.DUNGEONS.find(x => x.id === id);
    if (st.tokens[id] < it.cost) return null; st.tokens[id] -= it.cost;
    if (shopId === 'hammer') { s.hammers++; return '소켓 망치 1개'; }
    if (shopId === 'rune') { const ri = dg.runeTop - Math.floor(Math.random() * 5); s.runes[ri]++; return D.RUNES[ri] + ' 룬'; }
    const ks = Object.keys(D.ACC_FX), b = ks[Math.floor(Math.random() * ks.length)], x = Math.random(), top = id === 'mephisto' ? 3 : id === 'duriel' ? 3 : 2, g = x < 0.6 ? 1 : x < 0.9 ? 2 : top;
    s.items.push({ uid: s.nextUid++, base: b, sock: 0, ins: [], rw: null, grade: g }); return D.GRADES[g] + ' ' + D.BASES[b].name;
  };

  /* ================= 전투 생성 ================= */
  E.SLOTPOS = { g: [[4.45, 8.75], [5.05, 9.45], [5.65, 8.75]], f2: [[0.95, 6.55], [1.95, 6.55], [2.95, 6.55]], f3: [[0.95, 4.95], [1.95, 4.95], [2.95, 4.95]], f4: [[0.95, 3.35], [1.95, 3.35], [2.95, 3.35]], m: [[2.0, 1.75]] };
  const FLOOR_IDX = { g: 1, f2: 2, f3: 3, f4: 4 };
  E.create = (s, w, opts) => {
    opts = opts || {};
    const diff = opts.diff !== undefined ? opts.diff : (s.diff || 0), dw = w; w = w + D.dif(diff).add;
    const st = E.stats(s), c = st.castle;
    const shrine = w % 5 === 0 ? D.SHRINES[hash('sh' + w) % D.SHRINES.length] : null;
    const RL = id => (s.reb && s.reb.up && s.reb.up[id]) || 0;
    const rawRes = k => (c[k] || 0) + (c.resAll || 0) + RL('wall'), res = k => Math.min(D.CAP.res, rawRes(k));
    // 저항 상한(75) 초과분 → 체력 (초과 1당 +1%, 4원소 평균)
    const resOver = ['resFire', 'resCold', 'resLit', 'resPoi'].reduce((a, k) => a + Math.max(0, rawRes(k) - D.CAP.res), 0) / 4;
    const maxhp = D.castleHp(s.castle.lvl) * (1 + (c.hp || 0) / 100) * Math.pow(1.12, RL('wall')) * (1 + resOver / 100);
    const B = {
      w, s, st, shrine, time: 0, phase: 'run', queue: opts.dun ? E.buildDungeon(opts.dun, dw) : E.buildWave(dw), dun: opts.dun || null, diff, dw, spawnT: 0.5, uid: 1,
      rng: rngMake(hash('c' + w) ^ (opts.seed || Date.now() & 0xffff)),
      mons: [], towers: [], sums: [], grounds: [], pending: [], zones: [], corpses: [], fx: [], events: [], buffs: {}, nums: [],
      castle: { hp: maxhp, max: maxhp, physRed: Math.min(D.CAP.physRed, (c.physRed || 0) + (c.def || 0) * 0.3 + (shrine && shrine.id === 'armor' ? 30 : 0)), regen: c.regen || 0, thorns: c.thorns || 0, res: { fire: res('resFire'), cold: res('resCold'), lit: res('resLit'), poi: res('resPoi') }, hit: 0 },
      gold: 0, drops: { runes: [], gems: [], items: [], hammers: 0 }, find: (c.find || 0), kills: 0,
      autoSkill: s.opts.autoSkill, path: { pts: [{ x: 20.5, y: 9.3 }, { x: 3.5, y: 9.3 }] }, st2: { theme: 'camp' }
    };
    B.st.theme = D.dunTheme(opts.dun, dw);
    // 영웅 배치
    for (const f of ['g', 'f2', 'f3', 'f4']) {
      if (!E.floorOk(s, f)) continue;
      s.slots[f].forEach((id, i) => {
        if (!id || !s.heroes[id]) return;
        const H = D.HERO[id], p = E.SLOTPOS[f][i];
        if (H.melee !== (f === 'g')) return;
        B.towers.push({ id: B.uid++, hid: id, H, hero: { id, cls: H.cls, lvl: s.heroes[id].lvl, name: H.name }, x: p[0], y: p[1], floor: FLOOR_IDX[f], cd: 0.3 + i * 0.2, skCd: 2, face: f === 'g' ? 0 : -0.2, flash: 0, disT: 0, slowT: 0, traps: [], dmgDone: 0, empT: 0 });
      });
    }
    if (s.merc) { const M = D.mercDef(s.merc), p = M.T.pos; B.towers.push({ id: B.uid++, hid: 'merc', isMerc: true, mcls: M.T.cls, mcol: M.T.color, H: { name: s.merc.name, atk: M.atk, sk: M.sk, reach: M.T.reach, fxk: M.fx }, hero: { id: 'merc', cls: 'merc', lvl: s.merc.lvl, name: s.merc.name }, x: p[0], y: p[1], floor: 5, cd: 0.5, skCd: 2, face: -0.2, flash: 0, disT: 0, slowT: 0, traps: [], dmgDone: 0 }); }
    // 장비 외형 (그림용)
    for (const t of B.towers) { const q = t.isMerc ? (s.merc && s.merc.eq) : (s.heroes[t.hid] && s.heroes[t.hid].eq); t.gear = {}; if (q) for (const k of ['w', 's', 'a', 'h']) { const it = q[k] && E.itemBy(s, q[k]); if (it) { const fx = it.uniq ? (D.UNIQUES[it.uniq] || {}).fx || {} : it.rw ? (D.RW[it.rw] || {}).eq || {} : {}, el = ['fire', 'cold', 'lit', 'poi', 'mag'].reduce((b, x) => ((fx[x] || 0) > (fx[b] || 0) ? x : b), null), EC = { fire: '#ff7a2a', cold: '#8ad8ff', lit: '#ffe14a', poi: '#7ad060', mag: '#c080ff' }; t.gear[k] = { rw: !!it.rw, g: it.grade || 0, base: it.base, uq: !!it.uniq, st: !!it.set, c: el && (it.uniq || it.rw) ? EC[el] : it.uniq ? '#d8b060' : it.set ? '#50d850' : it.rw ? '#ff9a3a' : null }; } } }
    // 영웅별 최종 배율
    const g = st.glob;
    const allAura = Math.max(0, ...B.towers.filter(t => t.H.passive === 'allAura').map(t => t.H.pv));
    for (const t of B.towers) {
      const m = st.hero[t.hid] || {};
      let floorAura = 0; for (const o of B.towers) if (o.H.passive === 'aura' && Math.abs(o.floor - t.floor) <= 1) floorAura = Math.max(floorAura, o.H.pv);
      t.dmgP = (m.dmg || 0) + (g.allDmg || 0) + floorAura + allAura + (st.auras.auraDmg || 0) + (shrine && shrine.id === 'combat' ? 25 : 0);
      t.aspd = (m.aspd || 0) + (g.allAspd || 0) + (st.auras.auraAspd || 0) + (shrine && shrine.id === 'speed' ? 25 : 0);
      t.cdr = Math.min(D.CAP.cdr, (m.cdr || 0) + (g.allCdr || 0) + (st.auras.auraCdr || 0) + (shrine && shrine.id === 'skill' ? 30 : 0));
      t.crit = Math.min(D.CAP.crit, 5 + (m.crit || 0) + (g.crit || 0));
      t.critDmg = 150 + (m.critDmg || 0) + (g.critDmg || 0);
      t.elem = { fire: (m.fire || 0) + (g.fire || 0), cold: (m.cold || 0) + (g.cold || 0), lit: (m.lit || 0) + (g.lit || 0), poi: (m.poi || 0) + (g.poi || 0), mag: (m.mag || 0) + (g.mag || 0) };
      t.undead = m.undead || 0; t.leech = m.leech || 0; t.bleed = (m.bleed || 0) + (g.bleed || 0);
      t.lv = D.lvMul(t.hero.lvl);
      const ho = !t.isMerc && s.heroes[t.hid];
      if (ho) { const gr = ho.grade || 0, stars = ho.star || 0; t.cg = gr; t.lv *= D.GRADE_HERO_MUL[gr] * (1 + stars * D.STAR_MUL);
        const TR = D.heroTraits(t.hid); t.tr = {}; if (gr >= 1 && TR[1][2]) t.tr[TR[1][2]] = 1; if (gr >= 2) { if (TR[2][2]) t.tr[TR[2][2]] = 1; t.crit = Math.min(D.CAP.crit, t.crit + 10); }
        if (gr >= 3) { t.skMul = 1.6; t.skCdMul = 0.75; t.skN = 2; } if (gr >= 4) t.tr.myth = t.H.cls;
        const c = t.H.cls; if (gr >= 4) { if (c === 'bar') t.aspd += 40; if (c === 'asn') { t.crit = Math.min(D.CAP.crit, t.crit + 25); t.critDmg += 100; } if (c === 'dru') { t.skCdMul = (t.skCdMul || 1) * 0.6; t.skMul = (t.skMul || 1) * 1.5; } if (c === 'sor') for (const k in t.elem) t.elem[k] += 50; } }
    }
    // 직업 시너지: 같은 직업의 서로 다른 빌드 2명 / 3명
    { const cnt = {}; for (const t of B.towers) if (!t.isMerc) (cnt[t.H.cls] = cnt[t.H.cls] || new Set()).add(t.hid); B.syn = {};
      for (const c in cnt) { const n = cnt[c].size; if (n < 2) continue; const k = n >= 3 ? 1 : 0.5; B.syn[c] = n; const S = D.SYN[c];
        for (const t of B.towers) { if (S.all) for (const f in S.all) t[f === 'dmg' ? 'dmgP' : f] = (t[f === 'dmg' ? 'dmgP' : f] || 0) + S.all[f] * k; if (S.cls && t.H.cls === c) for (const f in S.cls) t[f === 'dmg' ? 'dmgP' : f] += S.cls[f] * k; if (S.melee && t.H.melee) t.dmgP += S.melee * k; if (S.ranged && !t.H.melee) t.aspd += S.ranged * k; }
        if (S.enemyRes) B.synRes = (B.synRes || 0) + S.enemyRes * k; if (S.physRed) B.castle.physRed = Math.min(D.CAP.physRed, B.castle.physRed + S.physRed * k); if (S.sum) B.synSum = 1 + S.sum * k; } }
    // 팔라딘 카드 오라 (레어: 피해 +10%, 에픽: 공속 +15%·치명 +10, 신화: 모든 층 피해 +20%·공속 +15%)
    for (const p of B.towers) { const gr = p.cg || 0; if (p.H.cls !== 'pal' || gr < 1) continue; for (const t of B.towers) { const nearF = gr >= 4 || Math.abs(p.floor - t.floor) <= 1; if (!nearF) continue; t.dmgP += gr >= 4 ? 20 : 10; if (gr >= 2) { t.aspd += 15; t.crit = Math.min(D.CAP.crit, t.crit + 10); } } }
    B.insight = Math.max(0, ...B.towers.filter(t => t.H.passive === 'insight').map(t => t.H.pv));
    B.enemyRes = (g.enemyRes || 0) + (B.synRes || 0);
    B.affix = (B.diff || 0) >= 3 && !opts.chal ? D.affixOf(B.diff - 2, B.dw || 1) : []; B.aff = {}; for (const a of B.affix) B.aff[a] = (s.wards || {})[a] ? 0.5 : 1;
    const SR = opts.chal ? null : E.seasonRule(); B.sRule = SR; if (SR && SR.elem) for (const t of B.towers) { t.elem = t.elem || {}; t.elem[SR.elem] = (t.elem[SR.elem] || 0) + SR.v; }
    B.engr = s.engr || {}; B.bossDmg = (g.bossDmg || 0) + (SR && SR.boss ? SR.boss : 0); B.uTier = opts.dun && D.UBER[opts.dun] ? E.uberTier(s, opts.dun) : 0;
    B.goldMul = (opts.dun === 'cow' ? 3 : 1) * (1 + RL('gold') * 0.12 + (SR && SR.gold ? SR.gold : 0)) + (g.gold || 0) / 100 + ((B.engr.baal || 0) >= 20 ? 0.2 : 0);
    for (const t of B.towers) if (!t.isMerc) { t.lv *= D.balDiff(t.hid, diff); const v = D.SKV[(s.heroes[t.hid] && s.heroes[t.hid].lvl >= D.SKV_LV && s.heroes[t.hid].skv) || 0]; if (v && v.n !== '기본') { const sk = Object.assign({}, t.H.sk); if (v.dmg) { if (sk.mul) sk.mul *= v.dmg; if (sk.dmg) sk.dmg *= v.dmg; } if (v.cd) sk.cd *= v.cd; if (v.cnt && typeof sk.n === 'function') { const f0 = sk.n; sk.n = lv => Math.max(1, Math.round(f0(lv) * v.cnt)); } else if (v.cnt && typeof sk.n === 'number') sk.n = Math.round(sk.n * v.cnt); if (v.r && sk.rad) sk.rad *= v.r; t.H = Object.assign({}, t.H, { sk }); } }
    for (const t of B.towers) if (!t.isMerc) { t.tr = t.tr || {}; const el = t.H.atk.elem; if ((B.engr.andariel || 0) >= 20) t.tr.e_poi = 1; if ((B.engr.duriel || 0) >= 20 && el === 'cold') t.tr.e_frz = 1; if ((B.engr.mephisto || 0) >= 20 && el === 'lit') t.tr.bounce = 1; if ((B.engr.diablo || 0) >= 20 && el === 'fire') t.tr.e_burn = 1; } { const pw = Math.pow(1.1, RL('power')); if (pw > 1) for (const t of B.towers) t.lv *= pw; }
    B.archers = { n: s.archers.n, dmg: D.DMG_UNIT * 0.35 * Math.pow(1.1, s.archers.lvl - 1), t: 0 };
    return B;
  };

  /* ================= 몬스터 ================= */
  const mkMon = (B, q) => {
    const sup = q.sup ? D.SUPER[q.sup] : null;
    const sp = sup && sup.boss ? sup : D.MON[sup ? sup.base : q.sp];
    const w = B.w, lane = D.LANES[Math.floor(B.rng() * 3)];
    const m = {
      id: B.uid++, spId: sup ? (sup.boss ? q.sup : sup.base) : q.sp, sp, grade: q.grade, kind: (sup && sup.kind) || sp.kind, col: (sup && sup.col) || sp.col, name: sup ? sup.name : sp.name,
      mods: (q.mods || []).concat(sup && sup.mods ? sup.mods : []), res: Object.assign({}, sp.res, D.monRes(sup && sup.boss ? q.sup : (sup ? sup.base : q.sp), B.diff || 0) || {}), boss: !!(sup && sup.boss), supId: q.sup || null,
      x: D.SPAWN_X, y: sp.flying ? D.FLY_Y + (B.rng() - 0.5) : lane, dir: Math.PI, spd: sp.spd * (0.9 + B.rng() * 0.2), flying: !!sp.flying, ranged: !!sp.ranged,
      atk: D.monAtk(w) * (sp.atk || 1), aEl: sp.aEl || 'phys', slowP: 0, slowT: 0, frzT: 0, stunT: 0, fleeT: 0, dotD: 0, dotT: 0, curse: null, atkT: 0.5, specT: 3, teleT: 5,
      alive: true, hit: 0, anim: B.rng() * 10, L: w
    };
    if (q.champ) { m.name = q.champ.name + ' ' + m.name; if (q.champ.atk) m.atk *= q.champ.atk; if (q.champ.spd) m.spd *= q.champ.spd; }
    if (q.uname) m.name = q.uname;
    let gm = { normal: 1, minion: 1.5, champion: 3, unique: 4, super: 1, boss: 1 }[q.grade];
    if (sup) gm = sup.hp; if (q.champ) gm = q.champ.hp;
    for (const md of m.mods) { if (md === 'strong') m.atk *= 2; if (md === 'fast') m.spd *= 1.35; if (md === 'fireEnch') m.aEl = 'fire'; if (md === 'coldEnch') m.aEl = 'cold'; if (md === 'litEnch') m.aEl = 'lit'; }
    m.maxhp = m.hp = D.monHp(w) * (sup && sup.boss ? 1 : D.MON[m.spId].hp) * gm * D.dif(B.diff || 0).hp * Math.pow(D.UBER_TIER_HP, B.uTier || 0);
    m.atk *= D.dif(B.diff || 0).atk;
    m.gold = D.killGold(w) * { normal: 1, minion: 1.5, champion: 5, unique: 12, super: 40, boss: 100 }[q.grade] * (1 + D.AFFIX_GOLD * ((B.affix || []).length));
    if (B.aff) { if (B.aff.swift) m.spd *= 1 + 0.3 * B.aff.swift; if (B.aff.ward) for (const el of ['fire', 'cold', 'lit', 'poi']) m.res[el] = (m.res[el] || 0) + 15 * B.aff.ward; }
    m.stopX = m.flying ? D.WALL_X - 1.2 : m.ranged ? D.WALL_X + 3.5 + B.rng() * 1.5 : D.WALL_X + B.rng() * 0.4;
    if (m.boss) { m.y = D.LANES[1]; m.stopX = D.WALL_X + 0.6; }
    return m;
  };


  /* 웨이브 미리보기: 구성·특성·저항 */
  E.waveInfo = (s, w) => {
    const B = E.create(s, w, { seed: 1 }), ms = B.queue.map(q => mkMon(B, q)), N = ms.length || 1;
    const cnt = {}; for (const m of ms) { const k = m.boss || m.supId ? '★ ' + m.name : m.grade === 'champion' ? m.name : m.grade === 'unique' ? '◆ ' + m.name : m.grade === 'minion' ? m.sp.name + ' (부하)' : m.name; cnt[k] = (cnt[k] || 0) + 1; }
    const pct = f => Math.round(ms.filter(f).length / N * 100);
    const els = ['fire', 'cold', 'lit', 'poi', 'phys', 'mag'];
    const res = {}; for (const e of els) { const imm = pct(m => (m.res[e] || 0) >= 100), effImm = pct(m => E.effRes(B, m, e) >= 100), avg = Math.round(ms.reduce((a, m) => a + Math.min(100, m.res[e] || 0), 0) / N), effAvg = Math.round(ms.reduce((a, m) => a + Math.min(100, E.effRes(B, m, e)), 0) / N); res[e] = { imm, effImm, avg, effAvg }; }
    const mods = {}; for (const m of ms) for (const md of m.mods) mods[md] = (mods[md] || 0) + 1;
    return { w, n: ms.length, cnt, res, mods, shrine: B.shrine, flying: pct(m => m.flying), ranged: pct(m => m.ranged), undead: pct(m => m.sp.undead), boss: ms.find(m => m.boss || m.supId), hp: D.monHp(B.w) * D.dif(B.diff || 0).hp, atk: D.monAtk(B.w) * D.dif(B.diff || 0).atk, gold: D.waveGold(B.w), conv: !!((B.st.auras.auraConv || 0) > 0 || B.enemyRes > 0) };
  };


  /* 영웅 상세 스탯 (배치 안 됐으면 임시 배치 기준) */
  E.heroDetail = (s, id) => {
    const w = Math.min(s.wave, D.MAX_WAVE); let B = E.create(s, w, { seed: 1 }), t = B.towers.find(x => x.hid === id), temp = false;
    if (!t) { const c = JSON.parse(JSON.stringify(s)); E.fixSave(c); const H = D.HERO[id], f = H.melee ? 'g' : 'f2'; c.slots[f][0] = id; B = E.create(c, w, { seed: 1 }); t = B.towers.find(x => x.hid === id); temp = true; }
    const H = D.HERO[id], a = H.atk, hits = (a.hits || 1) * (a.n || 1);
    const per = D.DMG_UNIT * t.lv * a.mul * (1 + t.dmgP / 100), cd = a.cd / (1 + t.aspd / 100), critM = 1 + t.crit / 100 * (t.critDmg / 100 - 1);
    return { t, temp, per, cd, hits, dps: per * hits / cd * critM, skDmg: t.H.sk.mul ? D.DMG_UNIT * t.lv * t.H.sk.mul * (1 + t.dmgP / 100) : 0, skCd: t.H.sk.cd * (1 - t.cdr / 100), mods: B.st.hero[id] || {} };
  };

  /* ================= 피해 ================= */
  E.effRes = (B, m, e) => {
    let r = m.res[e] || 0, red = 0;
    if (m.curse && m.curse.t > 0) { if (m.curse.type === 'amp' && e === 'phys') red = Math.max(red, D.AMP_RED); if (m.curse.type === 'lr' && e !== 'phys' && e !== 'mag') red = Math.max(red, m.curse.v); }
    if (e === 'phys') red = Math.max(red, B.insight);
    const A = B.st.auras;
    if (e === 'fire' || e === 'cold' || e === 'lit') red = Math.max(red, A.auraConv || 0);
    if (r >= 100) r -= red / 5; else r -= red;
    if (r < 100) { if (e !== 'phys' && e !== 'mag') r -= B.enemyRes; if (e === 'lit') r -= A.auraLitRes || 0; if (e === 'cold') r -= A.auraColdRes || 0; if (e === 'fire') r -= A.auraFireRes || 0; }
    return Math.max(-100, r);
  };
  const numP = (B, m, v, e, k) => { if (!B.nums) return; B.nums.push({ x: m.x + (Math.random() - 0.5) * 0.4, y: m.y - 0.9, v, e, k }); if (B.nums.length > 80) B.nums.shift(); };
  const hit = (B, m, amt, e, src, o) => {
    if (!m.alive || amt <= 0) return 0; o = o || {};
    const r = E.effRes(B, m, e); if (r >= 100) { m.hit = 0.1; return 0; }
    let d = amt * (1 - r / 100);
    if (src && src.undead && m.sp.undead) d *= 1 + src.undead / 100;
    m.lastE = o.dot ? (m.dotE || e) : e;
    if (m.boss && B.bossDmg) d *= 1 + B.bossDmg / 100;
    if (B.aff && B.aff.iron) d *= 1 - 0.2 * B.aff.iron;
    if (B.aff && B.aff.reflect && !o.dot && (m.rflT || 0) <= B.time) { m.rflT = B.time + 1; castleHit(B, m, m.atk * 0.3 * B.aff.reflect, 'phys'); fxp(B, { k: 'ring', x: m.x, y: m.y - 0.3, r: 0.7, c: '#ffffff', t: 0.25, T: 0.25 }); }
    if (o.undead && m.sp.undead) d *= o.undead;
    if (o.dot) { const dps = d / o.dot; if (dps * o.dot >= m.dotD * m.dotT) { m.dotD = dps; m.dotT = o.dot; m.dotSrc = src; m.dotE = e; } }
    else { m.hp -= d; m.hit = 0.12; if (!o.dot) numP(B, m, d, e, o.crit ? 'crit' : ''); }
    if (o.chill && m.res.cold < 100) { m.slowP = Math.max(m.slowT > 0 ? m.slowP : 0, o.chill); m.slowT = Math.max(m.slowT, o.chillDur || 1.5); }
    if (o.freeze && m.res.cold < 100) { if (m.boss || m.supId) { m.slowP = Math.max(m.slowP, 0.5); m.slowT = Math.max(m.slowT, o.freeze); } else if (!(m.frzImm > 0)) m.frzT = Math.max(m.frzT, o.freeze); }
    if (o.stun && !m.boss && !(m.stunImm > 0)) m.stunT = Math.max(m.stunT, o.stun);
    if (o.kb && !m.boss) m.x = Math.min(D.SPAWN_X, m.x + o.kb);
    if (src) src.dmgDone = (src.dmgDone || 0) + d;
    if (m.hp <= 0) kill(B, m, src);
    return d;
  };
  E.hit = hit;
  const towerDmg = (B, t, mul) => D.DMG_UNIT * t.lv * mul * (B._sk === t && t.skMul ? t.skMul : 1) * (1 + (t.dmgP + (B.buffs.consume > 0 ? B.buffs.consumeV : 0)) / 100);
  const ELS = ['fire', 'cold', 'lit', 'poi'];
  // 영웅 공격 1회 피해 (치명타·보석 추가 속성 포함)
  const strike = (B, t, m, mul, elem, o) => {
    if (!m || !m.alive) return;
    let e = elem;
    if (e === 'rand') e = ELS[Math.floor(B.rng() * 4)];
    const es = e === 'tri' ? ['fire', 'cold', 'lit'] : [e];
    let base = towerDmg(B, t, mul) * (0.9 + B.rng() * 0.2);
    const crit = B.rng() * 100 < t.crit; if (crit) { base *= t.critDmg / 100; fxp(B, { k: 'crit', x: m.x, y: m.y, t: 0.3 }); }
    for (const x of es) { const bonus = 1 + ((t.elem && t.elem[x]) || 0) / 100; hit(B, m, base / es.length * (x === 'mag' ? 1 + (t.elem.mag || 0) / 100 : bonus), x, t, Object.assign({ chill: x === 'cold' ? 0.25 : 0, chillDur: 1.2, crit }, o || {})); }
    // 무기 보석 추가 속성 피해
    const hm = B.st.hero[t.hid] || {};
    for (const x of ELS) if (hm[x] && !es.includes(x) && m.alive) hit(B, m, base * hm[x] / 100, x, t, x === 'poi' ? { dot: 2 } : x === 'cold' ? { chill: 0.2, chillDur: 1 } : null);
    if (t.bleed && m.alive) hit(B, m, base * t.bleed / 100, 'phys', t, { dot: 3 });
  };
  const kill = (B, m, src) => {
    if (!m.alive) return; m.alive = false; m.hp = 0; B.kills++; if (src) src.killN = (src.killN || 0) + 1;
    B.gold += m.gold * (B.goldMul || 1);
    if (src && src.leech) B.castle.hp = Math.min(B.castle.max, B.castle.hp + B.castle.max * src.leech / 100);
    if (!m.flying) B.corpses.push({ x: m.x, y: m.y, maxhp: m.maxhp, spId: m.spId, t: 8 });
    if (m.mods.includes('fireEnch')) fxp(B, { k: 'boom', x: m.x, y: m.y, r: 1.4, c: '#ff6a2a', t: 0.5 });
    for (const o of B.mons) if (o.alive && o.sp.flee && o.grade === 'normal' && dist(o, m) < 2) o.fleeT = Math.max(o.fleeT, 0.8);
    drop(B, m);
    if (B.aff && B.aff.split && !m.isSplit && (m.grade === 'normal' || m.grade === 'minion') && !m.boss) for (let k = 0, f0 = fxp(B, { k: 'ring', x: m.x, y: m.y - 0.3, r: 1.1, c: '#d090ff', t: 0.4, T: 0.4 }); k < 2; k++) { const c = mkMon(B, { sp: m.spId, grade: m.grade }); c.isSplit = true; c.maxhp = c.hp = m.maxhp * 0.3 * B.aff.split; c.x = m.x + 0.3 + k * 0.4; c.y = D.LANES[(D.LANES.indexOf(m.y) + k + 1) % 3] || m.y; if (m.flying) c.y = m.y; c.gold *= 0.3; c.res = Object.assign({}, m.res); B.mons.push(c); }
    B.events.push({ t: 'kill', m });
  };
  const drop = (B, m) => {
    const f = 1 + B.find / 100, r = B.rng;
    const runeOne = (up, flat) => { let tot = 0; const cap = Math.min(D.RUNES.length, D.runeCap(Math.min(B.dw || B.w, D.MAX_WAVE), B.diff || 0) + (up || 0)), dc = flat ? Math.sqrt(D.RUNE_DECAY) : D.RUNE_DECAY; for (let i = 0; i < cap; i++) tot += Math.pow(dc, i); let x = r() * tot; for (let i = 0; i < cap; i++) { x -= Math.pow(dc, i); if (x <= 0) return i; } return 0; };
    const rb = B.dun === 'cow' ? 2.5 : B.dun === 'countess' ? 1.5 : 1, isCt = B.dun === 'countess' && m.supId === 'countess';
    const nR = isCt ? 4 : m.boss ? 2 : r() < D.RUNE_DROP[m.grade] * f * rb ? 1 : 0;
    for (let i = 0; i < nR; i++) { const ri = isCt ? runeOne(4, true) : runeOne(); B.drops.runes.push(ri); B.events.push({ t: 'drop', kind: 'rune', ri, x: m.x, y: m.y }); }
    if (r() < D.GEM_DROP * f * (m.grade === 'normal' ? 1 : 4)) { const g = D.GEMS[Math.floor(r() * 7)]; let x = r() * 100, q = 0; for (let i = 0; i < 5; i++) { x -= D.GEM_Q_W[i]; if (x <= 0) { q = i; break; } } B.drops.gems.push([g, q]); B.events.push({ t: 'drop', kind: 'gem', g, q, x: m.x, y: m.y }); }
    if (r() < D.BASE_DROP[m.grade]) { const ks = Object.keys(D.BASES).filter(k => !D.BASES[k].acc), b = ks[Math.floor(r() * ks.length)], mx = Math.min(D.BASES[b].max, D.SOCK_CAP), sock = r() < 0.45 ? 0 : 1 + Math.floor(r() * mx); B.drops.items.push({ base: b, sock }); B.events.push({ t: 'drop', kind: 'item', base: b, sock, x: m.x, y: m.y }); }
    if ((m.grade === 'super' || m.grade === 'boss') && !m.isClone) { const rate = B.dun ? (D.UBER[B.dun] ? D.RELIC_DROP.uber : D.RELIC_DROP.dun) : D.RELIC_DROP[m.grade]; if (r() < rate * f) { const act = D.UBER[B.dun] ? 1 + Math.floor(r() * 5) : D.actOf(B.dun ? D.DUNGEONS.find(x => x.id === B.dun).wave : (B.dw || 1)).n, pool = D.RELICS.filter(x => x.act === act), rl = pool[Math.floor(r() * pool.length)]; B.drops.relics = B.drops.relics || []; B.drops.relics.push(rl.id); B.events.push({ t: 'drop', kind: 'relic', id: rl.id, x: m.x, y: m.y }); } }
    if (r() < D.UNIQ_DROP[m.grade] * f) { const pool = Object.keys(D.UNIQUES).map(k => ['u', k]).concat(...Object.entries(D.SETS).map(([sid, S]) => Object.keys(S.pieces).map(b => ['s', sid, b]))); const p = pool[Math.floor(r() * pool.length)];
      const it = p[0] === 'u' ? { base: D.UNIQUES[p[1]].base, sock: 0, uniq: p[1] } : { base: p[2], sock: 0, set: p[1] }; if ((B.diff || 0) >= 3 && r() < D.PRIMAL_CH(B.diff - 2)) it.up = 3; B.drops.items.push(it); B.events.push({ t: 'drop', kind: 'item', base: it.base, sock: 0, uniq: it.uniq, set: it.set, x: m.x, y: m.y }); }
    if (r() < D.ACC_DROP[m.grade] * f) { const ks = Object.keys(D.ACC_FX), b = ks[Math.floor(r() * ks.length)], W = D.ACC_GRADE_W[m.grade]; let x = r() * 100, g = 0; for (let i = 0; i < 5; i++) { x -= W[i]; if (x <= 0) { g = i; break; } } B.drops.items.push({ base: b, sock: 0, grade: g }); B.events.push({ t: 'drop', kind: 'item', base: b, sock: 0, grade: g, x: m.x, y: m.y }); }
    if (m.boss) { const first = !B.s.bossKilled[m.supId]; if (first || r() < 0.1) { B.drops.hammers++; B.events.push({ t: 'drop', kind: 'hammer', x: m.x, y: m.y }); } }
    else if (m.grade === 'super' && r() < 0.1) { B.drops.hammers++; B.events.push({ t: 'drop', kind: 'hammer', x: m.x, y: m.y }); }
  };

  /* ================= 타겟 ================= */
  const alive = B => B.mons.filter(m => m.alive && m.x < D.SPAWN_X - 0.3);
  const front = list => list.reduce((a, b) => (b.x < a.x ? b : a));
  const densest = (list, rad) => { let best = null, bn = -1; for (const m of list) { let n = 0; for (const o of list) if (Math.abs(o.x - m.x) <= rad) n++; n -= m.x / 100; if (n > bn) { bn = n; best = m; } } return best; };
  const inX = (B, x0, x1, fly) => B.mons.filter(m => m.alive && m.x >= x0 && m.x <= x1 && (fly !== false || !m.flying));
  const near = (B, p, r) => B.mons.filter(m => m.alive && dist(m, p) <= r);

  /* ================= 기본 공격 ================= */
  const COL = e => (e === 'rand' || e === 'tri' ? '#e8a0ff' : D.ELEM_COL[e]);
  const proj = (B, t, m, c) => fxp(B, { k: 'proj', x0: t.x + 0.2, y0: t.y - 0.25, x: m.x, y: m.y - 0.2, c, t: 0.2, T: 0.2 });
  const basic = (B, t) => {
    const a = t.H.atk, list = alive(B); if (!list.length) return false;
    const reach = t.H.reach ? t.x + t.H.reach : t.H.melee ? t.x + 1.9 : D.SPAWN_X;
    const cand = t.H.melee ? list.filter(m => m.x <= reach && !m.flying) : t.H.reach ? list.filter(m => m.x <= reach) : list;
    if (!cand.length) return false;
    const tg = front(cand); t.face = Math.atan2(tg.y - t.y, tg.x - t.x);
    B.cur = t.H.fxk || t.hid + '_atk';
    const emp = t.empT > 0;
    switch (a.kind) {
      case 'bolt': { proj(B, t, tg, COL(a.elem)); strike(B, t, tg, a.mul, a.elem, { undead: a.undead }); if (a.bounce) { const o = list.filter(x => x !== tg && dist(x, tg) < 2.5)[0]; if (o) { fxp(B, { k: 'proj', x0: tg.x, y0: tg.y - 0.2, x: o.x, y: o.y - 0.2, c: COL(a.elem), t: 0.15, T: 0.15 }); strike(B, t, o, a.mul * 0.7, a.elem); } } break; }
      case 'multi': { const ts = list.slice().sort((p, q) => p.x - q.x).slice(0, a.n); for (const m of ts) { proj(B, t, m, COL(a.elem)); strike(B, t, m, a.mul, a.elem); if (a.amp) m.curse = { type: 'amp', t: 4, v: 100 }; } break; }
      case 'aoe': { proj(B, t, tg, COL(a.elem)); fxp(B, { k: 'boom', x: tg.x, y: tg.y, r: a.rad, c: COL(a.elem), t: 0.35 }); for (const m of near(B, tg, a.rad)) strike(B, t, m, a.mul, a.elem, { undead: a.undead }); break; }
      case 'chain': { let cur = tg, prev = { x: t.x + 0.2, y: t.y - 0.25 }; const seen = new Set(); for (let i = 0; i <= a.jumps && cur; i++) { seen.add(cur); fxp(B, { k: 'bolt', x0: prev.x, y0: prev.y, x: cur.x, y: cur.y - 0.2, c: COL(a.elem), t: 0.16, T: 0.16 }); strike(B, t, cur, a.mul, a.elem); prev = cur; cur = list.filter(m => m.alive && !seen.has(m) && dist(m, prev) < 2.6).sort((p, q) => dist(p, prev) - dist(q, prev))[0]; } break; }
      case 'line': { const ang = Math.atan2(tg.y - t.y, tg.x - t.x), L = 16, ex = t.x + Math.cos(ang) * L, ey = t.y + Math.sin(ang) * L; fxp(B, { k: 'beam', x0: t.x + 0.2, y0: t.y - 0.2, x: ex, y: ey, c: COL(a.elem), w: a.width, t: 0.3, T: 0.3 }); for (const m of B.mons) { if (!m.alive) continue; const vx = ex - t.x, vy = ey - t.y, f = clamp(((m.x - t.x) * vx + (m.y - t.y) * vy) / (vx * vx + vy * vy), 0, 1); if (Math.hypot(m.x - (t.x + vx * f), m.y - (t.y + vy * f)) <= a.width + 0.3) strike(B, t, m, a.mul, a.elem, { chill: a.chill, chillDur: 1.5 }); } break; }
      case 'nova': { fxp(B, { k: 'ring', x: t.x, y: t.y, r: a.rad, c: COL(a.elem), t: 0.35, T: 0.35 }); const ts = near(B, t, a.rad + 0.3).filter(m => !m.flying); if (!ts.length) return false; for (const m of ts) strike(B, t, m, a.mul, a.elem); B.cur = 'ww'; break; }
      case 'melee': { fxp(B, { k: 'slash', x0: t.x, y0: t.y, x: tg.x, y: tg.y, c: COL(a.elem), t: 0.2, T: 0.2 }); for (let i = 0; i < (a.hits || 1) && tg.alive; i++) strike(B, t, tg, a.mul, a.elem, a.dot ? { dot: a.dot } : null); if (a.spread) for (const m of near(B, tg, a.spread)) if (m !== tg) strike(B, t, m, a.mul * 0.5, a.elem, { dot: a.dot }); break; }
    }
    if (t.tr) { const tr = t.tr, est = towerDmg(B, t, a.mul);
      if (tr.burn && tg.alive) hit(B, tg, est * 0.3, 'fire', t, { dot: 3 });
      if (tr.e_poi && tg.alive) hit(B, tg, est * 0.2, 'poi', t, { dot: 3 });
      if (tr.e_burn && tg.alive) hit(B, tg, est * 0.25, 'fire', t, { dot: 3 });
      if (tr.e_frz && tg.alive && B.rng() < 0.1 && !tg.boss) tg.frzT = Math.max(tg.frzT, 1);
      if (tr.poison && tg.alive) hit(B, tg, est * 0.4, 'poi', t, { dot: 3 });
      if (tr.slow && tg.alive) { tg.slowP = Math.max(tg.slowT > 0 ? tg.slowP : 0, 0.35); tg.slowT = Math.max(tg.slowT, 2); }
      if (tr.bounce) { const o = list.filter(x => x !== tg && x.alive && dist(x, tg) < 2.5).sort((p, q) => dist(p, tg) - dist(q, tg))[0]; if (o) { fxp(B, { k: 'proj', x0: tg.x, y0: tg.y - 0.2, x: o.x, y: o.y - 0.2, c: COL(a.elem), t: 0.15, T: 0.15 }); strike(B, t, o, a.mul * 0.6, a.elem); } }
      if (tr.splash) { fxp(B, { k: 'boom', x: tg.x, y: tg.y, r: 1.2, c: COL(a.elem), t: 0.25 }); for (const o of near(B, tg, 1.2)) if (o !== tg) strike(B, t, o, a.mul * 0.4, a.elem); }
      if (tr.myth === 'ama') for (const o of list.filter(x => x !== tg && x.alive).sort((p, q) => p.x - q.x).slice(0, 2)) { proj(B, t, o, COL(a.elem)); strike(B, t, o, a.mul * 0.6, a.elem); }
      if (tr.myth === 'bar' && tg.alive) strike(B, t, tg, a.mul, a.elem);
      if ((tr.myth === 'sor' || tr.myth === 'nec') && tg.alive && !(tg.curse && tg.curse.t > 0 && tg.curse.v >= (tr.myth === 'nec' ? 30 : 20))) tg.curse = { type: 'lr', t: 3, v: tr.myth === 'nec' ? 30 : 20 };
      if (tr.myth === 'war' && (t.hitN = (t.hitN || 0) + 1) % 5 === 0) { fxp(B, { k: 'boom', x: tg.x, y: tg.y, r: 1.6, c: '#ff3060', t: 0.4 }); for (const o of near(B, tg, 1.6)) strike(B, t, o, (t.H.sk.mul || 2) * 0.5, 'mag'); }
    }
    if (emp) { B.cur = 'ring'; fxp(B, { k: 'boom', x: tg.x, y: tg.y, r: 1.3, c: '#e8a0ff', t: 0.35 }); for (const m of near(B, tg, 1.3)) strike(B, t, m, t.H.sk.mul, 'mag'); }
    t.flash = 0.12; return true;
  };

  /* ================= 터치 스킬 ================= */
  E.skillReady = (B, t) => t.skCd <= 0 && t.disT <= 0 && B.phase === 'run';
  const spawnUnit = (B, t, type, hpMul, dmgMul, dur, lane) => {
    if (t.tr && t.tr.myth === 'nec') { hpMul *= 2; dmgMul *= 2; }
    if (B.synSum) { hpMul *= B.synSum; dmgMul *= B.synSum; }
    const lv = t.lv, y = lane ?? D.LANES[Math.floor(B.rng() * 3)];
    const u = { owner: t, type, hp: D.monHp(B.w) * hpMul * (1 + t.hero.lvl * 0.08) / Math.max(1, D.monHp(B.w) / (D.monHp(B.w))), maxhp: 0, dmg: towerDmg(B, t, dmgMul), x: D.WALL_X + 0.3 + B.rng() * 0.6, y, block: 1, atkT: 0, exp: B.time + dur, alive: true, eng: 0 };
    u.hp = D.monHp(B.w) * hpMul * (0.6 + t.hero.lvl / Math.max(8, B.w) * 0.5); u.maxhp = u.hp;
    B.sums.push(u); fxp(B, { k: 'ring', x: u.x, y: u.y, r: 0.5, c: '#cfe8c0', t: 0.3, T: 0.3 });
    return u;
  };
  E.cast = (B, t) => { const r = castInner(B, t); B._sk = null; if (r !== false) t.casts = (t.casts || 0) + 1; return r; };
  const castInner = (B, t) => {
    if (!E.skillReady(B, t)) return false;
    const sk = t.H.sk, list = alive(B), lv = t.hero.lvl, s = sk;
    if (!list.length && !['prayer', 'consume'].includes(sk.id)) return false;
    B.cur = sk.id;
    const nn = (typeof s.n === 'function' ? s.n(lv) : 1) + (typeof s.n === 'function' ? t.skN || 0 : 0); B._sk = t;
    const dens = () => densest(list, 1.6);
    switch (sk.id) {
      case 'meteor': for (let i = 0; i < nn; i++) { const tg = i === 0 ? dens() : list[Math.floor(B.rng() * list.length)]; B.pending.push({ x: tg.x - 0.6, y: tg.y, t: 0.9 + i * 0.25, rad: s.rad, dmg: towerDmg(B, t, s.mul), elem: 'fire', g: towerDmg(B, t, 0.5), dur: 3, src: t, sk: 'met' }); fxp(B, { k: 'mark', x: tg.x - 0.6, y: tg.y, r: s.rad, c: '#ff6a2a', t: 0.9 + i * 0.25, T: 0.9 + i * 0.25 }); } break;
      case 'zone': { const tg = dens(); B.zones.push({ x: Math.max(D.WALL_X + 2, tg.x - 1), y: D.LANES[1], rad: s.rad, t: s.dur, every: s.every, k: 0, elem: s.elem, dmg: towerDmg(B, t, s.mul), chill: s.chill, strike: s.strike, src: t, sk: t.hid === 'csor' ? 'bz' : 'arm' }); break; }
      case 'storm': B.zones.push({ x: 12, y: D.LANES[1], rad: 9, t: s.dur, every: s.every, k: 0, elem: 'lit', dmg: towerDmg(B, t, s.mul), single: true, src: t, sk: 'ts' }); for (const m of list) { const floor = m.boss || m.supId ? m.maxhp * 0.5 : 0; m.hp = Math.max(floor, Math.min(m.hp, m.hp * (1 - s.static))); } fxp(B, { k: 'ring', x: 12, y: 9.3, r: 6, c: '#9fd8ff', t: 0.5, T: 0.5 }); break;
      case 'volley': for (let i = 0; i < nn; i++) { const tg = list[Math.floor(B.rng() * list.length)]; B.pending.push({ x: tg.x, y: tg.y, t: 0.15 + i * 0.06, rad: s.rad, dmg: towerDmg(B, t, s.mul), elem: 'cold', freeze: s.freeze, src: t, sk: 'fa', from: t }); } break;
      case 'fury': { const tg = front(list); fxp(B, { k: 'beam', x0: t.x, y0: t.y, x: 20, y: tg.y, c: '#ffe14a', w: 0.5, t: 0.3, T: 0.3 }); for (const m of list.filter(m => Math.abs(m.y - tg.y) < 0.8)) { strike(B, t, m, s.mul, 'lit'); const others = list.filter(o => o !== m && o.alive).sort((a, b) => dist(a, m) - dist(b, m)).slice(0, nn); for (const o of others) { fxp(B, { k: 'bolt', x0: m.x, y0: m.y, x: o.x, y: o.y, c: '#ffe14a', t: 0.16, T: 0.16 }); strike(B, t, o, s.mul * 0.4, 'lit'); } } break; }
      case 'summon': {
        B.sums = B.sums.filter(u => !(u.owner === t && u.type === s.unit));
        const cnt = nn, dur = s.dur + (s.durPer || 0) * lv;
        if (s.unit === 'bear') { spawnUnit(B, t, 'bear', s.hp, s.dmg, dur, D.LANES[1]); for (let i = 0; i < cnt; i++) spawnUnit(B, t, 'wolf', s.hp * 0.3, s.dmg * 0.4, dur); }
        else for (let i = 0; i < cnt; i++) spawnUnit(B, t, s.unit, s.hp, s.dmg, dur, D.LANES[i % 3]);
        break;
      }
      case 'prison': { const fr = list.filter(m => !m.flying).sort((a, b) => a.x - b.x).slice(0, 6); for (const m of fr) { m.stunT = Math.max(m.stunT, m.boss ? s.dur * 0.3 : s.dur); fxp(B, { k: 'curse', x: m.x, y: m.y, r: 0.5, c: '#e8e0d0', t: 0.8, T: 0.8 }); } for (let i = 0; i < nn; i++) { const m = list[Math.floor(B.rng() * list.length)]; B.cur = 'bspi'; proj(B, t, m, '#e8a0ff'); strike(B, t, m, s.mul, 'mag'); } break; }
      case 'corpse': { const cs = B.corpses.slice().sort((a, b) => b.maxhp - a.maxhp).slice(0, nn); B.cur = 'ce'; for (const c of cs) { fxp(B, { k: 'boom', x: c.x, y: c.y, r: 1.6, c: '#ff8a3a', t: 0.45 }); for (const m of near(B, c, 1.6)) { hit(B, m, c.maxhp * s.pct / 2, 'phys', t); hit(B, m, c.maxhp * s.pct / 2, 'fire', t); } } B.corpses = B.corpses.filter(c => !cs.includes(c)); for (const m of alive(B)) m.curse = { type: 'lr', t: 10, v: s.lr }; fxp(B, { k: 'curse', x: 12, y: 9.3, r: 5, c: '#b070ff', t: 0.9, T: 0.9 }); break; }
      case 'foh': { const tg = list.reduce((a, b) => (b.hp > a.hp ? b : a)); fxp(B, { k: 'strike', x0: tg.x, y0: tg.y - 4, x: tg.x, y: tg.y, c: '#ffe14a', t: 0.25, T: 0.25 }); strike(B, t, tg, s.mul, 'lit'); B.cur = 'foh'; for (const m of near(B, tg, 3).slice(0, nn)) { proj(B, { x: tg.x, y: tg.y }, m, '#fff0a0'); strike(B, t, m, s.mul * 0.25, 'mag', { undead: 2 }); } break; }
      case 'charge': { fxp(B, { k: 'beam', x0: t.x, y0: t.y, x: t.x + s.len, y: t.y, c: '#e9dcae', w: 1.2, t: 0.35, T: 0.35 }); for (const m of inX(B, t.x - 0.5, t.x + s.len, false)) strike(B, t, m, s.mul, 'phys', { kb: s.kb, stun: 0.5 }); break; }
      case 'prayer': { const heal = B.castle.max * Math.min(0.15, 0.05 + lv * 0.002); B.castle.hp = Math.min(B.castle.max, B.castle.hp + heal); fxp(B, { k: 'ring', x: 2, y: 6, r: 3, c: '#ffd860', t: 0.8, T: 0.8 }); B.events.push({ t: 'msg', s: '기도: 성채 회복' }); break; }
      case 'whirl': B.zones.push({ x: t.x, y: t.y, vx: s.len / s.dur, rad: 1.6, t: s.dur, every: 0.3, k: 0, elem: 'phys', dmg: towerDmg(B, t, s.mul), src: t, sk: 'ww', move: true, ground: true }); break;
      case 'warcry': { for (const m of inX(B, 0, t.x + s.reach, false)) strike(B, t, m, s.mul, 'phys', { stun: s.stun }); fxp(B, { k: 'ring', x: t.x, y: t.y, r: s.reach, c: '#f0d080', t: 0.5, T: 0.5 }); break; }
      case 'axes': for (let i = 0; i < nn; i++) { const m = list[Math.floor(B.rng() * list.length)]; B.pending.push({ x: m.x, y: m.y, t: 0.08 * i, rad: 0, target: m, dmg: towerDmg(B, t, s.mul), elem: 'phys', src: t, sk: 'tbar_atk', from: t }); } break;
      case 'rabies': { const tg = dens(); for (const m of near(B, tg, s.rad)) { strike(B, t, m, s.mul, 'poi', { dot: 4 }); fxp(B, { k: 'boom', x: m.x, y: m.y, r: 0.5, c: '#7be05a', t: 0.4 }); } break; }
      case 'traps': { t.traps = []; for (let i = 0; i < nn; i++) t.traps.push({ x: D.WALL_X + 1.5 + B.rng() * 5, y: D.LANES[i % 3] + 0.3, cd: 0.3 * i, exp: B.time + s.dur, field: true }); break; }
      case 'phoenix': { const tg = dens(); B.pending.push({ x: tg.x, y: tg.y, t: 0.6, rad: 1.5, dmg: towerDmg(B, t, s.mul), elem: 'fire', src: t, sk: 'met' }); fxp(B, { k: 'mark', x: tg.x, y: tg.y, r: 1.5, c: '#ff6a2a', t: 0.6, T: 0.6 }); let prev = t, cur = tg; const seen = new Set(); for (let i = 0; i < 6 && cur; i++) { seen.add(cur); fxp(B, { k: 'bolt', x0: prev.x, y0: prev.y, x: cur.x, y: cur.y, c: '#ffe14a', t: 0.2, T: 0.2 }); strike(B, t, cur, s.mul * 0.5, 'lit'); prev = cur; cur = list.find(m => m.alive && !seen.has(m) && dist(m, prev) < 3); } for (const m of near(B, t, 3.5)) strike(B, t, m, s.mul * 0.3, 'cold', { freeze: 1.2 }); B.cur = 'fn'; fxp(B, { k: 'ring', x: t.x, y: t.y, r: 3.5, c: '#7ac8ff', t: 0.4, T: 0.4 }); break; }
      case 'consume': { const ds = B.sums.filter(u => u.owner === t); for (const u of ds) { u.alive = false; fxp(B, { k: 'boom', x: u.x, y: u.y, r: 1.2, c: '#c0405a', t: 0.5 }); for (const m of near(B, u, 1.2)) strike(B, t, m, 2, 'fire'); } B.buffs.consume = s.dur; B.buffs.consumeV = s.buff; t.demonT = 3; fxp(B, { k: 'ring', x: 2, y: 6, r: 4, c: '#ff4060', t: 0.7, T: 0.7 }); B.events.push({ t: 'msg', s: '악마 소모: 아군 피해 +30%' }); break; }
      case 'ring': for (let i = 0; i < nn; i++) { const x = D.WALL_X + 1.8 + i * 1.6; B.pending.push({ x, y: D.LANES[1], t: 0.2 + i * 0.15, rad: 2.2, dmg: towerDmg(B, t, s.mul), elem: 'fire', g: towerDmg(B, t, 0.6), dur: 3, src: t, sk: 'ring' }); } break;
      case 'eldritch': t.empT = s.dur; fxp(B, { k: 'ring', x: t.x, y: t.y, r: 1.2, c: '#e8a0ff', t: 0.5, T: 0.5 }); break;
      case 'mvolley': for (let i = 0; i < nn; i++) { const m = list[Math.floor(B.rng() * list.length)]; B.pending.push({ x: m.x, y: m.y, t: 0.05 * i, rad: 0.5, target: m, dmg: towerDmg(B, t, s.mul), elem: s.elem || 'cold', src: t, sk: s.elem === 'fire' ? 'mfa' : 'mca', from: t }); } break;
      case 'mblast': { const inR = list.filter(m => m.x <= t.x + (t.H.reach || 99) + 2); if (!inR.length) return false; B.cur = t.H.fxk; for (let i = 0; i < nn; i++) { const tg = i === 0 ? densest(inR, 1.6) : inR[Math.floor(B.rng() * inR.length)]; proj(B, t, tg, COL(s.elem)); fxp(B, { k: 'boom', x: tg.x, y: tg.y, r: s.rad, c: COL(s.elem), t: 0.45 }); for (const m of near(B, tg, s.rad)) strike(B, t, m, s.mul, s.elem, s.elem === 'cold' ? { chill: 1, chillDur: 2.5 } : null); } break; }
      case 'mthrow': { const fr = list.filter(m => m.x <= t.x + (t.H.reach || 3) + 2).sort((a, b) => a.x - b.x); if (!fr.length) return false; B.cur = 'tbar_atk'; for (let i = 0; i < nn; i++) { const m = fr[i % fr.length]; if (!m.alive) continue; proj(B, t, m, '#c8c8d0'); strike(B, t, m, s.mul, 'phys', { stun: 0.6 }); } break; }
    }
    B._sk = null; t.skCd = s.cd * (1 - t.cdr / 100) * (t.skCdMul || 1); t.flash = 0.3;
    B.events.push({ t: 'cast', tw: t });
    return true;
  };

  /* ================= 스텝 ================= */
  E.step = (B, dt) => { B._sk = null;
    if (B.phase !== 'run') return;
    B.time += dt;
    if (B.buffs.consume > 0) B.buffs.consume -= dt;
    // 스폰
    if (B.queue.length) { B.spawnT -= dt; while (B.spawnT <= 0 && B.queue.length) { const q = B.queue.shift(); const m = mkMon(B, q); B.mons.push(m); if (q.sup) B.events.push({ t: 'boss', name: m.name, boss: m.boss }); B.spawnT += q.gap; } }
    // 성채 재생
    if (B.castle.regen) B.castle.hp = Math.min(B.castle.max, B.castle.hp + B.castle.max * B.castle.regen / 100 * dt);
    if (B.castle.hit > 0) B.castle.hit -= dt;
    if (B.castle.dotT > 0) { const st = Math.min(dt, B.castle.dotT); B.castle.dotT -= st; const d = B.castle.dotD * st * (1 - (B.castle.res.poi || 0) / 100); B.castle.hp -= d; B.taken = (B.taken || 0) + d; if (B.castle.hp <= 0 && B.phase === 'run') { B.phase = 'lost'; B.events.push({ t: 'end', win: false }); } }
    // 몬스터
    for (const u of B.sums) u.eng = 0;
    for (const m of B.mons) {
      if (!m.alive) continue;
      m.anim += dt; if (m.hit > 0) m.hit -= dt;
      for (const k of ['slowT', 'frzT', 'stunT', 'fleeT']) m[k] = Math.max(0, m[k] - dt);
      if (m.frzT <= 0 && m.wasF) { m.frzImm = 1.5; m.wasF = false; } if (m.frzT > 0) m.wasF = true; if (m.frzImm > 0) m.frzImm -= dt;
      if (m.stunT <= 0 && m.wasS) { m.stunImm = 1.5; m.wasS = false; } if (m.stunT > 0) m.wasS = true; if (m.stunImm > 0) m.stunImm -= dt;
      if (m.curse) { m.curse.t -= dt; if (m.curse.t <= 0) m.curse = null; }
      if (B.aff && B.aff.regen && m.alive) { if (m.hp < m.maxhp) m.hp = Math.min(m.maxhp, m.hp + m.maxhp * 0.02 * B.aff.regen * dt); if ((m.rgT = (m.rgT || Math.random()) - dt) <= 0) { m.rgT = 1.4; fxp(B, { k: 'ring', sk: 'rs', x: m.x, y: m.y - 0.3, r: 0.5, c: '#7ad060', t: 0.5, T: 0.5 }); } }
      if (m.dotT > 0) { const st = Math.min(dt, m.dotT); m.dotT -= st; const r = E.effRes(B, m, m.dotE || 'poi'); if (r < 100) { { const dd = m.dotD * st; /* 저항은 걸 때 이미 적용 */ m.hp -= dd; m.dotAcc = (m.dotAcc || 0) + dd; if (B.time - (m.dotNumT || 0) > 0.9) { m.dotNumT = B.time; numP(B, m, m.dotAcc, m.dotE || 'poi', 'dot'); m.dotAcc = 0; } if (m.dotSrc) m.dotSrc.dmgDone = (m.dotSrc.dmgDone || 0) + dd; } if (m.hp <= 0) { kill(B, m, m.dotSrc); continue; } } }
      if ((B.st.auras.auraSlow || 0) > 0 && m.x < 14) { m.slowP = Math.max(m.slowP, B.st.auras.auraSlow / 100); m.slowT = Math.max(m.slowT, 0.2); }
      if ((B.st.auras.auraLit || 0) > 0 && m.x < 10) hit(B, m, D.monHp(B.w) * 0.01 * B.st.auras.auraLit / 20 * dt, 'lit', null);
      if (!m.alive) continue;
      // 특수 행동
      if (m.mods.includes('tele') && m.frzT <= 0 && m.stunT <= 0) { m.teleT -= dt; if (m.teleT <= 0) { m.x = Math.max(m.stopX, m.x - 2.5); m.teleT = 6; fxp(B, { k: 'ring', x: m.x, y: m.y, r: 0.6, c: '#c0a0ff', t: 0.3, T: 0.3 }); } }
      if (m.sp.reviver) { m.specT -= dt; if (m.specT <= 0) { m.specT = 4; const c = B.corpses.find(c => c.spId === 'fallen' && dist(c, m) < 3); if (c) { B.corpses = B.corpses.filter(x => x !== c); const nm = mkMon(B, { sp: 'fallen', grade: 'normal' }); nm.x = c.x; nm.y = c.y; nm.gold *= 0.3; B.mons.push(nm); fxp(B, { k: 'ring', x: c.x, y: c.y, r: 0.5, c: '#ff9060', t: 0.4, T: 0.4 }); } } }
      if (m.supId === 'bloodraven') { m.specT -= dt; if (m.specT <= 0) { m.specT = 6; for (let i = 0; i < 2; i++) { const z = mkMon(B, { sp: 'zombie', grade: 'normal' }); z.x = m.x + 0.5 + i * 0.4; z.gold *= 0.3; B.mons.push(z); } } }
      if (m.boss && m.sp.fire && m.x < 15) { m.specT -= dt; if (m.specT <= 0) { m.specT = 4; for (let i = 0; i < 4; i++) fxp(B, { k: 'bolt', x0: m.x, y0: m.y - 0.9, x: 2 + Math.random() * 3, y: 2 + Math.random() * 7, c: '#ff5030', t: 0.3, T: 0.3 }); fxp(B, { k: 'boom', x: m.x - 2.5, y: m.y, r: 2.4, c: '#ff6020', t: 0.6 }); for (const u of B.sums) if (u.alive && Math.abs(u.x - m.x) < 4) u.hp -= m.atk * 2.5; castleHit(B, m, m.atk * 1.8, 'fire'); if ((B.diff || 0) >= 2) { B.castle.dotD = m.atk * 0.6; B.castle.dotT = 3; } } }
      if (m.boss && m.sp.frost && m.x < 15) { m.specT -= dt; if (m.specT <= 0) { m.specT = 5; fxp(B, { k: 'ring', x: m.x, y: m.y, r: 5, c: '#a8e0ff', t: 0.7, T: 0.7 }); for (const t of B.towers) t.slowT = Math.max(t.slowT, 2.5); for (const u of B.sums) if (u.alive) u.hp -= m.atk * 2; castleHit(B, m, m.atk * 1.5, 'cold'); } }
      if (m.boss && m.sp.nova && m.x < 15) { m.specT -= dt; if (m.specT <= 0) { m.specT = 4.5; for (let i = 0; i < 6; i++) fxp(B, { k: 'bolt', x0: m.x, y0: m.y - 0.8, x: 3 + Math.random() * 2, y: 3 + Math.random() * 6, c: '#c8b0ff', t: 0.25, T: 0.25 }); for (const u of B.sums) if (u.alive) u.hp -= m.atk * 2; castleHit(B, m, m.atk * 1.6, 'lit'); fxp(B, { k: 'ring', x: m.x, y: m.y, r: 3, c: '#b8a0ff', t: 0.5, T: 0.5 }); if ((B.diff || 0) >= 2) { const tt = B.towers[Math.floor(B.rng() * B.towers.length)]; if (tt) tt.disT = Math.max(tt.disT, 1.5); } } }
      if (m.boss && m.sp.chill && m.x < (Math.min(2, B.diff || 0) >= 2 ? 99 : 11)) { for (const t of B.towers) t.slowT = Math.max(t.slowT, 0.25); if (!m._cf || B.time - m._cf > 1.2) { m._cf = B.time; fxp(B, { k: 'ring', x: m.x, y: m.y, r: 3.5, c: '#a8e0ff', t: 0.6, T: 0.6 }); } }
      if (m.boss && m.sp.breath) { m.specT -= dt; if (m.specT <= 0 && m.x < 13) { m.specT = 5; fxp(B, { k: 'boom', x: m.x - 1.5, y: m.y, r: 2.6, c: '#7be05a', t: 0.6 }); for (const u of B.sums) if (u.alive && Math.abs(u.x - m.x) < 3) u.hp -= m.atk * 3; castleHit(B, m, m.atk * 1.5, 'poi'); } }
      // 보스 고유 패턴
      if (m.boss) { if (m.sk2T === undefined) m.sk2T = 6; m.sk2T -= dt; const hpP = m.hp / m.maxhp, dl = Math.min(2, B.diff || 0), EG = B.engr || {};
        if (m.kind === 'boss' && dl >= 2 && !m._enr && hpP < 0.3) { m._enr = 1; m.spd *= 1.4; m.atk *= 1.5; B.events.push({ t: 'msg', s: m.name + ': 광폭화!' }); }
        if (m.kind === 'boss' && m.sk2T <= 0 && m.x < 15) { m.sk2T = 7; B.castle.dotD = m.atk * 0.5 * ((EG.andariel || 0) >= 10 ? 0.5 : 1); B.castle.dotT = 4; if (dl >= 1) for (const t of B.towers) t.slowT = Math.max(t.slowT, 1.5); fxp(B, { k: 'ring', x: 2, y: 6, r: 3, c: '#7be05a', t: 0.8, T: 0.8 }); B.events.push({ t: 'msg', s: m.name + ': 독 구름 (성채 4초 지속 피해)' }); }
        if (m.kind === 'duriel' && m.sk2T <= 0 && m.x > m.stopX + 1 && (EG.duriel || 0) < 10) { m.sk2T = 8; m.chargeT = 1.1; if (dl >= 1) { const tt = B.towers[Math.floor(B.rng() * B.towers.length)]; if (tt) tt.disT = Math.max(tt.disT, 1.5); } fxp(B, { k: 'beam', x0: m.x, y0: m.y, x: m.x - 4, y: m.y, c: '#c8a060', w: 1, t: 0.4, T: 0.4 }); B.events.push({ t: 'msg', s: m.name + ': 돌진!' }); }
        if (m.kind === 'meph' && ((!m._sum && hpP < 0.6) || (dl >= 1 && m._sum === 1 && hpP < 0.3))) { m._sum = (m._sum || 0) + 1; for (let i = 0; i < ((EG.mephisto || 0) >= 10 ? 2 : 4); i++) { const nm = mkMon(B, { sp: 'bloodlord', grade: 'minion', mods: ['fireEnch'] }); nm.x = m.x + 0.6 + i * 0.4; nm.y = D.LANES[i % 3]; nm.gold *= 0.3; B.mons.push(nm); } B.events.push({ t: 'msg', s: m.name + ': 증오의 의회 소환' }); }
        if (m.kind === 'diablo' && m.sk2T <= 0 && m.x < 15) { m.sk2T = 9; const ts = B.towers.filter(t => t.disT <= 0).sort(() => B.rng() - 0.5).slice(0, dl >= 1 ? 3 : 2); for (const t of ts) { t.disT = 2.5 * ((EG.diablo || 0) >= 10 ? 0.5 : 1); fxp(B, { k: 'curse', x: t.x, y: t.y, r: 0.5, c: '#e8e0d0', t: 0.8, T: 0.8 }); } B.events.push({ t: 'msg', s: m.name + `: 뼈 감옥 (영웅 ${ts.length}명 봉인)` }); }
        if (m.kind === 'baal' && !m._clone && !m.isClone && hpP < 0.5) { m._clone = 1; for (let k = 0; k < (dl >= 2 ? 3 : dl >= 1 ? 2 : 1); k++) { const c = mkMon(B, { sup: m.supId, grade: 'boss' }); c.isClone = true; c.maxhp = c.hp = m.maxhp * 0.4 * ((EG.baal || 0) >= 10 ? 0.5 : 1); c.name = m.name + '의 분신'; c.x = m.x + 1.5 + k * 0.8; c.y = D.LANES[k % 3]; c.gold *= 0.2; c.col = '#4a6a8a'; B.mons.push(c); } if (dl >= 2) for (let i = 0; i < 4; i++) { const nm = mkMon(B, { sp: 'minion', grade: 'minion', mods: ['strong'] }); nm.x = m.x + 1 + i * 0.5; nm.y = D.LANES[i % 3]; nm.gold *= 0.3; B.mons.push(nm); } B.events.push({ t: 'msg', s: m.name + ': 분신 소환' }); }
      }
      // 이동·공격
      let move = 0;
      if (m.frzT > 0 || m.stunT > 0) move = 0;
      else if (m.fleeT > 0) move = m.spd * 0.6;
      else {
        const slow = Math.min(m.boss ? 0.3 : 0.6, Math.max(m.slowT > 0 ? m.slowP : 0, m.curse && m.curse.type === 'decrep' ? 0.5 : 0));
        let blocker = null;
        if (!m.flying) for (const u of B.sums) { if (!u.alive) continue; const gx = m.x - u.x; if (gx > -0.1 && gx < 0.65 && Math.abs(u.y - m.y) < 0.9 && u.eng < 2) { blocker = u; break; } }
        if (blocker) { blocker.eng++; m.atkT -= dt; if (m.atkT <= 0) { blocker.hp -= m.atk * 2; blocker.hit = 0.15; m.atkT = 1; } }
        else if (m.x > m.stopX) { move = -m.spd * (1 - slow) * (m.chargeT > 0 ? 4 : 1); if (m.chargeT > 0) m.chargeT -= dt; }
        else { m.atkT -= dt; if (m.atkT <= 0) { m.atkT = 1.2; if (m.ranged) fxp(B, { k: 'proj', x0: m.x, y0: m.y - 0.3, x: 3.6, y: 6 + B.rng() * 2, c: m.aEl === 'fire' ? '#ff8040' : '#c0a080', t: 0.3, T: 0.3 }); castleHit(B, m, m.atk, m.aEl); } }
      }
      m.x = Math.min(D.SPAWN_X + 1, m.x + move * dt);
    }
    // 소환수
    for (const u of B.sums) {
      if (!u.alive) continue;
      if (u.hit > 0) u.hit -= dt;
      if (B.time > u.exp || u.hp <= 0) { u.alive = false; continue; }
      const tg = B.mons.filter(m => m.alive && !m.flying && Math.abs(m.y - u.y) < 1.2 && m.x > u.x - 0.5).sort((a, b) => a.x - b.x)[0];
      if (tg && tg.x - u.x > 0.55) u.x = Math.min(13, u.x + 1.6 * dt);
      u.atkT -= dt;
      if (tg && Math.abs(tg.x - u.x) < 0.9 && u.atkT <= 0) { u.atkT = 1; B.cur = 'sum_' + u.type; fxp(B, { k: 'slash', x0: u.x, y0: u.y, x: tg.x, y: tg.y, c: '#e0e0e0', t: 0.15, T: 0.15 }); hit(B, tg, u.dmg, u.type === 'shadow' ? 'mag' : 'phys', u.owner); }
    }
    B.sums = B.sums.filter(u => u.alive);
    // 영웅
    for (const t of B.towers) {
      t.disT = Math.max(0, t.disT - dt); t.slowT = Math.max(0, t.slowT - dt); if (t.flash > 0) t.flash -= dt; if (t.empT > 0) t.empT -= dt;
      t.skCd -= dt;
      if (t.disT > 0) continue;
      if (t.H.passive === 'demon') { t.demonT = (t.demonT || 0) - dt; if (!B.sums.some(u => u.owner === t) && t.demonT <= 0) { spawnUnit(B, t, 'demon', 5, 1.2, 999, D.LANES[1]); t.demonT = 8; } }
      t.cd -= dt;
      if (t.cd <= 0) { if (basic(B, t)) t.cd = t.H.atk.cd / (1 + t.aspd / 100) * (t.slowT > 0 ? 1.5 : 1); else t.cd = 0.15; }
      if (B.autoSkill && t.skCd <= 0) { if (t.H.sk.id === 'prayer') { if (B.castle.hp < B.castle.max * 0.75) E.cast(B, t); } else if (alive(B).length >= (t.H.sk.id === 'foh' ? 1 : 3) || B.mons.some(m => m.alive && (m.boss || m.supId))) E.cast(B, t); }
      // 함정
      for (const tp of t.traps) {
        if (B.time > tp.exp) { tp.dead = true; B.cur = 'ds'; fxp(B, { k: 'boom', x: tp.x, y: tp.y, r: 1.4, c: '#ff8a3a', t: 0.45 }); for (const m of near(B, tp, 1.4)) strike(B, t, m, t.H.sk.mul * 2, 'fire'); continue; }
        tp.cd -= dt; if (tp.cd > 0) continue;
        const m = B.mons.filter(m => m.alive && dist(m, tp) < 5).sort((a, b) => a.x - b.x)[0]; if (!m) continue;
        B.cur = 'ls'; fxp(B, { k: 'bolt', x0: tp.x, y0: tp.y - 0.3, x: m.x, y: m.y, c: '#ffe14a', t: 0.15, T: 0.15 }); strike(B, t, m, t.H.sk.mul, 'lit'); tp.cd = 0.6;
      }
      t.traps = t.traps.filter(tp => !tp.dead);
    }
    // 로그 궁수대
    if (B.archers.n > 0 && false) { B.archers.t -= dt; if (B.archers.t <= 0) { B.archers.t = 1.2 / B.archers.n; const list = alive(B); if (list.length) { const m = list[Math.floor(B.rng() * list.length)]; B.cur = 'ms'; fxp(B, { k: 'proj', x0: 1 + B.rng() * 2.4, y0: 2.4, x: m.x, y: m.y - 0.2, c: '#d8d0c0', t: 0.3, T: 0.3 }); hit(B, m, B.archers.dmg * (1 + (B.st.glob.allDmg || 0) / 100), 'phys', null); } } }
    // 지연 폭발·장판·지대
    for (const p of B.pending) {
      p.t -= dt; if (p.t > 0) continue;
      B.cur = p.sk;
      if (p.target) { if (p.target.alive) { if (p.from) fxp(B, { k: 'proj', x0: p.from.x + 0.2, y0: p.from.y - 0.2, x: p.target.x, y: p.target.y - 0.2, c: D.ELEM_COL[p.elem], t: 0.2, T: 0.2 }); hit(B, p.target, p.dmg, p.elem, p.src, p.elem === 'cold' ? { chill: 0.3 } : null); } continue; }
      if (p.from) fxp(B, { k: 'proj', x0: p.from.x + 0.2, y0: p.from.y - 0.2, x: p.x, y: p.y - 0.2, c: D.ELEM_COL[p.elem], t: 0.2, T: 0.2 });
      fxp(B, { k: 'boom', x: p.x, y: p.y, r: p.rad || 0.6, c: D.ELEM_COL[p.elem], t: 0.5 });
      for (const m of near(B, p, (p.rad || 0.6) + 0.2)) hit(B, m, p.dmg, p.elem, p.src, { freeze: p.freeze, chill: p.elem === 'cold' ? 0.3 : 0 });
      if (p.g) B.grounds.push({ sk: 'burn', x: p.x, y: p.y, rad: p.rad * 0.8, dps: p.g, elem: 'fire', t: p.dur, T: p.dur, tick: 0, src: p.src, c: '#ff6a2a' });
    }
    B.pending = B.pending.filter(p => p.t > 0);
    for (const g of B.grounds) { g.t -= dt; g.tick -= dt; if (g.tick <= 0) { g.tick = 0.25; for (const m of near(B, g, g.rad)) hit(B, m, g.dps * 0.25, g.elem, g.src); } }
    B.grounds = B.grounds.filter(g => g.t > 0);
    for (const z of B.zones) {
      z.t -= dt; z.k -= dt; if (z.move) z.x += z.vx * dt;
      if (z.sk === 'bz' && !z.gr) { z.gr = 1; B.grounds.push({ sk: 'bz', x: z.x, y: z.y, rad: z.rad, dps: 0, elem: 'cold', t: z.t, T: z.t, tick: 99, c: '#7ac8ff' }); }
      if (z.k > 0) continue; z.k = z.every; B.cur = z.sk;
      if (z.single) { const list = alive(B); if (list.length) { const m = list[Math.floor(B.rng() * list.length)]; fxp(B, { k: 'strike', x0: m.x, y0: m.y - 5, x: m.x, y: m.y, c: '#ffe14a', t: 0.2, T: 0.2 }); hit(B, m, z.dmg, 'lit', z.src); } continue; }
      if (z.strike) { const x = z.x + (B.rng() - 0.5) * 2 * z.rad, y = D.LANES[Math.floor(B.rng() * 3)]; fxp(B, { k: 'boom', x, y, r: z.strike, c: '#ff6a2a', t: 0.4 }); for (const m of near(B, { x, y }, z.strike + 0.2)) hit(B, m, z.dmg, z.elem, z.src); continue; }
      if (z.move) fxp(B, { k: 'ring', x: z.x, y: z.y, r: z.rad, c: '#e0e0e0', t: 0.25, T: 0.25 });
      for (const m of B.mons) if (m.alive && Math.abs(m.x - z.x) <= z.rad && (!z.ground || !m.flying)) hit(B, m, z.dmg * z.every, z.elem, z.src, { chill: z.chill, chillDur: 1 });
    }
    B.zones = B.zones.filter(z => z.t > 0);
    for (const c of B.corpses) c.t -= dt; B.corpses = B.corpses.filter(c => c.t > 0);
    B.mons = B.mons.filter(m => m.alive);
    for (const f of B.fx) f.t -= dt; B.fx = B.fx.filter(f => f.t > 0);
    B.cur = null;
    if (B.castle.hp <= 0) { B.castle.hp = 0; B.phase = 'lost'; B.events.push({ t: 'end', win: false }); return; }
    if (!B.queue.length && !B.mons.length) { B.phase = 'won'; B.gold += D.waveGold(B.w) * (B.goldMul || 1); B.events.push({ t: 'end', win: true }); }
  };
  const castleHit = (B, m, dmg, el) => {
    const C = B.castle;
    let d = dmg;
    if (el === 'phys') d *= 1 - C.physRed / 100; else d *= 1 - (C.res[el] || 0) / 100;
    B.taken = (B.taken || 0) + d; B.blocked = (B.blocked || 0) + (dmg - d);
    C.hp -= d; C.hit = 0.15;
    if (C.thorns) hit(B, m, C.max * C.thorns / 1000, 'phys', null);
    B.events.push({ t: 'chit', d });
  };

  /* ================= 마을: 성장·아이템 ================= */
  E.lvUp = (s, id, times) => { let n = 0; const h = id === 'merc' ? s.merc : s.heroes[id]; while (n < (times || 1)) { const c = D.lvCost(h.lvl); if (s.gold < c) break; s.gold -= c; h.lvl++; n++; } return n; };
  E.hire = (s, id) => { if (s.heroes[id]) return false; const c = D.hireCost(E.hireCount(s)); if (s.gold < c) return false; s.gold -= c; s.heroes[id] = { lvl: 1, eq: { w: null, a: null } }; return true; };
  E.castleUp = s => { const c = D.castleCost(s.castle.lvl); if (s.gold < c) return false; s.gold -= c; s.castle.lvl++; return true; };
  E.archerAdd = s => { if (s.archers.n >= 10) return false; const c = D.archerCost(s.archers.n); if (s.gold < c) return false; s.gold -= c; s.archers.n++; return true; };
  E.archerUp = s => { const c = D.archerLvCost(s.archers.lvl); if (s.gold < c) return false; s.gold -= c; s.archers.lvl++; return true; };
  E.applyDrops = (s, B) => {
    for (const ri of B.drops.runes) s.runes[ri]++;
    for (const [g, q] of B.drops.gems) s.gems[g][q]++;
    B.sold = 0; for (const it of B.drops.items) { if (s.items.length >= E.stashCap(s) && !it.uniq && !it.set) { B.sold++; s.gold += Math.round(D.waveGold(B.w) * 0.2); continue; } s.items.push(Object.assign({ uid: s.nextUid++, base: it.base, sock: it.sock, ins: [], rw: null, grade: it.grade || 0 }, it.uniq ? { uniq: it.uniq } : {}, it.set ? { set: it.set } : {}, it.up ? { up: it.up } : {})); }
    B.relicNew = (B.drops.relics || []).map(rid => E.addRelic(s, rid));
    s.hammers += B.drops.hammers;
  };
  /* 환생 */
  E.reb = s => { s.reb = s.reb || { count: 0, pts: 0, total: 0, up: {}, best: 0 }; s.reb.up = s.reb.up || {}; return s.reb; };
  E.rebGain = s => { const pr = Object.assign({}, s.progs || {}, { [s.diff || 0]: { best: s.best } }); let p = 0; for (const d in pr) p = Math.max(p, D.rebPts((pr[d] && pr[d].best) || 0, +d)); return p; };
  E.rebBuy = (s, id) => { const R = E.reb(s), u = D.REB_UP.find(x => x.id === id), L = R.up[id] || 0; if (L >= u.max) return false; const c = D.rebCost(u, L); if (R.pts < c) return false; R.pts -= c; R.up[id] = L + 1; return true; };
  E.rebirth = s => {
    const gain = E.rebGain(s); if (!gain) return 0; const R = E.reb(s);
    R.count++; R.pts += gain; R.total += gain; R.best = Math.max(R.best || 0, E.totalBest(s));
    for (const id in s.heroes) s.heroes[id].lvl = 1; for (const k in (s.mercs || {})) s.mercs[k].lvl = 1;
    s.castle.lvl = 1; s.wave = 1; s.best = 0; s.progs = {}; s.diff = 0;
    const sl = (R.up.start || 0) * 10; let g = 300; if (sl) { for (let l = 1; l < sl + 2; l++) g += D.lvCost(l) * 6; for (let l = 1; l < Math.round(sl * 0.8); l++) g += D.castleCost(l); }
    s.gold = g; return gain;
  };
  // 성물 추가: ★5까지 → 각성 5까지 → 이후 ◆+2
  E.addRelic = (s, rid) => { s.relics = s.relics || {}; s.relicAw = s.relicAw || {}; const st = s.relics[rid] || 0, aw = s.relicAw[rid] || 0;
    if (st < 5) { s.relics[rid] = st + 1; return rid + ':' + (st + 1); }
    if (aw < D.RELIC_AW_MAX) { s.relicAw[rid] = aw + 1; return rid + ':aw' + (aw + 1); }
    s.shards = (s.shards || 0) + 2; return rid + ':max'; };
  E.relicPower = (s, rid) => ((s.relics || {})[rid] || 0) + ((s.relicAw || {})[rid] || 0);
  E.relicBox = s => { const miss = D.RELICS.filter(r => !(s.relics || {})[r.id]), pool = miss.length && Math.random() < 0.5 ? miss : D.RELICS; return E.addRelic(s, pool[Math.floor(Math.random() * pool.length)].id); };
  // 고통 단계 첫 클리어 보상
  E.tormReward = (s, diff, w) => { if (diff < 3 || !D.TORM_MS.includes(w)) return null; const T = diff - 2; s.tormClr = s.tormClr || {}; if ((s.tormClr[T] || 0) >= w) return null; s.tormClr[T] = w;
    const sh = D.tormShard(T, w), box = w === 250 ? D.tormBox(T) : 0; s.shards = (s.shards || 0) + sh; const relics = []; for (let i = 0; i < box; i++) relics.push(E.relicBox(s)); return { T, w, sh, relics }; };
  // 시즌 (매월): 고통 최고 기록
  E.seasonKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  E.seasonRule = k => { const key = k || E.seasonKey(); return D.SEASON_RULES[hash('sr' + key) % D.SEASON_RULES.length]; };
  E.seasonRoll = s => { const k = E.seasonKey(); if (s.season && s.season.k !== k) { const old = s.season; s.seasonHist = (s.seasonHist || []).concat([{ k: old.k, sc: old.sc || 0 }]).slice(-24); const R = D.seasonReward(old.sc || 0);
      if (R) { s.shards = (s.shards || 0) + R.sh; R.relics = []; for (let i = 0; i < R.box; i++) R.relics.push(E.relicBox(s)); R.k = old.k; s.seasonRw = R; } }
    if (!s.season || s.season.k !== k) s.season = { k, sc: 0 }; return s.seasonRw || null; };
  E.buyRelic = s => { const dl = E.daily(s), n = dl.rb || 0, c = D.relicBoxCost(n); if (n >= D.RELIC_BOX_DAY) return { err: '오늘 구매 한도 (' + D.RELIC_BOX_DAY + '회)' }; if ((s.shards || 0) < c) return { err: '◆ 부족' }; s.shards -= c; dl.rb = n + 1; E.dailyAdd(s, 'box'); return { tag: E.relicBox(s) }; };
  E.seasonMark = (s, diff, w) => { E.seasonRoll(s); const k = E.seasonKey(); if (diff < 3) return; const sc = (diff - 2) * 1000 + w; if (sc > s.season.sc) s.season.sc = sc; };
  // 성채 탭 표시용: 전투와 같은 계산 (환생 성벽·각인·성물·시너지 포함, 성소 제외)
  // 팀 기여도: 이 영웅이 빠졌을 때 나머지 배치 영웅의 초당 피해 합이 얼마나 줄어드는지 (오라·명령 같은 버프)
  E.teamContrib = (s, id) => { const others = []; for (const f in s.slots) for (const h of s.slots[f]) if (h && h !== id) others.push(h); if (!others.length || !E.slotOf(s, id)) return null;
    const sum = ss => others.reduce((a, h) => a + (E.heroDetail(ss, h).dps || 0), 0), w = sum(s), s2 = Object.assign({}, s, { slots: {} }); for (const f in s.slots) s2.slots[f] = s.slots[f].map(h => (h === id ? null : h));
    const wo = sum(s2); return wo > 0 ? (w / wo - 1) * 100 : 0; };
  E.corrupt = (s, uid) => { const it = E.itemBy(s, uid); if (!it || it.cor || D.BASES[it.base].acc) return null; if ((s.shards || 0) < D.CORRUPT_COST) return { err: '◆ 부족' }; s.shards -= D.CORRUPT_COST;
    let x = Math.random() * 100, r = D.CORRUPT[0]; for (const c of D.CORRUPT) { x -= c.w; if (x <= 0) { r = c; break; } }
    it.cor = { k: r.k }; let t = r.t;
    if (r.k === 'mod') { it.cor.mod = Math.floor(Math.random() * D.CORRUPT_MODS.length); t = '타락 속성: ' + D.CORRUPT_MODS[it.cor.mod].t; }
    if (r.k === 'sock') { const add = 1 + Math.floor(Math.random() * 2); if (it.rw || it.uniq || it.set) { it.cor = { k: 'mod', mod: 0 }; t = '타락 속성: ' + D.CORRUPT_MODS[0].t; } else { it.sock = Math.min(6, (it.sock || 0) + add); t = '소켓 +' + add + ' (현재 ' + it.sock + ')'; } }
    return { k: it.cor.k, t }; };
  E.buyWard = (s, id) => { s.wards = s.wards || {}; if (s.wards[id] || (s.shards || 0) < D.WARD_COST) return false; s.shards -= D.WARD_COST; s.wards[id] = 1; return true; };
  /* 도전 모드: 고정 영웅 조합 · 웨이브 5씩 올라가며 버티기 */
  E.chalKey = k => { const d = new Date(), y = d.getFullYear(); if (k === 'd') return y + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const j = new Date(y, 0, 1), wk = Math.ceil(((d - j) / 864e5 + j.getDay() + 1) / 7); return y + '-W' + wk; };
  E.chalState = (s, k) => { s.chal = s.chal || {}; const key = E.chalKey(k); if (!s.chal[k] || s.chal[k].k !== key) s.chal[k] = { k: key, best: 0, tries: 0 }; return s.chal[k]; };
  E.chalLineup = k => { const r = rngMake(hash('chal' + E.chalKey(k))), mel = D.HEROES.filter(h => h.melee), rng = D.HEROES.filter(h => !h.melee), pick = (arr, n) => { const a = arr.slice(), o = []; while (o.length < n && a.length) o.push(a.splice(Math.floor(r() * a.length), 1)[0].id); return o; };
    return { mel: pick(mel, 2), rng: pick(rng, 4) }; };
  E.chalSave = (s, k) => { const L = E.chalLineup(k), cs = E.fixSave(E.newSave()), lvl = Math.max(20, Math.min(600, Math.round((s.best || 1) * 1.15 + 10)));
    cs.heroes = {}; for (const id of L.mel.concat(L.rng)) cs.heroes[id] = { lvl, eq: {} }; E.fixSave(cs); cs.castle.lvl = Math.max(10, s.castle.lvl); cs.opts = Object.assign({}, s.opts);
    cs.slots = { g: [L.mel[0], L.mel[1], null], f2: L.rng.slice(0, 3), f3: [L.rng[3], null, null], f4: [null, null, null] }; return { cs, lvl, L }; };
  E.chalReward = (k, score) => Math.floor(score / (k === 'd' ? 5 : 10));
  // 일괄 정리: 잠금·장착·유니크·세트·룬워드·제작·타락 제외, 등급 ≤ g, 골드로 판매
  E.bulkSellList = (s, g) => s.items.filter(it => !it.locked && !E.equippedBy(s, it.uid) && !it.uniq && !it.set && !it.rw && !it.craft && !it.cor && (it.grade || 0) <= g && !it.ins.length);
  E.bulkSell = (s, g) => { const L = E.bulkSellList(s, g), ids = new Set(L.map(x => x.uid)), each = Math.round(D.waveGold(Math.max(1, s.best || 1)) * 0.2); s.items = s.items.filter(it => !ids.has(it.uid)); s.gold += each * L.length; return { n: L.length, gold: each * L.length }; };
  E.castleView = s => { const B = E.create(s, 1, { seed: 1, diff: 0 }); return { max: B.castle.max, physRed: B.castle.physRed, res: B.castle.res, regen: B.castle.regen }; };
  E.engrUp = (s, id) => { const st = E.dunState(s); s.engr = s.engr || {}; const L = s.engr[id] || 0, c = D.engrCost(L); if ((st.tokens[id] || 0) < c) return false; st.tokens[id] -= c; s.engr[id] = L + 1; return true; };
  E.stashCap = s => D.STASH_BASE + (s.stashExt || 0) * D.STASH_STEP;
  E.buyStash = s => { const c = D.stashCost(s.stashExt || 0); if ((s.shards || 0) < c) return false; s.shards -= c; s.stashExt = (s.stashExt || 0) + 1; return true; };
  E.buySpeed = (s, v) => { s.speeds = s.speeds || {}; if (s.speeds[v] || (s.shards || 0) < D.SPEED_COST[v]) return false; s.shards -= D.SPEED_COST[v]; s.speeds[v] = true; return true; };
  E.cardOf = (s, id) => { const h = s.heroes[id]; h.cards = h.cards || 0; h.star = h.star || 0; h.grade = h.grade || 0; return h; };
  E.starUp = (s, id) => { const h = E.cardOf(s, id); if (h.star >= 5 || h.cards < D.CARD_STAR) return false; h.cards -= D.CARD_STAR; h.star++; return true; };
  E.promote = (s, id) => { const h = E.cardOf(s, id), c = D.cardPromo(h.grade); if (h.grade >= 4 || h.star < 5 || h.cards < c) return false; h.cards -= c; h.star = 0; h.grade++; return true; };
  E.giveCards = (s, B, w) => { const ids = B.towers.filter(t => !t.isMerc).map(t => t.hid); if (!ids.length) return {}; const n = Math.round((2 + Math.floor(w / 12) + (D.NAMED_WAVES[w] ? 5 : 0) + (B.diff || 0) * 3) * (1 + 0.25 * ((s.reb && s.reb.up && s.reb.up.cards) || 0))), got = {}; for (let i = 0; i < n; i++) { const id = ids[Math.floor(Math.random() * ids.length)]; E.cardOf(s, id).cards++; got[id] = (got[id] || 0) + 1; } return got; };
  E.equippedBy = (s, uid) => {
    for (const id in s.heroes) for (const k in s.heroes[id].eq) if (s.heroes[id].eq[k] === uid) return [id, k];
    for (const mk in (s.mercs || {})) { const m = s.mercs[mk]; for (const k in m.eq) if (m.eq[k] === uid) return [m === s.merc ? 'merc' : 'm_' + mk, k]; }
    if (s.castle.eq.g === uid) return ['castle', 'g'];
    return null;
  };
  E.maxBest = s => Math.max(s.best || 0, ...Object.values(s.progs || {}).map(p => p.best || 0));
  E.totalBest = s => Math.max((s.diff || 0) * 250 + (s.best || 0), ...Object.entries(s.progs || {}).map(([d, p]) => +d * 250 + (p.best || 0)));
  E.setDiff = (s, d) => { s.progs = s.progs || {}; s.progs[s.diff || 0] = { wave: s.wave, best: s.best }; const p = s.progs[d] || { wave: 1, best: 0 }; s.wave = p.wave; s.best = p.best; s.diff = d; };
  E.unlocked = (s, k) => (s.reb && s.reb.count > 0) || E.maxBest(s) >= (D.UNLOCK[k] || 0) || (k[0] === 'a' && !!(s.mercs && s.mercs[k]));
  E.mercHire = (s, kind, elem) => { if (s.mercs[kind] || s.gold < 1000 || !E.unlocked(s, kind)) return false; const T = D.MERCS[kind]; s.gold -= 1000; s.mercs[kind] = { lvl: 1, kind, type: T.elems.includes(elem) ? elem : T.elems[0], name: T.names[Math.floor(Math.random() * T.names.length)], eq: { w: null, h: null, a: null } }; E.mercSelect(s, kind); return true; };
  E.mercSelect = (s, kind, elem) => { const m = s.mercs[kind]; if (!m) return false; if (elem && D.MERCS[kind].elems.includes(elem)) m.type = elem; s.mercSel = kind; s.merc = m; return true; };
  E.canEquip = (it, who, slot, mk) => {
    const b = D.BASES[it.base];
    if (who === 'castle') return b.slot === 'g';
    if (slot === 'w') return b.slot === 'w' && D.CLASS_WEAPON[who === 'merc' ? (mk || 'a1') : D.HERO[who].cls].includes(it.base);
    return b.slot === D.slotType(slot);
  };
  E.matchRw = it => {
    if (it.ins.length !== it.sock || it.ins.some(x => x.t !== 'rune')) return null;
    const seq = it.ins.map(x => D.RUNES[x.r]).join(' ');
    return D.RUNEWORDS.find(r => r.runes.join(' ') === seq && r.bases.includes(it.base)) || null;
  };
  E.socket = (s, it, ins) => {
    if (it.rw || it.ins.length >= it.sock) return 'full';
    if (ins.t === 'rune') { if (s.runes[ins.r] <= 0) return 'none'; s.runes[ins.r]--; }
    else { if (s.gems[ins.g][ins.q] <= 0) return 'none'; s.gems[ins.g][ins.q]--; }
    it.ins.push(ins);
    const rw = E.matchRw(it);
    if (rw) { it.rw = rw.id; it.grade = 0; const first = !s.rwMade[rw.id]; s.rwMade[rw.id] = true; return first ? 'rw-first' : 'rw'; }
    return 'ok';
  };
  E.previewRw = (it, r) => { // 이 룬을 넣으면 완성 가능한 룬워드가 남는지
    const seq = it.ins.filter(x => x.t === 'rune').map(x => D.RUNES[x.r]).concat([D.RUNES[r]]);
    if (it.ins.some(x => x.t === 'gem')) return [];
    return D.RUNEWORDS.filter(w => w.runes.length === it.sock && w.bases.includes(it.base) && seq.every((x, i) => w.runes[i] === x));
  };
  /* 큐브 장비 레시피 */
  E.cubeHave = (s, r) => r.runes.every(n => s.runes[D.RI(n)] > 0) && (!r.gem || s.gems[r.gem[0]][r.gem[1]] > 0) && (!r.gems3 || D.GEMS.reduce((a, g) => a + s.gems[g][r.gems3], 0) >= 3);
  E.cubeItem = (s, rid, uid) => {
    const r = D.CUBE_ITEM.find(x => x.id === rid), it = E.itemBy(s, uid); if (!r || !it || !r.need(it) || !E.cubeHave(s, r)) return null;
    for (const n of r.runes) s.runes[D.RI(n)]--; if (r.gem) s.gems[r.gem[0]][r.gem[1]]--;
    if (r.gems3) { let left = 3; for (const g of D.GEMS) while (left && s.gems[g][r.gems3] > 0) { s.gems[g][r.gems3]--; left--; } }
    if (rid.startsWith('cr_')) { it.craft = rid.slice(3); return D.CRAFT[it.craft].n; }
    if (rid === 'sockw' || rid === 'socka') { it.sock = 1 + Math.floor(Math.random() * D.BASES[it.base].max); return it.sock + '소켓'; }
    if (rid === 'reroll') { const g = Math.max(0, Math.min(4, (it.grade || 0) + Math.floor(Math.random() * 3) - 1)); it.grade = g; return D.GRADES[g]; }
    it.up = (it.up || 0) + 1; return it.up === 1 ? '예외급' : '엘리트급';
  };
  /* 상점 */
  const newItem = (s, o) => { const it = Object.assign({ uid: s.nextUid++, ins: [], rw: null, grade: 0, sock: 0 }, o); s.items.push(it); return it; };
  const rollW = W => { let x = Math.random() * W.reduce((a, b) => a + b, 0); for (let i = 0; i < W.length; i++) { x -= W[i]; if (x <= 0) return i; } return 0; };
  const pickBase = acc => { const ks = Object.keys(D.BASES).filter(k => !!D.BASES[k].acc === acc && k !== 'gate'); return ks[Math.floor(Math.random() * ks.length)]; };
  E.openBox = (s, kind) => {
    if (s.items.length >= E.stashCap(s)) return { err: '창고가 가득 참' };
    if ((kind === 'box1' && s.gold >= D.box1Cost(E.maxBest(s))) || (kind === 'box2' && (s.shards || 0) >= 15)) E.dailyAdd(s, 'box');
    if (kind === 'box1') { const c = D.box1Cost(E.maxBest(s)); if (s.gold < c) return { err: '골드 부족' }; s.gold -= c;
      if (Math.random() < 0.6) { const b = pickBase(false); return { it: newItem(s, { base: b, sock: Math.min(D.BASES[b].max, Math.floor(Math.random() * 5)) }) }; }
      return { it: newItem(s, { base: pickBase(true), grade: rollW([70, 25, 5, 0, 0]) }) }; }
    if (kind === 'box2') { if ((s.shards || 0) < 15) return { err: '파편 부족' }; s.shards -= 15; const x = Math.random();
      if (x < 0.12) { const pool = Object.keys(D.UNIQUES).map(k => ['u', k]).concat(...Object.entries(D.SETS).map(([sid, S]) => Object.keys(S.pieces).map(b => ['s', sid, b]))), p = pool[Math.floor(Math.random() * pool.length)];
        return { it: newItem(s, p[0] === 'u' ? { base: D.UNIQUES[p[1]].base, uniq: p[1] } : { base: p[2], set: p[1] }) }; }
      if (x < 0.45) { const b = pickBase(false); return { it: newItem(s, { base: b, sock: Math.max(Math.min(3, D.BASES[b].max), Math.ceil(D.BASES[b].max * (0.6 + Math.random() * 0.4))) }) }; }
      return { it: newItem(s, { base: pickBase(true), grade: rollW([0, 50, 32, 15, 3]) }) }; }
    return { err: '?' };
  };
  E.buyCards = s => { if ((s.shards || 0) < 8) return null; const ids = Object.keys(s.heroes); s.shards -= 8; const got = {}; for (let i = 0; i < 15; i++) { const id = ids[Math.floor(Math.random() * ids.length)]; E.cardOf(s, id).cards++; got[id] = (got[id] || 0) + 1; } return got; };
  E.buyTicket = (s, id) => { if ((s.shards || 0) < 10 || !E.dunOpen(s, id)) return false; s.shards -= 10; E.dunState(s).left[id]++; return true; };
  /* 일일 퀘스트 */
  E.daily = s => { const day = E.today(); if (!s.daily || s.daily.day !== day) s.daily = { day, p: {}, got: {}, all: false }; return s.daily; };
  E.dailyAdd = (s, id, n) => { const q = E.daily(s); q.p[id] = (q.p[id] || 0) + (n || 1); };
  E.dailyClaim = (s, id) => { const q = E.daily(s); if (id === 'all') { if (q.all || !D.DAILY.every(x => q.got[x.id])) return 0; q.all = true; s.shards = (s.shards || 0) + D.DAILY_ALL; return D.DAILY_ALL; }
    const x = D.DAILY.find(y => y.id === id); if (!x || q.got[id] || (q.p[id] || 0) < x.need) return 0; q.got[id] = true; s.shards = (s.shards || 0) + x.reward; return x.reward; };
  /* 업적 */
  E.checkAch = s => { s.ach = s.ach || {}; const got = []; for (const a of D.ACH) if (!s.ach[a.id] && a.ok(s, E)) { s.ach[a.id] = Date.now(); s.shards = (s.shards || 0) + D.ACH_REWARD; got.push(a); } return got; };
  /* 일괄 승급: 장신구 같은 종류·등급 3개 → 다음 등급 (전설→신화는 조드 1개), 빈 소켓 장비 같은 종류 3개 → 최대 소켓 1개 */
  E.bulkPlan = (s, maxG) => {
    const free = s.items.filter(x => !E.equippedBy(s, x.uid) && !x.uniq && !x.set && !x.rw && !x.locked), plan = [];
    for (const b of Object.keys(D.ACC_FX)) { let carry = 0; for (let g = 0; g < Math.min(4, maxG); g++) { const n = free.filter(x => x.base === b && (x.grade || 0) === g).length + carry, k = Math.floor(n / 3); if (k) plan.push({ kind: 'acc', base: b, g, k }); carry = k; } }
    for (const b of Object.keys(D.BASES).filter(k => !D.BASES[k].acc)) { const n = free.filter(x => x.base === b && !x.ins.length && x.sock < D.BASES[b].max).length, k = Math.floor(n / 3); if (k) plan.push({ kind: 'sock', base: b, k }); }
    return plan;
  };
  E.bulkRun = (s, maxG) => {
    const res = { acc: {}, sock: {}, zod: 0 }; let changed = true;
    while (changed) { changed = false;
      const free = s.items.filter(x => !E.equippedBy(s, x.uid) && !x.uniq && !x.set && !x.rw && !x.locked);
      for (const b of Object.keys(D.ACC_FX)) for (let g = 0; g < Math.min(4, maxG); g++) { const pool = free.filter(x => x.base === b && (x.grade || 0) === g && s.items.includes(x)); while (pool.length >= 3) { if (g === 3) { if (s.runes[32] <= 0) break; s.runes[32]--; res.zod++; } const [a, c, d] = pool.splice(0, 3); s.items = s.items.filter(x => x !== c && x !== d); a.grade = g + 1; const key = D.BASES[b].name + ' ' + D.GRADES[g + 1]; res.acc[key] = (res.acc[key] || 0) + 1; changed = true; } }
      for (const b of Object.keys(D.BASES).filter(k => !D.BASES[k].acc)) { const pool = free.filter(x => x.base === b && !x.ins.length && x.sock < D.BASES[b].max && s.items.includes(x)).sort((p, q) => q.sock - p.sock); while (pool.length >= 3) { const [a, c, d] = pool.splice(0, 3); s.items = s.items.filter(x => x !== c && x !== d); a.sock = D.BASES[b].max; res.sock[D.BASES[b].name] = (res.sock[D.BASES[b].name] || 0) + 1; changed = true; } }
    }
    const n = Object.values(res.acc).reduce((a, b) => a + b, 0) + Object.values(res.sock).reduce((a, b) => a + b, 0); if (n) E.dailyAdd(s, 'up', n); return res;
  };
  E.useHammer = (s, it) => { if (s.hammers <= 0 || it.sock > 0) return false; s.hammers--; it.sock = Math.min(D.BASES[it.base].max, D.HAMMER_CAP); return true; };
  E.runeUp = (s, i) => { const r = D.RUNE_UP[i]; if (!r || s.runes[i] < r.cnt) return false; if (r.gem && s.gems[r.gem[0]][r.gem[1]] <= 0) return false; s.runes[i] -= r.cnt; if (r.gem) s.gems[r.gem[0]][r.gem[1]]--; s.runes[i + 1]++; return true; };
  E.gemUp = (s, g, q) => { if (q >= 5 || s.gems[g][q] < 3) return false; if (q === 4) { if ((s.shards || 0) < D.GEM_HOLY_COST) return false; s.shards -= D.GEM_HOLY_COST; } s.gems[g][q] -= 3; s.gems[g][q + 1]++; return true; };
  E.pairOf = (s, it) => !!it && !it.uniq && !it.set && (it.rw || D.BASES[it.base].acc) && s.items.some(o => o !== it && !o.uniq && !o.set && (it.rw ? o.rw === it.rw : !o.rw && o.base === it.base) && (o.grade || 0) === (it.grade || 0) && !E.equippedBy(s, o.uid));
  E.rwMerge = (s, it) => {
    const g = it.grade || 0; if (g >= 4) return 'max';
    if (E.equippedBy(s, it.uid)) return 'equipped';
    if (it.uniq || it.set || (!it.rw && !D.BASES[it.base].acc)) return 'pair';
    const other = s.items.find(o => o !== it && !o.uniq && !o.set && (it.rw ? o.rw === it.rw : !o.rw && o.base === it.base) && (o.grade || 0) === g && !E.equippedBy(s, o.uid));
    if (!other) return 'pair';
    if (s.gold < D.GRADE_COST[g]) return 'gold';
    if (g === 3 && s.runes[32] <= 0) return 'zod';
    s.gold -= D.GRADE_COST[g]; if (g === 3) s.runes[32]--;
    s.items = s.items.filter(o => o !== other); it.grade = g + 1; E.dailyAdd(s, 'up'); return 'ok';
  };
  G.MJE = E;
})(typeof globalThis !== 'undefined' ? globalThis : window);
