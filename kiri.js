/* ==== 絵の一部を、部品に変える ====
   1. 描いた順番の記録（lay）：線1本・ぬり1回ごとに、変わった点と、その下にあった色を覚える。
      後から上に描いたひげを部品にした時、下の顔を描いた時のままもどせる
   2. えらぶ：押す / 同じ色 / かこむ / まる。D.cut に、えらんだ所（1 = えらんだ点）を集める
   3. 切りだす：上に描いた物は「持ち上げる」（lift）。体とひとつづきの物は、切って体をうめる（carve）
   4. 形をかえる：部品の点を引っぱって、のばす・ゆがめる */
const NPX = NUI.AW * NUI.AH;
const look32 = c => new Uint32Array(c.getContext('2d').getImageData(0, 0, AW, AH).data.buffer), A8 = v => v >>> 24, hex32 = c => { const v = parseInt(c.slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v >> 8 & 255) << 8 | v >> 16) >>> 0; };

/* ---- 1. 描いた順番 ---- */
// 前の絵 a と今の絵 b のちがいを、1つ分（左右おなじで描いた時は、はなれた物ごと）として覚える。ink は線の通った所（同じ色の上を通って、絵が変わらなかった所も入る）。すきとおった点の、ごくわずかなずれは数えない
function keepLay(a, b, kind, col, ink) {
  const ch = new Uint8Array(NPX), g = []; let c = 0; for (let i = 0; i < NPX; i++) if (a[i] !== b[i] && (Math.abs(A8(a[i]) - A8(b[i])) > 3 || farOf(a[i], b[i]) * A8(b[i]) > 2000) || ink && A8(ink[i]) > 200) { ch[i] = 1; c++; } if (!c) return;
  if (kind !== 'fix') for (let i = 0; i < NPX; i++) if (ch[i] === 1) { const q = [i]; ch[i] = 2; for (let h = 0; h < q.length; h++) { const j = q[h], x = j % AW; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const t = j + v * AW + u; if (x + u >= 0 && x + u < AW && t >= 0 && t < NPX && ch[t] === 1) { ch[t] = 2; q.push(t); } } } g.push(q); }
  if (kind === 'fix') { const q = []; for (let i = 0; i < NPX; i++) if (ch[i]) q.push(i); g.push(q); }
  g.sort((p, q) => q.length - p.length); const big = g.filter((q, i) => !i || q.length > 40), rest = g.filter(q => !big.includes(q)); for (const q of rest) for (const i of q) big[0].push(i);
  let l = [...(D.lay || []), ...big.map(q => { const ix = Uint32Array.from(q).sort(); return { ix, old: ix.map(i => a[i]), neu: ix.map(i => b[i]), kind, col }; })];
  let sum = l.reduce((s, u) => s + u.ix.length, 0); while (sum > 4e6 && l.length) { sum -= l[0].ix.length; l.shift(); } D.lay = l;   // 覚えすぎない。古い物は、もとの絵の一部になる
}
// 1かき終わるたびに呼ぶ。前の絵は「もどす」の控えを使う
function logDraw(kind) { const u = D.undo[D.undo.length - 1]; if (u && D.side < 2) keepLay(look32(u.c), look32(pg().canvas), kind, D.color, kind === 'pen' && look32(inkC)); }
// 今かいている線だけを、別の紙にも描いておく
let inkC = null, inkG = null; function inkPen(fresh) { if (!inkC) { inkC = NUI.mk(AW, AH); inkG = inkC.getContext('2d'); inkG.lineCap = inkG.lineJoin = 'round'; } if (fresh) inkG.clearRect(0, 0, AW, AH); inkG.lineWidth = CFG.penSizes[D.size]; return inkG; }
// それぞれの点で、いちばん上に見えている物の番号（-1 は、記録のない絵・何もない所）
function tops() { const L = D.lay || []; if (tops.k === L && L.length) return tops.v; const t = new Int16Array(NPX).fill(-1); L.forEach((u, k) => { for (let j = 0; j < u.ix.length; j++) t[u.ix[j]] = A8(u.neu[j]) > 110 && u.kind !== 'fix' ? k : -1; }); tops.k = L; tops.v = t; return t; }
// U の物がなかったことにした絵と、その記録
function without(U) {
  const L = D.lay, cur = look32(pg().canvas), rem = new Uint8Array(NPX), out = []; for (let k = L.length - 1; k >= 0; k--) { const u = L[k]; for (let j = 0; j < u.ix.length; j++) cur[u.ix[j]] = u.old[j]; if (U.has(u)) for (const i of u.ix) rem[i] = 1; }
  const dr = away(rem), pen = new Uint8Array(NPX); for (const u of L) {
    if (U.has(u)) continue; let neu = u.neu; if (u.kind === 'fill') { const c = hex32(u.col); neu = neu.slice(); for (let j = 0; j < neu.length; j++) { const i = u.ix[j]; if (dr[i] > 0 && dr[i] < 4 && !pen[i] && A8(neu[j]) > 110) neu[j] = c; } } else if (u.kind === 'pen') for (const i of u.ix) pen[i] = 1;
    const old = new Uint32Array(u.ix.length); for (let j = 0; j < old.length; j++) { old[j] = cur[u.ix[j]]; cur[u.ix[j]] = neu[j]; } out.push({ ...u, old, neu });
  } return { cur, out, rem };
}

