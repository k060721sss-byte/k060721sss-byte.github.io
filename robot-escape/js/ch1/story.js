// 1-1부터 1-12까지. 앞 장면이 끝난 그대로 다음 장면이 이어진다
import * as a from './s01.js';
import * as b from './s03.js';
import * as c from './s05.js';
import * as d from './s07.js';
import * as e from './puzzle.js';
import * as f from './s09.js';
import * as g from './s10.js';
import * as h from './s11.js';

export const SCENES = [
  { id: 's1', prep: a.prep1, run: a.five },
  { id: 's2', prep: a.prep2, run: a.ice },
  { id: 's3', prep: b.prep3, run: b.parcel },
  { id: 's4', prep: b.prep4, run: b.under },
  { id: 's5', prep: c.prep5, run: c.supper },
  { id: 's6', prep: c.prep6, run: c.busy },
  { id: 's7', prep: d.prep7, run: d.quilt },
  { id: 's8', prep: d.prep8, run: e.puzzle },
  { id: 's9', prep: f.prep9, run: f.bed },
  { id: 's10', prep: g.prep10, run: g.genius },
  { id: 's11', prep: h.prep11, run: h.home },
  { id: 's12', prep: h.prep12, run: h.night },
];
