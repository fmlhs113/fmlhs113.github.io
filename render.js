/* 디아2 디펜스 — 렌더러: 어둠·횃불 조명, 스킬별 미사일·파티클, 몬스터·영웅 스프라이트 (원작 외형이 아닌 일반 형태) */
(function (G) {
  'use strict';
  const D = G.D2D, E = G.D2E;
  const R = {};
  let parts = [], add = [], projs = [], decals = [], dying = [], lightCv = null, lctx = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;
  const COL2E = {}; for (const k in D.ELEM_COL) COL2E[D.ELEM_COL[k]] = k;
  const toN = h => { if (h[0] === '#') return parseInt(h.length === 4 ? h.slice(1).split('').map(c => c + c).join('') : h.slice(1, 7), 16); const m = h.match(/\d+/g) || [0, 0, 0]; return (+m[0] << 16) | (+m[1] << 8) | +m[2]; };
  const hexA = (h, a) => { const n = toN(h); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const shade = (h, f) => { const n = toN(h); let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } return `rgb(${r | 0},${g | 0},${b | 0})`; };
  const DARK = { hell: 0.3, snow: 0.18, jungle: 0.36, desert: 0.22, camp: 0.36, moor: 0.42, cave: 0.6, grace: 0, grave: 0.52, stone: 0.42, wood: 0.55, tower: 0.58, cata: 0.6 };
  R.reset = () => { parts = []; add = []; projs = []; decals = []; dying = []; };

  /* ---------- 파티클 ---------- */
  const P = (o, glow) => { (glow ? add : parts).push(Object.assign({ vx: 0, vy: 0, g: 0, life: 0.5, t: 0, size: 0.06, rot: 0, vr: 0, drag: 0 }, o)); if (add.length > 900) add.splice(0, 100); if (parts.length > 700) parts.splice(0, 100); };
  const burst = (x, y, n, col, sp, life, size, glow, g) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(sp * 0.3, sp); P({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(life * 0.5, life), size: rnd(size * 0.5, size), col, g: g || 0, drag: 2 }, glow); } };
  const embers = (x, y, n, s) => { for (let i = 0; i < n; i++) P({ x: x + rnd(-s, s), y: y + rnd(-s, s), vx: rnd(-0.3, 0.3), vy: rnd(-1.4, -0.4), life: rnd(0.3, 0.8), size: rnd(0.03, 0.08), col: Math.random() < 0.5 ? '#ffb347' : '#ff6a1a' }, true); };
  const shards = (x, y, n, col, sp) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(1, sp || 4); P({ type: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: a, vr: rnd(-8, 8), life: rnd(0.25, 0.5), size: rnd(0.05, 0.11), col, drag: 3 }, true); } };
  const smoke = (x, y, n, col, s) => { for (let i = 0; i < n; i++) P({ type: 'smoke', x: x + rnd(-s, s), y: y + rnd(-s, s), vx: rnd(-0.2, 0.2), vy: rnd(-0.5, -0.1), life: rnd(0.6, 1.2), size: rnd(0.15, 0.35), col }); };
  const BLOOD = { beetle: '#4a8a28', maggot: '#9a9030', mummy: '#9a8060', ghost: '#9fd0ff', duriel: '#5a7a20', vulture: '#7a0a0a' };
  const blood = (m, n, big) => {
    const sp = m.sp || {}, bone = sp.undead && m.kind !== 'ghost' && m.kind !== 'mummy', col = BLOOD[m.kind] || (bone ? '#d8d0b8' : m.kind === 'imp' || m.kind === 'imp2' ? '#9a1010' : '#7a0a0a');
    const sp2 = big ? 1.8 : 1;
    for (let i = 0; i < n; i++) P({ type: bone ? 'shard' : 'drop', x: m.x + rnd(-0.08, 0.08), y: m.y - 0.2 + rnd(-0.1, 0.1), vx: rnd(0.2, 2.4) * sp2, vy: rnd(-2.6, -0.4) * sp2, g: 8, life: rnd(0.35, 0.75), size: rnd(0.025, 0.065) * (big ? 1.3 : 1), col, rot: rnd(0, TAU), vr: rnd(-8, 8), drag: 0.6 }, m.kind === 'ghost');
    if (!bone && m.kind !== 'ghost') for (let i = 0; i < Math.ceil(n / 3); i++) P({ type: 'smoke', x: m.x + rnd(0, 0.15), y: m.y - 0.2, vx: rnd(0.3, 1.2), vy: rnd(-0.6, 0), life: rnd(0.2, 0.4), size: rnd(0.04, 0.08), col: hexA(col, 0.45) });
    if (!m.flying && m.kind !== 'ghost' && Math.random() < (big ? 1 : 0.25)) decal(m.x + rnd(0.05, 0.4), m.y + 0.2 + rnd(-0.05, 0.08), rnd(0.06, 0.14) * (big ? 1.8 : 1), bone ? 'bones' : col, big ? 14 : 8);
  };
  const decal = (x, y, r, col, life) => { decals.push({ x, y, r, col, t: 0, life: life || 20, rot: rnd(0, TAU), seed: Math.random() }); if (decals.length > 120) decals.shift(); };

  /* ---------- 미사일 스타일 ---------- */
  const elemOf = f => (f.c && COL2E[f.c]) || 'phys';
  const STYLE = { fsor_atk: 'fireball', bama_atk: 'arrow', vama_atk: 'arrowMagic', snec_atk: null, cnec_atk: 'teeth', hpal_atk: 'holy', apal_atk: 'holy', tbar_atk: 'axe', udru_atk: 'raven', dwar_atk: 'fire', ms: 'arrow', met: 'fire', bspi: 'spirit', fb: 'fire', fbl: 'fireball', mfa: 'arrowFire', mca: 'arrowCold', ca: 'arrowCold', ma: 'arrowMagic', ms: 'arrow', st: 'arrow', fa: 'arrowCold', ib: 'ice', cb: 'spark', te: 'teeth', bspi: 'spirit', fbs: 'fire', foh: 'holy', fis: 'fire', fw: 'fire', bz: 'ice', pl: 'poison', vol: 'fire', pcr: 'poison', arm: 'fire', rav: 'raven', sum_mage: null };
  const styleOf = f => STYLE[f.sk] || { fire: 'fire', cold: 'ice', lit: 'spark', poi: 'poison', mag: 'magic', phys: 'arrow' }[elemOf(f)];
  const LINE = { csor_atk: 'orb', jama_atk: 'javelin', bnec_atk: 'bone', edru_atk: 'tornado', gasn_atk: 'blade', cwar_atk: 'firewave', fury: 'javelin', charge: 'firewave', fo: 'orb', bsp: 'bone', pj: 'javelin', tor: 'tornado', abl: 'frostcone', bs: 'blade', wof: 'firewave', ls: 'litline' };

  /* ---------- 엔진 fx → 연출 변환 ---------- */
  const ingest = B => {
    for (const f of B.fx) {
      if (f._s) continue; f._s = 1;
      const e = elemOf(f);
      switch (f.k) {
        case 'proj': { const d = Math.hypot(f.x - f.x0, f.y - f.y0); projs.push({ x0: f.x0, y0: f.y0, x1: f.x, y1: f.y, t: 0, dur: Math.max(0.08, Math.min(0.4, d / 13)), st: styleOf(f), e, sk: f.sk }); break; }
        case 'beam': projs.push({ x0: f.x0, y0: f.y0, x1: f.x, y1: f.y, t: 0, dur: f.sk === 'fo' ? 0.5 : f.sk === 'abl' ? 0.25 : 0.32, st: LINE[f.sk] || ({ fire: 'firewave', cold: 'frostcone', lit: 'litline', poi: 'javelin', mag: 'bone', phys: 'blade' }[e]), e, w: f.w, line: true }); break;
        case 'bolt': case 'strike': R.lightning(f.x0, f.y0, f.x, f.y, f.c, f.k === 'strike'); burst(f.x, f.y, 6, '#fff6b0', 3, 0.25, 0.04, true); break;
        case 'boom': {
          if (f.sk === 'ce' || f.sk === 'ds') { burst(f.x, f.y, 24, '#ff7a1a', 5, 0.5, 0.09, true); for (let i = 0; i < 14; i++) P({ type: 'drop', x: f.x, y: f.y, vx: rnd(-3, 3), vy: rnd(-4, -1), g: 9, life: 0.7, size: rnd(0.04, 0.09), col: '#5a0808' }); decal(f.x, f.y, f.r * 0.7, 'blood'); }
          else if (e === 'fire' || f.c === '#ff6a2a' || f.c === '#ff8a3a') { burst(f.x, f.y, 30, '#ffb040', 4.5, 0.45, 0.1, true); burst(f.x, f.y, 12, '#fff2c0', 2, 0.25, 0.08, true); smoke(f.x, f.y, 6, 'rgba(40,30,25,.5)', f.r * 0.5); decal(f.x, f.y, f.r * 0.8, 'scorch'); add.push({ type: 'flash', x: f.x, y: f.y, r: f.r * 1.6, col: '#ffa040', life: 0.25, t: 0 }); }
          else if (e === 'cold') { shards(f.x, f.y, 22, '#bfe8ff', 5); burst(f.x, f.y, 10, '#ffffff', 2, 0.3, 0.05, true); decal(f.x, f.y, f.r * 0.8, 'frost', 6); add.push({ type: 'flash', x: f.x, y: f.y, r: f.r * 1.4, col: '#80c8ff', life: 0.25, t: 0 }); }
          else if (e === 'poi') { smoke(f.x, f.y, 14, 'rgba(110,200,70,.35)', f.r * 0.6); }
          else if (e === 'lit') { for (let i = 0; i < 4; i++) { const a = rnd(0, TAU); R.lightning(f.x, f.y, f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, '#ffe14a'); } }
          else burst(f.x, f.y, 16, f.c || '#ffffff', 3, 0.4, 0.07, true);
          break;
        }
        case 'ring': {
          const sk = f.sk;
          if (sk === 'fn' || sk === 'hur') for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; P({ type: 'shard', x: f.x, y: f.y, vx: Math.cos(a) * f.r * 2.6, vy: Math.sin(a) * f.r * 2.6, rot: a, life: 0.38, size: 0.09, col: '#cfefff', drag: 1 }, true); }
          else if (sk === 'bh') for (let i = 0; i < 3; i++) add.push({ type: 'hammer', x: f.x, y: f.y, a0: i * TAU / 3, r: f.r, life: 0.7, t: 0 });
          else if (sk === 'ww' || sk === 'fry') add.push({ type: 'whirl', x: f.x, y: f.y, r: f.r, life: 0.35, t: 0 });
          else if (sk === 'pn') for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; P({ type: 'smoke', x: f.x, y: f.y, vx: Math.cos(a) * f.r * 2, vy: Math.sin(a) * f.r * 2, life: 0.6, size: 0.25, col: 'rgba(120,220,70,.35)', drag: 2.5 }); }
          else if (sk === 'sf') for (let i = 0; i < 6; i++) { const a = rnd(0, TAU); R.lightning(f.x, f.y, f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, '#9fd8ff'); }
          else if (sk === 'shw') { add.push({ type: 'wave', x: f.x, y: f.y, r: f.r, col: '#d8c090', life: 0.4, t: 0 }); smoke(f.x, f.y, 10, 'rgba(120,100,70,.4)', f.r * 0.6); }
          else if (['rs', 'skm', 'cg', 'wlf', 'grz', 'val', 'smst'].includes(sk)) { smoke(f.x, f.y, 6, 'rgba(160,220,140,.35)', 0.2); burst(f.x, f.y, 8, '#c8ffb0', 1.5, 0.5, 0.05, true); }
          else add.push({ type: 'wave', x: f.x, y: f.y, r: f.r, col: f.c || '#f0d080', life: 0.45, t: 0 });
          break;
        }
        case 'slash': add.push({ type: 'slash', x: f.x, y: f.y, a: Math.atan2(f.y - f.y0, f.x - f.x0), col: f.c, life: 0.2, t: 0 }); burst(f.x, f.y, 4, f.c, 2, 0.2, 0.04, true); break;
        case 'mark': projs.push({ meteor: true, x1: f.x, y1: f.y, x0: f.x - 2.5, y0: f.y - 5, t: 0, dur: f.T, r: f.r }); break;
        case 'curse': add.push({ type: 'rune', x: f.x, y: f.y, r: f.r, col: f.c, life: 0.9, t: 0 }); break;
        case 'crit': add.push({ type: 'flash', x: f.x, y: f.y, r: 0.6, col: '#ffe080', life: 0.15, t: 0 }); break;
        case 'leak': add.push({ type: 'flash', x: f.x, y: f.y, r: 2.2, col: '#ff2020', life: 0.6, t: 0 }); break;
        case 'zap': R.lightning(f.x, f.y - 1.2, f.x, f.y, '#ffe14a'); break;
        case 'frost': shards(f.x, f.y, 8, '#bfe8ff', 2); break;
      }
    }
  };
  R.events = (B, evs) => {
    for (const ev of evs) {
      if (ev.t === 'kill') { const m = ev.m, de = m.lastE; dying.push({ m, t: 0, x0: m.x, de }); if (de === 'fire') { embers(m.x, m.y - 0.3, m.boss ? 40 : 16, 0.25); smoke(m.x, m.y - 0.3, 4, '#2a2018', 0.15); } else if (de === 'cold') shards(m.x, m.y - 0.3, m.boss ? 30 : 14, '#c8f0ff', 4); else if (de === 'lit') burst(m.x, m.y - 0.3, m.boss ? 30 : 12, '#fff4a0', 3, 0.35, 0.06, true); else if (de === 'poi') burst(m.x, m.y - 0.15, m.boss ? 24 : 10, '#8ae060', 0.8, 0.9, 0.07, true, -0.6); if (de !== 'cold' && de !== 'fire') blood(m, m.boss ? 40 : 14, true); if (!m.flying && m.kind !== 'ghost') decal(m.x + 0.2, m.y + 0.18, m.boss ? 0.9 : 0.32, m.sp && m.sp.undead && m.kind !== 'mummy' ? 'bones' : (BLOOD[m.kind] || 'blood'), 14); if (m.boss) { burst(m.x, m.y, 60, '#ff5030', 6, 1, 0.12, true); } }
      if (ev.t === 'lvl') { const t = B.towers.find(t => t.hero === ev.h); if (t) { for (let i = 0; i < 24; i++) P({ x: t.x + rnd(-0.3, 0.3), y: t.y + 0.2, vx: 0, vy: rnd(-2.5, -1), life: 0.9, size: 0.05, col: '#ffd860' }, true); add.push({ type: 'wave', x: t.x, y: t.y, r: 0.9, col: '#ffd860', life: 0.6, t: 0 }); } }
    }
  };

  /* ---------- 번개 ---------- */
  const bolts = [];
  R.lightning = (x0, y0, x1, y1, col, sky) => {
    const pts = [[x0, y0]], n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) * 3)), nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1;
    for (let i = 1; i < n; i++) { const f = i / n, o = rnd(-0.28, 0.28); pts.push([x0 + (x1 - x0) * f + nx / L * o, y0 + (y1 - y0) * f + ny / L * o]); }
    pts.push([x1, y1]);
    const br = []; for (let i = 2; i < pts.length - 1; i += 3) if (Math.random() < 0.5) { const p = pts[i]; br.push([p, [p[0] + rnd(-0.6, 0.6), p[1] + rnd(-0.6, 0.6)]]); }
    bolts.push({ pts, br, col: col || '#ffe14a', t: 0, life: sky ? 0.22 : 0.16 });
  };

  /* ---------- 배경 ---------- */
  R.makeBg = (B, ts, cvW, cvH, dpr) => {
    const c = document.createElement('canvas'); c.width = cvW; c.height = cvH; const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const th = D.THEMES[B.st.theme], r = E.rngMake(E.hash(B.st.id + 'bg')), W = D.GRID.w * ts, H = D.GRID.h * ts;
    g.fillStyle = th.g1; g.fillRect(0, 0, W, H);
    // 흙·풀 얼룩
    for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, rr = (0.3 + r() * 1.2) * ts; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, r() < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(255,240,200,.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    const grassy = ['moor', 'wood', 'grave', 'stone'].includes(B.st.theme);
    for (let i = 0; i < 1800; i++) { const x = r() * W, y = r() * H; if (grassy) { g.strokeStyle = `rgba(${90 + r() * 60 | 0},${110 + r() * 60 | 0},${50 + r() * 30 | 0},${0.25 + r() * 0.3})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 3 - 1.5, y - 2 - r() * 4); g.stroke(); } else { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + r() * 0.08})`; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2); } }
    if (!grassy) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let y = 0; y < D.GRID.h; y++) for (let x = 0; x < D.GRID.w; x++) { if (r() < 0.6) { g.strokeRect(x * ts + 1, y * ts + 1, ts - 2, ts - 2); } } }
    // 길
    const pts = B.path.pts, line = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x * ts, p.y * ts) : g.moveTo(p.x * ts, p.y * ts))); g.stroke(); };
    line(ts * 1.05, 'rgba(0,0,0,.35)'); line(ts * 0.92, shade(th.path, -0.25)); line(ts * 0.78, th.path);
    // 길 자갈
    for (let i = 0; i < 900; i++) { const d = r() * B.path.len, p = E.posAt(B.path, d), x = (p.x + (r() - 0.5) * 0.75) * ts, y = (p.y + (r() - 0.5) * 0.75) * ts; g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.22)' : 'rgba(255,235,200,.08)'; g.beginPath(); g.ellipse(x, y, 1 + r() * 2.5, 1 + r() * 1.5, r() * 3, 0, TAU); g.fill(); }
    // 장애물
    for (const k of B.map.block) {
      const [x, y] = k.split(',').map(Number), cx = (x + 0.5) * ts, cy = (y + 0.5) * ts, s = ts;
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(cx + s * 0.08, cy + s * 0.28, s * 0.42, s * 0.14, 0, 0, TAU); g.fill();
      if (B.st.theme === 'wood' || B.st.theme === 'moor') {
        g.fillStyle = '#2b1d12'; g.fillRect(cx - s * 0.06, cy - s * 0.05, s * 0.12, s * 0.33);
        for (let j = 0; j < 3; j++) { const yy = cy - s * (0.05 + j * 0.16), rr = s * (0.42 - j * 0.1); const gr = g.createRadialGradient(cx - rr * 0.3, yy - rr * 0.3, 0, cx, yy, rr); gr.addColorStop(0, shade(th.deco, 0.25)); gr.addColorStop(1, shade(th.deco, -0.3)); g.fillStyle = gr; g.beginPath(); g.moveTo(cx - rr, yy + rr * 0.35); g.lineTo(cx, yy - rr * 0.9); g.lineTo(cx + rr, yy + rr * 0.35); g.closePath(); g.fill(); }
      } else if (B.st.theme === 'grave') {
        const gr = g.createLinearGradient(cx - s * 0.2, 0, cx + s * 0.2, 0); gr.addColorStop(0, '#6a6a64'); gr.addColorStop(1, '#3a3a36'); g.fillStyle = gr;
        g.beginPath(); g.roundRect(cx - s * 0.2, cy - s * 0.32, s * 0.4, s * 0.56, [s * 0.2, s * 0.2, 2, 2]); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy - s * 0.2); g.lineTo(cx, cy + s * 0.05); g.moveTo(cx - s * 0.09, cy - s * 0.1); g.lineTo(cx + s * 0.09, cy - s * 0.1); g.stroke();
      } else if (B.st.theme === 'tower' || B.st.theme === 'cata' || B.st.theme === 'cave') {
        const gr = g.createLinearGradient(0, cy - s * 0.4, 0, cy + s * 0.3); gr.addColorStop(0, '#5a5048'); gr.addColorStop(1, '#2a2420'); g.fillStyle = gr;
        g.fillRect(cx - s * 0.22, cy - s * 0.42, s * 0.44, s * 0.68); g.fillStyle = '#6e6458'; g.fillRect(cx - s * 0.28, cy - s * 0.46, s * 0.56, s * 0.1); g.fillRect(cx - s * 0.28, cy + s * 0.2, s * 0.56, s * 0.08);
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(cx - s * 0.22, cy - s * 0.2 + j * s * 0.14); g.lineTo(cx + s * 0.22, cy - s * 0.2 + j * s * 0.14); g.stroke(); }
      } else {
        const gr = g.createLinearGradient(cx - s * 0.3, cy - s * 0.3, cx + s * 0.3, cy + s * 0.2); gr.addColorStop(0, '#77706a'); gr.addColorStop(1, '#2e2b27'); g.fillStyle = gr;
        g.beginPath(); g.moveTo(cx - s * 0.38, cy + s * 0.22); g.lineTo(cx - s * 0.25, cy - s * 0.18); g.lineTo(cx + s * 0.05, cy - s * 0.32); g.lineTo(cx + s * 0.34, cy - s * 0.05); g.lineTo(cx + s * 0.38, cy + s * 0.22); g.closePath(); g.fill();
      }
    }
    // 입구(붉은 균열)·출구(푸른 차원문)
    const a = pts[0], z = pts[pts.length - 1], cl = (v, m) => Math.max(0.5, Math.min(m - 0.5, v));
    const portal = (px, py, c1, c2) => { const X = cl(px, D.GRID.w) * ts, Y = cl(py, D.GRID.h) * ts; const gr = g.createRadialGradient(X, Y, 0, X, Y, ts * 0.9); gr.addColorStop(0, c1); gr.addColorStop(0.5, c2); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(X, Y, ts * 0.5, ts * 0.8, 0, 0, TAU); g.fill(); };
    portal(a.x, a.y, 'rgba(255,90,40,.9)', 'rgba(140,20,10,.5)'); portal(z.x, z.y, 'rgba(160,200,255,.9)', 'rgba(30,60,200,.5)');
    // 비네트
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return c;
  };

  /* ---------- 몬스터 스프라이트 (디아2 풍 · 직접 그린 그림) ---------- */
  const eyes = (ctx, s, x, y, gap, col) => { const sb = ctx.shadowBlur; ctx.fillStyle = col || '#ffd040'; ctx.shadowColor = col || '#ffb000'; ctx.shadowBlur = 5; ctx.beginPath(); ctx.arc(x - gap, y, s * 0.02, 0, TAU); if (gap) ctx.arc(x + gap, y, s * 0.02, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = sb; };
  const limb = (ctx, x0, y0, x1, y1, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  const limb2 = (ctx, x0, y0, xm, ym, x1, y1, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xm, ym); ctx.lineTo(x1, y1); ctx.stroke(); };
  const blob = (ctx, x, y, rx, ry, col, out) => { const gr = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, shade(col, 0.28)); gr.addColorStop(1, shade(col, -0.45)); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); };
  const poly = (ctx, pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
  const vgrad = (ctx, y0, y1, c0, c1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
  R.hq = true; R.layered = false; let uLayer = null, uCtx = null;   // 고화질 그림: 외곽 그림자·입체감
  R.drawMonster = (ctx, m, X, Y, s, t, o) => {
    o = o || {}; const col = o.tint || m.col, k = m.kind, ph = t * (m.spd || 1) * 7, sw = Math.sin(ph), cw = Math.cos(ph), bob = Math.abs(Math.sin(ph)) * s * 0.025;
    const atk = m.stopX !== undefined && m.x !== undefined && m.x <= m.stopX + 0.05 && m.spd ? Math.max(0, Math.sin(t * 6)) : 0;
    ctx.save(); ctx.translate(X, Y - bob); if (o.alpha !== undefined) ctx.globalAlpha = o.alpha; if (o.rot) ctx.rotate(o.rot);
    if (R.hq && !R.layered && !o.noHq) { ctx.shadowColor = 'rgba(0,0,0,.95)'; ctx.shadowBlur = Math.max(2, s * 0.09); ctx.shadowOffsetY = s * 0.015; }
    if (m.dir !== undefined && Math.cos(m.dir) < -0.2) ctx.scale(-1, 1);
    const dk = shade(col, -0.5), dk2 = shade(col, -0.7), lt = shade(col, 0.25);
    if (!o.rot) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(0, s * 0.29, s * (k === 'beast' || k === 'boss' || k === 'duriel' || k === 'hulk' || k === 'meph' || k === 'diablo' || k === 'baal' || k === 'siege' || k === 'vlord' ? 0.34 : k === 'maggot' || k === 'viper' ? 0.28 : 0.2), s * 0.06, 0, 0, TAU); ctx.fill(); }
    ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = Math.max(1, s * 0.04);
    switch (k) {
      case 'imp': case 'imp2': { // 타락자: 작은 붉은 악마, 큰 머리, 뿔
        const y0 = s * 0.06;
        limb2(ctx, -s * 0.05, y0, -s * 0.08 - sw * s * 0.06, s * 0.17, -s * 0.06 - sw * s * 0.08, s * 0.28, s * 0.05, dk); limb2(ctx, s * 0.05, y0, s * 0.08 + sw * s * 0.06, s * 0.17, s * 0.06 + sw * s * 0.08, s * 0.28, s * 0.05, dk);
        ctx.fillStyle = dk2; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * s * 0.06 + sx * sw * s * 0.07, s * 0.285, s * 0.04, s * 0.015, 0, 0, TAU); ctx.fill(); }
        limb2(ctx, -s * 0.07, -s * 0.1, -s * 0.12 + sw * s * 0.04, -s * 0.0, -s * 0.1 + sw * s * 0.05, s * 0.06, s * 0.04, dk);
        blob(ctx, 0, -s * 0.04, s * 0.11, s * 0.12, col); ctx.fillStyle = shade(col, -0.35); ctx.beginPath(); ctx.ellipse(s * 0.01, -s * 0.02, s * 0.05, s * 0.06, 0, 0, TAU); ctx.fill();
        poly(ctx, [-s * 0.1, s * 0.02, s * 0.1, s * 0.02, s * 0.07, s * 0.12, s * 0.0, s * 0.08, -s * 0.07, s * 0.12], k === 'imp2' ? '#3a1a3a' : '#3a2416');
        blob(ctx, s * 0.04, -s * 0.21, s * 0.1, s * 0.09, col); poly(ctx, [s * 0.1, -s * 0.2, s * 0.17, -s * 0.17, s * 0.1, -s * 0.15], shade(col, -0.2));
        ctx.fillStyle = '#e8d8b0'; for (const hx of [-0.01, 0.08]) { ctx.beginPath(); ctx.moveTo(hx * s, -s * 0.28); ctx.quadraticCurveTo((hx - 0.05) * s, -s * 0.36, (hx - 0.02) * s, -s * 0.42); ctx.quadraticCurveTo((hx + 0.01) * s, -s * 0.34, (hx + 0.04) * s, -s * 0.28); ctx.fill(); }
        poly(ctx, [-s * 0.05, -s * 0.22, -s * 0.13, -s * 0.27, -s * 0.05, -s * 0.18], shade(col, -0.15));
        ctx.fillStyle = '#1a0606'; ctx.fillRect(s * 0.06, -s * 0.17, s * 0.07, s * 0.015); ctx.fillStyle = '#f0e0c0'; ctx.fillRect(s * 0.07, -s * 0.17, s * 0.01, s * 0.012); ctx.fillRect(s * 0.1, -s * 0.17, s * 0.01, s * 0.012);
        if (k === 'imp') { const a = -0.6 - sw * 0.25 - atk * 1.2; ctx.save(); ctx.translate(s * 0.08, -s * 0.08); ctx.rotate(a); limb(ctx, 0, 0, s * 0.12, 0, s * 0.04, dk); limb(ctx, s * 0.12, 0, s * 0.3, 0, s * 0.025, '#5a3a24'); ctx.fillStyle = '#b8b8c4'; ctx.beginPath(); ctx.moveTo(s * 0.22, -s * 0.01); ctx.quadraticCurveTo(s * 0.32, -s * 0.07, s * 0.38, -s * 0.02); ctx.lineTo(s * 0.3, s * 0.02); ctx.fill(); ctx.restore(); }
        else { limb2(ctx, s * 0.08, -s * 0.08, s * 0.14, -s * 0.12, s * 0.15, -s * 0.18, s * 0.04, dk); limb(ctx, s * 0.16, s * 0.26, s * 0.17, -s * 0.38, s * 0.022, '#4a3020'); ctx.fillStyle = '#e8e0c8'; ctx.beginPath(); ctx.arc(s * 0.17, -s * 0.4, s * 0.035, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(s * 0.17, -s * 0.42, 0, s * 0.17, -s * 0.42, s * 0.11); gl.addColorStop(0, 'rgba(255,240,180,.9)'); gl.addColorStop(0.4, 'rgba(255,120,20,.7)'); gl.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(s * 0.17, -s * 0.42, s * 0.11, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        eyes(ctx, s, s * 0.075, -s * 0.22, s * 0.03, '#ffd040'); break;
      }
      case 'zombie': { // 좀비: 구부정, 팔 앞으로, 썩은 살·찢긴 옷
        const lean = 0.15;
        limb2(ctx, -s * 0.05, s * 0.04, -s * 0.07 - sw * s * 0.05, s * 0.17, -s * 0.08 - sw * s * 0.06, s * 0.29, s * 0.065, dk); limb2(ctx, s * 0.05, s * 0.04, s * 0.06 + sw * s * 0.03, s * 0.17, s * 0.05 + sw * s * 0.06, s * 0.29, s * 0.065, shade(col, -0.35));
        ctx.save(); ctx.rotate(lean);
        limb(ctx, -s * 0.04, -s * 0.18, s * 0.24 + atk * s * 0.06, -s * 0.2 + sw * s * 0.03, s * 0.05, shade(col, -0.3));
        ctx.fillStyle = vgrad(ctx, -s * 0.26, s * 0.08, shade(col, 0.05), dk); ctx.beginPath(); ctx.moveTo(-s * 0.12, -s * 0.24); ctx.lineTo(s * 0.12, -s * 0.24); ctx.lineTo(s * 0.11, s * 0.06); ctx.lineTo(-s * 0.11, s * 0.06); ctx.closePath(); ctx.fill();
        poly(ctx, [-s * 0.12, -s * 0.12, s * 0.12, -s * 0.16, s * 0.12, s * 0.02, s * 0.06, s * 0.12, s * 0.0, s * 0.04, -s * 0.06, s * 0.13, -s * 0.12, s * 0.06], '#4a3a28');
        ctx.strokeStyle = shade(col, 0.35); ctx.lineWidth = Math.max(1, s * 0.012); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.06, -s * (0.2 - i * 0.03)); ctx.quadraticCurveTo(0, -s * (0.18 - i * 0.03), s * 0.06, -s * (0.2 - i * 0.03)); ctx.stroke(); }
        blob(ctx, s * 0.04, -s * 0.32, s * 0.08, s * 0.09, shade(col, 0.08)); ctx.fillStyle = '#1a0a04'; ctx.beginPath(); ctx.ellipse(s * 0.07, -s * 0.27, s * 0.035, s * 0.02 + atk * s * 0.015, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = shade(col, -0.55); ctx.fillRect(-s * 0.03, -s * 0.4, s * 0.1, s * 0.02);
        limb(ctx, s * 0.1, -s * 0.2, s * 0.32 + atk * s * 0.08, -s * 0.17 - sw * s * 0.03, s * 0.05, shade(col, -0.1)); ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = Math.max(1, s * 0.012); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(s * 0.32 + atk * s * 0.08, -s * 0.17 - sw * s * 0.03); ctx.lineTo(s * 0.37 + atk * s * 0.08, -s * 0.17 - sw * s * 0.03 + i * s * 0.02); ctx.stroke(); }
        eyes(ctx, s, s * 0.065, -s * 0.33, s * 0.025, '#c8ff50'); ctx.restore(); break;
      }
      case 'rat': { // 가시쥐
        limb(ctx, -s * 0.14, s * 0.16, -s * 0.17 - sw * s * 0.05, s * 0.27, s * 0.035, dk); limb(ctx, s * 0.12, s * 0.16, s * 0.15 + sw * s * 0.05, s * 0.27, s * 0.035, dk);
        limb(ctx, -s * 0.24, s * 0.12, -s * 0.36, s * 0.16 + sw * s * 0.02, s * 0.02, '#b08870');
        blob(ctx, 0, s * 0.09, s * 0.24, s * 0.13, col);
        for (let i = -6; i <= 5; i++) { const bx = i * s * 0.035, by = s * 0.02 - Math.cos(i / 6) * s * 0.04, len = s * (0.16 + (i % 2) * 0.05); ctx.strokeStyle = i % 2 ? '#f0e4c0' : '#a8906a'; ctx.lineWidth = Math.max(1, s * 0.013); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - s * 0.05 - sw * s * 0.01, by - len); ctx.stroke(); }
        blob(ctx, s * 0.22, s * 0.1, s * 0.09, s * 0.065, shade(col, 0.08)); poly(ctx, [s * 0.28, s * 0.08, s * 0.35, s * 0.11, s * 0.28, s * 0.14], shade(col, -0.2)); ctx.fillStyle = '#e8d8c0'; ctx.fillRect(s * 0.3, s * 0.13, s * 0.012, s * 0.02);
        eyes(ctx, s, s * 0.25, s * 0.07, 0, '#ff3030'); break;
      }
      case 'skeleton': { // 해골: 두개골·갈비뼈·골반 + 검·방패
        const bone = col, bw = Math.max(1.5, s * 0.03), jb = shade(bone, -0.3);
        limb2(ctx, -s * 0.04, s * 0.03, -s * 0.06 - sw * s * 0.05, s * 0.16, -s * 0.06 - sw * s * 0.07, s * 0.28, bw, bone); limb2(ctx, s * 0.04, s * 0.03, s * 0.06 + sw * s * 0.05, s * 0.16, s * 0.06 + sw * s * 0.07, s * 0.28, bw, jb);
        ctx.fillStyle = bone; ctx.beginPath(); ctx.ellipse(0, s * 0.02, s * 0.065, s * 0.035, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#100a06'; ctx.beginPath(); ctx.arc(-s * 0.025, s * 0.02, s * 0.012, 0, TAU); ctx.arc(s * 0.025, s * 0.02, s * 0.012, 0, TAU); ctx.fill();
        for (let i = 0; i < 6; i++) { ctx.fillStyle = bone; ctx.fillRect(-s * 0.006, -s * 0.2 + i * s * 0.035, s * 0.012, s * 0.025); }
        ctx.strokeStyle = bone; ctx.lineWidth = bw * 0.7; for (let i = 0; i < 4; i++) { const yy = -s * 0.17 + i * s * 0.035, w = s * (0.09 - i * 0.01); ctx.beginPath(); ctx.moveTo(0, yy); ctx.quadraticCurveTo(w, yy - s * 0.01, w * 0.9, yy + s * 0.03); ctx.moveTo(0, yy); ctx.quadraticCurveTo(-w, yy - s * 0.01, -w * 0.9, yy + s * 0.03); ctx.stroke(); }
        limb(ctx, -s * 0.1, -s * 0.2, s * 0.1, -s * 0.2, bw, bone);
        // 방패 팔
        limb2(ctx, -s * 0.1, -s * 0.2, -s * 0.14, -s * 0.1, -s * 0.12, -s * 0.02, bw, jb);
        ctx.fillStyle = vgrad(ctx, -s * 0.14, s * 0.06, '#6a5a44', '#3a3024'); ctx.beginPath(); ctx.ellipse(-s * 0.15, -s * 0.04, s * 0.075, s * 0.1, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#a89070'; ctx.lineWidth = Math.max(1, s * 0.012); ctx.stroke(); ctx.fillStyle = '#a89070'; ctx.beginPath(); ctx.arc(-s * 0.15, -s * 0.04, s * 0.02, 0, TAU); ctx.fill();
        // 검 팔
        ctx.save(); ctx.translate(s * 0.1, -s * 0.2); ctx.rotate(0.9 - atk * 1.6 + sw * 0.15); limb(ctx, 0, 0, s * 0.14, 0, bw, bone); ctx.fillStyle = '#7a6a50'; ctx.fillRect(s * 0.13, -s * 0.03, s * 0.015, s * 0.06); ctx.fillStyle = vgrad(ctx, -s * 0.02, s * 0.02, '#e0e4ec', '#8a8e98'); ctx.beginPath(); ctx.moveTo(s * 0.145, -s * 0.012); ctx.lineTo(s * 0.36, -s * 0.006); ctx.lineTo(s * 0.39, 0); ctx.lineTo(s * 0.36, s * 0.006); ctx.lineTo(s * 0.145, s * 0.012); ctx.fill(); ctx.restore();
        // 두개골
        blob(ctx, 0, -s * 0.31, s * 0.075, s * 0.08, bone); ctx.fillStyle = bone; ctx.fillRect(-s * 0.045, -s * 0.27, s * 0.09, s * 0.04 + atk * s * 0.01);
        ctx.fillStyle = '#100a06'; ctx.beginPath(); ctx.ellipse(-s * 0.03, -s * 0.31, s * 0.022, s * 0.026, 0, 0, TAU); ctx.ellipse(s * 0.03, -s * 0.31, s * 0.022, s * 0.026, 0, 0, TAU); ctx.fill(); poly(ctx, [0, -s * 0.29, -s * 0.01, -s * 0.27, s * 0.01, -s * 0.27], '#100a06');
        ctx.fillStyle = '#2a1a10'; for (let i = -2; i <= 2; i++) ctx.fillRect(i * s * 0.016 - s * 0.003, -s * 0.255, s * 0.004, s * 0.02);
        if (m.spId === 'burnskel') { ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const fx = Math.sin(t * 9 + i * 2) * s * 0.03, fy = -s * 0.4 - i * s * 0.05, fl = ctx.createRadialGradient(fx, fy, 0, fx, fy, s * (0.11 - i * 0.015)); fl.addColorStop(0, 'rgba(255,240,170,.9)'); fl.addColorStop(0.5, 'rgba(255,120,20,.6)'); fl.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(fx, fy, s * (0.11 - i * 0.015), 0, TAU); ctx.fill(); } ctx.globalCompositeOperation = 'source-over'; eyes(ctx, s, 0, -s * 0.31, s * 0.03, '#ffb030'); }
        else eyes(ctx, s, 0, -s * 0.31, s * 0.03, '#ff4020');
        break;
      }
      case 'ghost': { // 유령: 두건 쓴 망령, 찢긴 자락, 갈퀴 손
        ctx.shadowBlur = 0; ctx.globalAlpha *= 0.85; const fl = Math.sin(t * 2.5) * s * 0.03; ctx.translate(0, -s * 0.06 + fl);
        ctx.fillStyle = vgrad(ctx, -s * 0.42, s * 0.3, shade(col, 0.35), hexA(col.startsWith('#') ? col : '#9fb6c9', 0));
        ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * 0.36); ctx.quadraticCurveTo(0, -s * 0.48, s * 0.1, -s * 0.36); ctx.quadraticCurveTo(s * 0.2, -s * 0.15, s * 0.16, s * 0.05);
        for (let i = 0; i <= 7; i++) { const xx = s * 0.16 - i * s * 0.05, yy = s * 0.12 + Math.sin(t * 6 + i * 1.3) * s * 0.05 + (i % 2) * s * 0.08; ctx.lineTo(xx, yy); }
        ctx.quadraticCurveTo(-s * 0.2, -s * 0.15, -s * 0.08, -s * 0.36); ctx.fill();
        ctx.globalAlpha /= 0.85;
        ctx.fillStyle = '#04060c'; ctx.beginPath(); ctx.ellipse(s * 0.03, -s * 0.28, s * 0.055, s * 0.065, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = shade(col, 0.2); ctx.lineWidth = Math.max(1, s * 0.022); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s * 0.08, -s * 0.18); ctx.quadraticCurveTo(s * 0.2, -s * 0.2, s * 0.26 + atk * s * 0.06, -s * 0.12); ctx.stroke();
        ctx.lineWidth = Math.max(1, s * 0.01); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(s * 0.26 + atk * s * 0.06, -s * 0.12); ctx.lineTo(s * 0.32 + atk * s * 0.06, -s * 0.12 + i * s * 0.03); ctx.stroke(); }
        eyes(ctx, s, s * 0.035, -s * 0.28, s * 0.022, '#a8e8ff'); break;
      }
      case 'bird': { // 까마귀
        const f = Math.sin(t * 16) * s * 0.2; ctx.translate(0, -s * 0.36);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-s * 0.02, 0); ctx.quadraticCurveTo(-s * 0.14, -f - s * 0.06, -s * 0.36, -f + s * 0.02); for (let i = 0; i < 4; i++) ctx.lineTo(-s * (0.3 - i * 0.06), -f * (0.7 - i * 0.15) + s * 0.05 + (i % 2) * s * 0.02); ctx.lineTo(-s * 0.02, s * 0.04); ctx.fill();
        ctx.beginPath(); ctx.moveTo(s * 0.02, 0); ctx.quadraticCurveTo(s * 0.1, -f - s * 0.06, s * 0.3, -f + s * 0.02); for (let i = 0; i < 4; i++) ctx.lineTo(s * (0.25 - i * 0.05), -f * (0.7 - i * 0.15) + s * 0.05 + (i % 2) * s * 0.02); ctx.lineTo(s * 0.02, s * 0.04); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-s * 0.02, s * 0.02, s * 0.09, s * 0.045, 0, 0, TAU); ctx.fill(); poly(ctx, [-s * 0.1, s * 0.0, -s * 0.18, s * 0.05, -s * 0.1, s * 0.05], col);
        blob(ctx, s * 0.08, -s * 0.0, s * 0.045, s * 0.04, shade(col, 0.15)); poly(ctx, [s * 0.11, -s * 0.01, s * 0.17, s * 0.01, s * 0.11, s * 0.02], '#3a3020');
        eyes(ctx, s, s * 0.095, -s * 0.01, 0, '#ff3030');
        ctx.translate(0, s * 0.36); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, s * 0.27, s * 0.16, s * 0.04, 0, 0, TAU); ctx.fill(); break;
      }
      case 'beast': { // 야수: 거대한 털복숭이, 긴 팔
        limb2(ctx, -s * 0.1, s * 0.05, -s * 0.13 - sw * s * 0.04, s * 0.18, -s * 0.12 - sw * s * 0.06, s * 0.29, s * 0.1, dk); limb2(ctx, s * 0.1, s * 0.05, s * 0.13 + sw * s * 0.04, s * 0.18, s * 0.12 + sw * s * 0.06, s * 0.29, s * 0.1, shade(col, -0.4));
        limb2(ctx, -s * 0.18, -s * 0.2, -s * 0.28, -s * 0.02, -s * 0.26 + sw * s * 0.04, s * 0.16, s * 0.09, shade(col, -0.35));
        ctx.fillStyle = vgrad(ctx, -s * 0.4, s * 0.12, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.24, -s * 0.18); ctx.quadraticCurveTo(-s * 0.1, -s * 0.44, s * 0.14, -s * 0.36); ctx.quadraticCurveTo(s * 0.28, -s * 0.24, s * 0.22, -s * 0.02); ctx.quadraticCurveTo(s * 0.14, s * 0.12, -s * 0.16, s * 0.08); ctx.quadraticCurveTo(-s * 0.28, -s * 0.02, -s * 0.24, -s * 0.18); ctx.fill();
        ctx.strokeStyle = shade(col, 0.3); ctx.lineWidth = Math.max(1, s * 0.01); for (let i = 0; i < 14; i++) { const a = -2.9 + i * 0.2, cx = Math.cos(a) * s * 0.22, cy = -s * 0.14 + Math.sin(a) * s * 0.22; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx * 1.12, cy - s * 0.03); ctx.stroke(); }
        ctx.fillStyle = shade(col, -0.25); ctx.beginPath(); ctx.ellipse(s * 0.02, -s * 0.1, s * 0.1, s * 0.12, 0, 0, TAU); ctx.fill();
        limb2(ctx, s * 0.16, -s * 0.22, s * 0.3 + atk * s * 0.06, -s * 0.06 - atk * s * 0.1, s * 0.3 + atk * s * 0.08, s * 0.14 - atk * s * 0.16, s * 0.095, shade(col, -0.15));
        ctx.strokeStyle = '#ece4d0'; ctx.lineWidth = Math.max(1, s * 0.016); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(s * 0.3 + atk * s * 0.08 + i * s * 0.025, s * 0.17 - atk * s * 0.16); ctx.lineTo(s * 0.32 + atk * s * 0.08 + i * s * 0.03, s * 0.23 - atk * s * 0.16); ctx.stroke(); }
        blob(ctx, s * 0.12, -s * 0.33, s * 0.085, s * 0.075, shade(col, -0.1)); ctx.fillStyle = '#1a0a04'; ctx.fillRect(s * 0.14, -s * 0.29, s * 0.06, s * 0.02 + atk * s * 0.02); ctx.fillStyle = '#f0e8d0'; poly(ctx, [s * 0.15, -s * 0.29, s * 0.16, -s * 0.26, s * 0.17, -s * 0.29], '#f0e8d0'); poly(ctx, [s * 0.18, -s * 0.29, s * 0.19, -s * 0.26, s * 0.2, -s * 0.29], '#f0e8d0');
        eyes(ctx, s, s * 0.14, -s * 0.35, s * 0.03, '#ffe050'); break;
      }
      case 'rogue': { // 타락한 로그: 후드·창백한 얼굴·활
        limb2(ctx, -s * 0.04, s * 0.04, -s * 0.05 - sw * s * 0.05, s * 0.17, -s * 0.05 - sw * s * 0.07, s * 0.29, s * 0.045, '#1a1014'); limb2(ctx, s * 0.04, s * 0.04, s * 0.05 + sw * s * 0.05, s * 0.17, s * 0.05 + sw * s * 0.07, s * 0.29, s * 0.045, '#2a1a20');
        ctx.fillStyle = vgrad(ctx, -s * 0.4, s * 0.14, shade(col, 0.1), dk2); ctx.beginPath(); ctx.moveTo(-s * 0.02, -s * 0.42); ctx.quadraticCurveTo(-s * 0.14, -s * 0.36, -s * 0.15, -s * 0.2); ctx.quadraticCurveTo(-s * 0.2, s * 0.0, -s * 0.16 + Math.sin(t * 3) * s * 0.01, s * 0.14); ctx.lineTo(s * 0.04, s * 0.1); ctx.lineTo(s * 0.1, -s * 0.2); ctx.quadraticCurveTo(s * 0.11, -s * 0.36, -s * 0.02, -s * 0.42); ctx.fill();
        ctx.fillStyle = '#3a2a24'; ctx.fillRect(-s * 0.08, -s * 0.04, s * 0.16, s * 0.025);
        ctx.fillStyle = '#c8b8a8'; ctx.beginPath(); ctx.ellipse(s * 0.02, -s * 0.29, s * 0.04, s * 0.05, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.ellipse(s * 0.02, -s * 0.31, s * 0.045, s * 0.03, 0, Math.PI, TAU); ctx.fill();
        ctx.save(); ctx.translate(s * 0.1, -s * 0.16); ctx.rotate(-0.1); ctx.strokeStyle = '#6a4a28'; ctx.lineWidth = Math.max(1.5, s * 0.025); ctx.beginPath(); ctx.arc(-s * 0.02, 0, s * 0.2, -1.25, 1.25); ctx.stroke(); ctx.strokeStyle = 'rgba(230,220,200,.7)'; ctx.lineWidth = 0.8; const pull = -s * 0.04 - atk * s * 0.06; ctx.beginPath(); ctx.moveTo(-s * 0.02 + Math.cos(-1.25) * s * 0.2, Math.sin(-1.25) * s * 0.2); ctx.lineTo(pull, 0); ctx.lineTo(-s * 0.02 + Math.cos(1.25) * s * 0.2, Math.sin(1.25) * s * 0.2); ctx.stroke(); limb(ctx, -s * 0.12, 0, pull, 0, s * 0.035, shade(col, -0.2)); ctx.restore();
        eyes(ctx, s, s * 0.02, -s * 0.29, s * 0.018, '#ff3040'); break;
      }
      case 'wolfS': case 'bearS': { // 소환 늑대·곰: 네 발 짐승
        const bear = k === 'bearS', L0 = bear ? 1.25 : 1, bd = shade(col, -0.35), bl = shade(col, 0.2);
        for (const [lx, ph2] of [[-0.12, 0], [0.1, Math.PI], [-0.08, Math.PI], [0.14, 0]]) { const a = Math.sin(t * 9 + ph2) * 0.6; limb(ctx, lx * s * L0, -s * 0.02, lx * s * L0 + a * s * 0.05, s * 0.15, s * (bear ? 0.06 : 0.035), lx > 0 && ph2 ? bl : bd); }
        ctx.fillStyle = vgrad(ctx, -s * 0.16 * L0, s * 0.04, bl, bd); ctx.beginPath(); ctx.ellipse(0, -s * 0.06, s * 0.19 * L0, s * 0.09 * L0, -0.05, 0, TAU); ctx.fill();
        if (!bear) { limb(ctx, -s * 0.17, -s * 0.08, -s * 0.27, -s * 0.15 + Math.sin(t * 6) * s * 0.03, s * 0.03, bd); }
        const hx = s * 0.2 * L0, hy = -s * (bear ? 0.13 : 0.12); blob(ctx, hx, hy, s * 0.07 * L0, s * 0.06 * L0, col);
        ctx.fillStyle = bd; ctx.beginPath(); ctx.moveTo(hx + s * 0.03, hy - s * 0.02); ctx.lineTo(hx + s * (bear ? 0.11 : 0.14), hy + s * 0.01); ctx.lineTo(hx + s * 0.03, hy + s * 0.04); ctx.fill();
        ctx.fillStyle = col; for (const ex of [-0.03, 0.02]) { ctx.beginPath(); ctx.moveTo(hx + ex * s, hy - s * 0.04); ctx.lineTo(hx + ex * s + s * 0.015, hy - s * (bear ? 0.08 : 0.11)); ctx.lineTo(hx + ex * s + s * 0.035, hy - s * 0.04); ctx.fill(); }
        ctx.save(); ctx.shadowColor = '#80ffd0'; ctx.shadowBlur = s * 0.04; ctx.fillStyle = '#b0fff0'; ctx.fillRect(hx + s * 0.03, hy - s * 0.015, s * 0.014, s * 0.01); ctx.restore();
        break; }
      case 'golemS': { // 소환 골렘: 돌덩이 거인
        const gd = shade(col, -0.4), gl = shade(col, 0.25);
        for (const sx of [-1, 1]) { ctx.fillStyle = sx < 0 ? gd : col; ctx.fillRect(sx * s * 0.07 - s * 0.045, s * 0.02 + (sx * sw > 0 ? -s * 0.01 : 0), s * 0.09, s * 0.15); }
        ctx.fillStyle = vgrad(ctx, -s * 0.32, s * 0.04, gl, gd); ctx.beginPath(); ctx.moveTo(-s * 0.15, -s * 0.28); ctx.lineTo(s * 0.15, -s * 0.3); ctx.lineTo(s * 0.13, s * 0.04); ctx.lineTo(-s * 0.13, s * 0.04); ctx.fill();
        ctx.strokeStyle = hexA('#000000', 0.35); ctx.lineWidth = Math.max(1, s * 0.01); ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.18); ctx.lineTo(s * 0.04, -s * 0.12); ctx.lineTo(-s * 0.02, -s * 0.02); ctx.moveTo(s * 0.12, -s * 0.24); ctx.lineTo(s * 0.04, -s * 0.12); ctx.stroke();
        for (const sx of [-1, 1]) { ctx.fillStyle = sx < 0 ? gd : col; ctx.fillRect(sx * s * 0.19 - s * 0.05, -s * 0.27 + sx * atk * s * 0.04, s * 0.1, s * 0.22); }
        ctx.fillStyle = col; ctx.fillRect(-s * 0.06, -s * 0.36, s * 0.12, s * 0.1);
        ctx.save(); ctx.shadowColor = '#ffb040'; ctx.shadowBlur = s * 0.05; ctx.fillStyle = '#ffd070'; ctx.fillRect(-s * 0.035, -s * 0.34, s * 0.022, s * 0.014); ctx.fillRect(s * 0.015, -s * 0.34, s * 0.022, s * 0.014); ctx.restore();
        break; }
      case 'skelmage': { // 해골 마법사: 해골 + 지팡이·속성 구슬
        ctx.restore(); R.drawMonster(ctx, Object.assign({}, m, { kind: 'skeleton', col: '#e0e8f0' }), X, Y, s, t, Object.assign({}, o, { noHq: 1 })); ctx.save(); ctx.translate(X, Y - bob);
        limb(ctx, s * 0.12, s * 0.14, s * 0.16, -s * 0.36, s * 0.016, '#5a4630'); const p = 0.7 + 0.3 * Math.sin(t * 7); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(s * 0.165, -s * 0.38, 0, s * 0.165, -s * 0.38, s * 0.08 * p); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.35, hexA(col, 0.8)); g.addColorStop(1, hexA(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s * 0.165, -s * 0.38, s * 0.08 * p, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
        break; }
      case 'cow': { // 지옥 소: 두 발로 선 거구의 소, 뿔·코뚜레·도끼창
        const hide = col, hd = shade(col, -0.4), hl = shade(col, 0.25);
        for (const [sx, c] of [[-1, hd], [1, shade(col, -0.2)]]) { const a = sx * sw; limb2(ctx, sx * s * 0.07, s * 0.0, sx * s * 0.08 + a * s * 0.05, s * 0.09, sx * s * 0.06 + a * s * 0.06, s * 0.17, s * 0.075, c); ctx.fillStyle = '#1a120a'; ctx.fillRect(sx * s * 0.06 + a * s * 0.06 - s * 0.04, s * 0.16, s * 0.08, s * 0.035); }
        ctx.fillStyle = vgrad(ctx, -s * 0.3, s * 0.05, hl, hd); ctx.beginPath(); ctx.ellipse(0, -s * 0.12, s * 0.17, s * 0.19, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = hexA('#f0e8d8', 0.85); ctx.beginPath(); ctx.ellipse(s * 0.05, -s * 0.18, s * 0.06, s * 0.05, 0.3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(-s * 0.07, -s * 0.06, s * 0.05, s * 0.04, -0.2, 0, TAU); ctx.fill();
        limb(ctx, -s * 0.15, -s * 0.2, -s * 0.2, -s * 0.03, s * 0.06, hd);
        blob(ctx, s * 0.02, -s * 0.34, s * 0.1, s * 0.085, hide); blob(ctx, s * 0.1, -s * 0.31, s * 0.06, s * 0.05, shade(col, 0.15));
        ctx.fillStyle = '#e8b0a0'; ctx.beginPath(); ctx.ellipse(s * 0.13, -s * 0.3, s * 0.035, s * 0.03, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#c8b070'; ctx.lineWidth = Math.max(1, s * 0.01); ctx.beginPath(); ctx.arc(s * 0.14, -s * 0.28, s * 0.018, 0, Math.PI); ctx.stroke();
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(1.5, s * 0.022); ctx.lineCap = 'round'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * s * 0.05, -s * 0.4); ctx.quadraticCurveTo(sx * s * 0.13, -s * 0.46, sx * s * 0.11, -s * 0.52); ctx.stroke(); }
        ctx.fillStyle = '#ff3020'; ctx.fillRect(s * 0.05, -s * 0.36, s * 0.018, s * 0.012);
        ctx.save(); ctx.translate(s * 0.22, -s * 0.1); ctx.rotate(0.15 + atk * 0.9); limb(ctx, 0, s * 0.24, 0, -s * 0.3, s * 0.025, '#5a3a1e'); ctx.fillStyle = vgrad(ctx, -s * 0.36, -s * 0.18, '#d0d4dc', '#6a6e78'); ctx.beginPath(); ctx.moveTo(0, -s * 0.34); ctx.quadraticCurveTo(s * 0.14, -s * 0.3, s * 0.12, -s * 0.16); ctx.lineTo(0, -s * 0.2); ctx.closePath(); ctx.fill(); ctx.restore();
        limb(ctx, s * 0.12, -s * 0.2, s * 0.22, -s * 0.1, s * 0.06, shade(col, -0.1));
        break; }
      case 'countess': { // 카운테스: 붉은 드레스의 귀부인, 창백한 얼굴·작은 관·손에 화염
        ctx.fillStyle = vgrad(ctx, -s * 0.22, s * 0.17, '#9a1a22', '#3a060a'); ctx.beginPath(); ctx.moveTo(-s * 0.07, -s * 0.22); ctx.lineTo(s * 0.07, -s * 0.22); ctx.quadraticCurveTo(s * 0.1, -s * 0.02, s * 0.2 + sw * s * 0.015, s * 0.17); ctx.lineTo(-s * 0.2 + sw * s * 0.015, s * 0.17); ctx.quadraticCurveTo(-s * 0.1, -s * 0.02, -s * 0.07, -s * 0.22); ctx.fill();
        ctx.strokeStyle = '#d8b45a'; ctx.lineWidth = Math.max(1, s * 0.01); ctx.beginPath(); ctx.moveTo(-s * 0.19, s * 0.15); ctx.lineTo(s * 0.19, s * 0.15); ctx.moveTo(0, -s * 0.2); ctx.lineTo(0, s * 0.15); ctx.stroke();
        ctx.fillStyle = '#1a0408'; ctx.beginPath(); ctx.moveTo(-s * 0.075, -s * 0.24); ctx.lineTo(s * 0.075, -s * 0.24); ctx.lineTo(s * 0.06, -s * 0.12); ctx.lineTo(-s * 0.06, -s * 0.12); ctx.fill();
        ctx.fillStyle = '#e8dccc'; ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.27); ctx.lineTo(0, -s * 0.22); ctx.lineTo(s * 0.1, -s * 0.27); ctx.lineTo(s * 0.08, -s * 0.24); ctx.lineTo(0, -s * 0.2); ctx.lineTo(-s * 0.08, -s * 0.24); ctx.fill();
        limb(ctx, -s * 0.06, -s * 0.2, -s * 0.12, -s * 0.06, s * 0.03, '#5a0a12');
        blob(ctx, 0, -s * 0.31, s * 0.055, s * 0.062, '#e8dcd0'); ctx.fillStyle = '#1a0a0a'; ctx.beginPath(); ctx.ellipse(-s * 0.01, -s * 0.35, s * 0.065, s * 0.04, 0, Math.PI, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-s * 0.05, -s * 0.38, s * 0.03, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d8b45a'; ctx.beginPath(); ctx.moveTo(-s * 0.04, -s * 0.37); ctx.lineTo(-s * 0.03, -s * 0.41); ctx.lineTo(-s * 0.01, -s * 0.38); ctx.lineTo(s * 0.01, -s * 0.42); ctx.lineTo(s * 0.025, -s * 0.38); ctx.lineTo(s * 0.04, -s * 0.41); ctx.lineTo(s * 0.045, -s * 0.37); ctx.fill();
        ctx.save(); ctx.shadowColor = '#ff2010'; ctx.shadowBlur = s * 0.05; ctx.fillStyle = '#ff3020'; ctx.fillRect(s * 0.012, -s * 0.32, s * 0.014, s * 0.008); ctx.fillRect(-s * 0.024, -s * 0.32, s * 0.014, s * 0.008); ctx.restore();
        limb(ctx, s * 0.06, -s * 0.2, s * 0.15, -s * 0.12 - atk * s * 0.06, s * 0.028, '#5a0a12');
        { const fx = s * 0.17, fy = -s * 0.14 - atk * s * 0.06, p = 0.7 + 0.3 * Math.sin(t * 9); ctx.save(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, s * 0.07 * p); g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(0.4, 'rgba(255,120,30,.7)'); g.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, s * 0.07 * p, 0, TAU); ctx.fill(); ctx.restore(); }
        break; }
      case 'goat': { // 염소인간: 역관절 다리·굽은 뿔·폴암
        const lg = shade(col, -0.35);
        for (const [sx, c] of [[-1, dk], [1, lg]]) { const a = sx * sw; limb2(ctx, sx * s * 0.05, s * 0.02, sx * s * 0.03 + s * 0.06 + a * s * 0.04, s * 0.13, sx * s * 0.03 - s * 0.01 + a * s * 0.05, s * 0.22, s * 0.055, c); limb(ctx, sx * s * 0.03 - s * 0.01 + a * s * 0.05, s * 0.22, sx * s * 0.03 + a * s * 0.06, s * 0.28, s * 0.035, c); ctx.fillStyle = '#1a1410'; ctx.fillRect(sx * s * 0.03 + a * s * 0.06 - s * 0.025, s * 0.27, s * 0.05, s * 0.025); }
        ctx.fillStyle = vgrad(ctx, -s * 0.26, s * 0.06, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.11, -s * 0.22); ctx.lineTo(s * 0.12, -s * 0.24); ctx.lineTo(s * 0.1, s * 0.04); ctx.lineTo(-s * 0.1, s * 0.04); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = shade(col, 0.25); ctx.lineWidth = Math.max(1, s * 0.01); for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.1 + i * s * 0.028, -s * 0.22); ctx.lineTo(-s * 0.11 + i * s * 0.028, -s * 0.17); ctx.stroke(); }
        poly(ctx, [-s * 0.11, -s * 0.01, s * 0.11, -s * 0.02, s * 0.09, s * 0.08, -s * 0.09, s * 0.08], '#3a2a1a'); ctx.fillStyle = '#8a7040'; ctx.fillRect(-s * 0.02, -s * 0.015, s * 0.04, s * 0.03);
        ctx.fillStyle = shade(col, -0.05); ctx.beginPath(); ctx.moveTo(s * 0.0, -s * 0.38); ctx.quadraticCurveTo(s * 0.1, -s * 0.4, s * 0.17, -s * 0.3); ctx.lineTo(s * 0.15, -s * 0.25); ctx.quadraticCurveTo(s * 0.06, -s * 0.22, -s * 0.03, -s * 0.27); ctx.closePath(); ctx.fill();
        poly(ctx, [s * 0.04, -s * 0.24, s * 0.08, -s * 0.16, s * 0.1, -s * 0.24], shade(col, 0.2));
        ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = Math.max(1.5, s * 0.032); ctx.beginPath(); ctx.moveTo(s * 0.02, -s * 0.38); ctx.bezierCurveTo(-s * 0.06, -s * 0.5, -s * 0.16, -s * 0.42, -s * 0.12, -s * 0.33); ctx.stroke(); ctx.strokeStyle = '#a8987a'; ctx.beginPath(); ctx.moveTo(s * 0.06, -s * 0.39); ctx.bezierCurveTo(s * 0.02, -s * 0.52, -s * 0.08, -s * 0.48, -s * 0.06, -s * 0.4); ctx.stroke();
        ctx.save(); ctx.translate(s * 0.1, -s * 0.16); ctx.rotate(-1.1 + atk * 0.9); limb(ctx, -s * 0.1, 0, s * 0.42, 0, Math.max(1.5, s * 0.022), '#5a4028'); ctx.fillStyle = vgrad(ctx, -s * 0.07, s * 0.05, '#d8dce4', '#7a7e88'); ctx.beginPath(); ctx.moveTo(s * 0.36, -s * 0.01); ctx.quadraticCurveTo(s * 0.42, -s * 0.1, s * 0.5, -s * 0.06); ctx.lineTo(s * 0.46, s * 0.04); ctx.lineTo(s * 0.36, s * 0.015); ctx.fill(); poly(ctx, [s * 0.42, -s * 0.008, s * 0.52, 0, s * 0.42, s * 0.008], '#c8ccd4'); limb(ctx, 0, 0, s * 0.04, 0, s * 0.04, shade(col, -0.2)); ctx.restore();
        eyes(ctx, s, s * 0.1, -s * 0.33, 0, '#ff8020'); break;
      }
      case 'boss': { // 액트1 보스: 독의 여왕 (가시 돋친 등, 독 오라, 갈퀴 팔)
        const pulse = 0.5 + 0.5 * Math.sin(t * 3), sc = s * 0.95;
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const au = ctx.createRadialGradient(0, -sc * 0.2, 0, 0, -sc * 0.2, sc * 0.7); au.addColorStop(0, `rgba(140,255,90,${0.12 + pulse * 0.1})`); au.addColorStop(1, 'rgba(60,200,40,0)'); ctx.fillStyle = au; ctx.beginPath(); ctx.arc(0, -sc * 0.2, sc * 0.7, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = Math.max(1, s * 0.04);
        // 등 가시 다발
        for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.22 + Math.sin(t * 1.5 + i) * 0.05, L = sc * (0.42 + (i % 3) * 0.08); ctx.strokeStyle = i % 2 ? shade(col, -0.35) : shade(col, -0.55); ctx.lineWidth = sc * (0.045 - (i % 2) * 0.012); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-sc * 0.06, -sc * 0.28); ctx.quadraticCurveTo(-sc * 0.06 + Math.cos(a) * L * 0.5, -sc * 0.28 + Math.sin(a) * L * 0.6, -sc * 0.06 + Math.cos(a) * L, -sc * 0.28 + Math.sin(a) * L); ctx.stroke(); }
        // 다리·치마
        limb2(ctx, -sc * 0.06, sc * 0.0, -sc * 0.1 - sw * sc * 0.03, sc * 0.15, -sc * 0.08 - sw * sc * 0.05, sc * 0.3, sc * 0.06, dk2); limb2(ctx, sc * 0.06, sc * 0.0, sc * 0.1 + sw * sc * 0.03, sc * 0.15, sc * 0.08 + sw * sc * 0.05, sc * 0.3, sc * 0.06, dk);
        ctx.fillStyle = vgrad(ctx, -sc * 0.04, sc * 0.2, shade(col, -0.2), shade(col, -0.7)); ctx.beginPath(); ctx.moveTo(-sc * 0.1, -sc * 0.04); ctx.lineTo(sc * 0.1, -sc * 0.04); for (let i = 0; i <= 6; i++) ctx.lineTo(sc * 0.16 - i * sc * 0.053, sc * 0.14 + (i % 2) * sc * 0.06 + Math.sin(t * 4 + i) * sc * 0.01); ctx.closePath(); ctx.fill();
        // 몸통
        ctx.fillStyle = vgrad(ctx, -sc * 0.36, -sc * 0.02, lt, dk); ctx.beginPath(); ctx.moveTo(-sc * 0.11, -sc * 0.33); ctx.quadraticCurveTo(0, -sc * 0.37, sc * 0.11, -sc * 0.33); ctx.lineTo(sc * 0.07, -sc * 0.15); ctx.lineTo(sc * 0.09, -sc * 0.03); ctx.lineTo(-sc * 0.09, -sc * 0.03); ctx.lineTo(-sc * 0.07, -sc * 0.15); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = shade(col, -0.6); ctx.lineWidth = Math.max(1, sc * 0.012); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-sc * 0.06, -sc * (0.27 - i * 0.05)); ctx.quadraticCurveTo(0, -sc * (0.24 - i * 0.05), sc * 0.06, -sc * (0.27 - i * 0.05)); ctx.stroke(); }
        for (const sx of [-1, 1]) { ctx.fillStyle = shade(col, -0.5); ctx.beginPath(); ctx.moveTo(sx * sc * 0.08, -sc * 0.34); ctx.lineTo(sx * sc * 0.2, -sc * 0.44); ctx.lineTo(sx * sc * 0.13, -sc * 0.3); ctx.fill(); }
        // 팔: 긴 갈퀴
        const reach = atk * sc * 0.1;
        limb2(ctx, -sc * 0.1, -sc * 0.31, -sc * 0.2, -sc * 0.18, -sc * 0.16 + sw * sc * 0.03, -sc * 0.04, sc * 0.04, shade(col, -0.3));
        limb2(ctx, sc * 0.1, -sc * 0.31, sc * 0.22 + reach, -sc * 0.26 - atk * sc * 0.08, sc * 0.32 + reach * 1.5, -sc * 0.2 - atk * sc * 0.12, sc * 0.04, shade(col, -0.1));
        ctx.strokeStyle = '#d8ffb0'; ctx.lineWidth = Math.max(1, sc * 0.014); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(sc * 0.32 + reach * 1.5, -sc * 0.2 - atk * sc * 0.12); ctx.lineTo(sc * 0.4 + reach * 1.5, -sc * 0.2 - atk * sc * 0.12 + i * sc * 0.035); ctx.stroke(); }
        // 머리
        blob(ctx, sc * 0.01, -sc * 0.43, sc * 0.065, sc * 0.075, shade(col, 0.15)); ctx.fillStyle = shade(col, -0.6); ctx.beginPath(); ctx.moveTo(-sc * 0.06, -sc * 0.45); ctx.quadraticCurveTo(-sc * 0.12, -sc * 0.3, -sc * 0.09, -sc * 0.22); ctx.quadraticCurveTo(-sc * 0.03, -sc * 0.36, -sc * 0.02, -sc * 0.47); ctx.fill();
        ctx.fillStyle = '#1a0a10'; ctx.fillRect(sc * 0.02, -sc * 0.39, sc * 0.04, sc * 0.012);
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const cg = ctx.createRadialGradient(0, -sc * 0.2, 0, 0, -sc * 0.2, sc * 0.08); cg.addColorStop(0, `rgba(220,255,160,${0.6 + pulse * 0.3})`); cg.addColorStop(1, 'rgba(80,220,40,0)'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, -sc * 0.2, sc * 0.08, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
        eyes(ctx, s, sc * 0.03, -sc * 0.44, sc * 0.022, '#b8ff60'); break;
      }
      case 'raider': { // 모래 약탈자: 구부정한 도마뱀 전사, 엄니, 팔 보호구, 낫칼
        limb2(ctx, -s * 0.05, s * 0.04, -s * 0.09 - sw * s * 0.06, s * 0.16, -s * 0.06 - sw * s * 0.08, s * 0.29, s * 0.06, dk); limb2(ctx, s * 0.05, s * 0.04, s * 0.09 + sw * s * 0.06, s * 0.16, s * 0.06 + sw * s * 0.08, s * 0.29, s * 0.06, shade(col, -0.35));
        limb(ctx, -s * 0.08, s * 0.02, -s * 0.28, s * 0.14 + sw * s * 0.03, s * 0.05, dk);
        ctx.save(); ctx.rotate(0.25); ctx.fillStyle = vgrad(ctx, -s * 0.26, s * 0.06, lt, dk); ctx.beginPath(); ctx.ellipse(0, -s * 0.1, s * 0.12, s * 0.16, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = shade(col, -0.45); ctx.lineWidth = Math.max(1, s * 0.01); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * (0.18 - i * 0.05)); ctx.lineTo(-s * 0.02, -s * (0.16 - i * 0.05)); ctx.stroke(); }
        poly(ctx, [-s * 0.11, -s * 0.02, s * 0.11, -s * 0.02, s * 0.08, s * 0.08, -s * 0.08, s * 0.08], '#5a3a24');
        blob(ctx, s * 0.06, -s * 0.28, s * 0.075, s * 0.065, col); poly(ctx, [s * 0.1, -s * 0.28, s * 0.2, -s * 0.25, s * 0.11, -s * 0.22], shade(col, -0.15)); ctx.fillStyle = '#f0e4c0'; poly(ctx, [s * 0.12, -s * 0.23, s * 0.13, -s * 0.18, s * 0.15, -s * 0.23], '#f0e4c0');
        ctx.restore();
        ctx.save(); ctx.translate(s * 0.08, -s * 0.12); ctx.rotate(-0.4 - sw * 0.2 + atk * 1.3); limb(ctx, 0, 0, s * 0.14, 0, s * 0.045, dk); ctx.fillStyle = '#7a5a34'; ctx.fillRect(s * 0.05, -s * 0.03, s * 0.06, s * 0.06); limb(ctx, s * 0.14, 0, s * 0.22, 0, s * 0.02, '#4a3020'); ctx.fillStyle = vgrad(ctx, -s * 0.12, s * 0.02, '#d8dce4', '#7a7e88'); ctx.beginPath(); ctx.moveTo(s * 0.2, 0); ctx.quadraticCurveTo(s * 0.3, -s * 0.14, s * 0.4, -s * 0.06); ctx.quadraticCurveTo(s * 0.32, -s * 0.06, s * 0.24, s * 0.02); ctx.fill(); ctx.restore();
        eyes(ctx, s, s * 0.1, -s * 0.27, 0, '#ffd040'); break;
      }
      case 'maggot': { // 모래 구더기: 마디진 거대 애벌레
        const seg = 6;
        for (let i = seg - 1; i >= 0; i--) { const x = -s * 0.26 + i * s * 0.09, y = s * 0.14 - Math.sin(ph * 0.6 + i * 0.9) * s * 0.03 - (i === seg - 1 ? s * 0.04 + atk * s * 0.05 : 0), r = s * (0.08 + Math.sin(i / (seg - 1) * Math.PI) * 0.05); blob(ctx, x, y, r * 1.05, r, i % 2 ? col : shade(col, -0.12)); ctx.strokeStyle = shade(col, -0.45); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, -1.2, 1.2); ctx.stroke(); }
        const hx = -s * 0.26 + (seg - 1) * s * 0.09, hy = s * 0.1 - atk * s * 0.05; ctx.fillStyle = '#3a1a10'; ctx.beginPath(); ctx.ellipse(hx + s * 0.07, hy, s * 0.03, s * 0.045 + atk * s * 0.02, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = Math.max(1, s * 0.015); for (const sy of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + s * 0.06, hy + sy * s * 0.03); ctx.quadraticCurveTo(hx + s * 0.13, hy + sy * s * 0.06, hx + s * 0.12, hy + sy * s * 0.01); ctx.stroke(); }
        eyes(ctx, s, hx + s * 0.03, hy - s * 0.04, s * 0.018, '#ff6020'); break;
      }
      case 'mummy': { // 미라: 붕대 감긴 몸, 앞으로 뻗은 팔
        const bnd = col;
        limb2(ctx, -s * 0.04, s * 0.03, -s * 0.06 - sw * s * 0.04, s * 0.16, -s * 0.06 - sw * s * 0.05, s * 0.29, s * 0.055, shade(bnd, -0.3)); limb2(ctx, s * 0.04, s * 0.03, s * 0.05 + sw * s * 0.04, s * 0.16, s * 0.05 + sw * s * 0.05, s * 0.29, s * 0.055, shade(bnd, -0.15));
        limb(ctx, -s * 0.06, -s * 0.18, s * 0.24 + atk * s * 0.05, -s * 0.2, s * 0.045, shade(bnd, -0.3));
        ctx.fillStyle = vgrad(ctx, -s * 0.26, s * 0.06, shade(bnd, 0.1), shade(bnd, -0.4)); ctx.beginPath(); ctx.moveTo(-s * 0.09, -s * 0.24); ctx.lineTo(s * 0.09, -s * 0.24); ctx.lineTo(s * 0.08, s * 0.05); ctx.lineTo(-s * 0.08, s * 0.05); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = shade(bnd, -0.45); ctx.lineWidth = Math.max(1, s * 0.01); for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.09, -s * 0.22 + i * s * 0.04); ctx.lineTo(s * 0.09, -s * 0.2 + i * s * 0.04 + (i % 2) * s * 0.01); ctx.stroke(); }
        ctx.strokeStyle = shade(bnd, 0.1); ctx.lineWidth = Math.max(1, s * 0.012); ctx.beginPath(); ctx.moveTo(-s * 0.06, s * 0.04); ctx.quadraticCurveTo(-s * 0.12 + Math.sin(t * 3) * s * 0.02, s * 0.12, -s * 0.1, s * 0.2); ctx.stroke();
        limb(ctx, s * 0.06, -s * 0.2, s * 0.3 + atk * s * 0.06, -s * 0.18 - sw * s * 0.02, s * 0.045, shade(bnd, -0.1));
        blob(ctx, s * 0.02, -s * 0.31, s * 0.07, s * 0.08, bnd); ctx.strokeStyle = shade(bnd, -0.45); ctx.lineWidth = Math.max(1, s * 0.01); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.05, -s * 0.36 + i * s * 0.03); ctx.lineTo(s * 0.09, -s * 0.34 + i * s * 0.03); ctx.stroke(); }
        ctx.fillStyle = '#0a0604'; ctx.fillRect(-s * 0.01, -s * 0.33, s * 0.08, s * 0.022);
        if (m.spId === 'gmummy' || m.col === '#d8b860') { ctx.fillStyle = '#c8a040'; poly(ctx, [-s * 0.05, -s * 0.37, s * 0.02, -s * 0.47, s * 0.09, -s * 0.37], '#c8a040'); ctx.fillStyle = '#3a6aa0'; ctx.fillRect(s * 0.0, -s * 0.42, s * 0.04, s * 0.03); }
        eyes(ctx, s, s * 0.035, -s * 0.32, s * 0.022, '#80ff60'); break;
      }
      case 'vulture': { // 독수리 악마: 인간형 몸통 + 큰 날개
        const f = Math.sin(t * 9) * s * 0.18; ctx.translate(0, -s * 0.34 + Math.sin(t * 4.5) * s * 0.03);
        for (const [side, c] of [[-1, shade(col, -0.35)], [1, col]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -s * 0.06); ctx.quadraticCurveTo(side * s * 0.22, -f - s * 0.2, side * s * 0.44, -f - s * 0.06); for (let i = 0; i < 5; i++) ctx.lineTo(side * s * (0.4 - i * 0.07), -f * (0.6 - i * 0.12) + s * 0.02 + (i % 2) * s * 0.05); ctx.lineTo(side * s * 0.04, s * 0.05); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = vgrad(ctx, -s * 0.14, s * 0.12, shade(col, 0.15), dk); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.07, s * 0.13, 0, 0, TAU); ctx.fill();
        limb(ctx, -s * 0.03, s * 0.1, -s * 0.05, s * 0.2, s * 0.025, '#c8a060'); limb(ctx, s * 0.03, s * 0.1, s * 0.06 + atk * s * 0.04, s * 0.2, s * 0.025, '#c8a060');
        ctx.fillStyle = '#e8d8c0'; ctx.beginPath(); ctx.ellipse(s * 0.01, -s * 0.12, s * 0.06, s * 0.03, 0, 0, TAU); ctx.fill();
        blob(ctx, s * 0.03, -s * 0.17, s * 0.045, s * 0.045, '#a06a5a'); poly(ctx, [s * 0.06, -s * 0.18, s * 0.13, -s * 0.15, s * 0.06, -s * 0.13], '#d8b860');
        eyes(ctx, s, s * 0.045, -s * 0.18, 0, '#ff3030');
        ctx.translate(0, s * 0.34); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, s * 0.27, s * 0.2, s * 0.05, 0, 0, TAU); ctx.fill(); break;
      }
      case 'beetle': { // 풍뎅이: 등딱지 + 뿔, 번개 스파크
        for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) limb2(ctx, -s * 0.08 + i * s * 0.08, s * 0.12, -s * 0.12 + i * s * 0.09 + Math.sin(ph + i + sd) * s * 0.03, s * 0.2, -s * 0.13 + i * s * 0.1 + Math.sin(ph + i + sd) * s * 0.04, s * 0.29, Math.max(1, s * 0.02), dk2);
        const g = ctx.createRadialGradient(-s * 0.04, -s * 0.02, 0, 0, s * 0.06, s * 0.24); g.addColorStop(0, shade(col, 0.5)); g.addColorStop(0.5, col); g.addColorStop(1, dk2); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(-s * 0.02, s * 0.06, s * 0.22, s * 0.15, 0, Math.PI, TAU); ctx.lineTo(s * 0.2, s * 0.12); ctx.lineTo(-s * 0.24, s * 0.12); ctx.fill();
        ctx.strokeStyle = shade(col, -0.6); ctx.lineWidth = Math.max(1, s * 0.012); ctx.beginPath(); ctx.moveTo(-s * 0.02, -s * 0.09); ctx.lineTo(-s * 0.02, s * 0.11); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(-s * 0.08, -s * 0.01, s * 0.06, s * 0.025, -0.3, 0, TAU); ctx.fill();
        blob(ctx, s * 0.22, s * 0.08, s * 0.06, s * 0.05, dk); ctx.strokeStyle = shade(col, 0.1); ctx.lineWidth = Math.max(1.5, s * 0.025); ctx.beginPath(); ctx.moveTo(s * 0.25, s * 0.05); ctx.quadraticCurveTo(s * 0.33, -s * 0.02, s * 0.3, -s * 0.12 - atk * s * 0.04); ctx.stroke();
        if (Math.sin(t * 13) > 0.6) { ctx.shadowBlur = 0; ctx.strokeStyle = '#fff4a0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.12); ctx.lineTo(s * 0.34, -s * 0.18); ctx.lineTo(s * 0.31, -s * 0.21); ctx.lineTo(s * 0.36, -s * 0.27); ctx.stroke(); }
        eyes(ctx, s, s * 0.25, s * 0.07, 0, '#ffe040'); break;
      }
      case 'leaper': { // 모래 도약자: 웅크린 도마뱀, 뛰어오름
        const hop = Math.max(0, Math.sin(ph * 0.5)) * s * 0.12; ctx.translate(0, -hop);
        limb2(ctx, -s * 0.06, s * 0.08, -s * 0.16, s * 0.04 + hop * 0.5, -s * 0.12, s * 0.28 + hop * 0.3, s * 0.05, dk); limb2(ctx, s * 0.02, s * 0.08, -s * 0.06, s * 0.05, -s * 0.02, s * 0.28 + hop * 0.3, s * 0.05, shade(col, -0.35));
        limb(ctx, -s * 0.12, s * 0.06, -s * 0.32, s * 0.14 - hop * 0.3, s * 0.035, dk);
        ctx.fillStyle = vgrad(ctx, -s * 0.12, s * 0.12, lt, dk); ctx.beginPath(); ctx.ellipse(0, s * 0.02, s * 0.14, s * 0.1, -0.35, 0, TAU); ctx.fill();
        ctx.strokeStyle = shade(col, -0.5); ctx.lineWidth = Math.max(1, s * 0.01); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.1 + i * s * 0.045, -s * 0.06 + i * s * 0.01); ctx.lineTo(-s * 0.12 + i * s * 0.045, -s * 0.1 + i * s * 0.01); ctx.stroke(); }
        limb2(ctx, s * 0.08, s * 0.0, s * 0.16, s * 0.08, s * 0.2 + atk * s * 0.05, s * 0.06, s * 0.035, dk);
        blob(ctx, s * 0.14, -s * 0.09, s * 0.07, s * 0.055, col); poly(ctx, [s * 0.18, -s * 0.1, s * 0.27, -s * 0.07, s * 0.18, -s * 0.05], shade(col, -0.1)); ctx.fillStyle = '#f0e4c0'; ctx.fillRect(s * 0.2, -s * 0.06, s * 0.01, s * 0.02); ctx.fillRect(s * 0.23, -s * 0.06, s * 0.01, s * 0.02);
        eyes(ctx, s, s * 0.17, -s * 0.11, 0, '#ffb020'); break;
      }
      case 'viper': { // 뱀 전사: 뱀 꼬리 + 인간형 상체, 언월도
        const wv = k2 => Math.sin(ph * 0.7 + k2) * s * 0.03;
        ctx.strokeStyle = vgrad(ctx, -s * 0.05, s * 0.3, col, dk); ctx.lineWidth = s * 0.11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -s * 0.02); ctx.quadraticCurveTo(-s * 0.06 + wv(0), s * 0.2, -s * 0.2, s * 0.25 + wv(1)); ctx.quadraticCurveTo(-s * 0.34, s * 0.28, -s * 0.38 + wv(2), s * 0.2); ctx.stroke();
        ctx.strokeStyle = shade(col, 0.35); ctx.lineWidth = Math.max(1, s * 0.012); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-s * 0.03 - i * s * 0.055, s * 0.06 + Math.min(i, 3) * s * 0.06, s * 0.04, 0.5, 2.6); ctx.stroke(); }
        ctx.fillStyle = vgrad(ctx, -s * 0.26, s * 0.0, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.09, -s * 0.24); ctx.lineTo(s * 0.09, -s * 0.24); ctx.lineTo(s * 0.06, s * 0.02); ctx.lineTo(-s * 0.06, s * 0.02); ctx.closePath(); ctx.fill();
        ctx.fillStyle = shade(col, 0.4); ctx.beginPath(); ctx.ellipse(s * 0.01, -s * 0.12, s * 0.04, s * 0.09, 0, 0, TAU); ctx.fill();
        limb2(ctx, -s * 0.08, -s * 0.22, -s * 0.14, -s * 0.1, -s * 0.1, -s * 0.02, s * 0.04, dk);
        ctx.fillStyle = vgrad(ctx, -s * 0.16, s * 0.04, '#8a7040', '#4a3a20'); ctx.beginPath(); ctx.ellipse(-s * 0.13, -s * 0.06, s * 0.06, s * 0.09, 0, 0, TAU); ctx.fill();
        blob(ctx, s * 0.04, -s * 0.31, s * 0.065, s * 0.06, col); poly(ctx, [s * 0.08, -s * 0.32, s * 0.15, -s * 0.29, s * 0.08, -s * 0.27], shade(col, -0.15));
        ctx.fillStyle = shade(col, -0.3); poly(ctx, [-s * 0.04, -s * 0.33, -s * 0.12, -s * 0.24, -s * 0.03, -s * 0.27], shade(col, -0.3)); poly(ctx, [s * 0.0, -s * 0.36, -s * 0.06, -s * 0.44, s * 0.04, -s * 0.37], shade(col, -0.3));
        ctx.strokeStyle = '#c03030'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(s * 0.14, -s * 0.29); ctx.lineTo(s * 0.19, -s * 0.29 + Math.sin(t * 20) * s * 0.01); ctx.stroke();
        ctx.save(); ctx.translate(s * 0.08, -s * 0.2); ctx.rotate(0.5 - atk * 1.4 + sw * 0.1); limb(ctx, 0, 0, s * 0.13, 0, s * 0.04, dk); ctx.fillStyle = vgrad(ctx, -s * 0.06, s * 0.02, '#e0e4ec', '#7a7e88'); ctx.beginPath(); ctx.moveTo(s * 0.13, -s * 0.015); ctx.quadraticCurveTo(s * 0.3, -s * 0.06, s * 0.4, -s * 0.0); ctx.lineTo(s * 0.13, s * 0.015); ctx.fill(); ctx.restore();
        eyes(ctx, s, s * 0.07, -s * 0.32, 0, '#ffe040'); break;
      }
      case 'duriel': { // 액트2 보스: 거대한 갑각 괴수 (거대 집게팔, 등껍질 가시)
        const sc = s * 0.98;
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const au = ctx.createRadialGradient(0, -sc * 0.1, 0, 0, -sc * 0.1, sc * 0.75); au.addColorStop(0, 'rgba(160,220,255,.12)'); au.addColorStop(1, 'rgba(120,200,255,0)'); ctx.fillStyle = au; ctx.beginPath(); ctx.arc(0, -sc * 0.1, sc * 0.75, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = Math.max(1, s * 0.04);
        for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) limb2(ctx, -sc * 0.15 + i * sc * 0.1, sc * 0.08, -sc * 0.22 + i * sc * 0.12 + Math.sin(ph + i * 1.3 + sd) * sc * 0.03, sc * 0.16, -sc * 0.2 + i * sc * 0.12 + Math.sin(ph + i * 1.3 + sd) * sc * 0.05, sc * 0.29, sc * 0.04, sd > 0 ? dk : dk2);
        ctx.fillStyle = vgrad(ctx, -sc * 0.45, sc * 0.12, lt, dk2); ctx.beginPath(); ctx.moveTo(-sc * 0.34, sc * 0.1); ctx.quadraticCurveTo(-sc * 0.38, -sc * 0.34, -sc * 0.02, -sc * 0.44); ctx.quadraticCurveTo(sc * 0.26, -sc * 0.42, sc * 0.26, -sc * 0.1); ctx.quadraticCurveTo(sc * 0.24, sc * 0.1, -sc * 0.34, sc * 0.1); ctx.fill();
        ctx.strokeStyle = shade(col, -0.65); ctx.lineWidth = Math.max(1, sc * 0.014); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-sc * 0.06, -sc * 0.06, sc * (0.12 + i * 0.065), Math.PI * 1.05, Math.PI * 1.75); ctx.stroke(); }
        ctx.fillStyle = shade(col, 0.35); for (let i = 0; i < 6; i++) { const a = Math.PI * (1.08 + i * 0.12), x = -sc * 0.06 + Math.cos(a) * sc * 0.4, y = -sc * 0.06 + Math.sin(a) * sc * 0.36; poly(ctx, [x - sc * 0.03, y + sc * 0.02, x + Math.cos(a) * sc * 0.12, y + Math.sin(a) * sc * 0.12, x + sc * 0.03, y], shade(col, 0.3)); }
        // 집게팔 (공격 시 내려찍기)
        const arm = (sd, c) => { ctx.save(); ctx.translate(sc * 0.14, -sc * 0.22 + sd * sc * 0.06); ctx.rotate(-0.5 + sd * 0.2 + atk * 1.1); limb(ctx, 0, 0, sc * 0.26, 0, sc * 0.08, c); ctx.fillStyle = shade(col, 0.15); ctx.beginPath(); ctx.moveTo(sc * 0.24, -sc * 0.05); ctx.quadraticCurveTo(sc * 0.46, -sc * 0.14, sc * 0.56, -sc * 0.02); ctx.lineTo(sc * 0.36, -sc * 0.0); ctx.lineTo(sc * 0.52, sc * 0.06); ctx.quadraticCurveTo(sc * 0.4, sc * 0.12, sc * 0.24, sc * 0.05); ctx.fill(); ctx.restore(); };
        arm(-1, dk); 
        blob(ctx, sc * 0.2, -sc * 0.28, sc * 0.11, sc * 0.09, shade(col, -0.1)); ctx.fillStyle = '#1a0a04'; ctx.beginPath(); ctx.ellipse(sc * 0.28, -sc * 0.24, sc * 0.045, sc * 0.03 + atk * sc * 0.02, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8dcc0'; for (let i = 0; i < 4; i++) poly(ctx, [sc * (0.25 + i * 0.018), -sc * 0.26, sc * (0.258 + i * 0.018), -sc * 0.22, sc * (0.266 + i * 0.018), -sc * 0.26], '#e8dcc0');
        arm(1, shade(col, -0.25));
        eyes(ctx, s, sc * 0.24, -sc * 0.32, sc * 0.03, '#8af0ff'); break;
      }
      case 'fetish': { // 페티시: 작은 부두 인형 악마, 큰 가면 머리
        limb2(ctx, -s * 0.03, s * 0.1, -s * 0.05 - sw * s * 0.05, s * 0.19, -s * 0.04 - sw * s * 0.06, s * 0.28, s * 0.035, dk); limb2(ctx, s * 0.03, s * 0.1, s * 0.05 + sw * s * 0.05, s * 0.19, s * 0.04 + sw * s * 0.06, s * 0.28, s * 0.035, shade(col, -0.35));
        blob(ctx, 0, s * 0.03, s * 0.07, s * 0.09, col); poly(ctx, [-s * 0.07, s * 0.06, s * 0.07, s * 0.06, s * 0.05, s * 0.14, -s * 0.05, s * 0.14], '#4a6a2a');
        ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = Math.max(1, s * 0.01); ctx.beginPath(); ctx.moveTo(-s * 0.05, -s * 0.03); ctx.lineTo(s * 0.05, s * 0.0); ctx.stroke();
        if (m.blow || (m.sp && m.sp.blow)) { limb(ctx, s * 0.04, -s * 0.12, s * 0.3, -s * 0.14 - atk * s * 0.01, Math.max(1.5, s * 0.02), '#8a6a3a'); }
        else { ctx.save(); ctx.translate(s * 0.05, -s * 0.02); ctx.rotate(-0.8 + atk * 1.4 - sw * 0.2); limb(ctx, 0, 0, s * 0.08, 0, s * 0.03, dk); ctx.fillStyle = vgrad(ctx, -s * 0.02, s * 0.02, '#e0e4ec', '#7a7e88'); poly(ctx, [s * 0.07, -s * 0.012, s * 0.24, 0, s * 0.07, s * 0.012], '#c8ccd4'); ctx.restore(); }
        ctx.fillStyle = vgrad(ctx, -s * 0.3, -s * 0.06, '#d8c090', '#8a6a3a'); ctx.beginPath(); ctx.ellipse(s * 0.02, -s * 0.15, s * 0.08, s * 0.11, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#c03020'; ctx.fillRect(-s * 0.04, -s * 0.2, s * 0.12, s * 0.015); ctx.fillStyle = '#1a0a04'; ctx.beginPath(); ctx.ellipse(s * 0.04, -s * 0.1, s * 0.035, s * 0.018, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#f0e8d0'; for (let i = 0; i < 4; i++) ctx.fillRect(s * (0.015 + i * 0.016), -s * 0.11, s * 0.006, s * 0.012);
        ctx.strokeStyle = '#3a5a2a'; ctx.lineWidth = Math.max(1, s * 0.015); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.02 + i * s * 0.02, -s * 0.25); ctx.lineTo(-s * 0.05 + i * s * 0.025, -s * 0.34 - (i % 2) * s * 0.03); ctx.stroke(); }
        eyes(ctx, s, s * 0.045, -s * 0.16, s * 0.022, '#ffe040'); break;
      }
      case 'bat': { // 흡혈 박쥐
        const f = Math.sin(t * 18) * s * 0.16; ctx.translate(0, -s * 0.36 + Math.sin(t * 5) * s * 0.04);
        for (const sd of [-1, 1]) { ctx.fillStyle = sd > 0 ? col : shade(col, -0.3); ctx.beginPath(); ctx.moveTo(0, -s * 0.02); ctx.lineTo(sd * s * 0.12, -f - s * 0.08); ctx.lineTo(sd * s * 0.3, -f * 0.8 - s * 0.04); ctx.quadraticCurveTo(sd * s * 0.26, -f * 0.4 + s * 0.02, sd * s * 0.22, -f * 0.3 + s * 0.06); ctx.quadraticCurveTo(sd * s * 0.16, -f * 0.2 + s * 0.0, sd * s * 0.12, s * 0.05); ctx.quadraticCurveTo(sd * s * 0.06, s * 0.01, 0, s * 0.04); ctx.fill(); }
        blob(ctx, 0, s * 0.01, s * 0.05, s * 0.06, shade(col, 0.15)); poly(ctx, [-s * 0.03, -s * 0.03, -s * 0.04, -s * 0.09, -s * 0.01, -s * 0.04], shade(col, 0.1)); poly(ctx, [s * 0.03, -s * 0.03, s * 0.04, -s * 0.09, s * 0.01, -s * 0.04], shade(col, 0.1));
        ctx.fillStyle = '#f0e8d8'; ctx.fillRect(-s * 0.012, s * 0.035, s * 0.006, s * 0.015); ctx.fillRect(s * 0.006, s * 0.035, s * 0.006, s * 0.015);
        eyes(ctx, s, 0, -s * 0.0, s * 0.018, '#ff2030');
        ctx.translate(0, s * 0.36); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, s * 0.27, s * 0.14, s * 0.035, 0, 0, TAU); ctx.fill(); break;
      }
      case 'hulk': { // 가시 헐크: 덩굴·가시 덮인 거대 수인
        limb2(ctx, -s * 0.1, s * 0.05, -s * 0.13 - sw * s * 0.04, s * 0.17, -s * 0.12 - sw * s * 0.06, s * 0.29, s * 0.1, dk); limb2(ctx, s * 0.1, s * 0.05, s * 0.13 + sw * s * 0.04, s * 0.17, s * 0.12 + sw * s * 0.06, s * 0.29, s * 0.1, shade(col, -0.4));
        limb2(ctx, -s * 0.2, -s * 0.24, -s * 0.3, -s * 0.06, -s * 0.28 + sw * s * 0.03, s * 0.12, s * 0.1, shade(col, -0.35));
        ctx.fillStyle = vgrad(ctx, -s * 0.44, s * 0.1, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.24, -s * 0.2); ctx.quadraticCurveTo(-s * 0.1, -s * 0.46, s * 0.14, -s * 0.38); ctx.quadraticCurveTo(s * 0.26, -s * 0.22, s * 0.2, s * 0.0); ctx.quadraticCurveTo(s * 0.1, s * 0.1, -s * 0.16, s * 0.08); ctx.quadraticCurveTo(-s * 0.28, -s * 0.04, -s * 0.24, -s * 0.2); ctx.fill();
        ctx.fillStyle = '#d8d0a8'; for (let i = 0; i < 12; i++) { const a = -2.9 + i * 0.24, x = Math.cos(a) * s * 0.22, y = -s * 0.16 + Math.sin(a) * s * 0.24; poly(ctx, [x - s * 0.015, y, x + Math.cos(a) * s * 0.07, y + Math.sin(a) * s * 0.07, x + s * 0.015, y + s * 0.01], '#d8d0a8'); }
        ctx.strokeStyle = '#2a4a1a'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.12); ctx.quadraticCurveTo(0, -s * 0.02, s * 0.16, -s * 0.18); ctx.moveTo(-s * 0.14, s * 0.02); ctx.quadraticCurveTo(s * 0.02, -s * 0.1, s * 0.12, s * 0.02); ctx.stroke();
        limb2(ctx, s * 0.16, -s * 0.26, s * 0.32 + atk * s * 0.06, -s * 0.1 - atk * s * 0.12, s * 0.3 + atk * s * 0.08, s * 0.12 - atk * s * 0.18, s * 0.1, shade(col, -0.15));
        blob(ctx, s * 0.12, -s * 0.36, s * 0.08, s * 0.07, shade(col, -0.1)); ctx.fillStyle = '#1a0a04'; ctx.fillRect(s * 0.14, -s * 0.32, s * 0.06, s * 0.02 + atk * s * 0.02);
        eyes(ctx, s, s * 0.14, -s * 0.38, s * 0.028, '#ffb020'); break;
      }
      case 'frog': { // 늪지 악마: 두꺼비형, 독 침 뱉기
        limb2(ctx, -s * 0.12, s * 0.12, -s * 0.24, s * 0.06, -s * 0.2, s * 0.28, s * 0.06, dk); limb2(ctx, s * 0.04, s * 0.14, -s * 0.06, s * 0.1, s * 0.02 + sw * s * 0.03, s * 0.28, s * 0.06, shade(col, -0.35));
        ctx.fillStyle = vgrad(ctx, -s * 0.2, s * 0.2, lt, dk); ctx.beginPath(); ctx.ellipse(-s * 0.02, s * 0.05, s * 0.2, s * 0.15, -0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = shade(col, 0.45); ctx.beginPath(); ctx.ellipse(s * 0.04, s * 0.1, s * 0.11, s * 0.07 + atk * s * 0.02, -0.1, 0, TAU); ctx.fill();
        ctx.fillStyle = shade(col, -0.5); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-s * 0.12 + i * s * 0.04, -s * 0.04 + Math.sin(i * 2) * s * 0.03, s * 0.015, 0, TAU); ctx.fill(); }
        blob(ctx, s * 0.14, -s * 0.07, s * 0.09, s * 0.07, col); ctx.fillStyle = '#1a0a08'; ctx.beginPath(); ctx.moveTo(s * 0.12, -s * 0.03); ctx.quadraticCurveTo(s * 0.2, -s * 0.0 + atk * s * 0.04, s * 0.24, -s * 0.05); ctx.stroke(); ctx.fillRect(s * 0.12, -s * 0.045, s * 0.12, s * 0.01 + atk * s * 0.03);
        blob(ctx, s * 0.12, -s * 0.13, s * 0.03, s * 0.03, shade(col, 0.2)); blob(ctx, s * 0.19, -s * 0.12, s * 0.03, s * 0.03, shade(col, 0.2));
        if (atk > 0.5) { ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(140,230,80,.8)'; ctx.beginPath(); ctx.arc(s * 0.3, -s * 0.05, s * 0.025, 0, TAU); ctx.fill(); }
        eyes(ctx, s, s * 0.155, -s * 0.135, s * 0.035, '#f0ff60'); break;
      }
      case 'zealot': { // 자카룸 광신자 / 피의 군주: 로브 + 철퇴, 두건
        const red = m.col === '#8a1a2a' || col === '#8a1a2a';
        limb2(ctx, -s * 0.04, s * 0.04, -s * 0.05 - sw * s * 0.05, s * 0.17, -s * 0.05 - sw * s * 0.07, s * 0.29, s * 0.05, '#3a3024'); limb2(ctx, s * 0.04, s * 0.04, s * 0.05 + sw * s * 0.05, s * 0.17, s * 0.05 + sw * s * 0.07, s * 0.29, s * 0.05, '#4a3e2e');
        ctx.fillStyle = vgrad(ctx, -s * 0.36, s * 0.2, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.04, -s * 0.36); ctx.quadraticCurveTo(-s * 0.13, -s * 0.3, -s * 0.12, -s * 0.18); ctx.lineTo(-s * 0.15, s * 0.18); ctx.quadraticCurveTo(0, s * 0.14, s * 0.13, s * 0.18); ctx.lineTo(s * 0.11, -s * 0.18); ctx.quadraticCurveTo(s * 0.11, -s * 0.32, s * 0.02, -s * 0.36); ctx.fill();
        ctx.fillStyle = red ? '#d8b860' : '#8a2a2a'; ctx.fillRect(-s * 0.02, -s * 0.22, s * 0.04, s * 0.38); ctx.fillRect(-s * 0.09, -s * 0.08, s * 0.18, s * 0.025);
        ctx.fillStyle = '#c8a888'; ctx.beginPath(); ctx.ellipse(s * 0.025, -s * 0.28, s * 0.045, s * 0.05, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(s * 0.025, -s * 0.3, s * 0.05, s * 0.03, 0, Math.PI, TAU); ctx.fill();
        ctx.save(); ctx.translate(s * 0.1, -s * 0.16); ctx.rotate(-1.0 + atk * 1.5 + sw * 0.1); limb(ctx, 0, 0, s * 0.12, 0, s * 0.04, dk); limb(ctx, s * 0.1, 0, s * 0.28, 0, Math.max(1.5, s * 0.02), '#5a4028'); blob(ctx, s * 0.3, 0, s * 0.05, s * 0.05, '#a8a8b4'); ctx.fillStyle = '#7a7a84'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; poly(ctx, [s * 0.3 + Math.cos(a) * s * 0.04, Math.sin(a) * s * 0.04, s * 0.3 + Math.cos(a) * s * 0.075, Math.sin(a) * s * 0.075, s * 0.3 + Math.cos(a + 0.4) * s * 0.04, Math.sin(a + 0.4) * s * 0.04], '#7a7a84'); } ctx.restore();
        if (red) { ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(-s * 0.1, -s * 0.05, 0, -s * 0.1, -s * 0.05, s * 0.08); g.addColorStop(0, 'rgba(255,200,120,.9)'); g.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.05, s * 0.08, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        eyes(ctx, s, s * 0.03, -s * 0.28, s * 0.016, red ? '#ff6020' : '#e0d080'); break;
      }
      case 'meph': { // 액트3 보스: 공중에 뜬 증오의 군주 (해골 얼굴 가면, 촉수 하반신, 번개 오라)
        const sc = s * 0.98, fl = Math.sin(t * 2) * sc * 0.04; ctx.translate(0, -sc * 0.08 + fl);
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const au = ctx.createRadialGradient(0, -sc * 0.2, 0, 0, -sc * 0.2, sc * 0.7); au.addColorStop(0, 'rgba(190,160,255,.18)'); au.addColorStop(1, 'rgba(120,80,255,0)'); ctx.fillStyle = au; ctx.beginPath(); ctx.arc(0, -sc * 0.2, sc * 0.7, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = Math.max(1, s * 0.04);
        for (let i = 0; i < 7; i++) { const x0 = -sc * 0.12 + i * sc * 0.04, wv = Math.sin(t * 3 + i) * sc * 0.05; ctx.strokeStyle = i % 2 ? dk : dk2; ctx.lineWidth = sc * (0.05 - i * 0.003); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, -sc * 0.04); ctx.quadraticCurveTo(x0 + wv, sc * 0.12, x0 - sc * 0.05 + wv * 1.5, sc * 0.26); ctx.stroke(); }
        ctx.fillStyle = vgrad(ctx, -sc * 0.42, -sc * 0.0, lt, dk2); ctx.beginPath(); ctx.moveTo(-sc * 0.14, -sc * 0.36); ctx.quadraticCurveTo(0, -sc * 0.42, sc * 0.14, -sc * 0.36); ctx.lineTo(sc * 0.1, -sc * 0.02); ctx.lineTo(-sc * 0.1, -sc * 0.02); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = shade(col, -0.7); ctx.lineWidth = Math.max(1, sc * 0.012); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-sc * 0.08, -sc * (0.3 - i * 0.065)); ctx.quadraticCurveTo(0, -sc * (0.26 - i * 0.065), sc * 0.08, -sc * (0.3 - i * 0.065)); ctx.stroke(); }
        for (const sd of [-1, 1]) { ctx.fillStyle = shade(col, 0.1); ctx.beginPath(); ctx.ellipse(sd * sc * 0.15, -sc * 0.35, sc * 0.08, sc * 0.05, sd * 0.4, 0, TAU); ctx.fill(); poly(ctx, [sd * sc * 0.16, -sc * 0.38, sd * sc * 0.26, -sc * 0.5, sd * sc * 0.2, -sc * 0.36], shade(col, 0.25)); }
        limb2(ctx, -sc * 0.15, -sc * 0.33, -sc * 0.26, -sc * 0.2, -sc * 0.2, -sc * 0.06, sc * 0.045, dk);
        limb2(ctx, sc * 0.15, -sc * 0.33, sc * 0.28 + atk * sc * 0.04, -sc * 0.38 - atk * sc * 0.06, sc * 0.36 + atk * sc * 0.06, -sc * 0.5 - atk * sc * 0.08, sc * 0.045, shade(col, -0.2));
        ctx.shadowBlur = 0; const hx = sc * 0.37 + atk * sc * 0.06, hy = -sc * 0.53 - atk * sc * 0.08; ctx.globalCompositeOperation = 'lighter'; const lg = ctx.createRadialGradient(hx, hy, 0, hx, hy, sc * 0.12); lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.3, 'rgba(200,170,255,.9)'); lg.addColorStop(1, 'rgba(120,80,255,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(hx, hy, sc * 0.12, 0, TAU); ctx.fill();
        if (Math.sin(t * 11) > 0.3) { ctx.strokeStyle = '#e8dcff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx, hy); let x = hx, y = hy; for (let i = 0; i < 4; i++) { x += sc * (0.05 + Math.random() * 0.04); y += (Math.random() - 0.5) * sc * 0.1; ctx.lineTo(x, y); } ctx.stroke(); }
        ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = Math.max(1, s * 0.04);
        ctx.fillStyle = vgrad(ctx, -sc * 0.56, -sc * 0.38, '#e8e0d0', '#9a9080'); ctx.beginPath(); ctx.ellipse(sc * 0.01, -sc * 0.46, sc * 0.075, sc * 0.085, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#100810'; ctx.beginPath(); ctx.ellipse(-sc * 0.02, -sc * 0.47, sc * 0.02, sc * 0.024, 0, 0, TAU); ctx.ellipse(sc * 0.035, -sc * 0.47, sc * 0.02, sc * 0.024, 0, 0, TAU); ctx.fill(); ctx.fillRect(-sc * 0.03, -sc * 0.42, sc * 0.07, sc * 0.012);
        ctx.fillStyle = shade(col, -0.4); for (let i = 0; i < 5; i++) poly(ctx, [-sc * 0.06 + i * sc * 0.03, -sc * 0.52, -sc * 0.075 + i * sc * 0.035, -sc * 0.62 - (i % 2) * sc * 0.04, -sc * 0.04 + i * sc * 0.03, -sc * 0.53], shade(col, -0.4));
        eyes(ctx, s, sc * 0.008, -sc * 0.47, sc * 0.027, '#d0b0ff'); break;
      }
      case 'dknight': { // 파멸·망각의 기사: 녹슨 판금 언데드 기사
        const caster = m.sp && m.sp.ranged;
        limb2(ctx, -s * 0.045, s * 0.03, -s * 0.06 - sw * s * 0.05, s * 0.16, -s * 0.06 - sw * s * 0.07, s * 0.29, s * 0.06, dk2); limb2(ctx, s * 0.045, s * 0.03, s * 0.06 + sw * s * 0.05, s * 0.16, s * 0.06 + sw * s * 0.07, s * 0.29, s * 0.06, dk);
        if (caster) { ctx.fillStyle = vgrad(ctx, -s * 0.2, s * 0.2, shade(col, -0.1), dk2); ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.05); ctx.lineTo(-s * 0.14, s * 0.2); ctx.lineTo(s * 0.12, s * 0.2); ctx.lineTo(s * 0.09, -s * 0.05); ctx.fill(); }
        ctx.fillStyle = vgrad(ctx, -s * 0.26, s * 0.04, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.11, -s * 0.24); ctx.lineTo(s * 0.11, -s * 0.24); ctx.lineTo(s * 0.09, s * 0.04); ctx.lineTo(-s * 0.09, s * 0.04); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(120,60,30,.6)'; ctx.lineWidth = Math.max(1, s * 0.012); ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * 0.12); ctx.lineTo(s * 0.08, -s * 0.1); ctx.moveTo(0, -s * 0.24); ctx.lineTo(0, s * 0.04); ctx.stroke();
        for (const sx of [-1, 1]) { blob(ctx, sx * s * 0.12, -s * 0.22, s * 0.055, s * 0.04, shade(col, 0.1)); poly(ctx, [sx * s * 0.12, -s * 0.25, sx * s * 0.16, -s * 0.33, sx * s * 0.15, -s * 0.23], shade(col, 0.2)); }
        ctx.fillStyle = vgrad(ctx, -s * 0.4, -s * 0.24, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.06, -s * 0.24); ctx.lineTo(-s * 0.065, -s * 0.34); ctx.quadraticCurveTo(0, -s * 0.42, s * 0.07, -s * 0.34); ctx.lineTo(s * 0.065, -s * 0.24); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#100a0a'; ctx.fillRect(-s * 0.02, -s * 0.33, s * 0.08, s * 0.018);
        poly(ctx, [-s * 0.04, -s * 0.38, -s * 0.09, -s * 0.47, -s * 0.02, -s * 0.4], shade(col, 0.15)); poly(ctx, [s * 0.05, -s * 0.38, s * 0.1, -s * 0.47, s * 0.03, -s * 0.4], shade(col, 0.15));
        if (caster) { limb2(ctx, s * 0.1, -s * 0.2, s * 0.2, -s * 0.24, s * 0.26 + atk * s * 0.04, -s * 0.3, s * 0.04, dk); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(s * 0.28, -s * 0.31, 0, s * 0.28, -s * 0.31, s * 0.09); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(200,120,255,.9)'); g.addColorStop(1, 'rgba(120,40,200,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s * 0.28, -s * 0.31, s * 0.09, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        else { ctx.save(); ctx.translate(s * 0.11, -s * 0.18); ctx.rotate(0.9 - atk * 1.7 + sw * 0.1); limb(ctx, 0, 0, s * 0.12, 0, s * 0.045, dk); ctx.fillStyle = '#5a3a2a'; ctx.fillRect(s * 0.11, -s * 0.04, s * 0.02, s * 0.08); ctx.fillStyle = vgrad(ctx, -s * 0.03, s * 0.03, '#b8a898', '#5a4a40'); ctx.beginPath(); ctx.moveTo(s * 0.13, -s * 0.02); ctx.lineTo(s * 0.44, -s * 0.012); ctx.lineTo(s * 0.47, 0); ctx.lineTo(s * 0.44, s * 0.012); ctx.lineTo(s * 0.13, s * 0.02); ctx.fill(); ctx.restore(); }
        eyes(ctx, s, s * 0.02, -s * 0.325, s * 0.02, caster ? '#d080ff' : '#ff4020'); break;
      }
      case 'vlord': { // 독의 군주: 박쥐 날개 거대 악마
        for (const sd of [-1, 1]) { ctx.fillStyle = sd < 0 ? dk2 : dk; ctx.beginPath(); ctx.moveTo(-s * 0.02, -s * 0.3); ctx.lineTo(sd * s * 0.34 - s * 0.06, -s * 0.52 + Math.sin(t * 2 + sd) * s * 0.03); ctx.lineTo(sd * s * 0.3 - s * 0.06, -s * 0.3); ctx.lineTo(sd * s * 0.24 - s * 0.06, -s * 0.36); ctx.lineTo(sd * s * 0.18 - s * 0.04, -s * 0.2); ctx.closePath(); ctx.fill(); }
        limb2(ctx, -s * 0.07, s * 0.02, -s * 0.12 - sw * s * 0.04, s * 0.14, -s * 0.08 - sw * s * 0.06, s * 0.29, s * 0.08, dk2); limb2(ctx, s * 0.07, s * 0.02, s * 0.12 + sw * s * 0.04, s * 0.14, s * 0.08 + sw * s * 0.06, s * 0.29, s * 0.08, dk);
        limb(ctx, -s * 0.06, -s * 0.0, -s * 0.3, s * 0.2 + Math.sin(t * 3) * s * 0.03, s * 0.04, dk);
        ctx.fillStyle = vgrad(ctx, -s * 0.38, s * 0.06, lt, dk); ctx.beginPath(); ctx.moveTo(-s * 0.15, -s * 0.32); ctx.quadraticCurveTo(0, -s * 0.38, s * 0.15, -s * 0.32); ctx.lineTo(s * 0.11, s * 0.04); ctx.lineTo(-s * 0.11, s * 0.04); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = shade(col, -0.6); ctx.lineWidth = Math.max(1, s * 0.012); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * (0.24 - i * 0.06)); ctx.quadraticCurveTo(0, -s * (0.2 - i * 0.06), s * 0.08, -s * (0.24 - i * 0.06)); ctx.stroke(); }
        limb2(ctx, s * 0.13, -s * 0.3, s * 0.26 + atk * s * 0.06, -s * 0.18 - atk * s * 0.08, s * 0.3 + atk * s * 0.1, -s * 0.02 - atk * s * 0.16, s * 0.06, shade(col, -0.1));
        ctx.strokeStyle = '#e8e0c8'; ctx.lineWidth = Math.max(1, s * 0.014); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(s * 0.3 + atk * s * 0.1, -s * 0.02 - atk * s * 0.16); ctx.lineTo(s * 0.36 + atk * s * 0.1 + i * s * 0.02, s * 0.03 - atk * s * 0.16); ctx.stroke(); }
        blob(ctx, s * 0.04, -s * 0.42, s * 0.075, s * 0.07, shade(col, 0.05)); ctx.fillStyle = '#e8d8b0'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 0.04 + sx * s * 0.04, -s * 0.47); ctx.quadraticCurveTo(s * 0.04 + sx * s * 0.12, -s * 0.52, s * 0.04 + sx * s * 0.1, -s * 0.6); ctx.quadraticCurveTo(s * 0.04 + sx * s * 0.08, -s * 0.52, s * 0.04 + sx * s * 0.02, -s * 0.49); ctx.fill(); }
        ctx.fillStyle = '#1a0606'; ctx.fillRect(s * 0.05, -s * 0.39, s * 0.06, s * 0.015 + atk * s * 0.02);
        eyes(ctx, s, s * 0.06, -s * 0.43, s * 0.025, '#ffd030'); break;
      }
      case 'spitter': { // 시체 토하는 자: 부풀어오른 썩은 몸
        limb2(ctx, -s * 0.05, s * 0.08, -s * 0.07 - sw * s * 0.04, s * 0.18, -s * 0.06 - sw * s * 0.05, s * 0.29, s * 0.055, dk); limb2(ctx, s * 0.05, s * 0.08, s * 0.07 + sw * s * 0.04, s * 0.18, s * 0.06 + sw * s * 0.05, s * 0.29, s * 0.055, shade(col, -0.35));
        blob(ctx, 0, -s * 0.04, s * 0.17, s * 0.16, col); ctx.fillStyle = shade(col, -0.35); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-s * 0.1 + i * s * 0.05, -s * 0.04 + Math.sin(i * 1.7) * s * 0.07, s * 0.02, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#5a7a2a'; ctx.beginPath(); ctx.ellipse(s * 0.02, s * 0.02, s * 0.06, s * 0.04, 0, 0, TAU); ctx.fill();
        blob(ctx, s * 0.1, -s * 0.22, s * 0.07, s * 0.065, shade(col, 0.05)); ctx.fillStyle = '#1a0a04'; ctx.beginPath(); ctx.ellipse(s * 0.15, -s * 0.18, s * 0.03, s * 0.02 + atk * s * 0.025, 0, 0, TAU); ctx.fill();
        if (atk > 0.4) { ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(150,220,70,.85)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(s * (0.2 + i * 0.05), -s * (0.18 - i * 0.01), s * (0.02 - i * 0.004), 0, TAU); ctx.fill(); } }
        eyes(ctx, s, s * 0.11, -s * 0.24, s * 0.02, '#e0ff60'); break;
      }
      case 'siege': { // 공성 야수: 등에 망루 진 거대 짐승
        limb2(ctx, -s * 0.16, s * 0.04, -s * 0.2 - sw * s * 0.03, s * 0.16, -s * 0.18 - sw * s * 0.05, s * 0.29, s * 0.11, dk2); limb2(ctx, s * 0.14, s * 0.04, s * 0.18 + sw * s * 0.03, s * 0.16, s * 0.16 + sw * s * 0.05, s * 0.29, s * 0.11, dk);
        ctx.fillStyle = vgrad(ctx, -s * 0.36, s * 0.1, lt, dk); ctx.beginPath(); ctx.ellipse(-s * 0.02, -s * 0.12, s * 0.3, s * 0.22, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = shade(col, 0.3); ctx.lineWidth = Math.max(1, s * 0.01); for (let i = 0; i < 12; i++) { const a = -2.8 + i * 0.22; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.27 - s * 0.02, -s * 0.12 + Math.sin(a) * s * 0.2); ctx.lineTo(Math.cos(a) * s * 0.32 - s * 0.02, -s * 0.15 + Math.sin(a) * s * 0.23); ctx.stroke(); }
        ctx.fillStyle = '#5a4028'; ctx.fillRect(-s * 0.18, -s * 0.46, s * 0.26, s * 0.14); ctx.fillStyle = '#3a2818'; for (let i = 0; i < 4; i++) ctx.fillRect(-s * 0.18 + i * s * 0.075, -s * 0.5, s * 0.04, s * 0.05); ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = Math.max(1, s * 0.012); ctx.strokeRect(-s * 0.18, -s * 0.46, s * 0.26, s * 0.14);
        blob(ctx, -s * 0.05, -s * 0.52, s * 0.03, s * 0.035, '#a8784a'); limb(ctx, -s * 0.03, -s * 0.52, s * 0.1, -s * 0.58, Math.max(1, s * 0.012), '#8a6a3a');
        blob(ctx, s * 0.27, -s * 0.16, s * 0.09, s * 0.08, shade(col, -0.1)); ctx.fillStyle = '#e8dcc0'; for (const sy of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 0.32, -s * 0.13 + sy * s * 0.02); ctx.quadraticCurveTo(s * 0.42, -s * 0.12 + sy * s * 0.06 - atk * s * 0.05, s * 0.4, -s * 0.2 + sy * s * 0.02); ctx.lineTo(s * 0.34, -s * 0.14); ctx.fill(); }
        eyes(ctx, s, s * 0.3, -s * 0.19, s * 0.025, '#ff6020'); break;
      }
      case 'diablo': { // 액트4 보스: 공포의 군주 (붉은 갑각, 등뼈 가시, 화염)
        const sc = s * 0.98;
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const au = ctx.createRadialGradient(0, -sc * 0.2, 0, 0, -sc * 0.2, sc * 0.75); au.addColorStop(0, 'rgba(255,90,30,.2)'); au.addColorStop(1, 'rgba(255,40,0,0)'); ctx.fillStyle = au; ctx.beginPath(); ctx.arc(0, -sc * 0.2, sc * 0.75, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = Math.max(1, s * 0.04);
        limb(ctx, -sc * 0.06, -sc * 0.04, -sc * 0.36, sc * 0.18 + Math.sin(t * 2) * sc * 0.03, sc * 0.05, dk2);
        limb2(ctx, -sc * 0.08, sc * 0.0, -sc * 0.14 - sw * sc * 0.04, sc * 0.14, -sc * 0.1 - sw * sc * 0.06, sc * 0.3, sc * 0.08, dk2); limb2(ctx, sc * 0.08, sc * 0.0, sc * 0.14 + sw * sc * 0.04, sc * 0.14, sc * 0.1 + sw * sc * 0.06, sc * 0.3, sc * 0.08, dk);
        ctx.fillStyle = vgrad(ctx, -sc * 0.46, sc * 0.04, lt, dk2); ctx.beginPath(); ctx.moveTo(-sc * 0.17, -sc * 0.38); ctx.quadraticCurveTo(0, -sc * 0.46, sc * 0.17, -sc * 0.38); ctx.lineTo(sc * 0.12, sc * 0.02); ctx.lineTo(-sc * 0.12, sc * 0.02); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8d8b0'; for (let i = 0; i < 7; i++) poly(ctx, [-sc * 0.17 + i * 0.0 - sc * 0.0, -sc * (0.36 - i * 0.055), -sc * (0.27 + (i % 2) * 0.04), -sc * (0.42 - i * 0.055), -sc * 0.14, -sc * (0.33 - i * 0.055)], '#d8c8a0');
        ctx.strokeStyle = shade(col, -0.65); ctx.lineWidth = Math.max(1, sc * 0.014); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-sc * 0.1, -sc * (0.3 - i * 0.07)); ctx.quadraticCurveTo(0, -sc * (0.26 - i * 0.07), sc * 0.1, -sc * (0.3 - i * 0.07)); ctx.stroke(); }
        limb2(ctx, -sc * 0.15, -sc * 0.36, -sc * 0.26, -sc * 0.22, -sc * 0.2, -sc * 0.06, sc * 0.065, dk);
        limb2(ctx, sc * 0.15, -sc * 0.36, sc * 0.3 + atk * sc * 0.06, -sc * 0.3 - atk * sc * 0.06, sc * 0.38 + atk * sc * 0.08, -sc * 0.14 - atk * sc * 0.14, sc * 0.065, shade(col, -0.15));
        ctx.strokeStyle = '#f0e0c0'; ctx.lineWidth = Math.max(1, sc * 0.016); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(sc * 0.38 + atk * sc * 0.08, -sc * 0.14 - atk * sc * 0.14); ctx.lineTo(sc * 0.44 + atk * sc * 0.08 + i * sc * 0.025, -sc * 0.08 - atk * sc * 0.14); ctx.stroke(); }
        blob(ctx, sc * 0.05, -sc * 0.5, sc * 0.085, sc * 0.075, shade(col, 0.1)); ctx.fillStyle = '#e8d8b0'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sc * 0.05 + sx * sc * 0.05, -sc * 0.55); ctx.quadraticCurveTo(sc * 0.05 + sx * sc * 0.18, -sc * 0.62, sc * 0.05 + sx * sc * 0.14, -sc * 0.74); ctx.quadraticCurveTo(sc * 0.05 + sx * sc * 0.12, -sc * 0.62, sc * 0.05 + sx * sc * 0.02, -sc * 0.57); ctx.fill(); }
        ctx.fillStyle = '#1a0404'; ctx.fillRect(sc * 0.06, -sc * 0.46, sc * 0.08, sc * 0.02 + atk * sc * 0.02); ctx.fillStyle = '#f0e4c8'; for (let i = 0; i < 4; i++) poly(ctx, [sc * (0.065 + i * 0.018), -sc * 0.46, sc * (0.072 + i * 0.018), -sc * 0.43, sc * (0.08 + i * 0.018), -sc * 0.46], '#f0e4c8');
        if (atk > 0.3) { ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(sc * 0.2, -sc * 0.45, 0, sc * 0.2, -sc * 0.45, sc * 0.16); g.addColorStop(0, 'rgba(255,240,180,.9)'); g.addColorStop(0.4, 'rgba(255,100,20,.7)'); g.addColorStop(1, 'rgba(255,40,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sc * 0.2, -sc * 0.45, sc * 0.16, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        eyes(ctx, s, sc * 0.07, -sc * 0.51, sc * 0.03, '#ffe040'); break;
      }
      case 'baal': { // 액트5 보스: 파괴의 군주 (촉수 하반신, 뿔 왕관, 냉기 오라)
        const sc = s * 0.98, fl = Math.sin(t * 1.8) * sc * 0.02; ctx.translate(0, fl);
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const au = ctx.createRadialGradient(0, -sc * 0.2, 0, 0, -sc * 0.2, sc * 0.75); au.addColorStop(0, 'rgba(160,210,255,.16)'); au.addColorStop(1, 'rgba(100,160,255,0)'); ctx.fillStyle = au; ctx.beginPath(); ctx.arc(0, -sc * 0.2, sc * 0.75, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = Math.max(1, s * 0.04);
        for (let i = 0; i < 8; i++) { const x0 = -sc * 0.14 + i * sc * 0.04, wv = Math.sin(t * 2.5 + i * 0.9) * sc * 0.06; ctx.strokeStyle = i % 2 ? dk : dk2; ctx.lineWidth = sc * 0.05; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, -sc * 0.02); ctx.quadraticCurveTo(x0 + wv - sc * 0.08, sc * 0.14, x0 - sc * 0.12 + wv * 1.6, sc * 0.28); ctx.stroke(); }
        ctx.fillStyle = vgrad(ctx, -sc * 0.44, sc * 0.02, lt, dk2); ctx.beginPath(); ctx.moveTo(-sc * 0.15, -sc * 0.38); ctx.quadraticCurveTo(0, -sc * 0.44, sc * 0.15, -sc * 0.38); ctx.lineTo(sc * 0.12, 0); ctx.lineTo(-sc * 0.12, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = shade(col, 0.3); ctx.beginPath(); ctx.ellipse(0, -sc * 0.2, sc * 0.06, sc * 0.08, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#100810'; ctx.beginPath(); ctx.ellipse(0, -sc * 0.2, sc * 0.03, sc * 0.05, 0, 0, TAU); ctx.fill();
        limb2(ctx, -sc * 0.15, -sc * 0.36, -sc * 0.28, -sc * 0.26, -sc * 0.26, -sc * 0.1, sc * 0.05, dk);
        limb2(ctx, sc * 0.15, -sc * 0.36, sc * 0.3 + atk * sc * 0.05, -sc * 0.42 - atk * sc * 0.06, sc * 0.38 + atk * sc * 0.06, -sc * 0.52 - atk * sc * 0.08, sc * 0.05, shade(col, -0.15));
        ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const hx = sc * 0.39 + atk * sc * 0.06, hy = -sc * 0.55 - atk * sc * 0.08, lg = ctx.createRadialGradient(hx, hy, 0, hx, hy, sc * 0.13); lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.3, 'rgba(170,220,255,.9)'); lg.addColorStop(1, 'rgba(80,160,255,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(hx, hy, sc * 0.13, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = Math.max(1, s * 0.04);
        blob(ctx, sc * 0.03, -sc * 0.5, sc * 0.075, sc * 0.08, shade(col, 0.15)); ctx.fillStyle = '#d8c8a0'; for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.32; poly(ctx, [sc * 0.03 + Math.cos(a) * sc * 0.06, -sc * 0.52 + Math.sin(a) * sc * 0.06, sc * 0.03 + Math.cos(a) * sc * (0.17 + (i % 2) * 0.05), -sc * 0.52 + Math.sin(a) * sc * (0.17 + (i % 2) * 0.05), sc * 0.03 + Math.cos(a + 0.18) * sc * 0.06, -sc * 0.52 + Math.sin(a + 0.18) * sc * 0.06], '#d8c8a0'); }
        ctx.fillStyle = '#100810'; ctx.fillRect(sc * 0.03, -sc * 0.45, sc * 0.06, sc * 0.014);
        eyes(ctx, s, sc * 0.04, -sc * 0.51, sc * 0.026, '#a8e8ff'); break;
      }
      default: blob(ctx, 0, 0, s * 0.18, s * 0.2, col);
    }
    ctx.shadowBlur = 0;
    if (o.hit) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,220,200,.2)'; ctx.beginPath(); ctx.ellipse(0, -s * 0.12, s * 0.22, s * 0.3, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore();
  };

  /* ---------- 영웅 스프라이트 (디아2 풍 · 직접 그린 실루엣) ---------- */
  const ELC = { fire: '#ff7a2a', cold: '#7ac8ff', lit: '#ffe46a', poi: '#8ae060', mag: '#d890ff', phys: '#e0d0b0', tri: '#ffb080', rand: '#e0c0ff' };
  // 직업별 외형: skin 피부, leg 바지, boot 장화, torso 상의, trim 장식, belt 허리띠, cape 망토, robe 로브 길이, pad 어깨, arm 팔(맨팔이면 피부)
  const LOOK = {
    sor: { skin: '#e0b898', leg: '#2a2438', boot: '#3a2a20', torso: '#4a3a6a', trim: '#c8a050', belt: '#6a4a28', robe: 0.16, arm: '#4a3a6a', hair: '#3a2418' },
    ama: { skin: '#c89070', leg: '#5a4028', boot: '#4a3020', torso: '#7a5a34', trim: '#c8a040', belt: '#4a3020', arm: 'skin', hair: '#d8b060', pad: '#8a6a3a' },
    nec: { skin: '#d8d4c8', leg: '#1e2420', boot: '#2a2a24', torso: '#2e3a30', trim: '#d8d0b8', belt: '#3a3a30', cape: '#1a2018', robe: 0.1, arm: '#2e3a30', pad: '#e0d8c0', bone: true },
    pal: { skin: '#d8a888', leg: '#6a6a78', boot: '#7a7a88', torso: '#a8acb8', trim: '#d8b860', belt: '#5a3a20', cape: '#7a1a1a', arm: '#9a9eaa', pad: '#c0c4d0', tabard: '#8a1a1a' },
    bar: { skin: '#c08868', leg: '#4a3826', boot: '#3a2a1a', torso: 'skin', trim: '#8a6a40', belt: '#3a2618', arm: 'skin', pad: '#7a6a50', fur: '#8a7458' },
    dru: { skin: '#c8987a', leg: '#3a4a2a', boot: '#3a2a1a', torso: '#5a4a30', trim: '#8aa050', belt: '#4a3a20', arm: 'skin', fur: '#6a5a40', pad: '#7a6a48' },
    asn: { skin: '#b88868', leg: '#24202a', boot: '#1e1a20', torso: '#2e2a38', trim: '#8a6ab0', belt: '#3a2a3a', arm: '#2e2a38', hair: '#1a1418', mask: true },
    war: { skin: '#c8a090', leg: '#2a1820', boot: '#1e1418', torso: '#4a1a2a', trim: '#c0405a', belt: '#2a1418', cape: '#2a0e18', robe: 0.18, arm: '#4a1a2a', hood: true },
    merc: { skin: '#d0a080', leg: '#3a2a24', boot: '#3a2a1a', torso: '#7a2a2a', trim: '#c8a060', belt: '#4a3020', arm: '#6a2424', hood: '#8a2a2a', cape: '#5a1a1a' },
    iw: { skin: '#c89878', leg: '#2a3a5a', boot: '#3a3020', torso: '#3a5a8a', trim: '#d8b860', belt: '#4a3020', arm: '#3a5a8a', pad: '#c8a050', helm: '#b0b0b8' },
    mbar: { skin: '#c08868', leg: '#4a3826', boot: '#3a2a1a', torso: '#7a7a84', trim: '#9a7a50', belt: '#3a2618', arm: 'skin', pad: '#8a8a94', fur: '#8a7458' }
  };
  // 빌드별 외형 (직업 기본 위에 색·장식·속성 입자)
  const BL = {
    fsor: { torso: '#7a2a1a', trim: '#ff8a3a', fx: 'fire', robe: 0.2 }, csor: { torso: '#2a4a7a', trim: '#9ad8ff', fx: 'cold', hair: '#c8d8e8', robe: 0.2 }, lsor: { torso: '#4a3a7a', trim: '#ffe14a', fx: 'lit' },
    bama: { torso: '#5a5a2a', pad: '#7a6a3a', cape: '#2a4a24', mot: 'shoot' }, jama: { torso: '#7a4a2a', trim: '#ffe14a', fx: 'lit', mot: 'throw' }, vama: { torso: '#8a8a94', pad: '#c0c4d0', trim: '#d8d8e8', cape: '#3a4a6a', wpn: 'spear', mot: 'thrust' },
    snec: { cape: '#1a2a1a', torso: '#2a3428', fx: 'bone' }, bnec: { torso: '#3a3a30', trim: '#f0e8d0', fx: 'bone', cape: '#14140e', wpn: 'wand' }, cnec: { torso: '#3a1a3a', trim: '#c060ff', fx: 'mag', cape: '#1e0a1e', wpn: 'wand', robe: 0.16 },
    hpal: { tabard: '#1a3a8a', trim: '#e0d0ff', fx: 'mag', cape: '#1a2a6a', wpn: 'hammer', mot: 'cast' }, zpal: { tabard: '#8a1a1a', cape: '#6a1010' }, apal: { tabard: '#8a6a10', cape: '#5a4a10', aura: '#ffd060', wpn: 'scepter' },
    wbar: { fur: '#6a5a48', pad: '#8a8a94', wpn: 'gsword' }, cbar: { cape: '#5a1a10', aura: '#ff6040', fur: '#5a3a28' }, tbar: { fur: '#7a6a50', pad: '#6a5a40', trim: '#c8a060', wpn: 'taxe', mot: 'throw' },
    edru: { torso: '#5a3a20', fx: 'fire', fur: '#5a4a30' }, sdru: { fur: '#4a3a2a', torso: '#4a3a2a', trim: '#c08040', wpn: 'claws' }, udru: { torso: '#2a4a2a', trim: '#8ad060', fx: 'poi', wpn: 'vine', robe: 0.12 },
    tasn: { trim: '#ffd040', fx: 'lit', torso: '#2a2a30', mot: 'cast' }, masn: { trim: '#ff6040', fx: 'fire', torso: '#3a1e1e', mot: 'thrust' }, gasn: { torso: '#14141e', trim: '#6060a0', arm: '#14141e', fx: 'shadow', wpn: 'katar', mot: 'thrust' },
    dwar: { cape: '#5a0a0a', torso: '#3a0a10', fx: 'fire', eyes: '#ff4020' }, cwar: { cape: '#3a0a3a', torso: '#2a0a2a', fx: 'fire', eyes: '#ff60ff' }, ewar: { torso: '#1a2a3a', cape: '#0e1a2a', fx: 'mag', eyes: '#80c0ff', wpn: 'tome' }
  };
  const FXC = { fire: ['#ff8a3a', '#ffd060'], cold: ['#9ad8ff', '#ffffff'], lit: ['#ffe14a', '#ffffff'], poi: ['#8ae060', '#c8ff90'], mag: ['#c080ff', '#ffd0ff'], bone: ['#ece4d0', '#ffffff'], shadow: ['#6060a0', '#a0a0ff'] };
  const heroFx = (ctx, B, sc, time, id, dis) => { if (dis) return; const c = FXC[B.fx]; ctx.save(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter';
    if (B.aura) { const p = 0.5 + 0.5 * Math.sin(time * 3 + id); ctx.strokeStyle = hexA(B.aura, 0.35 + 0.25 * p); ctx.lineWidth = Math.max(1, sc * 0.012); ctx.beginPath(); ctx.ellipse(0, sc * 0.14, sc * (0.26 + 0.04 * p), sc * 0.075, 0, 0, TAU); ctx.stroke(); }
    if (c) for (let i = 0; i < 4; i++) { const a = time * (B.fx === 'lit' ? 3 : 1.6) + i * TAU / 4 + id, rx = sc * 0.16, x = Math.cos(a) * rx, y = -sc * 0.12 + Math.sin(a * 1.3) * sc * 0.1 - ((time * 0.6 + i * 0.25) % 1) * sc * (B.fx === 'fire' ? 0.12 : 0.03), r = sc * (0.012 + 0.006 * Math.sin(time * 5 + i));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, hexA(c[1], 0.9)); g.addColorStop(0.4, hexA(c[0], 0.6)); g.addColorStop(1, hexA(c[0], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, TAU); ctx.fill(); }
    ctx.restore();
    if (B.eyes) { ctx.save(); ctx.shadowColor = B.eyes; ctx.shadowBlur = sc * 0.04; ctx.fillStyle = B.eyes; ctx.fillRect(sc * 0.012, -sc * 0.312, sc * 0.016, sc * 0.008); ctx.fillRect(-sc * 0.028, -sc * 0.312, sc * 0.016, sc * 0.008); ctx.restore(); } };
  // 빌드 전용 무기 (손 위치 기준, +x 방향)
  const WPN = {
    spear: (ctx, sc, C) => { limb(ctx, -sc * 0.22, 0, sc * 0.36, 0, sc * 0.018, C('#7a5a34')); ctx.fillStyle = C('#d8dce4'); ctx.beginPath(); ctx.moveTo(sc * 0.36, -sc * 0.03); ctx.lineTo(sc * 0.47, 0); ctx.lineTo(sc * 0.36, sc * 0.03); ctx.lineTo(sc * 0.33, 0); ctx.fill(); ctx.fillStyle = C('#c8a040'); ctx.fillRect(sc * 0.31, -sc * 0.012, sc * 0.02, sc * 0.024); },
    hammer: (ctx, sc, C) => { limb(ctx, -sc * 0.04, 0, sc * 0.2, 0, sc * 0.02, C('#6a4a2a')); ctx.fillStyle = vgrad(ctx, -sc * 0.07, sc * 0.07, C('#e8ecf4'), C('#6a6e7a')); ctx.fillRect(sc * 0.17, -sc * 0.065, sc * 0.09, sc * 0.13); ctx.fillStyle = C('#d8b860'); ctx.fillRect(sc * 0.165, -sc * 0.07, sc * 0.1, sc * 0.016); ctx.fillRect(sc * 0.165, sc * 0.054, sc * 0.1, sc * 0.016); },
    scepter: (ctx, sc, C) => { limb(ctx, -sc * 0.03, 0, sc * 0.2, 0, sc * 0.018, C('#c8a040')); ctx.fillStyle = C('#d8b860'); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.lineTo(sc * 0.23 + Math.cos(a) * sc * 0.05, Math.sin(a) * sc * 0.05); } ctx.fill(); blob(ctx, sc * 0.23, 0, sc * 0.03, sc * 0.03, C('#fff0a0')); },
    gsword: (ctx, sc, C) => { limb(ctx, -sc * 0.05, 0, sc * 0.03, 0, sc * 0.02, C('#5a3a20')); ctx.fillStyle = C('#d8b860'); ctx.fillRect(sc * 0.025, -sc * 0.05, sc * 0.02, sc * 0.1); ctx.fillStyle = vgrad(ctx, -sc * 0.03, sc * 0.03, C('#f4f6fa'), C('#7a7e88')); ctx.beginPath(); ctx.moveTo(sc * 0.045, -sc * 0.026); ctx.lineTo(sc * 0.38, -sc * 0.016); ctx.lineTo(sc * 0.42, 0); ctx.lineTo(sc * 0.38, sc * 0.016); ctx.lineTo(sc * 0.045, sc * 0.026); ctx.fill(); },
    taxe: (ctx, sc, C) => { limb(ctx, -sc * 0.02, 0, sc * 0.13, 0, sc * 0.018, C('#6a4a2a')); ctx.fillStyle = C('#c8ccd4'); ctx.beginPath(); ctx.moveTo(sc * 0.1, -sc * 0.01); ctx.quadraticCurveTo(sc * 0.16, -sc * 0.09, sc * 0.2, -sc * 0.06); ctx.lineTo(sc * 0.16, sc * 0.01); ctx.fill(); },
    wand: (ctx, sc, C) => { limb(ctx, -sc * 0.02, 0, sc * 0.15, 0, sc * 0.014, C('#d8d0bc')); blob(ctx, sc * 0.17, 0, sc * 0.03, sc * 0.028, C('#ece4d0')); ctx.fillStyle = 'rgba(10,8,6,.85)'; ctx.fillRect(sc * 0.17, -sc * 0.012, sc * 0.008, sc * 0.008); ctx.fillRect(sc * 0.17, sc * 0.004, sc * 0.008, sc * 0.008); },
    claws: (ctx, sc, C) => { for (let i = -1; i <= 1; i++) limb(ctx, sc * 0.02, i * sc * 0.016, sc * 0.1, i * sc * 0.03, sc * 0.008, C('#e8e0c8')); },
    vine: (ctx, sc, C) => { limb(ctx, -sc * 0.02, sc * 0.12, sc * 0.04, -sc * 0.26, sc * 0.022, C('#4a3a1e')); ctx.strokeStyle = C('#5aa040'); ctx.lineWidth = Math.max(1, sc * 0.01); ctx.beginPath(); for (let k = 0; k < 8; k++) { const y = sc * 0.1 - k * sc * 0.045; ctx.lineTo(sc * 0.01 + Math.sin(k * 1.4) * sc * 0.025 + k * sc * 0.004, y); } ctx.stroke(); ctx.fillStyle = C('#7ad060'); for (const [x, y] of [[0.03, -0.12], [0.0, -0.2], [0.05, -0.25]]) { ctx.beginPath(); ctx.ellipse(sc * x, sc * y, sc * 0.02, sc * 0.01, 0.6, 0, TAU); ctx.fill(); } },
    katar: (ctx, sc, C) => { ctx.fillStyle = C('#3a3048'); ctx.fillRect(sc * 0.0, -sc * 0.03, sc * 0.04, sc * 0.06); ctx.fillStyle = vgrad(ctx, -sc * 0.025, sc * 0.025, C('#e0e0f0'), C('#6a6a80')); ctx.beginPath(); ctx.moveTo(sc * 0.04, -sc * 0.025); ctx.lineTo(sc * 0.2, 0); ctx.lineTo(sc * 0.04, sc * 0.025); ctx.fill(); },
    tome: (ctx, sc, C) => { ctx.fillStyle = C('#2a1a3a'); ctx.fillRect(sc * 0.0, -sc * 0.06, sc * 0.1, sc * 0.12); ctx.fillStyle = C('#e8dcc0'); ctx.fillRect(sc * 0.012, -sc * 0.05, sc * 0.076, sc * 0.1); ctx.strokeStyle = C('#80c0ff'); ctx.lineWidth = Math.max(1, sc * 0.008); ctx.beginPath(); ctx.arc(sc * 0.05, 0, sc * 0.025, 0, TAU); ctx.stroke(); }
  };
  const sc0 = s => s * 1.08;
  const drawHero = (ctx, t, ts, time) => {
    const X = t.x * ts, Y = t.y * ts, s = ts, h = t.hero, isM = t.isMerc;
    let cls = isM ? (t.mcls || 'merc') : h.cls; if (isM && cls === 'sor') cls = 'iw'; if (isM && cls === 'bar') cls = 'mbar';
    const BX = (!isM && BL[t.hid]) || {}, L = Object.assign({}, LOOK[cls] || LOOK.merc, BX), dis = t.disT > 0, cast = t.flash > 0;
    const el = (t.H && t.H.atk && t.H.atk.elem) || 'phys', acc = ELC[el] || '#e0d0b0';
    const C = c => (dis ? '#6a6a6a' : c === 'skin' ? L.skin : c);
    ctx.save(); ctx.translate(X, Y - (t.flash > 0 ? 0 : Math.sin(time * 2.2 + t.x * 3) * s * 0.012)); if (R.hq && !R.layered) { ctx.shadowColor = 'rgba(0,0,0,.95)'; ctx.shadowBlur = Math.max(2, s * 0.09); ctx.shadowOffsetY = s * 0.015; }
    // 그림자 + 발밑 원
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.ellipse(s * 0.02, s * 0.17, s * 0.3, s * 0.08, 0, 0, TAU); ctx.fill();
    if (cast) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, s * 0.15, 0, 0, s * 0.15, s * 0.34); g.addColorStop(0, hexA(acc, 0.55)); g.addColorStop(1, hexA(acc, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, s * 0.15, s * 0.34, s * 0.12, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    const br = Math.sin(time * 2.2 + t.id) * s * 0.008; ctx.translate(0, br);
    const isCast = t.flash > 0.13, sw = t.flash > 0 ? Math.sin(Math.min(1, (isCast ? t.flash / 0.3 : t.flash / 0.12)) * Math.PI) : 0;
    const meleeC = (t.H && t.H.melee) || cls === 'mbar', G = t.gear || {}, GC = D.GRADE_COL || [];
    ctx.translate(sw * sc0(s) * (meleeC ? 0.04 : -0.015), 0);
    if (!R.layered) { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = Math.max(1, s * 0.035); }
    const sc = s * 1.08; // 인물 크기
    // 망토 (뒤)
    if (L.cape) { const cg = ctx.createLinearGradient(0, -sc * 0.24, 0, sc * 0.14); cg.addColorStop(0, C(L.cape)); cg.addColorStop(1, shade(dis ? '#6a6a6a' : L.cape, -0.5)); ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-sc * 0.1, -sc * 0.22); ctx.quadraticCurveTo(-sc * 0.2, -sc * 0.02, -sc * 0.17 + Math.sin(time * 1.7 + t.id) * sc * 0.01, sc * 0.13); ctx.lineTo(sc * 0.02, sc * 0.12); ctx.lineTo(sc * 0.05, -sc * 0.22); ctx.closePath(); ctx.fill(); }
    // 뒷팔
    limb(ctx, -sc * 0.085, -sc * 0.19, -sc * 0.11, -sc * 0.05, sc * 0.045, C(L.arm)); blob(ctx, -sc * 0.11, -sc * 0.04, sc * 0.022, sc * 0.022, C(L.skin));
    // 다리·장화
    const step = Math.sin(time * 1.3 + t.id) * sc * 0.004;
    limb(ctx, -sc * 0.045, -sc * 0.02, -sc * 0.055, sc * 0.1, sc * 0.055, C(L.leg)); limb(ctx, sc * 0.045, -sc * 0.02, sc * 0.055 + step, sc * 0.1, sc * 0.055, C(L.leg));
    ctx.fillStyle = C(L.boot); ctx.fillRect(-sc * 0.085, sc * 0.075, sc * 0.065, sc * 0.06); ctx.fillRect(sc * 0.025 + step, sc * 0.075, sc * 0.07, sc * 0.06);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-sc * 0.085, sc * 0.125, sc * 0.18, sc * 0.012);
    // 로브 자락
    if (L.robe) { const rg = ctx.createLinearGradient(-sc * 0.12, 0, sc * 0.12, 0); rg.addColorStop(0, shade(dis ? '#6a6a6a' : L.torso, -0.45)); rg.addColorStop(0.5, C(L.torso)); rg.addColorStop(1, shade(dis ? '#6a6a6a' : L.torso, -0.35)); ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(-sc * 0.1, -sc * 0.04); ctx.lineTo(-sc * 0.13, -sc * 0.04 + L.robe * sc); ctx.quadraticCurveTo(0, sc * (L.robe - 0.02), sc * 0.13, -sc * 0.04 + L.robe * sc); ctx.lineTo(sc * 0.1, -sc * 0.04); ctx.fill(); ctx.strokeStyle = C(L.trim); ctx.lineWidth = Math.max(1, sc * 0.012); ctx.beginPath(); ctx.moveTo(-sc * 0.13, -sc * 0.04 + L.robe * sc); ctx.quadraticCurveTo(0, sc * (L.robe - 0.02), sc * 0.13, -sc * 0.04 + L.robe * sc); ctx.stroke(); }
    // 몸통
    const tc = C(L.torso === 'skin' ? L.skin : L.torso), tg = ctx.createLinearGradient(-sc * 0.1, 0, sc * 0.1, 0); tg.addColorStop(0, shade(dis ? '#6a6a6a' : (L.torso === 'skin' ? L.skin : L.torso), -0.45)); tg.addColorStop(0.45, tc); tg.addColorStop(1, shade(dis ? '#6a6a6a' : (L.torso === 'skin' ? L.skin : L.torso), -0.3));
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(-sc * 0.1, -sc * 0.22); ctx.lineTo(sc * 0.1, -sc * 0.22); ctx.lineTo(sc * 0.08, -sc * 0.02); ctx.lineTo(-sc * 0.08, -sc * 0.02); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1; ctx.stroke();
    if (L.torso === 'skin') { ctx.strokeStyle = 'rgba(80,40,20,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -sc * 0.19); ctx.lineTo(0, -sc * 0.05); ctx.moveTo(-sc * 0.06, -sc * 0.15); ctx.quadraticCurveTo(-sc * 0.02, -sc * 0.13, 0, -sc * 0.15); ctx.moveTo(sc * 0.06, -sc * 0.15); ctx.quadraticCurveTo(sc * 0.02, -sc * 0.13, 0, -sc * 0.15); ctx.stroke(); }
    if (L.tabard) { ctx.fillStyle = C(L.tabard); ctx.beginPath(); ctx.moveTo(-sc * 0.05, -sc * 0.2); ctx.lineTo(sc * 0.05, -sc * 0.2); ctx.lineTo(sc * 0.045, sc * 0.06); ctx.lineTo(0, sc * 0.09); ctx.lineTo(-sc * 0.045, sc * 0.06); ctx.fill(); ctx.strokeStyle = C(L.trim); ctx.lineWidth = Math.max(1, sc * 0.014); ctx.beginPath(); ctx.moveTo(0, -sc * 0.17); ctx.lineTo(0, -sc * 0.05); ctx.moveTo(-sc * 0.025, -sc * 0.13); ctx.lineTo(sc * 0.025, -sc * 0.13); ctx.stroke(); }
    if (L.bone) { ctx.strokeStyle = C('#d8d0b8'); ctx.lineWidth = Math.max(1, sc * 0.01); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-sc * 0.07, -sc * (0.17 - i * 0.045)); ctx.quadraticCurveTo(0, -sc * (0.15 - i * 0.045), sc * 0.07, -sc * (0.17 - i * 0.045)); ctx.stroke(); } }
    if (L.fur) { ctx.fillStyle = C(L.fur); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(-sc * 0.09 + i * sc * 0.036, -sc * 0.215, sc * 0.03, sc * 0.022, 0, 0, TAU); ctx.fill(); } }
    // 허리띠
    ctx.fillStyle = C(L.belt); ctx.fillRect(-sc * 0.085, -sc * 0.045, sc * 0.17, sc * 0.03); ctx.fillStyle = C(L.trim); ctx.fillRect(-sc * 0.015, -sc * 0.048, sc * 0.03, sc * 0.036);
    if (G.a && (G.a.rw || G.a.g || G.a.c)) { const ac = G.a.c || GC[G.a.g] || '#d8b45a'; ctx.strokeStyle = hexA(ac, 0.9); ctx.lineWidth = Math.max(1, sc * 0.014); ctx.beginPath(); ctx.moveTo(-sc * 0.1, -sc * 0.22); ctx.lineTo(sc * 0.1, -sc * 0.22); ctx.moveTo(-sc * 0.06, -sc * 0.2); ctx.lineTo(0, -sc * 0.12); ctx.lineTo(sc * 0.06, -sc * 0.2); ctx.stroke(); }
    // 어깨 보호대
    if (L.pad) { for (const sx of [-1, 1]) { blob(ctx, sx * sc * 0.1, -sc * 0.205, sc * 0.05, sc * 0.035, C(L.pad)); if (L.bone) { ctx.fillStyle = C('#ece4d0'); ctx.beginPath(); ctx.moveTo(sx * sc * 0.1, -sc * 0.24); ctx.lineTo(sx * sc * 0.13, -sc * 0.3); ctx.lineTo(sx * sc * 0.115, -sc * 0.23); ctx.fill(); } } }
    // 목·머리
    ctx.fillStyle = C(L.skin); ctx.fillRect(-sc * 0.02, -sc * 0.25, sc * 0.04, sc * 0.04);
    if (L.hair && !L.hood) { ctx.fillStyle = C(L.hair); ctx.beginPath(); ctx.ellipse(-sc * 0.015, -sc * 0.29, sc * 0.07, sc * (cls === 'sor' || cls === 'ama' ? 0.08 : 0.06), 0, 0, TAU); ctx.fill(); if (cls === 'sor') { ctx.beginPath(); ctx.moveTo(-sc * 0.07, -sc * 0.29); ctx.quadraticCurveTo(-sc * 0.09, -sc * 0.18, -sc * 0.05, -sc * 0.16); ctx.lineTo(-sc * 0.03, -sc * 0.27); ctx.fill(); } if (cls === 'ama') { limb(ctx, -sc * 0.06, -sc * 0.3, -sc * 0.11, -sc * 0.17, sc * 0.03, C(L.hair)); } }
    blob(ctx, 0, -sc * 0.3, sc * 0.058, sc * 0.066, C(L.skin));
    ctx.fillStyle = 'rgba(20,10,5,.75)'; ctx.fillRect(sc * 0.012, -sc * 0.31, sc * 0.014, sc * 0.008); ctx.fillRect(-sc * 0.026, -sc * 0.31, sc * 0.014, sc * 0.008);
    // 머리 장비
    const hg = c => C(c);
    if (cls === 'sor') { ctx.strokeStyle = hg('#d8b860'); ctx.lineWidth = Math.max(1, sc * 0.012); ctx.beginPath(); ctx.arc(0, -sc * 0.3, sc * 0.06, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(0, -sc * 0.36, sc * 0.012, 0, TAU); ctx.fill(); }
    if (cls === 'ama') { ctx.fillStyle = hg('#c8a040'); ctx.fillRect(-sc * 0.06, -sc * 0.35, sc * 0.12, sc * 0.016); }
    if (cls === 'nec') { ctx.fillStyle = hg('#1a201a'); ctx.beginPath(); ctx.arc(0, -sc * 0.31, sc * 0.068, Math.PI * 1.02, Math.PI * 1.98); ctx.fill(); ctx.fillStyle = hg('#e0d8c0'); ctx.beginPath(); ctx.moveTo(-sc * 0.04, -sc * 0.36); ctx.lineTo(0, -sc * 0.41); ctx.lineTo(sc * 0.04, -sc * 0.36); ctx.fill(); }
    if (cls === 'pal') { const g = ctx.createLinearGradient(-sc * 0.07, 0, sc * 0.07, 0); g.addColorStop(0, hg('#6a6e7a')); g.addColorStop(0.5, hg('#d8dce4')); g.addColorStop(1, hg('#7a7e8a')); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-sc * 0.065, -sc * 0.25); ctx.lineTo(-sc * 0.068, -sc * 0.33); ctx.quadraticCurveTo(0, -sc * 0.41, sc * 0.068, -sc * 0.33); ctx.lineTo(sc * 0.065, -sc * 0.25); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(-sc * 0.05, -sc * 0.315, sc * 0.1, sc * 0.014); ctx.fillRect(-sc * 0.006, -sc * 0.315, sc * 0.012, sc * 0.05); ctx.fillStyle = hg('#d8b860'); ctx.fillRect(-sc * 0.004, -sc * 0.4, sc * 0.008, sc * 0.03); }
    if (cls === 'bar' || cls === 'mbar') { const g = ctx.createLinearGradient(0, -sc * 0.38, 0, -sc * 0.28); g.addColorStop(0, hg('#c0c0c8')); g.addColorStop(1, hg('#5a5a64')); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -sc * 0.31, sc * 0.066, Math.PI, TAU); ctx.fill(); ctx.fillRect(-sc * 0.066, -sc * 0.315, sc * 0.132, sc * 0.016); ctx.fillStyle = hg('#e8dcc0'); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * sc * 0.055, -sc * 0.34); ctx.quadraticCurveTo(sx * sc * 0.13, -sc * 0.36, sx * sc * 0.12, -sc * 0.46); ctx.quadraticCurveTo(sx * sc * 0.1, -sc * 0.38, sx * sc * 0.045, -sc * 0.36); ctx.fill(); } }
    if (cls === 'dru') { ctx.fillStyle = hg('#6a5a40'); ctx.beginPath(); ctx.arc(0, -sc * 0.32, sc * 0.07, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.strokeStyle = hg('#b8a080'); ctx.lineWidth = Math.max(1, sc * 0.012); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * sc * 0.03, -sc * 0.37); ctx.lineTo(sx * sc * 0.07, -sc * 0.46); ctx.moveTo(sx * sc * 0.055, -sc * 0.42); ctx.lineTo(sx * sc * 0.1, -sc * 0.44); ctx.stroke(); } }
    if (cls === 'asn') { ctx.fillStyle = hg('#2a2430'); ctx.beginPath(); ctx.arc(0, -sc * 0.31, sc * 0.068, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.fillStyle = hg('#3a3444'); ctx.fillRect(-sc * 0.058, -sc * 0.3, sc * 0.116, sc * 0.04); ctx.fillStyle = '#c0a0ff'; ctx.fillRect(sc * 0.01, -sc * 0.315, sc * 0.02, sc * 0.008); ctx.fillRect(-sc * 0.03, -sc * 0.315, sc * 0.02, sc * 0.008); }
    if (L.hood) { const hc = typeof L.hood === 'string' ? L.hood : L.torso; ctx.fillStyle = C(hc); ctx.beginPath(); ctx.moveTo(-sc * 0.085, -sc * 0.22); ctx.quadraticCurveTo(-sc * 0.09, -sc * 0.4, 0, -sc * 0.4); ctx.quadraticCurveTo(sc * 0.09, -sc * 0.4, sc * 0.085, -sc * 0.22); ctx.lineTo(sc * 0.05, -sc * 0.24); ctx.quadraticCurveTo(sc * 0.05, -sc * 0.34, 0, -sc * 0.35); ctx.quadraticCurveTo(-sc * 0.05, -sc * 0.34, -sc * 0.05, -sc * 0.24); ctx.closePath(); ctx.fill(); if (cls === 'war') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.ellipse(0, -sc * 0.29, sc * 0.05, sc * 0.055, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff4060'; ctx.fillRect(-sc * 0.025, -sc * 0.305, sc * 0.016, sc * 0.008); ctx.fillRect(sc * 0.01, -sc * 0.305, sc * 0.016, sc * 0.008); } }
    if (L.helm) { ctx.fillStyle = C(L.helm); ctx.beginPath(); ctx.arc(0, -sc * 0.31, sc * 0.066, Math.PI, TAU); ctx.fill(); ctx.fillStyle = C(L.trim); ctx.fillRect(-sc * 0.07, -sc * 0.315, sc * 0.14, sc * 0.014); ctx.fillRect(-sc * 0.006, -sc * 0.38, sc * 0.012, sc * 0.07); }
    // 앞팔 + 무기 (조준 방향)
    ctx.save(); ctx.translate(sc * 0.085, -sc * 0.19); const aim = Math.max(-1.1, Math.min(1.1, t.face || 0));
    // 빌드별 동작: 휘두르기·찌르기·던지기·쏘기·주문
    const MOT = BX.mot || { ama: 'shoot', sor: 'cast', nec: 'cast', pal: 'swing', bar: 'swing', dru: 'cast', asn: 'thrust', war: 'cast', merc: 'shoot', iw: 'cast', mbar: 'swing' }[cls] || 'swing';
    let rot = aim * 0.85, push = 0, m2 = null; if (t.flash > 0) { const p = 1 - Math.min(1, t.flash / (isCast ? 0.3 : 0.12)), bb = Math.sin(p * Math.PI); m2 = isCast ? (MOT === 'swing' ? 'spin' : MOT === 'thrust' ? 'thrust' : MOT === 'throw' ? 'throw' : 'cast') : MOT;
      if (m2 === 'swing') rot += -1.3 + 2.4 * p; else if (m2 === 'spin') rot += p * TAU; else if (m2 === 'throw') rot += -2.0 + 2.8 * p; else if (m2 === 'thrust') push = bb * sc * 0.12; else if (m2 === 'shoot') push = -bb * sc * 0.05; else if (m2 === 'cast') rot += -1.1 * bb; }
    ctx.rotate(rot); if (push) ctx.translate(push, 0);
    const armC = C(L.arm); limb(ctx, 0, 0, sc * 0.12, sc * 0.03, sc * 0.045, armC); blob(ctx, sc * 0.13, sc * 0.03, sc * 0.024, sc * 0.024, C(L.skin));
    ctx.translate(sc * 0.13, sc * 0.03);
    const glow = (x, y, r, c) => { const sb = ctx.shadowBlur; ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(0.3, hexA(c, 0.9)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = sb; };
    if (BX.wpn && WPN[BX.wpn]) WPN[BX.wpn](ctx, sc, C);
    if (m2 === 'cast' && !dis) glow(sc * 0.13, 0, sc * 0.14, acc);
    if (!BX.wpn && (cls === 'sor' || cls === 'war')) { limb(ctx, -sc * 0.02, sc * 0.2, sc * 0.02, -sc * 0.26, sc * 0.022, C(cls === 'war' ? '#2a1418' : '#6a4a2a')); ctx.strokeStyle = C('#c8a050'); ctx.lineWidth = Math.max(1, sc * 0.01); ctx.beginPath(); ctx.arc(sc * 0.025, -sc * 0.29, sc * 0.03, 0, TAU); ctx.stroke(); glow(sc * 0.025, -sc * 0.29, sc * (cast ? 0.13 : 0.07), cls === 'war' ? '#ff3060' : acc); }
    if (!BX.wpn && (cls === 'ama' || cls === 'merc')) { if (t.hid === 'jama') { limb(ctx, -sc * 0.2, 0, sc * 0.32, 0, sc * 0.018, C('#8a6a40')); ctx.fillStyle = C('#d0d0d8'); ctx.beginPath(); ctx.moveTo(sc * 0.4, 0); ctx.lineTo(sc * 0.31, -sc * 0.025); ctx.lineTo(sc * 0.31, sc * 0.025); ctx.fill(); } else { ctx.strokeStyle = C('#7a5228'); ctx.lineWidth = Math.max(1.5, sc * 0.028); ctx.beginPath(); ctx.arc(-sc * 0.02, 0, sc * 0.24, -1.2, 1.2); ctx.stroke(); ctx.strokeStyle = 'rgba(240,230,210,.85)'; ctx.lineWidth = 0.8; const pull = cast ? -sc * 0.08 : -sc * 0.02; ctx.beginPath(); ctx.moveTo(-sc * 0.02 + Math.cos(-1.2) * sc * 0.24, Math.sin(-1.2) * sc * 0.24); ctx.lineTo(pull, 0); ctx.lineTo(-sc * 0.02 + Math.cos(1.2) * sc * 0.24, Math.sin(1.2) * sc * 0.24); ctx.stroke(); if (cast) glow(sc * 0.2, 0, sc * 0.06, acc); } }
    if (!BX.wpn && cls === 'nec') { limb(ctx, 0, 0, sc * 0.17, 0, sc * 0.018, C('#d8d0bc')); ctx.fillStyle = C('#ece4d0'); ctx.beginPath(); ctx.arc(sc * 0.19, 0, sc * 0.035, 0, TAU); ctx.fill(); ctx.fillStyle = '#111'; ctx.fillRect(sc * 0.175, -sc * 0.01, sc * 0.01, sc * 0.01); ctx.fillRect(sc * 0.195, -sc * 0.01, sc * 0.01, sc * 0.01); glow(sc * 0.19, 0, sc * (cast ? 0.12 : 0.06), el === 'poi' ? '#8ae060' : '#c090ff'); }
    if (!BX.wpn && cls === 'pal') { limb(ctx, 0, 0, sc * 0.26, -sc * 0.02, sc * 0.022, C('#b8bcc8')); ctx.fillStyle = C('#d8b860'); ctx.fillRect(-sc * 0.01, -sc * 0.04, sc * 0.02, sc * 0.08); if (t.hid === 'hpal') { ctx.fillStyle = C('#c8ccd8'); ctx.fillRect(sc * 0.22, -sc * 0.07, sc * 0.09, sc * 0.1); } if (cast) glow(sc * 0.2, -sc * 0.02, sc * 0.1, '#ffe8a0'); }
    if (!BX.wpn && (cls === 'bar' || cls === 'mbar')) { limb(ctx, 0, 0, sc * 0.24, 0, sc * 0.026, C('#5a3a20')); ctx.fillStyle = C('#c8c8d0'); ctx.beginPath(); ctx.moveTo(sc * 0.18, -sc * 0.01); ctx.quadraticCurveTo(sc * 0.25, -sc * 0.14, sc * 0.33, -sc * 0.09); ctx.lineTo(sc * 0.31, sc * 0.09); ctx.quadraticCurveTo(sc * 0.25, sc * 0.13, sc * 0.18, sc * 0.01); ctx.fill(); ctx.strokeStyle = '#444'; ctx.lineWidth = 1; ctx.stroke(); }
    if (!BX.wpn && cls === 'dru') { limb(ctx, -sc * 0.02, sc * 0.12, sc * 0.05, -sc * 0.24, sc * 0.024, C('#5a3a1e')); ctx.fillStyle = C('#6a8a3a'); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(sc * 0.05 + (i - 1) * sc * 0.025, -sc * 0.26, sc * 0.02, sc * 0.01, i - 1, 0, TAU); ctx.fill(); } glow(sc * 0.05, -sc * 0.25, sc * (cast ? 0.1 : 0.04), acc); }
    if (!BX.wpn && cls === 'asn') { for (let i = -1; i <= 1; i++) limb(ctx, sc * 0.02, i * sc * 0.018, sc * 0.2, i * sc * 0.03, Math.max(1, sc * 0.012), C('#d8d8e4')); if (cast) glow(sc * 0.16, 0, sc * 0.08, acc); }
    if (!BX.wpn && cls === 'iw') { limb(ctx, 0, 0, sc * 0.26, 0, sc * 0.02, C('#c8ccd8')); ctx.fillStyle = C('#d8b860'); ctx.fillRect(-sc * 0.01, -sc * 0.04, sc * 0.02, sc * 0.08); glow(sc * 0.28, 0, sc * (cast ? 0.12 : 0.06), acc); }
    if (G.w && (G.w.rw || G.w.g || G.w.c)) { const wc = G.w.c || GC[G.w.g] || '#d8b45a', p = 0.6 + 0.4 * Math.sin(time * 4 + t.id); const up = cls === 'sor' || cls === 'war' || cls === 'dru'; glow(up ? sc * 0.03 : sc * 0.2, up ? -sc * 0.2 : 0, sc * (0.07 + G.w.g * 0.015) * p, wc); }
    if (meleeC && t.flash > 0 && !isCast) { const sb = ctx.shadowBlur; ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(acc, 0.5 * sw); ctx.lineWidth = sc * 0.05; ctx.beginPath(); ctx.arc(0, 0, sc * 0.3, -0.9, 0.9); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = sb; }
    ctx.restore();
    // 장착 방패 (기본 방패 없는 직업)
    if (G.s && cls !== 'pal' && cls !== 'iw') { const sx = -sc * 0.11, sy = -sc * 0.1, sc2 = G.s.c || GC[G.s.g] || '#8a7040'; const g = ctx.createRadialGradient(sx - sc * 0.02, sy - sc * 0.02, 0, sx, sy, sc * 0.08); g.addColorStop(0, '#9a9aa8'); g.addColorStop(1, '#3a3a44'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, sc * 0.075, 0, TAU); ctx.fill(); ctx.strokeStyle = G.s.rw || G.s.g ? sc2 : '#8a7040'; ctx.lineWidth = Math.max(1, sc * 0.016); ctx.stroke(); ctx.fillStyle = '#c8b070'; ctx.beginPath(); ctx.arc(sx, sy, sc * 0.018, 0, TAU); ctx.fill(); }
    // 장착 투구 (기본 투구 없는 직업에 쇠 투구)
    if (G.h && ['sor', 'ama', 'asn', 'merc', 'dru'].includes(cls)) { const hc = G.h.c || (G.h.rw || G.h.g ? GC[G.h.g] : '#8a8e98'); const g = ctx.createLinearGradient(0, -sc * 0.39, 0, -sc * 0.29); g.addColorStop(0, '#c8ccd4'); g.addColorStop(1, '#5a5e68'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -sc * 0.315, sc * 0.066, Math.PI, TAU); ctx.fill(); ctx.fillStyle = hc; ctx.fillRect(-sc * 0.068, -sc * 0.32, sc * 0.136, sc * 0.014); }
    ctx.shadowBlur = 0;
    // 방패 (팔라·철의 늑대) — 몸 앞
    if (cls === 'pal' || cls === 'iw') { const sx = -sc * 0.1, sy = -sc * 0.11, g = ctx.createLinearGradient(sx - sc * 0.07, 0, sx + sc * 0.07, 0); g.addColorStop(0, C(cls === 'pal' ? '#6a1414' : '#2a4a7a')); g.addColorStop(1, C(cls === 'pal' ? '#b02a2a' : '#4a7ab8')); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - sc * 0.07, sy - sc * 0.08); ctx.lineTo(sx + sc * 0.07, sy - sc * 0.08); ctx.lineTo(sx + sc * 0.07, sy + sc * 0.03); ctx.quadraticCurveTo(sx, sy + sc * 0.13, sx - sc * 0.07, sy + sc * 0.03); ctx.closePath(); ctx.fill(); ctx.strokeStyle = C('#d8b860'); ctx.lineWidth = Math.max(1, sc * 0.014); ctx.stroke(); ctx.beginPath(); ctx.moveTo(sx, sy - sc * 0.06); ctx.lineTo(sx, sy + sc * 0.07); ctx.moveTo(sx - sc * 0.045, sy - sc * 0.02); ctx.lineTo(sx + sc * 0.045, sy - sc * 0.02); ctx.stroke(); }
    // 바바 쌍수 (뒷손 도끼)
    if (cls === 'bar' && t.hid !== 'tbar') { ctx.save(); ctx.translate(-sc * 0.11, -sc * 0.04); ctx.rotate(-0.6); limb(ctx, 0, 0, 0, -sc * 0.2, sc * 0.022, C('#5a3a20')); ctx.fillStyle = C('#a8a8b4'); ctx.beginPath(); ctx.moveTo(0, -sc * 0.15); ctx.quadraticCurveTo(-sc * 0.1, -sc * 0.2, -sc * 0.07, -sc * 0.27); ctx.lineTo(0, -sc * 0.22); ctx.fill(); ctx.restore(); }
    if (cls === 'asn') { for (let i = -1; i <= 1; i++) limb(ctx, -sc * 0.11, -sc * 0.04 + i * sc * 0.012, -sc * 0.2, -sc * 0.1 + i * sc * 0.02, Math.max(1, sc * 0.01), C('#c8c8d4')); }
    heroFx(ctx, BX, s * 1.08, time, t.id || 0, dis);
    { const gl = ['w', 'a', 'h', 's'].map(k => G[k]).filter(x => x && (x.uq || x.st || x.rw)); if (gl.length && !dis) { const c = gl[0].c, p = 0.5 + 0.5 * Math.sin(time * 2.5 + (t.id || 0)); ctx.save(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, -s * 0.1, 0, 0, -s * 0.1, s * 0.34); g.addColorStop(0, hexA(c, 0.12 + 0.06 * gl.length * p)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -s * 0.1, s * 0.34, 0, TAU); ctx.fill(); ctx.restore(); } }
    if (dis) { ctx.fillStyle = '#ffe14a'; ctx.font = `700 ${s * 0.2}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('✦', -s * 0.1, -s * 0.5); ctx.fillText('✦', s * 0.12, -s * 0.46); }
    if (t.slowT > 0) { ctx.strokeStyle = 'rgba(140,210,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -s * 0.1, s * 0.26, s * 0.4, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
    for (const tp of t.traps) { ctx.save(); ctx.translate(tp.x * ts, tp.y * ts); ctx.fillStyle = '#3a3040'; ctx.beginPath(); ctx.moveTo(0, -s * 0.12); ctx.lineTo(s * 0.08, s * 0.05); ctx.lineTo(-s * 0.08, s * 0.05); ctx.closePath(); ctx.fill(); ctx.fillStyle = tp.cd > 0.6 ? '#7050a0' : '#d0b0ff'; ctx.beginPath(); ctx.arc(0, -s * 0.03, s * 0.03, 0, TAU); ctx.fill(); ctx.restore(); }
  };

  // 스킬 버튼용 영웅 아이콘 (정지 프레임)
  R.heroIcon = (cv, t) => { try { const S = cv.clientWidth || 24, dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr); const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, S, S); const ts = S * 1.25, t2 = Object.assign({}, t, { x: 0.5 * S / ts, y: 0.7 * S / ts, flash: 0, disT: 0, slowT: 0, traps: [] }); const hq = R.hq; R.hq = false; drawHero(c, t2, ts, 0); R.hq = hq; } catch (e) {} };

  /* ---------- 소환수 ---------- */
  const SUM = { demon: ['goat', '#a03040'], skel: ['skeleton', '#d8e4d0'], mage: ['skelmage', '#b8d8ff'], golem: ['golemS', '#8a6a48'], valk: ['rogue', '#d8c070'], wolf: ['wolfS', '#8a9098'], bear: ['bearS', '#5a3e28'], shadow: ['rogue', '#3a2450'], decoy: ['rogue', '#c8a040'] };
  const drawSum = (ctx, u, ts, time) => {
    const X = u.x * ts, Y = u.y * ts, s = ts * 0.85;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(X, Y + s * 0.28, s * 0.25, s * 0.08, 0, 0, TAU); ctx.fill();
    if (u.type === 'wall') { for (let i = -1; i <= 1; i++) { const g = ctx.createLinearGradient(0, Y - s * 0.4, 0, Y + s * 0.2); g.addColorStop(0, '#f0e8d8'); g.addColorStop(1, '#8a8070'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X + i * s * 0.22 - s * 0.08, Y + s * 0.25); ctx.lineTo(X + i * s * 0.22, Y - s * 0.45 + Math.abs(i) * s * 0.12); ctx.lineTo(X + i * s * 0.22 + s * 0.08, Y + s * 0.25); ctx.fill(); } }
    else { const [k, c] = u.type === 'revived' ? [u.kind, u.col] : (SUM[u.type] || ['skeleton', '#ccc']); R.drawMonster(ctx, { kind: k, col: c, spd: 0.6, dir: 0 }, X, Y, s, time + (u.x * 3), { hit: u.hit > 0 }); if (u.type === 'revived' || u.type === 'shadow') { ctx.fillStyle = u.type === 'revived' ? 'rgba(120,255,120,.18)' : 'rgba(120,60,200,.2)'; ctx.beginPath(); ctx.ellipse(X, Y - s * 0.1, s * 0.25, s * 0.35, 0, 0, TAU); ctx.fill(); } }
    if (u.hp < u.maxhp) { ctx.fillStyle = '#000a'; ctx.fillRect(X - s * 0.25, Y - s * 0.52, s * 0.5, 4); ctx.fillStyle = '#6fbf5a'; ctx.fillRect(X - s * 0.25, Y - s * 0.52, s * 0.5 * Math.max(0, u.hp / u.maxhp), 4); }
  };

  /* ---------- 미사일 그리기 ---------- */
  const arrowShape = (ctx, x, y, a, s, shaft, glow) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1.4, 1.4);
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 10; }
    ctx.strokeStyle = shaft; ctx.lineWidth = Math.max(1.2, s * 0.025); ctx.beginPath(); ctx.moveTo(-s * 0.3, 0); ctx.lineTo(s * 0.12, 0); ctx.stroke();
    ctx.fillStyle = glow || '#c8c8d0'; ctx.beginPath(); ctx.moveTo(s * 0.2, 0); ctx.lineTo(s * 0.1, -s * 0.045); ctx.lineTo(s * 0.1, s * 0.045); ctx.fill();
    ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); ctx.moveTo(-s * 0.3, 0); ctx.lineTo(-s * 0.36, -s * 0.05); ctx.lineTo(-s * 0.24, 0); ctx.lineTo(-s * 0.36, s * 0.05); ctx.fill(); ctx.restore();
  };
  const orb = (ctx, x, y, r, c0, c1) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  const stepProj = (p, dt) => {
    p.t += dt; const f = Math.min(1, p.t / p.dur);
    const x = p.x0 + (p.x1 - p.x0) * f, y = p.y0 + (p.y1 - p.y0) * f; p.x = x; p.y = y; (p.tr = p.tr || []).push(x, y); if (p.tr.length > 16) p.tr.splice(0, 2); p.a = Math.atan2(p.y1 - p.y0, p.x1 - p.x0);
    const st = p.st;
    if (p.meteor) { if (Math.random() < 0.9) embers(x, y, 2, 0.08); if (Math.random() < 0.5) smoke(x, y, 1, 'rgba(50,30,20,.45)', 0.05); return f >= 1; }
    if (st === 'fire' || st === 'fireball' || st === 'firewave') embers(x, y, st === 'fireball' ? 3 : 2, st === 'firewave' ? 0.4 : 0.06);
    if (st === 'ice' || st === 'arrowCold' || st === 'frostcone') P({ x: x + rnd(-0.05, 0.05), y: y + rnd(-0.05, 0.05), life: 0.3, size: 0.05, col: '#c8ecff' }, true);
    if (st === 'orb' && Math.random() < 0.9) { const a = rnd(0, TAU); P({ type: 'shard', x, y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, rot: a, life: 0.3, size: 0.08, col: '#d8f4ff', drag: 1 }, true); }
    if (st === 'poison' || st === 'javelin') if (Math.random() < 0.6) P({ x, y, vy: 0.4, life: 0.4, size: 0.05, col: '#8be060' }, true);
    if (st === 'spirit' || st === 'arrowMagic' || st === 'magic') P({ x, y, life: 0.3, size: 0.06, col: '#e0a0ff' }, true);
    if (st === 'holy') P({ x, y, life: 0.3, size: 0.07, col: '#fff0a0' }, true);
    if (st === 'tornado') smoke(x, y, 1, 'rgba(160,150,130,.3)', 0.15);
    if (st === 'spark' && Math.random() < 0.6) P({ x: x + rnd(-0.1, 0.1), y: y + rnd(-0.1, 0.1), life: 0.12, size: 0.03, col: '#fff8c0' }, true);
    if (f >= 1) {
      if (st === 'fire' || st === 'fireball') { burst(x, y, st === 'fireball' ? 16 : 8, '#ffa030', 3, 0.3, 0.07, true); }
      else if (st === 'ice' || st === 'arrowCold') shards(x, y, 7, '#c8ecff', 3);
      else if (st === 'spark') burst(x, y, 6, '#fff0a0', 3, 0.15, 0.03, true);
      else if (st === 'poison') smoke(x, y, 3, 'rgba(110,200,70,.4)', 0.1);
      else if (st === 'teeth' || st === 'bone') burst(x, y, 4, '#e8e0d0', 2, 0.2, 0.04, false);
      else if (st === 'magic' || st === 'arrowMagic' || st === 'spirit') burst(x, y, 8, '#d090ff', 2.5, 0.25, 0.05, true);
      return true;
    }
    return false;
  };
  const drawProj = (ctx, p, ts) => {
    const X = p.x * ts, Y = p.y * ts, s = ts;
    if (p.meteor) {
      const f = Math.min(1, p.t / p.dur); ctx.fillStyle = `rgba(0,0,0,${0.15 + f * 0.35})`; ctx.beginPath(); ctx.ellipse(p.x1 * ts, p.y1 * ts, p.r * ts * (0.3 + f * 0.6), p.r * ts * (0.12 + f * 0.25), 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,40,.5)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(p.x1 * ts, p.y1 * ts, p.r * ts, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      return;
    }
    switch (p.st) {
      case 'arrow': arrowShape(ctx, X, Y, p.a, s, '#8a6a40'); break;
      case 'arrowCold': arrowShape(ctx, X, Y, p.a, s, '#a0c8e0', '#9fdcff'); break;
      case 'arrowFire': arrowShape(ctx, X, Y, p.a, s, '#a05020', '#ffa040'); break;
      case 'arrowMagic': arrowShape(ctx, X, Y, p.a, s, '#c080ff', '#e0a0ff'); break;
      case 'javelin': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.a); limb(ctx, -s * 0.35, 0, s * 0.2, 0, Math.max(1.5, s * 0.03), '#8a6a40'); ctx.fillStyle = p.e === 'poi' ? '#80e060' : '#d0d0d8'; ctx.beginPath(); ctx.moveTo(s * 0.32, 0); ctx.lineTo(s * 0.18, -s * 0.05); ctx.lineTo(s * 0.18, s * 0.05); ctx.fill(); ctx.restore(); break;
      case 'teeth': ctx.fillStyle = '#f0ead8'; for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(X - Math.cos(p.a) * i * s * 0.1, Y - Math.sin(p.a) * i * s * 0.1, s * 0.04, s * 0.025, p.a, 0, TAU); ctx.fill(); } break;
      case 'bone': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.a); ctx.shadowColor = '#e0d8ff'; ctx.shadowBlur = 8; ctx.fillStyle = '#f4eee0'; ctx.beginPath(); ctx.moveTo(s * 0.3, 0); ctx.lineTo(-s * 0.2, -s * 0.05); ctx.lineTo(-s * 0.3, 0); ctx.lineTo(-s * 0.2, s * 0.05); ctx.fill(); ctx.restore(); break;
      case 'blade': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.t * 30); ctx.strokeStyle = '#e0e0f0'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.12, -s * 0.05, s * 0.16, s * 0.04); ctx.stroke(); } ctx.restore(); break;
      case 'axe': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.t * 25); limb(ctx, -s * 0.12, 0, s * 0.12, 0, Math.max(1.5, s * 0.03), '#6a4a28'); ctx.fillStyle = '#c8c8d0'; ctx.beginPath(); ctx.arc(s * 0.12, 0, s * 0.08, -1.6, 1.6); ctx.fill(); ctx.restore(); break;
      case 'tornado': for (let i = 0; i < 6; i++) { ctx.strokeStyle = `rgba(200,190,170,${0.55 - i * 0.07})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(X, Y - i * s * 0.08, s * (0.08 + i * 0.04), s * (0.03 + i * 0.012), p.t * 20 + i, 0, TAU); ctx.stroke(); } break;
    }
  };
  const TRC = { fire: '255,150,40', fireball: '255,130,30', ice: '170,220,255', arrowCold: '150,210,255', arrowFire: '255,140,40', arrowMagic: '210,140,255', spark: '255,240,150', poison: '130,230,80', magic: '210,140,255', spirit: '220,160,255', holy: '255,240,160', orb: '190,235,255', bone: '240,235,220', teeth: '230,225,210', javelin: '130,230,80' };
  const drawProjGlow = (ctx, p, ts) => {
    const X = p.x * ts, Y = p.y * ts, s = ts;
    const tc = p.meteor ? '255,120,30' : TRC[p.st];
    if (tc && p.tr && p.tr.length > 3) { const n = p.tr.length / 2; for (let i = 1; i < n; i++) { const f = i / n; ctx.strokeStyle = `rgba(${tc},${f * 0.7})`; ctx.lineWidth = s * (p.meteor ? 0.3 : 0.12) * f + 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.tr[i * 2 - 2] * ts, p.tr[i * 2 - 1] * ts); ctx.lineTo(p.tr[i * 2] * ts, p.tr[i * 2 + 1] * ts); ctx.stroke(); } }
    if (p.meteor) { orb(ctx, X, Y, s * 0.32, 'rgba(255,180,60,.9)', 'rgba(255,60,0,0)'); ctx.fillStyle = '#4a2a1a'; ctx.beginPath(); ctx.arc(X, Y, s * 0.12, 0, TAU); ctx.fill(); return; }
    switch (p.st) {
      case 'fire': orb(ctx, X, Y, s * 0.24, 'rgba(255,200,80,.95)', 'rgba(255,60,0,0)'); break;
      case 'fireball': orb(ctx, X, Y, s * 0.38, 'rgba(255,190,70,.95)', 'rgba(255,50,0,0)'); break;
      case 'ice': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.a); ctx.fillStyle = 'rgba(210,240,255,.95)'; ctx.shadowColor = '#80c8ff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(s * 0.28, 0); ctx.lineTo(-s * 0.08, -s * 0.09); ctx.lineTo(-s * 0.24, 0); ctx.lineTo(-s * 0.08, s * 0.09); ctx.fill(); ctx.restore(); break;
      case 'orb': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.t * 12); orb(ctx, 0, 0, s * 0.2, 'rgba(200,240,255,.95)', 'rgba(80,160,255,0)'); ctx.strokeStyle = 'rgba(230,250,255,.9)'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.18, 0); ctx.stroke(); } ctx.restore(); break;
      case 'spark': ctx.strokeStyle = '#fff8c0'; ctx.lineWidth = 1.5; ctx.shadowColor = '#ffe14a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(X - s * 0.08, Y); for (let i = 0; i < 4; i++) ctx.lineTo(X - s * 0.08 + i * s * 0.05, Y + rnd(-s * 0.06, s * 0.06)); ctx.stroke(); ctx.shadowBlur = 0; orb(ctx, X, Y, s * 0.14, 'rgba(255,250,180,.9)', 'rgba(255,220,60,0)'); break;
      case 'poison': orb(ctx, X, Y, s * 0.22, 'rgba(150,240,90,.9)', 'rgba(60,180,30,0)'); break;
      case 'magic': case 'spirit': orb(ctx, X, Y, s * (p.st === 'spirit' ? 0.32 : 0.2), 'rgba(230,170,255,.95)', 'rgba(150,60,255,0)'); break;
      case 'holy': orb(ctx, X, Y, s * 0.3, 'rgba(255,245,170,.95)', 'rgba(255,200,60,0)'); break;
      case 'raven': ctx.fillStyle = '#101018'; ctx.beginPath(); ctx.ellipse(X, Y, s * 0.12, s * 0.04, p.a, 0, TAU); ctx.fill(); break;
      case 'frostcone': ctx.save(); ctx.translate(p.x0 * ts, p.y0 * ts); ctx.rotate(p.a); const L = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) * ts * Math.min(1, p.t / p.dur); const g = ctx.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(200,240,255,.7)'); g.addColorStop(1, 'rgba(120,200,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, -s * (p.w || 0.6)); ctx.lineTo(L, s * (p.w || 0.6)); ctx.fill(); ctx.restore(); break;
      case 'firewave': ctx.save(); ctx.translate(X, Y); ctx.rotate(p.a); for (let i = 0; i < 5; i++) orb(ctx, -i * s * 0.12, Math.sin(p.t * 30 + i) * s * 0.08, s * (0.2 - i * 0.025), 'rgba(255,190,60,.8)', 'rgba(255,60,0,0)'); ctx.restore(); break;
      case 'litline': R.lightning(p.x0, p.y0, p.x1, p.y1, '#ffe14a'); p.t = p.dur; break;
    }
  };

  /* ---------- 지면 효과 ---------- */
  const groundFx = (g, dt) => {
    const sk = g.sk, e = g.elem, n = g.rad * g.rad * 6 * dt * 10;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * g.rad, x = g.x + Math.cos(a) * r, y = g.y + Math.sin(a) * r;
      if (e === 'fire') P({ type: 'flame', x, y, vy: rnd(-1.6, -0.6), vx: rnd(-0.15, 0.15), life: rnd(0.3, 0.6), size: rnd(0.08, 0.16), col: '#ff8a20' }, true);
      else if (e === 'cold' && sk === 'bz') P({ type: 'shard', x: x - 0.6, y: y - 1.4, vx: 2.2, vy: 4.5, rot: 1.1, life: 0.32, size: 0.1, col: '#e0f6ff' }, true);
      else if (e === 'cold') P({ x, y, vy: -0.3, life: 0.5, size: 0.06, col: '#c8ecff' }, true);
      else if (e === 'poi') { if (Math.random() < 0.3) P({ type: 'smoke', x, y, vy: -0.2, vx: rnd(-0.1, 0.1), life: 1, size: rnd(0.2, 0.35), col: 'rgba(110,200,60,.22)' }); }
    }
  };

  /* ---------- 조명 ---------- */
  const lights = [];
  const L = (x, y, r, a) => lights.push(x, y, r, a === undefined ? 1 : a);


  /* ---------- 옆 시점 배경 + 성채 ---------- */
  /* ---------- 마을 (전투 탭 위 장면): 액트별 하늘·캠프파이어·상인·대장장이·치유사 ---------- */
  const TOWN = { camp: ['#0c1424', '#2a3048', '#1a2414', '#3a3a28'], desert: ['#2a1408', '#a0582a', '#6a4a24', '#b08850'], jungle: ['#08180e', '#24402a', '#14280e', '#2e4220'], hell: ['#1a0404', '#6a1408', '#2a0a06', '#4a1a10'], snow: ['#101a2a', '#5a6a88', '#9aa8b8', '#d8e0ea'] };
  R.drawTown = (ctx, W, H, theme, time) => {
    const P0 = TOWN[theme] || TOWN.camp, gy = H * 0.72;
    let g = ctx.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, P0[0]); g.addColorStop(1, P0[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,240,.7)'; for (let i = 0; i < 40; i++) { const x = (i * 97.3) % W, y = (i * 53.1) % (gy * 0.6); ctx.globalAlpha = 0.3 + 0.3 * Math.sin(time * 2 + i); ctx.fillRect(x, y, 1.4, 1.4); } ctx.globalAlpha = 1;
    ctx.fillStyle = shade(P0[2], -0.25); ctx.beginPath(); ctx.moveTo(0, gy); for (let x = 0; x <= W; x += W / 12) ctx.lineTo(x, gy - H * (0.18 + 0.12 * Math.abs(Math.sin(x * 0.013 + 1)))); ctx.lineTo(W, gy); ctx.fill();
    g = ctx.createLinearGradient(0, gy, 0, H); g.addColorStop(0, P0[3]); g.addColorStop(1, shade(P0[3], -0.5)); ctx.fillStyle = g; ctx.fillRect(0, gy, W, H - gy);
    // 천막·수레
    const tent = (x, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - H * 0.18, gy + 2); ctx.lineTo(x, gy - H * 0.26); ctx.lineTo(x + H * 0.18, gy + 2); ctx.fill(); ctx.fillStyle = shade(c, -0.45); ctx.beginPath(); ctx.moveTo(x - H * 0.04, gy + 2); ctx.lineTo(x, gy - H * 0.12); ctx.lineTo(x + H * 0.04, gy + 2); ctx.fill(); ctx.strokeStyle = shade(c, 0.3); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, gy - H * 0.26); ctx.lineTo(x, gy - H * 0.32); ctx.stroke(); };
    tent(W * 0.12, theme === 'desert' ? '#a87a4a' : theme === 'hell' ? '#5a2a20' : '#6a5a40'); tent(W * 0.88, theme === 'snow' ? '#7a6a5a' : '#5a4a34');
    // 캠프파이어 + 빛
    const fx = W * 0.5, fy = gy + H * 0.08, fl = 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; g = ctx.createRadialGradient(fx, fy, 0, fx, fy, H * 0.75 * fl); g.addColorStop(0, 'rgba(255,150,60,.42)'); g.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.fillStyle = '#3a2a1a'; for (const a of [-0.5, 0.5]) { ctx.save(); ctx.translate(fx, fy + 4); ctx.rotate(a); ctx.fillRect(-H * 0.07, -3, H * 0.14, 6); ctx.restore(); }
    for (let i = 0; i < 3; i++) { const h = H * (0.16 - i * 0.04) * fl * (0.9 + 0.2 * Math.sin(time * 9 + i * 2)); ctx.fillStyle = ['#ff6a1a', '#ffa040', '#fff0a0'][i]; ctx.beginPath(); ctx.moveTo(fx - H * (0.05 - i * 0.012), fy); ctx.quadraticCurveTo(fx - H * 0.03 + Math.sin(time * 6 + i) * 3, fy - h * 0.6, fx + Math.sin(time * 5 + i) * 3, fy - h); ctx.quadraticCurveTo(fx + H * 0.03, fy - h * 0.5, fx + H * (0.05 - i * 0.012), fy); ctx.fill(); }
    for (let i = 0; i < 6; i++) { const p = (time * 0.6 + i / 6) % 1; ctx.fillStyle = `rgba(255,${180 - p * 120},60,${1 - p})`; ctx.fillRect(fx + Math.sin(i * 3 + time * 2) * H * 0.06 * p, fy - H * 0.1 - p * H * 0.4, 2, 2); }
    // 사람: 상인·대장장이·치유사 (원작 인물 아님, 직업만)
    const person = (x, body, hood, extra) => { const y = gy + H * 0.06, s = H * 0.62; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(x, y + 2, s * 0.14, s * 0.035, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = vgrad(ctx, y - s * 0.42, y, shade(body, 0.2), shade(body, -0.4)); ctx.beginPath(); ctx.moveTo(x - s * 0.09, y); ctx.lineTo(x - s * 0.06, y - s * 0.38); ctx.lineTo(x + s * 0.06, y - s * 0.38); ctx.lineTo(x + s * 0.09, y); ctx.fill();
      blob(ctx, x, y - s * 0.45, s * 0.055, s * 0.06, '#d8a888'); if (hood) { ctx.fillStyle = hood; ctx.beginPath(); ctx.arc(x, y - s * 0.46, s * 0.07, Math.PI, TAU); ctx.lineTo(x + s * 0.07, y - s * 0.4); ctx.lineTo(x - s * 0.07, y - s * 0.4); ctx.fill(); } extra && extra(x, y, s); };
    const br = Math.sin(time * 2) * 1.2;
    person(W * 0.27, '#5a3a6a', '#3a2448', (x, y, s) => { ctx.fillStyle = '#7a5a30'; ctx.fillRect(x - s * 0.2, y - s * 0.12, s * 0.12, s * 0.12); ctx.fillStyle = '#d8b45a'; ctx.beginPath(); ctx.arc(x - s * 0.14, y - s * 0.15 + br, s * 0.025, 0, TAU); ctx.fill(); });
    person(W * 0.68, '#4a3a2a', null, (x, y, s) => { ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x - s * 0.07, y - s * 0.32, s * 0.14, s * 0.3); ctx.fillStyle = '#3a3a40'; ctx.fillRect(x + s * 0.12, y - s * 0.12, s * 0.16, s * 0.06); ctx.fillRect(x + s * 0.16, y - s * 0.06, s * 0.08, s * 0.06);
      const hm = Math.max(0, Math.sin(time * 4)); ctx.save(); ctx.translate(x + s * 0.06, y - s * 0.3); ctx.rotate(-1.2 + hm * 1.6); ctx.fillStyle = '#5a3a20'; ctx.fillRect(0, -1.5, s * 0.16, 3); ctx.fillStyle = '#a8acb8'; ctx.fillRect(s * 0.14, -s * 0.03, s * 0.05, s * 0.06); ctx.restore();
      if (hm > 0.97) { for (let i = 0; i < 5; i++) { ctx.fillStyle = '#ffd070'; ctx.fillRect(x + s * 0.2 + Math.random() * s * 0.1, y - s * 0.16 - Math.random() * s * 0.08, 2, 2); } } });
    person(W * 0.38, '#d8d0c0', '#b8b0a0', (x, y, s) => { ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x + s * 0.09, y - s * 0.55, 3, s * 0.55); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g2 = ctx.createRadialGradient(x + s * 0.1, y - s * 0.57, 0, x + s * 0.1, y - s * 0.57, s * 0.06); g2.addColorStop(0, 'rgba(200,255,220,.9)'); g2.addColorStop(1, 'rgba(120,255,180,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(x + s * 0.1, y - s * 0.57, s * 0.06, 0, TAU); ctx.fill(); ctx.restore(); });
  };
  /* ---------- 마을 허브 (모바일 첫 화면): 위에서 내려다본 야영지, 건물을 누르면 메뉴 ---------- */
  R.HUB = {
    port: { battle: [0.5, 0.15], dun: [0.84, 0.24], rank: [0.15, 0.22], shop: [0.18, 0.39], hero: [0.5, 0.35], cube: [0.82, 0.43], stash: [0.18, 0.57], castle: [0.82, 0.6], reb: [0.18, 0.74], relic: [0.5, 0.72], chron: [0.82, 0.76], help: [0.5, 0.87] },
    land: { battle: [0.5, 0.2], dun: [0.86, 0.22], rank: [0.09, 0.2], shop: [0.24, 0.4], hero: [0.39, 0.33], cube: [0.76, 0.42], stash: [0.08, 0.62], castle: [0.92, 0.6], reb: [0.27, 0.7], relic: [0.5, 0.72], chron: [0.73, 0.7], help: [0.92, 0.8] }
  };
  R.drawHub = (ctx, W, H, theme, time) => {
    const P0 = TOWN[theme] || TOWN.camp, port = H > W, L0 = R.HUB[port ? 'port' : 'land'], u = Math.min(W, H) * 0.17, skyH = H * 0.1;
    let g = ctx.createLinearGradient(0, 0, 0, skyH); g.addColorStop(0, P0[0]); g.addColorStop(1, P0[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, skyH + 2);
    ctx.fillStyle = shade(P0[2], -0.3); ctx.beginPath(); ctx.moveTo(0, skyH + 2); for (let x = 0; x <= W; x += W / 10) ctx.lineTo(x, skyH - H * 0.04 * (0.5 + Math.abs(Math.sin(x * 0.02 + 2)))); ctx.lineTo(W, skyH + 2); ctx.fill();
    g = ctx.createLinearGradient(0, skyH, 0, H); g.addColorStop(0, shade(P0[3], -0.15)); g.addColorStop(1, shade(P0[3], -0.55)); ctx.fillStyle = g; ctx.fillRect(0, skyH, W, H - skyH);
    // 흙길 + 잔디 얼룩 + 울타리
    ctx.strokeStyle = hexA(shade(P0[3], 0.25), 0.45); ctx.lineWidth = u * 0.32; ctx.lineCap = 'round'; ctx.beginPath(); const C = (k) => [L0[k][0] * W, L0[k][1] * H]; const cf = [W * 0.5, H * (port ? 0.53 : 0.52)];
    for (const k of ['battle', 'stash', 'castle', 'reb', 'chron', 'shop', 'cube', 'dun']) { ctx.moveTo(cf[0], cf[1]); ctx.lineTo(...C(k)); } ctx.stroke();
    for (let i = 0; i < 60; i++) { const x = (i * 137.5) % W, y = skyH + ((i * 71.3) % (H - skyH)); ctx.fillStyle = hexA(shade(P0[2], 0.1), 0.25); ctx.beginPath(); ctx.ellipse(x, y, u * 0.18, u * 0.06, 0, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#3a2814'; ctx.lineWidth = Math.max(2, u * 0.04); ctx.beginPath(); ctx.moveTo(W * 0.02, skyH + H * 0.03); ctx.lineTo(W * 0.98, skyH + H * 0.03); ctx.stroke(); for (let x = W * 0.02; x < W; x += u * 0.35) { ctx.fillStyle = '#4a3418'; ctx.fillRect(x - 2, skyH + H * 0.01, 4, H * 0.035); }
    const sh = (x, y, rx) => { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.3, 0, 0, TAU); ctx.fill(); };
    const glowC = (x, y, r, c, a) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gg = ctx.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, hexA(c, a)); gg.addColorStop(1, hexA(c, 0)); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore(); };
    const man = (x, y, s, body, head, extra) => { sh(x, y, s * 0.2); ctx.fillStyle = vgrad(ctx, y - s * 0.55, y, shade(body, 0.25), shade(body, -0.4)); ctx.beginPath(); ctx.moveTo(x - s * 0.13, y); ctx.lineTo(x - s * 0.09, y - s * 0.5); ctx.lineTo(x + s * 0.09, y - s * 0.5); ctx.lineTo(x + s * 0.13, y); ctx.fill(); blob(ctx, x, y - s * 0.6, s * 0.08, s * 0.09, '#d8a888'); if (head) { ctx.fillStyle = head; ctx.beginPath(); ctx.arc(x, y - s * 0.62, s * 0.1, Math.PI, TAU); ctx.lineTo(x + s * 0.1, y - s * 0.55); ctx.lineTo(x - s * 0.1, y - s * 0.55); ctx.fill(); } extra && extra(); };
    const br = Math.sin(time * 2);
    // 모닥불 (가운데)
    { const [x, y] = cf, fl = 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3); glowC(x, y, u * 3.2 * fl, '#ff8a30', 0.35); ctx.fillStyle = '#5a5048'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.arc(x + Math.cos(a) * u * 0.32, y + Math.sin(a) * u * 0.12, u * 0.07, 0, TAU); ctx.fill(); }
      for (let i = 0; i < 3; i++) { const h = u * (0.6 - i * 0.15) * fl * (0.9 + 0.2 * Math.sin(time * 9 + i * 2)); ctx.fillStyle = ['#ff6a1a', '#ffa040', '#fff0a0'][i]; ctx.beginPath(); ctx.moveTo(x - u * (0.2 - i * 0.05), y); ctx.quadraticCurveTo(x - u * 0.1 + Math.sin(time * 6 + i) * 3, y - h * 0.6, x + Math.sin(time * 5 + i) * 3, y - h); ctx.quadraticCurveTo(x + u * 0.1, y - h * 0.5, x + u * (0.2 - i * 0.05), y); ctx.fill(); }
      for (let i = 0; i < 8; i++) { const p = (time * 0.5 + i / 8) % 1; ctx.fillStyle = `rgba(255,${190 - p * 130},60,${1 - p})`; ctx.fillRect(x + Math.sin(i * 3 + time * 2) * u * 0.3 * p, y - u * 0.4 - p * u * 1.6, 2.5, 2.5); } }
    const D = {
      battle: (x, y) => { // 붉은 포탈 (전투)
        sh(x, y + u * 0.55, u * 0.5); ctx.fillStyle = '#4a4440'; ctx.beginPath(); ctx.ellipse(x, y, u * 0.48, u * 0.68, 0, 0, TAU); ctx.fill(); const p = 0.5 + 0.5 * Math.sin(time * 3);
        g = ctx.createRadialGradient(x, y, 0, x, y, u * 0.6); g.addColorStop(0, '#ffe0c0'); g.addColorStop(0.35, '#ff5020'); g.addColorStop(1, '#3a0400'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, u * 0.4, u * 0.6, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = hexA('#ffb080', 0.5); ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, y, u * (0.1 + i * 0.1 + p * 0.05), u * (0.15 + i * 0.15 + p * 0.07), time * (i + 1) * 0.5, 0.5, 4); ctx.stroke(); } glowC(x, y, u * 1.2, '#ff4010', 0.35); },
      dun: (x, y) => { // 웨이포인트 (보스 던전)
        sh(x, y + u * 0.2, u * 0.55); ctx.fillStyle = '#5a5a60'; ctx.beginPath(); ctx.ellipse(x, y + u * 0.1, u * 0.55, u * 0.22, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.ellipse(x, y + u * 0.08, u * 0.42, u * 0.16, 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + time * 0.3; ctx.fillStyle = '#8ad8ff'; ctx.fillRect(x + Math.cos(a) * u * 0.3 - 2, y + u * 0.08 + Math.sin(a) * u * 0.11 - 2, 4, 4); } glowC(x, y, u * 0.8, '#60a0ff', 0.4 + 0.15 * Math.sin(time * 2)); },
      rank: (x, y) => { // 게시판 (순위)
        sh(x, y + u * 0.4, u * 0.35); ctx.fillStyle = '#4a3018'; ctx.fillRect(x - u * 0.3, y - u * 0.05, u * 0.05, u * 0.45); ctx.fillRect(x + u * 0.25, y - u * 0.05, u * 0.05, u * 0.45); ctx.fillStyle = '#7a5a34'; ctx.fillRect(x - u * 0.36, y - u * 0.4, u * 0.72, u * 0.4);
        ctx.fillStyle = '#e8dcc0'; for (const [dx, dy] of [[-0.3, -0.35], [-0.02, -0.33], [-0.25, -0.18]]) ctx.fillRect(x + dx * u, y + dy * u, u * 0.24, u * 0.13); ctx.fillStyle = '#c03020'; ctx.beginPath(); ctx.arc(x + u * 0.25, y - u * 0.15, u * 0.05, 0, TAU); ctx.fill(); },
      shop: (x, y) => { // 상인 천막 + 상인
        sh(x, y + u * 0.3, u * 0.6); ctx.fillStyle = '#6a2a4a'; ctx.beginPath(); ctx.moveTo(x - u * 0.6, y + u * 0.25); ctx.lineTo(x - u * 0.5, y - u * 0.35); ctx.lineTo(x + u * 0.5, y - u * 0.35); ctx.lineTo(x + u * 0.6, y + u * 0.25); ctx.fill();
        for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#e8d8b0' : '#8a2a4a'; ctx.beginPath(); ctx.moveTo(x - u * 0.55 + i * u * 0.22, y - u * 0.35); ctx.lineTo(x - u * 0.44 + i * u * 0.22, y - u * 0.35); ctx.lineTo(x - u * 0.5 + i * u * 0.22, y - u * 0.2); ctx.fill(); }
        ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - u * 0.5, y + u * 0.05, u * 1.0, u * 0.18); ctx.fillStyle = '#d8b45a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x - u * 0.35 + i * u * 0.2, y + u * 0.03 + Math.sin(time * 2 + i) * 1.5, u * 0.05, 0, TAU); ctx.fill(); }
        man(x, y + u * 0.02, u * 0.8, '#5a3a6a', '#3a2448'); },
      hero: (x, y) => { // 치유사
        man(x, y + u * 0.35, u * 1.1, '#d8d0c0', '#b8b0a0', () => { ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x + u * 0.14, y - u * 0.4, 3, u * 0.75); glowC(x + u * 0.15, y - u * 0.42, u * 0.25, '#90ffc0', 0.6 + 0.2 * br); }); },
      cube: (x, y) => { // 대장간: 모루·화로·대장장이
        sh(x, y + u * 0.35, u * 0.6); ctx.fillStyle = '#3a3030'; ctx.fillRect(x + u * 0.15, y - u * 0.2, u * 0.4, u * 0.45); glowC(x + u * 0.35, y - u * 0.02, u * 0.5, '#ff6020', 0.5 + 0.2 * Math.sin(time * 5)); ctx.fillStyle = '#ff8030'; ctx.fillRect(x + u * 0.22, y - u * 0.05, u * 0.26, u * 0.08);
        ctx.fillStyle = '#4a4a54'; ctx.fillRect(x - u * 0.35, y + u * 0.08, u * 0.32, u * 0.1); ctx.fillRect(x - u * 0.27, y + u * 0.18, u * 0.16, u * 0.14);
        const hm = Math.max(0, Math.sin(time * 4)); man(x - u * 0.5, y + u * 0.34, u * 0.85, '#4a3a2a', null, () => { ctx.save(); ctx.translate(x - u * 0.42, y - u * 0.1); ctx.rotate(-1.2 + hm * 1.5); ctx.fillStyle = '#5a3a20'; ctx.fillRect(0, -1.5, u * 0.3, 3); ctx.fillStyle = '#a8acb8'; ctx.fillRect(u * 0.27, -u * 0.05, u * 0.08, u * 0.1); ctx.restore(); });
        if (hm > 0.95) for (let i = 0; i < 6; i++) { ctx.fillStyle = '#ffd070'; ctx.fillRect(x - u * 0.2 + Math.random() * u * 0.2, y + u * 0.02 - Math.random() * u * 0.15, 2, 2); } },
      stash: (x, y) => { // 창고 상자
        sh(x, y + u * 0.3, u * 0.55); ctx.fillStyle = vgrad(ctx, y - u * 0.15, y + u * 0.3, '#8a5a2a', '#4a2a10'); ctx.fillRect(x - u * 0.45, y - u * 0.05, u * 0.9, u * 0.35); ctx.fillStyle = vgrad(ctx, y - u * 0.3, y, '#a06a32', '#6a4018'); ctx.beginPath(); ctx.moveTo(x - u * 0.45, y - u * 0.05); ctx.quadraticCurveTo(x, y - u * 0.4, x + u * 0.45, y - u * 0.05); ctx.fill();
        ctx.fillStyle = '#c8a040'; for (const dx of [-0.38, 0, 0.38]) ctx.fillRect(x + dx * u - u * 0.035, y - u * 0.2, u * 0.07, u * 0.5); ctx.fillStyle = '#e8c860'; ctx.fillRect(x - u * 0.07, y - u * 0.02, u * 0.14, u * 0.12); glowC(x, y - u * 0.1, u * 0.6, '#ffd060', 0.12 + 0.08 * br); },
      castle: (x, y) => { // 용병 대장 + 깃발
        ctx.fillStyle = '#4a3018'; ctx.fillRect(x + u * 0.3, y - u * 0.7, 4, u * 1.0); ctx.fillStyle = '#8a1a1a'; ctx.beginPath(); ctx.moveTo(x + u * 0.32, y - u * 0.7); ctx.quadraticCurveTo(x + u * 0.55, y - u * 0.62 + Math.sin(time * 3) * 3, x + u * 0.75, y - u * 0.58); ctx.lineTo(x + u * 0.32, y - u * 0.4); ctx.fill();
        man(x, y + u * 0.3, u * 1.0, '#7a7e88', null, () => { ctx.fillStyle = '#9aa0aa'; ctx.beginPath(); ctx.arc(x, y - u * 0.33, u * 0.1, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#5a1a1a'; ctx.fillRect(x - u * 0.12, y - u * 0.2, u * 0.24, u * 0.06); ctx.fillStyle = '#c8ccd4'; ctx.fillRect(x - u * 0.2, y - u * 0.18, 3, u * 0.45); }); },
      reb: (x, y) => { // 현자: 호라드림 큐브를 든 노인
        man(x, y + u * 0.3, u * 1.0, '#3a4a7a', '#2a3458', () => { ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); ctx.moveTo(x - u * 0.05, y - u * 0.28); ctx.lineTo(x, y - u * 0.05); ctx.lineTo(x + u * 0.05, y - u * 0.28); ctx.fill(); ctx.fillStyle = '#a8803c'; ctx.fillRect(x + u * 0.12, y - u * 0.2, u * 0.16, u * 0.16); glowC(x + u * 0.2, y - u * 0.12, u * 0.35, '#ffc060', 0.4 + 0.2 * br); }); },
      relic: (x, y) => { // 성물 제단
        sh(x, y + u * 0.3, u * 0.5); ctx.fillStyle = vgrad(ctx, y - u * 0.1, y + u * 0.3, '#8a8478', '#4a4640'); ctx.fillRect(x - u * 0.38, y - u * 0.05, u * 0.76, u * 0.35); ctx.fillStyle = '#6a6458'; ctx.fillRect(x - u * 0.45, y - u * 0.1, u * 0.9, u * 0.08);
        const hv = Math.sin(time * 1.5) * u * 0.05; ctx.fillStyle = '#c060ff'; ctx.beginPath(); ctx.moveTo(x, y - u * 0.5 + hv); ctx.lineTo(x + u * 0.12, y - u * 0.3 + hv); ctx.lineTo(x, y - u * 0.15 + hv); ctx.lineTo(x - u * 0.12, y - u * 0.3 + hv); ctx.fill(); glowC(x, y - u * 0.32 + hv, u * 0.6, '#d080ff', 0.45); },
      chron: (x, y) => { // 연대기: 책 받침대
        sh(x, y + u * 0.3, u * 0.35); ctx.fillStyle = '#4a3018'; ctx.fillRect(x - u * 0.04, y - u * 0.05, u * 0.08, u * 0.35); ctx.fillStyle = '#6a4424'; ctx.beginPath(); ctx.moveTo(x - u * 0.32, y - u * 0.05); ctx.lineTo(x + u * 0.32, y - u * 0.05); ctx.lineTo(x + u * 0.26, y - u * 0.2); ctx.lineTo(x - u * 0.26, y - u * 0.2); ctx.fill();
        ctx.fillStyle = '#e8dcc0'; ctx.fillRect(x - u * 0.26, y - u * 0.3, u * 0.25, u * 0.14); ctx.fillRect(x + u * 0.01, y - u * 0.3, u * 0.25, u * 0.14); ctx.strokeStyle = '#8a6a40'; ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - u * 0.22, y - u * 0.26 + i * u * 0.035); ctx.lineTo(x - u * 0.05, y - u * 0.26 + i * u * 0.035); ctx.stroke(); } glowC(x, y - u * 0.25, u * 0.4, '#ffe0a0', 0.2); },
      help: (x, y) => { // 표지판
        sh(x, y + u * 0.15, u * 0.25); ctx.fillStyle = '#4a3018'; ctx.fillRect(x - 2, y - u * 0.4, 4, u * 0.55); ctx.fillStyle = '#7a5a34'; ctx.beginPath(); ctx.moveTo(x - u * 0.3, y - u * 0.38); ctx.lineTo(x + u * 0.25, y - u * 0.38); ctx.lineTo(x + u * 0.33, y - u * 0.3); ctx.lineTo(x + u * 0.25, y - u * 0.22); ctx.lineTo(x - u * 0.3, y - u * 0.22); ctx.fill(); ctx.fillStyle = '#ffe2a0'; ctx.font = `900 ${u * 0.13}px serif`; ctx.textAlign = 'center'; ctx.fillText('?', x, y - u * 0.26); }
    };
    // 배치: 위쪽부터 그려 아래 것이 앞
    Object.keys(L0).sort((a, b) => L0[a][1] - L0[b][1]).forEach(k => { const [px, py] = L0[k]; D[k] && D[k](px * W, py * H); });
    // 천막 장식
    for (const [tx, ty, c] of (port ? [[0.06, 0.12, '#6a5a40'], [0.94, 0.14, '#5a4a34']] : [[0.04, 0.12, '#6a5a40'], [0.96, 0.13, '#5a4a34']])) { const x = tx * W, y = ty * H + skyH; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - u * 0.45, y + u * 0.35); ctx.lineTo(x, y - u * 0.3); ctx.lineTo(x + u * 0.45, y + u * 0.35); ctx.fill(); ctx.fillStyle = shade(c, -0.5); ctx.beginPath(); ctx.moveTo(x - u * 0.1, y + u * 0.35); ctx.lineTo(x, y + u * 0.05); ctx.lineTo(x + u * 0.1, y + u * 0.35); ctx.fill(); }
  };
  R.makeSideBg = (ts, cvW, cvH, dpr, castleLvl, unlock, theme) => {
    const DS = theme === 'desert', JG = theme === 'jungle', HL = theme === 'hell', SN = theme === 'snow';
    const c = document.createElement('canvas'); c.width = cvW; c.height = cvH; const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = D.W * ts, H = D.H * ts, r = E.rngMake(7), s = ts;
    // 하늘
    const sky = g.createLinearGradient(0, 0, 0, H * 0.75); if (HL) { sky.addColorStop(0, '#1a0404'); sky.addColorStop(0.55, '#4a0e08'); sky.addColorStop(1, '#a02a0a'); } else if (SN) { sky.addColorStop(0, '#0a1020'); sky.addColorStop(0.55, '#243450'); sky.addColorStop(1, '#5a6a88'); } else if (JG) { sky.addColorStop(0, '#06100e'); sky.addColorStop(0.55, '#14261c'); sky.addColorStop(1, '#2a3a24'); } else if (DS) { sky.addColorStop(0, '#1a1430'); sky.addColorStop(0.5, '#6a3a3a'); sky.addColorStop(1, '#c8783a'); } else { sky.addColorStop(0, '#0b0d1c'); sky.addColorStop(0.55, '#2a1e2a'); sky.addColorStop(1, '#4a2c24'); } g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,240,220,${0.2 + r() * 0.5})`; g.fillRect(r() * W, r() * H * 0.45, 1, 1); }
    const mx = W * 0.78, my = H * (DS ? 0.42 : 0.16), mg = g.createRadialGradient(mx, my, 0, mx, my, s * 2.2); mg.addColorStop(0, 'rgba(255,235,200,.95)'); mg.addColorStop(0.15, 'rgba(255,225,180,.6)'); mg.addColorStop(0.35, 'rgba(200,150,120,.12)'); mg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = mg; g.fillRect(mx - s * 2.2, my - s * 2.2, s * 4.4, s * 4.4);
    // 먼 산 2겹
    const hills = (base, amp, col, seed) => { const rr = E.rngMake(seed); g.fillStyle = col; g.beginPath(); g.moveTo(0, H); let y = base; for (let x = 0; x <= W + 20; x += 20) { y = base + Math.sin(x / (s * 2.3) + seed) * amp * 0.5 + (rr() - 0.5) * amp * 0.4; g.lineTo(x, y); } g.lineTo(W, H); g.fill(); };
    if (HL) { hills(H * 0.5, s * 1.4, '#1a0606', 3); hills(H * 0.62, s * 1.0, '#2a0a06', 9); } else if (SN) { hills(H * 0.45, s * 1.6, '#3a4a64', 3); hills(H * 0.58, s * 1.1, '#8a9ab4', 9); } else if (JG) { hills(H * 0.5, s * 1.0, '#0c1a12', 3); hills(H * 0.6, s * 0.8, '#10200f', 9); } else if (DS) { hills(H * 0.58, s * 0.6, '#5a3a2a', 3); hills(H * 0.66, s * 0.5, '#7a5034', 9); } else { hills(H * 0.52, s * 1.2, '#1c1620', 3); hills(H * 0.62, s * 0.9, '#211a17', 9); }
    // 숲 실루엣
    if (HL) { // 지옥: 용암 균열·뼈 첨탑
      for (let i = 0; i < 12; i++) { const x = s * 5 + r() * W * 0.85, y = H * 0.73, hh = s * (0.8 + r() * 1.6); g.fillStyle = '#140404'; g.beginPath(); g.moveTo(x - s * 0.25, y); g.lineTo(x - s * 0.04, y - hh); g.lineTo(x + s * 0.06, y - hh * 0.85); g.lineTo(x + s * 0.25, y); g.fill(); }
      for (let i = 0; i < 6; i++) { const x = s * 6 + r() * W * 0.8, y = H * 0.73; const lg = g.createRadialGradient(x, y, 0, x, y, s * 1.2); lg.addColorStop(0, 'rgba(255,120,30,.35)'); lg.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = lg; g.fillRect(x - s * 1.2, y - s * 1.2, s * 2.4, s * 2.4); }
    } else if (SN) { // 설원: 침엽수·눈
      for (let i = 0; i < 40; i++) { const x = s * 4 + r() * W, y = H * 0.72 + r() * s * 0.5, hh = s * (0.8 + r() * 1.2); g.fillStyle = '#1a2a3a'; g.beginPath(); g.moveTo(x - hh * 0.3, y); g.lineTo(x, y - hh); g.lineTo(x + hh * 0.3, y); g.fill(); g.fillStyle = 'rgba(230,240,255,.55)'; g.beginPath(); g.moveTo(x - hh * 0.12, y - hh * 0.6); g.lineTo(x, y - hh); g.lineTo(x + hh * 0.12, y - hh * 0.6); g.fill(); }
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(240,245,255,${0.3 + r() * 0.5})`; g.fillRect(r() * W, r() * H * 0.8, 1.5, 1.5); }
    } else if (JG) { // 정글: 거목·덩굴·사원 계단
      { const x = W * 0.62, y = H * 0.74; g.fillStyle = '#1a2418'; for (let k = 0; k < 5; k++) g.fillRect(x - s * (2.2 - k * 0.4), y - s * (k + 1) * 0.42, s * (4.4 - k * 0.8), s * 0.42); g.fillRect(x - s * 0.3, y - s * 2.6, s * 0.6, s * 0.5); }
      for (let i = 0; i < 22; i++) { const x = s * 4.5 + r() * W, y = H * 0.74 + r() * s * 0.3, hh = s * (1.6 + r() * 1.8), tw = s * (0.12 + r() * 0.12); g.fillStyle = '#0e160c'; g.fillRect(x - tw / 2, y - hh, tw, hh); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * s * 0.8, y - hh + (r() - 0.3) * s * 0.5, s * (0.4 + r() * 0.4), s * (0.22 + r() * 0.2), r(), 0, TAU); g.fillStyle = k % 2 ? '#0c1a10' : '#12221a'; g.fill(); } g.strokeStyle = '#16281a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - hh * 0.9); g.quadraticCurveTo(x + s * 0.3, y - hh * 0.5, x + s * 0.1, y - hh * 0.2); g.stroke(); }
    } else if (DS) { // 야자수·폐허 기둥
      for (let i = 0; i < 9; i++) { const x = s * 5 + r() * W * 0.8, y = H * 0.72 + r() * s * 0.3, hh = s * (1.2 + r() * 1.0); g.strokeStyle = '#2a1a12'; g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.2, y - hh * 0.5, x + s * 0.1, y - hh); g.stroke(); g.fillStyle = '#2a1a12'; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; g.beginPath(); g.ellipse(x + s * 0.1 + Math.cos(a) * s * 0.3, y - hh + Math.sin(a) * s * 0.12 + s * 0.08, s * 0.35, s * 0.07, a, 0, TAU); g.fill(); } }
      for (let i = 0; i < 5; i++) { const x = s * 7 + r() * W * 0.7, y = H * 0.73, hh = s * (0.6 + r() * 1.2); g.fillStyle = '#3a2618'; g.fillRect(x, y - hh, s * 0.3, hh); g.fillRect(x - s * 0.06, y - hh, s * 0.42, s * 0.1); }
    } else for (let i = 0; i < 46; i++) { const x = s * 4 + r() * W, y = H * 0.7 + r() * s * 0.6, hh = s * (0.8 + r() * 1.1); g.fillStyle = '#15130f'; g.beginPath(); g.moveTo(x - hh * 0.3, y); g.lineTo(x, y - hh); g.lineTo(x + hh * 0.3, y); g.fill(); }
    // 땅
    const gy = 8.15 * s, gr = g.createLinearGradient(0, gy, 0, H); gr.addColorStop(0, HL ? '#2a0e08' : SN ? '#c8d4e4' : JG ? '#1e2e1a' : DS ? '#8a6a40' : '#2c3320'); gr.addColorStop(1, HL ? '#120404' : SN ? '#7a8aa4' : JG ? '#0e160c' : DS ? '#4a3420' : '#171a10'); g.fillStyle = gr; g.fillRect(0, gy, W, H - gy);
    const road = g.createLinearGradient(0, 8.35 * s, 0, 10.55 * s); road.addColorStop(0, HL ? '#3a1a10' : SN ? '#a8b4c4' : JG ? '#3a3a2a' : DS ? '#9a7a4a' : '#4a3c2a'); road.addColorStop(0.5, HL ? '#4a2014' : SN ? '#b8c4d4' : JG ? '#4a4834' : DS ? '#b08a54' : '#5a4a34'); road.addColorStop(1, HL ? '#2a0e08' : SN ? '#8a96a8' : JG ? '#2a2a1e' : DS ? '#7a5a34' : '#3a2e20'); g.fillStyle = road; g.fillRect(0, 8.35 * s, W, 2.2 * s);
    for (let i = 0; i < 1600; i++) { const x = r() * W, y = 8.3 * s + r() * 2.95 * s; const onRoad = y > 8.4 * s && y < 10.5 * s; g.fillStyle = onRoad ? (r() < 0.5 ? 'rgba(0,0,0,.25)' : 'rgba(255,230,190,.07)') : (HL ? `rgba(${180 + r() * 70 | 0},${40 + r() * 50 | 0},10,.35)` : SN ? `rgba(255,255,255,.5)` : JG ? `rgba(${50 + r() * 40 | 0},${100 + r() * 50 | 0},${40 + r() * 30 | 0},.4)` : DS ? `rgba(${170 + r() * 50 | 0},${130 + r() * 40 | 0},${80 + r() * 30 | 0},.35)` : `rgba(${90 + r() * 50 | 0},${110 + r() * 40 | 0},${50 + r() * 30 | 0},.35)`); if (onRoad) { g.beginPath(); g.ellipse(x, y, 1 + r() * 2, 1 + r(), 0, 0, TAU); g.fill(); } else g.fillRect(x, y, 1, 2 + r() * 3); }
    // 성문 앞 돌바닥
    g.fillStyle = '#4a4440'; g.fillRect(3.8 * s, 8.25 * s, 2.6 * s, 2.35 * s); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let y = 8.25; y < 10.6; y += 0.45) for (let x = 3.8 + ((y * 2 | 0) % 2) * 0.3; x < 6.4; x += 0.6) g.strokeRect(x * s, y * s, 0.6 * s, 0.45 * s);
    // 성채 본체
    const stone = (x, y, w, h, dark) => { const sg = g.createLinearGradient(x * s, 0, (x + w) * s, 0); sg.addColorStop(0, dark ? '#2a2622' : '#4e4840'); sg.addColorStop(0.7, dark ? '#36302a' : '#625a50'); sg.addColorStop(1, dark ? '#1e1a16' : '#3a342e'); g.fillStyle = sg; g.fillRect(x * s, y * s, w * s, h * s); g.strokeStyle = 'rgba(0,0,0,.35)'; for (let yy = y; yy < y + h - 0.01; yy += 0.4) { g.beginPath(); g.moveTo(x * s, yy * s); g.lineTo((x + w) * s, yy * s); g.stroke(); for (let xx = x + ((yy * 2.5 | 0) % 2) * 0.35; xx < x + w; xx += 0.7) { g.beginPath(); g.moveTo(xx * s, yy * s); g.lineTo(xx * s, (yy + 0.4) * s); g.stroke(); } } };
    stone(0, 7.0, 3.9, 3.6);
    const floors = [[7.0, 'f2'], [5.4, 'f3'], [3.8, 'f4']];
    for (const [py, f] of floors) {
      const lock = !unlock[f];
      stone(0.15, py - 1.6, 3.6, 1.6, lock);
      g.fillStyle = lock ? '#2a2520' : '#6e6658'; g.fillRect(0, py - 0.12, 3.95, 0.2 * 1); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, (py + 0.08) * s, 3.95 * s, 0.06 * s);
      g.fillStyle = lock ? '#2a2520' : '#7a7062'; g.fillRect(0, py * s - 0.12 * s, 3.95 * s, 0.14 * s);
      // 창문 불빛
      for (let i = 0; i < 3; i++) { const wx = (0.95 + i) * s, wy = (py - 1.05) * s; g.fillStyle = '#0d0a08'; g.beginPath(); g.roundRect(wx - s * 0.12, wy - s * 0.2, s * 0.24, s * 0.34, [s * 0.12, s * 0.12, 0, 0]); g.fill(); if (!lock) { const wl = g.createRadialGradient(wx, wy, 0, wx, wy, s * 0.4); wl.addColorStop(0, 'rgba(255,170,80,.35)'); wl.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = wl; g.fillRect(wx - s * 0.4, wy - s * 0.4, s * 0.8, s * 0.8); } }
      if (lock) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0.15 * s, (py - 1.6) * s, 3.6 * s, 1.6 * s); g.fillStyle = '#9a8a70'; g.font = `700 ${s * 0.32}px 'Noto Serif KR',serif`; g.textAlign = 'center'; g.fillText(`성채 Lv ${D.FLOOR_UNLOCK[+f[1]]}에 해금`, 1.95 * s, (py - 0.7) * s); }
    }
    // 흉벽
    const top = 2.2; g.fillStyle = '#5a5248'; for (let i = 0; i < 6; i++) g.fillRect((0.1 + i * 0.66) * s, (top - 0.35) * s, 0.42 * s, 0.4 * s); g.fillStyle = '#6a6256'; g.fillRect(0, top * s, 3.95 * s, 0.16 * s);
    // 망루 (용병)
    stone(1.35, 0.95, 1.3, 1.25); g.fillStyle = '#3a2418'; g.beginPath(); g.moveTo(1.15 * s, 0.98 * s); g.lineTo(2.0 * s, 0.25 * s); g.lineTo(2.85 * s, 0.98 * s); g.fill(); g.fillStyle = '#7a7062'; g.fillRect(1.3 * s, 2.08 * s, 1.4 * s, 0.12 * s);
    // 깃발
    g.strokeStyle = '#2a2018'; g.lineWidth = 2; g.beginPath(); g.moveTo(2 * s, 0.25 * s); g.lineTo(2 * s, -0.1 * s); g.stroke();
    // 성문
    const gx = 3.25, gy2 = 8.0; g.fillStyle = '#1a120c'; g.beginPath(); g.roundRect(gx * s, gy2 * s, 0.75 * s, 2.6 * s, [s * 0.38, s * 0.38, 0, 0]); g.fill();
    const wd = g.createLinearGradient(gx * s, 0, (gx + 0.7) * s, 0); wd.addColorStop(0, '#5a3a20'); wd.addColorStop(1, '#3a2414'); g.fillStyle = wd; g.beginPath(); g.roundRect((gx + 0.06) * s, (gy2 + 0.08) * s, 0.63 * s, 2.5 * s, [s * 0.32, s * 0.32, 0, 0]); g.fill();
    g.strokeStyle = '#2a1a0e'; g.lineWidth = 1.5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((gx + 0.06 + i * 0.16) * s, (gy2 + 0.2) * s); g.lineTo((gx + 0.06 + i * 0.16) * s, 10.6 * s); g.stroke(); }
    g.fillStyle = '#8a8a90'; for (const yy of [8.7, 9.6]) g.fillRect((gx + 0.06) * s, yy * s, 0.63 * s, 0.08 * s);
    // 횃불
    for (const [tx, ty] of [[3.8, 7.6], [3.8, 5.9], [3.8, 4.3]]) { g.fillStyle = '#3a2a1a'; g.fillRect(tx * s, ty * s, 0.08 * s, 0.35 * s); }
    return c;
  };
  R.torches = (ctx, ts, time) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [tx, ty] of [[3.84, 7.55], [3.84, 5.85], [3.84, 4.25]]) { const fl = 0.8 + 0.2 * Math.sin(time * 13 + tx * ty); const g = ctx.createRadialGradient(tx * ts, ty * ts, 0, tx * ts, ty * ts, ts * 0.9 * fl); g.addColorStop(0, 'rgba(255,220,140,.9)'); g.addColorStop(0.2, 'rgba(255,140,40,.5)'); g.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = g; ctx.fillRect(tx * ts - ts, ty * ts - ts, ts * 2, ts * 2); }
    ctx.restore();
  };
  R.addLight = (x, y, r, a) => L(x, y, r, a);

  /* ---------- 프레임 ---------- */
  /* ---------- 피해 숫자 ---------- */
  const nums = []; const NCOL = { phys: '#efe6d2', fire: '#ff8a3a', cold: '#8ad8ff', lit: '#ffe14a', poi: '#8ae060', mag: '#d6a0ff' };
  const nfmt = v => v >= 1e15 ? v.toExponential(1).replace('e+', 'e') : v >= 1e12 ? (v / 1e12).toFixed(1) + 'T' : v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(0) + 'K' : Math.round(v) + '';
  R.drawNums = (ctx, B, ts, dt, on) => {
    if (B.nums && B.nums.length) { if (on) for (const n of B.nums) nums.push(Object.assign({ t: 0 }, n)); B.nums.length = 0; }
    if (nums.length > 70) nums.splice(0, nums.length - 70);
    ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (let i = nums.length - 1; i >= 0; i--) { const n = nums[i]; n.t += dt; const L = n.k === 'crit' ? 1.1 : 0.8; if (n.t > L) { nums.splice(i, 1); continue; }
      const p = n.t / L, sz = (n.k === 'crit' ? 0.5 : n.k === 'dot' ? 0.27 : 0.34) * ts * (n.k === 'crit' ? 1 + Math.max(0, 0.25 - n.t) * 2 : 1);
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3; ctx.font = `${n.k === 'dot' ? 'italic 600' : '800'} ${sz}px sans-serif`;
      const x = n.x * ts, y = (n.y - p * 0.9) * ts, s = nfmt(n.v) + (n.k === 'crit' ? '!' : '');
      ctx.lineWidth = Math.max(2, sz * 0.16); ctx.strokeStyle = n.k === 'crit' ? '#5a2000' : 'rgba(0,0,0,.85)'; ctx.strokeText(s, x, y);
      ctx.fillStyle = n.k === 'crit' ? '#ffd040' : NCOL[n.e] || '#fff'; if (n.k === 'dot') ctx.globalAlpha *= 0.85; ctx.fillText(s, x, y); }
    ctx.restore();
  };
  R.frame = (ctx, B, ts, o, dt, time, bg) => { const ctx0 = ctx;
    const W = ts * D.W, H = ts * D.H;
    ingest(B);
    ctx.clearRect(0, 0, W, H); if (bg) ctx.drawImage(bg, 0, 0, W, H);
    // 데칼
    for (const d of decals) {
      d.t += dt; const a = Math.max(0, 1 - d.t / d.life); if (a <= 0) continue; const X = d.x * ts, Y = d.y * ts, r = d.r * ts;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(X, Y); ctx.rotate(d.rot);
      if (d.col === 'scorch') { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(10,6,4,.75)'); g.addColorStop(1, 'rgba(10,6,4,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.7, 0, 0, TAU); ctx.fill(); }
      else if (d.col === 'frost') { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(200,235,255,.45)'); g.addColorStop(1, 'rgba(200,235,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); }
      else if (d.col === 'bones') { ctx.strokeStyle = 'rgba(210,200,180,.7)'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.rotate(1.3); ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.lineTo(r * 0.4, r * 0.1); ctx.stroke(); } }
      else { ctx.fillStyle = d.col === 'blood' ? 'rgba(70,4,4,.7)' : hexA(shade(d.col, -0.35), 0.7); ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(r * 0.9, r * 0.2, r * 0.25, 0, TAU); ctx.arc(-r * 0.7, -r * 0.4, r * 0.18, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    decals = decals.filter(d => d.t < d.life);
    // 시체
    for (const c of B.corpses) { const sp = D.MON[c.spId]; if (!sp) continue; R.drawMonster(ctx, { kind: sp.kind, col: shade(sp.col, -0.35), spd: 0 }, c.x * ts, c.y * ts + ts * 0.15, ts * 0.85, 0, { rot: Math.PI / 2, alpha: Math.min(0.7, c.t / 3) }); }
    // 장판 바닥
    for (const g of B.grounds) { groundFx(g, dt); const X = g.x * ts, Y = g.y * ts, r = g.rad * ts, gr = ctx.createRadialGradient(X, Y, 0, X, Y, r); const c = g.elem === 'fire' ? '255,90,20' : g.elem === 'cold' ? '150,210,255' : '100,200,60'; gr.addColorStop(0, `rgba(${c},.28)`); gr.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.fill(); if (g.elem === 'fire') L(g.x, g.y, g.rad * 1.6, 0.8); }
    // 저주 룬
    // 개체 (y 정렬)
    const ents = [];
    for (const u of B.sums) ents.push([u.y, 0, u]);
    for (const m of B.mons) ents.push([m.y, 1, m]);
    for (const t of B.towers) ents.push([t.y, 2, t]);
    for (const d of dying) ents.push([d.m.y, 3, d]);
    ents.sort((a, b) => a[0] - b[0]);
    // 고화질: 유닛을 별도 레이어에 그린 뒤 그림자를 한 번만 (프레임 절약)
    const useL = R.hq && typeof document !== 'undefined', dprL = ctx.getTransform().a; R.layered = useL;
    if (useL) { if (!uLayer || uLayer.width !== ctx.canvas.width || uLayer.height !== ctx.canvas.height) { uLayer = document.createElement('canvas'); uLayer.width = ctx.canvas.width; uLayer.height = ctx.canvas.height; uCtx = uLayer.getContext('2d'); } uCtx.setTransform(1, 0, 0, 1, 0, 0); uCtx.clearRect(0, 0, uLayer.width, uLayer.height); uCtx.setTransform(ctx.getTransform()); }
    { const ctx = useL ? uCtx : ctx0;
    for (const [, k, e] of ents) {
      if (k === 0) drawSum(ctx, e, ts, time);
      else if (k === 2) { drawHero(ctx, e, ts, time); L(e.x, e.y, 2.4, 1); }
      else if (k === 3) { const f = Math.min(1, e.t / 0.9), fall = Math.min(1, e.t / 0.45), ez = 1 - Math.pow(1 - fall, 3), bounce = fall >= 1 ? Math.sin(Math.min(1, (e.t - 0.45) / 0.2) * Math.PI) * 0.12 : 0, kx = (e.x0 !== undefined ? e.x0 : e.m.x) + ez * 0.35, fy = e.m.flying ? Math.min(1, e.t / 0.5) * (D.LANES[1] - e.m.y + 0.2) : 0; const sz = ts * (e.m.boss ? 1.5 : 1.1); ctx.save(); const de = e.de;
        if (de === 'cold') { if (e.t < 0.22) { ctx.filter = 'brightness(1.4) saturate(.4)'; R.drawMonster(ctx, Object.assign({}, e.m, { spd: 0 }), (e.x0 !== undefined ? e.x0 : e.m.x) * ts, e.m.y * ts, sz, 0, { tint: '#a8dcff', alpha: 1 - e.t / 0.22 * 0.3 }); } }
        else if (de === 'fire') { const a = Math.max(0, 1 - e.t / 0.8); R.drawMonster(ctx, Object.assign({}, e.m, { spd: 0 }), (e.x0 !== undefined ? e.x0 : e.m.x) * ts, e.m.y * ts + e.t * sz * 0.05, sz, 0, { tint: e.t < 0.15 ? '#ff8a3a' : '#2a1a10', alpha: a }); if (Math.random() < 0.5) embers(e.m.x, e.m.y - 0.25, 1, 0.2); }
        else if (de === 'lit' && e.t < 0.45) { const j = (Math.random() - 0.5) * sz * 0.08; ctx.filter = Math.floor(e.t * 30) % 2 ? 'brightness(3)' : 'brightness(.6)'; R.drawMonster(ctx, Object.assign({}, e.m, { spd: 0 }), (e.x0 !== undefined ? e.x0 : e.m.x) * ts + j, e.m.y * ts, sz, e.t * 40, { alpha: 1 - e.t / 0.45 }); }
        else if (de === 'poi') { const k2 = Math.min(1, e.t / 0.85); ctx.translate((e.x0 !== undefined ? e.x0 : e.m.x) * ts, e.m.y * ts + sz * 0.17); ctx.scale(1 + k2 * 0.35, Math.max(0.05, 1 - k2)); R.drawMonster(ctx, Object.assign({}, e.m, { spd: 0 }), 0, -sz * 0.17, sz, 0, { tint: '#5a8a2a', alpha: 1 - k2 * 0.6 }); }
        else { if (e.t < 0.08) { ctx.filter = 'brightness(2.2)'; } R.drawMonster(ctx, Object.assign({}, e.m, { dir: Math.PI, spd: 0 }), kx * ts, (e.m.y + fy) * ts + ez * sz * 0.2, sz, 0, { rot: (ez - bounce) * Math.PI / 2, alpha: f < 0.65 ? 1 : Math.max(0, 1 - (f - 0.65) / 0.35), hit: e.t < 0.12 }); }
        ctx.restore(); }
      else {
        const m = e, s = ts * (m.boss ? 1.5 : m.grade === 'normal' || m.grade === 'minion' ? 1.12 : 1.25);
        if (m._hp !== undefined && m.hp < m._hp - 0.5) { const big = (m._hp - m.hp) > m.maxhp * 0.15; if (big || Math.random() < 0.6) blood(m, big ? 7 : 3, big); } m._hp = m.hp;
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(m.x * ts, m.y * ts + s * 0.28, s * (m.boss ? 0.6 : 0.24), s * (m.boss ? 0.18 : 0.08), 0, 0, TAU); ctx.fill();
        if (m.grade === 'champion' || m.grade === 'unique' || m.grade === 'super' || m.boss) { const gc = m.grade === 'champion' ? '90,120,255' : '230,180,60', gr = ctx.createRadialGradient(m.x * ts, m.y * ts, 0, m.x * ts, m.y * ts, s * 0.55); gr.addColorStop(0, `rgba(${gc},.0)`); gr.addColorStop(0.6, `rgba(${gc},.18)`); gr.addColorStop(1, `rgba(${gc},0)`); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(m.x * ts, m.y * ts - s * 0.1, s * 0.55, 0, TAU); ctx.fill(); }
        R.drawMonster(ctx, m, m.x * ts, m.y * ts, s, m.anim || 0, { hit: m.hit > 0 });
        if (m.frzT > 0) { ctx.fillStyle = 'rgba(160,220,255,.45)'; ctx.strokeStyle = 'rgba(230,250,255,.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m.x * ts - s * 0.2, m.y * ts + s * 0.25); ctx.lineTo(m.x * ts - s * 0.24, m.y * ts - s * 0.3); ctx.lineTo(m.x * ts, m.y * ts - s * 0.45); ctx.lineTo(m.x * ts + s * 0.24, m.y * ts - s * 0.3); ctx.lineTo(m.x * ts + s * 0.2, m.y * ts + s * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        else if (m.slowT > 0 || m.auraSlow) { if (Math.random() < 0.15) P({ x: m.x + rnd(-0.15, 0.15), y: m.y - 0.2, vy: 0.3, life: 0.4, size: 0.04, col: '#c0e8ff' }, true); }
        if (m.dotT > 0 && Math.random() < 0.2) P({ x: m.x + rnd(-0.15, 0.15), y: m.y - 0.3, vy: -0.4, life: 0.5, size: 0.045, col: '#80e050' }, true);
        if (m.curse && Math.random() < 0.12) P({ x: m.x + rnd(-0.2, 0.2), y: m.y - 0.55, vy: -0.3, life: 0.5, size: 0.04, col: m.curse.type === 'amp' ? '#ff4040' : m.curse.type === 'lr' ? '#b070ff' : '#c0c0c0' }, true);
        if (m.mods && m.mods.includes('fireEnch') && Math.random() < 0.3) embers(m.x, m.y - 0.2, 1, 0.15);
        if (m.mods && m.mods.includes('coldEnch') && Math.random() < 0.3) P({ x: m.x + rnd(-0.2, 0.2), y: m.y - 0.2, vy: -0.3, life: 0.5, size: 0.04, col: '#bfe8ff' }, true);
        if (m.mods && m.mods.includes('litEnch') && Math.random() < 0.06) R.lightning(m.x, m.y - 0.3, m.x + rnd(-0.5, 0.5), m.y + rnd(-0.5, 0.2), '#ffe14a');
        if (m.boss && m.sp && m.sp.breath && Math.random() < 0.3) P({ type: 'smoke', x: m.x + rnd(-0.6, 0.6), y: m.y, vy: -0.2, life: 1, size: 0.3, col: 'rgba(120,200,80,.15)' });
        if (m.boss) L(m.x, m.y, 2, 0.6);
      }
    }
    } // 유닛 레이어 끝
    if (useL) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.shadowColor = 'rgba(0,0,0,.95)'; ctx.shadowBlur = Math.max(2, ts * 0.09 * dprL); ctx.shadowOffsetY = ts * 0.015 * dprL; ctx.drawImage(uLayer, 0, 0); ctx.restore(); }
    dying = dying.filter(d => (d.t += dt) < 0.9);
    // 미사일 이동
    projs = projs.filter(p => { const done = stepProj(p, dt); return !done; });
    for (const p of projs) drawProj(ctx, p, ts);
    // 일반 파티클
    for (const p of parts) {
      p.t += dt; p.vx *= 1 - p.drag * dt; p.vy = p.vy * (1 - p.drag * dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const a = Math.max(0, 1 - p.t / p.life), X = p.x * ts, Y = p.y * ts, s = p.size * ts * (p.type === 'smoke' ? 1 + p.t / p.life : 1);
      ctx.globalAlpha = a; ctx.fillStyle = p.col;
      if (p.type === 'smoke') { ctx.beginPath(); ctx.arc(X, Y, s, 0, TAU); ctx.fill(); }
      else if (p.type === 'shard') { ctx.save(); ctx.translate(X, Y); ctx.rotate(p.rot); ctx.fillRect(-s, -s * 0.3, s * 2, s * 0.6); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(X, Y, s, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1; parts = parts.filter(p => p.t < p.life);
    // 어둠 + 빛
    const dark = DARK[B.st.theme] || 0.55;
    if (!lightCv || lightCv.width !== Math.ceil(W / 2) || lightCv.height !== Math.ceil(H / 2)) { lightCv = document.createElement('canvas'); lightCv.width = Math.ceil(W / 2); lightCv.height = Math.ceil(H / 2); lctx = lightCv.getContext('2d'); }
    for (const p of projs) L(p.x, p.y, p.meteor ? 1.8 : 1.1, 0.9);
    for (const p of add) if (p.type === 'flash') L(p.x, p.y, p.r * 1.5, Math.max(0, 1 - p.t / p.life));
    for (const b of bolts) { const q = b.pts[b.pts.length - 1]; L(q[0], q[1], 1.8, 1); }
    const pa = B.path.pts[0], pz = B.path.pts[B.path.pts.length - 1]; L(19.5, 9.3, 2.2, 0.5); L(3.84, 7.55, 2.4, 0.9); L(3.84, 5.85, 2.2, 0.8); L(3.84, 4.25, 2.2, 0.8); L(2, 1.6, 1.8, 0.7);
    lctx.globalCompositeOperation = 'source-over'; lctx.clearRect(0, 0, lightCv.width, lightCv.height); lctx.fillStyle = `rgba(4,2,8,${dark})`; lctx.fillRect(0, 0, lightCv.width, lightCv.height);
    lctx.globalCompositeOperation = 'destination-out';
    const k = ts / 2;
    for (let i = 0; i < lights.length; i += 4) { const x = lights[i] * k, y = lights[i + 1] * k, r = lights[i + 2] * k, a = lights[i + 3]; const g = lctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(x - r, y - r, r * 2, r * 2); }
    lights.length = 0;
    ctx.drawImage(lightCv, 0, 0, W, H);
    // 횃불 색 (따뜻한 빛)
    ctx.globalCompositeOperation = 'lighter';
    for (const t of B.towers) { const X = t.x * ts, Y = t.y * ts, fl = 0.07 + 0.02 * Math.sin(time * 9 + t.id), g = ctx.createRadialGradient(X, Y, 0, X, Y, ts * 2); g.addColorStop(0, `rgba(255,170,80,${fl})`); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(X - ts * 2, Y - ts * 2, ts * 4, ts * 4); }
    // 빛나는 미사일·파티클 (어둠 위에)
    for (const p of projs) drawProjGlow(ctx, p, ts);
    for (const b of bolts) {
      b.t += dt; const a = Math.max(0, 1 - b.t / b.life);
      for (const [w, c] of [[6, hexA(b.col, 0.25 * a)], [3, hexA(b.col, 0.8 * a)], [1.2, `rgba(255,255,255,${a})`]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); b.pts.forEach((p, i) => (i ? ctx.lineTo(p[0] * ts, p[1] * ts) : ctx.moveTo(p[0] * ts, p[1] * ts))); ctx.stroke(); for (const [p0, p1] of b.br) { ctx.beginPath(); ctx.moveTo(p0[0] * ts, p0[1] * ts); ctx.lineTo(p1[0] * ts, p1[1] * ts); ctx.stroke(); } }
    }
    for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].t >= bolts[i].life) bolts.splice(i, 1);
    for (const p of add) {
      p.t += dt; const a = Math.max(0, 1 - p.t / p.life);
      if (p.type === 'flash') { const X = p.x * ts, Y = p.y * ts, r = p.r * ts, g = ctx.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, hexA(p.col, 0.85 * a)); g.addColorStop(1, hexA(p.col, 0)); ctx.fillStyle = g; ctx.fillRect(X - r, Y - r, r * 2, r * 2); continue; }
      if (p.type === 'wave') { ctx.strokeStyle = hexA(p.col, a * 0.8); ctx.lineWidth = 3 * a + 1; ctx.beginPath(); ctx.arc(p.x * ts, p.y * ts, p.r * ts * (1 - a * 0.7), 0, TAU); ctx.stroke(); continue; }
      if (p.type === 'rune') { ctx.save(); ctx.translate(p.x * ts, p.y * ts); ctx.rotate(p.t * 2); ctx.strokeStyle = hexA(p.col, a * 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, p.r * ts * 0.9, 0, TAU); ctx.stroke(); for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.beginPath(); ctx.moveTo(p.r * ts * 0.6, 0); ctx.lineTo(p.r * ts * 0.9, 0); ctx.stroke(); } ctx.restore(); continue; }
      if (p.type === 'hammer') { const f = p.t / p.life, ang = p.a0 + f * TAU * 1.5, rr = p.r * f * ts; const X = p.x * ts + Math.cos(ang) * rr, Y = p.y * ts + Math.sin(ang) * rr; orb(ctx, X, Y, ts * 0.22 * a + 2, 'rgba(255,240,200,.9)', 'rgba(255,200,100,0)'); ctx.fillStyle = `rgba(255,250,230,${a})`; ctx.fillRect(X - ts * 0.06, Y - ts * 0.04, ts * 0.12, ts * 0.08); continue; }
      if (p.type === 'whirl') { ctx.strokeStyle = `rgba(230,230,240,${a * 0.8})`; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(p.x * ts, p.y * ts, p.r * ts * (0.5 + i * 0.2), p.t * 25 + i * 2, p.t * 25 + i * 2 + 1.5); ctx.stroke(); } continue; }
      if (p.type === 'slash') { ctx.strokeStyle = hexA(p.col || '#ffffff', a); ctx.lineWidth = 3 * a + 1; ctx.beginPath(); ctx.arc(p.x * ts, p.y * ts, ts * 0.32, p.a - 1.6 + (1 - a) * 1.5, p.a - 0.2 + (1 - a) * 1.5); ctx.stroke(); continue; }
      p.vx *= 1 - p.drag * dt; p.vy = p.vy * (1 - p.drag * dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const X = p.x * ts, Y = p.y * ts, s = p.size * ts;
      if (p.type === 'shard') { ctx.save(); ctx.translate(X, Y); ctx.rotate(p.rot); ctx.fillStyle = hexA(p.col, a); ctx.beginPath(); ctx.moveTo(s * 1.4, 0); ctx.lineTo(0, -s * 0.4); ctx.lineTo(-s * 1.4, 0); ctx.lineTo(0, s * 0.4); ctx.fill(); ctx.restore(); }
      else if (p.type === 'flame') { const f = p.t / p.life, g = ctx.createRadialGradient(X, Y, 0, X, Y, s * (1.2 - f * 0.5)); g.addColorStop(0, `rgba(255,${230 - f * 150 | 0},${120 - f * 100 | 0},${a * 0.9})`); g.addColorStop(1, 'rgba(255,40,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, Y, s * 0.7, s * 1.3, 0, 0, TAU); ctx.fill(); }
      else { const g = ctx.createRadialGradient(X, Y, 0, X, Y, s * 3); g.addColorStop(0, hexA(p.col, a)); g.addColorStop(0.3, hexA(p.col, a * 0.6)); g.addColorStop(1, hexA(p.col, 0)); ctx.fillStyle = g; ctx.fillRect(X - s * 3, Y - s * 3, s * 6, s * 6); }
    }
    add = add.filter(p => p.t < p.life);
    ctx.globalCompositeOperation = 'source-over';
    // UI 오버레이: 체력바·이름표
    for (const m of B.mons) {
      if (m.hp >= m.maxhp && m.grade === 'normal') continue;
      const w = ts * (m.boss ? 1.3 : 0.62), X = m.x * ts - w / 2, Y = m.y * ts - ts * (m.boss ? 1.05 : 0.6);
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(X - 1, Y - 1, w + 2, 5); ctx.fillStyle = m.grade === 'champion' ? '#5a78e8' : m.grade === 'normal' || m.grade === 'minion' ? '#b02020' : '#c89a3a'; ctx.fillRect(X, Y, w * Math.max(0, m.hp / m.maxhp), 3);
    }
    for (const t of B.towers) { const h = t.hero, pts = 0, X = t.x * ts, Y = t.y * ts + ts * 0.36; ctx.fillStyle = 'rgba(10,8,6,.85)'; ctx.fillRect(X - ts * 0.2, Y - ts * 0.09, ts * 0.4, ts * 0.18); ctx.strokeStyle = '#6a5636'; ctx.lineWidth = 1; ctx.strokeRect(X - ts * 0.2, Y - ts * 0.09, ts * 0.4, ts * 0.18); ctx.fillStyle = pts ? '#ffd860' : '#d8ccb0'; ctx.font = `700 ${Math.max(9, ts * 0.17)}px 'Noto Serif KR',serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(h.lvl + (pts ? '▲' : ''), X, Y + 1); }
  };
  G.D2R = R;
})(window);
