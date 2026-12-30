/* ==== ぬいぐるみの部屋：棚の子たちが暮らす。家具は、落書きから作る ====
   子も家具も、本物のぬいぐるみを写した絵（棚の写しと同じ物）を置いている。
   場所は、部屋の絵（たて長 2:3）の中の割合で持つ：x は左から、v は上から（足もとの高さ）。 */
const RM = { id: 'pink', items: [], pos: {}, night: false, kids: [], sel: null, drag: null, t: 0, view: null, img: {}, ready: false, unit: 0.13 };
const { openRoom, kaguDone, sewKagu, cutKagu, drawRoom, selectRoom, putRoom, needRooms, roomShot } = (() => {   // ほかの所と名前がぶつからないように、囲っておく
const roomOf = () => ROOMS.find(r => r.id === RM.id) || ROOMS[0];

// 部屋の中身は、棚とは別の入れ物（IndexedDB）にしまう。棚の子の場所をうばわないため
const rdb = new Promise(ok => { try { const r = indexedDB.open('nui-room', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch (e) { ok(null); } });
const rdbGet = async () => { const d = await rdb; if (!d) return null; return new Promise(ok => { const r = d.transaction('s').objectStore('s').get('room'); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); };
let saveT = 0; function saveRoom() { clearTimeout(saveT); saveT = setTimeout(putRoom, 250); }
async function putRoom() { if (!RM.ready) return; for (const k of RM.kids) RM.pos[k.id] = { x: k.x, v: k.v, s: k.s, flip: k.flip, on: k.on ? k.on.id : 0, ox: k.ox, oy: k.oy }; const d = await rdb; if (!d) return; try { d.transaction('s', 'readwrite').objectStore('s').put({ id: RM.id, night: RM.night, items: RM.items.map(({ id, u, w, h, x, v, s, flip, flat }) => ({ id, u, w, h, x, v, s, flip, flat })), pos: RM.pos }, 'room'); } catch (e) {} }
addEventListener('pagehide', () => { if (S.scr === 'room') putRoom(); });

let roomJs = null; const needRooms = () => roomJs = roomJs || new Promise(ok => { const e = document.createElement('script'); e.src = 'rooms.js?v=1'; e.onload = async () => { await Promise.all(ROOMS.map(async r => { RM.img[r.id] = await load(ROOM_DATA[r.id]); })); ok(); }; e.onerror = () => { roomJs = null; ok(); }; document.head.append(e); });
const tell = (s, sec = 3.2) => { $('roomSay').textContent = s; $('roomSay').classList.add('on'); clearTimeout(tell.t); tell.t = setTimeout(() => $('roomSay').classList.remove('on'), sec * 1000); };
const F = () => roomOf().f + 0.03, far = v => lerp(0.82, 1.16, clamp((v - roomOf().f) / (1 - roomOf().f), 0, 1));   // 手前の物ほど、すこし大きい

async function openRoom(from) {
  RM.from = from || RM.from || 'title'; sfx('btn', 0.6); select(null); $('roomlist').classList.remove('on'); go('room'); needKanji(); needTune(); audioInit();
  const [got] = await Promise.all([RM.ready ? null : rdbGet(), needRooms()]);
  if (!RM.ready) { RM.ready = true; if (got) { RM.id = got.id; RM.night = !!got.night; RM.items = got.items; RM.pos = got.pos || {}; } else if (typeof ROOM_START !== 'undefined') RM.items = ROOM_START.map((q, i) => ({ id: i + 1, s: 1, flip: false, flat: false, ...q })); }
  if (locked(roomOf())) RM.id = 'pink'; await Promise.all(RM.items.map(async q => { if (!q.im) q.im = await load(q.u); })); RM.items = RM.items.filter(q => q.im);
  const old = RM.kids; RM.kids = []; const list = rack.filter(r => r.thumb);
  for (let i = 0; i < list.length; i++) {
    const r = list[i], p = RM.pos[r.id] || {}, im = await load(r.thumb.u); if (!im) continue; const k = { id: r.id, r, im, m: r.thumb.m, x: p.x, v: p.v, s: p.s || 1, flip: !!p.flip, on: RM.items.find(q => q.id === p.on) || null, ox: p.ox || 0, oy: p.oy || 0, z: 0, vz: 0, sq: { v: 1, s: 0 }, bend: { v: 0, s: 0 }, turn: 1, rest: 1 + Math.random() * 4, go: null, ph: Math.random() * 9, name: 0, love: 0, n: i, lie: 0 };
    if (k.x == null) { let best = -1; for (let j = 0; j < 40; j++) { const x = lerp(0.17, 0.83, Math.random()), v = lerp(F() + 0.03, 0.95, Math.random()), d = Math.min(1, ...RM.kids.map(q => Math.hypot(q.x - x, (q.v - v) * 1.6)), ...RM.items.filter(q => !q.flat && !wallQ(q)).map(q => Math.hypot(q.x - x, (q.v - v) * 1.6))); if (d > best) { best = d; k.x = x; k.v = v; } } if (old.length) k.z = 0.5; } k.v = Math.max(k.v, F()); RM.kids.push(k);
  }
  drawRoomUi(); sizeRoom(); if (!RM.kids.length) tell('棚に子がいると、ここで暮らします', 5); else if (!got && !old.length) tell('引っぱると、好きな所に置けるよ', 5); if (!RM.run) { RM.run = true; RM.prev = 0; requestAnimationFrame(roomLoop); }
}
function sizeRoom() { const c = $('roomCv'), b = $('roomBox'), d = Math.min(2, devicePixelRatio || 1), w = Math.round(b.clientWidth * d), h = Math.round(b.clientHeight * d); if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } }
function viewOf(W, H, k = 0.72) { const w = Math.max(W, H / 1.5), h = w * 1.5; return { w, h, x: (W - w) / 2, y: (H - h) * k }; }

/* ---- 暮らし：考えて、はねて歩いて、だれかに会う ---- */
function roomLoop(now) {
  if (S.scr !== 'room') { RM.run = false; return; } requestAnimationFrame(roomLoop); if (document.hidden) { RM.prev = now; return; } const dt = Math.min(0.05, (now - (RM.prev || now)) / 1000); RM.prev = now; live(dt); if (mov) return; sizeRoom(); const c = $('roomCv'); drawRoom(c.getContext('2d'), c.width, c.height, true);
}
const half = k => k.m * 0.36 * RM.unit * k.s;
function live(dt) {
  RM.t += dt; const [a, b] = [0.13, 0.87], dancing = !!S.dance;
  for (const k of RM.kids) {
    k.name = Math.max(0, k.name - dt); k.love = Math.max(0, k.love - dt); const held = RM.drag && RM.drag.o === k;
    if (held) { k.bend.s += ((-RM.drag.vx * 0.9 - k.bend.v) * 90 - k.bend.s * 7) * dt; k.bend.v = clamp(k.bend.v + k.bend.s * dt, -0.5, 0.5); RM.drag.vx *= Math.exp(-dt * 9); k.go = null; k.sq.v = lerp(k.sq.v, 1.05, 0.2); k.lie = 0; continue; }
    if (k.on && !RM.items.includes(k.on)) { k.on = null; k.z = 0.1; k.v = Math.max(k.v, F()); }
    if (k.z > 0 || k.vz) { k.vz -= 3.4 * dt; k.z += k.vz * dt; if (k.z <= 0) { k.z = 0; k.sq.s = clamp(k.vz * 5, -4, 0); if (k.vz < -0.9) sfx('land', 0.4, 1.1, 0.15); k.vz = 0; } }
    const sleep = RM.night && !dancing; k.lie = lerp(k.lie, sleep && !k.name ? 1 : 0, 1 - Math.exp(-dt * 4));
    if (k.go && !dancing && !sleep) { const dx = k.go.x - k.x, dv = k.go.v - k.v, d = Math.hypot(dx, dv * 1.4); k.turn = lerp(k.turn, dx < 0 ? -1 : 1, 0.12); if (k.z <= 0) { if (d < 0.012) { const w = k.go.w; k.go = null; k.rest = 2 + Math.random() * 6; if (w && !w.go && Math.hypot(w.x - k.x, w.v - k.v) < 0.4) for (const q of [k, w]) { q.vz = 0.62; q.z = 1e-4; q.love = 1.8; } } else { k.vz = 0.36; k.z = 1e-4; k.sq.s = 1.2; k.st = [dx, dv].map(e => e * Math.min(1, 0.05 / d) / 0.212); } } if (k.go && k.z > 0 && k.st) { k.x += k.st[0] * dt; k.v += k.st[1] * dt; } }
    else if (!dancing && !sleep && !k.on && k.z <= 0) { k.rest -= dt; if (k.rest <= 0) think(k, a, b); }
    k.x = clamp(k.x, 0.05, 0.95); if (!k.on) k.v = clamp(k.v, F(), 0.975); spring(k.sq, 1, 190, 9, dt); k.sq.v = clamp(k.sq.v, 0.6, 1.35); spring(k.bend, 0, 90, 6, dt);
  }
}
function think(k, a, b) {
  const near = RM.kids.filter(q => q !== k && !q.on && !q.go), w = near.length && Math.random() < 0.4 ? pickOne(near) : null; k.rest = 2 + Math.random() * 5; if (Math.random() < 0.25) { k.bend.s = Math.random() < 0.5 ? 1.6 : -1.6; return; }
  for (let i = 0; i < 14; i++) { const side = w && w.x < k.x ? 1 : -1, x = w ? w.x + side * (half(w) + half(k)) : clamp(k.x + (Math.random() - 0.5) * 0.6, a, b), v = w ? clamp(w.v + 0.004, F(), 0.97) : lerp(F() + 0.02, 0.95, Math.random()); if (x < a || x > b) return; if (RM.kids.every(q => q === k || q === w || q.on || Math.hypot(q.x - x, (q.v - v) * 1.6) > (half(q) + half(k)) * 0.8)) { k.go = { x, v, w }; return; } }
}

/* ---- 描く ---- */
// 1体を、横に細く切って少しずつずらしながら描く（まがる・かしげる）
function puppet(g, im, x, y, w, foot, o) {
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); g.scale((o.flip ? -1 : 1) * (o.turn ?? 1) / Math.sqrt(o.sq || 1), o.sq || 1); const b = (o.bend || 0) * w * (o.flip ? -1 : 1), top = -w * foot;
  if (Math.abs(b) < 0.6) g.drawImage(im, -w / 2, top, w, w); else { const N = Math.min(48, Math.max(12, Math.ceil(Math.abs(b) / 1.2) + 10)), sh = im.height / N; for (let i = 0; i < N; i++) { const t = clamp(1 - (i + 0.5) / N - (1 - foot), 0, 1); g.drawImage(im, 0, i * sh, im.width, sh, -w / 2 + b * t * t, top + w * i / N, w, w / N + 0.7); } } g.restore();
}
function shade(g, x, y, r, a) { g.save(); g.translate(x, y); g.scale(1, 0.26); const d = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r); d.addColorStop(0, `rgba(74,42,30,${a})`); d.addColorStop(1, 'rgba(74,42,30,0)'); g.fillStyle = d; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); }
const heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.1, x, y - s * 0.3); g.bezierCurveTo(x + s * 0.8, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); g.fill(); };
// 家具の大きさ（部屋の絵のはばを1として）。w・h は描いた物の大きさ
const boxOf = q => { const k = RM.unit * q.s * (q.v > F() - 0.015 ? far(q.v) : 0.9); return { w: q.w * k, h: q.h * k / 1.5 }; };
const wallQ = q => q.v <= F() - 0.015;
function seat(k) { if (!k.on) return; const b = boxOf(k.on); k.x = k.on.x + k.ox * b.w; k.v = k.on.v + k.oy * b.h; }
function drawRoom(g, W, H, ui, V = viewOf(W, H, ui ? 0.72 : 0.95)) {
  const im = RM.img[roomOf().id]; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.fillStyle = '#f3d9d6'; g.fillRect(0, 0, W, H); if (im) g.drawImage(im, V.x, V.y, V.w, V.h);
  const X = x => V.x + x * V.w, Y = v => V.y + v * V.h, b0 = S.dance ? beat() : 0; RM.kids.forEach(seat);
  const item = q => { const b = boxOf(q), w = b.w * V.w, h = b.h * V.h, x = X(q.x), y = Y(q.v), wall = wallQ(q); g.save(); if (wall) { g.shadowColor = '#4a2a1e55'; g.shadowBlur = w * 0.05; g.shadowOffsetX = w * 0.02; g.shadowOffsetY = w * 0.035; } else if (!q.flat) shade(g, x, y - h * 0.02, w * 0.56, 0.34); g.translate(x, y); if (q.flat && !wall) { g.scale(1, 0.55); } if (q.flip) g.scale(-1, 1); g.drawImage(q.im, -w / 2, -h, w, h); g.restore(); if (ui && RM.sel === q) ring(x, y, w, q.flat && !wall ? h * 0.55 : h); };
  const ring = (x, y, w, h) => { g.save(); g.strokeStyle = '#f2688a'; g.lineWidth = V.w * 0.006; g.setLineDash([V.w * 0.018, V.w * 0.012]); g.beginPath(); g.roundRect(x - w / 2 - 4, y - h - 4, w + 8, h + 8, V.w * 0.03); g.stroke(); g.restore(); };
  const kid = k => {
    const f = k.on ? far(k.on.v) : far(k.v), w = k.m * RM.unit * k.s * f * V.w, foot = 1 - 0.15 / k.m, x = X(k.x), y = Y(k.v), held = RM.drag && RM.drag.o === k; let o = { sq: k.sq.v, bend: k.bend.v, flip: k.flip }, up = k.z * V.w * 0.45;
    if (S.dance && !held) { const l = ['yura', 'pyon', 'aruku', 'kuru', 'te'], d = danceOf(l[k.n % l.length], b0, 1, 1), t = Math.min(1, b0 / 2); if (l[k.n % l.length] === 'te') d.bend = 0.12 * Math.sin(Math.PI * b0) ; o.bend += ((d.bend || 0) + (d.head || 0) * 0.35) * t * 1.7; o.sq *= 1 + ((d.sq || 1) - 1) * t * 1.9; up += (d.y || 0) * w * 1.1 * t; if (l[k.n % l.length] === 'kuru') {   /* 写した絵なので、細くせず、はねながら向きだけ変える */ const c = Math.cos(d.yaw || 0); o.turn = Math.sign(c || 1) * Math.max(0.8, Math.abs(c)); } }
    else if (!held && !k.go) { const br = Math.sin(RM.t * 1.7 + k.ph); o.sq *= 1 + br * 0.008; o.bend += Math.sin(RM.t * 0.8 + k.ph) * 0.008; }
    if (held) up += V.w * 0.03; const lie = smooth(0, 1, k.lie), side = k.n % 2 ? -1 : 1; if (lie > 0.01) { o.rot = side * lie * 1.36; o.sq *= 1 + Math.sin(RM.t * 1.5 + k.ph) * 0.012; }
    if (!k.on || held) shade(g, x, y - w * 0.01, w * 0.42 * (1 + lie * 0.25) / (1 + up / w * 1.2), 0.36 / (1 + up / w * 2)); puppet(g, k.im, x - side * lie * w * 0.34, y - up - lie * w * 0.17, w, foot, o);
    if (k.love > 0) { const a = Math.min(1, k.love * 1.5); g.fillStyle = `rgba(242,104,138,${a})`; heart(g, x, y - w * foot * 0.98 - (1.8 - k.love) * w * 0.12, w * 0.07); }
    if (ui && RM.sel === k) ring(x, y - up, w * 0.86, w * foot * 0.96);
    if (ui && k.name > 0) tag(nameOf(k.r), x, y - w * foot - V.w * 0.03, Math.min(1, k.name * 3));
  };
  const tag = (s, x, y, a) => { const fs = V.w * 0.042; g.save(); g.globalAlpha = a; g.font = `${fs}px "RnHand"`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width + fs * 1.1; x = clamp(x, w / 2 + 6, W - w / 2 - 6); y = Math.max(fs, y); g.translate(x, y); g.rotate(-0.025); g.shadowColor = '#5a2f3a55'; g.shadowBlur = 8; g.fillStyle = '#fff7c9'; g.fillRect(-w / 2, -fs * 0.8, w, fs * 1.6); g.shadowColor = 'transparent'; g.fillStyle = '#5a3f38'; g.fillText(s, 0, fs * 0.08); g.restore(); };
  RM.items.filter(wallQ).forEach(item); RM.items.filter(q => !wallQ(q) && q.flat).forEach(item);
  const sitV = k => k.on ? k.on.v + 0.0005 : k.v, all = [...RM.items.filter(q => !wallQ(q) && !q.flat).map(q => [q.v, item, q]), ...RM.kids.filter(k => !(RM.drag && RM.drag.o === k)).map(k => [sitV(k), kid, k])].sort((a, b) => a[0] - b[0]); all.forEach(([, f, o]) => f(o)); if (RM.drag && RM.kids.includes(RM.drag.o)) kid(RM.drag.o);
  if (RM.night) { g.save(); g.globalCompositeOperation = 'multiply'; const d = g.createLinearGradient(0, V.y, 0, V.y + V.h); d.addColorStop(0, '#7f8bd0'); d.addColorStop(1, '#a79fd6'); g.fillStyle = d; g.fillRect(0, 0, W, H); g.restore(); if (!S.dance) RM.kids.forEach(k => { if (k.lie < 0.8) return; const p = (RM.t * 0.35 + k.ph) % 1; g.save(); g.globalAlpha = Math.sin(Math.PI * p) * 0.9; g.fillStyle = '#fff'; g.font = `${V.w * (0.035 + p * 0.02)}px "RnPop"`; g.fillText('z', X(k.x) + V.w * (0.03 + p * 0.04), Y(k.v) - V.w * (0.17 + p * 0.09)); g.restore(); }); }
}

