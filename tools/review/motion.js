// 동작을 연속 컷으로 찍는다. 쓰는 법: node tools/review/motion.js <캐릭터> <저장 폴더> [동작...]
const { chromium } = require('playwright'); const fs = require('fs'); const [, , CH = 'hongyeon', OUT = 'shots', ...WANT] = process.argv;
const M = { // 누를 키들 [[시각(프레임), 키]], 찍을 시각들, 카메라 각도
  combo: { foe: 2.2, press: [[0, 'atk'], [18, 'atk'], [36, 'atk'], [62, 'atk'], [96, 'atk']], at: [4, 8, 14, 22, 28, 34, 42, 50, 56, 68, 76, 88, 100, 112, 118, 130], a: .6, y: 1.05, d: 4.4 },
  one: { foe: 1.9, press: [[0, 'atk']], at: [2, 5, 8, 15, 21, 30, 42, 54], a: 1.15, y: 1, d: 3.6 },
  skill: { press: [[0, 'e']], at: [6, 16, 22, 27, 34, 42, 54, 66], a: 2.3, y: 1.15, d: 5.2 },
  skillf: { foe: 3.4, press: [[0, 'e']], at: [6, 16, 22, 27, 34, 42, 54, 66], a: -.75, y: 1.05, d: 3.8 },
  burst: { press: [[0, 'q']], at: [10, 26, 45, 66, 88, 97, 108, 124, 145, 165, 172, 185], a: 2.55, y: 1.5, d: 6.6 },
  cine: { cine: 1, press: [[0, 'q']], at: [8, 26, 45, 66, 80, 90, 97, 104, 112, 126, 145, 160, 170, 190] },
  run: { run: 1, press: [], at: [40, 44, 48, 52, 56, 60, 64, 68], a: .9, y: .95, d: 3.6 },
  sprint: { run: 2, press: [], at: [60, 64, 68, 72, 76, 80, 84, 88], a: .9, y: .95, d: 3.6 },
  idle: { press: [], at: [0, 60, 130, 190, 250, 300, 350, 420], a: .35, y: .95, d: 3.6 },
  after: { press: [[0, 'atk']], at: [70, 110, 150, 200], a: .4, y: .95, d: 3.6 },
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +process.env.W || 480, height: +process.env.H || 540 } }); p.on('pageerror', e => console.log('오류', e.message));
  await p.addInitScript(c => localStorage.setItem('ug.c', c), CH); await p.goto(process.env.URL || 'http://localhost:8123/'); await p.waitForFunction(() => window.game && game.draw && !document.getElementById('go').disabled, { timeout: 80000 });
  await p.evaluate(() => { game.manual = true; document.getElementById('go').click(); document.getElementById('title').hidden = true; document.getElementById('hud').style.display = 'none'; game.enemies.forEach(e => e.pos.set(50, 0, 50)); });
  for (const n of WANT.length ? WANT : Object.keys(M)) { const o = M[n]; let f = 0;
    await p.evaluate(o => { const h = game.hero; h.clip = null; h.pos.set(0, .4, 6); h.yaw = .5; h.vel.set(0, 0, 0); for (const k in game.K) game.K[k] = 0; h.cdE = h.cdQ = 0; h.energy = 100; for (let i = 0; i < 80; i++) { h.inv = 9; game.tick(1 / 60); } if (o.foe) game.enemies[0].pos.set(Math.sin(.5) * o.foe, .4, 6 + Math.cos(.5) * o.foe); if (game.model.ik) game.model.ik.t = 0; if (o.run || o.cine) game.camYaw = .5; if (o.run) { game.K.KeyW = 1; game.camYaw = .5; if (o.run > 1) game.K.ShiftLeft = 1; } }, o);
    for (const [i, t] of o.at.entries()) {
      await p.evaluate(({ o, f, t }) => { const h = game.hero; for (; f < t; f++) { for (const [q, k] of o.press) if (q === f) game.press(k); h.inv = 9; game.tick(1 / 60); }
        if (o.cine) return game.draw(); const c = game.cam, q = .5 + o.a, C = h.pos.clone(); C.y = o.y + (o.run ? h.pos.y - .0 : 0) ; if (!o.run) C.y += .0; c.fov = 28; c.position.set(C.x + Math.sin(q) * o.d * 1.35, C.y + .1, C.z + Math.cos(q) * o.d * 1.35); c.lookAt(C); c.updateProjectionMatrix(); game.draw(); }, { o, f, t }); f = t;
      await p.screenshot({ path: `${OUT}/${n}_${String(i).padStart(2, '0')}_${t}f.png` });
    } }
  await b.close();
})().catch(e => { console.log('실패', e.message.slice(0, 300)); process.exit(1); });