/* ---- 2. えらぶ ---- */
const CUTSAY = { tap: ['線や色を、押してえらんでね', 'もう一度押すと、はずれるよ'], same: ['えらびたい色を、押してね', '同じ色が、まとめてえらばれるよ'], loop: ['指でぐるっと、かこんでね', '丸い点を引っぱると、形をなおせるよ'], maru: ['引っぱると、まるになるよ', '丸い点で、のばしたり、ゆがめたりできるよ'] };
const NOCUT = 'そこは体とつながっているよ。耳だけなら「かこむ」でえらんでね', meets = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] && b[i]) return true; return false; };
function openCut() { if (st) return; if (!D.drawn) { note('さきに、絵を描いてね'); sfx('undo', 0.6); return; } D.sel = null; D.arm = false; D.cut = []; D.sv = null; D.way = D.way || 'tap'; sfx('tag', 0.7); ui(); }
const sv = () => D.sv || (D.sv = survey()), shown = e => e.only ? e.show : e;
// かこみの線。点を通る、なめらかな輪
function ring(g, pts) { const n = pts.length; g.beginPath(); for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => pts[(i + k + n) % n]); if (!i) g.moveTo(b.x, b.y); g.bezierCurveTo(b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6, c.x - (d.x - b.x) / 6, c.y - (d.y - b.y) / 6, c.x, c.y); } g.closePath(); }
const onRing = (pts, i, t) => { const n = pts.length, [a, b, c, d] = [-1, 0, 1, 2].map(k => pts[(i + k + n) % n]), f = k => { const q = b[k] + (c[k] - a[k]) / 6, r = c[k] - (d[k] - b[k]) / 6, u = 1 - t; return u * u * u * b[k] + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * c[k]; }; return { x: f('x'), y: f('y') }; };
let cutC = null;
function drawCut() {
  const n = NPX, im = og.createImageData(AW, AH), m = new Uint8Array(n), o = new Uint32Array(im.data.buffer), E = 0xff783cf2, A = 0xbe8a68f2, B = 0x6e8a68f2; for (const c of D.cut) { const s = shown(c); for (let i = 0; i < n; i++) if (s[i]) m[i] = 1; }
  for (let i = 0; i < n; i++) if (m[i]) o[i] = !(m[i - 3] && m[i + 3] && m[i - 3 * AW] && m[i + 3 * AW]) ? E : (i % AW + (i / AW | 0)) % 18 < 8 ? A : B;
  cutC = cutC || NUI.mk(AW, AH); cutC.getContext('2d').putImageData(im, 0, 0); og.drawImage(cutC, 0, 0);
  const z = fine1(); for (const c of D.cut) if (c.pts) { for (const [s, w] of [['#fff', 7], ['#f2688a', 3.5]]) { og.strokeStyle = s; og.lineWidth = w * z; ring(og, c.pts); og.stroke(); } for (const p of c.pts) knobAt(p, z); }
}
function knobAt(p, z) { og.fillStyle = '#fff'; og.strokeStyle = '#f2688a'; og.lineWidth = 3 * z; og.beginPath(); og.arc(p.x, p.y, 12 * z, 0, 7); og.fill(); og.stroke(); og.fillStyle = '#f2688a'; og.beginPath(); og.arc(p.x, p.y, 5 * z, 0, 7); og.fill(); }
// 絵を調べる。on = 描いてある所、sky = 絵の外、run = たて・よこの細い方の幅（線か面かの見分けに使う）、sil = 絵の形ぜんぶの広さ
function survey() {
  const n = AW * AH, d = pg().getImageData(0, 0, AW, AH).data, on = new Uint8Array(n), run = new Uint16Array(n).fill(999); for (let i = 0; i < n; i++) if (d[i * 4 + 3] > 110) on[i] = 1;
  const near = (i, j) => on[j] && Math.abs(d[i * 4] - d[j * 4]) + Math.abs(d[i * 4 + 1] - d[j * 4 + 1]) + Math.abs(d[i * 4 + 2] - d[j * 4 + 2]) < 45, runs = (a, b, s, t) => { for (let u = 0; u < a; u++) for (let v = 0; v < b;) { const i = u * s + v * t; let w = v + 1; while (w < b && near(i, u * s + w * t)) w++; for (let k = v; k < w; k++) { const j = u * s + k * t; if (w - v < run[j]) run[j] = w - v; } v = w; } };
  runs(AH, AW, AW, 1); runs(AW, AH, 1, AW); const sky = spread(n, rimOf(n).filter(i => !on[i]), j => !on[j]); return { n, d, on, run, near, sky, sil: n - sky.count };
}
// 選んだ面 T のまわりの線の、色（ink）と太さ（w）。lim = これより細ければ線と見なす幅
function inkOf(v, T) {
  const bag = new Map(), n = v.n, d = v.d; let top = null; for (let i = AW * 6; i < n - AW * 6; i++) if (T[i]) for (const o of [1, -1, AW, -AW]) if (!T[i + o]) { const j = i + o * 5; if (T[j] || !v.on[j] || v.run[j] > 110) continue; const k = (d[j * 4] >> 4) << 8 | (d[j * 4 + 1] >> 4) << 4 | d[j * 4 + 2] >> 4, b = bag.get(k) || { c: 0, i: j, r: [] }; b.c++; b.r.push(v.run[j]); bag.set(k, b); if (!top || b.c > top.c) top = b; }
  const mid = top ? top.r.sort((a, b) => a - b)[top.r.length >> 1] : 0, ink = top && mid < 80 ? top.i : -1, lim = ink < 0 ? 24 : Math.max(24, mid * 2.4 + 8), line = i => v.on[i] && (v.run[i] <= 24 || ink >= 0 && v.run[i] <= lim && v.near(ink, i)), w = [];
  for (let i = AW * 2; i < n - AW * 2; i += 3) if (T[i]) for (const o of [1, -1, AW, -AW]) if (!T[i + o] && v.on[i + o]) { let k = 1; while (k < 70 && i + o * k > 0 && i + o * k < n && line(i + o * k) && !T[i + o * k]) k++; w.push(k - 1); }
  w.sort((a, b) => a - b); return { ink, line, w: w.length ? Math.min(50, w[w.length >> 1]) : 0 };
}
function spread(n, seeds, ok) { const m = new Uint8Array(n), q = [...seeds]; for (const i of q) m[i] = 1; let c = q.length; while (q.length) { const i = q.pop(), x = i % AW; for (const j of [x ? i - 1 : -1, x < AW - 1 ? i + 1 : -1, i - AW, i + AW]) if (j >= 0 && j < n && !m[j] && ok(j, i)) { m[j] = 1; c++; q.push(j); } } m.count = c; return m; }
const rimOf = n => { const o = []; for (let x = 0; x < AW; x++) o.push(x, n - 1 - x); for (let y = 0; y < AH; y++) o.push(y * AW, y * AW + AW - 1); return o; };
// m までの近さ（ドット）
function away(m) {
  const W = AW + 2, f = new Float32Array(W * (AH + 2)).fill(1e6), r = new Float32Array(AW * AH);   // まわりに1ドットの余白をつけて、はしの判定をなくす
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (m[y * AW + x]) f[(y + 1) * W + x + 1] = 0;
  for (let y = 1; y <= AH; y++) for (let x = 1; x <= AW; x++) { const i = y * W + x; let v = f[i], a = f[i - 1] + 1; if (a < v) v = a; a = f[i - W] + 1; if (a < v) v = a; a = f[i - W - 1] + 1.4; if (a < v) v = a; a = f[i - W + 1] + 1.4; if (a < v) v = a; f[i] = v; }
  for (let y = AH; y > 0; y--) for (let x = AW; x > 0; x--) { const i = y * W + x; let v = f[i], a = f[i + 1] + 1; if (a < v) v = a; a = f[i + W] + 1; if (a < v) v = a; a = f[i + W + 1] + 1.4; if (a < v) v = a; a = f[i + W - 1] + 1.4; if (a < v) v = a; f[i] = r[(y - 1) * AW + x - 1] = v; }
  return r;
}
// 線の両がわが同じ物なら、かこみの線ではなく、ひげのような「ただの線」
function regions(v, t) {
  const lab = new Int32Array(NPX), size = [0], pen = i => t[i] >= 0 && D.lay[t[i]].kind === 'pen'; for (let s = 0; s < NPX; s++) if (!lab[s] && !pen(s)) { const c = size.length, q = [s]; lab[s] = c; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % AW; for (const j of [x ? i - 1 : -1, x < AW - 1 ? i + 1 : -1, i - AW, i + AW]) if (j >= 0 && j < NPX && !lab[j] && !pen(j) && (v.on[i] ? v.near(s, j) : !v.on[j])) { lab[j] = c; q.push(j); } } size.push(q.length); } return { lab, size, pen };
}
// でき上がった絵の上に、後から足しただけの線か（その後で、まわりをぬっていない・輪になっていない）
function onTop(k, t, ix) {
  let late = 0, all = 0; for (let h = 0; h < ix.length; h += 3) for (const o of [7, -7, AW * 7, -AW * 7]) { const j = ix[h] + o; if (j < 0 || j >= NPX || t[j] === k) continue; all++; if (t[j] > k && D.lay[t[j]].kind !== 'pen') late++; }
  if (late > all * 0.05) return false; const m = new Uint8Array(NPX); let c = 0; for (const i of D.lay[k].ix) { m[i] = 1; c++; } return fillIn(m).count < c * 1.3;
}
function lone(k, t, R) {
  const u = D.lay[k], ix = u.ix.filter(i => t[i] === k);   // いちばん細い向きの、両がわを見る
  if (u.kind !== 'pen' || ix.length < 12) return false; if (onTop(k, t, ix)) return true; let ok = 0, all = 0; const step = Math.max(1, ix.length / 150 | 0);
  const ray = (x, y, a, b) => { for (let s = 1; s < 70; s++) { const X = x + a * s, Y = y + b * s; if (X < 0 || Y < 0 || X >= AW || Y >= AH) return [1, s]; const l = R.lab[Y * AW + X]; if (l && R.size[l] >= 80) return [l, s * Math.hypot(a, b)]; } return [0, 999]; };
  for (let h = 0; h < ix.length; h += step) { const x = ix[h] % AW, y = ix[h] / AW | 0; let best = 1e9, same = false; for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const p = ray(x, y, a, b), q = ray(x, y, -a, -b); if (p[1] + q[1] < best) { best = p[1] + q[1]; same = p[0] === q[0]; } } all++; if (same) ok++; } return ok > all * 0.6;
}
// 同じ色で何度もなぞった線は、1つの物
function strokes(k) {
  const L = D.lay, S = new Set([k]), m = new Uint8Array(NPX); for (const i of L[k].ix) m[i] = 1; let more = true; while (more) { more = false; L.forEach((u, j) => { if (S.has(j) || u.kind === 'fix' || u.kind === 'erase' || u.col !== L[k].col) return; let c = 0; for (const i of u.ix) if (m[i]) c++; if (c > u.ix.length * 0.25 || u.kind === 'pen' && c > L[k].ix.length * 0.5) { S.add(j); for (const i of u.ix) m[i] = 1; more = true; } }); } return [...S].map(j => L[j]);
}
function lineEntry(l, t) { const m = new Uint8Array(NPX), L = D.lay; let c = 0; for (const u of l) for (let j = 0; j < u.ix.length; j++) { const i = u.ix[j], k = t[i]; if (A8(u.neu[j]) > 110 && k >= 0 && (l.includes(L[k]) || L[k].kind === 'pen') && !m[i]) { m[i] = 1; c++; } } m.count = c; m.units = l; m.line = 1; return m; }
// ぬった色のまわりが、その線（U）でかこまれているか。ぬりえのように線が絵に残るなら、色だけを持ち上げない
function held(u, U, t) {
  const me = new Uint8Array(NPX); for (const i of u.ix) me[i] = 1; let ok = 0, all = 0; for (let h = 0; h < u.ix.length; h++) { const i = u.ix[h]; for (const o of [1, -1, AW, -AW]) if (!me[i + o]) { all++; for (let s = 1; s < 7; s++) { const j = i + o * s; if (j < 0 || j >= NPX) { ok++; break; } const k = t[j]; if (k >= 0 && D.lay[k] !== u && U.has(D.lay[k])) { ok++; break; } } } } return ok > all * 0.45;
}
// m の中にすっかり入っている、描いた物
function inside(m, share, t) {
  const L = D.lay || [], a = new Uint32Array(L.length), b = new Uint32Array(L.length); for (let i = 0; i < NPX; i++) if (t[i] >= 0) { a[t[i]]++; if (m[i]) b[t[i]]++; } const U = new Set(L.filter((u, k) => (u.kind === 'pen' || u.kind === 'fill') && b[k] > 20 && b[k] > a[k] * share)); for (const u of [...U]) if (u.kind === 'fill' && !held(u, U, t)) U.delete(u); if (![...U].some(u => u.kind === 'pen')) U.clear(); return U;
}
// 同じ物を2回えらんでいないか。線どうしは、重なっていても、別の線なら別の物
const clash = (a, b) => a.line && b.line ? a.units.some(u => b.units.includes(u)) : meets(shown(a), shown(b));
function joinCut(m) { D.cut = D.cut.filter(c => !clash(c, m)); D.cut.push(m); }
const dropCut = e => { D.cut = D.cut.filter(c => c !== e && c !== e.pair); sfx('undo', 0.6); ui(); }, cutAt = p => { const i = clamp(p.y | 0, 0, AH - 1) * AW + clamp(p.x | 0, 0, AW - 1); return D.cut.find(c => shown(c)[i]); };
/* かこむ・まる */
function remask(e, full) {
  for (const q of e.pair ? [e, e.pair] : [e]) { if (q !== e) q.pts = e.pts.map(p => ({ x: AW - p.x, y: p.y })); const c = remask.c = remask.c || NUI.mk(AW, AH), g = c.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, AW, AH); ring(g, q.pts); g.fill(); const a = g.getImageData(0, 0, AW, AH).data, sky = sv().sky; let k = 0; for (let i = 0; i < NPX; i++) { q[i] = a[i * 4 + 3] > 127 && !sky[i] ? 1 : 0; k += q[i]; } q.count = k; if (full) settle(q); else if (q.only) { q.was = 1; q.only = false; } }
}
function settle(e) {
  const t = tops(), v = sv(), U = inside(e, 0.72, t), s = new Uint8Array(NPX); let c = 0, all = 0; e.things = [...U]; for (const u of U) for (let j = 0; j < u.ix.length; j++) { const i = u.ix[j], k = t[i]; if (A8(u.neu[j]) > 110 && k >= 0 && (U.has(D.lay[k]) || D.lay[k].kind === 'pen')) s[i] = 1; } for (let i = 0; i < NPX; i++) { if (e[i] && v.on[i]) all++; if (s[i]) c++; } e.show = s;
  if (e.was !== undefined) e.only = !!e.was; else if (e.only === undefined) { let R = null; e.only = U.size > 0 && (c > all * 0.6 || e.things.some(u => u.kind === 'pen' && lone(D.lay.indexOf(u), t, R = R || regions(v, t)))); } if (!U.size) e.only = false; delete e.was; e.bad = !e.only && e.count > v.sil * 0.6;
}
function addForm(pts) {
  const e = new Uint8Array(NPX); e.pts = pts; e.loop = 1; remask(e, true); if (e.count < 60 || e.bad) { note(e.bad ? 'それだと、ほとんどぜんぶだよ' : 'そこには、絵がないよ'); sfx('undo', 0.6); ui(); return; }
  if (D.sym) { const b = new Uint8Array(NPX); e.pair = b; b.pair = e; b.loop = 1; remask(e, true); if (b.count < 60 || meets(e, b)) delete e.pair; else joinCut(b); } D.cut = D.cut.filter(c => c === e.pair || !meets(shown(c), shown(e))); D.cut.push(e); sfx('pick', 0.9); ui();
}
// 指のあとを、少ない点の輪にする。角の所と、ほどよい間かくに点をおく
function thinOut(l) {
  const z = fine1(), o = [{ ...l[0] }], fill = (a, b) => { const s = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (6 * z)); for (let k = 1; k <= s; k++) o.push({ x: lerp(a.x, b.x, k / s), y: lerp(a.y, b.y, k / s) }); }; for (const p of l) { const a = o[o.length - 1]; if (Math.hypot(p.x - a.x, p.y - a.y) > 3 * z) fill(a, p); } fill(o[o.length - 1], l[0]);
  const n = o.length, N = clamp(Math.round(n / 9), 5, 14), bend = i => { const a = o[(i - 4 + n) % n], b = o[i], c = o[(i + 4) % n]; return Math.abs(turnOf(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x))); }, pick = []; for (let k = 0; k < N; k++) { let best = -1, v = -1; for (let i = Math.floor(k * n / N); i < Math.floor((k + 1) * n / N); i++) { const b = bend(i) + 0.3 * (1 - Math.abs((i - k * n / N) / (n / N) * 2 - 1)); if (b > v) { v = b; best = i; } } if (best >= 0) pick.push(best); } return pick.filter((i, k) => !k || i - pick[k - 1] > 3).map(i => ({ ...o[i] }));
}
/* 指の動き */
function cutDown(p, e) {
  const r = 24 * fine1(); for (const c of D.cut) if (c.pts) { const k = c.pts.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < r); if (k >= 0) { st = { id: e.pointerId, cut: 'pt', c, k }; return; } }
  for (const c of D.cut) if (c.pts) for (let i = 0; i < c.pts.length; i++) for (let t = 0.1; t < 1; t += 0.1) { const q = onRing(c.pts, i, t); if (Math.hypot(q.x - p.x, q.y - p.y) < r * 0.5) { c.pts.splice(i + 1, 0, { x: p.x, y: p.y }); st = { id: e.pointerId, cut: 'pt', c, k: i + 1 }; remask(c); drawOv(); return; } }
  const i = clamp(p.y | 0, 0, AH - 1) * AW + clamp(p.x | 0, 0, AW - 1), c = D.cut.find(c => c.pts && c[i]); st = { id: e.pointerId, far: 0, p0: p, last: p }; if (c) { st.cut = 'mv'; st.c = c; } else if (D.way === 'maru') st.cut = 'maru'; else { st.cut = 'loop'; st.loop = [p]; }
}
function cutMove(p) {
  if (st.p0) st.far = Math.max(st.far, Math.hypot(p.x - st.p0.x, p.y - st.p0.y)); const z = fine1(), redo = () => { if (st.wait) return; st.wait = 1; const s = st; requestAnimationFrame(() => { s.wait = 0; if (st === s && D.cut) { remask(s.c); drawOv(); } }); };
  if (st.cut === 'pt') { st.c.pts[st.k] = { x: clamp(p.x, 0, AW), y: clamp(p.y, 0, AH) }; redo(); return; }
  if (st.cut === 'mv') { if (st.far > 8 * z) { for (const q of st.c.pts) { q.x += p.x - st.last.x; q.y += p.y - st.last.y; } st.last = p; redo(); } return; }
  if (st.cut === 'maru') { if (st.far > 14 * z) { st.pts = oval(st.p0, p); drawOv(); for (const pts of D.sym ? [st.pts, st.pts.map(q => ({ x: AW - q.x, y: q.y }))] : [st.pts]) for (const [s, w] of [['#fff', 8], ['#f2688a', 4]]) { og.strokeStyle = s; og.lineWidth = w * z; ring(og, pts); og.stroke(); } } return; }
  const l = st.loop, a = l[l.length - 1]; l.push(p); if (st.far > 14 * z) { og.lineCap = 'round'; for (const [c, w] of [['#fff', 9], ['#f2688a', 5]]) { og.strokeStyle = c; og.lineWidth = w * z; og.beginPath(); (c === '#fff' ? [a, p] : l.slice(-3)).forEach((v, i) => og[i ? 'lineTo' : 'moveTo'](v.x, v.y)); og.stroke(); } }
}
function oval(a, p) { let w = p.x - a.x, h = p.y - a.y; const A = Math.abs(w), B = Math.abs(h); if (Math.abs(A - B) < Math.max(A, B) * 0.16) { const m = (A + B) / 2; w = Math.sign(w) * m; h = Math.sign(h) * m; } return [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ x: a.x + w / 2 + Math.cos(k * Math.PI / 4) * w / 2, y: a.y + h / 2 + Math.sin(k * Math.PI / 4) * h / 2 })); }
function cutUp(s, off) {
  if (!D.cut) return; if (off) { ui(); return; } const z = fine1();
  if (s.cut === 'pt' || s.cut === 'mv' && s.far > 8 * z) { remask(s.c, true); if (s.c.count < 60) D.cut = D.cut.filter(c => c !== s.c && c !== s.c.pair); else if (s.c.bad) note('それだと、ほとんどぜんぶだよ'); sfx('pick', 0.7); ui(); return; }
  if (s.cut === 'mv') { dropCut(s.c); return; } if (s.cut === 'maru' && s.pts) { addForm(s.pts); return; } if (s.cut === 'loop' && s.far > 14 * z) { addForm(thinOut(s.loop)); return; }
  const was = cutAt(s.p0); if (was) { dropCut(was); return; } if (D.way === 'same') sameCut(s.p0); else if (D.way === 'tap') pickCut(s.p0); else { note(CUTSAY[D.way][0]); ui(); }
}
/* 押す：ひげのような線はその1本だけ、線でかこんだ所は中の色とまわりの線ごと */
const fillIn = m => { const n = NPX, o = spread(n, rimOf(n).filter(i => !m[i]), j => !m[j]); let c = 0; for (let i = 0; i < n; i++) { m[i] = o[i] ? 0 : 1; c += m[i]; } m.count = c; return m; };   // 中のもようも、いっしょに
function pickCut(p) {
  const x = clamp(p.x | 0, 0, AW - 1), y = clamp(p.y | 0, 0, AH - 1), v = sv(), n = NPX, fill = fillIn, t = tops(); let R = null; const free = k => lone(k, t, R = R || regions(v, t));
  const area = i0 => { if (v.sky[i0]) return 0; const m = fill(spread(n, [i0], v.on[i0] ? j => v.near(i0, j) : j => !v.on[j])); m.seed = i0; return m.count > v.sil * 0.5 ? 1 : m.count < 60 ? 0 : m; };
  const get = (x, y) => {   // 押した所の面。線を押した時や、すぐ外を押した時は、いちばん近い面
    const i0 = y * AW + x; let a = area(i0); if (a && a !== 1 || a === 1 && v.run[i0] > 100) return a;
    const seen = []; for (let r = 4; r <= 44; r += 4) for (let t = 0; t < 24; t++) { const X = Math.round(x + Math.cos(t * 0.2618) * r), Y = Math.round(y + Math.sin(t * 0.2618) * r), i = Y * AW + X; if (X < 0 || Y < 0 || X >= AW || Y >= AH || v.sky[i] || v.run[i] < 8 || v.on[i0] && v.near(i0, i) || !v.on[i0] && r > 14 || seen.some(m => m[i])) continue; const b = area(i); if (b && b !== 1) return b; if (b === 1) return a || 1; } return a;
  };
  const line = (x, y, far) => { for (let r = 0; r <= far; r += 2) for (let a = 0; a < (r ? 16 : 1); a++) { const X = Math.round(x + Math.cos(a * 0.3927) * r), Y = Math.round(y + Math.sin(a * 0.3927) * r); if (X < 0 || Y < 0 || X >= AW || Y >= AH) continue; const k = t[Y * AW + X]; if (k >= 0 && D.lay[k].kind === 'pen' && free(k)) { const e = lineEntry(strokes(k), t); if (e.count > 20) return e; } } return 0; };
  const any = (x, y) => { const e = line(x, y, 1); if (e) return e; const a = get(x, y); return a && a !== 1 ? a : line(x, y, 18) || a; };
  // 線をまたいだ、すぐとなりの小さな面（内側の色・線で割れた残り）も、いっしょに。いらなければ、押せばはずれる
  const beside = m => { const K = inkOf(v, m), dm = away(m), done = m.slice(), out = [], lim = K.w + 10; for (let i = 0; i < n; i += 2) if (!done[i] && !v.sky[i] && dm[i] < lim && (!v.on[i] || v.run[i] > 5 && !(K.ink >= 0 && v.near(K.ink, i)))) { const c = spread(n, [i], v.on[i] ? j => v.near(i, j) : j => !v.on[j]); let per = 0, by = 0; for (let j = AW; j < n - AW; j++) if (c[j]) { done[j] = 1; if (!(c[j - 1] && c[j + 1] && c[j - AW] && c[j + AW])) { per++; if (dm[j] < lim) by++; } } const same = v.on[i] ? v.near(m.seed, i) : !v.on[m.seed]; if (c.count > 60 && c.count < m.count * (same ? 1.4 : 0.8) && by > per * (same ? 0.3 : 0.5)) out.push(fill(c)); } return out; };
  const take = m => { const l = m.line ? [] : beside(m); joinCut(m); for (const c of l) if (!D.cut.some(o => meets(shown(o), c))) D.cut.push(c); };
  const a = any(x, y); if (!a || a === 1) { note(a ? NOCUT : 'そこには、絵がないよ'); sfx('undo', 0.6); ui(); return; } take(a);
  if (D.sym && Math.abs(x - AW / 2) > 16 && !D.cut.some(c => shown(c)[y * AW + AW - 1 - x])) { const b = any(AW - 1 - x, y); if (b && b !== 1 && !clash(a, b)) { take(b); a.pair = b; b.pair = a; } } sfx('pick', 0.9); ui();
}
// 同じ色：その色の物を、まとめてえらぶ。体をかこむ線は、えらばない
function sameCut(p) {
  const v = sv(), t = tops(), x = clamp(p.x | 0, 0, AW - 1), y = clamp(p.y | 0, 0, AH - 1); let s = -1; for (let r = 0; r <= 16 && s < 0; r += 2) for (let a = 0; a < (r ? 16 : 1); a++) { const X = Math.round(x + Math.cos(a * 0.3927) * r), Y = Math.round(y + Math.sin(a * 0.3927) * r); if (X >= 0 && Y >= 0 && X < AW && Y < AH && v.on[Y * AW + X]) { s = Y * AW + X; break; } } if (s < 0) { note('そこには、絵がないよ'); sfx('undo', 0.6); ui(); return; }
  const seen = new Uint8Array(NPX), out = [], L = D.lay || []; let R = null; const free = k => lone(k, t, R = R || regions(v, t));
  for (let i = 0; i < NPX && out.length < 40; i++) if (!seen[i] && v.near(s, i)) {
    const c = spread(NPX, [i], j => v.near(s, j)); for (let j = 0; j < NPX; j++) if (c[j]) seen[j] = 1; if (c.count < 60) continue; const thin = c.slice(), m = fillIn(c), did = new Set();
    const ks = new Set(); for (let j = 0; j < NPX; j++) if (thin[j]) ks.add(t[j]); const all = [...ks].every(k => k >= 0 && L[k].kind === 'pen' && free(k)); if (m.count <= v.sil * 0.5 && !all) { m.seed = i; out.push(m); continue; }
    L.forEach((u, k) => { if (u.kind !== 'pen' || did.has(u)) return; let a = 0, b = 0; for (const j of u.ix) if (t[j] === k) { a++; if (thin[j]) b++; } if (a > 20 && b > a * 0.6 && free(k)) { const l = strokes(k); l.forEach(w => did.add(w)); out.push(lineEntry(l, t)); } });
  }
  if (!out.length) { note(NOCUT); sfx('undo', 0.6); ui(); return; } for (const m of out) if (!D.cut.some(c => clash(c, m))) D.cut.push(m); sfx('pick', 0.9); ui();
}

