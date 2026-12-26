import { Vector3 } from 'three';
import { CHARS } from './data.js';
import { S, need, MAXLV, MAXUP, upOf, upCost, owned } from './save.js';
import { CHAPTERS } from './story.js';
import * as WORLD from './world.js';
const { ARENA, pathX, AREAS } = WORLD;
const $ = id => document.getElementById(id), hex = c => '#' + c.toString(16).padStart(6, '0');
const pic = (n, alt = '') => `<img src="art/${n}.webp" alt="${alt}" draggable="false">`;
export const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? a : b); };
const NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'];
export class UI {
  constructor(g) {
    this.g = g; this.tab = 'c'; this.gv = new Vector3(); this.bars = new Map(); this.n = {}; for (const i of ['hp', 'hpL', 'hpT', 'st', 'boss', 'bname', 'bh', 'bp', 'qh', 'qg', 'qn', 'hint', 'card', 'way', 'lv', 'xp', 'bPill', 'bAct', 'subt', 'combo', 'float', 'cross', 'bE', 'bQ', 'bDash', 'toast', 'vig', 'skillname', 'panel', 'items', 'detail', 'map', 'hud', 'party', 'cname', 'tabs']) this.n[i] = $(i);
    document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.drawPanel(); });
    this.n.items.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) return g.goto(+b.dataset.go, b.dataset.w); if (b.dataset.i == null) return; g.equip(this.tab, +b.dataset.i); this.drawPanel(); };
    this.n.items.addEventListener('input', e => { const k = e.target.dataset.v; if (k) g.setVol(k, +e.target.value); });
    this.n.detail.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'hat') g.setHat(!g.hat); if (b.id === 'forge') g.forge(this.tab === 'w' ? g.weapon : g.armor); if (b.id === 'pin') g.toggleParty(g.char.id); this.drawPanel(); };
    this.mapBg = document.createElement('canvas'); this.mapBg.width = this.mapBg.height = 400;
  }
  setMap(W, a) { const c = this.mapBg.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 400, 400); if (W.minimap) return W.minimap(c); c.fillStyle = '#4b3a30'; c.fillRect(0, 0, 400, 400);
    c.strokeStyle = '#a88a6c'; c.lineWidth = 9; c.beginPath(); for (let z = 95; z > -30; z -= 2) c.lineTo(200 + pathX(z) * 2, 200 + z * 2); c.stroke(); c.fillStyle = '#8f8088'; c.beginPath(); c.arc(200, 200, ARENA * 2, 0, 7); c.fill(); c.strokeStyle = '#e0b96a'; c.lineWidth = 3; c.strokeRect(200 + pathX(23) * 2 - 10, 244, 20, 4); }
  goal(a, b = '') { this.n.qg.textContent = a; this.n.qn.textContent = b; this.n.qg.parentElement.classList.toggle('none', !a); }
  chapter(c) { this.n.qh.textContent = `${c.no ? c.no + ' ' : ''}${c.name}`; }
  hint(s) { const h = this.n.hint; h.textContent = s; h.classList.add('on'); clearTimeout(this.ht); this.ht = setTimeout(() => h.classList.remove('on'), 6500); }