/* ---- さわる：引っぱって置く・押すと返事をする ---- */
const cv0 = $('roomCv'), spot = e => { const r = cv0.getBoundingClientRect(), V = viewOf(r.width, r.height); return { x: (e.clientX - r.left - V.x) / V.w, v: (e.clientY - r.top - V.y) / V.h }; };
function hit(p) {
  const kids = [...RM.kids].reverse().sort((a, b) => (b.on ? b.on.v + 0.001 : b.v) - (a.on ? a.on.v + 0.001 : a.v)), inK = k => { const f = k.on ? far(k.on.v) : far(k.v), w = k.m * RM.unit * k.s * f, h = w / 1.5; if (k.lie > 0.5) return Math.abs(p.x - k.x) < w * 0.45 && p.v < k.v + 0.01 && p.v > k.v - h * 0.6; return Math.abs(p.x - k.x) < w * 0.36 && p.v < k.v + 0.012 && p.v > k.v - h * 0.95; }, inQ = q => { const b = boxOf(q), h = q.flat && !wallQ(q) ? b.h * 0.55 : b.h; return Math.abs(p.x - q.x) < Math.max(0.04, b.w / 2) && p.v < q.v + 0.01 && p.v > q.v - Math.max(0.03, h); };
  const k = kids.find(inK), qs = [...RM.items].sort((a, b) => (a.flat - b.flat) || b.v - a.v), q = qs.find(inQ); if (k && q && !q.flat && !k.on && q.v > k.v + 0.004) return q; return k || q || null;
}
cv0.addEventListener('pointerdown', e => { if (RM.drag) return; $('roomlist').classList.remove('on'); const p = spot(e), o = hit(p); if (!o) { select(null); return; } try { cv0.setPointerCapture(e.pointerId); } catch (x) {} RM.drag = { o, id: e.pointerId, dx: o.x - p.x, dv: o.v - p.v, x0: e.clientX, y0: e.clientY, moved: false, vx: 0, px: p.x }; cv0.classList.add('hold'); if (RM.kids.includes(o)) sfx('poke', 0.5); e.preventDefault(); });
cv0.addEventListener('pointermove', e => { const d = RM.drag; if (!d || d.id !== e.pointerId) return; if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return; const o = d.o, p = spot(e); if (!d.moved) { d.moved = true; if (o.on) { o.on = null; } sfx('pick', 0.5); } d.vx = clamp(d.vx + (p.x - d.px) * 9, -0.5, 0.5); d.px = p.x; o.x = clamp(p.x + d.dx, 0.04, 0.96); o.v = clamp(p.v + d.dv, 0.12, 0.985); });
// 家具の上に落とした時、足がのる高さ（絵のある所まで、下へさがす）。家具のたて幅を1として、足もとから上がマイナス
function seatOf(q, ox, oy) {
  const c = q.px = q.px || (() => { const k = NUI.mk(q.im.width, q.im.height), g = k.getContext('2d'); g.drawImage(q.im, 0, 0); return g.getImageData(0, 0, k.width, k.height); })(), x = clamp(Math.round(((q.flip ? -ox : ox) + 0.5) * c.width), 0, c.width - 1);
  for (let y = Math.max(0, Math.round((1 + oy) * c.height)); y < c.height * 0.8; y++) if (c.data[(y * c.width + x) * 4 + 3] > 120) return Math.min(-0.2, (y + c.height * 0.05) / c.height - 1); return null;
}
const letDown = e => {
  const d = RM.drag; if (!d || d.id !== e.pointerId) return; RM.drag = null; cv0.classList.remove('hold'); const o = d.o, kid = RM.kids.includes(o);
  if (!d.moved) { select(o); if (kid) { o.name = 2.6; o.lie = 0; if (o.z <= 0) { o.vz = 0.62; o.z = 1e-4; } sfx('poke', 0.45, 1 + (o.n % 5) * 0.06, 0.1); } return; }
  if (kid) { let sit = null; const q = [...RM.items].filter(q => !(q.flat && !wallQ(q))).sort((a, b) => b.v - a.v).find(q => { const b = boxOf(q); return Math.abs(o.x - q.x) < b.w * 0.5 && o.v < q.v - b.h * 0.22 && o.v > q.v - b.h - 0.06 && (sit = seatOf(q, (o.x - q.x) / b.w, (o.v - q.v) / b.h)) != null; }); if (q) { const b = boxOf(q); o.on = q; o.ox = (o.x - q.x) / b.w; o.oy = sit; o.z = Math.max(0, ((q.v + sit * b.h) - o.v) * 1.5 / 0.45); o.sq.s = -2.5; sfx('land', 0.4); } else { const v = Math.max(o.v, F()); o.z = Math.max(0.05, (v - o.v) * 1.5 / 0.45); o.v = v; o.vz = 0; } o.rest = 3 + Math.random() * 4; } else sfx('part', 0.5);
  if (RM.sel && RM.sel !== o) select(null); saveRoom();
};
cv0.addEventListener('pointerup', letDown); cv0.addEventListener('pointercancel', letDown);
function select(o) { RM.sel = o; const kid = o && RM.kids.includes(o); $('room').classList.toggle('sel', !!o); $('room').classList.toggle('doll', !!kid); $('rsDel').classList.remove('ask'); $('rsDel').textContent = 'すてる'; if (o && !kid) $('rsFlat').textContent = o.flat ? '立てる' : '床にしく'; }
const grow = k => { const o = RM.sel; if (!o) return; o.s = clamp(o.s * k, 0.35, RM.kids.includes(o) ? 1.8 : 3.2); if (o.sq) o.sq.s = k > 1 ? 2 : -2; sfx('part', 0.5, k > 1 ? 1.1 : 0.9); saveRoom(); };
$('rsBig').onclick = () => grow(1.15); $('rsSmall').onclick = () => grow(1 / 1.15); $('rsFlip').onclick = () => { if (!RM.sel) return; RM.sel.flip = !RM.sel.flip; sfx('part', 0.5); saveRoom(); };
$('rsFlat').onclick = () => { const o = RM.sel; if (!o) return; o.flat = !o.flat; if (o.flat && wallQ(o)) o.v = F() + 0.12; sfx('part', 0.5); select(o); saveRoom(); };
$('rsDel').onclick = () => { const o = RM.sel; if (!o) return; if (!$('rsDel').classList.contains('ask')) { $('rsDel').classList.add('ask'); $('rsDel').textContent = 'すてる？'; sfx('pick', 0.6); return; } RM.items = RM.items.filter(q => q !== o); select(null); sfx('trash', 0.6); saveRoom(); };
$('rsOpen').onclick = () => { const k = RM.sel; if (!k) return; leaveRoom(); revive(k.r); };