/* ---- 3. 切りだす ---- */
function doCut() {
  if (!D.cut.length || st || D.cut.some(c => c.bad)) return; const v = sv(), t = tops(), has = (D.lay || []).length, easy = [], hard = [], areas = [];
  for (const c of D.cut) { if (c.line) easy.push({ units: new Set(c.units) }); else if (c.only) easy.push({ units: new Set(c.things) }); else if (c.loop) hard.push(c); else areas.push(c); }
  // となりあった面（耳と、その内側の色など）は、1つの物として見る
  while (areas.length) {
    const g = [areas.pop()]; for (let h = 0; h < g.length; h++) { const K = inkOf(v, g[h]), d = away(g[h]); for (let i = areas.length - 1; i >= 0; i--) { let k = false; for (let j = 0; j < NPX; j += 3) if (areas[i][j] && d[j] < K.w + 10) { k = true; break; } if (k) g.push(...areas.splice(i, 1)); } }
    const T = new Uint8Array(NPX); for (const c of g) for (let i = 0; i < NPX; i++) if (c[i]) T[i] = 1; let U = new Set();
    if (has) { const K = inkOf(v, T), d = away(T), m = T.slice(); for (let i = 0; i < NPX; i++) if (!T[i] && d[i] <= K.w + 2.5 && K.line(i)) m[i] = 1; U = inside(m, 0.6, t); let bad = 0, n = 0; for (let i = 0; i < NPX; i++) if (T[i]) { n++; if (v.on[i] && !(t[i] >= 0 && U.has(D.lay[t[i]])) && !K.line(i)) bad++; } if (bad > n * 0.04) U.clear(); }
    if (U.size) easy.push({ units: U, T }); else hard.push(...g);
  }
  keepUndo(); bumpRev(); const made = []; if (easy.length) made.push(...lift(v, t, easy)); if (hard.length) made.push(...carve(hard));
  const now = look32(pg().canvas); let left = 0; for (let i = 0; i < NPX; i++) if (A8(now[i]) > 110) left++;
  if (!made.length || left < 300) { const u = D.undo.pop(), g = pg(); g.clearRect(0, 0, AW, AH); g.drawImage(u.c, 0, 0); D.lay = u.lay; bumpRev(); note(made.length ? 'それだと、ほとんどぜんぶだよ' : WORDS.tooSmall); sfx('undo', 0.6); ui(); return; }
  // 左右の組：同じくらいの大きさで、向かいあっていれば、後から「左右おなじ」がきく
  for (const a of made) for (const b of made) if (a !== b && !a.pid && !b.pid && a.x < AW / 2 && Math.abs(a.x + b.x - AW) < 50 && Math.abs(a.y - b.y) < 40 && Math.abs(a.s - b.s) < a.s * 0.2) a.pid = b.pid = a.a;
  D.cut = D.sv = null; D.parts.push(...made); D.sel = made[0]; okAt = performance.now(); sfx('part', 0.9); ui(); hop(made); note('絵からはずれて、部品になったよ');
}
const asPart = (id, u) => ({ id: 'kaita', a: id, x: u.x, y: u.y, s: u.s, r: 0, f: 0.8, t: 0, z: u.over > 0.25 ? 0 : -0.45 });
const farOf = (p, q) => Math.abs((p & 255) - (q & 255)) + Math.abs((p >> 8 & 255) - (q >> 8 & 255)) + Math.abs((p >> 16 & 255) - (q >> 16 & 255));
/* 持ち上げる：上に描いた物を、絵からそのまま取る。下は、描いた時のまま */
function lift(v, t, list) {
  const L = D.lay, U = new Set(), shots = [], src = new Uint32Array(v.d.buffer); for (const g of list) for (const u of g.units) U.add(u);
  for (const g of list) {
    const im = new Uint32Array(NPX);
    if (g.T) {
      const K = inkOf(v, g.T), d = away(g.T), T = g.T, own = new Uint32Array(NPX); for (const u of L) if (g.units.has(u)) for (let j = 0; j < u.ix.length; j++) own[u.ix[j]] = u.neu[j];
      for (let i = 0; i < NPX; i++) if (T[i]) im[i] = src[i]; else if (A8(src[i]) && (K.line(i) || !v.on[i] || g.units.has(L[t[i]])) && d[i] <= K.w + 2.5) {
        // 耳のまん中を横切る体の線は、耳の色にもどす
        let c = !g.units.has(L[t[i]]) && A8(own[i]) > 250 ? own[i] : 0; if (!c && !g.units.has(L[t[i]])) for (const o of [1, AW, AW + 1, AW - 1]) { let a = -1, b = -1; for (let s = 1; s < K.w + 6; s++) { if (a < 0 && T[i + o * s] && v.on[i + o * s]) a = i + o * (s + 3); if (b < 0 && T[i - o * s] && v.on[i - o * s]) b = i - o * (s + 3); } if (a >= 0 && b >= 0 && v.near(a, b)) { c = src[a]; break; } } im[i] = c || src[i];
      }
    } else for (const u of L) if (g.units.has(u)) {
      const col = hex32(u.col); for (let j = 0; j < u.ix.length; j++) { const i = u.ix[j], k = t[i], o = u.old[j], w = u.neu[j]; if (k >= 0 && !g.units.has(L[k]) && L[k].kind !== 'pen' || k < 0 && A8(w) > 110) continue; let a = A8(w); if (a > 250 && A8(o) > 200 && w !== col) { const z = farOf(o, col); a = z > 20 ? clamp(farOf(o, w) / z, 0, 1) * 255 | 0 : 255; } if (a > A8(im[i]) || a > 200) im[i] = (col & 0xffffff | a << 24) >>> 0; }
    }
    const seen = new Uint8Array(NPX); for (let s = 0; s < NPX; s++) if (!seen[s] && A8(im[s]) > 110) { const c = spread(NPX, [s], j => A8(im[j]) > 20), o = new Uint32Array(NPX); for (let i = 0; i < NPX; i++) if (c[i]) { seen[i] = 1; o[i] = im[i]; } if (c.count > 50) shots.push(o); }
  }
  const { cur, out, rem } = without(U), t2 = new Int8Array(NPX), low = new Int16Array(NPX).fill(32000), top = new Int16Array(NPX).fill(-1); L.forEach((u, k) => { for (const i of u.ix) if (!U.has(u)) top[i] = k; else if (k < low[i]) low[i] = k; }); for (const u of out) for (let j = 0; j < u.ix.length; j++) t2[u.ix[j]] = u.kind === 'pen' && A8(u.neu[j]) > 110 ? 1 : 0;
  // 先にひげを描いて、まわりを後からぬった時は、ひげの下が空いている。まわりの色でうめる
  const base = cur.slice(), need = new Uint8Array(NPX), from = new Int32Array(NPX).fill(-1), dr = away(rem), q = []; for (let i = 0; i < NPX; i++) if (rem[i] && A8(cur[i]) < 250) need[i] = 1;
  for (let i = 0; i < NPX; i++) if (!need[i] && !t2[i] && dr[i] < 3 && (A8(cur[i]) < 20 || v.run[i] > 12 || rem[i])) { from[i] = i; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % AW; for (const j of [x ? i - 1 : -1, x < AW - 1 ? i + 1 : -1, i - AW, i + AW]) if (j >= 0 && j < NPX && need[j] && from[j] < 0) { from[j] = from[i]; q.push(j); } } for (const i of q) if (need[i] && top[from[i]] > low[i]) { const c = cur[from[i]]; cur[i] = A8(c) > 110 ? (c | 0xff000000) >>> 0 : 0; }
  pg().putImageData(new ImageData(new Uint8ClampedArray(cur.buffer), AW, AH), 0, 0); D.lay = out; keepLay(base, cur, 'fix');
  const sky = spread(NPX, rimOf(NPX).filter(i => A8(cur[i]) < 110), j => A8(cur[j]) < 110); let hx = 0, hy = 0, c = 0; for (let i = 0; i < NPX; i += 7) if (!sky[i]) { hx += i % AW; hy += i / AW | 0; c++; } const heart = c ? [hx / c, hy / c] : [AW / 2, AH / 2];
  return shots.map((o, k) => { const C = NUI.mk(AW, AH); C.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(o.buffer), AW, AH), 0, 0); const id = 'a' + Date.now().toString(36) + 'u' + k, u = NUI.piece(id, C, (x, y) => !sky[(y | 0) * AW + (x | 0)], heart); return u && asPart(id, u); }).filter(Boolean);
}
/* 切る：体とひとつづきに描いた物。まわりの線ごと切りとって、体の切り口をうめる */
function carve(list) {
  const v = survey(), { n, d, on } = v, M = new Uint8Array(n), T = new Uint8Array(n), some = list.filter(c => !c.loop); for (const c of list) for (let i = 0; i < n; i++) if (c[i]) { M[i] = 1; if (!c.loop) T[i] = 1; }
  // まわりの線の、色と太さ。指でかこんだだけの時は、絵のいちばん外側の線を見る
  let { ink, line, w: lw } = some.length ? inkOf(v, T) : { ink: -1, line: i => on[i] && v.run[i] <= 24, w: 0 }, edge = lw, cr = lw;
  if (!some.length) { const bag = new Map(); let top = null; for (let i = AW * 4; i < n - AW * 4; i++) if (M[i] && on[i]) for (const o of [1, -1, AW, -AW]) if (v.sky[i - o] && on[i + o * 3]) { const j = i + o * 3, k = (d[j * 4] >> 4) << 8 | (d[j * 4 + 1] >> 4) << 4 | d[j * 4 + 2] >> 4, b = bag.get(k) || { c: 0, i: j, r: [] }; b.c++; b.r.push(v.run[j]); bag.set(k, b); if (!top || b.c > top.c) top = b; } if (top) { const r = top.r.sort((a, b) => a - b)[top.r.length >> 2]; if (r < 60) { ink = top.i; edge = Math.min(40, r); const lim = Math.max(24, r * 2.4 + 8); line = i => on[i] && (v.run[i] <= 24 || v.run[i] <= lim && v.near(top.i, i)); } } }
  const dt = some.length ? away(T) : new Float32Array(n).fill(1e6), dm = away(M), L = new Uint8Array(n), P = new Uint8Array(n); for (let i = 0; i < n; i++) { L[i] = !M[i] && line(i) ? 1 : 0; P[i] = M[i] || d[i * 4 + 3] > 0 && (L[i] || !on[i]) && dt[i] <= lw + 2.5 ? 1 : 0; }
  // 絵にのこす面 K（ぬっていない中も数える）。K のまわりの線は体のふちなので、のこす
  const K = new Uint8Array(n), nk = new Uint8Array(n); let kept = 0; for (let i = 0; i < n; i++) { K[i] = !v.sky[i] && !M[i] && !L[i] && (!on[i] || v.run[i] > 5) ? 1 : 0; nk[i] = 1 - K[i]; }
  { const c = away(nk), l = []; for (let i = 0; i < n; i++) if (c[i] > 4) l.push(i); const big = spread(n, l, j => K[j]); for (let i = 0; i < n; i++) { K[i] = big[i]; nk[i] = 1 - K[i]; kept += K[i]; } }   // 線のふちの、ぼやけた点は数えない
  const dk = kept ? away(K) : new Float32Array(n).fill(1e6);
  // どこにもつながらない、線の切れはし（とがった先など）も、部品の方へ
  { const seen = new Uint8Array(n); for (let i = 0; i < n; i++) if (on[i] && !P[i] && !seen[i] && dm[i] < lw * 4 + 8) { const c = spread(n, [i], j => on[j] && !P[j]); let k = 0; for (let j = 0; j < n; j++) if (c[j]) { seen[j] = 1; if (K[j] || dk[j] < 4) k++; } if (!k && c.count < Math.max(160, lw * lw * 8)) for (let j = 0; j < n; j++) if (c[j]) P[j] = 1; } }
  const ids = [], left = P.slice(); for (let i = 0; i < n; i++) if (left[i] && M[i]) { const c = spread(n, [i], j => left[j]); for (let j = 0; j < n; j++) if (c[j]) left[j] = 0; ids.push(c); }
  const gone = new Uint8Array(n), B = new Uint8Array(n); for (let i = 0; i < n; i++) { gone[i] = P[i] && (M[i] || dk[i] > lw + 1.4) ? 1 : 0; B[i] = !v.sky[i] && !gone[i] ? 1 : 0; }
  const mid = { x: 0, y: 0, c: 0 }; for (let i = 0; i < n; i += 7) if (B[i]) { mid.x += i % AW; mid.y += i / AW | 0; mid.c++; } const heart = mid.c ? [mid.x / mid.c, mid.y / mid.c] : [AW / 2, AH / 2];
  const sky = spread(n, rimOf(n).filter(i => !B[i]), j => !B[j]), solid = B.slice(); for (let i = 0; i < n; i++) if (gone[i] && !sky[i]) solid[i] = 1;
  for (const c of ids) {   // 体と接していた線の両はしを、体の丸みに近い弓なりでつなぐ
    let open = 0; for (let i = 0; i < n; i++) if (c[i] && gone[i] && sky[i]) open++; if (open < 30) continue;   // 体の中にある物は、もう全部うまっている
    const own = new Uint8Array(n); for (let i = 0; i < n; i++) own[i] = c[i] && M[i] ? 1 : 0; const dc = away(own), pts = []; for (let i = 0; i < n; i++) if (K[i] && dc[i] <= lw + 4) pts.push([i % AW, i / AW | 0]); if (pts.length < 8) continue;
    const few = pts.filter((v, k) => k % Math.ceil(pts.length / 260) === 0); let len = 0, a, b; for (const p of few) for (const q of few) { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (l > len) { len = l; a = p; b = q; } } if (len < 12) continue;
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len; let nx = -uy, ny = ux; if (((a[0] + b[0]) / 2 - heart[0]) * nx + ((a[1] + b[1]) / 2 - heart[1]) * ny < 0) { nx = -nx; ny = -ny; }
    const bite = Math.max(...few.map(p => -((p[0] - a[0]) * nx + (p[1] - a[1]) * ny))); if (bite < 4) continue; const up = Math.min(len * 0.2, bite);
    for (let i = 0; i < n; i++) if (c[i]) { const x = i % AW - a[0], y = (i / AW | 0) - a[1], t = x * ux + y * uy, h = x * nx + y * ny, k = t / len * 2 - 1; if (Math.abs(k) <= 1 && h <= up * (1 - k * k) + lw) solid[i] = 1; else if (!gone[i] && t > -lw * 2 && t < len + lw * 2 && h > lw * (Math.abs(k) <= 1 ? 1 : 0.6) && dk[i] > lw * 0.6) { gone[i] = 1; solid[i] = 0; } }
  }
  // 切り口のまわりの、小さなすきまやでこぼこをならす
  if (!some.length) cr = edge * 1.3 + 6; const zone = i => dm[i] <= cr * 2.5 + 12 && !v.sky[i]; for (const on1 of [1, 0]) { const R = cr * 0.8 + 5, a = new Uint8Array(n), f = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = solid[i] === on1 ? 1 : 0; const x = away(a); for (let i = 0; i < n; i++) f[i] = x[i] > R ? 1 : 0; const y = away(f); for (let i = 0; i < n; i++) if (solid[i] !== on1 && y[i] > R + 0.5 && zone(i) && (on1 || !K[i])) { solid[i] = on1; if (!on1) gone[i] = 1; } }
  const air = new Uint8Array(n); for (let i = 0; i < n; i++) air[i] = solid[i] ? 0 : 1; const da = away(air), deep = away(nk), src = new Int32Array(n).fill(-1), q = []; for (let i = 0; i < n; i++) if (deep[i] > 4 && deep[i] < 9) { src[i] = i; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h]; for (const j of [i - 1, i + 1, i - AW, i + AW]) if (j >= 0 && j < n && src[j] < 0 && (P[j] || zone(j) && !L[j] || K[j] && deep[j] <= 4)) { src[j] = src[i]; q.push(j); } }
  const made = [], lost = new Uint8Array(n); let k = 0;
  for (const c of ids) { const t = NUI.mk(AW, AH), g = t.getContext('2d'), im = g.createImageData(AW, AH); for (let i = 0; i < n; i++) if (c[i]) { const a = i * 4; im.data[a] = d[a]; im.data[a + 1] = d[a + 1]; im.data[a + 2] = d[a + 2]; im.data[a + 3] = d[a + 3]; } g.putImageData(im, 0, 0);
    const id = 'a' + Date.now().toString(36) + 'k' + k++, u = NUI.piece(id, t, (x, y) => !!solid[(y | 0) * AW + (x | 0)], heart); if (!u) continue; for (let i = 0; i < n; i++) if (c[i]) lost[i] = 1; made.push(asPart(id, u)); }
  if (!made.length) return made;
  const art2 = pg().getImageData(0, 0, AW, AH), o = art2.data, put = (i, e) => { for (let k = 0; k < 4; k++) o[i * 4 + k] = d[e * 4 + k]; };
  for (let i = 0; i < n; i++) {
    const rim = ink >= 0 && edge > 2 && solid[i] && da[i] <= edge + 1; if (lost[i]) { if (solid[i] && (gone[i] || da[i] > lw + 2)) { if (rim) put(i, ink); else if (src[i] >= 0) put(i, src[i]); else o[i * 4 + 3] = 0; } else if (gone[i]) o[i * 4 + 3] = 0; }
    else if (!solid[i] && gone[i]) o[i * 4 + 3] = 0;
    else if (rim && (dm[i] <= edge + 2 || zone(i) && !L[i])) put(i, ink); else if (solid[i] && !on[i] && zone(i) && src[i] >= 0) put(i, src[i]);   // 線のない所で切ったら、切り口にも、ふちの線をつける
  }
  { const ds = away(solid); for (let i = 0; i < n; i++) if (!solid[i] && ds[i] > 2 && dm[i] <= lw * 2.5 + 14) o[i * 4 + 3] = 0; }   // うすい消しのこしを、きれいにする
  const before = look32(pg().canvas); pg().putImageData(art2, 0, 0); keepLay(before, look32(pg().canvas), 'fix'); return made;
}
// はずれた部品を、ぴょこんと持ち上げて見せる（部品の場所の数値は変えない）
function hop(l) { if (calm) return; const t0 = performance.now(); const f = t => { const k = (t - t0) / 420; D.hop = k < 1 && D.tab === 'parts' && S.scr === 'draw' ? { l, y: -Math.sin(k * Math.PI) * 26 } : null; drawOv(); if (D.hop) requestAnimationFrame(f); }; requestAnimationFrame(f); }

