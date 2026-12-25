// 봇짐과 교대 칸에 쓰는 그림을 게임 속 모델로 찍는다: node tools/icons/shoot.js [저장 폴더] [인물...]  (URL 환경 변수로 주소)
// 뒤에 python3 tools/icons/pack.py <저장 폴더> 로 art/ 에 webp로 넣는다
const { chromium } = require('playwright'), dir = process.argv[2] || 'icons_raw', only = process.argv.slice(3); require('fs').mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 480, height: 480 } }); p.setDefaultTimeout(150000); p.on('pageerror', e => console.log('PE', e.message));
  await p.goto(process.env.URL || 'http://localhost:8123/'); await p.waitForFunction(() => window.game && !document.getElementById('go').disabled);
  await p.evaluate(y => { if (y) window.YAW = +y; }, process.env.YAW); await p.evaluate(() => { game.manual = true; document.getElementById('free').click(); }); await p.waitForFunction(() => !game.busy && game.enemies.length > 4, undefined, { polling: 200 });
  const list = await p.evaluate(async () => {
    game.dir.clearFoes(); document.querySelector('#glow button').click(); document.body.querySelectorAll('body>*:not(#c)').forEach(e => e.style.display = 'none'); const T = await import('three'); window.T3 = T; game.scene.background = new T.Color('#d9ceb8');
    // 찍을 것만 5번 층에 두고 그 층만 그린다
    window.only = (roots, skip = []) => { game.scene.traverse(o => { o.layers.disable(5); if (o.isLight) o.layers.enable(5); }); roots.forEach(r => r.traverse(o => { if (!skip.some(s => { for (let q = o; q; q = q.parent) if (q === s) return true; })) o.layers.enable(5); })); game.cam.layers.set(5); };
    window.snap = (pos, look, fov, up) => { const c = game.cam; game.shot = { p: pos, l: look, v: null, fov }; c.up.copy(up || new T.Vector3(0, 1, 0)); game.tick(1 / 600); game.draw(); game.shot = null; c.up.set(0, 1, 0); };
    return (await import('./src/data.js')).CHARS.map(c => [c.id, c.weapons.length, c.armors.length]);
  });
  const shot = n => p.screenshot({ path: `${dir}/${n}.png` });
  for (const [id, nw, na] of list) {
    if (only.length && !only.includes(id)) continue; await p.evaluate(id => game.setChar(id), id);
    const rest = () => p.evaluate(() => { const h = game.hero; h.clip = null; if ('idleT' in game.model) game.model.idleT = 0; h.pos.set(0, .42, 6); h.yaw = window.YAW ?? 3.6; h.vel.set(0, 0, 0); for (let i = 0; i < 70; i++) { h.inv = 9; game.tick(1 / 60); } });
    await p.evaluate(() => { game.equip('w', 0); game.equip('a', 0); }); await rest();
    const body = (y, d, a, fov) => p.evaluate(([y, d, a, fov]) => { const m = game.model, h = game.hero, J = m.J.head.getWorldPosition(h.pos.clone()), q = h.yaw + a, l = J.clone(); l.y += y; only([m.scene], [m.sword, m.left].filter(Boolean)); snap(l.clone().add(h.pos.clone().set(Math.sin(q) * d, d * .02, Math.cos(q) * d)), l, fov); }, [y, d, a, fov]);
    await body(.045, 1.25, .38, 20); await shot(id);
    for (let i = 0; i < na; i++) { await p.evaluate(i => game.equip('a', i), i); await rest(); await body(-.62, 2.3, .3, 25); await shot(`${id}.a${i}`); }
    for (let i = 0; i < nw; i++) {
      await p.evaluate(i => game.equip('w', i), i); await rest();
      await p.evaluate(() => {
        const T = T3, m = game.model, V = T.Vector3, roots = [m.sword, m.left].filter(Boolean); m.setArmed?.(true); m.sword.visible = true; let g = m.sword; g.updateWorldMatrix(true, true); const inv = g.matrixWorld.clone().invert(), box = new T.Box3(), t = new T.Box3(); let n = 0;
        g.traverse(o => { if (!o.geometry || !o.visible) return; o.geometry.computeBoundingBox(); t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (t.max.distanceTo(t.min) < 3) { box.union(t); n++; } });
        if (!n) { // 권갑: 두 손을 앞에서
          const a = m.J.wrR.getWorldPosition(new V()), q = game.hero.yaw - .3; only([m.scene]); a.y -= .02; return snap(a.clone().add(new V(Math.sin(q) * .9, .1, Math.cos(q) * .9)), a, 24);
        }
        const s = box.getSize(new V()), ax = ['x', 'y', 'z'].sort((a, b) => s[b] - s[a]), dirW = k => { const v = new V(); v[k] = 1; return v.transformDirection(g.matrixWorld); }, c = box.getCenter(new V()).applyMatrix4(g.matrixWorld), _ = game.char.id === 'jeokbi' && ax.splice(1, 2, ax[2], ax[1]), L = dirW(ax[0]), P = dirW(ax[1]), N = dirW(ax[2]); only(roots);
        const wide = s[ax[1]] > s[ax[0]] * .5, up = wide ? L : L.clone().add(P).normalize(), len = Math.max(s[ax[0]], .2); snap(c.clone().addScaledVector(N, len * 3), c, 2 * Math.atan(len * (wide || game.char.id === 'hongyeon' ? .66 : .42) / (len * 3)) * 57.3, up);
      }); await shot(`${id}.w${i}`);
    }
    console.log(id);
  }
  if (!only.length || only.includes('area')) for (const [id, at, yaw] of [['danpung'], ['cheongjuk'], ['seolsan'], ['jeoksa'], ['yeonhwa'], ['heukcheon']]) { // 지도에 붙일 지역 풍경
    await p.evaluate(async id => { await game.dir.free(id); game.dir.clearFoes(); game.scene.traverse(o => o.isLight && o.layers.enable(0)); game.cam.layers.set(0); const h = game.hero; for (let i = 0; i < 20; i++) game.tick(1 / 30); const q = h.yaw, V = h.pos.clone(), l = V.clone(); l.x += Math.sin(q) * 30; l.z += Math.cos(q) * 30; l.y += 5; V.x += Math.sin(q) * 3; V.z += Math.cos(q) * 3; V.y += 4.2; game.shot = { p: V, l, v: null, fov: 46 }; game.tick(1 / 600); game.draw(); game.shot = null; }, id); await shot('area.' + id); console.log(id);
  }
  await b.close();
})().catch(e => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