/* ---- 家具を描く：いつもの紙に描いた絵を、同じしくみでぬいぐるみの布にして、部屋に置く ---- */
const ROOM_MAX = 24;
$('rmDraw').onclick = () => { if (RM.items.length >= ROOM_MAX) { tell(`家具は${ROOM_MAX}こまで。どれかを押して、すててね`); sfx('undo', 0.5); return; } leaveRoom(); if (RM.from === 'shelf') RM.from = 'title'; toDraw(true, true); };
function sewKagu(src, puff = 0.55) {
  const n = NUI.make({ art: src, parts: [], cloth: CLOTHS[0], edge: 'keep' }); if (!n) return null; setNui(n); n.puff(puff); n.u.uFur.value = n.furMax; const t = thumb(true); clearNui(); return t;
}
async function kaguDone() {
  const t = sewKagu(art); if (!t) { note(PAGE[0].drawn ? WORDS.tooSmall : WORDS.empty); sfx('undo', 0.6); return; } const q = await cutKagu(t); q.id = Date.now(); q.x = 0.5; q.v = 0.95; q.s = 1; q.flip = q.flat = false; RM.items.push(q); S.kagu = false; await openRoom(); saveRoom(); select(q); sfx('shop', 0.6); tell('できた！ かべにも、かざれるよ', 4.5);
}
// 写した絵から、まわりのすき間を切り落とす
async function cutKagu(t) {
  const im = await load(t.u), c = NUI.mk(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = 0, y0 = c.height, y1 = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { a = Math.min(a, x); b = Math.max(b, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = b - a + 1, h = y1 - y0 + 1, o = NUI.mk(w, h); o.getContext('2d').drawImage(c, a, y0, w, h, 0, 0, w, h); let u = o.toDataURL('image/webp', 0.88); if (!u.startsWith('data:image/webp')) u = o.toDataURL('image/png'); return { u, im: await load(u), w: w / c.width * t.m, h: h / c.height * t.m };
}

/* ---- ボタン ---- */
function leaveRoom() { putRoom(); select(null); $('roomlist').classList.remove('on'); if (S.dance) dance(''); }
$('toRoom1').onclick = () => openRoom('title'); $('toRoom2').onclick = () => openRoom('shelf');
$('rmBack').onclick = () => { leaveRoom(); if (RM.from === 'shelf') openShelf(S.from || 'title'); else { sfx('btn', 0.6); title(); } };
$('rmDance').onclick = () => { audioInit(); dance(S.dance ? '' : 'nori'); drawRoomUi(); sfx('pick', 0.7); };
$('rmNight').onclick = () => { RM.night = !RM.night; if (RM.night) RM.kids.forEach(k => { k.go = null; }); sfx('pick', 0.7); drawRoomUi(); saveRoom(); };
$('rmRoom').onclick = () => { $('roomlist').classList.toggle('on'); sfx('pick', 0.7); drawRoomUi(); };
function drawRoomUi() {
  $('rmDance').classList.toggle('on', !!S.dance); $('rmNight').classList.toggle('on', RM.night); const l = $('roomlist'); $('rmRoom').classList.toggle('on', l.classList.contains('on')); if (!l.classList.contains('on')) return; if (!l.children.length) l.innerHTML = ROOMS.map(r => `<button data-id="${r.id}"><canvas width="128" height="168"></canvas>${r.name}</button>`).join('');
  l.querySelectorAll('button').forEach((b, i) => { const r = ROOMS[i], im = RM.img[r.id]; b.classList.toggle('on', r.id === RM.id); b.classList.toggle('lock', locked(r)); if (im) b.querySelector('canvas').getContext('2d').drawImage(im, 0, im.height * 0.08, im.width, im.width * 168 / 128, 0, 0, 128, 168); });
}
$('roomlist').onclick = e => { const b = e.target.closest('button'); if (!b) return; const r = ROOMS.find(v => v.id === b.dataset.id); if (locked(r)) return lockNote('r_' + r.id, '部屋の「' + r.name + '」', r.m); RM.id = r.id; for (const k of RM.kids) if (!k.on) k.v = Math.max(k.v, F()); sfx('part', 0.7); drawRoomUi(); saveRoom(); };
addEventListener('gh-member', () => { if (S.scr === 'room') { if (locked(roomOf())) RM.id = 'pink'; drawRoomUi(); } });

/* ---- 写真と動画 ---- */
function band(g, W, y, h) { g.fillStyle = '#f4c3cb'; g.fillRect(0, y, W, h); g.fillStyle = '#5a3f38'; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = W * 0.035; g.font = `${f}px "RnPop"`; g.fillText('らくがきぬい', W * 0.257, y + h / 2); g.font = `${f}px "RnMaru"`; g.fillText('gunhana.com/rakugaki-nui', W * 0.632, y + h / 2); if (lvl() >= 1) { g.font = `700 ${f * 0.95}px "RnPop"`; const s = '★ サポーター', tw = g.measureText(s).width + f * 1.3; g.fillStyle = '#f0a63a'; g.beginPath(); g.roundRect(f, f, tw, f * 1.7, f * 0.85); g.fill(); g.fillStyle = '#fff'; g.fillText(s, f + tw / 2, f * 1.9); } }
function roomShot() { const W = 1080, GH = 1370, c = NUI.mk(W, 1440), g = c.getContext('2d'), p = NUI.mk(W, GH); drawRoom(p.getContext('2d'), W, GH, false); g.drawImage(p, 0, 0); band(g, W, GH, 70); return c; }
$('rmPhoto').onclick = async () => {
  sfx('btn', 0.6); await fontReady; const b = await new Promise(ok => roomShot().toBlob(ok, 'image/jpeg', 0.92)), file = new File([b], 'rakugaki-nui-heya.jpg', { type: 'image/jpeg' });
  if (touch() && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: tr('ぬいぐるみの部屋\n#らくがきぬい') + (pageUrl() ? '\n' + pageUrl() : '') }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const url = URL.createObjectURL(b); if (touch()) { $('viewImg').src = url; $('viewer').style.display = 'flex'; return; } const a = document.createElement('a'); a.href = url; a.download = 'rakugaki-nui-heya.jpg'; a.click();
};
if (!MOV_TYPE) $('rmMov').style.display = 'none';
$('rmMov').onclick = async () => {
  if (mov) return; sfx('btn', 0.7); audioInit(); select(null); $('roomlist').classList.remove('on'); const box = $('mov'), cv = box.querySelector('canvas'), g = cv.getContext('2d'), W = 720, H = 900, GH = 830, p = NUI.mk(W, GH), pg2 = p.getContext('2d'); movFree(); $('movH').textContent = 'ぬいぐるみの部屋'; box.classList.add('on', 'go'); $('movTxt').textContent = 'とっています…'; await needTune(); if (S.scr !== 'room' || !box.classList.contains('on') || mov) return;
  // はじめの2拍は、いつもの暮らし。曲が始まると、みんなで踊る
  const DT = 1.2, was = S.dance; S.dance = ''; film(cv, t => { S.dance = t >= DT ? 'nori' : ''; RM.at = Math.max(0, (t - DT) / BEAT); drawRoom(pg2, W, GH, false); g.drawImage(p, 0, 0); band(g, W, GH, H - GH); }, DT + 16 * BEAT, DT, () => { S.dance = was; RM.at = null; });
};
return { openRoom, kaguDone, sewKagu, cutKagu, drawRoom, selectRoom: select, putRoom, needRooms, roomShot };
})();