/* ---- 4. 形をかえる ---- */
function openWarp() {
  const q = D.sel, A = q && NUI.ARTS[q.a]; if (!A || st) return; const e = q.s / A.n, r = q.r || 0, cs = Math.cos(r), sn = Math.sin(r), f = q.flip ? -1 : 1, d = A.c.getContext('2d').getImageData(0, 0, AW, AH).data, l = []; let x0 = AW, x1 = 0, y0 = AH, y1 = 0;
  const put = (u, v) => { const a = (u - A.px) * e * f, b = (v - A.py) * e; return { x: q.x + a * cs - b * sn, y: q.y + a * sn + b * cs }; }; for (let y = 0; y < AH; y += 2) for (let x = 0; x < AW; x += 2) if (d[(y * AW + x) * 4 + 3] > 60) { l.push(put(x, y)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (!l.length) return;
  // 細長い物は、まん中の線にそって5つ。それ以外は、まわりに8つ
  const mx = l.reduce((s, p) => s + p.x, 0) / l.length, my = l.reduce((s, p) => s + p.y, 0) / l.length; let a = 0, b = 0, c = 0; for (const p of l) { a += (p.x - mx) ** 2; b += (p.x - mx) * (p.y - my); c += (p.y - my) ** 2; } const th = Math.atan2(2 * b, a - c) / 2, k = Math.sqrt((a - c) ** 2 + 4 * b * b), thin = (a + c + k) / Math.max(1e-6, a + c - k) > 6.5, ux = Math.cos(th), uy = Math.sin(th), pts = [];
  if (thin) { const s = l.map(p => (p.x - mx) * ux + (p.y - my) * uy), lo = s.reduce((a, b) => Math.min(a, b)), hi = s.reduce((a, b) => Math.max(a, b)); for (const g of [0.03, 0.25, 0.5, 0.75, 0.97]) { const t = lerp(lo, hi, g), w = l.filter((p, j) => Math.abs(s[j] - t) < (hi - lo) * 0.05); if (w.length) pts.push({ x: w.reduce((s, p) => s + p.x, 0) / w.length, y: w.reduce((s, p) => s + p.y, 0) / w.length }); } }
  else for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; let best = null, m = -1; for (const p of l) { const x = p.x - mx, y = p.y - my, h = Math.hypot(x, y); if (Math.abs(turnOf(Math.atan2(y, x) - t)) < 0.2 && h > m) { m = h; best = p; } } if (best) pts.push({ ...best }); }
  D.warp = { q, m: mates(q), A, d, put, thin, box: [x0 - 3, y0 - 3, x1 + 4, y1 + 4], p0: pts, pts: pts.map(p => ({ ...p })), c: NUI.mk(AW, AH) }; warpDraw(); sfx('tag', 0.7); ui();
}
// 点を通るなめらかな線。u 番目の点の場所と、そこでの向き
function flow(P, u) { const n = P.length - 1, i = clamp(Math.floor(u), 0, n - 1), t = u - i, at = k => k < 0 ? { x: 2 * P[0].x - P[1].x, y: 2 * P[0].y - P[1].y } : k > n ? { x: 2 * P[n].x - P[n - 1].x, y: 2 * P[n].y - P[n - 1].y } : P[k], [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(at), q = clamp(t, 0, 1), o = {}; for (const k of ['x', 'y']) { const m = (c[k] - a[k]) / 2, w = (d[k] - b[k]) / 2, A = 2 * b[k] - 2 * c[k] + m + w, B = 3 * c[k] - 3 * b[k] - 2 * m - w; o[k] = ((A * q + B) * q + m) * q + b[k]; o['d' + k] = (3 * A * q + 2 * B) * q + m; o[k] += o['d' + k] * (t - q); } const l = Math.hypot(o.dx, o.dy) || 1; o.dx /= l; o.dy /= l; return o; }
// 点の動きを、まわりへなめらかに広げる。細長い物は、太さを変えずに線にそって曲げ、ほかは自由にのばす
function warpFn(p0, p1, thin) {
  if (thin) { const n = p0.length - 1, ax = p0[n].x - p0[0].x, ay = p0[n].y - p0[0].y, pr = p0.map(p => (p.x - p0[0].x) * ax + (p.y - p0[0].y) * ay); return (x, y) => { const s = (x - p0[0].x) * ax + (y - p0[0].y) * ay; let i = 0; while (i < n - 1 && s > pr[i + 1]) i++; const u = i + (s - pr[i]) / (pr[i + 1] - pr[i] || 1), a = flow(p0, u), b = flow(p1, u), X = x - a.x, Y = y - a.y, f = X * a.dx + Y * a.dy, g = Y * a.dx - X * a.dy; return { x: b.x + b.dx * f - b.dy * g, y: b.y + b.dy * f + b.dx * g }; }; }
  return (x, y) => {
    let W = 0, px = 0, py = 0, qx = 0, qy = 0; const w = p0.map((p, i) => { const k = 1 / ((p.x - x) ** 2 + (p.y - y) ** 2 + 0.01); W += k; px += p.x * k; py += p.y * k; qx += p1[i].x * k; qy += p1[i].y * k; return k; }); px /= W; py /= W; qx /= W; qy /= W; const X = x - px, Y = y - py;
    let a = 0, b = 0, c = 0, e = 0, f = 0, g = 0, h = 0; p0.forEach((p, i) => { const u = p.x - px, v = p.y - py, s = p1[i].x - qx, t = p1[i].y - qy, k = w[i]; a += k * u * u; b += k * u * v; c += k * v * v; e += k * u * s; f += k * v * s; g += k * u * t; h += k * v * t; }); const D0 = a * c - b * b || 1e-6, i = (c * X - b * Y) / D0, j = (a * Y - b * X) / D0; return { x: qx + i * e + j * f, y: qy + i * g + j * h };
  };
}
const WN = 22, warpNet = w => { const f = warpFn(w.p0, w.pts, w.thin), [x0, y0, x1, y1] = w.box, V = []; for (let j = 0; j <= WN; j++) for (let i = 0; i <= WN; i++) { const u = lerp(x0, x1, i / WN), v = lerp(y0, y1, j / WN), p = w.put(u, v), q = f(p.x, p.y); V.push([q.x, q.y, u, v]); } return V; };
// ゆがめた絵を描く。紙の (cx, cy) をまん中に、k 倍で
function warpPaint(w, V, cv, cx = AW / 2, cy = AH / 2, k = 1) {
  const N = WN, P = V.map(([x, y, u, v]) => [(x - cx) * k + AW / 2, (y - cy) * k + AH / 2, u, v]), g = cv.getContext('2d'), im = g.createImageData(AW, AH), o = im.data, d = w.d;
  const tri = (A, B, C) => {
    const det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(det) < 1e-6) return; const ya = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), yb = Math.min(AH - 1, Math.floor(Math.max(A[1], B[1], C[1]))), xa = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), xb = Math.min(AW - 1, Math.floor(Math.max(A[0], B[0], C[0])));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const b = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / det, c = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / det; if (b < -1e-4 || c < -1e-4 || b + c > 1.0001) continue; const u = A[2] + b * (B[2] - A[2]) + c * (C[2] - A[2]), v = A[3] + b * (B[3] - A[3]) + c * (C[3] - A[3]), U = Math.floor(u), Q = Math.floor(v); if (U < 0 || Q < 0 || U >= AW - 1 || Q >= AH - 1) continue;
      const fu = u - U, fv = v - Q, s = (Q * AW + U) * 4, i = (y * AW + x) * 4, w0 = d[s + 3] * (1 - fu) * (1 - fv), w1 = d[s + 7] * fu * (1 - fv), s2 = s + AW * 4, w2 = d[s2 + 3] * (1 - fu) * fv, w3 = d[s2 + 7] * fu * fv, a = w0 + w1 + w2 + w3; if (a > o[i + 3]) { for (let h = 0; h < 3; h++) o[i + h] = (d[s + h] * w0 + d[s + 4 + h] * w1 + d[s2 + h] * w2 + d[s2 + 4 + h] * w3) / a; o[i + 3] = a; }
    }
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = P[j * (N + 1) + i], b = P[j * (N + 1) + i + 1], c = P[(j + 1) * (N + 1) + i], e = P[(j + 1) * (N + 1) + i + 1]; tri(a, b, c); tri(b, e, c); } g.putImageData(im, 0, 0);
}
function warpDraw() { const w = D.warp; warpPaint(w, warpNet(w), w.c); }
function drawWarp() { const w = D.warp, z = fine1(); og.save(); og.shadowColor = '#3a1c10b0'; og.shadowBlur = 5; og.drawImage(w.c, 0, 0); if (w.m.length > 1) { og.translate(AW, 0); og.scale(-1, 1); og.drawImage(w.c, 0, 0); } og.restore(); og.strokeStyle = '#f2688a'; og.lineWidth = 2.5 * z; og.setLineDash([7, 6]); og.beginPath(); w.pts.forEach((p, i) => og[i ? 'lineTo' : 'moveTo'](p.x, p.y)); if (!w.thin) og.closePath(); og.stroke(); og.setLineDash([]); for (const p of w.pts) knobAt(p, z * 1.2); }
function warpDown(p, e) { const w = D.warp; let k = -1, m = 44 * fine1(); w.pts.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < m) { m = d; k = i; } }); if (k < 0) { note('丸い点を、引っぱってね'); return; } st = { id: e.pointerId, warp: k, dx: w.pts[k].x - p.x, dy: w.pts[k].y - p.y, was: w.pts.map(q => ({ ...q })) }; }
// となりの点も少しついてくるので、なめらかな形になる
function warpMove(p) { const w = D.warp, s = st, n = s.was.length, a = s.was[s.warp], mx = clamp(p.x + s.dx, 4, AW - 4) - a.x, my = clamp(p.y + s.dy, 4, AH - 4) - a.y; w.pts = s.was.map((q, i) => { const d = w.thin ? Math.abs(i - s.warp) : Math.min(Math.abs(i - s.warp), n - Math.abs(i - s.warp)), k = w.thin ? Math.max(0, 1 - d / Math.max(s.warp, n - 1 - s.warp)) ** 2 : [1, 0.25][d] || 0; return { x: q.x + mx * k, y: q.y + my * k }; }); if (s.wait) return; s.wait = 1; requestAnimationFrame(() => { s.wait = 0; if (D.warp === w) { warpDraw(); drawOv(); } }); }
function endWarp(ok) {
  const w = D.warp, q = w.q; D.warp = null; if (!ok || w.pts.every((p, i) => Math.hypot(p.x - w.p0[i].x, p.y - w.p0[i].y) < 1)) { sfx('btn', 0.6); ui(); return; }
  const V = warpNet(w), lim = (k, f) => V.reduce((a, p) => f(a, p[k]), V[0][k]), ax = lim(0, Math.min), bx = lim(0, Math.max), ay = lim(1, Math.min), by = lim(1, Math.max), cx = (ax + bx) / 2, cy = (ay + by) / 2, k = Math.min(4, 560 / Math.max(bx - ax, by - ay, 1)), cv = NUI.mk(AW, AH); warpPaint(w, V, cv, cx, cy, k);
  const bk = (x, y) => [(x - AW / 2) / k + cx, (y - AH / 2) / k + cy], body = bodyOf(), b = D.side; let hx = 0, hy = 0, n = 0; for (let y = 0; y < AH; y += 12) for (let x = 0; x < AW; x += 12) if (body.on(b, x, y)) { hx += x; hy += y; n++; }
  const id = 'a' + Date.now().toString(36) + 'w', u = NUI.piece(id, cv, (x, y) => body.on(b, ...bk(x, y)), n ? [(hx / n - cx) * k + AW / 2, (hy / n - cy) * k + AH / 2] : [AW / 2, AH / 2]); if (!u) { note(WORDS.tooSmall); ui(); return; }
  const [X, Y] = bk(u.x, u.y); keepUndo(); for (const p of w.m) { delete p.g; Object.assign(p, { a: id, x: p === q ? X : AW - X, y: Y, s: u.s / k, r: 0, flip: p === q ? 0 : 1 }); } sfx('part', 0.9); ui();
}

/* ---- コピーして、はる ---- */
function openStamp() { const q = D.sel; if (!q || st) return; const m = mates(q); D.stamp = { q: JSON.parse(JSON.stringify(q)), two: m.length > 1 && JSON.parse(JSON.stringify(m.find(p => p !== q))), n: 0 }; D.sel = null; sfx('tag', 0.7); ui(); }
function stampDown(p, e) {
  const s = D.stamp, id = Date.now() + s.n++, q = { ...JSON.parse(JSON.stringify(s.q)), x: clamp(p.x, 6, AW - 6), y: clamp(p.y, 6, AH - 6) }; keepUndo(); delete q.pid; D.parts.push(q); if (s.two && D.sym && Math.abs(p.x - AW / 2) > 16) { q.pid = id; D.parts.push({ ...JSON.parse(JSON.stringify(s.two)), x: AW - q.x, y: q.y, pid: id }); }
  st = { id: e.pointerId, part: q, dx: q.x - p.x, dy: q.y - p.y }; sfx('part', 0.9); ui();
}
