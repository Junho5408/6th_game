import { WEAPONS, ARMORS, computeStats } from './data.js';
import { ARENA, pathX } from './world.js';
const $ = id => document.getElementById(id), hex = c => '#' + c.toString(16).padStart(6, '0');
const swordSvg = w => `<svg viewBox="0 0 64 64" style="stroke:none"><path d="M57 5 52 17 25 43 21 39 47 12z" fill="${hex(w.blade)}"/><path d="M57 5 25 43 21 39z" fill="${hex(w.mid)}" opacity=".55"/><path d="M15 36 28 49" stroke="#e0b96a" stroke-width="5" stroke-linecap="round"/><path d="M20 44 9 55" stroke="#2b2233" stroke-width="5" stroke-linecap="round"/><circle cx="8" cy="56" r="3.500" fill="#e0b96a"/></svg>`;
const robeSvg = a => `<svg viewBox="0 0 64 64" style="stroke:none"><path d="M24 6h16l16 14-7 14-6-5 4 29H17l4-29-6 5-7-14z" fill="${hex(a.robe)}"/><path d="M17 58l1.500-9h27L47 58z" fill="${hex(a.hem)}"/><path d="M25 6 36 28M39 6 29 26" stroke="${hex(a.inner)}" stroke-width="4"/><path d="M22 31h20v6H22z" fill="${hex(a.sash)}"/>${a.plate ? `<path d="M10 20 23 7l4 7-13 13zM54 20 41 7l-4 7 13 13z" fill="${hex(a.trim)}"/>` : ''}</svg>`;
export class UI {
  constructor(g) {
    this.g = g; this.tab = 'w'; this.bars = new Map(); this.n = {}; for (const i of ['hp', 'hpL', 'hpT', 'st', 'gear', 'kc', 'bc', 'boss', 'bh', 'combo', 'float', 'cross', 'bE', 'bQ', 'bDash', 'toast', 'vig', 'skillname', 'panel', 'items', 'detail', 'map', 'hud']) this.n[i] = $(i);
    document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; this.drawPanel(); });
    this.n.items.onclick = e => { const b = e.target.closest('button'); if (b) { g.equip(this.tab, +b.dataset.i); this.drawPanel(); } };
    const m = this.mapBg = document.createElement('canvas'); m.width = m.height = 400; const c = m.getContext('2d'); c.fillStyle = '#4b3a30'; c.fillRect(0, 0, 400, 400);
    c.strokeStyle = '#a88a6c'; c.lineWidth = 9; c.beginPath(); for (let z = 95; z > -30; z -= 2) c.lineTo(200 + pathX(z) * 2, 200 + z * 2); c.stroke(); c.fillStyle = '#8f8088'; c.beginPath(); c.arc(200, 200, ARENA * 2, 0, 7); c.fill();
    c.strokeStyle = '#e0b96a'; c.lineWidth = 3; c.strokeRect(200 + pathX(23) * 2 - 10, 244, 20, 4); c.strokeRect(234, 150, 16, 16);
  }
  trees(cs) { const c = this.mapBg.getContext('2d'); for (const t of cs) { c.fillStyle = t.r > .3 ? '#8e4527' : '#76803c'; c.beginPath(); c.arc(200 + t.x * 2, 200 + t.z * 2, 3.4, 0, 7); c.fill(); } }
  text(p, s, cls) { const d = document.createElement('div'); d.className = 'dmg ' + (cls || ''); d.textContent = s; this.n.float.append(d); (this.txt ||= []).push({ d, p: p.clone(), t: 0, dx: (Math.random() - .5) * 60 }); }
  toast(s, t = 2.2) { this.n.toast.textContent = s; this.n.toast.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.n.toast.classList.remove('on'), t * 1000); }
  skill(a, b) { const s = this.n.skillname; s.children[0].textContent = a; s.children[1].textContent = b; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
  hurt() { this.n.vig.animate([{ opacity: .8 }, { opacity: 0 }], 450); }
  setCombo(n) { const c = this.n.combo; c.children[0].textContent = n; c.classList.toggle('on', n > 1); }
  gear() { const g = this.g; this.n.gear.textContent = `${g.weapon.name} · ${g.armor.name}`; document.documentElement.style.setProperty('--el', hex(g.weapon.mid)); }
  drawPanel() {
    const g = this.g, w = this.tab === 'w', L = w ? WEAPONS : ARMORS, cur = w ? g.weapon : g.armor; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
    this.n.items.innerHTML = L.map((x, i) => `<button data-i="${i}" class="${x === cur ? 'on' : ''}"><div class="pic s${x.stars}">${w ? swordSvg(x) : robeSvg(x)}</div>${x.name}<small>${x.stars}성</small></button>`).join('');
    const s = g.stats, o = g.prevStats || s, pc = v => Math.round(v * 100) + '%', row = (n, a, b, f = x => x) => `<tr><td>${n}</td><td>${f(a)}${Math.abs(a - b) > .001 ? ` <span class="${a > b ? 'up' : 'dn'}">${a > b ? '+' : '−'}${f(Math.abs(a - b))}</span>` : ''}</td></tr>`;
    this.n.detail.innerHTML = `<h3>${cur.name}<small>${cur.hanja}</small></h3><p>${cur.desc}<br>${cur.passive}</p><table>${row('공격력', s.atk, o.atk)}${row('생명력', s.hp, o.hp)}${row('방어력', s.def, o.def)}${row('치명타 확률', s.cr, o.cr, pc)}${row('치명타 피해', s.cd, o.cd, pc)}${row('이동 속도', s.speed, o.speed, pc)}</table>`;
  }
  project(p, cam, w, h) { const v = p.clone().project(cam); return v.z > 1 ? null : [(v.x * .5 + .5) * w, (-v.y * .5 + .5) * h]; }
  update(dt, cam, w, h) {
    const g = this.g, H = g.hero, n = this.n, sx = (e, v) => e.style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`;
    sx(n.hp, H.hp / g.stats.hp); sx(n.hpL, H.hp / g.stats.hp); n.hpT.textContent = `${Math.max(0, Math.ceil(H.hp))} / ${g.stats.hp}`; sx(n.st, H.stam / 100);
    const cd = (b, t, T) => { const e = b.querySelector('em'); e.style.setProperty('--p', t > 0 ? t / T * 100 + '%' : '0%'); e.textContent = t > 0 ? t.toFixed(1) : ''; b.classList.toggle('cd', t > 0); }; cd(n.bE, H.cdE, 6); cd(n.bQ, H.cdQ, 12); n.bQ.style.setProperty('--e', H.energy + '%'); n.bQ.classList.toggle('full', H.energy >= 100 && H.cdQ <= 0);
    this.txt = (this.txt || []).filter(o => { o.t += dt; if (o.t > .95) { o.d.remove(); return false; } const q = this.project(o.p, cam, w, h), k = Math.min(1, o.t * 9), s = 1.7 - .7 * k; o.d.style.transform = q ? `translate(${q[0] + o.dx * k}px,${q[1] - 30 - o.t * 50}px) translate(-50%,-50%) scale(${s})` : 'scale(0)'; o.d.style.opacity = o.t > .6 ? 1 - (o.t - .6) / .35 : 1; return true; });
    let boss = null;
    for (const e of g.enemies) {
      if (e.elite) { if (!e.dead && e.state !== 'idle') boss = e; continue; } let b = this.bars.get(e); if (!b) { b = document.createElement('div'); b.className = 'eb'; b.innerHTML = '<span></span><u><i></i></u>'; b.firstChild.textContent = e.name; n.float.append(b); this.bars.set(e, b); }
      const d = e.pos.distanceTo(H.pos), q = !e.dead && d < 18 && this.project(e.pos.clone().setY(e.pos.y + 2.15), cam, w, h); b.style.display = q ? '' : 'none'; if (q) { b.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; sx(b.querySelector('i'), e.hp / e.maxHp); }
    }
    n.boss.hidden = !boss; if (boss) sx(n.bh, boss.hp / boss.maxHp);
    const q = g.lock && this.project(g.lock.pos.clone().setY(g.lock.pos.y + 1.15), cam, w, h); n.cross.style.opacity = q ? 1 : 0; if (q) n.cross.style.transform = `translate(${q[0] - 15}px,${q[1] - 15}px)`;
    if ((this.mt = (this.mt || 0) - dt) < 0) { this.mt = .06; const c = n.map.getContext('2d'); c.save(); c.clearRect(0, 0, 300, 300); c.beginPath(); c.arc(150, 150, 149, 0, 7); c.clip(); c.fillStyle = '#4b3a30'; c.fillRect(0, 0, 300, 300); c.translate(150, 150); c.rotate(g.camYaw + Math.PI); c.scale(1.7, 1.7); c.save(); c.translate(-H.pos.x * 2, -H.pos.z * 2); c.drawImage(this.mapBg, -200, -200); for (const e of g.enemies) if (!e.dead) { c.fillStyle = e.elite ? '#ff9b3a' : '#ff5140'; c.beginPath(); c.arc(e.pos.x * 2, e.pos.z * 2, e.elite ? 5.5 : 3.6, 0, 7); c.fill(); } c.restore(); c.rotate(-H.yaw + Math.PI); c.fillStyle = '#fff'; c.strokeStyle = '#2a1a1c'; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  }
}