card(a, b, c = '', t = 3, art = '') { const e = this.n.card, [m, p, d] = e.children; m.textContent = a; p.innerHTML = art; d.children[0].textContent = b; d.children[1].textContent = c; e.classList.remove('on'); void e.offsetWidth; e.style.animationDuration = t + 's'; e.classList.add('on'); }
  sub(a, b, t = 4) { const e = this.n.subt; e.innerHTML = '<b></b><span></span>'; e.children[0].textContent = a || ''; e.children[1].textContent = b; e.classList.add('on'); clearTimeout(this.st2); this.st2 = setTimeout(() => e.classList.remove('on'), t * 1000); }
  stat() { const n = this.n; n.lv.textContent = `경지 ${S.lv}단`; n.xp.style.transform = `scaleX(${S.lv >= MAXLV ? 1 : Math.min(1, S.exp / need(S.lv))})`; n.bPill.querySelector('u').textContent = S.pills; }
  text(p, s, cls) { const d = document.createElement('div'); d.className = 'dmg ' + (cls || ''); if (cls === 'brk') d.dataset.b = 1; d.textContent = s; this.n.float.append(d); (this.txt ||= []).push({ d, p: p.clone(), t: 0, w: (String(s).length * (/[가-힣]/.test(s) ? 38 : cls ? 25 : 17) + 14) / 2, h: cls ? 32 : 18 }); }
  // 글자가 놓이면 안 되는 판들(안내, 카드, 얼굴 칸, 작은 지도)과 적 이름표
  walls() { if ((this.wt = (this.wt || 0) - 1) < 0) { this.wt = 8; this.wl = [['hint', 1], ['card', 1], ['combo', 1], ['party', 0], ['map', 0], ['boss', 0], ['qg', 0], ['qn', 0], ['qh', 0], ['cname', 0], ['hpT', 0], ['hpL', 0], ['lv', 0]].map(([k, on]) => { const e = this.n[k]; return e.hidden || (on && !e.classList.contains('on')) ? null : e.getBoundingClientRect(); }).filter(r => r?.width).map(r => [(r.left + r.right) / 2, (r.top + r.bottom) / 2, r.width / 2, r.height / 2]); } return this.wl; }
  seat(o, q, w) { // 비어 있는 가장 가까운 자리를 찾는다
    const nw = this.walls().length, all = [...this.walls(), ...this.txt.filter(x => x !== o && x.at && x.t < .75).map(x => [x.at[0], x.at[1] - x.t * 50, x.w, x.h]), ...[...this.bars.values()].filter(b => b.q).map(b => [b.q[0], b.q[1] - 14, 46, 16])];
    let best = null, bs = 1e9; for (const dy of [0, -36, -72, -108, 36, 72, 108, 144, 180, 216]) for (const dx of [0, 50, -50, 100, -100, 150, -150]) { const x = Math.min(w - o.w - 8, Math.max(o.w + 8, q[0] + dx)), y = Math.max(o.h + 58, q[1] - 30 + dy); let c = Math.abs(dx) + Math.abs(dy) * 1.2; for (const [n, [X, Y, W, H]] of all.entries()) { const a = W + o.w - Math.abs(x - X), b = H + o.h + 20 - Math.abs(y - 20 - Y); // 떠오를 길까지 비었는지 본다
      if (a > 0 && b > 0) c += (n < nw ? 3 : 1) * (400 + Math.min(a, b) * 20); } if (c < bs) { bs = c; best = [x, y]; } } o.at = best; }
  toast(s, t = 2.2) { this.n.toast.textContent = s; this.n.toast.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.n.toast.classList.remove('on'), t * 1000); }
  skill(a, b) { const s = this.n.skillname; s.children[0].textContent = a; s.children[1].textContent = b; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
  hurt() { this.n.vig.animate([{ opacity: .8 }, { opacity: 0 }], 450); }
  setCombo(n) { const c = this.n.combo; c.children[0].textContent = n; c.classList.toggle('on', n > 1); }
  gear() { const g = this.g; this.n.cname.firstChild.textContent = g.char.name + ' '; this.n.cname.lastChild.textContent = g.char.title; this.n.party.innerHTML = g.party.map((c, i) => `<button data-i="${i}" class="${c === g.char ? 'on' : ''}" aria-label="${josa(c.name, '으로', '로')} 교대"><kbd>${i + 1}</kbd><b>${c.name}</b><span>${pic(c.id)}<i><u></u></i></span></button>`).join(''); this.pb = [...this.n.party.children].map((b, i) => [b, b.querySelector('u'), g.party[i].id]); this.stat(); const seal = (b, t) => { const e = b.querySelector('span'); e.textContent = t; b.dataset.n = t.length; }; seal(this.n.bE, g.char.e); seal(this.n.bQ, g.char.q[0]); document.documentElement.style.setProperty('--el', hex(g.weapon.mid)); }
  drawPanel() {
    const g = this.g, T = this.tab, w = T === 'w', P = T === 'c', it = this.n.items, dt = this.n.detail; document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === T); b.setAttribute('aria-pressed', b.dataset.t === T); });
    $('set').hidden = T !== 's'; it.className = { c: 'folk', w: 'gear', a: 'gear', m: 'road', s: 'sound' }[T]; if (T === 'm') return this.drawMap(); if (T === 's') return this.drawSet();
    const c = g.char, cur = P ? c : w ? g.weapon : g.armor, s = g.stats, o = g.prevStats || s, pc = v => Math.round(v * 100) + '%', row = (n, a, b, f = x => x) => `<dt>${n}</dt><dd>${f(a)}${Math.abs(a - b) > .001 ? ` <span class="${a > b ? 'up' : 'dn'}">${a > b ? '+' : '−'}${f(Math.abs(a - b))}</span>` : ''}</dd>`;
    const A = { atk: row('공격력', s.atk, o.atk), hp: row('생명력', s.hp, o.hp), def: row('방어력', s.def, o.def), cr: row('치명타 확률', s.cr, o.cr, pc), cd: row('치명타 피해', s.cd, o.cd, pc), sp: row('이동 속도', s.speed, o.speed, pc) }, table = `<dl class="${P ? '' : 'big'}">${(P ? ['atk', 'hp', 'def', 'cr', 'cd', 'sp'] : w ? ['atk', 'cr', 'cd'] : ['hp', 'def', 'sp']).map(k => A[k]).join('')}</dl>`;
    if (P) {
      const left = CHARS.length - S.own.length; it.innerHTML = CHARS.map((x, i) => S.own.includes(x.id) ? `<button data-i="${i}" class="${x === c ? 'on' : ''}">${pic(x.id)}<b>${x.name}</b>${S.party.includes(x.id) ? `<em>${S.party.indexOf(x.id) + 1}</em>` : ''}</button>` : '').join('') + (left ? `<p>이야기를 따라가면 ${NUM[left]} 명을 더 만납니다.</p>` : '');
      const inP = S.party.includes(c.id), full = S.party.length > 3 && !inP; dt.innerHTML = `<h3>${c.name} <small>${c.title}</small></h3><p>${c.desc}</p><p class="arts"><i class="mini">${c.e}</i><i class="mini q">${c.q[0]}</i></p><button id="pin" class="act${inP ? ' plain' : ''}" ${full || (inP && S.party.length < 2) ? 'disabled' : ''}>${full ? '일행이 네 명이라 더 데려갈 수 없습니다' : inP ? '일행에서 빼기' : '일행으로 데려가기'}</button>${table}`; return;
    }
    const L = w ? c.weapons : c.armors; it.innerHTML = L.map((x, i) => { const ok = owned(c, T, i), u = upOf(x); return `<button data-i="${i}" class="${x === cur ? 'on' : ''}${ok ? '' : ' no'}" ${ok ? '' : 'disabled'}>${pic(`${c.id}.${T}${i}`)}<span><b>${x.name}${u ? ` <u>${u}번 벼림</u>` : ''}</b><small>${x.passive}</small></span></button>`; }).join('');
    const u = upOf(cur), cost = upCost(cur), poor = S.ore < cost;
    dt.innerHTML = `<p>${cur.desc}</p><button id="forge" class="act" ${u >= MAXUP || poor ? 'disabled' : ''}>${u >= MAXUP ? '더 벼릴 수 없습니다' : poor ? `벼리려면 현철이 ${cost - S.ore}개 더 필요합니다` : `현철 ${cost}개로 벼리기`}</button><p class="ore">가진 현철 ${S.ore}개${L.some((x, i) => !owned(c, T, i)) ? '. 흐린 것은 길가의 보물 상자에 있습니다.' : ''}</p>${c.hat && !w ? `<button id="hat" class="act plain">${g.hat ? '삿갓 벗기' : '삿갓 쓰기'}</button>` : ''}${table}`;
  }
  drawMap() {
    const best = S.free ? 5 : Math.min(5, Math.max(S.best, S.ch)), rest = 5 - best; this.n.items.innerHTML = CHAPTERS.slice(0, best + 1).map((c, i) => { const now = !S.free && i === S.ch, a = AREAS?.[c.area] || { name: c.area }; return `<section class="${now ? 'on' : ''}">${pic('area.' + c.area)}<h4>${a.name}</h4><p>${c.no} ${c.name}</p><div><button data-go="${i}">${S.free ? '이곳으로 가기' : now ? '이야기로 돌아가기' : '이야기 다시 보기'}</button>${S.free || i < Math.max(S.best, S.ch) ? `<button data-go="${i}" data-w="trial">흑무 비경</button>` : ''}</div></section>`; }).join('') + (rest ? `<p class="rest">이 길 끝에 ${NUM[rest]} 곳이 더 있습니다.</p>` : '');
    this.n.detail.innerHTML = best || S.free ? `<p>흑무 비경에서는 층마다 적이 몰려옵니다. 다섯 층마다 우두머리가 나오고, 한 층을 넘기면 현철을 얻습니다.${S.trial ? ` 지금까지 ${S.trial}층까지 올랐습니다.` : ''}</p>` : '';
  }
  drawSet() {
    const v = k => +(({ vol: this.g.aud.vol, music: this.g.aud.music })[k]); this.n.items.innerHTML = `<label>전체 소리<input type="range" min="0" max="1" step=".05" data-v="vol" value="${v('vol')}"></label><label>배경 음악<input type="range" min="0" max="1" step=".05" data-v="music" value="${v('music')}"></label>`; this.n.detail.innerHTML = '';
  }
  project(p, cam, w, h) { const v = p.clone().project(cam); return v.z > 1 ? null : [(v.x * .5 + .5) * w, (-v.y * .5 + .5) * h]; }
  update(dt, cam, w, h) {
    const g = this.g, H = g.hero, n = this.n, sx = (e, v) => e.style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`;
    sx(n.hp, H.hp / g.stats.hp); sx(n.hpL, H.hp / g.stats.hp); n.hpT.textContent = Math.max(0, Math.ceil(H.hp)); sx(n.st, H.stam / 100);
    const cd = (b, t, T) => { const e = b.querySelector('em'); e.style.setProperty('--p', t > 0 ? t / T * 100 + '%' : '0%'); e.textContent = t > 0 ? t.toFixed(1) : ''; b.classList.toggle('cd', t > 0); }; cd(n.bE, H.cdE, 6); cd(n.bQ, H.cdQ, 12); n.bQ.style.setProperty('--e', H.energy + '%'); n.bQ.classList.toggle('full', H.energy >= 100 && H.cdQ <= 0);
    this.txt = (this.txt || []).filter(o => { o.t += dt; if (o.t > .95) { o.d.remove(); return false; } const q = this.project(o.p, cam, w, h), s = 1.2 - .2 * Math.min(1, o.t * 9); if (q && !o.at) this.seat(o, q, w); if (q) { q[0] = o.at[0]; q[1] = Math.max(o.h + 8, o.at[1]); } o.d.style.transform = q ? `translate(${q[0]}px,${q[1] - o.t * 50}px) translate(-50%,-50%) scale(${s})` : 'scale(0)'; o.d.style.opacity = o.t > .6 ? 1 - (o.t - .6) / .35 : 1; return true; });
    let boss = null;
    for (const e of g.enemies) {
      if (e.elite) { if (!e.dead && (e.state !== 'idle' || g.dir?.st.boss === e)) boss = e; continue; } let b = this.bars.get(e); if (!b) { b = document.createElement('div'); b.className = 'eb'; b.innerHTML = '<span></span><u><i></i></u>'; b.firstChild.textContent = e.name; n.float.append(b); this.bars.set(e, b); }
      const d = e.pos.distanceTo(H.pos), q = !e.dead && !e.hidden && !g.stage && d < 18 && this.project(e.pos.clone().setY(e.pos.y + (e.barY || 2.15)), cam, w, h); b.q = q && q[0] > 44 && q[0] < w - 44 && !this.walls().some(r => Math.abs(q[0] - r[0]) < r[2] + 44 && Math.abs(q[1] - 14 - r[1]) < r[3] + 14) ? q : null; b.style.display = b.q ? '' : 'none'; if (b.q) { b.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; sx(b.querySelector('i'), e.hp / e.maxHp); }
    }
    for (const [e, b] of this.bars) if (!g.enemies.includes(e)) { b.remove(); this.bars.delete(e); }
    n.boss.hidden = !boss || g.stage; if (boss) { sx(n.bh, boss.hp / boss.maxHp); sx(n.bp, boss.broken > 0 ? 1 : boss.poise / boss.maxPoise); n.bp.classList.toggle('br', boss.broken > 0); if (n.bname.textContent !== boss.name) n.bname.textContent = boss.name; }
    if (this.pb) for (const [b, u, id] of this.pb) { const v = Math.max(0, g.life(id)); u.style.transform = `scaleX(${v})`; b.classList.toggle('ko', v <= 0); b.classList.toggle('rdy', g.charge(id) >= 100); }
    const go = g.dir?.st.goal, gp = go && !g.stage && this.project({ clone: () => this.gv.set(go.x, 0, go.z).setY(g.ground(go.x, go.z) + 2.6) }, cam, w, h); n.way.hidden = !go || g.stage; if (go && !g.stage) { const ds = Math.hypot(go.x - H.pos.x, go.z - H.pos.z), m = 46, q = gp || [w / 2, h - 90], x = Math.min(w - m, Math.max(m, gp ? q[0] : q[0] < w / 2 ? m : w - m)), y = Math.min(h - 150, Math.max(96, q[1])); n.way.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; n.way.lastChild.textContent = Math.round(ds) + 'm'; n.way.style.opacity = ds < 5 ? 0 : 1; }
    const near = !g.stage && g.dir?.near?.(); n.bAct.hidden = !near;
    const q = g.lock && this.project(g.lock.pos.clone().setY(g.lock.pos.y + 1.15), cam, w, h); n.cross.style.opacity = q ? 1 : 0; if (q) n.cross.style.transform = `translate(${q[0] - 15}px,${q[1] - 15}px)`;
    if ((this.mt = (this.mt || 0) - dt) < 0) { this.mt = .06; const c = n.map.getContext('2d'); c.save(); c.clearRect(0, 0, 300, 300); c.beginPath(); c.arc(150, 150, 149, 0, 7); c.clip(); c.fillStyle = '#4b3a30'; c.fillRect(0, 0, 300, 300); c.translate(150, 150); c.rotate(g.camYaw + Math.PI); c.scale(1.7, 1.7); c.save(); c.translate(-H.pos.x * 2, -H.pos.z * 2); c.drawImage(this.mapBg, -200, -200); for (const e of g.enemies) if (!e.dead) { c.fillStyle = e.elite ? '#ff9b3a' : '#ff5140'; c.beginPath(); c.arc(e.pos.x * 2, e.pos.z * 2, e.elite ? 5.5 : 3.6, 0, 7); c.fill(); } { const t = g.dir?.st.goal; if (t) { const dx = t.x - H.pos.x, dz = t.z - H.pos.z, d = Math.hypot(dx, dz), k = Math.min(1, 40 / (d || 1)); c.fillStyle = '#ffd36a'; c.beginPath(); c.arc((H.pos.x + dx * k) * 2, (H.pos.z + dz * k) * 2, 5, 0, 7); c.fill(); } for (const t of g.dir?.things || []) if (t.kind === 'chest' && !t.open) { c.fillStyle = '#e8b45a'; c.fillRect(t.x * 2 - 3, t.z * 2 - 3, 6, 6); } } c.restore(); c.rotate(-H.yaw + Math.PI); c.fillStyle = '#fff'; c.strokeStyle = '#2a1a1c'; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  }
}
