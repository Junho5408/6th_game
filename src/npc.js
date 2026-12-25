// 이야기 장면에만 서는 인물: 백운선생과 이름을 되찾은 백야. 싸우는 인물 명단에는 없다
import { NPC as CASTNPC } from './roster/index.js';
import { SPEAK } from './story.js';
const say = id => ({ id, name: SPEAK[id][0], title: SPEAK[id][1] });
export const NPC = {
  baegun: { ...say('baegun'), load: () => CASTNPC.master.load() },
  heukya: { ...say('heukya'), scale: 1, load: async () => { const s = (await import('./foes/heukya.js')).heukyaSpec(); NPC.heukya.gear = s.gear; return class extends s.Model { constructor(p) { super(p); s.tune?.(this); } }; } },
};
