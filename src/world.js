// 지역 묶음: 여섯 지역의 정보표와, 지금 지은 지역을 가리키는 공용 값
import * as THREE from 'three';
import { SIZE, SUN, sunView, colliders, now, wipe } from './areas/common.js';
import danpung, { pathX as path1, groundAt as ground1 } from './areas/danpung.js';
import cheongjuk from './areas/cheongjuk.js';
import seolsan from './areas/seolsan.js';
import jeoksa from './areas/jeoksa.js';
import yeonhwa from './areas/yeonhwa.js';
import heukcheon from './areas/heukcheon.js';

export { SIZE, SUN, sunView, colliders };
export const ARENA = 13; // 1장 비무대 반지름 (다른 지역은 AREAS[id].arena)
const MODS = { danpung, cheongjuk, seolsan, jeoksa, yeonhwa, heukcheon };
// 짓지 않고도 읽을 수 있는 지역 정보
export const AREAS = Object.fromEntries(Object.entries(MODS).map(([k, m]) => [k, m.info]));
now.ground = ground1; now.path = path1;
export const groundAt = (x, z) => now.ground(x, z);
export const pathX = z => now.path(z);

let cur = null;
function* steps(scene, id) {
  const m = MODS[id] || danpung, root = new THREE.Group(), W = { id: m.info.id, root }; cur?.dispose(); cur = W;
  scene.add(root); colliders.length = 0; now.ground = m.ground; now.path = m.path;
  W.dispose = () => { if (W.dead) return; W.dead = true; wipe(root); colliders.length = 0; if (cur === W) { cur = null; scene.fog = null; } };
  yield* m.build(root, W);
  scene.fog = root.fog; delete root.fog; for (const c of colliders) c.y = now.ground(c.x, c.z);
  W.mood = { sun: W.sun.intensity, fog: scene.fog.color.clone(), density: scene.fog.density, grade: m.info.grade };
  W.minimap = c => m.minimap(c, W); return W;
}
// 한 번에 짓기
export function buildWorld(scene, id = 'danpung') { const g = steps(scene, id); let r; while (!(r = g.next()).done); return r.value; }
// 나누어 짓기: 단계마다 화면에 숨 쉴 틈을 준다 (불러오기 화면용). onStep(몇 번째)
export async function buildWorldAsync(scene, id, onStep) { const g = steps(scene, id); let r, n = 0; while (!(r = g.next()).done) { onStep?.(++n); await new Promise(f => setTimeout(f, 0)); } return r.value; }
