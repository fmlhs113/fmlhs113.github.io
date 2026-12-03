/* 마을지키기 — 데이터 (영웅·몬스터·웨이브·룬·보석·룬워드). 수치는 여기서 조정 */
(function (G) {
  'use strict';
  const D = {};
  D.W = 20; D.H = 11.25;              // 전장 크기 (타일 단위)
  D.WALL_X = 6.1;                      // 몬스터가 멈춰서 성채를 공격하는 선
  D.LANES = [8.7, 9.35, 10.0];         // 지상 3줄
  D.FLY_Y = 6.0;
  D.SPAWN_X = 20.6;

  /* ---------- 성장 곡선 ---------- */
  D.lvMul = lv => Math.pow(1.105, lv - 1);                 // 영웅 레벨 배율
  // 밸런스 v2: 레벨 비용 증가율을 골드 수입 증가율(웨이브당 약 ×1.0915)에 맞춤 · 초반 할인
  D.lvCost = lv => Math.round(25 * Math.pow(1.0915, lv) * Math.min(1, 0.35 + lv / 80));   // lv → lv+1 골드
  D.hireCost = n => Math.round(150 * Math.pow(1.6, n));    // n번째 추가 고용
  D.castleHp = lv => Math.round(600 * Math.pow(1.11, lv - 1));
  D.castleCost = lv => Math.round(37 * Math.pow(1.1158, lv) * Math.min(1, 0.35 + lv / 64));
  D.archerCost = n => Math.round(120 * Math.pow(1.55, n)); // 궁수 추가
  D.archerLvCost = lv => Math.round(60 * Math.pow(1.17, lv));
  D.monHp = w => 30 * Math.pow(1.105, w - 1) * (1 + w / 40);
  D.monAtk = w => 5 * Math.pow(1.075, w - 1);
  D.waveGold = w => Math.round(40 * Math.pow(1.095, w));
  D.killGold = w => 1.2 * Math.pow(1.09, w - 1);
  D.DMG_UNIT = 10;                                          // 영웅 공격 1회 기본 피해 (Lv1)
  D.FLOOR_UNLOCK = { 3: 10, 4: 25 };                       // 성채 레벨 → 층 해금

  D.ELEMS = ['phys', 'mag', 'fire', 'cold', 'lit', 'poi'];
  D.ELEM_KO = { phys: '물리', mag: '마법', fire: '화염', cold: '냉기', lit: '번개', poi: '독' };
  D.ELEM_COL = { phys: '#d8d0c0', mag: '#e8a0ff', fire: '#ff6a2a', cold: '#7ac8ff', lit: '#ffe14a', poi: '#7be05a' };

  /* ---------- 직업 (그리기용 색) ---------- */
  D.CLASSES = {
    sor: { name: '소서리스', color: '#5b8fe8' }, ama: { name: '아마존', color: '#d8b13a' }, nec: { name: '네크로맨서', color: '#8fb87a' },
    pal: { name: '팔라딘', color: '#e9dcae' }, bar: { name: '바바리안', color: '#c9733a' }, dru: { name: '드루이드', color: '#a98b55' },
    asn: { name: '어쌔신', color: '#b07ad6' }, war: { name: '악마술사', color: '#c0405a' }
  };
  D.MERC = { name: '로그 궁수', color: '#c46a6a' };

  /* ---------- 24영웅 ----------
    atk: 기본 공격 (kind: bolt 단일 / multi 다수 / aoe 폭발 / chain 연쇄 / line 관통 / nova 주변 / melee 근접)
    sk: 터치 스킬 (쿨타임 cd초). n(lv) = 개수, 레벨에 따라 증가 (카드 별 단계 전까지 임시)
    passive: aura(층 인접 강화) / allAura(전체 강화) / insight(적 물리 저항 감소) / demon(악마 상주) */
  const H = [];
  const h = (id, cls, name, melee, atk, sk, extra) => H.push(Object.assign({ id, cls, name, melee, atk, sk }, extra || {}));
  const n = (base, per, max) => lv => Math.min(max, base + Math.floor((lv - 1) / per));
  h('fsor', 'sor', '화염 소서', false, { kind: 'aoe', elem: 'fire', mul: 1.25, cd: 1.3, rad: 1.0 }, { id: 'meteor', name: '메테오', cd: 20, n: n(1, 12, 6), mul: 5, rad: 1.4, desc: '가장 몰린 곳에 운석 + 불바닥' });
  h('csor', 'sor', '냉기 소서', false, { kind: 'line', elem: 'cold', mul: 0.85, cd: 1.2, width: 0.6, chill: 0.35 }, { id: 'zone', name: '블리자드', cd: 25, elem: 'cold', dur: 4, every: 0.25, mul: 0.9, rad: 2.2, chill: 0.4, desc: '넓은 범위 냉기 지속 피해 + 감속' });
  h('lsor', 'sor', '번개 소서', false, { kind: 'chain', elem: 'lit', mul: 0.75, cd: 1.1, jumps: 3 }, { id: 'storm', name: '뇌우', cd: 25, elem: 'lit', dur: 8, every: 0.45, mul: 2.6, static: 0.25, desc: '8초간 낙뢰 + 정전기장 (보스는 50% 하한)' });
  h('bama', 'ama', '활 아마존', false, { kind: 'multi', elem: 'phys', mul: 0.6, cd: 1.0, n: 3 }, { id: 'volley', name: '빙결 화살 일제사격', cd: 18, n: n(5, 5, 15), mul: 1.6, rad: 0.9, freeze: 1.2, elem: 'cold', desc: '빙결 화살 여러 발' });
  h('jama', 'ama', '투창 아마존', false, { kind: 'line', elem: 'lit', mul: 1.15, cd: 1.4, width: 0.5 }, { id: 'fury', name: '번개 격노', cd: 15, n: n(3, 10, 8), mul: 3, desc: '관통 투창, 맞은 적마다 번개 분열' });
  h('vama', 'ama', '발키리 아마존', false, { kind: 'bolt', elem: 'mag', mul: 0.95, cd: 0.9 }, { id: 'summon', unit: 'valk', name: '발키리 소환', cd: 30, n: n(1, 20, 3), hp: 6, dmg: 1.4, dur: 20, desc: '들판에서 적을 막는 발키리' }, { passive: 'insight', pv: 20 });
  h('snec', 'nec', '소환 네크', false, { kind: 'bolt', elem: 'rand', mul: 0.8, cd: 1.1 }, { id: 'summon', unit: 'skel', name: '해골 소환', cd: 25, n: n(1, 8, 6), hp: 3, dmg: 0.6, dur: 12, durPer: 0.15, desc: '해골이 나가 잠깐 싸움. 레벨이 오르면 수·체력·지속 증가' });
  h('bnec', 'nec', '뼈 네크', false, { kind: 'line', elem: 'mag', mul: 1.25, cd: 1.3, width: 0.5 }, { id: 'prison', name: '뼈 감옥', cd: 20, dur: 3, n: n(3, 10, 8), mul: 2, desc: '선두 무리를 가둬 정지 + 뼈 영혼' });
  h('cnec', 'nec', '저주 네크', false, { kind: 'multi', elem: 'mag', mul: 0.45, cd: 1.0, n: 2, amp: true }, { id: 'corpse', name: '시체 폭발', cd: 25, n: n(4, 6, 12), pct: 0.3, lr: 30, desc: '시체 연쇄 폭발 + 10초간 저항 낮추기' });
  h('hpal', 'pal', '망치 팔라', false, { kind: 'aoe', elem: 'mag', mul: 1.1, cd: 1.0, rad: 1.2, undead: 1.5 }, { id: 'foh', name: '천국의 주먹', cd: 15, mul: 8, n: n(4, 8, 10), desc: '강한 번개 + 주변 신성 탄환' });
  h('zpal', 'pal', '열성 팔라', true, { kind: 'melee', elem: 'phys', mul: 0.55, cd: 1.0, hits: 3 }, { id: 'charge', name: '돌진', cd: 15, mul: 3.5, len: 6, kb: 1.6, desc: '성문 앞에서 직선 돌진, 넉백' });
  h('apal', 'pal', '오라 팔라', false, { kind: 'bolt', elem: 'mag', mul: 0.6, cd: 1.0 }, { id: 'prayer', name: '기도', cd: 40, desc: '성채 체력 회복 (5%~15%)' }, { passive: 'aura', pv: 40, auraName: '힘 오라' });
  h('wbar', 'bar', '휠윈드 바바', true, { kind: 'nova', elem: 'phys', mul: 0.9, cd: 0.8, rad: 2.2 }, { id: 'whirl', name: '소용돌이 돌진', cd: 20, mul: 1.2, dur: 3, len: 6, desc: '앞으로 전진하며 광역 베기' });
  h('cbar', 'bar', '함성 바바', true, { kind: 'melee', elem: 'phys', mul: 1.1, cd: 0.9 }, { id: 'warcry', name: '전쟁의 함성', cd: 25, mul: 2, stun: 2, reach: 5, desc: '성문 앞 넓게 기절' }, { passive: 'allAura', pv: 18, auraName: '전투 명령' });
  h('tbar', 'bar', '투척 바바', false, { kind: 'bolt', elem: 'phys', mul: 1.0, cd: 0.8, bounce: 1 }, { id: 'axes', name: '도끼 폭풍', cd: 18, n: n(6, 5, 20), mul: 1.4, desc: '도끼 연속 투척' });
  h('edru', 'dru', '원소 드루', false, { kind: 'line', elem: 'phys', mul: 1.0, cd: 1.1, width: 0.6 }, { id: 'zone', name: '아마겟돈', cd: 30, elem: 'fire', dur: 6, every: 0.25, mul: 1.6, rad: 3.2, strike: 0.8, desc: '6초간 불덩이 비' });
  h('sdru', 'dru', '변신 드루', true, { kind: 'melee', elem: 'poi', mul: 1.0, cd: 1.0, dot: 3, spread: 1.2 }, { id: 'rabies', name: '광견병', cd: 15, mul: 2.5, rad: 3, desc: '주변 무리에 독 전염' });
  h('udru', 'dru', '소환 드루', false, { kind: 'bolt', elem: 'phys', mul: 0.45, cd: 0.6 }, { id: 'summon', unit: 'bear', name: '회색곰 + 늑대', cd: 35, n: n(0, 5, 10), hp: 10, dmg: 2, dur: 20, desc: '곰 1마리 + 늑대 무리' }, { passive: 'aura', pv: 15, auraName: '울버린의 심장' });
  h('tasn', 'asn', '함정 어쌔', false, { kind: 'chain', elem: 'lit', mul: 0.7, cd: 0.8, jumps: 1 }, { id: 'traps', name: '죽음의 감시탑', cd: 25, n: n(3, 10, 8), mul: 0.9, dur: 10, desc: '들판에 함정 설치, 번개 + 시체 폭발' });
  h('masn', 'asn', '무술 어쌔', true, { kind: 'melee', elem: 'tri', mul: 1.15, cd: 0.9 }, { id: 'phoenix', name: '불사조 일격', cd: 15, mul: 4, desc: '운석 → 연쇄 번개 → 빙결 3단' });
  h('gasn', 'asn', '그림자 어쌔', false, { kind: 'line', elem: 'phys', mul: 0.9, cd: 1.2, width: 0.5 }, { id: 'summon', unit: 'shadow', name: '그림자 달인', cd: 35, n: () => 1, hp: 14, dmg: 3, dur: 15, desc: '분신이 들판에서 싸움' });
  h('dwar', 'war', '악마 악마술사', false, { kind: 'bolt', elem: 'fire', mul: 0.7, cd: 1.0 }, { id: 'consume', name: '악마 소모', cd: 30, buff: 30, dur: 10, desc: '악마를 흡수해 10초간 아군 전체 피해 +30%' }, { passive: 'demon' });
  h('cwar', 'war', '혼돈 악마술사', false, { kind: 'line', elem: 'fire', mul: 1.05, cd: 1.2, width: 0.7 }, { id: 'ring', name: '화염 고리', cd: 20, n: n(1, 15, 4), mul: 4, desc: '성문 앞 넓은 화염 폭발 + 불바닥' });
  h('ewar', 'war', '엘드리치 악마술사', true, { kind: 'melee', elem: 'mag', mul: 1.3, cd: 0.9 }, { id: 'eldritch', name: '엘드리치 강림', cd: 25, dur: 8, mul: 1.5, desc: '8초간 공격마다 혼돈 폭발' });
  // 빌드 간 딜 편차 보정 (시뮬레이션 기준 단일 영웅 초당 피해를 비슷하게)
  D.BAL = { cwar: 0.64, fsor: 0.7, sdru: 1.07, bama: 1.12, tasn: 1.13, edru: 1.2, jama: 1.5, hpal: 1.75, udru: 1.7, bnec: 1.9, csor: 2.1, gasn: 2.5, wbar: 3.6, vama: 2.1, lsor: 2.1, masn: 2.4, snec: 2.4, zpal: 3.5, tbar: 2.5, ewar: 5.2, dwar: 2.9 };
  H.forEach(x => { const f = D.BAL[x.id]; if (!f) return; x.atk.mul = +(x.atk.mul * f).toFixed(3); if (x.sk.mul) x.sk.mul = +(x.sk.mul * f).toFixed(3); if (x.sk.dmg) x.sk.dmg = +(x.sk.dmg * f).toFixed(3); });
  // 헬 이상 보정: 저항·면역과 긴 전투에서 벌어지는 빌드 격차를 줄임 (헬 웨이브 100 단독 시뮬 기준)
  D.AMP_RED = 50;   // 저주 네크 공격 받은 적: 물리 저항 −70 (지원형 기여도 시뮬 기준 조정)
  D.BAL_HELL = {"fsor":8.45,"csor":8.02,"lsor":13.64,"bama":8.69,"jama":12.17,"vama":3.41,"snec":4.72,"bnec":2.78,"cnec":2.3,"hpal":2.59,"zpal":1.38,"apal":2.25,"wbar":0.74,"cbar":3.33,"tbar":3.22,"edru":4.24,"sdru":5.78,"udru":2.34,"tasn":10.05,"masn":7.17,"gasn":2.63,"dwar":20.08,"cwar":9.03,"ewar":0.79};
  D.BAL_NM = {"fsor":4.38,"csor":5.36,"lsor":8.63,"bama":5.17,"jama":5.86,"vama":5.19,"snec":5.39,"bnec":3.96,"cnec":2.17,"hpal":3.7,"zpal":3.21,"apal":2.13,"wbar":0.93,"cbar":3.1,"tbar":4.72,"edru":4.42,"sdru":8.24,"udru":4.13,"tasn":7.94,"masn":7.4,"gasn":3.54,"dwar":16.9,"cwar":7.21,"ewar":1.84};   // 나이트메어 전용 (NM 웨이브 100 단독 시뮬 기준)
  D.BAL_N = {};   // 노말 전용 보정 (필요 시)
  D.balDiff = (id, diff) => diff >= 2 ? (D.BAL_HELL[id] || 1) : diff === 1 ? (D.BAL_NM[id] || 1) : (D.BAL_N[id] || 1);
  D.HEROES = H; D.HERO = {}; H.forEach(x => (D.HERO[x.id] = x));
  D.START_HEROES = ['fsor', 'bama', 'wbar'];
  D.MERC_ATK = { kind: 'bolt', elem: 'cold', mul: 0.9, cd: 0.8 };
  D.MERC_SK = { id: 'mvolley', name: '다중 화살', cd: 15, n: n(5, 6, 14), mul: 1.2, desc: '화살 여러 발' };
  // 용병 3종: 사거리·딜 성향이 다름
  const EKO = { fire: '화염', cold: '냉기', lit: '번개' };
  D.MERCS = {
    a1: { act: '1막', name: '로그 궁수', color: '#c46a6a', cls: 'merc', pos: [2.0, 1.75], where: '망루', range: '긴 사거리 · 화면 전체', elems: ['cold', 'fire'],
      atk: e => ({ kind: 'bolt', elem: e, mul: 0.7, cd: 0.8 }), fx: e => (e === 'fire' ? 'mfa' : 'mca'),
      sk: e => ({ id: 'mvolley', name: '다중 화살', cd: 15, n: n(5, 6, 14), mul: 1.1, elem: e, desc: '화살 여러 발' }), atkName: e => EKO[e] + ' 화살',
      names: ['카샤의 궁수', '파라', '엘자', '마리', '이사벨', '플라비'], weapon: ['bow', 'polearm'] },
    a3: { act: '3막', name: '철의 늑대', color: '#d89a40', cls: 'sor', pos: [2.0, 1.75], where: '망루', range: '중간 사거리 · 성문에서 약 10칸', reach: 10, elems: ['fire', 'cold', 'lit'],
      atk: e => ({ kind: 'aoe', elem: e, mul: 0.85, cd: 1.0, rad: 1.1 }), fx: e => ({ fire: 'fbl', cold: 'ib', lit: 'cb' }[e]),
      sk: e => ({ id: 'mblast', name: { fire: '화염 폭발', cold: '빙하 가시', lit: '전하 폭풍' }[e], cd: 18, n: n(1, 15, 4), mul: 2.4, rad: 2.2, elem: e, desc: '밀집 지역에 광역 마법 · 냉기는 빙결' }), atkName: e => ({ fire: '화염구', cold: '얼음 화살', lit: '전하 볼트' }[e]),
      names: ['이바', '카르쉬', '탈로스', '메데스', '우르쿨', '레마'], weapon: ['sword', 'staff', 'polearm'] },
    a5: { act: '5막', name: '바바리안 용병', color: '#a8b8c8', cls: 'bar', pos: [4.45, 10.2], where: '성문 앞', range: '근접 · 성문 앞 약 3칸', reach: 3.2, elems: ['phys'],
      atk: () => ({ kind: 'bolt', elem: 'phys', mul: 1.85, cd: 0.75, bounce: 1 }), fx: () => 'tbar_atk',
      sk: () => ({ id: 'mthrow', name: '도끼 난사', cd: 14, n: n(4, 6, 12), mul: 1.6, desc: '앞쪽 적들에게 도끼 연속 투척 + 기절' }), atkName: () => '투척 도끼',
      names: ['볼프', '하르크', '그롬', '토르그', '바르드', '울프릭'], weapon: ['sword', 'axe', 'polearm'] }
  };
  D.MERC_EKO = EKO;
  // 최고 웨이브 도달 시 해금
  D.UNLOCK = { a1: 5, cube: 10, a3: 20, a5: 35 };
  D.UNLOCK_NAME = { a1: '1막 용병 로그 궁수', cube: '호라드림 큐브', a3: '3막 용병 철의 늑대', a5: '5막 용병 바바리안' };
  D.mercDef = m => { const T = D.MERCS[m.kind || 'a1'], e = T.elems.includes(m.type) ? m.type : T.elems[0]; return { T, e, atk: T.atk(e), sk: T.sk(e), fx: T.fx(e) }; };

  /* ---------- 몬스터 (액트1) ---------- */
  const R = o => Object.assign({ phys: 0, mag: 0, fire: 0, cold: 0, lit: 0, poi: 0 }, o || {});
  D.MON = {
    fallen: { name: '타락자', kind: 'imp', col: '#b8452f', hp: 0.6, spd: 1.35, atk: 0.8, res: R(), flee: true },
    shaman: { name: '타락자 주술사', kind: 'imp2', col: '#c2603a', hp: 0.7, spd: 1.0, atk: 0.9, res: R(), ranged: true, aEl: 'fire', reviver: true },
    zombie: { name: '좀비', kind: 'zombie', col: '#7d8f5a', hp: 2.0, spd: 0.6, atk: 1.4, res: R(), undead: true },
    quill: { name: '가시쥐', kind: 'rat', col: '#8a6a4a', hp: 0.5, spd: 1.5, atk: 0.6, res: R(), ranged: true },
    skel: { name: '해골', kind: 'skeleton', col: '#d9d2bd', hp: 1.0, spd: 1.0, atk: 1.0, res: R(), undead: true },
    burnskel: { name: '불타는 해골', kind: 'skeleton', col: '#e0915a', hp: 1.0, spd: 1.0, atk: 1.1, res: R(), undead: true, aEl: 'fire' },
    ghost: { name: '유령', kind: 'ghost', col: '#9fb6c9', hp: 0.8, spd: 1.2, atk: 0.9, res: R(), undead: true, aEl: 'cold' },
    crow: { name: '검은 까마귀', kind: 'bird', col: '#3b3b48', hp: 0.45, spd: 1.7, atk: 0.5, res: R(), flying: true },
    brute: { name: '야수', kind: 'beast', col: '#8c7a5c', hp: 3.2, spd: 0.7, atk: 2.2, res: R() },
    rogue: { name: '타락한 로그', kind: 'rogue', col: '#8e3b52', hp: 1.2, spd: 1.0, atk: 1.0, res: R(), ranged: true },
    goat: { name: '염소인간', kind: 'goat', col: '#6e5a48', hp: 1.3, spd: 1.05, atk: 1.2, res: R() },
    cow: { name: '지옥 소', kind: 'cow', col: '#8a5a32', hp: 1.7, spd: 0.85, atk: 1.6, res: R() },
    // 액트2 (루트 골레인 사막)
    raider: { name: '모래 약탈자', kind: 'raider', col: '#a8804a', hp: 1.2, spd: 1.15, atk: 1.2, res: R() },
    maggot: { name: '모래 구더기', kind: 'maggot', col: '#c8b080', hp: 2.6, spd: 0.5, atk: 1.0, res: R(), ranged: true, aEl: 'poi' },
    mummy: { name: '말라붙은 시체', kind: 'mummy', col: '#b8a078', hp: 1.6, spd: 0.65, atk: 1.2, res: R(), undead: true, aEl: 'poi' },
    gmummy: { name: '고대 미라', kind: 'mummy', col: '#d8b860', hp: 2.4, spd: 0.6, atk: 1.3, res: R(), undead: true, ranged: true, aEl: 'poi' },
    vulture: { name: '독수리 악마', kind: 'vulture', col: '#6a4a3a', hp: 0.9, spd: 1.5, atk: 1.0, res: R(), flying: true },
    beetle: { name: '풍뎅이', kind: 'beetle', col: '#3a5a7a', hp: 1.3, spd: 0.9, atk: 1.0, res: R(), aEl: 'lit' },
    leaper: { name: '모래 도약자', kind: 'leaper', col: '#9a7a50', hp: 0.9, spd: 1.6, atk: 0.9, res: R() },
    viper: { name: '뱀 전사', kind: 'viper', col: '#4a7a4a', hp: 1.5, spd: 0.95, atk: 1.3, res: R(), aEl: 'poi' },
    // 액트3 (쿠라스트 정글)
    fetish: { name: '페티시', kind: 'fetish', col: '#a85a3a', hp: 0.6, spd: 1.5, atk: 0.9, res: R() },
    fetishb: { name: '페티시 바람총수', kind: 'fetish', col: '#7a8a3a', hp: 0.6, spd: 1.1, atk: 0.9, res: R(), ranged: true, aEl: 'poi', blow: true },
    bat: { name: '흡혈 박쥐', kind: 'bat', col: '#4a2a3a', hp: 0.7, spd: 1.7, atk: 0.9, res: R(), flying: true },
    hulk: { name: '가시 헐크', kind: 'hulk', col: '#5a6a3a', hp: 3.4, spd: 0.75, atk: 2.2, res: R() },
    frog: { name: '늪지 악마', kind: 'frog', col: '#4a7a5a', hp: 1.4, spd: 0.8, atk: 1.1, res: R(), ranged: true, aEl: 'poi' },
    zealot: { name: '자카룸 광신자', kind: 'zealot', col: '#c8b890', hp: 1.5, spd: 1.0, atk: 1.4, res: R() },
    bloodlord: { name: '피의 군주', kind: 'zealot', col: '#8a1a2a', hp: 2.2, spd: 0.9, atk: 1.6, res: R(), ranged: true, aEl: 'fire' },
    plague: { name: '역병 운반자', kind: 'zombie', col: '#6a8a4a', hp: 2.4, spd: 0.6, atk: 1.5, res: R(), undead: true, aEl: 'poi' },
    // 액트4 (지옥의 불길)
    dknight: { name: '파멸의 기사', kind: 'dknight', col: '#6a6a78', hp: 2.0, spd: 0.95, atk: 1.6, res: R(), undead: true },
    oknight: { name: '망각의 기사', kind: 'dknight', col: '#5a3a6a', hp: 1.8, spd: 0.85, atk: 1.5, res: R(), undead: true, ranged: true, aEl: 'mag' },
    vlord: { name: '독의 군주', kind: 'vlord', col: '#7a2a2a', hp: 3.0, spd: 0.8, atk: 2.0, res: R(), aEl: 'fire' },
    spitter: { name: '시체 토하는 자', kind: 'spitter', col: '#8a7a5a', hp: 1.6, spd: 0.7, atk: 1.2, res: R(), ranged: true, aEl: 'poi' },
    hellimp: { name: '지옥 박쥐', kind: 'bat', col: '#8a2a1a', hp: 0.8, spd: 1.8, atk: 1.0, res: R(), flying: true },
    // 액트5 (하로가스 설원)
    horror: { name: '서리 공포', kind: 'beast', col: '#b8c8d8', hp: 3.0, spd: 0.75, atk: 2.0, res: R(), aEl: 'cold' },
    minion: { name: '파괴의 하수인', kind: 'hulk', col: '#7a3a3a', hp: 3.2, spd: 0.8, atk: 2.2, res: R() },
    siege: { name: '공성 야수', kind: 'siege', col: '#8a7a6a', hp: 4.0, spd: 0.6, atk: 2.6, res: R() },
    reanim: { name: '되살아난 공포', kind: 'skeleton', col: '#a8c0e0', hp: 1.8, spd: 0.9, atk: 1.6, res: R(), undead: true },
    imp5: { name: '지옥 임프', kind: 'fetish', col: '#c83a2a', hp: 0.8, spd: 1.6, atk: 1.1, res: R(), ranged: true, aEl: 'fire', blow: true }
  };
  D.MODS = { strong: '매우 강함', fast: '매우 빠름', fireEnch: '화염 인챈트', coldEnch: '냉기 인챈트', litEnch: '번개 인챈트', stone: '돌 피부', tele: '순간이동' };
  D.MOD_POOL = Object.keys(D.MODS);
  D.CHAMP = [{ name: '챔피언', hp: 3 }, { name: '광전사', hp: 3, atk: 2 }, { name: '광신자', hp: 3, spd: 1.4 }, { name: '유령 같은', hp: 3, spd: 0.8 }];
  D.UNIQ_PRE = ['잿빛', '피어린', '검은', '굶주린', '썩은', '광기의', '서리', '불꽃', '죽음의', '독니'];
  D.UNIQ_SUF = ['약탈자', '망령', '도살자', '송곳니', '갈고리', '파괴자', '손아귀', '울음'];
  D.SUPER = {
    corpsefire: { name: '콥스파이어', base: 'zombie', hp: 14, mods: ['strong'] },
    bloodraven: { name: '블러드 레이븐', base: 'rogue', hp: 16, mods: ['fast'], raise: true },
    griswold: { name: '그리스월드', base: 'zombie', hp: 20, mods: ['strong', 'stone'] },
    cowking: { name: '소 왕', base: 'cow', col: '#5a3418', hp: 30, mods: ['strong', 'fast', 'litEnch'] },
    countess: { name: '카운테스', base: 'rogue', kind: 'countess', hp: 22, mods: ['fireEnch', 'tele'] },
    andariel: { name: '안다리엘', boss: true, kind: 'boss', col: '#a04a8c', hp: 65, spd: 0.42, atk: 10, res: R(), breath: true },
    radament: { name: '라다먼트', base: 'gmummy', hp: 26, mods: ['strong', 'fast'] },
    beetleburst: { name: '비틀버스트', base: 'beetle', hp: 28, mods: ['litEnch'] },
    coldworm: { name: '굴 파는 콜드웜', base: 'maggot', hp: 36, mods: ['coldEnch', 'strong'] },
    fangskin: { name: '팽스킨', base: 'viper', hp: 32, mods: ['fast', 'litEnch'] },
    duriel: { name: '듀리엘', boss: true, kind: 'duriel', col: '#8a6a3a', hp: 85, spd: 0.5, atk: 12, res: R(), chill: true },
    sszark: { name: '불타는 스자크', base: 'fetish', hp: 24, mods: ['fireEnch', 'fast'] },
    endugu: { name: '주술사 엔두구', base: 'fetishb', hp: 28, mods: ['strong', 'fireEnch'] },
    stormtree: { name: '스톰트리', base: 'hulk', hp: 30, mods: ['litEnch', 'stone'] },
    ismail: { name: '이스마일 바일하트', base: 'bloodlord', hp: 34, mods: ['coldEnch', 'strong'] },
    mephisto: { name: '메피스토', boss: true, kind: 'meph', col: '#6a5a8a', hp: 95, spd: 0.45, atk: 14, res: R(), nova: true },
    izual: { name: '이자르', base: 'vlord', hp: 30, mods: ['coldEnch', 'strong'] },
    vizier: { name: '혼돈의 대신관', base: 'oknight', hp: 30, mods: ['fireEnch', 'tele'] },
    infector: { name: '영혼 감염자', base: 'vlord', hp: 32, mods: ['fast', 'litEnch'] },
    seis: { name: '세이스 영주', base: 'dknight', hp: 34, mods: ['strong', 'stone'] },
    diablo: { name: '디아블로', boss: true, kind: 'diablo', col: '#9a2a1a', hp: 105, spd: 0.45, atk: 16, res: R(), fire: true },
    shenk: { name: '감독관 쉔크', base: 'siege', hp: 30, mods: ['strong'] },
    eldritch: { name: '엘드리치', base: 'minion', hp: 32, mods: ['fast', 'coldEnch'] },
    pindle: { name: '핀들스킨', base: 'reanim', hp: 34, mods: ['fireEnch', 'fast'] },
    nihlathak: { name: '니흘라탁', base: 'oknight', hp: 36, mods: ['coldEnch', 'tele'] },
    baal: { name: '바알', boss: true, kind: 'baal', col: '#6a3a5a', hp: 115, spd: 0.45, atk: 17, res: R(), frost: true },
    uberdiablo: { name: '우버 디아블로', boss: true, kind: 'diablo', col: '#5a0a0a', hp: 160, spd: 0.5, atk: 22, res: R(), fire: true },
    ubermeph: { name: '우버 메피스토', boss: true, kind: 'meph', col: '#3a2a5a', hp: 110, spd: 0.45, atk: 18, res: R(), nova: true },
    uberbaal: { name: '우버 바알', boss: true, kind: 'baal', col: '#3a1a3a', hp: 120, spd: 0.45, atk: 19, res: R(), frost: true }
  };
  D.NAMED_WAVES = { 10: 'corpsefire', 20: 'bloodraven', 30: 'griswold', 40: 'countess', 50: 'andariel', 60: 'radament', 70: 'beetleburst', 80: 'coldworm', 90: 'fangskin', 100: 'duriel', 110: 'sszark', 120: 'endugu', 130: 'stormtree', 140: 'ismail', 150: 'mephisto', 160: 'izual', 170: 'vizier', 180: 'infector', 190: 'seis', 200: 'diablo', 210: 'shenk', 220: 'eldritch', 230: 'pindle', 240: 'nihlathak', 250: 'baal' };
  D.ACT1_POOL = [
    { from: 1, mon: { fallen: 6, zombie: 3, quill: 2 } },
    { from: 8, mon: { fallen: 4, shaman: 2, crow: 2, quill: 2, zombie: 2 } },
    { from: 16, mon: { skel: 4, zombie: 3, ghost: 2, crow: 2 } },
    { from: 24, mon: { goat: 4, brute: 2, crow: 2, fallen: 2, shaman: 1 } },
    { from: 32, mon: { skel: 3, burnskel: 2, ghost: 3, goat: 2 } },
    { from: 41, mon: { rogue: 3, skel: 2, burnskel: 2, ghost: 2, goat: 2, brute: 1 } },
    { from: 51, mon: { raider: 5, leaper: 3, vulture: 2 } },
    { from: 58, mon: { raider: 3, maggot: 2, beetle: 3, vulture: 2 } },
    { from: 66, mon: { mummy: 4, gmummy: 1, beetle: 2, leaper: 2 } },
    { from: 74, mon: { maggot: 3, viper: 3, vulture: 2, raider: 2 } },
    { from: 82, mon: { viper: 3, gmummy: 2, mummy: 2, beetle: 2, leaper: 2 } },
    { from: 91, mon: { viper: 3, gmummy: 2, beetle: 2, vulture: 2, maggot: 2 } },
    { from: 101, mon: { fetish: 6, fetishb: 2, bat: 2 } },
    { from: 108, mon: { fetish: 3, fetishb: 2, frog: 3, bat: 2, hulk: 1 } },
    { from: 116, mon: { hulk: 2, frog: 2, plague: 3, bat: 3 } },
    { from: 124, mon: { fetish: 3, fetishb: 3, hulk: 2, plague: 2, bat: 2 } },
    { from: 132, mon: { zealot: 4, frog: 2, bat: 2, hulk: 2 } },
    { from: 141, mon: { zealot: 3, bloodlord: 2, plague: 2, fetishb: 2, bat: 2 } },
    { from: 151, mon: { dknight: 4, hellimp: 3, spitter: 2 } },
    { from: 163, mon: { dknight: 3, oknight: 2, vlord: 1, hellimp: 2, spitter: 2 } },
    { from: 176, mon: { vlord: 2, oknight: 3, dknight: 3, hellimp: 2 } },
    { from: 188, mon: { vlord: 3, oknight: 3, spitter: 2, hellimp: 2 } },
    { from: 201, mon: { horror: 3, reanim: 3, imp5: 3 } },
    { from: 213, mon: { minion: 2, horror: 2, reanim: 3, imp5: 3 } },
    { from: 226, mon: { siege: 2, minion: 2, reanim: 2, imp5: 3, horror: 2 } },
    { from: 238, mon: { siege: 3, minion: 3, horror: 2, imp5: 2, reanim: 2 } }
  ];
  D.ACTS = [{ n: 1, name: '로그 야영지', from: 1, to: 50, theme: 'camp', boss: 'andariel' }, { n: 2, name: '루트 골레인', from: 51, to: 100, theme: 'desert', boss: 'duriel' }, { n: 3, name: '쿠라스트 부두', from: 101, to: 150, theme: 'jungle', boss: 'mephisto' }, { n: 4, name: '지옥의 불길', from: 151, to: 200, theme: 'hell', boss: 'diablo' }, { n: 5, name: '하로가스', from: 201, to: 250, theme: 'snow', boss: 'baal' }];
  D.actOf = w => D.ACTS.find(a => w <= a.to) || D.ACTS[D.ACTS.length - 1];
  D.MAX_WAVE = 250;

  /* ---------- 룬 33종 (원작 순서) ---------- */
  D.RUNES = ['엘', '엘드', '티르', '네프', '에스', '이스', '탈', '랄', '오르트', '툴', '앰', '솔', '샤엘', '돌', '헬', '이오', '룸', '코', '팔', '렘', '풀', '움', '말', '이스트', '굴', '벡스', '옴', '로', '수르', '베르', '자', '참', '조드'];
  D.RUNE_CAP = 12; D.runeCap = (w, diff) => { const a = D.actOf(w).n; if (diff >= 3) return 33; return Math.min(33, diff === 2 ? 26 + a + (a === 5 ? 2 : 0) : diff === 1 ? 19 + a : [12, 16, 19, 21, 23][a - 1]); };                       // 노말 드랍 상한: 솔
  D.RUNE_DECAY = 0.78;                   // 한 단계당 확률 배율
  D.RUNE_DROP = { normal: 0.01, minion: 0.01, champion: 0.08, unique: 0.2, super: 0.6, boss: 1 };
  // 원작 큐브 룬 업그레이드: [필요 개수, 보석(종류,등급) or null]
  D.GEMS = ['amethyst', 'topaz', 'sapphire', 'emerald', 'ruby', 'diamond', 'skull'];
  D.GEM_KO = { amethyst: '자수정', topaz: '토파즈', sapphire: '사파이어', emerald: '에메랄드', ruby: '루비', diamond: '다이아몬드', skull: '해골' };
  D.GEM_COL = { amethyst: '#b070e0', topaz: '#f0c040', sapphire: '#4080ff', emerald: '#40c060', ruby: '#e03040', diamond: '#e8f0ff', skull: '#d8d0c0' };
  D.GEM_Q = ['최하급', '하급', '중급', '상급', '최상급'];
  D.RUNE_UP = (() => {
    const t = []; const seq = ['topaz', 'amethyst', 'sapphire', 'ruby', 'emerald', 'diamond'];
    for (let i = 0; i < 32; i++) {
      if (i <= 8) t.push({ cnt: 3, gem: null });
      else if (i <= 19) { const k = i - 9; t.push({ cnt: 3, gem: [seq[k % 6], Math.floor(k / 6)] }); }
      else { const k = i - 20 + 5; t.push({ cnt: 2, gem: [seq[k % 6], Math.floor(k / 6) + 1] }); }
    }
    return t;
  })();
  D.GEM_DROP = 0.03; D.GEM_Q_W = [70, 25, 5, 0, 0];

  /* ---------- 장비 베이스 ---------- */
  D.BASES = {
    sword: { name: '검', slot: 'w', max: 4 }, axe: { name: '도끼', slot: 'w', max: 5 }, mace: { name: '둔기', slot: 'w', max: 5 },
    staff: { name: '지팡이', slot: 'w', max: 5 }, bow: { name: '활', slot: 'w', max: 5 }, polearm: { name: '폴암·창', slot: 'w', max: 6 },
    claw: { name: '클로', slot: 'w', max: 3 }, armor: { name: '갑옷', slot: 'a', max: 4 }, helm: { name: '투구', slot: 'h', max: 3 }, shield: { name: '방패', slot: 's', max: 4 }, gate: { name: '성문', slot: 'g', max: 4 },
    // 장신구: 소켓 없음, 드랍 등급(일반~신화) · 같은 종류·등급 2개 합성 → 다음 등급
    gloves: { name: '장갑', slot: 'gl', max: 0, acc: true }, belt: { name: '허리띠', slot: 'b', max: 0, acc: true }, boots: { name: '장화', slot: 'bo', max: 0, acc: true },
    ring: { name: '반지', slot: 'r', max: 0, acc: true }, amulet: { name: '목걸이', slot: 'am', max: 0, acc: true }
  };
  D.ACC_FX = {
    gloves: { aspd: [8, 14, 22, 32, 45], crit: [2, 3, 5, 7, 10] },
    belt: { hp: [5, 9, 14, 20, 28], physRed: [2, 3, 5, 7, 10] },
    boots: { resAll: [5, 10, 15, 22, 30], aspd: [3, 5, 8, 11, 15] },
    ring: { cdr: [3, 5, 8, 11, 15], dmg: [4, 7, 11, 16, 22] },
    amulet: { dmg: [10, 18, 28, 40, 55], critDmg: [10, 18, 28, 40, 55] }
  };
  D.ACC_DROP = { normal: 0.008, minion: 0.012, champion: 0.1, unique: 0.3, super: 1, boss: 1 };
  D.ACC_GRADE_W = { normal: [92, 8, 0, 0, 0], minion: [88, 12, 0, 0, 0], champion: [75, 22, 3, 0, 0], unique: [60, 32, 8, 0, 0], super: [45, 40, 13, 2, 0], boss: [20, 45, 28, 7, 0] };
  D.HERO_SLOTS = ['h', 'am', 'w', 'a', 's', 'gl', 'r1', 'b', 'r2', 'bo'];
  D.SLOT_KO = { w: '무기', s: '방패', h: '투구', a: '갑옷', gl: '장갑', b: '허리띠', bo: '장화', r1: '반지 1', r2: '반지 2', r: '반지', am: '목걸이', g: '성문' };
  D.TWO_HAND = ['bow', 'staff', 'polearm'];
  D.slotType = k => (k === 'r1' || k === 'r2' ? 'r' : k);
  D.SOCK_CAP = 4;           // 노말 드랍 소켓 상한
  D.HAMMER_CAP = 3;         // 노말 소켓 망치 상한
  D.CLASS_WEAPON = { sor: ['staff', 'sword'], ama: ['bow', 'polearm'], nec: ['staff', 'sword'], pal: ['sword', 'mace'], bar: ['sword', 'axe', 'mace', 'polearm'], dru: ['staff', 'mace'], asn: ['claw', 'sword'], war: ['sword', 'staff'], merc: ['bow', 'polearm'], a1: ['bow', 'polearm'], a3: ['sword', 'staff', 'polearm'], a5: ['sword', 'axe', 'polearm'] };
  D.BASE_DROP = { normal: 0.006, minion: 0.01, champion: 0.08, unique: 0.25, super: 1, boss: 1 };

  /* ---------- 보석 효과 (슬롯별, 등급 0~4) ---------- */
  D.GEM_FX = {
    w: { ruby: ['fire', [5, 8, 12, 16, 24]], sapphire: ['cold', [5, 8, 12, 16, 24]], topaz: ['lit', [5, 8, 12, 16, 24]], emerald: ['poi', [5, 8, 12, 16, 24]], amethyst: ['crit', [2, 3, 4, 6, 8]], diamond: ['undead', [20, 30, 40, 60, 100]], skull: ['leech', [0.1, 0.15, 0.2, 0.3, 0.5]] },
    a: { ruby: ['hp', [2, 4, 6, 8, 12]], amethyst: ['physRed', [2, 3, 4, 6, 10]], sapphire: ['cdr', [1, 2, 3, 4, 5]], skull: ['regen', [0.2, 0.3, 0.4, 0.6, 1]], topaz: ['find', [9, 13, 16, 20, 24]], emerald: ['aspd', [1, 2, 3, 4, 5]], diamond: ['critDmg', [5, 8, 12, 16, 20]] },
    g: { ruby: ['resFire', [12, 16, 22, 28, 40]], sapphire: ['resCold', [12, 16, 22, 28, 40]], topaz: ['resLit', [12, 16, 22, 28, 40]], emerald: ['resPoi', [12, 16, 22, 28, 40]], diamond: ['resAll', [6, 8, 11, 14, 19]], amethyst: ['def', [8, 12, 18, 24, 30]], skull: ['thorns', [1, 2, 3, 4, 6]] }
  };
  // 신성 등급 (보석 각인): 최상급 3개 + ◆10 → 효과 ×1.5
  for (const sl in D.GEM_FX) for (const g in D.GEM_FX[sl]) { const a = D.GEM_FX[sl][g][1]; if (a.length === 5) a.push(+(a[4] * 1.5).toFixed(2)); }
  D.GEM_Q.push('신성'); D.GEM_Q_W.push(0); D.GEM_HOLY_COST = 10;
  D.GEM_FX.h = D.GEM_FX.a; D.GEM_FX.s = D.GEM_FX.g;
  D.STAT_KO = { bossDmg: '보스 대상 피해 %', fire: '화염 추가 피해 %', cold: '냉기 추가 피해 %', lit: '번개 추가 피해 %', poi: '독 추가 피해 %', crit: '치명타 확률 %', undead: '언데드 피해 %', leech: '처치 시 성채 회복 %', hp: '성채 최대 체력 %', physRed: '성채 물리 피해 감소 %', cdr: '쿨타임 감소 %', regen: '성채 초당 재생 %', find: '룬·보석 드랍률 %', aspd: '공격 속도 %', critDmg: '치명타 피해 %', resFire: '성채 화염 저항', resCold: '성채 냉기 저항', resLit: '성채 번개 저항', resPoi: '성채 독 저항', resAll: '성채 모든 저항', def: '성채 방어 %', thorns: '성채 반사 피해 %', dmg: '피해 %', allDmg: '모든 영웅 피해 %', allAspd: '모든 영웅 공격 속도 %', allCdr: '모든 영웅 쿨타임 감소 %', enemyRes: '적 모든 저항 감소', slowAura: '적 감속 %', bleed: '출혈 피해 %', mag: '마법 피해 %' };

  /* ---------- 룬워드 (원작 조합) ----------
    eq: 장착 효과 (owner: 장착자 / aura: 전체) · own: 보유 효과 (일반 기준, 등급 배율 적용) */
  const RW = [];
  const rw = (id, name, en, runes, bases, eq, own) => RW.push({ id, name, en, runes: runes.split(' '), bases, eq, own });
  rw('steel', '강철', 'Steel', '티르 엘', ['sword', 'axe', 'mace'], { dmg: 15, aspd: 15 }, { allDmg: 1 });
  rw('malice', '악의', 'Malice', '이스 엘 에스', ['sword', 'axe', 'mace', 'polearm', 'claw'], { dmg: 15, bleed: 30 }, { bleed: 2 });
  rw('leaf', '잎새', 'Leaf', '티르 랄', ['staff'], { fire: 40 }, { fire: 1 });
  rw('white', '하양', 'White', '돌 이오', ['staff'], { mag: 40 }, { mag: 1 });
  rw('stealth', '은신', 'Stealth', '탈 에스', ['armor'], { aspd: 25 }, { allAspd: 1 });
  rw('rhyme', '운율', 'Rhyme', '샤엘 에스', ['shield'], { resAll: 25, find: 25 }, { find: 2 });
  rw('pledge', '선조의 서약', "Ancient's Pledge", '랄 오르트 탈', ['shield'], { resAll: 40 }, { resAll: 1 });
  rw('lore', '지식', 'Lore', '오르트 솔', ['helm'], { dmg: 10 }, { allCdr: 0.5 });
  rw('spirit', '영혼', 'Spirit', '탈 툴 오르트 앰', ['sword', 'shield'], { dmg: 30, cdr: 10 }, { crit: 0.5 });
  rw('insight', '통찰', 'Insight', '랄 티르 탈 솔', ['polearm', 'staff', 'bow'], { auraCdr: 20 }, { allCdr: 1 });
  rw('treachery', '반역', 'Treachery', '샤엘 툴 렘', ['armor'], { physRed: 15 }, { physRed: 1 });
  rw('fortitude', '불굴', 'Fortitude', '엘 솔 돌 로', ['armor', 'sword', 'axe', 'mace', 'polearm'], { dmg: 60 }, { critDmg: 3 });
  rw('hoto', '참나무의 심장', 'Heart of the Oak', '코 벡스 풀 툴', ['staff', 'mace'], { dmg: 45, resAll: 20 }, { resAll: 2 });
  rw('dream', '꿈', 'Dream', '이오 자 풀', ['helm', 'gate'], { auraLit: 20 }, { lit: 2 });
  rw('doom', '운명', 'Doom', '헬 옴 움 로 참', ['axe', 'polearm', 'mace'], { auraSlow: 30, auraColdRes: 40 }, { cold: 2 });
  rw('phoenix', '불사조', 'Phoenix', '벡스 벡스 로 자', ['sword', 'axe', 'mace', 'polearm', 'gate'], { auraFireRes: 30, regen: 0.5 }, { fire: 2 });
  rw('faith', '신념', 'Faith', '옴 자 렘 엘드', ['bow'], { auraAspd: 35 }, { allAspd: 2 });
  rw('grief', '슬픔', 'Grief', '에스 티르 로 말 랄', ['sword', 'axe'], { dmg: 100 }, { allDmg: 2 });
  rw('cta', '전투 소집', 'Call to Arms', '앰 랄 말 이스트 옴', ['sword', 'axe', 'mace', 'polearm', 'staff'], { auraDmg: 30, hp: 20 }, { hp: 3 });
  rw('coh', '명예의 사슬', 'Chains of Honor', '돌 움 베르 이스트', ['armor'], { resAll: 65, dmg: 15 }, { resAll: 3 });
  rw('enigma', '수수께끼', 'Enigma', '자 이스 베르', ['armor'], { dmg: 45, physRed: 10 }, { crit: 1 });
  rw('botd', '죽음의 숨결', 'Breath of the Dying', '벡스 헬 엘 엘드 조드 에스', ['sword', 'axe', 'mace', 'polearm', 'staff', 'claw', 'bow'], { dmg: 150, undead: 100 }, { critDmg: 5 });
  rw('obsession', '집념', 'Obsession', '조드 이스트 렘 룸 이오 네프', ['staff'], { dmg: 90, cdr: 15 }, { allCdr: 1 });
  rw('beast', '야수', 'Beast', '베르 티르 움 말 룸', ['axe', 'mace', 'polearm'], { auraDmg: 20, dmg: 40 }, { allDmg: 2 });
  rw('pride', '자존심', 'Pride', '참 수르 이오 로', ['polearm'], { auraDmg: 30, crit: 15 }, { crit: 1 });
  rw('harmony', '조화', 'Harmony', '티르 이스트 솔 코', ['bow'], { dmg: 50, fire: 30, cold: 30, lit: 30 }, { allAspd: 1 });
  rw('edge', '칼날', 'Edge', '티르 탈 앰', ['bow'], { dmg: 30, aspd: 20 }, { allAspd: 1 });
  rw('smoke', '연기', 'Smoke', '네프 룸', ['armor'], { resAll: 30 }, { resAll: 1 });
  rw('lionheart', '사자심장', 'Lionheart', '헬 룸 팔', ['armor'], { dmg: 25, hp: 10 }, { allDmg: 1 });
  rw('kingslayer', '왕살해자', 'Kingslayer', '말 움 굴 팔', ['sword', 'axe'], { dmg: 70, crit: 15 }, { critDmg: 3 });
  rw('silence', '침묵', 'Silence', '돌 엘드 헬 이스트 티르 벡스', ['polearm'], { dmg: 80, cdr: 20, resAll: 30 }, { allCdr: 1 });
  rw('ice', '얼음', 'Ice', '앰 샤엘 자 로', ['bow'], { cold: 80, auraColdRes: 30 }, { cold: 2 });
  rw('exile', '추방', 'Exile', '벡스 옴 이스트 돌', ['shield'], { physRed: 20, regen: 1 }, { physRed: 1 });
  rw('infinity', '무한', 'Infinity', '베르 말 베르 이스트', ['polearm'], { auraConv: 85, auraLitRes: 50 }, { enemyRes: 2 });
  D.RUNEWORDS = RW; D.RW = {}; RW.forEach(r => (D.RW[r.id] = r));
  D.GRADES = ['일반', '레어', '에픽', '전설', '신화'];
  D.GRADE_COL = ['#d8b45a', '#5a8cff', '#b060e0', '#ff8a30', '#ff3040'];
  D.GRADE_EQ = [1, 1.2, 1.45, 1.75, 2.1];
  D.GRADE_OWN = [1, 2, 3.5, 5.5, 8];
  D.GRADE_COST = [1000, 5000, 25000, 100000];
  D.CHRON = [
    { n: 5, txt: '성채 체력 +5%', fx: { hp: 5 } }, { n: 10, txt: '모든 영웅 피해 +5%', fx: { allDmg: 5 } },
    { n: 15, txt: '룬·보석 드랍률 +10%', fx: { find: 10 } }, { n: 20, txt: '치명타 피해 +20%', fx: { critDmg: 20 } },
    { n: 22, txt: '모든 피해 +10% · 칭호 호라드림의 계승자', fx: { allDmg: 10 } }
  ];

  /* ---------- 성소 (5웨이브 단위 무작위 1개, 이번 웨이브만) ---------- */
  D.SHRINES = [
    { id: 'combat', name: '전투 성소', desc: '피해 +25%' }, { id: 'speed', name: '신속 성소', desc: '공격 속도 +25%' },
    { id: 'skill', name: '스킬 성소', desc: '쿨타임 −30%' }, { id: 'armor', name: '방어 성소', desc: '성채 받는 피해 −30%' }
  ];
  D.CAP = { cdr: 50, crit: 75, physRed: 50, res: 75 };
  /* ---------- 보스 특수 던전 (하루 2회, 실패해도 차감, 클리어 시에만 보상) ---------- */
  D.DUNGEONS = [
    { id: 'andariel', wave: 50, name: '안다리엘의 둥지', token: '안다리엘의 증표', col: '#a04a8c', runeTop: 13 },
    { id: 'duriel', wave: 100, name: '듀리엘의 소굴', token: '듀리엘의 증표', col: '#c89a4a', runeTop: 18 },
    { id: 'mephisto', wave: 150, name: '증오의 억류지', token: '메피스토의 증표', col: '#8a7ac8', runeTop: 22, organ: 'brain' },
    { id: 'diablo', wave: 200, name: '혼돈의 성역', token: '디아블로의 증표', col: '#d84a2a', runeTop: 26, organ: 'horn' },
    { id: 'baal', wave: 250, name: '세계석 성채', token: '바알의 증표', col: '#c070b0', runeTop: 30, organ: 'eye' }
  ];
  /* 장기 (보스 던전 클리어 시 15%) → 3종 모으면 횃불 던전 */
  D.ORGANS = { brain: '메피스토의 뇌', horn: '디아블로의 뿔', eye: '바알의 눈' };
  D.ORGAN_DROP = 0.15;
  /* 우버 던전: 하루 1회, 실패해도 차감, 클리어 시에만 보상 */
  D.UBER = {
    uber: { name: '우버 디아블로', wave: 210, needBoss: 'diablo', reward: 'anni', col: '#ff6030' },
    torch: { name: '횃불 던전 (트리스트럼)', wave: 260, needOrgans: true, reward: 'torch', col: '#ffb040' },
    countess: { name: '잊힌 탑 · 카운테스', wave: 45, needBoss: 'andariel', reward: 'runes', col: '#d07a40', special: true, lockTxt: '웨이브 50 안다리엘 처치 시 해금', desc: '언데드 무리와 카운테스. 룬 드랍 ×1.5, 카운테스는 룬 4개 (보통보다 4단계 높은 룬까지, 고급 룬 비중 큼)' },
    cow: { name: '비밀 소 레벨', wave: 160, needBoss: 'baal', reward: 'cow', col: '#c09050', special: true, lockTxt: '웨이브 250 바알 처치 시 해금', desc: '지옥 소 떼와 소 왕. 골드 ×3, 룬 드랍 ×2.5' }
  };
  D.dunTheme = (dun, w) => !dun ? D.actOf(w).theme : dun === 'uber' ? 'hell' : dun === 'torch' ? 'camp' : dun === 'cow' ? 'camp' : dun === 'countess' ? 'camp' : D.actOf(D.DUNGEONS.find(x => x.id === dun).wave).theme;
  D.UBER_TIER_HP = 1.22;   // 우버 단계마다 몬스터 체력 ×1.22, 참 수치 +1 (최대 +20)
  // 난이도별 애니참·횃불 수치 범위
  D.CHARM_RANGE = [[1, 20], [1, 30], [10, 40]];
  D.DIFFS = [{ n: '노말', add: 0 }, { n: '나이트메어', add: 200 }, { n: '헬', add: 400 }];
  // 나이트메어·헬 몬스터 저항 (종족별 고정 무작위)
  D.monRes = (spId, diff) => {
    if (!diff) return null; diff = Math.min(2, diff); let h = 0; for (const c of spId + diff) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const els = ['fire', 'cold', 'lit', 'poi', 'phys', 'mag'], o = {}, pick = () => els[((h = (h * 1103515245 + 12345) >>> 0) >>> 16) % (diff === 2 ? 5 : 4)];   // 상위 비트 사용 (하위 비트는 주기가 짧아 화염만 뽑히던 문제)
    const base = diff === 1 ? 20 : 40; for (const e of ['fire', 'cold', 'lit', 'poi']) o[e] = base + ((h = (h * 1103515245 + 12345) >>> 0) % 21);
    o[pick()] += diff === 1 ? 30 : 40; if (diff === 2) { const im = pick(); o[im] = im === 'phys' ? 100 : 100 + ((h >>> 3) % 40); if ((h >>> 9) % 4 === 0) { const im2 = pick(); o[im2] = Math.max(o[im2], 100 + ((h >>> 5) % 30)); } }
    return o;
  };
  D.DUN_PER_DAY = 2;
  D.dunWave = (d, tier) => d.wave + (tier - 1) * 3;
  D.DUN_SHOP = [
    { id: 'acc', cost: 3, name: '장신구 상자', desc: '레어~전설 장신구 1개' },
    { id: 'hammer', cost: 5, name: '소켓 망치', desc: '소켓 없는 장비에 구멍 뚫기' },
    { id: 'rune', cost: 8, name: '고급 룬 상자', desc: '보스별 상위 룬 5종 중 1개' }
  ];
  /* ---------- 세계석 파편 (골드 외 재화): 창고 확장·배속 구매 ---------- */
  D.SHARD = '세계석 파편';
  D.SHARD_SRC = { wave10: 3, boss: 10, dun: 1, uber: 5 };   // 10웨이브마다 첫 클리어 / 액트 보스 첫 처치 / 보스 던전 클리어 / 우버 클리어
  D.STASH_BASE = 40; D.STASH_STEP = 10; D.stashCost = n => 10 + n * 5;   // n = 이미 확장한 횟수
  D.SPEED_COST = { 2: 20, 3: 60, 4: 150 };

  /* ---------- 영웅 카드: 별(★0~5) → 승급(노말~신화) · 등급마다 특성 ---------- */
  D.CARD_STAR = 8;                       // 별 1개당 카드
  D.cardPromo = g => 15 * (g + 1);        // 승급 카드 (별 5개 필요)
  D.GRADE_HERO_MUL = [1, 1.25, 1.55, 1.9, 2.3];
  D.STAR_MUL = 0.08;                      // 별 1개당 +8%
  D.KEY_BY_ELEM = { fire: 'burn', cold: 'slow', lit: 'bounce', poi: 'poison', phys: 'splash', mag: 'splash', tri: 'bounce', rand: 'bounce' };
  D.KEY_TXT = { burn: '화상: 맞은 적이 3초간 피해의 30% 화염 지속 피해', slow: '둔화: 맞은 적 2초간 35% 감속', bounce: '튕김: 기본 공격이 근처 적 1명에게 60% 피해로 튕김', poison: '맹독: 맞은 적이 3초간 피해의 40% 독 지속 피해', splash: '스플래시: 기본 공격이 주변(1.2칸)에 40% 피해' };
  D.MYTH = {
    sor: ['원소 지배', '이 영웅의 속성 피해 +50%, 맞은 적 저항 −20'], ama: ['다중 사격', '기본 공격이 추가로 2명에게 60% 피해'], nec: ['죽음의 군주', '맞은 적에게 저항 −30 저주 3초 · 소환수 체력·피해 2배'],
    pal: ['오라 지배', '오라가 모든 층에 적용, 아군 피해 +20% · 공격 속도 +15%'], bar: ['광전사', '공격 속도 +40%, 기본 공격 2연타'], dru: ['자연의 분노', '스킬 쿨타임 −40%, 스킬 피해 +50%'],
    asn: ['그림자 일격', '치명타 확률 +25%, 치명타 피해 +100%'], war: ['혼돈의 계약', '기본 공격 5번마다 혼돈 폭발 (주변 스킬 피해 50%)']
  };
  D.heroTraits = id => {
    const H = D.HERO[id], k1 = D.KEY_BY_ELEM[H.atk.elem] || 'splash', k2 = k1 === 'splash' ? 'bounce' : 'splash';
    if (H.cls === 'pal') return [null, ['오라 확장', '같은 층·위아래 층 아군 피해 +10%'], ['격려의 오라', '같은 층·위아래 층 아군 공격 속도 +15%, 치명타 +10%'], ['스킬 각성', H.sk.name + ' 피해 +60%, 쿨타임 −25%, 횟수 +2'], D.MYTH.pal];
    return [null, [D.KEY_TXT[k1].split(':')[0], D.KEY_TXT[k1].split(': ')[1], k1], [D.KEY_TXT[k2].split(':')[0] + ' · 날카로움', D.KEY_TXT[k2].split(': ')[1] + ' · 치명타 +10%', k2], ['스킬 각성', H.sk.name + ' 피해 +60%, 쿨타임 −25%, 횟수 +2'], D.MYTH[H.cls]];
  };

  /* ---------- 유니크·세트 아이템 (디아2 이름, 효과는 이 게임 기준) ---------- */
  D.UNIQ_COL = '#c8a050'; D.SET_COL = '#40d040';
  D.UNIQUES = {
    soj: { name: '시조의 반지', base: 'ring', fx: { dmg: 25, resAll: 15 } }, raven: { name: '레이븐 프로스트', base: 'ring', fx: { cold: 35, aspd: 10 } }, bk: { name: '불카토스의 결혼반지', base: 'ring', fx: { hp: 15, dmg: 15 } },
    mara: { name: '마라의 만화경', base: 'amulet', fx: { dmg: 40, resAll: 25 } }, hlord: { name: '하이로드의 분노', base: 'amulet', fx: { lit: 45, crit: 12 } }, cateye: { name: '고양이의 눈', base: 'amulet', fx: { aspd: 30 } },
    shako: { name: '할레퀸 관모', base: 'helm', fx: { dmg: 30, hp: 20 } }, griffon: { name: '그리폰의 눈', base: 'helm', fx: { lit: 60, cdr: 10 } },
    viper: { name: '독사마술사의 가죽', base: 'armor', fx: { cdr: 20, resAll: 25 } }, tyrael: { name: '티리엘의 권능', base: 'armor', fx: { dmg: 50, physRed: 15 } },
    magefist: { name: '마법사의 주먹', base: 'gloves', fx: { cdr: 15, fire: 25 } }, drac: { name: '드라큘의 손아귀', base: 'gloves', fx: { leech: 3, crit: 12 } },
    arach: { name: '아라크니드 그물', base: 'belt', fx: { cdr: 15, hp: 10 } }, thundergod: { name: '천둥신의 활력', base: 'belt', fx: { lit: 40, resLit: 40 } },
    wartrav: { name: '전쟁 여행자', base: 'boots', fx: { aspd: 15, find: 30 } }, sandstorm: { name: '모래폭풍 트렉', base: 'boots', fx: { hp: 12, resPoi: 40 } },
    windforce: { name: '윈드포스', base: 'bow', fx: { dmg: 120, aspd: 20 } }, gfather: { name: '그랜드파더', base: 'sword', fx: { dmg: 140 } }, cleaver: { name: '데스 클리버', base: 'axe', fx: { dmg: 110, crit: 20 } },
    oculus: { name: '오큘러스', base: 'staff', fx: { cdr: 20, dmg: 60 } }, stormshield: { name: '스톰실드', base: 'shield', fx: { physRed: 25, resCold: 40 } }, bartuc: { name: '바르툭의 피묻은 발톱', base: 'claw', fx: { dmg: 90, aspd: 20 } }
  };
  D.SETS = {
    tal: { name: '탈 라샤의 의복', pieces: { helm: ['탈 라샤의 지배', { cdr: 10 }], armor: ['탈 라샤의 수호', { resAll: 20 }], belt: ['탈 라샤의 실', { hp: 10 }], amulet: ['탈 라샤의 판결', { lit: 30 }] },
      bonus: [[2, { dmg: 15 }], [3, { cdr: 10, fire: 20 }], [4, { fire: 40, cold: 40, lit: 40, crit: 10 }]] },
    ik: { name: '불멸의 왕', pieces: { helm: ['불멸의 왕의 의지', { dmg: 15 }], armor: ['불멸의 왕의 영혼 감옥', { physRed: 10 }], gloves: ['불멸의 왕의 단조', { aspd: 15 }], belt: ['불멸의 왕의 허리띠', { hp: 10 }], boots: ['불멸의 왕의 발걸음', { resAll: 15 }] },
      bonus: [[2, { aspd: 15 }], [3, { dmg: 30 }], [4, { crit: 15 }], [5, { dmg: 60, aspd: 25, critDmg: 50 }]] }
  };
  D.UNIQ_DROP = { normal: 0.0006, minion: 0.001, champion: 0.012, unique: 0.04, super: 0.15, boss: 0.35 };
  /* ---------- 큐브 장비 레시피 (원작 1.10~1.11 레시피 기반) ---------- */
  const RI = n => D.RUNES.indexOf(n);
  D.CRAFT = { blood: { n: '블러드', col: '#e04848', fx: { dmg: 15, hp: 5 } }, caster: { n: '캐스터', col: '#a070ff', fx: { cdr: 8, crit: 3 } }, hit: { n: '히트 파워', col: '#60b0ff', fx: { aspd: 12, crit: 4 } }, safety: { n: '세이프티', col: '#60d080', fx: { physRed: 5, resAll: 10 } } };
  D.craftable = it => !it.rw && !it.uniq && !it.set && !it.craft && !D.BASES[it.base].acc && D.BASES[it.base].slot !== 'g';
  /* 타락 (부패의 구슬): 장비 1개당 1번 · 결과 무작위 */
  D.CORRUPT = [{ w: 25, k: 'brick', t: '망가짐: 효과 −20%' }, { w: 25, k: 'none', t: '변화 없음' }, { w: 30, k: 'mod', t: '타락 속성 추가' }, { w: 20, k: 'sock', t: '소켓 +1~2' }];
  D.CORRUPT_MODS = [{ fx: { dmg: 25 }, t: '피해 +25%' }, { fx: { crit: 6 }, t: '치명타 +6' }, { fx: { aspd: 15 }, t: '공격 속도 +15%' }, { fx: { cdr: 8 }, t: '쿨타임 −8%' }, { fx: { critDmg: 40 }, t: '치명타 피해 +40%' }, { fx: { hp: 8 }, t: '성채 체력 +8%' }, { fx: { resAll: 12 }, t: '모든 저항 +12' }];
  D.CORRUPT_COST = 5;   // ◆
  D.CUBE_ITEM = [
    { id: 'sockw', name: '무기 소켓 뚫기', runes: ['랄', '앰'], gem: ['amethyst', 4], need: it => D.BASES[it.base].slot === 'w' && !it.sock && !it.uniq && !it.set && !it.rw, desc: '소켓 없는 무기에 무작위 1~최대 소켓' },
    { id: 'socka', name: '방어구 소켓 뚫기', runes: ['탈', '툴'], gem: ['topaz', 4], need: it => ['a', 'h', 's'].includes(D.BASES[it.base].slot) && !it.sock && !it.uniq && !it.set && !it.rw, desc: '소켓 없는 갑옷·투구·방패에 무작위 소켓' },
    { id: 'reroll', name: '장신구 등급 다시 굴리기', runes: [], gems3: 4, need: it => D.BASES[it.base].acc && !it.uniq && !it.set && (it.grade || 0) < 4, desc: '최상급 보석 3개(아무 종류) → 같은 종류 장신구 등급을 −1~+1로 다시 굴림' },
    { id: 'uup1', name: '유니크·세트 강화 (예외급)', runes: ['랄', '솔'], gem: ['emerald', 4], need: it => (it.uniq || it.set) && !(it.up > 0), desc: '유니크·세트 효과 ×1.35' },
    { id: 'cr_blood', name: '제작: 블러드', runes: ['오르트'], gem: ['ruby', 4], need: it => D.craftable(it), desc: '일반·소켓 장비에 블러드 속성: 피해 +15%, 성채 체력 +5% (장비 등급 배율)' },
    { id: 'cr_caster', name: '제작: 캐스터', runes: ['랄'], gem: ['amethyst', 4], need: it => D.craftable(it), desc: '쿨타임 −8%, 치명타 +3' },
    { id: 'cr_hit', name: '제작: 히트 파워', runes: ['티르'], gem: ['sapphire', 4], need: it => D.craftable(it), desc: '공격 속도 +12%, 치명타 +4' },
    { id: 'cr_safety', name: '제작: 세이프티', runes: ['네프'], gem: ['emerald', 4], need: it => D.craftable(it), desc: '성채 물리 피해 감소 +5%, 모든 저항 +10' },
    { id: 'uup2', name: '유니크·세트 강화 (엘리트급)', runes: ['룸', '풀'], gem: ['emerald', 4], need: it => (it.uniq || it.set) && it.up === 1, desc: '유니크·세트 효과 ×1.7' }
  ];
  D.RI = RI;
  D.UP_MUL = [1, 1.35, 1.7, 2.2];   // 3 = 태고 (고통 단계 전용 드랍)

  /* ---------- 상점 ---------- */
  D.SHOP = [
    { id: 'box1', name: '일반 장비 상자', cur: 'gold', desc: '소켓 장비(0~4소켓) 또는 일반~에픽 장신구', odds: '장비 60% · 장신구 일반 70%/레어 25%/에픽 5%' },
    { id: 'box2', name: '고급 장비 상자', cur: 'shard', cost: 15, desc: '레어~신화 장신구, 3소켓 이상 장비, 유니크·세트', odds: '유니크·세트 12% · 장신구 레어 50%/에픽 32%/전설 15%/신화 3% · 고소켓 장비' },
    { id: 'cards', name: '영웅 카드 묶음', cur: 'shard', cost: 8, desc: '고용한 영웅에게 카드 15장 무작위' },
    { id: 'relic', name: '성물 상자', cur: 'shard', cost: 30, desc: '성물 1개 무작위 (아직 없는 성물 50% 우선) · ★5 이후는 각성', odds: '하루 3회 · 살 때마다 ◆ +10' },
    { id: 'ticket', name: '보스 던전 추가 입장권', cur: 'shard', cost: 10, desc: '열린 보스 던전 하나 선택해 오늘 입장 +1' }
  ];
  D.box1Cost = best => Math.round(Math.max(300, D.waveGold(Math.max(1, best)) * 4));
  /* ---------- 일일 퀘스트 ---------- */
  D.DAILY = [
    { id: 'wave', name: '웨이브 10회 클리어', need: 10, reward: 3 },
    { id: 'dun', name: '보스·우버 던전 1회 클리어', need: 1, reward: 3 },
    { id: 'rune', name: '룬 3개 획득', need: 3, reward: 2 },
    { id: 'up', name: '장비 승급·합성 1회', need: 1, reward: 2 },
    { id: 'box', name: '상점 상자 1개 열기', need: 1, reward: 1 }
  ];
  D.DAILY_ALL = 5;

  /* ---------- 업적·칭호 (달성 시 파편 +5, 칭호 선택 가능) ---------- */
  D.ACH = [
    { id: 'w10', name: '첫 걸음', t: '신참 수호자', desc: '웨이브 10 도달', ok: (s, E) => E.maxBest(s) >= 10 },
    { id: 'andariel', name: '로그의 구원자', t: '야영지의 구원자', desc: '안다리엘 처치', ok: s => !!s.bossKilled.andariel },
    { id: 'duriel', name: '사막의 영웅', t: '탈 라샤의 무덤 정복자', desc: '듀리엘 처치', ok: s => !!s.bossKilled.duriel },
    { id: 'mephisto', name: '증오의 정복자', t: '쿠라스트의 해방자', desc: '메피스토 처치', ok: s => !!s.bossKilled.mephisto },
    { id: 'diablo', name: '공포의 종말', t: '공포를 꺾은 자', desc: '디아블로 처치', ok: s => !!s.bossKilled.diablo },
    { id: 'baal', name: '세계석의 수호자', t: '세계석 수호자', desc: '바알 처치', ok: s => !!s.bossKilled.baal },
    { id: 'nm', name: '악몽을 넘어', t: '악몽 생존자', desc: '나이트메어 해금', ok: s => (s.diffMax || 0) >= 1 },
    { id: 'hell', name: '지옥 입성', t: '지옥 순례자', desc: '헬 해금', ok: s => (s.diffMax || 0) >= 2 },
    { id: 'rw5', name: '룬 장인', t: '룬 장인', desc: '룬워드 5종 제작', ok: s => Object.keys(s.rwMade).length >= 5 },
    { id: 'rw15', name: '룬워드의 대가', t: '호라드림 현자', desc: '룬워드 15종 제작', ok: s => Object.keys(s.rwMade).length >= 15 },
    { id: 'legend', name: '전설의 동료', t: '전설을 이끄는 자', desc: '전설 등급 영웅 보유', ok: s => Object.values(s.heroes).some(h => (h.grade || 0) >= 3) },
    { id: 'myth', name: '신화 창조자', t: '신화의 지휘관', desc: '신화 등급 영웅 보유', ok: s => Object.values(s.heroes).some(h => (h.grade || 0) >= 4) },
    { id: 'heroes', name: '모든 빌드 수집', t: '네팔렘 군단장', desc: '영웅 24명 모두 고용', ok: s => Object.keys(s.heroes).length >= 24 },
    { id: 'uniq5', name: '수집가', t: '보물 사냥꾼', desc: '유니크·세트 5개 보유', ok: s => s.items.filter(x => x.uniq || x.set).length >= 5 },
    { id: 'anni', name: '애니힐러스', t: '디아블로 학살자', desc: '애니힐러스 참 획득', ok: s => (s.charms || []).some(c => c.type === 'anni') },
    { id: 'torch', name: '횃불 운반자', t: '트리스트럼의 횃불', desc: '횃불 획득', ok: s => (s.charms || []).some(c => c.type === 'torch') },
    { id: 'reb1', name: '첫 환생', t: '호라드림 계승자', desc: '환생 1회', ok: s => !!(s.reb && s.reb.count >= 1) },
    { id: 'reb5', name: '윤회의 수호자', t: '영원한 수호자', desc: '환생 5회', ok: s => !!(s.reb && s.reb.count >= 5) },
    { id: 'sr3', name: '시즌 입상', t: '시즌 입상자', desc: '시즌 친구 순위 3위 안', ok: s => (s.sRankBest || 99) <= 3 },
    { id: 'sr1', name: '시즌 챔피언', t: '시즌 챔피언', desc: '시즌 친구 순위 1위', ok: s => s.sRankBest === 1 },
    { id: 's1', name: '시즌 도전자', t: '고통의 도전자', desc: '한 시즌에 고통 1 웨이브 250 도달', ok: s => D.seasonTop(s) >= 1250 },
    { id: 's3', name: '시즌 정복자', t: '고통의 정복자', desc: '한 시즌에 고통 3 웨이브 250 도달', ok: s => D.seasonTop(s) >= 3250 },
    { id: 's5', name: '지옥의 군주', t: '지옥의 군주', desc: '한 시즌에 고통 5 웨이브 250 도달', ok: s => D.seasonTop(s) >= 5250 },
    { id: 'dun10', name: '던전 정복자', t: '던전 정복자', desc: '보스 던전 10단계 도달', ok: s => s.dun && Object.values(s.dun.tier || {}).some(t => t >= 11) }
  ];
  D.ACH_REWARD = 5;
  /* ---------- 직업 시너지 (같은 직업 다른 빌드 2명: 절반, 3명: 전부) ---------- */
  D.SYN = {
    sor: { name: '원소 공명', desc: '적 화염·냉기·번개·독 저항 −16', enemyRes: 16 },
    ama: { name: '로그의 눈', desc: '원거리 영웅 공격 속도 +16%', ranged: 16 },
    nec: { name: '죽음의 서약', desc: '소환수 체력·피해 +50%, 네크 피해 +20%', sum: 0.5, cls: { dmg: 20 } },
    pal: { name: '자카룸의 축복', desc: '모든 영웅 피해 +15%', all: { dmg: 15 } },
    bar: { name: '하로가스의 피', desc: '근접 영웅 피해 +30%, 성채 물리 피해 감소 +10%', melee: 30, physRed: 10 },
    dru: { name: '스카라의 숲', desc: '모든 영웅 쿨타임 감소 +12%', all: { cdr: 12 } },
    asn: { name: '비전탑의 규율', desc: '모든 영웅 치명타 +10', all: { crit: 10 } },
    war: { name: '혼돈의 계약', desc: '모든 영웅 피해 +10%, 악마술사 피해 +30%', all: { dmg: 10 }, cls: { dmg: 30 } }
  };
  D.OFFLINE_MAX_H = 12;
  /* ---------- 환생 (호라드림 계승) ---------- */
  // 나이트메어·헬 몬스터 추가 배율: 계승 스탯 없이 레벨만으로는 넘기 힘들게
  D.DIFF_HP = [1, 43, 300]; D.DIFF_ATK = [1, 3, 12];
  D.REB_MIN = 50;                                                  // 환생 가능한 최고 웨이브
  D.REB_DIFF_MUL = [1, 4, 12];
  D.rebPts = (best, diff) => best < D.REB_MIN ? 0 : Math.floor(Math.pow(best / 10, 1.6) * D.dif(diff).reb);
  D.REB_UP = [
    { id: 'power', name: '계승의 힘', desc: '모든 영웅·용병 피해 ×1.10 (곱연산)', base: 3, step: 2, max: 999, fx: L => '피해 ×' + Math.pow(1.1, L).toFixed(2) },
    { id: 'gold', name: '황금 계승', desc: '획득 골드 +12% (오프라인 포함)', base: 3, step: 2, max: 999, fx: L => '골드 +' + (L * 12) + '%' },
    { id: 'wall', name: '계승의 성벽', desc: '성채 최대 체력 ×1.12, 모든 저항 +1 (상한 75 초과분은 1당 체력 +1%)', base: 2, step: 1, max: 999, fx: L => '체력 ×' + Math.pow(1.12, L).toFixed(2) + ', 저항 +' + L },
    { id: 'start', name: '계승 보급', desc: '환생 직후 골드 지급 (웨이브 10×레벨 수준까지 영웅을 키울 만큼)', base: 3, step: 3, max: 20, fx: L => '웨이브 ' + L * 10 + ' 수준' },
    { id: 'cards', name: '영웅의 기억', desc: '카드 획득 +25%', base: 4, step: 3, max: 12, fx: L => '카드 +' + L * 25 + '%' },
    { id: 'offline', name: '파수꾼', desc: '오프라인 보상 최대 시간 +2시간', base: 5, step: 5, max: 6, fx: L => '최대 ' + (12 + L * 2) + '시간' }
  ];
  D.rebCost = (u, L) => u.base + u.step * L;
  /* ---------- 난이도 통합: 0 노말 · 1 나이트메어 · 2 헬 · 3+ 고통 T (무한) ---------- */
  D.dif = d => { d = d || 0; if (d < 3) return { n: D.DIFFS[d].n, add: D.DIFFS[d].add, hp: D.DIFF_HP[d], atk: D.DIFF_ATK[d], reb: D.REB_DIFF_MUL[d], charm: D.CHARM_RANGE[d] };
    const T = d - 2; return { n: '고통 ' + T, add: 400, hp: D.DIFF_HP[2] * Math.pow(4, T), atk: 12 * Math.pow(1.6, T), reb: 12 + 2 * T, charm: [10 + 3 * T, 40 + 5 * T], T }; };
  D.PRIMAL_CH = T => 0.05 + 0.02 * T;

  /* ---------- 보스 각인 (증표로 레벨업 · 환생해도 유지) ---------- */
  D.dunTokMul = d => d < 3 ? 1 + d : 3 + (d - 2);   // 보스 던전 증표: 노말 ×1 · NM ×2 · 헬 ×3 · 고통 T ×(3+T)
  D.ENGR = {
    andariel: { name: '안다리엘 각인', per: { poi: 2, resPoi: 1 }, perTxt: '독 피해 +2%, 성채 독 저항 +1', ms: ['10: 안다리엘 독 구름 피해 −50%', '20: 모든 영웅 기본 공격에 독 (피해의 20%)'] },
    duriel: { name: '듀리엘 각인', per: { cold: 2, resCold: 1 }, perTxt: '냉기 피해 +2%, 성채 냉기 저항 +1', ms: ['10: 듀리엘 돌진 무효', '20: 냉기 공격 10% 확률로 1초 빙결'] },
    mephisto: { name: '메피스토 각인', per: { lit: 2, cdr: 0.5 }, perTxt: '번개 피해 +2%, 쿨타임 −0.5%', ms: ['10: 메피스토 의회 소환 수 절반', '20: 번개 영웅 기본 공격 튕김 +1'] },
    diablo: { name: '디아블로 각인', per: { fire: 2, bossDmg: 1 }, perTxt: '화염 피해 +2%, 보스 대상 피해 +1%', ms: ['10: 디아블로 뼈 감옥 시간 절반', '20: 화염 영웅 기본 공격에 화상 (피해의 25%)'] },
    baal: { name: '바알 각인', per: { dmg: 1, hp: 1 }, perTxt: '모든 피해 +1%, 성채 체력 +1%', ms: ['10: 바알 분신 체력 절반', '20: 처치 골드 +20%'] }
  };
  D.engrCost = L => 1 + Math.floor(L / 2);
  D.BOSS_TOKEN = 2;   // 본 진행에서 액트 보스 처치 시 그 보스 증표

  /* ---------- 성물 (보유만 해도 적용 · 중복 획득 시 ★ 최대 5 · 환생해도 유지) ---------- */
  D.RELICS = [
    { id: 'r11', act: 1, name: '피의 까마귀 깃털', fx: { ranged: 2 }, txt: '원거리 영웅 공격 속도 +2%' },
    { id: 'r12', act: 1, name: '콜드크로의 뼈', fx: { cold: 3 }, txt: '냉기 피해 +3%' },
    { id: 'r13', act: 1, name: '그리스월드의 망치', fx: { melee: 3 }, txt: '근접 영웅 피해 +3%' },
    { id: 'r14', act: 1, name: '백작부인의 일기', fx: { find: 3 }, txt: '드랍률 +3%' },
    { id: 'r15', act: 1, name: '안다리엘의 독침', fx: { poi: 3 }, txt: '독 피해 +3%' },
    { id: 'r21', act: 2, name: '라다먼트의 두루마리', fx: { hp: 2 }, txt: '성채 체력 +2%' },
    { id: 'r22', act: 2, name: '호라드림 큐브 조각', fx: { gold: 3 }, txt: '골드 +3%' },
    { id: 'r23', act: 2, name: '탈 라샤의 지팡이 조각', fx: { fire: 3 }, txt: '화염 피해 +3%' },
    { id: 'r24', act: 2, name: '비전 성역의 열쇠', fx: { cdr: 1 }, txt: '쿨타임 −1%' },
    { id: 'r25', act: 2, name: '듀리엘의 갑각', fx: { physRed: 1 }, txt: '성채 물리 피해 감소 +1%' },
    { id: 'r31', act: 3, name: '칼림의 눈', fx: { lit: 3 }, txt: '번개 피해 +3%' },
    { id: 'r32', act: 3, name: '칼림의 뇌', fx: { cdr: 1 }, txt: '쿨타임 −1%' },
    { id: 'r33', act: 3, name: '칼림의 심장', fx: { crit: 1 }, txt: '치명타 +1' },
    { id: 'r34', act: 3, name: '칼림의 도리깨', fx: { dmg: 2 }, txt: '모든 피해 +2%' },
    { id: 'r35', act: 3, name: '메피스토의 영혼석', fx: { gold: 3 }, txt: '골드 +3%' },
    { id: 'r41', act: 4, name: '이자르의 영혼', fx: { resCold: 2 }, txt: '성채 냉기 저항 +2' },
    { id: 'r42', act: 4, name: '지옥 대장간 망치', fx: { dmg: 2 }, txt: '모든 피해 +2%' },
    { id: 'r43', act: 4, name: '혼돈의 봉인', fx: { bossDmg: 2 }, txt: '보스 대상 피해 +2%' },
    { id: 'r44', act: 4, name: '티리엘의 깃털', fx: { hp: 2 }, txt: '성채 체력 +2%' },
    { id: 'r45', act: 4, name: '디아블로의 영혼석', fx: { fire: 3 }, txt: '화염 피해 +3%' },
    { id: 'r51', act: 5, name: '세계석 결정', fx: { gold: 3 }, txt: '골드 +3%' },
    { id: 'r52', act: 5, name: '아니야의 축복', fx: { critDmg: 5 }, txt: '치명타 피해 +5%' },
    { id: 'r53', act: 5, name: '바알의 영혼석', fx: { dmg: 2 }, txt: '모든 피해 +2%' },
    { id: 'r54', act: 5, name: '니흘라탁의 지팡이', fx: { cold: 3 }, txt: '냉기 피해 +3%' },
    { id: 'r55', act: 5, name: '고대인의 증표', fx: { melee: 3 }, txt: '근접 영웅 피해 +3%' }
  ];
  D.RELIC_SET = { 1: ['로그의 맹세', { dmg: 10 }, '모든 피해 +10%'], 2: ['태양의 사막', { hp: 10 }, '성채 체력 +10%'], 3: ['칼림의 의지', { aspd: 10 }, '모든 영웅 공격 속도 +10%'], 4: ['지옥문 봉인', { bossDmg: 15 }, '보스 대상 피해 +15%'], 5: ['고대인의 시험', { dmg: 15 }, '모든 피해 +15%'] };
  D.seasonTop = s => Math.max((s.season && s.season.sc) || 0, ...(s.seasonHist || []).map(h => h.sc || 0));
  D.RELIC_AW_MAX = 5;   // ★5 이후 중복은 각성 (각성 1당 ★ 1개만큼 효과 추가, 최대 각성 5 = 효과 ×10)
  D.TORM_MS = [50, 100, 150, 200, 250];
  D.tormShard = (T, w) => w === 250 ? 20 * T : 4 * T;
  D.tormBox = T => Math.min(5, T);   // 고통 T 웨이브 250 첫 클리어 시 성물 상자 T개 (최대 5)
  /* ---------- 고통 속성: 고통 단계 웨이브에 붙는 몬스터 변형 (액트마다 다르게, 단계가 오를수록 개수 증가) ---------- */
  D.AFFIX = [
    { id: 'reflect', n: '반사', d: '몬스터가 맞으면 1초마다 공격력 30%를 성채에 되돌림', c: '#d8c8a8' },
    { id: 'regen', n: '재생', d: '몬스터가 초당 최대 체력 2% 회복', c: '#7ad060' },
    { id: 'split', n: '분열', d: '일반·하수인 몬스터가 죽으면 체력 30% 2마리로 갈라짐', c: '#d090ff' },
    { id: 'swift', n: '신속', d: '몬스터 이동 속도 +30%', c: '#6ab8ff' },
    { id: 'iron', n: '강철 피부', d: '몬스터가 받는 모든 피해 −20%', c: '#a8adb6' },
    { id: 'ward', n: '원소 결계', d: '몬스터 화염·냉기·번개·독 저항 +15', c: '#ffb040' }
  ];
  D.affixOf = (T, w) => { if (!T || T < 1) return []; const n = T >= 6 ? 3 : T >= 3 ? 2 : 1, act = D.actOf(Math.min(w, D.MAX_WAVE)).n; let x = (T * 7919 + act * 104729) >>> 0; const ids = D.AFFIX.map(a => a.id), out = [];
    while (out.length < n) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; const id = ids[x % ids.length]; if (!out.includes(id)) out.push(id); } return out; };
  D.AFFIX_GOLD = 0.15;
  D.WARDS = { reflect: '반사 방패', regen: '재생 억제', split: '분열 봉인', swift: '감속 결계', iron: '갑옷 파쇄', ward: '결계 해제' };
  D.WARD_COST = 150;   // ◆ · 해당 고통 속성 효과 절반
  /* 스킬 변형: 영웅 Lv 30부터 선택 */
  D.SKV = [{ n: '기본', d: '변형 없음' }, { n: '집중', d: '스킬 위력 +60%, 쿨타임 +25%', dmg: 1.6, cd: 1.25 }, { n: '신속', d: '쿨타임 −35%, 위력 −20%', dmg: 0.8, cd: 0.65 }, { n: '확산', d: '범위·횟수 +40%, 위력 −25%', dmg: 0.75, cnt: 1.4, r: 1.4 }];
  D.SKV_LV = 30;
  /* 시즌 규칙 (매월 바뀜) */
  D.SEASON_RULES = [
    { id: 'fire', n: '불꽃의 달', d: '모든 영웅 화염 피해 +50%', elem: 'fire', v: 50 }, { id: 'cold', n: '서리의 달', d: '모든 영웅 냉기 피해 +50%', elem: 'cold', v: 50 },
    { id: 'lit', n: '폭풍의 달', d: '모든 영웅 번개 피해 +50%', elem: 'lit', v: 50 }, { id: 'poi', n: '역병의 달', d: '모든 영웅 독 피해 +50%', elem: 'poi', v: 50 },
    { id: 'phys', n: '강철의 달', d: '모든 영웅 물리 피해 +40%', elem: 'phys', v: 40 }, { id: 'gold', n: '황금의 달', d: '획득 골드 +30%', gold: 0.3 },
    { id: 'boss', n: '사냥의 달', d: '보스 대상 피해 +40%', boss: 40 }, { id: 'mag', n: '비전의 달', d: '모든 영웅 마법 피해 +50%', elem: 'mag', v: 50 }];
  D.SEASON_RANK_SH = [100, 60, 30];   // 친구 순위 1~3위 ◆
  D.CHAL = { d: { n: '일일 도전', tries: 1 }, w: { n: '주간 도전', tries: 3 } };   // 속성 1개당 처치 골드 +15%
  /* ---------- 시즌 보상 (매월 1일 정산) ---------- */
  D.seasonReward = sc => { const T = Math.floor(sc / 1000), w = sc % 1000; if (!T) return null; return { T, w, sh: 25 * T + Math.floor(w / 50) * 3 * T, box: Math.min(5, T) }; };
  D.relicBoxCost = n => 30 + 10 * n;
  D.RELIC_BOX_DAY = 3;
  D.RELIC_DROP = { super: 0.04, boss: 0.12, dun: 0.15, uber: 0.3 };
  G.MJD = D;
})(typeof globalThis !== 'undefined' ? globalThis : window);
