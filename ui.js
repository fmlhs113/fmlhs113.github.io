/* 마을지키기 — 화면 (마을·전투·저장·순위) */
{
  const D = window.MJD, E = window.MJE, R = window.D2R;
  const $ = s => document.querySelector(s);
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => { n = Math.floor(n); const SU = [[1e24, 'Y'], [1e21, 'Z'], [1e18, 'E'], [1e15, 'P'], [1e12, 'T']]; for (const [v, k] of SU) if (n >= v) return n >= v * 1000 ? n.toExponential(2) : (n / v).toFixed(2) + k; if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'; if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'; if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K'; return n.toLocaleString('ko-KR'); };
  // 알림 대기열: 동시에 3개까지, 나머지는 차례로
  const tq = []; let tOn = 0; const tNext = () => { while (tOn < 3 && tq.length) { const s = tq.shift(), d = document.createElement('div'); d.textContent = s; $('#toast').appendChild(d); tOn++; setTimeout(() => { d.remove(); tOn--; tNext(); }, tq.length > 2 ? 1600 : 2400); } };
  const toast = s => { if (tq.includes(s)) return; tq.push(s); tNext(); };
  /* ---------- 소리 (Web Audio 합성 · 파일 없음) ---------- */
  const SND = (() => { let ac = null, bg = null, lastHit = 0, lastKill = 0;
    const A = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } return ac; };
    const tone = (f, d, type, vol, f2) => { if (!save.opts.sfx) return; const c = A(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(vol || 0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.02); };
    const noise = (d, vol, hp) => { if (!save.opts.sfx) return; const c = A(); if (!c) return; const n = c.createBufferSource(), b = c.createBuffer(1, Math.floor(c.sampleRate * d), c.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length); n.buffer = b; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800; const g = c.createGain(); g.gain.value = vol || 0.05; n.connect(f).connect(g).connect(c.destination); n.start(); };
    return {
      hit: () => { const n = performance.now(); if (n - lastHit < 70) return; lastHit = n; noise(0.05, 0.025, 1800); },
      kill: () => { const n = performance.now(); if (n - lastKill < 90) return; lastKill = n; tone(180, 0.12, 'triangle', 0.05, 70); },
      boss: () => { tone(110, 0.9, 'sawtooth', 0.06, 55); tone(165, 0.9, 'sawtooth', 0.04, 82); },
      rune: () => { tone(880, 0.12, 'sine', 0.05); setTimeout(() => tone(1320, 0.18, 'sine', 0.05), 90); },
      relic: () => { [660, 880, 1100, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.05), i * 80)); },
      win: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.06), i * 110)); },
      lose: () => { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.06), i * 150)); },
      bgm: on => { if (!on) { if (bg) { try { bg.forEach(x => x.stop()); } catch (e) {} bg = null; } return; } const c = A(); if (!c || bg) return; const g = c.createGain(); g.gain.value = 0.018; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(g).connect(c.destination); bg = [55, 82.4, 110.5].map((f, i) => { const o = c.createOscillator(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07 + i * 0.03; lg.gain.value = 1.5; lfo.connect(lg).connect(o.frequency); lfo.start(); o.connect(lp); o.start(); return o; }); }
    }; })();
  const plainName = it => !it ? '' : it.uniq ? D.UNIQUES[it.uniq].name : it.set ? D.SETS[it.set].pieces[it.base][0] : it.rw ? D.RW[it.rw].name : (it.craft ? D.CRAFT[it.craft].n + ' ' : '') + D.BASES[it.base].name;
  const showModal = (h, wide) => { $('#mBody').classList.toggle('wide', !!wide); $('#mBody').innerHTML = h; $('#modal').classList.add('on'); };
  const hideModal = () => $('#modal').classList.remove('on');
  const CLASS_ORDER = ['sor', 'ama', 'nec', 'pal', 'bar', 'dru', 'asn', 'war'];
  const FLOOR_NAME = { f4: '4층', f3: '3층', f2: '2층', g: '성문 앞 (근접)' };

  /* ================= 저장 ================= */
  const KEY = 'mj-save-v1';
  let save = null, db = null, uid = null, userCap = null, writing = false, dirty = false, tmr = 0;
  try { const raw = localStorage.getItem(KEY); if (raw) save = E.fixSave(JSON.parse(raw)); } catch (e) { /* 없음 */ }
  if (!save) save = E.newSave();
  const setSt = t => ($('#saveSt').textContent = t);
  const persist = () => { save.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } clearTimeout(tmr); tmr = setTimeout(pushDb, 800); };
  const pushDb = async () => {
    if (!db || !uid) return; if (writing) { dirty = true; return; } writing = true; setSt('저장 중…');
    try { await db.doc('data/users/' + uid + '/mj').set(JSON.parse(JSON.stringify(save))); setSt('계정에 저장됨'); } catch (e) { setSt('이 기기에만 저장'); }
    writing = false; if (dirty) { dirty = false; pushDb(); }
  };
  const recData = () => { const hs = Object.values(save.heroes), pr = Object.assign({}, save.progs || {}, { [save.diff || 0]: { best: save.best } }), dn = E.dunState(save);
    return { wave: E.totalBest(save), rw: Object.keys(save.rwMade).length, diffMax: save.diffMax || 0, line: Object.values(save.slots).flat().filter(Boolean).map(id => { const o = save.heroes[id]; return o ? { id, l: o.lvl, g: o.grade || 0, w: plainName(E.itemBy(save, o.eq.w)), n: D.HERO_SLOTS.filter(k => o.eq[k]).length } : null; }).filter(Boolean).slice(0, 12), psk: (save.seasonHist || []).length ? save.seasonHist[save.seasonHist.length - 1].k : null, pss: (save.seasonHist || []).length ? save.seasonHist[save.seasonHist.length - 1].sc : 0, chd: save.chal && save.chal.d ? { k: save.chal.d.k, b: save.chal.d.best } : null, chw: save.chal && save.chal.w ? { k: save.chal.w.k, b: save.chal.w.best } : null, sk: save.season && save.season.k, ss: (save.season && save.season.sc) || 0, bests: Array.from({ length: Math.max(3, (save.diffMax || 0) + 1) }, (_, d) => d).map(d => (pr[d] && pr[d].best) || 0), myth: hs.filter(h => (h.grade || 0) >= 4).length, legend: hs.filter(h => (h.grade || 0) >= 3).length, heroes: hs.length, uniq: save.items.filter(x => x.uniq || x.set).length, dun: Math.max(0, ...Object.values(dn.tier || {})) - 1, anni: Math.max(0, ...(save.charms || []).filter(c => c.type === 'anni').map(c => c.v)), ach: Object.keys(save.ach || {}).length, reb: (save.reb && save.reb.count) || 0, title: save.title ? (D.ACH.find(a => a.id === save.title) || {}).t || '' : '', at: Date.now() }; };
  const pushRecord = async () => { if (!db || !uid) return; try { await db.doc('records/' + uid).set(recData()); } catch (e) { /* 권한 없음 */ } };
  (async () => {
    try {
      userCap = await window.claude?.use?.('user'); db = await window.claude?.use?.('db');
      if (userCap) uid = await userCap.id();
      if (!db || !uid) return;
      const snap = await db.doc('data/users/' + uid + '/mj').get();
      if (snap.exists) { const s = E.fixSave(JSON.parse(JSON.stringify(snap.data()))); if (s.at >= save.at) save = s; }
      setSt('계정에 저장됨'); render(); if (!snap.exists) pushDb();
    } catch (e) { setSt('이 기기에 저장'); }
  })();

  /* ================= 공용 표시 ================= */
  const itemName = it => { const upT = it.up ? ['', ' · 예외급', ' · 엘리트급', ' · 태고'][it.up] : ''; if (it.uniq) return `<span style="color:${D.UNIQ_COL}">${D.UNIQUES[it.uniq].name}</span> <span class="note">유니크${upT}</span>`; if (it.set) return `<span style="color:${D.SET_COL}">${D.SETS[it.set].pieces[it.base][0]}</span> <span class="note">세트${upT}</span>`; const rw = E.rwOf(it); if (rw) return `<span style="color:${D.GRADE_COL[it.grade || 0]}">${rw.name}</span> <span class="note">${D.GRADES[it.grade || 0]}</span>`; if (D.BASES[it.base].acc) return `<span style="color:${D.GRADE_COL[it.grade || 0]}">${D.BASES[it.base].name}</span> <span class="note">${D.GRADES[it.grade || 0]}</span>`; return `<span style="color:${it.craft ? D.CRAFT[it.craft].col : it.sock ? '#a8a8a8' : '#e8e0d0'}">${it.craft ? D.CRAFT[it.craft].n + ' ' : ''}${D.BASES[it.base].name}</span>${it.cor ? ' <span style="color:#d04040">✦</span>' : ''}`; };
  const fxText = fx => Object.entries(fx).map(([k, v]) => {
    const A = { auraCdr: '통찰 오라: 모든 영웅 쿨타임 −', auraAspd: '광신 오라: 모든 영웅 공격 속도 +', auraDmg: '전투 명령: 모든 영웅 피해 +', auraConv: '확신 오라: 적 화염·냉기·번개 저항 −', auraLitRes: '적 번개 저항 추가 −', auraColdRes: '적 냉기 저항 −', auraFireRes: '적 화염 저항 −', auraSlow: '신성한 냉기: 적 감속 ', auraLit: '신성한 충격: 성채 앞 번개 피해 ' };
    const lab = A[k] || (D.STAT_KO[k] || k) + ' ';
    const val = Math.round(v * 10) / 10;
    return A[k] ? lab + val + (k.includes('Res') || k === 'auraConv' ? '' : '%') : lab + (k.startsWith('res') || k === 'enemyRes' ? '+' : '+') + val;
  }).join(' · ');
  const ownerOf = w0 => w0 === 'castle' ? save.castle : w0 === 'merc' ? save.merc : w0.startsWith('m_') ? save.mercs[w0.slice(2)] : save.heroes[w0];
  const heroDmg = id => D.DMG_UNIT * D.lvMul(save.heroes[id].lvl) * D.HERO[id].atk.mul;

  /* ================= 성채 배치판 ================= */
  function renderKeep() {
    const k = $('#keep');
    let h = `<div class="fl"><div class="t"><span>${save.merc ? D.mercDef(save.merc).T.where : '망루'} (용병)</span></div><div class="slots" style="grid-template-columns:1fr"><button class="slot ${save.merc ? '' : 'empty'}" data-merc>${save.merc ? (M => `<b style="color:${M.T.color}">${esc(save.merc.name)}</b><span class="note">${M.T.act} ${M.T.name} · Lv ${save.merc.lvl} · ${M.T.atkName(M.e)}</span>`)(D.mercDef(save.merc)) : (E.unlocked(save, 'a1') ? '성채·용병 탭에서 고용' : `🔒 웨이브 ${D.UNLOCK.a1} 도달 시 용병 해금`)}</button></div></div>`;
    for (const f of ['f4', 'f3', 'f2', 'g']) {
      const ok = E.floorOk(save, f);
      h += `<div class="fl ${ok ? '' : 'lock'}"><div class="t"><span>${FLOOR_NAME[f]}</span>${ok ? '' : `<span class="note">성채 Lv ${D.FLOOR_UNLOCK[+f[1]]} 해금</span>`}</div><div class="slots">`;
      for (let i = 0; i < 3; i++) {
        const id = save.slots[f][i], H = id && D.HERO[id];
        h += H ? `<button class="slot" data-slot="${f}:${i}" ${ok ? '' : 'disabled'}><b style="color:${D.CLASSES[H.cls].color}">${H.name}</b><span class="note">Lv ${save.heroes[id].lvl}</span></button>` : `<button class="slot empty" data-slot="${f}:${i}" ${ok ? '' : 'disabled'}>+ 배치</button>`;
      }
      h += '</div></div>';
    }
    k.innerHTML = h;
    const w = Math.min(save.wave, D.MAX_WAVE), farm = save.opts.repeat && save.best > 0;
    $('#goBtn').textContent = farm ? `웨이브 ${Math.min(save.best, D.MAX_WAVE)} 반복` : save.best >= D.MAX_WAVE && save.wave > D.MAX_WAVE ? `액트${D.actOf(D.MAX_WAVE).n} 클리어 · 웨이브 ${D.MAX_WAVE} 재도전` : `웨이브 ${w} 시작`;
    const named = D.NAMED_WAVES[w];
    $('#goNote').textContent = named ? `${D.SUPER[named].name} 등장 웨이브` : w % 5 === 0 ? '챔피언 무리 등장 · 성소 활성' : '';
    { const ps = save.presets || []; $('#presetRow').innerHTML = `<span class="note">배치 프리셋</span>${[0, 1, 2].map(i => `<button class="sm" data-pload="${i}" ${ps[i] ? '' : 'disabled'} title="${ps[i] ? esc(ps[i].name) + ' 불러오기' + (ps[i].eq ? ' (장비 포함)' : '') : '비어 있음'}">${ps[i] ? esc(ps[i].name) + (ps[i].eq ? ' ⚔' : '') : '빈 칸 ' + (i + 1)}</button>`).join('')}<button class="sm" data-psave>현재 배치 저장</button>${ps.some(Boolean) ? '<button class="sm" data-pman>관리</button>' : ''}`; }
    { const cnt = {}; for (const id of Object.values(save.slots).flat()) if (id && save.heroes[id]) (cnt[D.HERO[id].cls] = cnt[D.HERO[id].cls] || new Set()).add(id);
      const act = Object.entries(cnt).filter(([, s]) => s.size >= 2); const el = $('#synRow'); if (el) el.innerHTML = act.length ? act.map(([c, s]) => `<span class="pill" title="${D.SYN[c].desc}${s.size < 3 ? ' (2명: 절반 효과)' : ''}" style="color:${D.CLASSES[c].color}">${D.SYN[c].name} ${s.size}/3</span>`).join('') : '<span class="note">같은 직업의 다른 빌드를 2~3명 배치하면 시너지</span>'; }
    $('#oAuto').classList.toggle('on', save.opts.auto); $('#oRepeat').classList.toggle('on', save.opts.repeat); $('#oSkill').classList.toggle('on', save.opts.autoSkill);
  }

  /* ================= 탭 ================= */
  let tab = 'town', selItem = null, rankCache = null;
  const HUBN = { battle: ['전투', '웨이브 진입'], dun: ['웨이포인트', '던전'], rank: ['게시판', '순위'], shop: ['상인', '상점'], hero: ['치유사', '영웅'], cube: ['대장장이', '큐브'], stash: ['창고', '장비'], castle: ['용병 대장', '성채·용병'], reb: ['현자', '환생'], relic: ['제단', '각인·성물'], chron: ['연대기', '룬·기록'], help: ['표지판', '도움말'] };
  { const st = document.createElement('style'); st.textContent = `
    .tabs{display:none!important}
    .toast{top:auto!important;bottom:14px;flex-direction:column-reverse!important}.toast div{font-family:'Noto Sans KR',sans-serif!important;font-size:12px;padding:3px 10px!important;border-radius:12px!important;opacity:.95;max-width:86vw;text-align:center}
    body.inbattle .toast{bottom:84px}
    @media (orientation:landscape) and (max-height:560px){
      .hub{min-height:240px}.hs{padding:2px 6px!important}.hs b{font-size:11.5px}.hs small{font-size:9.5px}.hubtip{font-size:10.5px;bottom:3px}
      #battle.on{display:grid!important;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto}
      #battle .hud{grid-column:1;flex-wrap:nowrap!important;overflow-x:auto;padding:3px 6px;gap:5px;scrollbar-width:none}#battle .hud::-webkit-scrollbar{display:none}
      #battle .hud button.sm{min-height:26px!important;padding:1px 7px!important;font-size:11.5px!important;flex:none}#battle .hud .pill{font-size:11px;padding:2px 7px;flex:none}#bShrine{display:none!important}#battle .hpbar{min-width:90px;flex:none}
      #battle #stage{grid-column:1;grid-row:2;min-height:0}
      #battle .skills{grid-column:1;grid-row:3;padding:3px 4px!important;gap:3px!important}
      body.inbattle .toast{bottom:10px}
    }
    .skills{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(56px,1fr));overflow:hidden!important}.skills .skb .note{font-size:8.5px;opacity:.85}.skb .skic{width:21px;height:21px;display:block;flex:none;pointer-events:none}.skb{border-left:3px solid var(--cc,#6a5636)!important}.skb .skn{color:#f0e0c0;font-weight:600}.skb .skh{display:none;color:var(--cc);font-weight:700}
    #battle.fitv .stage{flex:none!important}#battle.fitv .skills{flex:1;min-height:0;grid-template-columns:repeat(auto-fit,minmax(96px,1fr))!important;grid-auto-rows:minmax(52px,92px);align-content:center;gap:6px!important;padding:8px!important}
    #battle.fitv .skills .skb{max-width:none;min-height:52px;height:100%;font-size:11px;padding:3px 4px}#battle.fitv .skb .skic{width:40px;height:40px}#battle.fitv .skb .skh{display:block;font-size:11px}#battle.fitv .skills .skb .note{font-size:10px}.skills{gap:3px!important;padding:3px 4px!important}.skills .skb{width:100%;max-width:92px;justify-self:center;min-width:0;min-height:38px;padding:1px 2px;font-size:9.5px;line-height:1.1;gap:0!important}.skills .skb b{font-size:10.5px}.skills .skb b,.skills .skb span{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .rothint{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:5;background:rgba(0,0,0,.8);border:1px solid #6a5636;color:#ffe2a0;font-size:12px;padding:5px 12px;border-radius:14px;pointer-events:none;animation:say 4s ease forwards}
    @keyframes rot{0%,20%{transform:rotate(0)}50%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}
    .top h1{display:none!important}.top #saveSt{display:none!important}.top{flex-wrap:nowrap!important;gap:6px!important;overflow:hidden}.top .pill{padding:3px 8px;font-size:12px}@media(max-width:420px){.top .pill{padding:2px 6px;font-size:11px}}.top .hideact{display:none!important}
    #hSfx,#hBgm,#hBak{display:none!important}.hs.tap{transform:translate(-50%,0) scale(1.12);border-color:#ffe2a0!important;box-shadow:0 0 14px #ffb040}#hubCv{cursor:pointer}
    #bSet{display:none}@media(max-width:700px){#bSet{display:inline-block}#bCut,#bHq,#bNum{display:none!important}}
    body.inhub #view{padding:0}body.inhub .wrap{padding:0;max-width:none}
    .hub{position:relative;height:calc(100vh - 64px);height:calc(100dvh - 64px);min-height:420px;overflow:hidden;border-top:2px solid #5a4628;background:#0a0807}
    .hub canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
    .hs{position:absolute;transform:translate(-50%,0);min-height:0!important;padding:3px 8px!important;background:rgba(8,6,4,.72)!important;border:1px solid #6a5636!important;border-radius:14px!important;display:flex;flex-direction:column;align-items:center;line-height:1.15;z-index:2;box-shadow:0 2px 6px #000}
    .hs{white-space:nowrap}.hs b{font-family:'Noto Serif KR',serif;color:#ffe2a0;font-size:13px}.hs i.dot{position:absolute;right:-4px;top:-4px;width:11px;height:11px;border-radius:50%;background:#ff3a2a;border:2px solid #1a0a06;box-shadow:0 0 8px #ff4020;animation:dotp 1.4s ease-in-out infinite}@keyframes dotp{50%{transform:scale(1.25)}}.hs small{font-size:10.5px;color:#c8b890}.hs:active{transform:translate(-50%,0) scale(.94)}.hs:hover{border-color:#d8b45a!important}.hs.tuthl{animation:tuth 1s ease-in-out infinite;border-color:#ffd070!important}@keyframes tuth{50%{box-shadow:0 0 16px #ffb040}}
    .hubhd{position:absolute;left:10px;top:8px;z-index:2;display:flex;flex-direction:column;text-shadow:0 1px 3px #000}.hubhd b{font-family:'Noto Serif KR',serif;font-size:20px;color:#ffe2a0}.hubhd span{font-size:12px;color:#d8c8a0}
    .hubtip{position:absolute;left:8px;right:8px;bottom:6px;z-index:2;font-size:11.5px;color:#d8c8a0;background:rgba(0,0,0,.55);border-radius:4px;padding:3px 8px;text-align:center;pointer-events:none}
    .hubsay{position:absolute;z-index:3;transform:translate(-50%,-240%);max-width:62%;background:#f0e6cc;color:#2a1c0c;font-size:12px;padding:5px 9px;border-radius:8px;opacity:0;pointer-events:none;box-shadow:0 2px 6px #000}.hubsay.on{animation:say 4.5s ease}
    @keyframes say{0%{opacity:0}8%{opacity:1}85%{opacity:1}100%{opacity:0}}
    .backbar{display:flex;align-items:center;gap:8px;margin:0 0 10px;padding:6px 8px;border:1px solid #5a4628;border-radius:4px;background:linear-gradient(180deg,#2a2018,#120e0a)}.backbar b{font-family:'Noto Serif KR',serif;color:#ffe2a0;font-size:17px}
    .waveband{position:absolute;left:0;right:0;top:28%;z-index:5;text-align:center;pointer-events:none;background:linear-gradient(90deg,transparent,rgba(0,0,0,.75) 20%,rgba(0,0,0,.75) 80%,transparent);padding:10px 0;animation:wb 1.9s ease forwards}
    .waveband small{display:block;color:#e8c890;letter-spacing:3px;font-size:13px}.waveband b{font-family:'Noto Serif KR',serif;font-size:30px;color:#ffe2a0;text-shadow:0 0 12px #a05000}.waveband i{display:block;font-style:normal;color:#ff8060;font-size:13px}
    @keyframes wb{0%{opacity:0;transform:translateX(-30px)}15%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0;transform:translateX(30px)}}
    .vflag{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;background:rgba(0,0,0,.35)}.vflag b{font-family:'Noto Serif KR',serif;font-size:34px;color:#ffe2a0;text-shadow:0 0 16px #c08000,0 2px 4px #000;animation:vf .5s ease-out}
    .vflag .flag{width:70px;height:90px;background:linear-gradient(180deg,#a01818,#600808);clip-path:polygon(0 0,100% 0,100% 100%,50% 80%,0 100%);border-top:6px solid #d8b45a;box-shadow:0 0 20px #000;animation:fd .5s cubic-bezier(.2,1.5,.5,1)}
    @keyframes fd{from{transform:translateY(-120px)}to{transform:none}}@keyframes vf{from{opacity:0;transform:scale(1.4)}to{opacity:1;transform:none}}
    .cut{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;gap:18px;background:radial-gradient(ellipse at 40% 50%,rgba(60,0,0,.55),rgba(0,0,0,.88) 70%);cursor:pointer;animation:cutin .35s ease-out}.cut.out{opacity:0;transition:opacity .35s}.cut canvas{width:220px;height:220px}.cut div{display:flex;flex-direction:column;gap:4px}.cut small{font-family:'Noto Serif KR',serif;letter-spacing:6px;color:#e8a080;font-size:15px}.cut b{font-family:'Noto Serif KR',serif;font-size:42px;color:#ffd080;text-shadow:0 0 20px #c03000,0 2px 4px #000}@keyframes cutin{from{opacity:0}to{opacity:1}}@media(max-width:600px){.cut{flex-direction:column;gap:4px}.cut canvas{width:140px;height:140px}.cut b{font-size:28px}}
  `; document.head.appendChild(st); }
  const hubLbl = id => { const m = (save.opts && save.opts.hubLbl) || 0, [p, n] = HUBN[id]; return m === 1 ? `<b>${n}</b><small>${p}</small>` : m === 2 ? `<b>${n}</b>` : `<b>${p}</b><small>${n}</small>`; };
  const MOB = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches), DPR = () => Math.min(2, window.devicePixelRatio || 1);
  const hqOn = () => save.opts.hq !== false;
  const goTab = t => { tab = t; document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === t)); renderTab(); window.scrollTo(0, 0); };
  // 장소 알림 점: 할 수 있는 일이 있을 때
  const hubDots = () => { const o = {}, own = Object.keys(save.heroes);
    o.hero = own.some(id => save.heroes[id].lvl < 9999 && save.gold >= D.lvCost(save.heroes[id].lvl));
    o.castle = save.gold >= D.castleCost(save.castle.lvl);
    { const st = E.dunState(save); o.dun = D.DUNGEONS.some(d => E.dunOpen(save, d.id) && st.left[d.id] > 0) || Object.keys(D.UBER).some(id => E.uberOpen(save, id) && E.uberState(save)[id] > 0); }
    o.stash = save.items.some(it => it.uid > (save.seenUid || 0));
    o.reb = E.rebGain(save) > 0 && (save.best || 0) >= D.REB_MIN;
    { const st = E.dunState(save), eg = save.engr || {}; o.relic = D.DUNGEONS.some(d => (st.tokens[d.id] || 0) >= D.engrCost(eg[d.id] || 0)); }
    { const q = E.daily(save); o.battle = D.DAILY.some(x => (q.p[x.id] || 0) >= x.need && !q.got[x.id]) || (D.DAILY.every(x => q.got[x.id]) && !q.all); }
    o.shop = (E.daily(save).rb || 0) === 0 && (save.shards || 0) >= D.relicBoxCost(0);
    return o; };
  function viewHub() { const A = D.actOf(Math.min(save.wave, D.MAX_WAVE)), k = E.chalKey('d'), tip = TIPS[parseInt(k.replace(/-/g, ''), 10) % TIPS.length];
    return `<div class="hub" id="hub"><canvas id="hubCv"></canvas>${(dots => Object.keys(HUBN).map(id => `<button class="hs" data-go="${id}" id="hs_${id}">${hubLbl(id)}${dots[id] ? '<i class="dot"></i>' : ''}</button>`).join(''))(hubDots())}<div class="hubsay" id="hubSay"></div><div class="hubtip">오늘의 팁 · ${tip}</div></div>`; }
  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); renderTab(); }));
  function render() {
    { const got = E.checkAch(save); if (got.length) { persist(); got.forEach((a, i) => setTimeout(() => toast(`업적 달성: ${a.name} · ◆ +${D.ACH_REWARD}`), 300 + i * 900)); } }
    { const tt = save.title && D.ACH.find(a => a.id === save.title); $('#tTitle').style.display = tt ? '' : 'none'; if (tt) $('#tTitle').textContent = '「' + tt.t + '」'; } { const A = D.actOf(Math.min(save.wave, D.MAX_WAVE)); $('#tAct').textContent = `액트${A.n} ${A.name} · ${D.dif(save.diff || 0).n}`; } $('#tGold').textContent = fmt(save.gold); $('#tBest').textContent = save.best; $('#tShard').textContent = save.shards || 0; const cb = document.querySelector('[data-tab=cube]'); if (cb) cb.textContent = E.unlocked(save, 'cube') ? '큐브' : '큐브 🔒'; renderKeep(); renderTab(); }
  function renderTab() {
    const v = $('#view');
    $('#wrap').classList.toggle('solo', tab !== 'battle'); document.body.classList.toggle('inhub', tab === 'town');
    if (tab === 'town') { v.innerHTML = viewHub(); return; }
    const back = `<div class="backbar"><button class="sm" data-go="town">← 마을</button><b>${(HUBN[tab] || ['', ''])[0]}</b><span class="note">${(HUBN[tab] || ['', ''])[1]}</span></div>`;
    if (tab === 'battle') v.innerHTML = back + viewWave();
    if (tab === 'hero') v.innerHTML = viewHero();
    if (tab === 'castle') v.innerHTML = viewCastle();
    if (tab === 'stash') v.innerHTML = viewStash();
    if (tab === 'cube') v.innerHTML = E.unlocked(save, 'cube') ? viewCube() : `<div class="card lockc"><h3>🔒 호라드림 큐브</h3><p>웨이브 ${D.UNLOCK.cube} 도달 시 해금 · 현재 최고 ${save.best}</p><p class="note">해금되면 룬 3개 → 상위 룬, 보석 3개 → 상위 보석 합성 가능. 그 전에 얻은 룬·보석은 창고에 쌓임.</p></div>`;
    if (tab === 'dun') v.innerHTML = viewDun();
    if (tab === 'shop') v.innerHTML = viewShop();
    if (tab === 'reb') v.innerHTML = viewReb();
    if (tab === 'relic') v.innerHTML = viewRelic();
    if (tab === 'stash') { const mx = save.items.reduce((a, it) => Math.max(a, it.uid), 0); if (mx > (save.seenUid || 0)) { save.seenUid = mx; persist(); } }
    if (tab === 'chron') v.innerHTML = viewChron();
    if (tab === 'rank') viewRank();
    if (tab === 'help') v.innerHTML = viewHelp();
    addBack();
  }
  const KIND = { bolt: '단일', multi: '다중', aoe: '폭발', chain: '연쇄', line: '관통', nova: '주변', melee: '근접' };
  const eqBtn = (who, slot, uid) => { const it = uid && E.itemBy(save, uid); return `<button class="eqb" data-eq="${who}:${slot}">${itemIcon(D, it || null, 30, slot)}<span>${D.SLOT_KO[slot]}: ${it ? itemName(it) : '<span class="note">없음</span>'}</span></button>`; };
  function viewHero() {
    const cost = D.hireCost(E.hireCount(save));
    let h = `<p class="note" style="margin:0 0 8px">고용 영웅 ${Object.keys(save.heroes).length}/24 · 다음 고용 비용 ${fmt(cost)} 골드 · 같은 직업의 다른 빌드는 함께 출전 가능</p><div class="heroes">`;
    for (const c of CLASS_ORDER) for (const H of D.HEROES.filter(x => x.cls === c)) {
      const own = save.heroes[H.id], col = D.CLASSES[H.cls].color, a = H.atk, sk = H.sk;
      const lvC = own ? D.lvCost(own.lvl) : 0, slot = own && E.slotOf(save, H.id);
      const cnt = typeof sk.n === 'function' ? sk.n(own ? own.lvl : 1) : null;
      h += `<div class="card hc"><div class="nm"><span class="dot" style="background:${col}"></span>${own ? `<button class="lnk" data-hinfo="${H.id}" style="color:${col}">${H.name} ›</button>` : `<b>${H.name}</b>`}${own ? `<span class="pill" style="color:${D.GRADE_COL[own.grade || 0]};border-color:${D.GRADE_COL[own.grade || 0]}">${D.GRADES[own.grade || 0]}</span><span class="stars">${'★'.repeat(own.star || 0)}<i>${'★'.repeat(5 - (own.star || 0))}</i></span>` : ''}<span class="tag">${H.melee ? '근접·성문 앞' : '원거리·성채'}</span></div>
        <div class="note">기본: ${KIND[a.kind]} ${a.elem === 'rand' ? '무작위 속성' : a.elem === 'tri' ? '화염·냉기·번개' : D.ELEM_KO[a.elem]}${own ? ' · 피해 ' + fmt(heroDmg(H.id)) : ''} · ${a.cd}초</div>
        <div class="note"><span style="color:#ffe2a0">${sk.name}</span> (${sk.cd}초): ${sk.desc}${cnt !== null ? ` · 현재 ${cnt}${sk.id === 'summon' && sk.unit === 'bear' ? '마리 늑대' : sk.id === 'meteor' ? '발' : ''}` : ''}</div>
        ${H.passive ? `<div class="note" style="color:#c8e0a0">패시브: ${H.passive === 'aura' ? `${H.auraName} — 같은 층·위아래 층 피해 +${H.pv}%` : H.passive === 'allAura' ? `${H.auraName} — 모든 영웅 피해 +${H.pv}%` : H.passive === 'insight' ? `내면의 눈 — 적 물리 저항 −${H.pv}` : '악마 1마리가 들판에서 상주'}</div>` : ''}
        ${own ? `<div class="row"><span>Lv <b style="color:#ffe2a0">${own.lvl}</b></span><span class="note">${slot ? FLOOR_NAME[slot[0]] + ' 배치' : '대기'}</span>${(save.diff || 0) >= 1 ? `<span class="pill" title="난이도 보정 (${D.dif(save.diff).n})" style="font-size:11px;color:${D.balDiff(H.id, save.diff) >= 1 ? '#9ad07a' : '#e08a6a'}">${D.dif(save.diff).n.split(' ')[0].slice(0, 2)} ×${+D.balDiff(H.id, save.diff).toFixed(1)}</span>` : ''}<span style="flex:1"></span><button class="sm" data-hinfo="${H.id}">상세</button><button class="pri sm" data-up="hero:${H.id}">업그레이드</button></div>
          <button class="eqsum" data-hinfo="${H.id}">장비 ${D.HERO_SLOTS.filter(k => own.eq[k]).length}/10 · ${own.eq.w ? itemName(E.itemBy(save, own.eq.w)) : '<span class="note">무기 없음</span>'}</button>`
        : `<button data-hire="${H.id}" ${save.gold >= cost ? '' : 'disabled'}>고용 · ${fmt(cost)} 골드</button>`}</div>`;
    }
    return h + '</div>';
  }
  function viewCastle() {
    const c = save.castle, st = E.stats(save).castle, cc = D.castleCost(c.lvl), nf = [3, 4].find(f => c.lvl < D.FLOOR_UNLOCK[f]);
    const m = save.merc;
    return `<div class="heroes">
      <div class="card hc"><h3>성채 Lv ${c.lvl}</h3>${(() => { const cv = E.castleView(save), base = D.castleHp(c.lvl); return `<div class="note">최대 체력 ${fmt(cv.max)}${cv.max > base * 1.005 ? ` (기본 ${fmt(base)} × ${(cv.max / base).toFixed(2)} · 장비·성물·각인·환생 성벽)` : ''}</div>
        <div class="note">물리 피해 감소 ${Math.round(cv.physRed)}% · 저항 화염 ${Math.round(cv.res.fire)} 냉기 ${Math.round(cv.res.cold)} 번개 ${Math.round(cv.res.lit)} 독 ${Math.round(cv.res.poi)} <span style="opacity:.7">(최대 ${D.CAP.res})</span></div>`; })()}
        ${nf ? `<div class="note">다음 해금: ${nf}층 (Lv ${D.FLOOR_UNLOCK[nf]})</div>` : ''}
        <button class="pri" data-up="castle:castle">성채 업그레이드</button><div class="eq">${eqBtn('castle', 'g', c.eq.g)}</div></div>
      <div class="card hc" style="grid-column:span 2"><h3>용병 <span class="note">3종 각각 고용·육성 · 출전은 1명</span></h3>
        <div class="mercs">${Object.entries(D.MERCS).map(([k, T]) => { const mm = save.mercs[k], on = save.mercSel === k, me = mm && D.mercDef(mm); return `<div class="card mc" style="${on ? `border-color:${T.color};box-shadow:0 0 0 1px ${T.color} inset` : ''}"><div class="row" style="justify-content:space-between"><b style="color:${T.color}">${T.act} · ${T.name}</b>${mm ? `<span class="pill">Lv <b>${mm.lvl}</b></span>` : ''}</div><span class="note">${T.where} · ${T.range}</span><span class="note">${k === 'a1' ? '사거리 가장 김 · 딜 약함' : k === 'a3' ? '광역 마법 · 딜 중간' : '사거리 짧음 · 딜 가장 강함 · 기절'}</span>
          ${mm ? `<div class="row">${T.elems.length > 1 ? T.elems.map(e => `<button class="sm ${me.e === e ? 'pri' : ''}" data-msel="${k}:${e}">${T.atkName(e)}</button>`).join('') : `<span class="note">${T.atkName('phys')}</span>`}</div>
          <div class="row"><button class="sm ${on ? '' : 'pri'}" data-msel="${k}" ${on ? 'disabled' : ''}>${on ? '출전 중' : '출전'}</button><button class="pri sm" data-up="merc:${k}">업그레이드</button></div>`
          : E.unlocked(save, k) ? `<div class="row"><button class="pri sm" data-mhire="${k}:${T.elems[0]}" ${save.gold >= 1000 ? '' : 'disabled'}>고용 · 1,000 골드</button></div>` : `<div class="lockb">🔒 웨이브 ${D.UNLOCK[k]} 도달 시 해금 <span class="note">(최고 ${save.best})</span></div>`}</div>`; }).join('')}</div>
        ${m ? `<h3 style="margin:10px 0 4px;font-size:15px">출전 용병 장비 · <span style="color:${D.mercDef(m).T.color}">${esc(m.name)}</span></h3>
          <div class="eq">${eqBtn('merc', 'w', m.eq.w)}${eqBtn('merc', 'h', m.eq.h)}</div><div class="eq">${eqBtn('merc', 'a', m.eq.a)}</div>
          <p class="note" style="margin:0">장비는 용병마다 따로 보관. 다른 용병 장비를 바꾸려면 그 용병을 출전시킨 뒤 변경. 무한·통찰 같은 오라는 출전 용병 것만 적용.</p>` : ''}</div>
      ${(save.diffMax || 0) >= 3 ? `<div class="card hc"><h3>고통 결계 <span class="note">고통 속성 1개씩 효과 절반 · 각 ◆ ${D.WARD_COST} · 영구</span></h3><div class="row" style="flex-wrap:wrap;gap:6px">${D.AFFIX.map(a => (save.wards || {})[a.id] ? `<span class="pill" style="color:${a.c};border-color:${a.c}">${D.WARDS[a.id]} ✓</span>` : `<button class="sm" data-ward="${a.id}" ${(save.shards || 0) >= D.WARD_COST ? '' : 'disabled'} title="${a.d}">${D.WARDS[a.id]} (${a.n})</button>`).join('')}</div></div>` : ''}</div>`;
  }
  function bestFor(it) {
    const st = D.BASES[it.base].slot; if (st === 'g') return '';
    const deployed = Object.values(save.slots).flat().filter(Boolean), out = [];
    for (const id of deployed) { const slots = st === 'r' ? ['r1', 'r2'] : [st]; if (!E.canEquip(it, id, slots[0])) continue; if (st === 's') { const w = save.heroes[id].eq.w && E.itemBy(save, save.heroes[id].eq.w); if (w && D.TWO_HAND.includes(w.base)) continue; }
      const base = E.heroDetail(save, id).dps; let best = -1e9, bs = slots[0]; for (const sl of slots) { const v = dpsWith(id, sl, it.uid); if (v > best) { best = v; bs = sl; } } out.push({ id, pc: base ? (best / base - 1) * 100 : 0, sl: bs }); }
    out.sort((a, b) => b.pc - a.pc);
    return out.length ? `<div class="note" style="margin:4px 0">배치된 영웅이 끼면: ${out.slice(0, 4).map(o => `<button class="sm" data-eqpick="${it.uid}" data-eqwho="${o.id}:${o.sl}" style="color:${o.pc > 0.5 ? '#8fe07a' : o.pc < -0.5 ? '#ff7060' : ''}">${D.HERO[o.id].name} ${o.pc > 0 ? '+' : ''}${o.pc.toFixed(1)}%</button>`).join(' ')}</div>` : '';
  }
  function itemDetail(it) {
    const rw = E.rwOf(it), who = E.equippedBy(save, it.uid);
    const slotType = D.BASES[it.base].slot;
    const fx = E.itemFx(it, slotType);
    let socks = ''; for (let i = 0; i < it.sock; i++) { const x = it.ins[i]; socks += `<div class="sock" style="${x ? (x.t === 'rune' ? 'color:#ff9a3a;border-color:#a06020' : `background:radial-gradient(${D.GEM_COL[x.g]},#111);border-color:${D.GEM_COL[x.g]}`) : ''}">${x ? (x.t === 'rune' ? D.RUNES[x.r] : '') : ''}</div>`; }
    const whoName = who ? (who[0] === 'castle' ? '성채' : who[0] === 'merc' ? '용병' : who[0].startsWith('m_') ? D.MERCS[who[0].slice(2)].name + ' (대기)' : D.HERO[who[0]].name) : null;
    const acc = D.BASES[it.base].acc, pair = E.pairOf(save, it);
    return `<div class="card" style="margin-bottom:8px"><div class="ihead">${itemIcon(D, it, 72)}<div><h3 style="font-size:18px">${itemName(it)}</h3><span class="note">${D.BASES[it.base].name}${acc ? ' · 장신구' : ' · ' + it.sock + '소켓'}${whoName ? ' · ' + whoName + ' 장착 중' : ''}</span></div></div>
      ${acc || it.uniq || it.set ? '' : `<div class="socks">${socks || '<span class="note">소켓 없음</span>'}</div>`}
      ${it.set ? `<p class="note" style="margin:2px 0;color:${D.SET_COL}">${D.SETS[it.set].name} 세트 효과 (같은 영웅이 착용): ${D.SETS[it.set].bonus.map(([n, fx]) => n + '개 ' + fxText(fx)).join(' / ')}</p>` : ''}${it.uniq ? '<p class="note" style="margin:2px 0">유니크: 효과 고정 · 합성 불가</p>' : ''}
      ${rw ? `<p class="note" style="margin:2px 0">룬: ${rw.runes.join(' · ')} · 보유 효과: ${fxText(Object.fromEntries(Object.entries(rw.own).map(([k, v]) => [k, v * D.GRADE_OWN[it.grade || 0]])))}</p>` : ''}
      ${it.craft ? `<p class="note" style="margin:2px 0;color:${D.CRAFT[it.craft].col}">제작 장비: ${D.CRAFT[it.craft].n}</p>` : ''}${it.cor ? `<p class="note" style="margin:2px 0;color:#d04040">타락됨: ${it.cor.k === 'brick' ? '망가짐 (효과 −20%)' : it.cor.k === 'mod' ? D.CORRUPT_MODS[it.cor.mod].t : it.cor.k === 'sock' ? '소켓 추가' : '변화 없음'}</p>` : ''}
      <p style="margin:4px 0">${Object.keys(fx).length ? fxText(fx) : '<span class="note">효과 없음</span>'}</p>${who ? '' : bestFor(it)}
      <div class="row">${!rw && it.ins.length < it.sock ? '<button class="sm" data-ins="rune">룬 넣기</button><button class="sm" data-ins="gem">보석 넣기</button>' : ''}
        ${it.sock === 0 && !rw && !acc && !it.uniq && !it.set ? `<button class="sm" data-hammer ${save.hammers > 0 ? '' : 'disabled'}>소켓 망치 (${save.hammers})</button>` : ''}
        ${(rw || acc) && !it.uniq && !it.set && (it.grade || 0) < 4 ? `<button class="sm" data-merge ${pair ? '' : 'disabled'}>등급 합성 · ${fmt(D.GRADE_COST[it.grade || 0])}${(it.grade || 0) === 3 ? ' + 조드' : ''}</button>` : ''}
        ${!acc && !it.cor ? `<button class="sm" data-cor ${(save.shards || 0) >= D.CORRUPT_COST ? '' : 'disabled'} title="되돌릴 수 없음">타락 · ◆${D.CORRUPT_COST}</button>` : ''}
        ${who ? '<button class="sm" data-unequip>해제</button>' : ''}
        <button class="sm" data-lock>${it.locked ? '🔒 잠금 해제' : '잠금'}</button><button class="sm" data-discard ${it.locked ? 'disabled' : ''}>버리기</button></div>
      ${(rw || acc) && !it.uniq && !it.set && !pair && (it.grade || 0) < 4 ? `<p class="note" style="margin:4px 0 0">같은 ${acc ? '종류' : '룬워드'}·같은 등급 하나가 더 있으면 합성 가능 (장착 해제 상태)</p>` : ''}</div>`;
  }
  let stashTab = 'all', stashSort = 'grade', stashFree = false;
  function bulkModal(maxG) {
    const plan = E.bulkPlan(save, maxG);
    showModal(`<h3>일괄 승급</h3><p class="note">장착 안 한 장비만 사용. 잠금·룬워드·유니크·세트는 제외.<br>장신구: 같은 종류·같은 등급 3개 → 다음 등급 1개 (전설 3개 → 신화는 조드 1개 추가)<br>빈 소켓 장비: 같은 종류 3개 → 최대 소켓 1개</p>
      <div class="row" style="margin:6px 0"><span class="note">어디까지 올릴지</span>${[1, 2, 3, 4].map(g => `<button class="sm ${maxG === g ? 'pri' : ''}" data-bulk="${g}" style="color:${maxG === g ? '' : D.GRADE_COL[g]}">${D.GRADES[g]}까지</button>`).join('')}</div>
      <table><tbody>${plan.map(p => p.kind === 'acc' ? `<tr><td>${itemIcon(D, { base: p.base, grade: p.g + 1, ins: [] }, 24)}</td><td>${D.BASES[p.base].name} <span style="color:${D.GRADE_COL[p.g]}">${D.GRADES[p.g]}</span> → <b style="color:${D.GRADE_COL[p.g + 1]}">${D.GRADES[p.g + 1]}</b></td><td class="n">약 ${p.k}회</td></tr>` : `<tr><td>${itemIcon(D, { base: p.base, sock: D.BASES[p.base].max, ins: [] }, 24)}</td><td>${D.BASES[p.base].name} 3개 → ${D.BASES[p.base].max}소켓</td><td class="n">${p.k}회</td></tr>`).join('') || '<tr><td class="note">승급할 장비가 없음</td></tr>'}</tbody></table>
      <div class="row" style="margin-top:8px"><button class="pri" data-bulkgo="${maxG}" ${plan.length ? '' : 'disabled'}>승급 실행</button><button data-close>닫기</button></div>`);
  }
  function viewStash() {
    const TABS = [['all', '전체'], ['w', '무기'], ['h', '투구'], ['a', '갑옷'], ['s', '방패'], ['gl', '장갑'], ['b', '허리띠'], ['bo', '장화'], ['r', '반지'], ['am', '목걸이'], ['g', '성문']];
    const SORTS = [['grade', '등급순'], ['sock', '소켓순'], ['new', '최신순'], ['name', '이름순']];
    const cnt = k => save.items.filter(x => k === 'all' || D.BASES[x.base].slot === k).length;
    const rank = x => (x.rw ? 10 : 0) + (x.rw || D.BASES[x.base].acc ? (x.grade || 0) * 2 : 0) + (D.BASES[x.base].acc ? 1 : 0);
    let items = save.items.filter(x => (stashTab === 'all' || D.BASES[x.base].slot === stashTab) && (!stashFree || !E.equippedBy(save, x.uid)));
    const nm = x => (x.rw ? E.rwOf(x).name : D.BASES[x.base].name);
    items.sort(stashSort === 'sock' ? (a, b) => b.sock - a.sock || rank(b) - rank(a) : stashSort === 'new' ? (a, b) => b.uid - a.uid : stashSort === 'name' ? (a, b) => nm(a).localeCompare(nm(b), 'ko') || rank(b) - rank(a) : (a, b) => rank(b) - rank(a) || b.sock - a.sock || b.uid - a.uid);
    const bar = `<div class="stabs">${TABS.filter(([k]) => k === 'all' || cnt(k)).map(([k, n]) => `<button class="sm ${stashTab === k ? 'pri' : ''}" data-stab="${k}">${k === 'all' ? '' : itemIcon(D, null, 18, k === 'r' ? 'r1' : k)}${n} <span class="note">${cnt(k)}</span></button>`).join('')}</div>
      <div class="row" style="margin:6px 0"><span class="note">정렬</span>${SORTS.map(([k, n]) => `<button class="sm ${stashSort === k ? 'pri' : ''}" data-ssort="${k}">${n}</button>`).join('')}<label class="note" style="display:flex;gap:4px;align-items:center;margin-left:auto"><input type="checkbox" data-sfree ${stashFree ? 'checked' : ''}>장착 안 한 것만</label></div>`;
    const it = selItem && E.itemBy(save, selItem);
    let h = it ? itemDetail(it) : '<p class="note">장비를 고르면 룬·보석을 넣거나 장착할 수 있음. 룬을 원작 순서대로 소켓 수만큼 넣으면 룬워드 완성.</p>';
    const cap = E.stashCap(save), sc = D.stashCost(save.stashExt || 0);
    h += `<div class="shopbar"><h3 style="margin:6px 0">장비 ${save.items.length}/${cap}</h3><button class="sm" data-bsell="0">일반 일괄 정리</button><button class="sm" data-bsell="1">레어 이하 정리</button><button class="sm" data-bsell="2">에픽 이하 정리</button>${save.items.length >= cap ? '<span class="pill" style="color:#ff7060">창고 가득 참 · 새 장비는 골드로 자동 판매 (유니크·세트 제외)</span>' : ''}<button class="sm pri" data-bulk="2">일괄 승급</button><button class="sm" data-bstash ${(save.shards || 0) >= sc ? '' : 'disabled'}>창고 +${D.STASH_STEP}칸 · ◆ ${sc}</button></div>${bar}<div class="row" style="margin:0 0 6px"><span class="note">보기</span><button class="sm ${save.opts.invGrid !== false ? 'pri' : ''}" data-invg="1">격자</button><button class="sm ${save.opts.invGrid === false ? 'pri' : ''}" data-invg="0">목록</button></div>${save.opts.invGrid !== false ? `<div class="invg">${items.map(x => { const w = E.equippedBy(save, x.uid); return `<button class="gi ${x.uid === selItem ? 'sel' : ''} ${w ? 'eq' : ''}" data-item="${x.uid}" title="${esc(plainName(x))}${w ? ' · 장착' : ''}">${itemIcon(D, x, 58)}${w ? '<i>E</i>' : ''}</button>`; }).join('')}${stashTab === 'all' ? '<span class="ge"></span>'.repeat(Math.max(0, cap - save.items.length)) : ''}</div>` : ''}<div class="inv" ${save.opts.invGrid !== false ? 'style="display:none"' : ''}>${items.map(x => { const w = E.equippedBy(save, x.uid); return `<button class="it ${x.uid === selItem ? 'sel' : ''}" data-item="${x.uid}">${itemIcon(D, x, 46)}<span class="tx"><span>${itemName(x)}</span><span class="note">${D.BASES[x.base].name}${D.BASES[x.base].acc ? '' : ' · ' + x.sock + '소켓'}${x.ins.length && !x.rw ? ` (${x.ins.length} 채움)` : ''}${w ? ' · 장착' : ''}</span></span></button>`; }).join('') || '<span class="note">아직 없음. 몬스터를 처치하면 떨어짐</span>'}</div>`;
    h += `<h3 style="margin:10px 0 6px">룬 <span class="note">소켓 망치 ${save.hammers}</span></h3><div class="runes">${D.RUNES.map((r, i) => save.runes[i] ? `<div class="card rn">${r} <span class="c">${save.runes[i]}</span></div>` : '').join('') || '<span class="note">없음</span>'}</div>`;
    h += `<h3 style="margin:10px 0 6px">보석</h3><div class="gemg"><span></span>${D.GEM_Q.map(q => `<span class="note">${q}</span>`).join('')}${D.GEMS.map(g => `<span class="gn" style="--gc:${D.GEM_COL[g]}">${D.GEM_KO[g]}</span>${save.gems[g].map(c => `<span class="gc" style="--gc:${D.GEM_COL[g]}">${c || '·'}</span>`).join('')}`).join('')}</div>`;
    return h;
  }
  function viewCube() {
    const rcp = D.CUBE_ITEM.map(r => { const have = E.cubeHave(save, r), mats = r.runes.map(n => `<span class="rune" style="${save.runes[D.RI(n)] > 0 ? '' : 'opacity:.4'}">${n}</span>`).concat(r.gem ? [`<span style="color:${D.GEM_COL[r.gem[0]]};${save.gems[r.gem[0]][r.gem[1]] > 0 ? '' : 'opacity:.4'}">${D.GEM_Q[r.gem[1]]} ${D.GEM_KO[r.gem[0]]}</span>`] : []).concat(r.gems3 ? [`${D.GEM_Q[r.gems3]} 보석 3개`] : []).join(' + '), cnt = save.items.filter(r.need).length;
      return `<tr><td><b>${r.name}</b><div class="note">${r.desc}</div></td><td>${mats} + 장비</td><td class="n">${cnt}개</td><td><button class="sm" data-cubeitem="${r.id}" ${have && cnt ? '' : 'disabled'}>선택</button></td></tr>`; }).join('');
    const recipeCard = `<div class="card" style="margin-bottom:8px"><h3>장비 레시피</h3><table><thead><tr><th>레시피</th><th>재료</th><th class="n">대상</th><th></th></tr></thead><tbody>${rcp}</tbody></table></div>`;
    let h = '<div class="card" style="margin-bottom:8px"><h3>룬 합성 (원작 큐브 레시피)</h3><table><thead><tr><th>재료</th><th>결과</th><th class="n">보유</th><th></th></tr></thead><tbody>';
    let any = false;
    for (let i = 0; i < 32; i++) {
      if (!save.runes[i]) continue; any = true;
      const r = D.RUNE_UP[i], gem = r.gem ? `${D.GEM_Q[r.gem[1]]} ${D.GEM_KO[r.gem[0]]}` : '', haveG = !r.gem || save.gems[r.gem[0]][r.gem[1]] > 0;
      h += `<tr><td><span class="rune">${D.RUNES[i]}</span> ×${r.cnt}${gem ? ' + ' + gem + (haveG ? '' : ' <span class="note">(없음)</span>') : ''}</td><td class="rune">${D.RUNES[i + 1]}</td><td class="n">${save.runes[i]}</td><td><button class="sm" data-rup="${i}:1" ${save.runes[i] >= r.cnt && haveG ? '' : 'disabled'}>합성</button> <button class="sm" data-rup="${i}:99" ${save.runes[i] >= r.cnt && haveG ? '' : 'disabled'}>전부</button></td></tr>`;
    }
    h += any ? '' : '<tr><td colspan="4" class="note">룬이 없음</td></tr>';
    h = recipeCard + h;
    h += '</tbody></table><p class="note">엘~오르트 3개 → 다음 룬. 툴~렘은 3개 + 보석, 풀 이상은 2개 + 보석 (원작 1.11 레시피).</p></div>';
    h += `<div class="card"><h3>보석 합성 <span class="note">같은 보석 3개 → 한 등급 위 · 최상급 3개 + ◆${D.GEM_HOLY_COST} → 신성 (보석 각인, 효과 ×1.5)</span></h3><div class="gemg" style="margin-top:6px"><span></span>${D.GEM_Q.map(q => `<span class="note">${q}</span>`).join('')}${D.GEMS.map(g => `<span class="gn" style="--gc:${D.GEM_COL[g]}">${D.GEM_KO[g]}</span>${save.gems[g].map((c, q) => `<span class="gc" style="--gc:${D.GEM_COL[g]}"><b>${c}</b>${q < 5 ? `<button class="sm ga" data-gup="${g}:${q}" ${c >= 3 && (q < 4 || (save.shards || 0) >= D.GEM_HOLY_COST) ? '' : 'disabled'} title="3개 → ${D.GEM_Q[q + 1]}${q === 4 ? ' (◆' + D.GEM_HOLY_COST + ')' : ''}" aria-label="${D.GEM_Q[q]} ${D.GEM_KO[g]} 3개를 ${D.GEM_Q[q + 1]}로 합성">→</button>` : ''}</span>`).join('')}`).join('')}</div></div>`;
    return h;
  }
  function viewRelic() {
    const st = E.dunState(save), eg = save.engr || {}, rl = save.relics || {};
    let h = `<div class="card" style="margin-bottom:8px"><h3>보스 각인 <span class="note">보스 증표로 레벨업 · 본 진행 보스 처치 시 증표 +${D.BOSS_TOKEN}, 보스 던전·우버에서도 획득 · 환생해도 유지</span></h3><div class="dung" style="margin-top:6px">`;
    for (const d of D.DUNGEONS) { const G = D.ENGR[d.id], L = eg[d.id] || 0, c = D.engrCost(L), tk = st.tokens[d.id] || 0;
      h += `<div class="card dg" style="--dc:${d.col}"><div class="row" style="justify-content:space-between"><h3 style="color:${d.col}">${G.name}</h3><span class="pill">Lv <b>${L}</b></span></div>
        <div class="note">레벨당 ${G.perTxt}</div><div>현재: <b>${Object.entries(G.per).map(([k, v]) => `${(D.STAT_KO[k] || k).replace(' %', '')} +${+(v * L).toFixed(1)}`).join(', ') || '-'}</b></div>
        <div class="trl">${G.ms.map(x => { const lv = +x.split(':')[0]; return `<div class="${L >= lv ? '' : 'off'}"><b>Lv ${lv}</b> ${x.split(': ')[1]}</div>`; }).join('')}</div>
        <div class="row"><span class="pill" style="color:${d.col}">${d.token} <b>${tk}</b></span><button class="pri sm" data-engr="${d.id}" ${tk >= c ? '' : 'disabled'}>각인 Lv ${L + 1} · 증표 ${c}</button></div></div>`; }
    h += `</div></div><div class="card"><h3>성물 <span class="note">보유만 해도 적용 · 네임드·보스·던전에서 드랍 (그 액트 성물) · 중복은 ★ 최대 5 → 이후 각성 최대 5 (각성 1 = ★ 1개만큼 효과 추가) · 고통 단계 웨이브 250 첫 클리어 시 성물 상자 · 같은 액트 5종을 모두 모으면 수집 보너스 · 환생해도 유지</span></h3>`;
    for (let a = 1; a <= 5; a++) { const list = D.RELICS.filter(r => r.act === a), done = list.every(r => rl[r.id]), S = D.RELIC_SET[a];
      h += `<div class="relrow"><div class="row" style="justify-content:space-between"><b>액트 ${a} · ${D.ACTS[a - 1].name}</b><span class="pill" style="${done ? 'color:#e080ff;border-color:#e080ff' : 'opacity:.6'}">${S[0]}: ${S[2]} ${done ? '✓' : `(${list.filter(r => rl[r.id]).length}/5)`}</span></div><div class="rels">${list.map(r => `<div class="rel ${rl[r.id] ? 'on' : ''} ${(save.relicAw || {})[r.id] >= D.RELIC_AW_MAX ? 'awmax' : ''}">${relicIcon(D, r, 44, rl[r.id])}<div><b>${r.name}</b><span class="stars">${'★'.repeat(rl[r.id] || 0)}<i>${'★'.repeat(5 - (rl[r.id] || 0))}</i></span>${(save.relicAw || {})[r.id] ? `<span class="aw">각성 ${save.relicAw[r.id]}/${D.RELIC_AW_MAX}</span>` : ''}<span class="note">${r.txt} ×${E.relicPower(save, r.id)}</span></div></div>`).join('')}</div></div>`; }
    return h + '</div>';
  }
  function viewReb() {
    const Rb = E.reb(save), gain = E.rebGain(save), up = Rb.up;
    let h = `<div class="card" style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><h3>환생 · 호라드림 계승</h3><div class="row"><span class="pill">환생 <b>${Rb.count}</b>회</span><span class="pill">계승 포인트 <b style="color:#c8a0ff">${Rb.pts}</b></span><span class="pill">누적 ${Rb.total}</span></div></div>
      <p class="note" style="margin:6px 0">나이트메어는 몬스터 체력 ×${D.DIFF_HP[1]}·공격 ×${D.DIFF_ATK[1]}, 헬은 체력 ×${D.DIFF_HP[2]}·공격 ×${D.DIFF_ATK[2]}, 고통 T는 헬의 체력 ×4^T·공격 ×1.6^T라 레벨만으로는 끝까지 못 감. 환생해서 받은 계승 포인트로 영구 스탯을 올려야 함.<br>대략 노말 환생 4~5번 → 나이트메어 클리어, 나이트메어 환생 4~5번 → 헬 클리어, 그 뒤 고통 단계마다 환생 1~2번.</p>
      <div class="row"><span>지금 환생하면 <b style="color:#c8a0ff;font-size:18px">+${gain}</b> 포인트</span><span class="note">(최고 웨이브 ${D.REB_MIN} 이상부터 · 난이도별 최고 기록 중 가장 큰 값 · 노말 250 = ${D.rebPts(250, 0)}, 나이트메어 250 = ${D.rebPts(250, 1)}, 헬 250 = ${D.rebPts(250, 2)}, 고통 1 250 = ${D.rebPts(250, 3)}, 고통 T는 단계마다 +${D.rebPts(250, 4) - D.rebPts(250, 3)})</span><span style="flex:1"></span><button class="pri" data-rebask ${gain ? '' : 'disabled'}>환생하기</button></div>
      <p class="note" style="margin:6px 0 0">초기화: 영웅·용병 레벨, 성채 레벨, 골드, 모든 난이도 웨이브 진행 (노말 1웨이브부터) · 유지: 고용한 영웅, 장비·룬·보석, 룬워드, 카드 등급·별, 참, 파편, 업적, 보스 던전·증표, 보스 각인, 성물, 시즌 기록, 해금한 난이도</p></div>
      <div class="dung">${D.REB_UP.map(x => { const L = up[x.id] || 0, c = D.rebCost(x, L), mx = L >= x.max; return `<div class="card dg" style="--dc:#a070e0"><div class="row" style="justify-content:space-between"><h3>${x.name}</h3><span class="pill">Lv <b>${L}</b>${x.max < 999 ? ' / ' + x.max : ''}</span></div><div class="note">${x.desc}</div><div>현재: <b>${x.fx(L)}</b>${mx ? '' : ` → <span style="color:#8fe07a">${x.fx(L + 1)}</span>`}</div><button class="pri" data-rebup="${x.id}" ${!mx && Rb.pts >= c ? '' : 'disabled'}>${mx ? '최대' : '올리기 · ' + c + ' 포인트'}</button></div>`; }).join('')}</div>`;
    return h;
  }
  function viewShop() {
    const c1 = D.box1Cost(E.maxBest(save)), sh = save.shards || 0, full = save.items.length >= E.stashCap(save);
    const card = (it, btn) => `<div class="card dg" style="--dc:${it.cur === 'gold' ? '#d8b45a' : '#8ad8ff'}"><div class="row" style="justify-content:space-between"><h3>${it.name}</h3><span class="pill">${it.cur === 'gold' ? '골드 ' + fmt(c1) : '◆ ' + it.cost}</span></div><div class="note">${it.desc}</div>${it.odds ? `<div class="note" style="color:#c8b890">확률: ${it.odds}</div>` : ''}${btn}</div>`;
    let h = `<div class="shopbar"><span class="pill">골드 <b>${fmt(save.gold)}</b></span><span class="pill">◆ 세계석 파편 <b style="color:#8ad8ff">${sh}</b></span><span class="pill">창고 ${save.items.length}/${E.stashCap(save)}</span>${full ? '<span class="pill" style="color:#ff7060">창고가 가득 차서 상자를 열 수 없음</span>' : ''}</div><div class="dung">`;
    for (const it of D.SHOP) {
      if (it.id === 'box1') h += card(it, `<button class="pri" data-shop="box1" ${save.gold >= c1 && !full ? '' : 'disabled'}>구매</button><div class="note">가격은 최고 웨이브에 따라 오름</div>`);
      if (it.id === 'box2') h += card(it, `<button class="pri" data-shop="box2" ${sh >= it.cost && !full ? '' : 'disabled'}>구매</button>`);
      if (it.id === 'cards') h += card(it, `<button class="pri" data-shop="cards" ${sh >= it.cost ? '' : 'disabled'}>구매</button>`);
      if (it.id === 'relic') { const n = E.daily(save).rb || 0, c = D.relicBoxCost(n), left = D.RELIC_BOX_DAY - n; h += card(Object.assign({}, it, { cost: c }), `<button class="pri" data-shop="relic" ${sh >= c && left > 0 ? '' : 'disabled'}>구매 · ◆ ${c}</button><div class="note">오늘 남은 횟수 ${left}/${D.RELIC_BOX_DAY}</div>`); }
      if (it.id === 'ticket') { const open = D.DUNGEONS.filter(d => E.dunOpen(save, d.id)); h += card(it, open.length ? `<div class="row">${open.map(d => `<button class="sm" data-ticket="${d.id}" ${sh >= it.cost ? '' : 'disabled'} style="color:${d.col}">${d.name}</button>`).join('')}</div>` : '<div class="note">열린 보스 던전이 없음</div>'); }
    }
    return h + '</div>';
  }
  function viewDun() {
    const st = E.dunState(save);
    let h = `<div class="row" style="margin:0 0 6px"><span class="pill">현재 난이도 <b>${D.dif(save.diff || 0).n}</b></span><span class="pill" style="color:#ffd070">증표 ×${D.dunTokMul(save.diff || 0)}</span><span class="note">던전은 지금 고른 난이도로 열림 · 높은 난이도일수록 증표 배수 (NM ×2, 헬 ×3, 고통 T ×(3+T))</span></div><p class="note" style="margin:0 0 8px">보스마다 하루 ${D.DUN_PER_DAY}회 입장 (자정에 초기화). 입장하면 실패해도 횟수 차감, 보상은 클리어할 때만. 클리어할수록 단계가 올라 몬스터가 강해지고, 5단계부터 증표 2개, 10단계부터 3개.</p><div class="dung">`;
    for (const d of D.DUNGEONS) {
      const open = E.dunOpen(save, d.id), left = st.left[d.id], tier = st.tier[d.id], tk = st.tokens[d.id], boss = D.SUPER[d.id];
      h += `<div class="card dg ${open ? '' : 'lock'}" style="--dc:${d.col}"><div class="row" style="justify-content:space-between"><h3 style="color:${d.col}">${d.name}</h3><span class="pill">${boss.name}</span></div>
        ${open ? `<div class="row"><span class="pill">오늘 남은 입장 <b>${left}/${D.DUN_PER_DAY}</b></span><span class="pill">${tier}단계 · 웨이브 ${D.dunWave(d, tier)} 수준</span><span class="pill" style="color:${d.col}">${d.token} <b>${tk}</b></span></div>
          <button class="pri" data-dun="${d.id}" ${left > 0 ? '' : 'disabled'}>${left > 0 ? '입장' : '내일 다시 입장 가능'}</button>
          <div class="note">누적 클리어 ${st.clears[d.id]}회 · 클리어 보상: ${d.token} ${1 + (tier >= 5 ? 1 : 0) + (tier >= 10 ? 1 : 0)}개 + 일반 드랍</div>
          <div class="shop">${D.DUN_SHOP.map(it => `<button data-dbuy="${d.id}:${it.id}" ${tk >= it.cost ? '' : 'disabled'}><b>${it.name}</b><span class="note">${it.id === 'rune' ? `${D.RUNES[d.runeTop - 4]}~${D.RUNES[d.runeTop]}` : it.desc}</span><span style="color:${d.col}">증표 ${it.cost}</span></button>`).join('')}</div>`
        : `<div class="lockb">🔒 본 진행 웨이브 ${d.wave}에서 ${boss.name} 처치 시 해금</div>`}</div>`;
    }
    const us = E.uberState(save), rg = D.dif(save.diff || 0).charm;
    h += `</div><h3 style="margin:14px 0 6px">우버·특수 던전 <span class="note">각 하루 1회 · 실패해도 차감 · 클리어할수록 단계 상승 (몬스터 체력 ×${D.UBER_TIER_HP}, 참 수치 +1·최대 +20) · 현재 ${D.dif(save.diff || 0).n} 참 수치 ${rg[0]}~${rg[1]}</span></h3><div class="dung">`;
    for (const id of Object.keys(D.UBER)) { const U = D.UBER[id], open = E.uberOpen(save, id), ut = E.uberTier(save, id);
      h += `<div class="card dg ${open ? '' : 'lock'}" style="--dc:${U.col}"><div class="row" style="justify-content:space-between"><h3 style="color:${U.col}">${U.name}</h3><span class="pill">${ut + 1}단계</span></div>
        <div class="note">${U.special ? U.desc : id === 'uber' ? '보상: 애니힐러스 참 · 영웅 1명에게 장착 (그 영웅 피해 +수치×2%, 치명타 +수치/4) · 수치 무작위' : '보상: 무작위 직업 횃불 · 같은 직업 영웅 1명에게 장착 (피해 +수치×3%, 쿨타임 −수치/4%) · 우버 메피스토·바알·디아블로 3연전'}</div>
        ${id === 'torch' ? `<div class="row">${Object.entries(D.ORGANS).map(([k, n]) => `<span class="pill">${n} <b>${save.organs[k] || 0}</b></span>`).join('')}</div><div class="note">장기는 메피스토·디아블로·바알 던전 클리어 시 15% 확률. 입장할 때 각 1개 소모</div>` : ''}
        ${open ? `<button class="pri" data-uber="${id}" ${us[id] > 0 ? '' : 'disabled'}>${us[id] > 0 ? '입장 (오늘 1회)' : '내일 다시 입장 가능'}</button>` : `<div class="lockb">🔒 ${U.lockTxt || (id === 'uber' ? '웨이브 200 디아블로 처치 시 해금' : '장기 3종을 1개씩 모으면 입장 가능')}</div>`}</div>`; }
    const ch = (save.charms || []).slice().sort((a, b) => b.v - a.v);
    h += `</div><h3 style="margin:14px 0 6px">보유 참 <span class="note">영웅마다 애니 1개 + 횃불 1개(같은 직업)를 장착 · 장착은 영웅 상세에서 · 성채 저항은 장착된 것 중 가장 높은 애니(+수치)·횃불(+수치/2)</span></h3><div class="row">${ch.map(c => { const ow = E.charmOwner(save, c.uid); return `<span class="pill" style="color:${c.type === 'anni' ? '#ff8040' : '#ffc060'}">${c.type === 'anni' ? '애니힐러스' : D.CLASSES[c.cls].name + ' 횃불'} <b>${c.v}</b> <span class="note">${ow ? D.HERO[ow[0]].name : '미장착'}</span>${ow ? '' : ` <button class="sm" data-chdel="${c.uid}" title="버리기">✕</button>`}</span>`; }).join('') || '<span class="note">없음</span>'}</div>`;
    return h;
  }
  function viewChron() {
    const ach = save.ach || {};
    const achCard = `<div class="card" style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><h3>업적·칭호 ${Object.keys(ach).length}/${D.ACH.length}</h3><span class="note">달성마다 ◆ +${D.ACH_REWARD} · 달성한 칭호를 골라 순위표에 표시</span></div><div class="achs">${D.ACH.map(a => `<div class="ach ${ach[a.id] ? 'on' : ''}"><b>${a.name}</b><span class="note">${a.desc}</span><span style="color:#d8b45a">「${a.t}」</span>${ach[a.id] ? `<button class="sm ${save.title === a.id ? 'pri' : ''}" data-title="${save.title === a.id ? '' : a.id}">${save.title === a.id ? '칭호 사용 중' : '칭호 사용'}</button>` : '<span class="note">미달성</span>'}</div>`).join('')}</div></div>`;
    const st = E.stats(save), made = st.made, best = {};
    for (const it of save.items) if (it.rw) best[it.rw] = Math.max(best[it.rw] ?? -1, it.grade || 0);
    let h = achCard + `<div class="card" style="margin-bottom:8px"><h3>룬워드 연대기 ${made}/${D.RUNEWORDS.length}</h3><div class="row" style="margin-top:6px">${D.CHRON.map(c => `<span class="tag" style="${made >= c.n ? 'color:#ffe2a0;border-color:#a8894e' : ''}">${c.n}종: ${c.txt}</span>`).join('')}</div>
      <p class="note" style="margin:6px 0 0">보유 효과 합계: ${fxText(Object.assign({}, st.glob, ...['hp', 'physRed', 'resAll', 'find'].filter(k => st.castle[k]).map(k => ({ [k]: st.castle[k] })))) || '없음'}</p></div><div class="rwc">`;
    for (const rw of D.RUNEWORDS) {
      const g = best[rw.id], has = g !== undefined;
      h += `<div class="card ${save.rwMade[rw.id] ? '' : 'lock'}"><b style="color:${has ? D.GRADE_COL[g] : '#d8b45a'}">${rw.name}</b> <span class="note">${rw.en}${has ? ' · ' + D.GRADES[g] : ''}</span>
        <div class="rune" style="font-size:12.5px">${rw.runes.join(' · ')}</div><div class="note">${rw.bases.map(b => D.BASES[b].name).join('·')} ${rw.runes.length}소켓</div>
        <div style="font-size:12.5px">장착: ${fxText(rw.eq)}</div><div class="note">보유: ${fxText(rw.own)} (등급별 ×1/2/3.5/5.5/8)</div></div>`;
    }
    return h + '</div>';
  }
  let rankKey = 'prog', rankDocs = [], rankNames = {};
  const addBack = () => { const v = $('#view'); if (!v || tab === 'town' || tab === 'battle' || v.querySelector('.backbar')) return; v.insertAdjacentHTML('afterbegin', `<div class="backbar"><button class="sm" data-go="town">← 마을</button><b>${(HUBN[tab] || ['', ''])[0]}</b><span class="note">${(HUBN[tab] || ['', ''])[1]}</span></div>`); };
  const tormOf = d => { let b = 0; (d.bests || []).forEach((w, i) => { if (i >= 3 && w > 0) b = Math.max(b, (i - 2) * 1000 + w); }); return b; };
  async function viewRank() {
    const v = $('#view');
    if (!db || !uid) { v.innerHTML = '<div class="card">순위는 Claude에 로그인한 상태에서만 보임. 친구는 이 페이지를 공유받고 참여 권한이 있어야 기록이 올라감.</div>'; addBack(); return; }
    v.innerHTML = '<div class="card">불러오는 중…</div>'; addBack();
    let docs = [];
    try { const q = await db.collection('records').limit(200).get(); docs = q.docs.map(d => Object.assign({ id: d.id }, d.data())); } catch (e) { v.innerHTML = '<div class="card">순위표를 불러오지 못함</div>'; addBack(); return; }
    let names = {}; try { names = await userCap.profiles(docs.map(d => d.id)); } catch (e) { /* 없음 */ } rankDocs = docs; rankNames = names;
    if (tab !== 'rank') return;
    const nm = id => esc((names[id] && names[id].name) || (id === uid ? '나' : '모험가'));
    const keys = { prog: ['진행', d => d.wave || 0], myth: ['신화 영웅', d => (d.myth || 0) * 100 + (d.legend || 0)], rw: ['룬워드', d => d.rw || 0], uniq: ['유니크·세트', d => d.uniq || 0], dun: ['던전 단계', d => d.dun || 0], ach: ['업적', d => d.ach || 0], reb: ['환생', d => (d.reb || 0) * 1e6 + (d.wave || 0)], season: ['이번 시즌 고통', d => d.sk === E.seasonKey() ? d.ss || 0 : 0], torm: ['고통 최고', d => tormOf(d)], chd: ['일일 도전', d => d.chd && d.chd.k === E.chalKey('d') ? d.chd.b : 0], chw: ['주간 도전', d => d.chw && d.chw.k === E.chalKey('w') ? d.chw.b : 0] };
    const k = keys[rankKey] ? rankKey : 'prog'; docs.sort((a, b) => keys[k][1](b) - keys[k][1](a) || (b.wave || 0) - (a.wave || 0));
    const prog = d => { const dm = d.diffMax || 0, b = d.bests || []; return `${D.dif(dm).n} ${b[dm] !== undefined ? b[dm] : (d.wave || 0) % 250}`; };
    v.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h3>순위</h3><div class="row">${Object.entries(keys).map(([kk, x]) => `<button class="sm ${k === kk ? 'pri' : ''}" data-rkey="${kk}">${x[0]}</button>`).join('')}</div></div>
      <table><thead><tr><th>순위</th><th>이름</th><th>진행 (최고 난이도·웨이브)</th><th class="n">신화/전설</th><th class="n">룬워드</th><th class="n">유니크·세트</th><th class="n">던전 최고 단계</th><th class="n">환생</th><th class="n">애니</th><th class="n">고통 최고</th><th class="n">시즌 ${E.seasonKey()}</th></tr></thead><tbody>${docs.map((d, i) => `<tr style="${d.id === uid ? 'color:#ffe2a0' : ''}"><td>${i + 1}</td><td><button class="lnk" data-fv="${esc(d.id)}" title="성채 구경">${nm(d.id)} ›</button>${d.title ? ` <span class="note" style="color:#d8b45a">「${esc(d.title)}」</span>` : ''}</td><td>${prog(d)}</td><td class="n">${d.myth || 0} / ${d.legend || 0}</td><td class="n">${d.rw || 0}</td><td class="n">${d.uniq || 0}</td><td class="n">${d.dun || 0}</td><td class="n">${d.reb || 0}</td><td class="n">${d.anni || '-'}</td><td class="n">${tormOf(d) ? `고통 ${Math.floor(tormOf(d) / 1000)} · ${tormOf(d) % 1000}` : '-'}</td><td class="n">${d.sk === E.seasonKey() && d.ss ? `고통 ${Math.floor(d.ss / 1000)} · ${d.ss % 1000}` : '-'}</td></tr>`).join('') || '<tr><td colspan="11" class="note">아직 기록 없음</td></tr>'}</tbody></table>
      <p class="note" style="margin:6px 0 0">기록은 웨이브·던전을 클리어할 때 갱신. 시즌은 매월 1일 새로 시작하고 그 달에 도달한 최고 고통 단계·웨이브로 겨룸. 시즌이 끝나면 최고 기록에 따라 ◆와 성물 상자 지급 (고통 T: ◆ 25T + 50웨이브마다 3T, 상자 T개·최대 5).${(save.seasonHist || []).length ? ' 지난 시즌 내 기록: ' + save.seasonHist.slice(-3).reverse().map(x => x.k + ' ' + (x.sc ? '고통 ' + Math.floor(x.sc / 1000) + '·' + x.sc % 1000 : '-')).join(', ') : ''} 정렬 버튼으로 항목별 순위 보기. 이름을 누르면 그 친구의 배치·장비 구경. 이번 달 규칙: ${E.seasonRule().n} (${E.seasonRule().d}). 시즌 친구 순위 1~3위는 정산 때 ◆ ${D.SEASON_RANK_SH.join('/')} 추가.</p></div>`;
    addBack();
  }
  const viewHelp = () => `<div class="card helpc" style="display:grid;gap:8px"><div class="row" style="justify-content:space-between"><h3>규칙</h3><button class="sm" data-tut>튜토리얼 다시 보기</button></div>
    <p><b>기본</b> 오른쪽에서 몰려오는 몬스터를 막아 성채를 지키는 게임. 성채 체력이 0이 되면 실패하지만 진행은 그대로라 강화하고 다시 도전하면 됨. 접속하지 않은 시간은 최대 12시간(환생 파수꾼으로 연장)까지 골드·카드로 보상.</p>
    <p><b>영웅</b> 층마다 3명. 근접 영웅은 성문 앞, 원거리 영웅은 2~4층 (3층은 성채 Lv 10, 4층은 Lv 25에 열림). 망루에는 용병 1명 (1막 궁수·3막 마법·5막 근접, 각각 따로 육성). 전투 중 영웅 버튼이나 성채 위 영웅을 누르면 고유 스킬, 자동 스킬을 켜면 쿨타임마다 사용. 같은 직업 다른 빌드 2명이면 직업 시너지 절반, 3명이면 전부.</p>
    <p><b>아이템</b> 룬·보석·장비·유니크·세트는 몬스터가 떨어뜨림. 소켓에 룬을 원작 순서대로 넣으면 룬워드 (창고에만 있어도 보유 효과). 보석: 무기 = 그 영웅 공격, 갑옷·투구 = 성채 능력치, 성문 = 성채 저항. 큐브에서 룬·보석 합성, 소켓 뚫기, 유니크·세트 강화. 같은 종류 3개는 일괄 승급으로 한 등급 위 1개.</p>
    <p><b>진행</b> 액트 1~5, 웨이브 1~250. 10웨이브마다 네임드, 50·100·150·200·250에 안다리엘·듀리엘·메피스토·디아블로·바알. 250을 깨면 다음 난이도: 노말 → 나이트메어(저항) → 헬(면역) → 고통 1, 2, 3… (끝없음). 고통 단계는 몬스터에 고통 속성(반사·재생·분열 등)이 붙고 태고 유니크·세트(효과 ×2.2)가 떨어짐. 보스 패턴은 나이트메어·헬에서 강해짐.</p>
    <p><b>영구 성장</b> 환생: 레벨·진행을 초기화하고 계승 포인트로 영구 스탯. 보스 각인: 보스 증표로 보스별 레벨업 (Lv 10 패턴 약화, Lv 20 추가 효과). 성물 25종: 보유만 해도 효과, 중복은 ★ → 각성, 액트 5종을 모으면 수집 보너스. 셋 다 환생해도 유지.</p>
    <p><b>던전·재화</b> 보스를 잡으면 보스 던전이 열림 (하루 2회, 증표·장기). 우버 디아블로·횃불 던전 (하루 1회)에서 애니힐러스·횃불 참. ◆ 세계석 파편으로 창고 확장·배속·고급 상자·성물 상자. 매월 시즌: 그 달 고통 최고 기록으로 순위, 시즌이 끝나면 ◆와 성물 상자 정산. 달마다 시즌 규칙(예: 화염 피해 +50%)이 바뀜. 도전 모드: 정해진 영웅으로 버티기 (일일·주간).</p>
    <p><b>용어</b> <b>저항</b> 그 속성 피해를 % 만큼 줄임 (몬스터·성채 공통, 성채 상한 75). <b>면역</b> 저항 100 이상, 그 속성 피해 0 (무한 룬워드 확신 오라로 깎을 수 있음). <b>룬워드</b> 정해진 룬 순서 장비, 창고에만 있어도 보유 효과. <b>예외급·엘리트급·태고</b> 유니크·세트 강화 단계 (×1.35·×1.7·×2.2, 태고는 고통 전용 드랍). <b>신성</b> 보석 6번째 등급 (효과 ×1.5). <b>제작</b> 큐브로 일반 장비에 블러드·캐스터·히트 파워·세이프티 속성. <b>타락</b> ◆로 장비를 무작위로 바꿈 (한 번만, 되돌릴 수 없음). <b>각성</b> ★5 성물의 추가 중복. <b>각인</b> 보스 증표로 올리는 보스별 영구 강화. <b>고통 속성</b> 고통 단계 몬스터 변형 (반사·재생·분열·신속·강철 피부·원소 결계), 고통 결계로 절반. <b>스킬 변형</b> Lv 30부터 스킬을 집중·신속·확산으로 바꿈. <b>난이도 보정</b> NM·헬에서 빌드 격차를 맞추는 영웅별 배율.</p></div>`;



  /* ================= 전투 탭: 다음 웨이브 정보 ================= */
  const EL_KO = { fire: '화염', cold: '냉기', lit: '번개', poi: '독', phys: '물리', mag: '마법' }, EL_C = { fire: '#ff7a3a', cold: '#6ab8ff', lit: '#ffe14a', poi: '#7ad060', phys: '#d8c8a8', mag: '#d090ff' };
  function viewWave() {
    const w = save.opts.repeat && save.best > 0 ? Math.min(save.best, D.MAX_WAVE) : Math.min(save.wave, D.MAX_WAVE), I = E.waveInfo(save, w);
    const named = D.NAMED_WAVES[w], diff = D.dif(save.diff || 0).n, dmax = save.diffMax || 0;
    let dsel = `<div class="row" style="margin-bottom:8px">${Array.from({ length: Math.max(3, dmax + 2) }, (_, i) => D.dif(i)).map((x, i) => `<button class="sm ${(save.diff || 0) === i ? 'pri' : ''}" data-diff="${i}" ${i <= dmax ? '' : 'disabled'}>${i <= dmax ? '' : '🔒 '}${x.n}</button>`).join('')}<span class="note">${D.dif(dmax).n} 웨이브 250(바알) 클리어 시 ${D.dif(dmax + 1).n} 해금${dmax >= 2 ? ' · 고통 단계는 끝없이 이어지고 태고 유니크·세트(효과 ×2.2)가 드랍' : ''} · 난이도마다 진행 따로 저장 · 나이트메어·헬은 환생 계승 스탯이 필요</span></div>`;
    const sp = save.speeds || {};
    dsel += `<div class="row" style="margin-bottom:8px"><span class="note">배속</span><span class="pill">1x 기본</span>${[2, 3, 4].map(v => sp[v] ? `<span class="pill" style="color:#8ad8ff">${v}x 보유</span>` : `<button class="sm" data-bspd="${v}" ${(save.shards || 0) >= D.SPEED_COST[v] && (v === 2 || sp[v - 1]) ? '' : 'disabled'}>${v}x 구매 · ◆ ${D.SPEED_COST[v]}</button>`).join('')}<span class="note">◆ 세계석 파편: 10웨이브마다 첫 클리어 +${D.SHARD_SRC.wave10}, 액트 보스 첫 처치 +${D.SHARD_SRC.boss}, 보스 던전 클리어 +${D.SHARD_SRC.dun}, 우버 클리어 +${D.SHARD_SRC.uber}</span></div>`;
    const dq = E.daily(save), allDone = D.DAILY.every(x => dq.got[x.id]);
    dsel += `<div class="card" style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><h3 style="font-size:16px">일일 퀘스트 <span class="note">자정 초기화</span></h3><button class="sm ${allDone && !dq.all ? 'pri' : ''}" data-dq="all" ${allDone && !dq.all ? '' : 'disabled'}>${dq.all ? '전부 완료 보상 받음' : `전부 완료 보상 ◆ ${D.DAILY_ALL}`}</button></div><div class="dqs">${D.DAILY.map(x => { const p = Math.min(x.need, dq.p[x.id] || 0), done = p >= x.need; return `<div class="dq ${dq.got[x.id] ? 'got' : ''}"><span>${x.name} <span class="note">${p}/${x.need}</span></span><div class="rbar"><i style="width:${p / x.need * 100}%;background:#8ad8ff"></i></div><button class="sm ${done && !dq.got[x.id] ? 'pri' : ''}" data-dq="${x.id}" ${done && !dq.got[x.id] ? '' : 'disabled'}>${dq.got[x.id] ? '완료' : '◆ ' + x.reward}</button></div>`; }).join('')}</div></div>`;
    let h = dsel + `<div class="card"><div class="row" style="justify-content:space-between"><h3>웨이브 ${w} 정보 <span class="note">${diff} · 액트${D.actOf(w).n} ${D.actOf(w).name}</span></h3>${named ? `<span class="pill" style="color:#ffb060">${D.SUPER[named].boss ? '액트 보스' : '네임드'} 웨이브</span>` : w % 5 === 0 ? '<span class="pill">챔피언 웨이브</span>' : w % 10 === 7 ? '<span class="pill">유니크 웨이브</span>' : ''}</div>`;
    h += `<div class="wi" style="margin:8px 0">
      <div class="k">몬스터 수<b>${I.n}</b></div>
      <div class="k">몬스터 체력<b>${fmt(I.hp)}</b><span class="note">일반 기준</span></div>
      <div class="k">몬스터 공격<b>${fmt(I.atk)}</b></div>
      <div class="k">클리어 보상<b>${fmt(I.gold)}</b><span class="note">골드 + 처치 골드</span></div>
      <div class="k ${I.flying >= 20 ? 'hot' : ''}">비행<b>${I.flying}%</b><span class="note">근접 공격 불가</span></div>
      <div class="k ${I.ranged >= 30 ? 'hot' : ''}">원거리<b>${I.ranged}%</b><span class="note">멀리서 성채 공격</span></div>
      <div class="k">언데드<b>${I.undead}%</b><span class="note">신성 추가 피해</span></div>
      ${I.shrine ? `<div class="k" style="border-color:#4a7ab0">성소<b style="font-size:15px">${I.shrine.name}</b><span class="note">${I.shrine.desc}</span></div>` : ''}
    </div>`;
    if ((save.diff || 0) >= 3) { const af = D.affixOf(save.diff - 2, w).map(id => D.AFFIX.find(a => a.id === id)); h += `<h3 style="margin:10px 0 6px;font-size:15px">고통 속성 <span class="note">이 액트·단계의 모든 몬스터에 적용 · 속성 1개당 처치 골드 +${D.AFFIX_GOLD * 100}% · 고통 3부터 2개, 6부터 3개</span></h3><div class="affs">${af.map(a => `<div class="aff" style="--ac:${a.c}"><b>${a.n}</b><span class="note">${a.d}</span></div>`).join('')}</div>`; }
    { const cards = Object.entries(D.CHAL).map(([k, C]) => { const st = E.chalState(save, k), L = E.chalLineup(k), left = C.tries - st.tries;
        return `<div class="card" style="flex:1;min-width:240px"><div class="row" style="justify-content:space-between"><b>${C.n}</b><span class="note">${st.k}</span></div><div class="note">${L.mel.concat(L.rng).map(id => D.HERO[id].name).join(' · ')}</div><div class="row"><span class="pill">최고 <b>${st.best}</b></span><button class="pri sm" data-chal="${k}" ${left > 0 ? '' : 'disabled'}>도전 (${left}/${C.tries})</button></div></div>`; }).join('');
      { const SR = E.seasonRule(); h += `<div class="row" style="margin:8px 0 0"><span class="pill" style="color:#ffd070;border-color:#a07a30">이번 달 시즌 규칙 · ${SR.n}</span><span class="note">${SR.d} (도전 모드 제외)</span></div>`; }
      h += `<h3 style="margin:10px 0 6px;font-size:15px">도전 모드 <span class="note">정해진 영웅 6명(레벨은 내 최고 웨이브 기준, 장비 없음)으로 웨이브 5씩 올라가며 버티기 · 점수 = 마지막으로 깬 웨이브 · 보상 ◆ (일일 점수÷5, 주간 최고 갱신 시 점수÷10) · 친구 순위 비교</span></h3><div class="row" style="gap:8px;align-items:stretch">${cards}</div>`; }
    h += `<h3 style="margin:10px 0 6px;font-size:15px">저항 · 면역 <span class="note">${I.conv ? '오른쪽 수치 = 확신 오라(무한)·저항 감소 적용 후' : (save.diff || 0) === 0 ? '노말은 저항 없음 · 나이트메어부터 저항, 헬부터 면역' : '무한(확신 오라)을 용병에게 주면 저항을 깎을 수 있음'}</span></h3><table><thead><tr><th>속성</th><th class="n">면역</th><th class="n">평균 저항</th>${I.conv ? '<th class="n">무한 적용 후</th>' : ''}</tr></thead><tbody>`;
    for (const e of ['fire', 'cold', 'lit', 'poi', 'phys', 'mag']) { const r = I.res[e]; h += `<tr><td style="color:${EL_C[e]}">${EL_KO[e]}</td><td class="n" style="${r.imm ? 'color:#ff7060;font-weight:700' : 'color:var(--dim)'}">${EL_KO[e]} 면역 ${r.imm}%</td><td class="n">${r.avg}%<div class="rbar"><i style="width:${Math.max(0, r.avg)}%;background:${EL_C[e]}"></i></div></td>${I.conv ? `<td class="n">면역 ${r.effImm}% · 저항 ${r.effAvg}%</td>` : ''}</tr>`; }
    h += '</tbody></table>';
    const md = Object.entries(I.mods);
    if (md.length) h += `<h3 style="margin:10px 0 6px;font-size:15px">특수 능력</h3><div class="row">${md.map(([k, c]) => `<span class="pill">${D.MODS[k]} · ${c}마리</span>`).join('')}</div>`;
    h += `<h3 style="margin:10px 0 6px;font-size:15px">등장 몬스터</h3><table><tbody>${Object.entries(I.cnt).sort((a, b) => b[1] - a[1]).map(([k, c]) => `<tr><td style="${k[0] === '★' ? 'color:#ffb060;font-weight:700' : k[0] === '◆' ? 'color:#d8b45a' : ''}">${esc(k)}</td><td class="n">${c}마리</td><td class="n note">${Math.round(c / I.n * 100)}%</td></tr>`).join('')}</tbody></table></div>`;
    return h;
  }


  /* ================= 영웅 상세 팝업 ================= */
  const pc = v => Math.round(v) + '%';
  function itemBlock(uid, slot, who) {
    const it = uid && E.itemBy(save, uid), lbl = D.SLOT_KO[slot], tag = who ? `button data-eq="${who}:${slot}"` : 'div', end = who ? 'button' : 'div';
    if (!it) return `<${tag} class="ib empty">${itemIcon(D, null, 42, slot)}<span class="tx"><div class="note">${lbl}</div><div class="note">비어 있음</div></span></${end}>`;
    const rw = E.rwOf(it), fx = E.itemFx(it, slot);
    const ins = it.ins.map(x => x.t === 'rune' ? `<span class="rune">${D.RUNES[x.r]}</span>` : `<span style="color:${D.GEM_COL[x.g]}">${D.GEM_Q[x.q]} ${D.GEM_KO[x.g]}</span>`).join(' · ');
    return `<${tag} class="ib">${itemIcon(D, it, 42)}<span class="tx"><div class="note">${lbl}${D.BASES[it.base].acc ? '' : ` · ${D.BASES[it.base].name} ${it.sock}소켓`}</div><div style="font-weight:700">${itemName(it)}</div>${ins ? `<div class="note">${ins}</div>` : ''}
      ${Object.keys(fx).length ? `<div class="fxl">${Object.entries(fx).map(([k, v]) => `<span>${(D.STAT_KO[k] || k).replace(' %', '')} <b>+${Math.round(v * 10) / 10}${(D.STAT_KO[k] || '').includes('%') ? '%' : ''}</b></span>`).join('')}</div>` : '<div class="note">효과 없음</div>'}</span></${end}>`;
  }

  /* 디아2식 장비창: 투구·목걸이 / 무기·갑옷·방패 / 장갑·반지·허리띠·반지·장화 */
  function paperdoll(o, id) {
    const cell = k => { const it = o.eq[k] && E.itemBy(save, o.eq[k]); const fx = it ? E.itemFx(it, D.slotType(k)) : {}; const tip = it ? `${D.SLOT_KO[k]}: ${it.rw ? E.rwOf(it).name : D.BASES[it.base].name}${it.rw || D.BASES[it.base].acc ? ' (' + D.GRADES[it.grade || 0] + ')' : ''}\n${fxText(fx) || '효과 없음'}` : D.SLOT_KO[k] + ' · 비어 있음';
      return `<button class="pd pd-${k} ${it ? '' : 'empty'}" data-eq="${id}:${k}" title="${esc(tip)}" style="${it && (it.rw || D.BASES[it.base].acc) ? `--gc:${D.GRADE_COL[it.grade || 0]}` : ''}">${itemIcon(D, it || null, 64, k)}<span class="pl">${it ? itemName(it) : D.SLOT_KO[k]}</span></button>`; };
    const list = D.HERO_SLOTS.filter(k => o.eq[k]).map(k => { const it = E.itemBy(save, o.eq[k]); return it ? `<div class="pfx"><span class="note">${D.SLOT_KO[k]}</span> ${itemName(it)} <span class="fxl" style="display:inline-flex">${Object.entries(E.itemFx(it, D.slotType(k))).map(([s, v]) => `<span>${(D.STAT_KO[s] || s).replace(' %', '')} <b>+${Math.round(v * 10) / 10}${(D.STAT_KO[s] || '').includes('%') ? '%' : ''}</b></span>`).join('')}</span></div>` : ''; }).join('');
    return `<div class="pdoll2">${D.HERO_SLOTS.map(cell).join('')}</div><div class="pfxs">${list || '<span class="note">장착한 장비 없음 · 칸을 눌러 장착</span>'}</div>`;
  }
  function charmRow(id) {
    const cs = save.heroes[id].charm || {}, ch = save.charms || [], a = cs.a && ch.find(c => c.uid === cs.a), t = cs.t && ch.find(c => c.uid === cs.t);
    const btn = (k, c, lbl) => `<button class="pd" style="min-height:58px;flex:1;${c ? '--gc:' + (k === 'a' ? '#ff8040' : '#ffc060') : ''}" data-charm="${id}:${k}">${c ? `<b style="color:${k === 'a' ? '#ff8040' : '#ffc060'}">${lbl} ${c.v}</b><span class="note">${k === 'a' ? `피해 +${c.v * 2}% · 치명 +${(c.v / 4).toFixed(1)}` : `피해 +${c.v * 3}% · 쿨 −${(c.v / 4).toFixed(1)}%`}</span>` : `<span class="note">${lbl} 칸 · 비어 있음</span>`}</button>`;
    return `<div class="row" style="margin-top:6px;gap:6px">${btn('a', a, '애니힐러스')}${btn('t', t, D.CLASSES[D.HERO[id].cls].name + ' 횃불')}</div>`;
  }
  function cardBox(id) {
    const h = E.cardOf(save, id), TR = D.heroTraits(id), gc = D.GRADE_COL[h.grade], need = h.star < 5 ? D.CARD_STAR : D.cardPromo(h.grade);
    const mul = D.GRADE_HERO_MUL[h.grade] * (1 + h.star * D.STAR_MUL);
    return `<div class="cardbox"><div class="row" style="justify-content:space-between"><b>영웅 카드 <span style="color:${gc}">${D.GRADES[h.grade]}</span> <span class="stars">${'★'.repeat(h.star)}<i>${'★'.repeat(5 - h.star)}</i></span></b><span class="pill">카드 <b>${h.cards}</b>${h.grade < 4 ? ' / ' + need : ''}</span></div>
      <div class="note">등급·별 피해 배율 ×${mul.toFixed(2)} · 카드는 웨이브를 클리어할 때 출전한 영웅에게 무작위로 들어옴 (보스·높은 웨이브일수록 많이)</div>
      <div class="row" style="margin-top:6px">${h.star < 5 ? `<button class="sm pri" data-star="${id}" ${h.cards >= D.CARD_STAR ? '' : 'disabled'}>별 올리기 · 카드 ${D.CARD_STAR}</button>` : h.grade < 4 ? `<button class="sm pri" data-promo="${id}" ${h.cards >= D.cardPromo(h.grade) ? '' : 'disabled'}>${D.GRADES[h.grade + 1]} 승급 · 카드 ${D.cardPromo(h.grade)} (별 초기화)</button>` : '<span class="note">최고 등급</span>'}</div>
      <div class="trl">${TR.slice(1).map((t, i) => `<div class="${h.grade >= i + 1 ? '' : 'off'}"><b style="color:${D.GRADE_COL[i + 1]}">${D.GRADES[i + 1]}</b> ${t[0]} — ${t[1]}</div>`).join('')}</div></div>`;
  }
  let lastHero = null;
  function autoEquip(id) {
    const o = save.heroes[id]; if (!o) return; let n = 0;
    for (const slot of D.HERO_SLOTS) { const cur = o.eq[slot] || null, base = dpsWith(id, slot, cur) || 0;
      const cand = save.items.filter(it => E.canEquip(it, id, slot) && !E.equippedBy(save, it.uid) && !(slot === 's' && o.eq.w && D.TWO_HAND.includes((E.itemBy(save, o.eq.w) || {}).base))).sort((a, b) => (b.grade || 0) - (a.grade || 0) + ((b.uniq || b.set || b.rw ? 1 : 0) - (a.uniq || a.set || a.rw ? 1 : 0)) * 5).slice(0, 20);
      let best = null, bv = base * 1.001; for (const it of cand) { const v = dpsWith(id, slot, it.uid) || 0; if (v > bv) { bv = v; best = it; } }
      if (best) { o.eq[slot] = best.uid; if (slot === 'w' && D.TWO_HAND.includes(best.base)) o.eq.s = null; n++; } }
    persist(); render(); heroInfo(id); toast(n ? `${n}칸 더 좋은 장비로 교체` : '이미 가장 좋은 장비'); }
  const TUT = [['영웅 고용·배치', '마을의 치유사를 누르면 영웅 화면. 고용하면 자동으로 빈 칸에 배치됨. 근접은 성문 앞, 원거리는 성채 층.', 'hero'], ['전투 시작', '붉은 포탈을 누르면 전투 준비 화면. 웨이브 시작을 누르고, 몬스터가 성채에 닿기 전에 막으면 승리. 영웅 버튼을 누르면 스킬.', 'battle'], ['골드로 강화', '이긴 골드로 영웅 레벨업(치유사)과 성채 레벨업(용병 대장). 성채 Lv 10·25에 3·4층이 열림.', 'castle'], ['장비 장착', '떨어진 장비는 창고 상자에. 영웅 상세의 장비 칸을 누르거나 자동 장착 버튼. 룬을 원작 순서로 넣으면 룬워드 (대장장이의 큐브).', 'stash'], ['더 멀리', '웨이브 50마다 액트 보스. 보스를 잡으면 웨이포인트에서 보스 던전, 250을 깨면 다음 난이도. 막히면 현자에게 환생.', 'dun']];
  function tutStep(i) { document.querySelectorAll('.tuthl').forEach(b => b.classList.remove('tuthl')); if (i >= TUT.length) { save.tut = 1; persist(); hideModal(); return; } const [t, x, tb] = TUT[i]; if (tab !== 'town') goTab('town'); const b = document.getElementById('hs_' + tb); if (b) b.classList.add('tuthl');
    showModal(`<h3>튜토리얼 ${i + 1}/${TUT.length} · ${t}</h3><p>${x}</p><p class="note">마을에서 반짝이는 곳: ${HUBN[tb] ? HUBN[tb].join(' · ') : ''}</p><div class="row"><button class="pri" data-tutn="${i + 1}">${i + 1 < TUT.length ? '다음' : '시작하기'}</button><button data-tutn="${TUT.length}">건너뛰기</button></div>`); }
  function backupModal() { let code = ''; try { code = btoa(unescape(encodeURIComponent(JSON.stringify(save)))); } catch (e) { code = '(만들 수 없음)'; }
    showModal(`<h3>세이브 백업</h3><p class="note">이 코드를 복사해 두면 다른 기기·브라우저에서 같은 진행을 불러올 수 있음. 코드에는 이 게임 진행만 들어 있음.</p><textarea id="expTxt" readonly style="width:100%;height:80px;font-size:11px">${code}</textarea><div class="row"><button class="sm" id="expCopy">코드 복사</button><button class="sm" id="expFile">파일로 저장</button><span class="note">${(code.length / 1024).toFixed(1)} KB</span></div><h3 style="margin-top:12px">불러오기</h3><textarea id="impTxt" placeholder="다른 기기에서 복사한 코드 붙여넣기" style="width:100%;height:60px;font-size:11px"></textarea><div class="row"><button class="sm" id="impFile">파일 열기</button><input type="file" id="impFileIn" accept=".txt,text/plain" style="display:none"><button class="sm" data-imp>불러오기</button><button data-close>닫기</button></div>`);
    $('#expFile').onclick = () => { try { const d = new Date(), p = n => String(n).padStart(2, '0'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); a.download = `d2defense-backup-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.txt`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('백업 파일 저장함'); } catch (e) { toast('파일 저장이 막힘 · 코드 복사를 사용'); } };
    $('#impFile').onclick = () => $('#impFileIn').click();
    $('#impFileIn').onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('#impTxt').value = String(r.result || '').trim(); toast('파일 읽음 · 불러오기를 누르세요'); }; r.readAsText(f); };
    $('#expCopy').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('복사함'); } catch (e) { $('#expTxt').select(); document.execCommand('copy'); toast('복사함'); } }; }
  function heroInfo(id) {
    lastHero = id;
    const H = D.HERO[id], o = save.heroes[id], X = E.heroDetail(save, id), t = X.t, a = H.atk, slot = E.slotOf(save, id), col = D.CLASSES[H.cls].color;
    const el = a.elem === 'rand' ? '무작위' : a.elem === 'tri' ? '화염·냉기·번개' : D.ELEM_KO[a.elem];
    const rows = [['레벨', o.lvl], ['배치', slot ? FLOOR_NAME[slot[0]] : '대기'], ['기본 공격', `${KIND[a.kind]} · ${el}`], ['1회 피해', fmt(X.per) + (X.hits > 1 ? ` ×${X.hits}` : '')], ['공격 간격', (Math.round(X.cd * 100) / 100) + '초'], ['초당 피해 (치명타 포함)', fmt(X.dps)],
      ['피해 증가', '+' + pc(t.dmgP)], ['공격 속도', '+' + pc(t.aspd)], ['치명타', `${pc(t.crit)} · 피해 ${pc(t.critDmg)}`], ['쿨타임 감소', pc(t.cdr)],
      [H.sk.name, `${X.skDmg ? fmt(X.skDmg) + ' 피해 · ' : ''}쿨 ${Math.round(X.skCd * 10) / 10}초`]];
    { const df = save.diff || 0, f = d => +D.balDiff(id, d).toFixed(2), cur = df >= 2 ? 2 : df;
      rows.push(['난이도 보정', ['노말', 'NM', '헬+'].map((n, i) => `<span style="${i === cur ? 'color:#ffe2a0;font-weight:700' : 'opacity:.6'}">${n} ×${f(i)}</span>`).join(' · ') + `<div class="note" style="text-align:right">빌드 격차 보정 · 위 피해에 포함</div>`]); }
    rows.push(['자동 장착', `<button class="sm" data-autoeq="${id}" title="창고 장비 중 초당 피해가 가장 높은 조합으로 칸마다 교체">더 좋은 장비로 자동 교체</button>`]);
    rows.push(['스킬 변형', o.lvl >= D.SKV_LV ? `<div class="row" style="justify-content:flex-end;gap:4px;flex-wrap:wrap">${D.SKV.map((v, i) => `<button class="sm ${(o.skv || 0) === i ? 'pri' : ''}" data-skv="${id}:${i}" title="${v.d}">${v.n}</button>`).join('')}</div><div class="note" style="text-align:right">${D.SKV[o.skv || 0].d}</div>` : `<span class="note">Lv ${D.SKV_LV}에 열림</span>`]);
    if (H.passive === 'aura' || H.passive === 'allAura' || a.amp) { const tc = E.teamContrib(save, id);
      rows.push(['팀 기여도', tc === null ? '<span class="note">배치하고 다른 영웅이 있어야 계산</span>' : `다른 영웅 피해 <b style="color:#9ad07a">+${tc.toFixed(1)}%</b>${a.amp ? `<div class="note" style="text-align:right">증폭 저주(물리 저항 −${D.AMP_RED})·시체 폭발 저항 낮추기는 실전에서 추가</div>` : ''}`]); }
    const ex = Object.entries(t.elem).filter(([, v]) => v).map(([k, v]) => `${D.ELEM_KO[k]} +${Math.round(v)}%`);
    if (ex.length) rows.push(['속성 추가 피해', ex.join(' · ')]);
    if (t.undead) rows.push(['언데드 피해', '+' + pc(t.undead)]);
    if (t.leech) rows.push(['처치 시 성채 회복', pc(t.leech)]);
    showModal(`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px;color:${col}">${H.name} <span class="note">Lv ${o.lvl}</span></h2><button class="sm" data-close>닫기</button></div>
      ${X.temp ? '<p class="note" style="margin:2px 0">배치 안 됨 · 배치했다고 가정한 수치 (층 오라 제외)</p>' : '<p class="note" style="margin:2px 0">장비·보유 효과·연대기·오라 모두 포함한 실제 전투 수치</p>'}
      <div class="hd"><table><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td></tr>`).join('')}</tbody></table>
      <div><h3 style="font-size:15px;margin:0 0 6px">장착 장비 <span class="note">칸을 누르면 변경</span></h3>${paperdoll(o, id)}${charmRow(id)}${cardBox(id)}
      <div class="row" style="margin-top:6px"><button class="pri sm" data-up="hero:${id}">업그레이드</button></div></div></div>`, true);
  }

  /* ================= 업그레이드 팝업 ================= */
  let upKey = null;
  const UP = {
    hero: id => ({ lv: () => save.heroes[id].lvl, cost: l => D.lvCost(l), apply: () => save.heroes[id].lvl++, title: D.HERO[id].name, rows: l => heroRows(id, l) }),
    merc: k => ({ lv: () => save.mercs[k].lvl, cost: l => D.lvCost(l), apply: () => save.mercs[k].lvl++, title: D.MERCS[k].act + ' ' + D.MERCS[k].name + ' · ' + save.mercs[k].name, rows: l => mercRows(l, k) }),
    castle: () => ({ lv: () => save.castle.lvl, cost: l => D.castleCost(l), apply: () => save.castle.lvl++, title: '성채', rows: l => castleRows(l) }),
  };
  const r0 = v => (Math.round(v * 10) / 10).toLocaleString('ko-KR');
  function heroRows(id, l) {
    const H = D.HERO[id], a = H.atk, s = H.sk, dmg = D.DMG_UNIT * D.lvMul(l), hits = (a.hits || 1) * (a.n || 1);
    const rows = [['기본 공격 피해', fmt(dmg * a.mul) + (hits > 1 ? ` ×${hits}` : '')], ['기본 공격 초당 피해', fmt(dmg * a.mul * hits / a.cd)]];
    if (s.mul && s.id !== 'summon') rows.push([s.name + ' 피해', fmt(dmg * s.mul)]);
    if (typeof s.n === 'function') rows.push([(s.id === 'summon' ? '' : s.name + ' ') + ({ meteor: '운석 수', volley: '화살 수', fury: '번개 분열 수', prison: '뼈 영혼 수', corpse: '폭발 시체 수', foh: '신성 탄환 수', axes: '도끼 수', traps: '함정 수', ring: '화염 고리 수', summon: s.unit === 'bear' ? '늑대 수' : s.name.replace(' 소환', '') + ' 수' }[s.id] || '개수'), s.n(l)]);
    if (s.id === 'summon') { rows.push(['소환수 공격', fmt(dmg * s.dmg)]); rows.push(['소환수 체력 배율', r0(0.6 + l / 8 * 0.5) + '배 (웨이브 기준)']); rows.push(['지속 시간', r0(s.dur + (s.durPer || 0) * l) + '초']); }
    if (s.id === 'prayer') rows.push(['성채 회복량', r0(Math.min(15, 5 + l * 0.2)) + '%']);
    if (s.id === 'consume') rows.push(['아군 피해 증가', '+' + s.buff + '% · ' + s.dur + '초']);
    if (H.passive === 'demon') rows.push(['상주 악마 공격', fmt(dmg * 1.2)]);
    return rows;
  }
  const mercRows = (l, k) => { const M = D.mercDef(save.mercs[k]), dmg = D.DMG_UNIT * D.lvMul(l); return [[M.T.atkName(M.e) + ' 피해', fmt(dmg * M.atk.mul)], ['초당 피해', fmt(dmg * M.atk.mul / M.atk.cd)], [M.sk.name + ' 횟수', M.sk.n(l)], [M.sk.name + ' 피해', fmt(dmg * M.sk.mul)]]; };
  const castleRows = l => { const cv = E.castleView(save), mul = cv.max / D.castleHp(save.castle.lvl), hp = (mul - 1) * 100; const nf = [3, 4].find(f => l < D.FLOOR_UNLOCK[f]); return [['최대 체력', fmt(D.castleHp(l) * (1 + hp / 100))], ['열린 층', l >= 25 ? '2~4층 전부' : l >= 10 ? '2~3층' : '2층'], ['다음 해금', nf ? `${nf}층 (Lv ${D.FLOOR_UNLOCK[nf]})` : '없음']]; };
  function upModal(key) {
    upKey = key; const [k, id] = key.split(':'), U = UP[k](id), L = U.lv();
    let c1 = U.cost(L), c10 = 0, n = 0, g = save.gold, cmax = 0;
    for (let i = 0; i < 10; i++) c10 += U.cost(L + i);
    while (n < 500 && g >= U.cost(L + n)) { g -= U.cost(L + n); cmax += U.cost(L + n); n++; }
    const a = U.rows(L), b = U.rows(L + 1), c = U.rows(L + 10);
    const cell = (v, base) => `<td class="n" style="${String(v) !== String(base) ? 'color:#8fe07a' : 'color:var(--dim)'}">${v}</td>`;
    showModal(`<div class="row" style="justify-content:space-between"><h2 style="font-size:22px">${U.title}</h2><span class="pill">골드 <b>${fmt(save.gold)}</b></span></div>
      <table style="margin:8px 0"><thead><tr><th></th><th class="n">현재 Lv ${L}</th><th class="n">Lv ${L + 1}</th><th class="n">Lv ${L + 10}</th></tr></thead><tbody>
      ${a.map((r, i) => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td>${cell(b[i][1], r[1])}${cell(c[i][1], r[1])}</tr>`).join('')}</tbody></table>
      <p class="note" style="margin:0 0 8px">초록색이 오르는 수치.${k === 'hero' ? ' 장비·오라·보유 효과 보너스는 제외한 기본값.' : ''}</p>
      <div class="row"><button class="pri" data-upn="1" ${save.gold >= c1 ? '' : 'disabled'}>+1 · ${fmt(c1)} 골드</button><button class="pri" data-upn="10" ${save.gold >= c10 ? '' : 'disabled'}>+10 · ${fmt(c10)} 골드</button>
      <button data-upn="max" ${n ? '' : 'disabled'}>최대 +${n}${n ? ' · ' + fmt(cmax) + ' 골드' : ''}</button><button data-upclose>닫기</button></div>`);
  }
  function doUp(times) {
    const [k, id] = upKey.split(':'), U = UP[k](id); let i = 0;
    while (i < times && save.gold >= U.cost(U.lv())) { save.gold -= U.cost(U.lv()); U.apply(); i++; }
    if (i) toast(`${U.title} Lv ${U.lv()}`); persist(); render(); upModal(upKey);
  }

  if (save._refund) { const rf = save._refund; setTimeout(() => toast(`궁수대 폐지 · ${fmt(rf)} 골드 환불`), 500); delete save._refund; persist(); }
  /* ================= 마을 클릭 ================= */
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.bstat')) { save.opts.statOpen = e.target.open; } }, true);
  document.addEventListener('change', e => { if (e.target.matches('[data-sfree]')) { stashFree = e.target.checked; render(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || $('#battle').classList.contains('on') && !$('#modal').contains(b)) return;
    const d = b.dataset;
    if (b.id === 'oAuto') { save.opts.auto = !save.opts.auto; persist(); renderKeep(); }
    if (b.id === 'oRepeat') { save.opts.repeat = !save.opts.repeat; persist(); renderKeep(); }
    if (b.id === 'oSkill') { save.opts.autoSkill = !save.opts.autoSkill; persist(); renderKeep(); }
    if (b.id === 'goBtn') startWave();
    if (d.slot) pickHero(d.slot);
    if (d.pick !== undefined) { const [f, i] = d.target.split(':'); if (d.pick) { const was = E.slotOf(save, d.pick); if (was) save.slots[was[0]][was[1]] = null; } save.slots[f][+i] = d.pick || null; hideModal(); persist(); render(); }
    if (d.lv) { const [id, n] = d.lv.split(':'); const k = E.lvUp(save, id, +n); if (!k) toast('골드 부족'); persist(); render(); }
    if (d.hire) { if (E.hire(save, d.hire)) { toast(D.HERO[d.hire].name + ' 고용'); persist(); render(); } }
    if (d.castle !== undefined) { if (E.castleUp(save)) { persist(); render(); } }
    if (d.mhire) { const [k, el] = d.mhire.split(':'); if (E.mercHire(save, k, el)) { persist(); render(); toast(D.MERCS[k].act + ' ' + D.MERCS[k].name + ' 고용'); } }
    if (d.msel) { const [k, el] = d.msel.split(':'); const was = save.mercSel; E.mercSelect(save, k, el); persist(); render(); if (was !== k) toast(D.MERCS[k].act + ' ' + D.MERCS[k].name + ' 출전'); }
    if (d.eq) pickEquip(d.eq);
    if (d.eqpick !== undefined) { doEquip(d.eqwho, +d.eqpick); }
    if (d.item) { selItem = +d.item; renderTab(); }
    if (d.ins) pickInsert(d.ins);
    if (d.insr !== undefined || d.insg !== undefined) {
      const it = E.itemBy(save, selItem); const r = d.insr !== undefined ? E.socket(save, it, { t: 'rune', r: +d.insr }) : E.socket(save, it, { t: 'gem', g: d.insg, q: +d.insq });
      hideModal(); if (r === 'rw-first') toast('룬워드 완성! 연대기에 기록됨'); else if (r === 'rw') toast('룬워드 완성'); persist(); render();
    }
    if (d.hammer !== undefined) { const it = E.itemBy(save, selItem); if (E.useHammer(save, it)) { toast(`소켓 ${it.sock}개 생성`); persist(); render(); } }
    if (d.merge !== undefined) { const it = E.itemBy(save, selItem); const r = E.rwMerge(save, it); toast({ ok: '등급 상승!', gold: '골드 부족', zod: '조드 룬 필요', pair: '합칠 짝이 없음', equipped: '장착 해제 후 가능', max: '최고 등급' }[r]); persist(); render(); }
    if (d.unequip !== undefined) { const w = E.equippedBy(save, selItem); if (w) { const o = ownerOf(w[0]); o.eq[w[1]] = null; persist(); render(); } }
    if (d.discard !== undefined) { showModal(`<h3>버리기</h3><p>이 장비를 버리면 넣은 룬·보석도 함께 사라짐. 되돌릴 수 없음.</p><div class="row"><button class="pri" data-discardok>버리기</button><button data-close>취소</button></div>`); }
    if (d.discardok !== undefined) { const w = E.equippedBy(save, selItem); if (w) { const o = ownerOf(w[0]); o.eq[w[1]] = null; } save.items = save.items.filter(x => x.uid !== selItem); selItem = null; hideModal(); persist(); render(); }
    if (d.rup) { const [i, n] = d.rup.split(':').map(Number); let k = 0; while (k < n && E.runeUp(save, i)) k++; if (k) toast(`${D.RUNES[i + 1]} ×${k} 합성`); persist(); render(); }
    if (d.gup) { const [g, q] = d.gup.split(':'); if (E.gemUp(save, g, +q)) toast(`${D.GEM_Q[+q + 1]} ${D.GEM_KO[g]} 합성`); persist(); render(); }
    if (d.hinfo) heroInfo(d.hinfo);
    if (d.up) { lastHero = null; upModal(d.up); }
    if (d.diff !== undefined) { const nd = +d.diff; if (nd <= (save.diffMax || 0) && nd !== (save.diff || 0)) { E.setDiff(save, nd); persist(); render(); toast(D.DIFFS[nd].n + ' 난이도'); } }
    if (d.stab) { stashTab = d.stab; render(); }
    if (d.fv) { const r = rankDocs.find(x => x.id === d.fv); if (!r) return; const nmv = esc((rankNames[d.fv] && rankNames[d.fv].name) || '모험가');
      showModal(`<h3>${nmv}의 성채 ${r.title ? `<span class="note">「${esc(r.title)}」</span>` : ''}</h3><p class="note">진행 ${r.wave || 0} · 환생 ${r.reb || 0} · 고통 최고 ${tormOf(r) ? Math.floor(tormOf(r) / 1000) + '단계 ' + tormOf(r) % 1000 : '-'}</p>${(r.line || []).length ? `<table><thead><tr><th>영웅</th><th class="n">Lv</th><th>등급</th><th>무기</th><th class="n">장비</th></tr></thead><tbody>${r.line.map(x => D.HERO[x.id] ? `<tr><td style="color:${D.CLASSES[D.HERO[x.id].cls].color}">${D.HERO[x.id].name}</td><td class="n">${x.l}</td><td style="color:${D.GRADE_COL[x.g || 0]}">${D.GRADES[x.g || 0]}</td><td>${esc(x.w || '-')}</td><td class="n">${x.n}/10</td></tr>` : '').join('')}</tbody></table>` : '<p class="note">배치 기록 없음 (그 친구가 다음 클리어 때 갱신)</p>'}<div class="row"><button data-close>닫기</button></div>`); return; }
    if (d.autoeq) { autoEquip(d.autoeq); return; }
    if (d.invg !== undefined) { save.opts.invGrid = d.invg === '1'; persist(); render(); return; }
    if (d.bsell !== undefined) { const L = E.bulkSellList(save, +d.bsell); showModal(`<h3>일괄 정리</h3><p>${D.GRADES[+d.bsell]} 이하 장비 <b>${L.length}개</b>를 골드로 판매합니다.</p><p><b>판매한 장비는 되돌릴 수 없습니다.</b> 잠금·장착 중·유니크·세트·룬워드·제작·타락 장비와 룬·보석이 박힌 장비는 빠집니다.</p><div class="row"><button class="pri" data-bsell2="${d.bsell}" ${L.length ? '' : 'disabled'}>${L.length}개 판매</button><button data-close>취소</button></div>`); return; }
    if (d.bsell2 !== undefined) { const r = E.bulkSell(save, +d.bsell2); hideModal(); toast(`${r.n}개 판매 · 골드 +${fmt(r.gold)}`); persist(); render(); return; }
    if (d.tut !== undefined) { tutStep(0); return; }
    if (d.tutn !== undefined) { tutStep(+d.tutn); return; }
    if (d.imp !== undefined) { const t = ($('#impTxt').value || '').trim(); let o = null; try { o = JSON.parse(decodeURIComponent(escape(atob(t)))); } catch (e) { o = null; } if (!o || !o.heroes || !o.slots) { toast('코드를 읽을 수 없음'); return; }
      showModal(`<h3>세이브 불러오기</h3><p><b>지금 이 기기의 진행이 코드의 진행으로 완전히 덮어써지고, 되돌릴 수 없습니다.</b> 필요하면 먼저 지금 세이브의 내보내기 코드를 복사해 두세요.</p><p class="note">코드 속 진행: 최고 웨이브 ${o.best || 0} · 영웅 ${Object.keys(o.heroes).length}명 · 환생 ${(o.reb && o.reb.count) || 0}회</p><div class="row"><button class="pri" id="impGo">덮어쓰고 불러오기</button><button data-close>취소</button></div>`);
      $('#impGo').onclick = () => { o.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} location.reload(); }; return; }
    if (d.go) { goTab(d.go); return; }
    if (d.bak !== undefined) { backupModal(); return; }
    if (d.land !== undefined) { hideModal(); const el = document.documentElement; (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).then(() => screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : Promise.reject()).then(() => toast('가로 전체화면')).catch(() => toast('이 화면에선 자동 전환이 막혀 있음 · 폰 자동 회전을 켜고 가로로 돌려주세요')); return; }
    if (d.hlbl !== undefined) { save.opts.hubLbl = +d.hlbl; persist(); document.querySelectorAll('[data-hlbl]').forEach(b => { const on = b.dataset.hlbl === d.hlbl; b.classList.toggle('on', on); b.classList.toggle('pri', on); }); if (tab === 'town') renderTab(); return; }
    if (d.tgl) { const t = $('#' + d.tgl); if (t) { t.click(); const me = document.querySelector(`[data-tgl="${d.tgl}"]`); if (me) me.classList.toggle('on', t.classList.contains('on')); } return; }
    if (d.tab2) { const N = NPC[d.tab2], k = E.chalKey('d'), tip = TIPS[(parseInt(k.replace(/-/g, ''), 10) + Object.keys(NPC).indexOf(d.tab2)) % TIPS.length], line = N.lines[Math.floor(Math.random() * N.lines.length)];
      showModal(`<h3>${N.n}</h3><p style="font-size:16px;font-family:'Noto Serif KR',serif">“${line}”</p><p class="note">오늘의 팁 · ${tip}</p><div class="row"><button class="pri" data-tab3="${d.tab2}">${N.go}</button><button data-close>닫기</button></div>`); return; }
    if (d.tab3) { hideModal(); const b = document.querySelector(`.tabs [data-tab="${d.tab3}"]`); if (b) b.click(); return; }
    if (d.ward) { if (E.buyWard(save, d.ward)) { toast(D.WARDS[d.ward] + ' 완성'); persist(); render(); } return; }
    if (d.cor !== undefined) { const it = E.itemBy(save, selItem); if (!it) return; showModal(`<h3>타락시키기</h3><p>${itemName(it)}에 부패의 구슬을 씁니다 (◆ ${D.CORRUPT_COST}).</p><p><b>되돌릴 수 없습니다.</b> 결과는 무작위: 망가짐(효과 −20%) 25%, 변화 없음 25%, 타락 속성 추가 30%, 소켓 +1~2 20%. 장비 하나에 한 번만 가능합니다.</p><div class="row"><button class="pri" data-cor2>타락시키기</button><button data-close>취소</button></div>`, true); return; }
    if (d.cor2 !== undefined) { const r = E.corrupt(save, selItem); hideModal(); if (!r) return; if (r.err) { toast(r.err); return; } toast('타락 결과: ' + r.t); persist(); render(); return; }
    if (d.skv !== undefined) { const [hid, v] = d.skv.split(':'); save.heroes[hid].skv = +v; persist(); heroInfo(hid); return; }
    if (d.chal) { startChal(d.chal); return; }
    if (d.engr) { if (E.engrUp(save, d.engr)) { toast(D.ENGR[d.engr].name + ' Lv ' + save.engr[d.engr]); persist(); render(); } }
    if (d.charm) { const [hid, k] = d.charm.split(':'), cls = D.HERO[hid].cls, list = (save.charms || []).filter(c => k === 'a' ? c.type === 'anni' : c.type === 'torch' && c.cls === cls).sort((a, b) => b.v - a.v);
      showModal(`<h3>${k === 'a' ? '애니힐러스' : D.CLASSES[cls].name + ' 횃불'} 장착 · ${D.HERO[hid].name}</h3><p class="note">${k === 'a' ? '우버 디아블로 보상 · 영웅마다 1개' : '횃불 던전 보상 · 같은 직업 영웅만'} · 다른 영웅이 끼고 있으면 옮겨 옴</p><div class="inv">${list.map(c => { const ow = E.charmOwner(save, c.uid); return `<button class="it" data-chpick="${hid}:${k}:${c.uid}"><span class="tx"><b style="color:${k === 'a' ? '#ff8040' : '#ffc060'}">수치 ${c.v}</b><span class="note">${k === 'a' ? `피해 +${c.v * 2}%` : `피해 +${c.v * 3}%`}${ow ? ' · ' + D.HERO[ow[0]].name + ' 장착 중' : ''}</span></span></button>`; }).join('') || '<span class="note">해당 참이 없음. 보스 던전 탭의 우버 던전에서 획득</span>'}</div><div class="row" style="margin-top:8px"><button data-chpick="${hid}:${k}:0">해제</button><button data-close>닫기</button></div>`); }
    if (d.chpick) { const [hid, k, cu] = d.chpick.split(':'), uidv = +cu; if (uidv) { const ow = E.charmOwner(save, uidv); if (ow) save.heroes[ow[0]].charm[ow[1]] = null; } save.heroes[hid].charm = save.heroes[hid].charm || {}; save.heroes[hid].charm[k] = uidv || null; hideModal(); persist(); render(); heroInfo(hid); }
    if (d.chdel) { save.charms = (save.charms || []).filter(c => c.uid !== +d.chdel); persist(); render(); }
    if (d.rebup) { if (E.rebBuy(save, d.rebup)) { persist(); render(); } }
    if (d.rebask !== undefined) { const g = E.rebGain(save); showModal(`<h2>환생하시겠습니까?</h2><p><b>되돌릴 수 없는 작업입니다.</b> 모든 영웅과 용병의 레벨이 1로, 성채 레벨이 1로 돌아가고, 골드와 모든 난이도의 웨이브 진행이 초기화되어 노말 1웨이브부터 다시 시작합니다.</p><p>고용한 영웅, 장비·룬·보석, 룬워드, 카드 등급과 별, 참, 세계석 파편, 업적, 보스 던전 해금, 해금한 난이도는 그대로 유지됩니다.</p><p>받는 계승 포인트: <b style="color:#c8a0ff">+${g}</b></p><div class="row"><button class="pri" data-rebgo>환생</button><button data-close>취소</button></div>`); }
    if (d.rebgo !== undefined) { const g = E.rebirth(save); hideModal(); if (g) { persist(); pushRecord(); render(); toast(`환생 완료 · 계승 포인트 +${g}`); } }
    if (d.pload !== undefined) { const p = (save.presets || [])[+d.pload]; if (p) { const used = new Set(); for (const f in save.slots) save.slots[f] = (p.slots[f] || [null, null, null]).map(id => id && save.heroes[id] && !used.has(id) && (used.add(id), true) ? id : null); if (p.mercSel && save.mercs && save.mercs[p.mercSel]) E.mercSelect(save, p.mercSel); let moved = 0, miss = 0; if (p.eq) for (const id in p.eq) { if (!save.heroes[id]) continue; for (const k in p.eq[id]) { const uidv = p.eq[id][k]; if (!uidv) continue; if (!E.itemBy(save, uidv)) { miss++; continue; } const w = E.equippedBy(save, uidv); if (w && !(w[0] === id && w[1] === k)) { ownerOf(w[0]).eq[w[1]] = null; moved++; } save.heroes[id].eq[k] = uidv; } } persist(); render(); toast(`프리셋 「${p.name}」 적용${p.eq ? ' · 장비 교체' : ''}${moved ? ` (${moved}개 옮김)` : ''}${miss ? ` · 없어진 장비 ${miss}개` : ''}`); } }
    if (d.psave !== undefined) { const ps = save.presets || []; showModal(`<h3>현재 배치 저장</h3><p class="note">성채 층 배치와 출전 용병을 저장. 장비를 같이 저장하면 불러올 때 그 장비로 다시 갈아 끼움 (다른 영웅이 끼고 있으면 빼서 옮김).</p><label class="note" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pEq" checked>배치된 영웅의 장비도 같이 저장</label><input id="pName" maxlength="10" placeholder="예: 보스용, 파밍용" style="width:100%;padding:8px;margin:6px 0;background:#120e0a;border:1px solid #5a4a30;color:#e8e0d0;border-radius:4px"><div class="row">${[0, 1, 2].map(i => `<button class="pri" data-pput="${i}">${i + 1}번 칸에 저장${ps[i] ? ` (「${esc(ps[i].name)}」 덮어쓰기)` : ''}</button>`).join('')}<button data-close>닫기</button></div>`); }
    if (d.pman !== undefined || d.pren !== undefined || d.pdel !== undefined) {
      const ps = save.presets || [];
      if (d.pren !== undefined) { const v = ($('#pr' + d.pren).value || '').trim(); if (v && ps[+d.pren]) { ps[+d.pren].name = v.slice(0, 10); persist(); renderKeep(); toast('이름 변경'); } }
      if (d.pdel !== undefined) { ps[+d.pdel] = null; persist(); renderKeep(); toast('프리셋 삭제'); }
      showModal(`<h3>프리셋 관리</h3><table><tbody>${[0, 1, 2].map(i => ps[i] ? `<tr><td>${i + 1}</td><td><input id="pr${i}" value="${esc(ps[i].name)}" maxlength="10" style="width:100%;padding:6px;background:#120e0a;border:1px solid #5a4a30;color:#e8e0d0;border-radius:4px"></td><td class="note">${Object.values(ps[i].slots).flat().filter(Boolean).length}명${ps[i].eq ? ' · 장비 포함' : ''}</td><td><button class="sm" data-pren="${i}">이름 저장</button> <button class="sm" data-pdel="${i}">삭제</button></td></tr>` : `<tr><td>${i + 1}</td><td class="note" colspan="3">비어 있음</td></tr>`).join('')}</tbody></table><div class="row" style="margin-top:8px"><button data-close>닫기</button></div>`);
    }
    if (d.pput !== undefined) { const nm = ($('#pName').value || '').trim() || ['보스용', '파밍용', '던전용'][+d.pput]; save.presets = save.presets || []; const withEq = $('#pEq') && $('#pEq').checked, eq = {}; if (withEq) for (const id of Object.values(save.slots).flat()) if (id && save.heroes[id]) eq[id] = Object.assign({}, save.heroes[id].eq); save.presets[+d.pput] = { name: nm, slots: JSON.parse(JSON.stringify(save.slots)), mercSel: save.mercSel || null, eq: withEq ? eq : null }; hideModal(); persist(); render(); toast(`프리셋 「${nm}」 저장`); }
    if (d.dq) { const n = E.dailyClaim(save, d.dq); if (n) { toast('◆ 세계석 파편 +' + n); persist(); render(); } }
    if (d.title !== undefined) { save.title = d.title || null; persist(); render(); pushRecord(); }
    if (d.lock !== undefined) { const it = E.itemBy(save, selItem); if (it) { it.locked = !it.locked; persist(); render(); } }
    if (d.bulk !== undefined) bulkModal(+d.bulk || 2);
    if (d.bulkgo) { const r = E.bulkRun(save, +d.bulkgo); persist(); render(); const lines = Object.entries(r.acc).map(([k, n]) => `${k} ×${n}`).concat(Object.entries(r.sock).map(([k, n]) => `${k} 최대 소켓 ×${n}`)); showModal(`<h3>일괄 승급 결과</h3><p>${lines.join('<br>') || '승급할 장비가 없음'}${r.zod ? `<br><span class="note">조드 ${r.zod}개 사용</span>` : ''}</p><div class="row"><button data-close>닫기</button></div>`); }
    if (d.rkey) { rankKey = d.rkey; viewRank(); }
    if (d.cubeitem) { const r = D.CUBE_ITEM.find(x => x.id === d.cubeitem), list = save.items.filter(r.need); showModal(`<h3>${r.name}</h3><p class="note">${r.desc}</p><div class="inv">${list.map(it => `<button class="it" data-cubepick="${r.id}:${it.uid}">${itemIcon(D, it, 46)}<span class="tx"><span>${itemName(it)}</span><span class="note">${D.BASES[it.base].name}${E.equippedBy(save, it.uid) ? ' · 장착 중' : ''}</span></span></button>`).join('')}</div><div class="row" style="margin-top:8px"><button data-close>닫기</button></div>`); }
    if (d.cubepick) { const [rid, uid2] = d.cubepick.split(':'), res = E.cubeItem(save, rid, +uid2); hideModal(); if (res) { toast('큐브 결과: ' + res); persist(); render(); } }
    if (d.shop === 'relic') { const r = E.buyRelic(save); if (r.err) toast(r.err); else { persist(); render(); relicPop({ relicNew: [r.tag] }); } return; }
    if (d.shop) { if (d.shop === 'cards') { const g = E.buyCards(save); if (g) { toast('카드: ' + Object.entries(g).map(([id, n]) => D.HERO[id].name + ' +' + n).join(', ')); persist(); render(); } } else { const r = E.openBox(save, d.shop); if (r.err) toast(r.err); else { persist(); render(); showModal(`<h3>${d.shop === 'box1' ? '일반' : '고급'} 장비 상자</h3><div class="ihead" style="margin:10px 0">${itemIcon(D, r.it, 72)}<div><h3 style="font-size:18px">${itemName(r.it)}</h3><span class="note">${D.BASES[r.it.base].name}${D.BASES[r.it.base].acc || r.it.uniq || r.it.set ? '' : ' · ' + r.it.sock + '소켓'}</span><p style="margin:4px 0">${fxText(E.itemFx(r.it, D.BASES[r.it.base].slot)) || '<span class="note">소켓에 룬·보석을 넣어 사용</span>'}</p></div></div><div class="row"><button class="pri" data-shop="${d.shop}">한 번 더</button><button data-close>닫기</button></div>`); } } }
    if (d.ticket) { if (E.buyTicket(save, d.ticket)) { toast('입장권 +1'); persist(); render(); } }
    if (d.bstash !== undefined) { if (E.buyStash(save)) { toast('창고 +' + D.STASH_STEP + '칸'); persist(); render(); } }
    if (d.bspd) { if (E.buySpeed(save, +d.bspd)) { toast(d.bspd + '배속 구매'); persist(); render(); } }
    if (d.star) { if (E.starUp(save, d.star)) { toast('별 +1'); persist(); render(); heroInfo(d.star); } }
    if (d.promo) { if (E.promote(save, d.promo)) { toast(D.GRADES[save.heroes[d.promo].grade] + ' 승급!'); persist(); render(); heroInfo(d.promo); } }
    if (d.ssort) { stashSort = d.ssort; render(); }
    if (d.dun) startWave(d.dun);
    if (d.uber) startWave(d.uber);
    if (d.dbuy) { const [id, sid] = d.dbuy.split(':'), r = E.dunBuy(save, id, sid); if (r) { toast('획득: ' + r); persist(); render(); } }
    if (d.upn) doUp(d.upn === 'max' ? 500 : +d.upn);
    if (d.upclose !== undefined) { upKey = null; hideModal(); }
    if (d.close !== undefined) { lastHero = null; hideModal(); }
    if (d.res !== undefined) closeResult(d.res);
  });
  function pickHero(key) {
    const [f] = key.split(':');
    const list = Object.keys(save.heroes).filter(id => D.HERO[id].melee === (f === 'g'));
    showModal(`<h3>${FLOOR_NAME[f]} 배치</h3><p class="note">${f === 'g' ? '근접 영웅만' : '원거리 영웅만'} 배치 가능. 다른 칸에 있던 영웅은 옮겨짐.</p><div class="heroes">${list.map(id => { const H = D.HERO[id], sl = E.slotOf(save, id); return `<button class="it" data-pick="${id}" data-target="${key}"><b style="color:${D.CLASSES[H.cls].color}">${H.name}</b><span class="note">Lv ${save.heroes[id].lvl}${sl ? ' · ' + FLOOR_NAME[sl[0]] : ''}</span></button>`; }).join('') || '<span class="note">고용한 영웅이 없음. 영웅 탭에서 고용</span>'}</div><div class="row" style="margin-top:8px"><button data-pick="" data-target="${key}">비우기</button><button data-close>닫기</button></div>`);
  }
  /* 장비 비교: 수치 차이 + 영웅 초당 피해 변화 */
  const statKey = k => (D.STAT_KO[k] || k).replace(' %', '');
  function fxDiff(nf, of) { const ks = [...new Set(Object.keys(nf).concat(Object.keys(of)))]; return ks.map(k => { const dv = Math.round(((nf[k] || 0) - (of[k] || 0)) * 10) / 10; if (!dv) return ''; const pct = (D.STAT_KO[k] || '').includes('%'); return `<span style="color:${dv > 0 ? '#8fe07a' : '#ff7060'}">${statKey(k)} ${dv > 0 ? '+' : ''}${dv}${pct ? '%' : ''}</span>`; }).filter(Boolean).join(' · ') || '<span class="note">수치 변화 없음</span>'; }
  function dpsWith(id, slot, uidv) { if (!save.heroes[id]) return null; const c = JSON.parse(JSON.stringify(save)); E.fixSave(c); for (const h in c.heroes) for (const k in c.heroes[h].eq) if (c.heroes[h].eq[k] === uidv) c.heroes[h].eq[k] = null; c.heroes[id].eq[slot] = uidv; if (slot === 'w' && uidv) { const it = E.itemBy(c, uidv); if (it && D.TWO_HAND.includes(it.base)) c.heroes[id].eq.s = null; } return E.heroDetail(c, id).dps; }
  function cmpLine(who, slot, it) {
    const o = ownerOf(who), cur = o && o.eq[slot] && E.itemBy(save, o.eq[slot]), st = D.slotType(slot);
    let h = fxDiff(E.itemFx(it, st), cur ? E.itemFx(cur, st) : {});
    if (save.heroes[who]) { const base = E.heroDetail(save, who).dps, nd = dpsWith(who, slot, it.uid), pc = base ? (nd / base - 1) * 100 : 0; h = `<b style="color:${pc > 0.5 ? '#8fe07a' : pc < -0.5 ? '#ff7060' : '#c8b890'}">초당 피해 ${pc > 0 ? '+' : ''}${pc.toFixed(1)}%</b> · ` + h; }
    return { html: h, cur };
  }
  function pickEquip(key) {
    const [who, slot] = key.split(':');
    const hw = save.heroes[who] && save.heroes[who].eq.w && E.itemBy(save, save.heroes[who].eq.w);
    if (slot === 's' && hw && D.TWO_HAND.includes(hw.base)) { toast(`${D.BASES[hw.base].name}은(는) 양손 무기라 방패 불가`); return; }
    let list = save.items.filter(it => E.canEquip(it, who, slot, save.merc && save.merc.kind) && !E.equippedBy(save, it.uid));
    if (save.heroes[who] && list.length <= 60) { const sc = new Map(list.map(it => [it.uid, dpsWith(who, slot, it.uid)])); list.sort((a, b) => sc.get(b.uid) - sc.get(a.uid)); }
    const curIt = ownerOf(who) && ownerOf(who).eq[slot] && E.itemBy(save, ownerOf(who).eq[slot]);
    showModal(`<h3>장비 선택 <span class="note">${D.SLOT_KO[slot]} · 현재: ${curIt ? itemName(curIt) : '없음'}${save.heroes[who] ? ' · 초당 피해 높은 순' : ''}</span></h3><p class="note">${who === 'castle' ? '성문은 성채 전용 칸 (보석 = 성채 저항)' : slot === 'w' ? '무기: 보석은 이 영웅 공격 강화' : ['gl', 'b', 'bo', 'r1', 'r2', 'am'].includes(slot) ? D.SLOT_KO[slot] + ': 드랍 등급(일반~신화)에 따라 효과 상승' : slot === 's' ? '방패: 보석은 성채 저항 · 양손 무기(활·지팡이·폴암)와 같이 못 씀' : '방어구: 보석은 성채 능력치'}</p><div class="inv">${list.map(it => `<button class="it" data-eqpick="${it.uid}" data-eqwho="${key}" title="${esc(fxText(E.itemFx(it, D.slotType(slot))) || '효과 없음')}">${itemIcon(D, it, 46)}<span class="tx"><span>${itemName(it)}</span><span style="font-size:12px">${cmpLine(who, slot, it).html}</span></span></button>`).join('') || '<span class="note">장착할 수 있는 장비가 없음</span>'}</div><div class="row" style="margin-top:8px"><button data-eqpick="0" data-eqwho="${key}">해제</button><button data-close>닫기</button></div>`);
  }
  function doEquip(key, uidv) {
    const [who, slot] = key.split(':');
    const o = who === 'castle' ? save.castle : who === 'merc' ? save.merc : save.heroes[who];
    o.eq[slot] = uidv || null;
    if (slot === 'w' && o.eq.s && uidv) { const it = E.itemBy(save, uidv); if (it && D.TWO_HAND.includes(it.base)) { o.eq.s = null; toast('양손 무기 · 방패 해제'); } }
    hideModal(); persist(); render(); if (lastHero && save.heroes[who]) heroInfo(lastHero);
  }
  function pickInsert(kind) {
    const it = E.itemBy(save, selItem);
    if (kind === 'rune') {
      const rows = D.RUNES.map((r, i) => { if (!save.runes[i]) return ''; const pv = E.previewRw(it, i); return `<button class="it" data-insr="${i}"><span class="rune">${r} <span class="note">×${save.runes[i]}</span></span><span class="note">${pv.length ? '가능: ' + pv.map(w => w.name).join(', ') : '<span style="color:#e06050">이 순서로는 룬워드 없음</span>'}</span></button>`; }).join('');
      showModal(`<h3>룬 넣기 <span class="note">${it.ins.length + 1}번째 소켓</span></h3><p class="note">넣은 룬은 뺄 수 없음 (원작 규칙). 미리보기를 확인하고 넣기.</p><div class="inv">${rows || '<span class="note">룬이 없음</span>'}</div><div class="row" style="margin-top:8px"><button data-close>닫기</button></div>`);
    } else {
      const slot = D.BASES[it.base].slot, rows = []; for (const g of D.GEMS) for (let q = 0; q < 5; q++) if (save.gems[g][q]) { const fx = D.GEM_FX[slot][g]; rows.push(`<button class="it" data-insg="${g}" data-insq="${q}"><span style="color:${D.GEM_COL[g]}">${D.GEM_Q[q]} ${D.GEM_KO[g]} <span class="note">×${save.gems[g][q]}</span></span><span class="note">${fx ? D.STAT_KO[fx[0]] + ' ' + fx[1][q] : ''}</span></button>`); }
      showModal(`<h3>보석 넣기</h3><p class="note">보석을 넣으면 이 장비는 룬워드가 될 수 없음.</p><div class="inv">${rows.join('') || '<span class="note">보석이 없음</span>'}</div><div class="row" style="margin-top:8px"><button data-close>닫기</button></div>`);
    }
  }

  /* ================= 전투 ================= */
  let B = null, ts = 40, bg = null, raf = 0, last = 0, time = 0, labels = [], hoverMon = null, speed = save.opts.speed || 1, curWave = 1;
  const cv = $('#cv'), ctx = cv.getContext('2d');
  let curDun = null, curChal = null;
  function startChal(k) { const C = D.CHAL[k], st = E.chalState(save, k); if (st.tries >= C.tries) { toast('오늘(이번 주) 도전 횟수를 다 썼음'); return; } st.tries++; persist(); const X = E.chalSave(save, k); curChal = { k, cs: X.cs, wave: 5, seed: Date.now() & 0xffff }; startWave(); }
  function startWave(dun) {
    if (!Object.values(save.slots).some(a => a.some(Boolean)) && !save.merc) { toast('영웅을 먼저 배치하세요'); return; }
    curDun = typeof dun === 'string' ? dun : null; if (curDun) curChal = null;
    if (curDun && D.UBER[curDun]) { const w = E.uberEnter(save, curDun); if (!w) { toast('오늘은 입장할 수 없음'); curDun = null; return; } curWave = w; persist(); B = E.create(save, curWave, { dun: curDun }); B.dunTier = 0; }
    else if (curDun) { const tier = E.dunState(save).tier[curDun], w = E.dunEnter(save, curDun); if (!w) { toast('오늘 입장 횟수를 다 썼음'); curDun = null; return; } curWave = w; persist(); B = E.create(save, curWave, { dun: curDun }); B.dunTier = tier; }
    else if (curChal) { curWave = curChal.wave; B = E.create(curChal.cs, curWave, { chal: true, seed: curChal.seed + curWave }); }
    else { curWave = save.opts.repeat && save.best > 0 ? Math.min(save.best, D.MAX_WAVE) : Math.min(save.wave, D.MAX_WAVE); B = E.create(save, curWave); }
    R.reset(); labels = []; time = 0;
    $('#battle').classList.add('on');
    const DG = curDun && (D.UBER[curDun] ? { name: D.UBER[curDun].name } : D.DUNGEONS.find(x => x.id === curDun));
    $('#bWave').textContent = curChal ? `${D.CHAL[curChal.k].n} · 웨이브 ${curWave}` : DG ? `${DG.name}${B.dunTier ? ' · ' + B.dunTier + '단계' : ''}` : `${save.diff ? D.dif(save.diff).n + ' · ' : ''}웨이브 ${curWave}${D.NAMED_WAVES[curWave] ? ' · ' + D.SUPER[D.NAMED_WAVES[curWave]].name : ''}`;
    const sh = $('#bShrine'); if (B.shrine) { sh.style.display = ''; sh.textContent = B.shrine.name + ': ' + B.shrine.desc; } else sh.style.display = 'none';
    bossSeen = {}; $('#bossBar').style.display = 'none'; document.body.classList.add('inbattle');

    { const DGn = curDun ? (D.UBER[curDun] || D.DUNGEONS.find(x => x.id === curDun) || {}).name : null, A = D.actOf(Math.min(curWave || 1, D.MAX_WAVE)); stageFx('waveband', curChal ? `<small>${D.CHAL[curChal.k].n}</small><b>웨이브 ${curWave}</b>` : DGn ? `<small>던전</small><b>${esc(DGn)}</b>` : `<small>액트 ${A.n} · ${A.name}</small><b>웨이브 ${curWave}</b>${D.NAMED_WAVES[curWave] ? `<i>${D.SUPER[D.NAMED_WAVES[curWave]].name}</i>` : ''}`, 1900); } $('#bSkip').style.display = !curDun && !curChal && curWave < (save.best || 0) ? '' : 'none'; $('#bNum').classList.toggle('on', save.opts.nums !== false); $('#bHq').classList.toggle('on', hqOn());
    buildSkills(); resize(); updAuto();
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  // 액트 보스 컷신: 화면이 어두워지고 초상·이름 (1.6초 정지, 누르면 넘김)
  let cutUntil = 0; const BTITLE = { andariel: '고뇌의 처녀', duriel: '고통의 군주', mephisto: '증오의 군주', diablo: '공포의 군주', baal: '파괴의 군주', uberdiablo: '공포의 화신', ubermeph: '증오의 화신', uberbaal: '파괴의 화신' };
  const cutscene = bm => { const st = $('#stage'), ov = document.createElement('div'); ov.className = 'cut'; ov.innerHTML = `<canvas width="220" height="220"></canvas><div><small>${BTITLE[bm.supId] || '보스'}</small><b>${esc(bm.name)}</b><span class="note">누르면 넘김</span></div>`; st.appendChild(ov); setTimeout(() => $('#bossBan').classList.remove('on'), 0);
    const c = ov.querySelector('canvas').getContext('2d'); let t0 = performance.now(); cutUntil = t0 + 1700; const draw = () => { if (!ov.isConnected) return; const tt = (performance.now() - t0) / 1000; c.clearRect(0, 0, 220, 220); R.drawMonster(c, Object.assign({}, bm, { dir: Math.PI, spd: 0.4 }), 110, 175, 190, tt, {}); if (performance.now() < cutUntil) requestAnimationFrame(draw); }; draw();
    const end = () => { cutUntil = 0; ov.classList.add('out'); setTimeout(() => ov.remove(), 350); }; ov.onclick = end; setTimeout(end, 1700); };
  // 보스 연출: 등장 배너 + 상단 고정 체력바
  let bossSeen = {};
  const bossUi = () => { const bm = B.mons.filter(m => m.alive && (m.boss || m.grade === 'super') && !m.isClone).sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0))[0], bar = $('#bossBar');
    if (!bm) { bar.style.display = 'none'; return; }
    if (!bossSeen[bm.id]) { bossSeen[bm.id] = 1; if (bm.boss) { SND.boss(); if (save.opts.cut !== false && !curChal) cutscene(bm); } const bn = $('#bossBan'); bn.innerHTML = `<small>${bm.boss ? '보스' : '네임드'}</small>${esc(bm.name)}`; bn.classList.remove('on'); void bn.offsetWidth; bn.classList.add('on'); }
    bar.style.display = ''; bar.querySelector('b').textContent = bm.name; const p = Math.max(0, bm.hp / bm.maxhp); bar.querySelector('i').style.width = (p * 100) + '%'; bar.querySelector('span').textContent = (p * 100).toFixed(p < 0.1 ? 1 : 0) + '%'; bar.classList.toggle('sup', !bm.boss); };
  function buildSkills() {
    { const sk = $('#skills'), n = B.towers.length; sk.style.setProperty('--sc', n > 6 ? 2 : 1); sk.style.setProperty('--sw', n > 6 ? '58px' : '66px'); }
    $('#skills').innerHTML = B.towers.map(t => `<button class="skb" data-tw="${t.id}" title="${t.isMerc ? esc(t.H.name) : t.H.name} · ${t.H.sk.name}" style="--cc:${t.isMerc ? D.MERC.color : D.CLASSES[t.H.cls].color}"><canvas class="skic"></canvas><span class="skh">${t.isMerc ? esc(t.H.name) : t.H.name}</span><span class="skn">${t.H.sk.name}</span><span class="note" data-cdt="${t.id}"></span><span class="cdv" data-cdv="${t.id}"></span></button>`).join('');
    requestAnimationFrame(skIcons);
  }
  $('#skills').addEventListener('click', e => { const b = e.target.closest('[data-tw]'); if (!b || !B) return; const t = B.towers.find(x => x.id === +b.dataset.tw); if (t && !E.cast(B, t)) toast(t.skCd > 0 ? `쿨타임 ${Math.ceil(t.skCd)}초` : '대상 없음'); });
  const TEST_SPEED = true;   // 테스트용: 배속 전부 해금 (배포 전 false로)
  const spdOk = v => TEST_SPEED || v === 1 || !!(save.speeds || {})[v];
  document.querySelectorAll('[data-spd]').forEach(b => b.addEventListener('click', () => { if (!spdOk(+b.dataset.spd)) { toast(b.dataset.spd + 'x는 전투 탭에서 세계석 파편으로 구매'); return; } speed = +b.dataset.spd; save.opts.speed = speed; updAuto(); }));
  $('#bAuto').addEventListener('click', () => { save.opts.autoSkill = !save.opts.autoSkill; if (B) B.autoSkill = save.opts.autoSkill; updAuto(); persist(); });
  $('#bQuit').addEventListener('click', () => { if (B && B.phase === 'run') { B.phase = 'lost'; B.events.push({ t: 'end', win: false, quit: true }); } });
  const updAuto = () => { if (!spdOk(speed)) speed = 1; $('#bAuto').classList.toggle('on', save.opts.autoSkill); document.querySelectorAll('[data-spd]').forEach(b => { b.classList.toggle('on', +b.dataset.spd === speed); b.textContent = (spdOk(+b.dataset.spd) ? '' : '🔒') + b.dataset.spd + 'x'; }); };
  const skIcons = () => { const cs = document.querySelectorAll('#skills .skic'); B && B.towers.forEach((t, i) => cs[i] && R.heroIcon(cs[i], t)); };
  function resize() {
    if (!B) return;
    const box = $('#stage'), bt = $('#battle'); bt.classList.remove('fitv'); box.style.height = '';
    const w = box.clientWidth, h = box.clientHeight;
    // 세로 화면: 전장을 확대하고 좌우로 밀어서 봄 (성채 쪽이 기본)
    const portrait = h > (w / D.W) * D.H * 1.15, zoom = portrait && save.opts.zoom === true;
    ts = zoom ? Math.max(12, Math.min(h / D.H, w * 2.6 / D.W)) : Math.max(12, Math.min(w / D.W, h / D.H));
    if (!zoom && h - ts * D.H > 70) { bt.classList.add('fitv'); box.style.height = Math.ceil(ts * D.H) + 'px'; }   // 남는 세로 공간은 스킬·영웅 패널로
    requestAnimationFrame(skIcons);
    box.classList.toggle('zoom', zoom); $('#bZoom').style.display = portrait ? '' : 'none'; $('#bZoom').textContent = zoom ? '전체 보기' : '확대';
    const dpr = DPR();
    cv.width = Math.round(ts * D.W * dpr); cv.height = Math.round(ts * D.H * dpr);
    cv.style.width = ts * D.W + 'px'; cv.style.height = ts * D.H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg = R.makeSideBg(ts, cv.width, cv.height, dpr, save.castle.lvl, { f2: true, f3: E.floorOk(save, 'f3'), f4: E.floorOk(save, 'f4') }, D.dunTheme(curDun, curWave));
  }
  new ResizeObserver(() => resize()).observe($('#stage'));
  $('#bHq').addEventListener('click', () => { save.opts.hq = !hqOn(); persist(); $('#bHq').classList.toggle('on', hqOn()); });
  $('#bNum').addEventListener('click', () => { save.opts.nums = save.opts.nums === false; persist(); $('#bNum').classList.toggle('on', save.opts.nums !== false); });
  $('#bSkip').addEventListener('click', () => { if (!B || B.phase !== 'run' || curDun) return; const t0 = performance.now(); let n = 0; while (B.phase === 'run' && n < 24000 && performance.now() - t0 < 2500) { E.step(B, 0.05); if (save.opts.autoSkill) for (const t of B.towers) if (E.skillReady(B, t)) E.cast(B, t); n++; } B.nums.length = 0; B.fx.length = 0; if (B.phase === 'run') toast('너무 길어서 일부만 건너뜀'); });
  // 확대 모드 자동 추적: 3초간 손대지 않으면 앞선 몬스터 쪽으로
  let lastTouch = 0; ['pointerdown', 'touchstart', 'wheel'].forEach(ev => $('#cvwrap').addEventListener(ev, () => (lastTouch = Date.now()), { passive: true }));
  const follow = () => { const wr = $('#cvwrap'); if (true || !B || !$('#stage').classList.contains('zoom') || Date.now() - lastTouch < 3000) return; const al = B.mons.filter(m => m.alive && m.x < 20); const V = wr.clientWidth / ts;
    let tgt = 0; if (al.length) { const minX = Math.min(...al.map(m => m.x)); if (minX > V - 1.5) tgt = (minX - V * 0.45) * ts; } tgt = Math.max(0, Math.min(wr.scrollWidth - wr.clientWidth, tgt)); if (Math.abs(wr.scrollLeft - tgt) > ts * 0.8) wr.scrollTo({ left: tgt, behavior: 'smooth' }); };
  $('#bZoom').addEventListener('click', () => { save.opts.zoom = save.opts.zoom !== true; persist(); resize(); });
  $('#offR').addEventListener('click', () => { const wr = $('#cvwrap'); wr.scrollTo({ left: wr.scrollWidth, behavior: 'smooth' }); });
  // 확대 모드: 화면 밖(오른쪽) 몬스터 수 표시
  const updOff = () => { const st = $('#stage'), o = $('#offR'); if (!B || !st.classList.contains('zoom')) { o.style.display = 'none'; return; } const wr = $('#cvwrap'), atEnd = wr.scrollLeft + wr.clientWidth >= wr.scrollWidth - 4, vis = atEnd ? 99 : (wr.scrollLeft + wr.clientWidth) / ts, n = B.mons.filter(m => m.alive && m.x > vis).length; o.style.display = n ? '' : 'none'; if (n) o.textContent = '▶ ' + n; };
  const toW = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / ts, y: (e.clientY - r.top) / ts }; };
  cv.addEventListener('pointermove', e => { if (!B) return; const p = toW(e); hoverMon = B.mons.filter(m => m.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - 0.3 - p.y) - Math.hypot(b.x - p.x, b.y - 0.3 - p.y))[0]; if (hoverMon && Math.hypot(hoverMon.x - p.x, hoverMon.y - 0.3 - p.y) > (hoverMon.boss ? 1.2 : 0.6)) hoverMon = null; });
  cv.addEventListener('pointerleave', () => (hoverMon = null));
  cv.addEventListener('pointerdown', e => { if (!B) return; const p = toW(e); const t = B.towers.find(t => Math.hypot(t.x - p.x, t.y - 0.1 - p.y) < 0.6); if (t) { if (!E.cast(B, t)) toast(t.skCd > 0 ? `쿨타임 ${Math.ceil(t.skCd)}초` : '대상 없음'); } });
  const LBL = { rune: ri => [`${D.RUNES[ri]} 룬`, '#ff9a3a'], gem: (g, q) => [`${D.GEM_Q[q]} ${D.GEM_KO[g]}`, D.GEM_COL[g]], item: (b, s, g, ev) => ev && ev.uniq ? [D.UNIQUES[ev.uniq].name, D.UNIQ_COL] : ev && ev.set ? [D.SETS[ev.set].pieces[b][0], D.SET_COL] : D.BASES[b].acc ? [`${D.GRADES[g || 0]} ${D.BASES[b].name}`, D.GRADE_COL[g || 0]] : [`${D.BASES[b].name}${s ? ` [${s}소켓]` : ''}`, s ? '#b0b0b0' : '#e8e0d0'], hammer: () => ['소켓 망치', '#d8b45a'] };
  function loop(now) {
    if (!B) return;
    if (MOB && now - last < 30) { raf = requestAnimationFrame(loop); return; }   // 모바일 30fps
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const sdt = performance.now() < cutUntil ? 0 : dt * speed; time += sdt; if ((B._offT = (B._offT || 0) + dt) > 0.3) { B._offT = 0; updOff(); follow(); }
    let rem = sdt; while (rem > 0 && B.phase === 'run') { const st = Math.min(rem, 1 / 30); E.step(B, st); rem -= st; }
    R.events(B, B.events);
    let ended = null;
    for (const ev of B.events) {
      if (ev.t === 'drop') { const [txt, col] = ev.kind === 'rune' ? LBL.rune(ev.ri) : ev.kind === 'gem' ? LBL.gem(ev.g, ev.q) : ev.kind === 'item' ? LBL.item(ev.base, ev.sock, ev.grade, ev) : ev.kind === 'relic' ? ['성물: ' + D.RELICS.find(r => r.id === ev.id).name, '#e080ff'] : LBL.hammer(); labels.push({ x: ev.x, y: ev.y - 0.6, txt, col, t: 0, big: ev.kind === 'rune' || ev.kind === 'hammer' || ev.kind === 'relic' || (ev.kind === 'item' && (ev.grade > 0 || ev.uniq || ev.set)) }); }
      if (ev.t === 'boss') toast(ev.boss ? `${ev.name} 등장!` : `${ev.name} 출현`);
      if (ev.t === 'msg') toast(ev.s);
      if (ev.t === 'end') ended = ev;
      if (ev.t === 'kill') SND.kill(); if (ev.t === 'drop' && (ev.kind === 'rune' || ev.kind === 'hammer')) SND.rune(); if (ev.t === 'drop' && ev.kind === 'relic') SND.relic();
    }
    B.events.length = 0;
    R.hq = hqOn(); R.frame(ctx, B, ts, {}, sdt, time, bg); if (B.nums.length) SND.hit(); R.drawNums(ctx, B, ts, sdt, save.opts.nums !== false); bossUi();
    R.torches(ctx, ts, time);
    // 성채 피격
    if (B.castle.hit > 0) { ctx.fillStyle = `rgba(200,20,20,${B.castle.hit})`; ctx.fillRect(0, 0, 3.95 * ts, 10.6 * ts); }
    // 궁수대
    // 드랍 이름표 (원작처럼 바닥에 이름)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const l of labels) { l.t += dt; const a = Math.max(0, Math.min(1, 3 - l.t)); ctx.globalAlpha = a; ctx.font = `700 ${Math.max(10, ts * (l.big ? 0.3 : 0.24))}px 'Noto Serif KR',serif`; const w = ctx.measureText(l.txt).width + 10; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(l.x * ts - w / 2, (l.y - l.t * 0.15) * ts - ts * 0.17, w, ts * 0.34); ctx.fillStyle = l.col; ctx.fillText(l.txt, l.x * ts, (l.y - l.t * 0.15) * ts); }
    ctx.globalAlpha = 1; labels = labels.filter(l => l.t < 3);
    // HUD
    $('#bHp').style.width = Math.max(0, B.castle.hp / B.castle.max * 100) + '%'; $('#bHpT').textContent = `${fmt(B.castle.hp)} / ${fmt(B.castle.max)}`;
    $('#bGold').textContent = fmt(B.gold);
    for (const t of B.towers) { const cd = Math.max(0, t.skCd), tot = t.H.sk.cd * (1 - t.cdr / 100); const v = document.querySelector(`[data-cdv="${t.id}"]`); if (v) v.style.setProperty('--p', (cd / tot * 100) + '%'); const tx = document.querySelector(`[data-cdt="${t.id}"]`); if (tx) tx.textContent = cd > 0 ? Math.ceil(cd) + '초' : '준비'; const btn = v && v.parentElement; if (btn) btn.classList.toggle('ready', cd <= 0); }
    // 툴팁
    const tip = $('#tip'), m = hoverMon && hoverMon.alive ? hoverMon : null;
    if (m) { const GC = { normal: '#e8e0d0', minion: '#e8e0d0', champion: '#7c98ff', unique: '#d8b45a', super: '#d8b45a', boss: '#d8b45a' }; tip.innerHTML = `<div class="nm" style="color:${GC[m.grade]}">${esc(m.name)}</div>${m.mods.length ? `<div style="color:#c8c0b0">${m.mods.map(x => D.MODS[x]).join(', ')}</div>` : ''}<div class="note">체력 ${fmt(m.hp)} / ${fmt(m.maxhp)}</div>`; tip.style.display = 'block'; } else tip.style.display = 'none';
    if (ended) { if (B.phase === 'won' && !curChal) { stageFx('vflag', `<div class="flag"></div><b>방어 성공</b>`, 1300); setTimeout(() => finish(ended), 850); } else finish(ended); return; }
    raf = requestAnimationFrame(loop);
  }
  let autoTmr = 0;
  const relicTxt = B => (B.relicNew || []).length ? `<b style="color:#e080ff">성물: ${B.relicNew.map(x => { const [id, st] = x.split(':'), r = D.RELICS.find(y => y.id === id); return r.name + (st === 'max' ? ' (각성 완료 → ◆+2)' : st.startsWith('aw') ? ' 각성 ' + st.slice(2) : ' ★' + st); }).join(', ')}</b>` : '';
  // 성물 획득 연출: 결과 모달 위에 카드 팝업
  const relicPop = B => { if (!(B.relicNew || []).length || B._popped) return; B._popped = 1; setTimeout(() => { const L = B.relicNew; const box = document.createElement('div'); box.className = 'relpop';
    box.innerHTML = `<div class="rp-in"><div class="rp-t">성물 획득</div>${L.map(x => { const [id, st] = x.split(':'), r = D.RELICS.find(y => y.id === id), S = D.RELIC_SET[r.act], n = D.RELICS.filter(y => y.act === r.act && (save.relics || {})[y.id]).length;
      return `<div class="rp-c">${relicIcon(D, r, 72, 1)}<div><b>${r.name}</b><div class="stars">${st === 'max' ? '★★★★★ 각성 완료 → ◆+2' : st.startsWith('aw') ? '★★★★★ <span class="aw">각성 ' + st.slice(2) + '/' + D.RELIC_AW_MAX + '</span>' : '★'.repeat(+st) + '<i>' + '★'.repeat(5 - st) + '</i>'}</div><div class="note">${r.txt} ×${E.relicPower(save, r.id)} · 액트 ${r.act} 수집 ${n}/5${n === 5 ? ' · ' + S[0] + ' 완성!' : ''}</div></div></div>`; }).join('')}<div class="note">눌러서 닫기 · 잠시 후 자동으로 닫힘</div></div>`;
    document.querySelectorAll('.relpop').forEach(x => x.remove()); box.onclick = () => box.remove(); document.body.appendChild(box); setTimeout(() => box.classList.add('on'), 20); setTimeout(() => { box.classList.remove('on'); setTimeout(() => box.remove(), 300); }, save.opts.auto ? 2500 : 6000); }, 400); };
  function statsHtml(B) {
    const ts = B.towers.map(t => ({ n: t.H.name, c: t.isMerc ? (t.mcol || D.MERC.color) : D.CLASSES[t.H.cls].color, d: t.dmgDone || 0, k: t.killN || 0, cs: t.casts || 0 })).sort((a, b) => b.d - a.d), tot = ts.reduce((a, b) => a + b.d, 0) || 1, sec = Math.max(1, B.time);
    return `<details class="bstat" ${save.opts.statOpen !== false ? 'open' : ''}><summary>영웅별 피해 · 전투 ${Math.round(sec)}초 · 총 ${fmt(tot)} · 처치 ${B.kills}</summary><div class="row" style="margin:6px 0;gap:6px"><span class="pill">성채가 받은 피해 <b style="color:#ff8060">${fmt(B.taken || 0)}</b></span><span class="pill">방어·저항으로 막은 피해 <b style="color:#8fe07a">${fmt(B.blocked || 0)}</b></span><span class="pill">성채 남은 체력 ${Math.max(0, Math.round(B.castle.hp / B.castle.max * 100))}%</span></div><div class="br note" style="font-size:11.5px"><span>영웅</span><span>피해 비중</span><span class="n">%</span><span class="n">초당</span><span class="n">처치</span><span class="n">스킬</span></div><div class="bars">${ts.map(t => `<div class="br"><span style="color:${t.c}">${t.n}</span><div class="rbar" style="height:10px"><i style="width:${t.d / ts[0].d * 100 || 0}%;background:${t.c}"></i></div><span class="n">${(t.d / tot * 100).toFixed(1)}%</span><span class="n note">${fmt(t.d / sec)}</span><span class="n">${t.k}</span><span class="n">${t.cs}회</span></div>`).join('')}</div><p class="note" style="margin:4px 0 0">소환수·지속 피해 포함. 비중이 낮은 영웅은 레벨·장비·카드를 올리거나 다른 빌드로 교체 검토.</p></details>`;
  }
  function finish(ev) {
    const win = B.phase === 'won', w = curWave; if (win) SND.win(); else SND.lose();
    if (curChal) { if (win && !ev.quit) { curChal.wave += 5; startWave(); return; }
      const k = curChal.k, sc = Math.max(0, curChal.wave - 5), st = E.chalState(save, k), better = sc > st.best; let rw = 0;
      if (k === 'd') rw = E.chalReward(k, sc); else if (better) rw = E.chalReward(k, sc); if (better) st.best = sc; save.shards = (save.shards || 0) + rw; curChal = null; persist(); pushRecord();
      showModal(`<h2>${D.CHAL[k].n} 종료</h2><p>점수: <b>웨이브 ${sc}</b>${better ? ' · 최고 기록!' : ''}<br>${rw ? `<b style="color:#8ad8ff">◆ +${rw}</b>` : '<span class="note">보상 없음 (주간은 최고 기록 갱신 시)</span>'}</p>${statsHtml(B)}<div class="row"><button data-res="town">마을로</button></div>`); return; }
    save.gold += B.gold; E.applyDrops(save, B); relicPop(B); save.kills += B.kills;
    if (curDun && D.UBER[curDun]) { const U = D.UBER[curDun], c = E.uberReward(save, curDun, win, save.diff || 0); if (win) { save.shards = (save.shards || 0) + D.SHARD_SRC.uber; E.dailyAdd(save, 'dun'); } if (B.drops.runes.length) E.dailyAdd(save, 'rune', B.drops.runes.length); persist();
      const dr = B.drops, lines = [`골드 +${fmt(B.gold)}`, relicTxt(B), c && c.special && `<b style="color:${U.col}">${U.name} ${c.tier}단계 클리어 → 다음 ${c.tier + 1}단계</b>`, c && !c.special && `<b style="color:${U.col}">${c.type === 'anni' ? `애니힐러스 참 (수치 ${c.v})` : `${D.CLASSES[c.cls].name} 횃불 (수치 ${c.v})`}</b>`, dr.runes.length && `<span class="rune">룬: ${dr.runes.map(i => D.RUNES[i]).join(', ')}</span>`, !win && '클리어 실패: 입장 횟수만 차감됨'].filter(Boolean);
      showModal(`<h2>${U.name} ${win ? '클리어' : ev.quit ? '후퇴' : '실패'}</h2><p>${lines.join('<br>')}</p>${statsHtml(B)}<div class="row"><button data-res="town">마을로</button></div>`); return; }
    if (curDun) { const DG = D.DUNGEONS.find(x => x.id === curDun), rw = E.dunReward(save, curDun, win), left = E.dunState(save).left[curDun]; if (win) { save.shards = (save.shards || 0) + D.SHARD_SRC.dun; E.dailyAdd(save, 'dun'); } if (B.drops.runes.length) E.dailyAdd(save, 'rune', B.drops.runes.length); persist();
      const dr = B.drops, lines = [`골드 +${fmt(B.gold)}`, rw && `<b style="color:${DG.col}">${DG.token} +${rw.tokens}</b> · 다음 ${rw.tier}단계`, rw && rw.organ && `<b style="color:#ff7050">${D.ORGANS[rw.organ]} 획득!</b>`, relicTxt(B), dr.runes.length && `<span class="rune">룬: ${dr.runes.map(i => D.RUNES[i]).join(', ')}</span>`, dr.items.length && `장비 ${dr.items.length}개`, dr.hammers && '소켓 망치!', !win && '클리어 실패: 입장 횟수만 차감됨'].filter(Boolean);
      showModal(`<h2>${DG.name} ${win ? '클리어' : ev.quit ? '후퇴' : '실패'}</h2><p>${lines.join('<br>')}</p>${statsHtml(B)}<p class="note">오늘 남은 입장 ${left}/${D.DUN_PER_DAY}</p><div class="row">${left > 0 ? '<button class="pri" data-res="next">다시 입장</button>' : ''}<button data-res="town">마을로</button></div>`); return; }
    let first = false;
    if (win && w === D.MAX_WAVE && (save.diff || 0) === (save.diffMax || 0)) { save.diffMax = (save.diffMax || 0) + 1; setTimeout(() => toast(D.dif(save.diffMax).n + ' 난이도 해금!'), 900); }
    if (win) { if (D.NAMED_WAVES[w] && D.SUPER[D.NAMED_WAVES[w]].boss) save.bossKilled[D.NAMED_WAVES[w]] = true; if (w >= save.wave) { save.wave = w + 1; first = true; } const ob = save.best; save.best = Math.max(save.best, w); for (const k in D.UNLOCK) if (ob < D.UNLOCK[k] && save.best >= D.UNLOCK[k]) setTimeout(() => toast('해금: ' + D.UNLOCK_NAME[k]), 900); }
    let shard = 0, cards = {};
    if (win) { if (first && w % 10 === 0) shard += D.SHARD_SRC.wave10; const nb = D.NAMED_WAVES[w]; save.shardBoss = save.shardBoss || {}; if (nb && D.SUPER[nb].boss && !save.shardBoss[(save.diff || 0) + ':' + nb]) { save.shardBoss[(save.diff || 0) + ':' + nb] = 1; shard += D.SHARD_SRC.boss; } cards = E.giveCards(save, B, w); E.dailyAdd(save, 'wave'); }
    if (B.drops.runes.length) E.dailyAdd(save, 'rune', B.drops.runes.length);
    save.shards = (save.shards || 0) + shard;
    let tr = null; if (win) { E.seasonMark(save, save.diff || 0, w); if (save.seasonRw) seasonNotice(); tr = E.tormReward(save, save.diff || 0, w); if (tr && tr.relics.length) B.relicNew = (B.relicNew || []).concat(tr.relics); if (tr) relicPop(B); }
    let tok = null; if (win && first && D.NAMED_WAVES[w] && D.SUPER[D.NAMED_WAVES[w]].boss && D.ENGR[D.NAMED_WAVES[w]]) { tok = D.NAMED_WAVES[w]; E.dunState(save).tokens[tok] += D.BOSS_TOKEN; }
    persist(); if (win) pushRecord();
    const dr = B.drops, runeTxt = dr.runes.map(i => D.RUNES[i]).join(', ');
    const lines = [`골드 +${fmt(B.gold)}${win ? ` (클리어 보상 ${fmt(D.waveGold(B.w))} 포함)` : ''}`, runeTxt && `<span class="rune">룬: ${runeTxt}</span>`, dr.gems.length && `보석 ${dr.gems.length}개`, dr.items.length && `장비 ${dr.items.length}개`, dr.hammers && '<span class="unq">소켓 망치 획득!</span>', dr.items.some(x => x.uniq || x.set) && `<span style="color:${D.UNIQ_COL}">${dr.items.filter(x => x.uniq || x.set).map(x => x.uniq ? D.UNIQUES[x.uniq].name : D.SETS[x.set].pieces[x.base][0]).join(', ')}</span>`, B.sold && `<span class="note">창고가 가득 차서 장비 ${B.sold}개 자동 판매</span>`, shard && `<b style="color:#8ad8ff">◆ 세계석 파편 +${shard}</b>`, tr && `<b style="color:#ff9060">고통 ${tr.T} 웨이브 ${tr.w} 첫 클리어: ◆ +${tr.sh}${tr.relics.length ? ' · 성물 상자 ' + tr.relics.length + '개' : ''}</b>`, tok && `<b style="color:${D.DUNGEONS.find(x => x.id === tok).col}">${D.DUNGEONS.find(x => x.id === tok).token} +${D.BOSS_TOKEN}</b>`, relicTxt(B), Object.keys(cards).length && `카드: ${Object.entries(cards).map(([id, n]) => D.HERO[id].name + ' +' + n).join(', ')}`].filter(Boolean);
    const auto = save.opts.auto && !ev.quit && (win || save.opts.repeat);
    showModal(`<h2>${win ? '웨이브 ' + w + ' 방어 성공' : ev.quit ? '후퇴' : '성채 함락'}</h2><p>${lines.join('<br>')}</p>${statsHtml(B)}${!win && !ev.quit ? '<p class="note">진행은 그대로. 영웅·성채를 강화하거나 반복 파밍으로 골드를 모아 다시 도전.</p>' : ''}${w === D.MAX_WAVE && win && first ? `<p class="unq">바알 처치! ${D.dif(save.diff || 0).n} 클리어.${(save.diffMax || 0) > (save.diff || 0) ? ' ' + D.dif((save.diff || 0) + 1).n + ' 도전 가능 (전투 탭 난이도 버튼).' : ''}</p>` : ''}
      <div class="row">${auto ? '<span class="note">자동 진행: 잠시 후 다음 전투</span>' : ''}<button class="pri" data-res="next">${win && !save.opts.repeat ? '다음 웨이브' : '다시 도전'}</button><button data-res="town">마을로</button></div>`);
    clearTimeout(autoTmr); if (auto) autoTmr = setTimeout(() => closeResult('next'), 1600);
  }
  function closeResult(kind) {
    clearTimeout(autoTmr); hideModal();
    if (kind === 'next') { startWave(curDun || undefined); return; }
    $('#battle').classList.remove('on'); document.body.classList.remove('inbattle'); B = null; cancelAnimationFrame(raf); render();
  }
  /* 오프라인 보상: 접속 안 한 시간만큼 최고 웨이브 기준 골드 (최대 12시간, 효율 50%) */
  // 시즌 친구 순위 보상: 지난 시즌 기록(sk/ss 또는 psk/pss)으로 순위 계산
  async function seasonRankReward(R) { if (!db || !uid || !R) return; try { const q = await db.collection('records').limit(200).get(); const sc = R.T * 1000 + R.w;
      const vals = q.docs.filter(x => x.id !== uid).map(x => { const d = x.data(); return d.sk === R.k ? d.ss || 0 : d.psk === R.k ? d.pss || 0 : 0; }).filter(v => v > 0);
      if (!vals.length) return; const rank = 1 + vals.filter(v => v > sc).length; if (rank > 3) return; const sh = D.SEASON_RANK_SH[rank - 1]; save.shards = (save.shards || 0) + sh; save.sRankBest = Math.min(save.sRankBest || 99, rank); persist(); toast(`시즌 ${R.k} 친구 순위 ${rank}위 · ◆ +${sh}`); } catch (e) { /* 권한 없음 */ } }
  function seasonNotice() { E.seasonRoll(save); const R = save.seasonRw; if (!R) return; delete save.seasonRw; persist(); setTimeout(() => seasonRankReward(R), 2500);
    setTimeout(() => { showModal(`<h2>시즌 ${R.k} 정산</h2><p>최고 기록: <b>고통 ${R.T} · 웨이브 ${R.w}</b></p><p><b style="color:#8ad8ff">◆ 세계석 파편 +${R.sh}</b>${R.relics.length ? ` · <b style="color:#e080ff">성물 상자 ${R.relics.length}개</b>` : ''}</p>${R.relics.length ? `<div class="row" style="gap:10px;flex-wrap:wrap">${R.relics.map(x => { const [id, st] = x.split(':'), r = D.RELICS.find(y => y.id === id); return `<div class="row" style="gap:6px">${relicIcon(D, r, 40, 1)}<span><b>${r.name}</b><br><span class="note">${st === 'max' ? '각성 완료 → ◆+2' : st.startsWith('aw') ? '각성 ' + st.slice(2) : '★' + st}</span></span></div>`; }).join('')}</div>` : ''}<p class="note">새 시즌 ${E.seasonKey()} 시작. 시즌 기록은 고통 단계에서만 쌓임.</p><div class="row" style="justify-content:flex-end"><button class="pri" data-close>확인</button></div>`);
      }, 600); }
  function offline() {
    const now = Date.now(), last = save.lastSeen || 0; save.lastSeen = now;
    if (!last) return; const maxH = D.OFFLINE_MAX_H + 2 * ((save.reb && save.reb.up && save.reb.up.offline) || 0), min = Math.min(maxH * 60, (now - last) / 60000); if (min < 5) return;
    const w = Math.max(1, Math.min(save.best || 1, D.MAX_WAVE)), sw = w + D.dif(save.diff || 0).add, perMin = D.waveGold(sw) * 4 * 0.5 * (1 + 0.12 * ((save.reb && save.reb.up && save.reb.up.gold) || 0));
    const gold = Math.round(perMin * min), cards = Math.floor(min / 10), ids = Object.values(save.slots).flat().filter(Boolean), got = {};
    save.gold += gold; for (let i = 0; i < cards && ids.length; i++) { const id = ids[Math.floor(Math.random() * ids.length)]; E.cardOf(save, id).cards++; got[id] = (got[id] || 0) + 1; }
    persist(); const h = Math.floor(min / 60), mm = Math.round(min % 60);
    setTimeout(() => showModal(`<h2>돌아온 것을 환영함</h2><p>자리를 비운 ${h ? h + '시간 ' : ''}${mm}분 동안 성채를 지킴 (최대 ${maxH}시간 · 최고 웨이브 ${w} 기준)</p><p><b style="color:#ffd860">골드 +${fmt(gold)}</b>${cards ? `<br>카드 +${cards}장 (${Object.entries(got).map(([id, n]) => D.HERO[id].name + ' ' + n).join(', ')})` : ''}</p><div class="row"><button class="pri" data-close>받기</button></div>`), 400);
  }
  setInterval(() => { save.lastSeen = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } }, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { save.lastSeen = Date.now(); persist(); } else offline(); });
  window.__mj = () => ({ save, B }); window.__mjOffline = offline;
  const NPC = {
    castle: { n: '용병 대장', go: '성채·용병', lines: ['내 부하들은 돈값을 하지. 장비만 잘 챙겨주면.', '성벽이 무너지면 우리도 끝이오. 성채부터 올리시오.', '궁수, 마법사, 바바리안. 상황에 맞게 골라 쓰시오.'] },
    reb: { n: '현자', go: '환생', lines: ['끝은 또 다른 시작이라네. 호라드림이 그렇게 가르쳤지.', '힘은 사라져도 지혜는 남는 법.', '같은 길을 다시 걸으면 더 멀리 볼 수 있다네.'] },
    shop: { n: '떠돌이 상인', go: '상점 열기', lines: ['금화만 있으면 상자 속 운명도 살 수 있지.', '오늘 들어온 물건은 좀 특별하다네. 아마도.', '세계석 파편? 그건 값을 따로 쳐주지.', '이 동쪽 길로 온 상인은 나 하나뿐이야. 나머진… 묻지 마.'] },
    hero: { n: '치유사', go: '영웅 보기', lines: ['상처는 내가 돌보겠소. 마음은 당신 몫이오.', '오늘도 성벽이 버텼군요. 내일도 그러길.', '영웅들이 지쳐 보이오. 장비부터 살펴보시오.', '빛은 언제나 가장 어두운 밤에 필요한 법.'] },
    cube: { n: '대장장이', go: '큐브 열기', lines: ['망치질 소리가 멈추면 그땐 진짜 끝이야.', '룬은 순서가 생명이지. 하나라도 틀리면 그냥 돌멩이야.', '좋은 칼은 좋은 소켓에서 나와.', '보석 세 개면 한 등급 위. 대장장이의 수학이지.'] }
  };
  const TIPS = ['같은 직업 다른 빌드 2명이면 직업 시너지 절반, 3명이면 전부', '보스 웨이브는 처음 깰 때만 그 보스 증표를 줌', '고통 결계를 사면 고통 속성 효과가 절반', '룬워드는 창고에만 있어도 보유 효과', '저항이 75를 넘으면 넘친 만큼 성채 체력으로 바뀜', '카운테스는 룬을 4개, 고급 룬 비중이 큼', '스킬 변형은 영웅 Lv 30부터', '도전 모드는 하루 1회(일일)·주에 3회(주간)', '오라 팔라와 함성 바바는 팀 전체 피해를 올림', '나이트메어부터 영웅마다 난이도 보정 배율이 붙음', '전투 상단 건너뛰기로 이미 깬 웨이브를 바로 정산', '세이브 백업 코드로 다른 기기에 진행을 옮김', '성물은 ★5 이후 각성으로 더 강해짐', '태고 장비는 고통 단계에서만 떨어짐', '폰이 버벅이면 전투 상단 고화질을 끄기'];
  // 전투 상단: 컷신 켜고 끄기 버튼 (동적 추가)
  { const hq = $('#bHq'); if (hq && !$('#bCut')) { const b = document.createElement('button'); b.className = 'sm'; b.id = 'bCut'; b.title = '액트 보스 컷신 켜기/끄기'; b.textContent = '컷신'; hq.parentNode.insertBefore(b, hq); b.classList.toggle('on', save.opts.cut !== false); b.addEventListener('click', () => { save.opts.cut = save.opts.cut === false; persist(); b.classList.toggle('on', save.opts.cut !== false); }); } }
  { const au = $('#bAuto'); if (au && !$('#bSet')) { const b = document.createElement('button'); b.className = 'sm'; b.id = 'bSet'; b.textContent = '⚙ 설정'; au.parentNode.insertBefore(b, au); b.addEventListener('click', () => { const t = (id, n) => `<button class="sm ${$('#' + id) && $('#' + id).classList.contains('on') ? 'on' : ''}" data-tgl="${id}">${n}</button>`; showModal(`<h3>전투 설정</h3><div class="row" style="flex-wrap:wrap">${t('bCut', '보스 컷신')}${t('bHq', '고화질 그림')}${t('bNum', '피해 숫자')}</div><p class="note">켜진 것은 금색 테두리</p><div class="row"><button data-close>닫기</button></div>`); }); } }
  { const ta = $('#tAct'); if (ta) (ta.closest('.pill') || ta).classList.add('hideact'); }
  // 머리 줄: 효과음·배경음·백업을 ⚙ 옵션 하나로
  { const top = document.querySelector('.top'), sfx = $('#hSfx'); if (top && sfx && !$('#hOpt')) { const b = document.createElement('button'); b.className = 'sm'; b.id = 'hOpt'; b.title = '옵션'; b.textContent = '⚙'; b.style.cssText = 'margin-left:auto;font-size:18px;min-width:40px'; top.appendChild(b);
      b.addEventListener('click', () => { const on = id => $('#' + id) && $('#' + id).classList.contains('on') ? 'on' : ''; showModal(`<h3>옵션</h3><div style="display:grid;gap:8px"><div class="row"><b style="width:70px">소리</b><button class="sm ${on('hSfx')}" data-tgl="hSfx">효과음</button><button class="sm ${on('hBgm')}" data-tgl="hBgm">배경음</button></div><div class="row"><b style="width:70px">전투</b><button class="sm ${on('bCut')}" data-tgl="bCut">보스 컷신</button><button class="sm ${on('bHq')}" data-tgl="bHq">고화질 그림</button><button class="sm ${on('bNum')}" data-tgl="bNum">피해 숫자</button></div><div class="row"><b style="width:70px">마을 이름</b>${['장소 + 메뉴', '메뉴 + 장소', '메뉴만'].map((x, i) => `<button class="sm ${((save.opts.hubLbl || 0) === i) ? 'on pri' : ''}" data-hlbl="${i}">${x}</button>`).join('')}</div><div class="row"><b style="width:70px">세이브</b><button class="sm" data-bak>백업 · 불러오기</button><span class="note">${esc(($('#saveSt') || {}).textContent || '')}</span></div><p class="note">켜진 것은 금색 테두리</p></div><div class="row"><button data-close>닫기</button></div>`); }); } }
  // 마을 그림을 눌러도 이동 (가장 가까운 장소)
  document.addEventListener('click', e => { if (!e.target || e.target.id !== 'hubCv') return; const c = e.target, r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, w = r.width, h = r.height, L0 = R.HUB[h > w ? 'port' : 'land'], uu = Math.min(w, h) * 0.17;
    let best = null, bd = 1e9; for (const id in L0) { const dx = x - L0[id][0] * w, dy = y - (L0[id][1] * h - uu * 0.15), d2 = Math.hypot(dx, dy * 0.9); if (d2 < bd) { bd = d2; best = id; } } if (best && bd < uu * 0.85) { const b = document.getElementById('hs_' + best); if (b) { b.classList.add('tap'); setTimeout(() => goTab(best), 120); } else goTab(best); } });
  const stageFx = (cls, html, ms) => { const st = $('#stage'); if (!st) return; const o = document.createElement('div'); o.className = cls; o.innerHTML = html; st.appendChild(o); setTimeout(() => o.remove(), ms); };
  // 마을 장면 애니메이션 (전투 탭이 보일 때만)
  // 휴대폰 뒤로가기: 앱이 꺼지지 않게 한 단계씩 되돌림 (모달 → 마을)
  // 크롬은 사용자 터치 없이 만든 기록을 뒤로가기에서 건너뜀 → 터치할 때마다 보호막을 다시 깔아 둠
  let backGuard = false; const armBack = () => { if (backGuard) return; try { history.pushState({ d2: Date.now() }, ''); backGuard = true; } catch (e) {} };
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, armBack, true));
  try { window.addEventListener('popstate', () => { backGuard = false;
    if (document.body.classList.contains('inbattle')) { toast('전투 중 · 나가려면 후퇴 버튼'); return; }
    const m = $('#modal'); if (m && m.classList.contains('on')) { hideModal(); return; }
    if (tab !== 'town') { goTab('town'); return; } toast('종료하려면 한 번 더 뒤로가기'); }); } catch (e) {}
  let townT = 0; const townLoop = now => { const c = document.getElementById('hubCv'); if (c && c.offsetParent && !(B && B.phase === 'run')) { const hub = document.getElementById('hub'), hh = Math.max(240, window.innerHeight - (document.querySelector('.top') || { offsetHeight: 64 }).offsetHeight - 4); if (hub && Math.abs(hub.offsetHeight - hh) > 2) hub.style.height = hh + 'px'; const w = c.clientWidth, h = c.clientHeight, dpr = DPR(); if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); const L0 = R.HUB[h > w ? 'port' : 'land'], uu = Math.min(w, h) * 0.17; for (const id in L0) { const b = document.getElementById('hs_' + id); if (b) { b.style.left = (L0[id][0] * w) + 'px'; b.style.top = Math.min(h - 58, L0[id][1] * h + uu * 0.42) + 'px'; } } }
      if (MOB && now - (townLoop.t || 0) < 32) { requestAnimationFrame(townLoop); return; } townLoop.t = now; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); R.drawHub(x, w, h, D.actOf(Math.min(save.wave, D.MAX_WAVE)).theme, now / 1000);
      if (now - (townT || 0) > 6500) { townT = now; const ids = ['shop', 'hero', 'cube', 'castle', 'reb'], id = ids[Math.floor(Math.random() * ids.length)], N = NPC[id], sb = document.getElementById('hubSay'), L0 = R.HUB[h > w ? 'port' : 'land']; if (sb && N) { sb.textContent = N.lines[Math.floor(Math.random() * N.lines.length)]; sb.style.left = (L0[id][0] * 100) + '%'; sb.style.top = Math.max(6, L0[id][1] * h - Math.min(w, h) * 0.12) + 'px'; sb.classList.remove('on'); void sb.offsetWidth; sb.classList.add('on'); } } } requestAnimationFrame(townLoop); };
  requestAnimationFrame(townLoop);
  offline(); seasonNotice();
  // 머리 버튼: 효과음·배경음·백업
  const updSnd = () => { $('#hSfx').classList.toggle('on', !!save.opts.sfx); $('#hBgm').classList.toggle('on', !!save.opts.bgm); };
  $('#hSfx').addEventListener('click', () => { save.opts.sfx = !save.opts.sfx; persist(); updSnd(); if (save.opts.sfx) SND.rune(); });
  $('#hBgm').addEventListener('click', () => { save.opts.bgm = !save.opts.bgm; persist(); updSnd(); SND.bgm(save.opts.bgm); });
  $('#hBak').addEventListener('click', backupModal);
  document.addEventListener('pointerdown', () => { if (save.opts.bgm) SND.bgm(true); }, { once: true });
  updSnd();
  if (!save.tut && !(save.best > 0)) setTimeout(() => tutStep(0), 900);
  render();
}
