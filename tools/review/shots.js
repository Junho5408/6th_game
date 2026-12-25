// 디자인 검수용 고정 촬영: 매번 같은 구도로 찍어 레퍼런스와 비교한다
// 쓰는 법: (저장소에서 python3 -m http.server 8123 을 켠 뒤) node tools/review/shots.js <캐릭터> <저장 폴더>
const { chromium } = require('playwright'); const fs = require('fs'); const [, , CH = 'hongyeon', OUT = 'shots', ONLY = ''] = process.argv;
// at: 바라볼 뼈, d: 거리, a: 정면에서 돈 각도, up: 카메라 높이 차, dy: 시선 높이 차, act: 찍기 전 동작
const V = [
  ['face_front', { at: 'head', dy: .07, d: 1.0, a: 0 }], ['face_quarter', { at: 'head', dy: .07, d: 1.0, a: .7 }], ['face_quarter_r', { at: 'head', dy: .07, d: 1.0, a: -.7 }], ['face_side', { at: 'head', dy: .07, d: 1.0, a: 1.45 }],
  ...[-.9, .2, 1.2, -1.7].map((a, i) => ['hand_grip' + i, { at: 'Middle0R', d: .42, a }]), ...[.4, 1.6, -.8].map((a, i) => ['hand_rest' + i, { at: 'Middle0L', d: .42, a }]),
  ['bust', { at: 'upper', dy: .12, d: 1.9, a: .35 }], ['sip', { at: 'head', dy: .03, d: 1.15, a: .45, wait: 120 }], ['full_front', { y: .88, d: 3.9, a: .15 }], ['full_back', { y: .88, d: 3.9, a: 2.8 }],
  ['run', { y: .88, d: 3.9, a: .7, run: 40 }], ['attack', { y: .95, d: 3.9, a: .4, key: 'atk', t: 14 }], ['attack2', { y: .95, d: 3.9, a: -.6, key: 'atk', t: 22 }], ['attack_close', { y: 1.25, d: 1.9, a: .4, key: 'atk', t: 14 }], ['skill', { y: 1.7, d: 5.6, a: .4, key: 'q', t: 50 }], ['skill2', { y: 1.1, d: 4.6, a: 1.8, key: 'q', t: 95 }], ['bare_face0', { at: 'head', dy: .05, d: .75, a: 0, bare: 1 }], ['bare_face1', { at: 'head', dy: .05, d: .75, a: .75, bare: 1 }], ['bare_face2', { at: 'head', dy: .05, d: .75, a: 1.5, bare: 1 }],
].filter(v => !ONLY || v[0].startsWith(ONLY));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 760, height: 860 } }); p.on('pageerror', e => console.log('오류', e.message));
  await p.addInitScript(c => localStorage.setItem('ug.c', c), CH); await p.goto(process.env.URL || 'http://localhost:8123/'); await p.waitForFunction(() => window.game && game.draw && !document.getElementById('go').disabled, { timeout: 80000 });
  await p.evaluate(dbg => { game.manual = true; if (dbg) window.dbg = new Function(dbg); document.getElementById('free').click(); document.getElementById('title').hidden = true; document.getElementById('hud').style.display = 'none'; game.enemies.forEach(e => e.pos.set(50, 0, 50)); }, process.env.DBG || '');
  await p.waitForFunction(() => !game.busy && game.enemies.length > 4, undefined, { timeout: 60000, polling: 200 }); await p.evaluate(() => { game.dir.clearFoes(); document.getElementById('cover').hidden = true; });
  for (const [name, o] of V) {
    await p.evaluate(o => {
      const h = game.hero, T = n => { for (let i = 0; i < n; i++) { h.inv = 9; game.tick(1 / 60); } }; h.clip = null; h.pos.set(0, .4, 6); h.yaw = .5; h.vel.set(0, 0, 0); for (const k in game.K) game.K[k] = 0; if (game.model.ik) game.model.ik.t = 0; T(70 + (o.wait || 0));
      if (o.run) { game.K.KeyW = 1; game.camYaw = .5; T(o.run); } if (o.key) { game.press(o.key); T(o.t); } if (!o.key && game.model.hemU?.lid) game.model.hemU.lid.value = 0;
      game.model.scene.traverse(m => { if (m.isMesh && (m.material === game.model.M.hair || m.userData.outline && m.parent.material === game.model.M.hair)) m.visible = !o.bare; }); if (window.dbg) window.dbg(); const c = game.cam, q = h.yaw + o.a, C = h.pos.clone(); if (o.at) game.model.J[o.at].getWorldPosition(C); else C.y += o.y; C.y += o.dy || 0; c.fov = 28; c.position.set(C.x + Math.sin(q) * o.d * 1.35, C.y + (o.up || .02), C.z + Math.cos(q) * o.d * 1.35); c.lookAt(C); c.updateProjectionMatrix(); game.draw();
    }, o); await p.screenshot({ path: `${OUT}/${name}.png` });
  } await b.close(); console.log(V.length + '장', OUT);
})().catch(e => { console.log('실패', e.message.slice(0, 300)); process.exit(1); });
