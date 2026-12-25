let NUI_SHELLS = { n: matchMedia('(pointer: coarse)').matches ? 9 : 12 };   // 毛の層の数（重い端末ではへらす）
// らくがきぬい：絵 → ぬいぐるみ（形をふくらませて、毛をはやす所）。index.html から使う。
// 1. 絵の外側の線をたどって型紙にする  2. 中をふくらませる（円の絵なら球になる）  3. 布の写真と短い毛を重ねて描く
// 綿の量は、表・裏それぞれ 50×55 ますの表（G）で持ち、入れた所だけ前と横にふくらむ。
// 鼻先のような小さなでっぱりは、別の表（B、100×110 ます）で、その場所の高さだけを変える。
const NUI = (() => {
  const AW = 600, AH = 660;          // 絵の大きさ
  const W = 200, H = 220, C = 3;     // 型紙を調べる細かさ（1ます = 絵の3ドット）
  const U = 1 / 100;                 // 1ます = 0.01（3Dでの長さ）
  const N = W * H;

  /* ---- いちばん近い印までの距離と、その場所 ---- */
  function edt(F) {
    const gd = new Float32Array(N), gy = new Int32Array(N), D = new Float32Array(N), I = new Int32Array(N);
    for (let x = 0; x < W; x++) {
      let last = -1;
      for (let y = 0; y < H; y++) { const i = y * W + x; if (F[i]) last = y; gd[i] = last < 0 ? 1e5 : y - last; gy[i] = last; }
      last = -1;
      for (let y = H - 1; y >= 0; y--) { const i = y * W + x; if (F[i]) last = y; if (last >= 0 && last - y < gd[i]) { gd[i] = last - y; gy[i] = last; } }
    }
    const v = new Int32Array(W), z = new Float32Array(W + 1);
    for (let y = 0; y < H; y++) {
      const o = y * W, f = q => gd[o + q] * gd[o + q];
      let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
      for (let q = 1; q < W; q++) {
        let s = ((f(q) + q * q) - (f(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (k > 0 && s <= z[k]) { k--; s = ((f(q) + q * q) - (f(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = 1e9;
      }
      k = 0;
      for (let q = 0; q < W; q++) {
        while (z[k + 1] < q) k++;
        const p = v[k]; D[o + q] = Math.sqrt((q - p) * (q - p) + f(p)); I[o + q] = gy[o + p] < 0 ? o + q : gy[o + p] * W + p;
      }
    }
    return { D, I };
  }
  // 中に入るいちばん大きい円たちを、それぞれ球と見なして重ねた高さ（の2乗）と、その球の半径
  function balls(D, solid) {
    const g = new Float32Array(N), src = new Int32Array(N), z2 = new Float32Array(N), rad = new Float32Array(N), L = Math.max(W, H), v = new Int32Array(L), z = new Float32Array(L + 1);
    const pass = (n, f, put) => { let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9; for (let q = 1; q < n; q++) { let s; for (;;) { s = ((f(q) + q * q) - (f(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k]); if (k > 0 && s <= z[k]) k--; else break; } k++; v[k] = q; z[k] = s; z[k + 1] = 1e9; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; put(q, v[k], (q - v[k]) * (q - v[k]) + f(v[k])); } };
    const f0 = i => solid[i] ? -Math.max(0, D[i] - 0.5) * Math.max(0, D[i] - 0.5) : 1e6;
    for (let x = 0; x < W; x++) pass(H, y => f0(y * W + x), (y, o, c) => { g[y * W + x] = c; src[y * W + x] = o * W + x; });
    for (let y = 0; y < H; y++) { const row = g.slice(y * W, y * W + W); pass(W, x => row[x], (x, o, c) => { const i = y * W + x, j = src[y * W + o]; z2[i] = Math.max(-900, -c); rad[i] = Math.max(1, D[j] - 0.5); }); }
    return { z2: blur(z2, CFG.soft), rad: blur(rad, 10) };
  }
  function blur(a, n) {
    let s = a, t = new Float32Array(N);
    for (let k = 0; k < n; k++) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; t[i] = (s[x ? i - 1 : i] + 2 * s[i] + s[x < W - 1 ? i + 1 : i]) / 4; }
      const u = new Float32Array(N);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; u[i] = (t[y ? i - W : i] + 2 * t[i] + t[y < H - 1 ? i + W : i]) / 4; }
      s = u;
    }
    return s;
  }
  function sample(a, x, y) {
    x = Math.max(0, Math.min(W - 1.001, x)); y = Math.max(0, Math.min(H - 1.001, y));
    const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * W + i;
    return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + W] * (1 - u) + a[o + W + 1] * u) * v;
  }
  function label(M) {
    const L = new Int32Array(N), sizes = [0], st = [];
    for (let s = 0; s < N; s++) if (M[s] && !L[s]) {
      const id = sizes.length; let n = 0; L[s] = id; st.push(s);
      while (st.length) {
        const i = st.pop(), x = i % W; n++;
        for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && M[j] && !L[j]) { L[j] = id; st.push(j); }
      }
      sizes.push(n);
    }
    return { L, sizes };
  }

  /* ---- 絵から型紙と色を作る ---- */
  // art: 600×660 の canvas（すき通った地に絵）。opt: {body 体の色, join はなれた所をひもでつなぐか, parts}
  function pattern(art, opt) {
    const src = art.getContext('2d').getImageData(0, 0, AW, AH).data;
    const A = new Float32Array(N), RGB = new Float32Array(N * 3), ink = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0, r = 0, g = 0, b = 0;
      for (let v = 0; v < C; v++) for (let u = 0; u < C; u++) { const p = ((y * C + v) * AW + x * C + u) * 4, k = src[p + 3] / 255; a += k; r += src[p] * k; g += src[p + 1] * k; b += src[p + 2] * k; }
      const i = y * W + x; A[i] = a / 9;
      if (a > 0.01) { RGB[i * 3] = r / a; RGB[i * 3 + 1] = g / a; RGB[i * 3 + 2] = b / a; }
      ink[i] = A[i] > 0.4 ? 1 : 0;
    }
    // ごく小さな点は、絵のごみとして外す（部品の目などは別に持っている）
    const lab0 = label(ink); for (let i = 0; i < N; i++) if (ink[i] && lab0.sizes[lab0.L[i]] < (opt.old ? 10 : 5)) ink[i] = 0;
    if (!ink.some(v => v)) return null;

    // 線でかこんだ所をさがす（少しのすきまは閉じていると見なす）。中をうめるのは、前の版の絵だけ。今は描いた所だけが布になる
    const gap = opt.gap ?? CFG.closeGap, dInk = edt(ink).D, ext = new Uint8Array(N), st = [];
    const push = i => { if (!ext[i] && dInk[i] > gap) { ext[i] = 1; st.push(i); } };
    for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (st.length) { const i = st.pop(), x = i % W; if (x) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W); }
    const dExt = edt(ext).D, fill = new Uint8Array(N);
    for (let i = 0; i < N; i++) fill[i] = ink[i] || opt.old && dExt[i] > gap + 0.8 ? 1 : 0;
    // 太い所は描いたまま。細い線だけ、綿が入る太さにする
    const bare = new Uint8Array(N), wide = new Uint8Array(N), slim = new Uint8Array(N), solid = new Uint8Array(N); let thin = false;
    for (let i = 0; i < N; i++) bare[i] = fill[i] ? 0 : 1; const dBare = edt(bare).D; for (let i = 0; i < N; i++) wide[i] = fill[i] && dBare[i] > 3.6 ? 1 : 0;
    const dWide = wide.some(v => v) ? edt(wide).D : null; for (let i = 0; i < N; i++) if (fill[i] && !(dWide && dWide[i] < 6)) { slim[i] = 1; thin = true; }
    const dFill = edt(fill).D, dSlim = thin ? edt(slim).D : null;
    for (let i = 0; i < N; i++) { const x = i % W, y = i / W | 0; solid[i] = (opt.old ? dFill[i] <= 2.3 : fill[i] || dFill[i] <= (opt.fat ?? 0.5) || dSlim && dSlim[i] <= 1.5) && x > 3 && y > 3 && x < W - 4 && y < H - 4 ? 1 : 0; }

    // 前の版の絵だけ：はなれた所は、ひもでつなぐ
    const cordCells = new Uint8Array(N);
    if (opt.old && opt.join !== false) for (let loop = 0; loop < 14; loop++) {
      const { L, sizes } = label(solid); if (sizes.length <= 2) break;
      let big = 1; for (let k = 2; k < sizes.length; k++) if (sizes[k] > sizes[big]) big = k;
      const M = new Uint8Array(N); for (let i = 0; i < N; i++) M[i] = L[i] === big ? 1 : 0;
      const e = edt(M); let bi = -1, bd = 1e9;
      for (let i = 0; i < N; i++) if (L[i] && L[i] !== big && e.D[i] < bd) { bd = e.D[i]; bi = i; }
      if (bi < 0) break;
      const x0 = bi % W, y0 = bi / W | 0, x1 = e.I[bi] % W, y1 = e.I[bi] / W | 0, n = Math.ceil(bd) + 1;
      for (let k = 0; k <= n; k++) { const cx = x0 + (x1 - x0) * k / n, cy = y0 + (y1 - y0) * k / n; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (u * u + v * v <= 8) { const j = Math.round(cy + v) * W + Math.round(cx + u); if (j >= 0 && j < N && !solid[j]) { solid[j] = 1; cordCells[j] = 1; } } }
    }

    const out = new Uint8Array(N); for (let i = 0; i < N; i++) out[i] = solid[i] ? 0 : 1;
    const dOut = edt(out).D, dSol = edt(solid).D, raw = new Float32Array(N);
    for (let i = 0; i < N; i++) raw[i] = solid[i] ? dOut[i] - 0.5 : 0.5 - dSol[i];
    const sd = blur(raw, opt.old ? 2 : 1);

    /* 色：描いたとおり。自分で描いたふちの線も、その色のまま布になる。ぬりえの下絵の線だけは「切り取り線」なので、内側の色に置きかえる */
    const bc = hex(opt.body || '#ffffff'), col = new Float32Array(N * 3), has = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (solid[i]) { const s = ink[i] ? [RGB[i * 3], RGB[i * 3 + 1], RGB[i * 3 + 2]] : fill[i] && dInk[i] > 2.5 ? bc : null; if (s) { col[i * 3] = s[0]; col[i * 3 + 1] = s[1]; col[i * 3 + 2] = s[2]; has[i] = 1; } }
    const near = edt(has).I; for (let i = 0; i < N; i++) if (!has[i]) { const j = near[i]; for (let k = 0; k < 3; k++) col[i * 3 + k] = col[j * 3 + k]; }
    const diff = (a, i, b, j) => Math.abs(a[i * 3] - b[j * 3]) + Math.abs(a[i * 3 + 1] - b[j * 3 + 1]) + Math.abs(a[i * 3 + 2] - b[j * 3 + 2]);
    const guide = hex(NURIE.line), isGuide = i => Math.abs(col[i * 3] - guide[0]) + Math.abs(col[i * 3 + 1] - guide[1]) + Math.abs(col[i * 3 + 2] - guide[2]) < 12, hem = new Uint8Array(N), col2 = col.slice(), inner = col.slice(), rim = opt.old ? 2.4 : 3.7, swap = new Uint8Array(N), isle = label(solid), L = isle.L, fine = i => !opt.old && dSlim && dSlim[i] <= 1.5;
    const hemC = [];   // 描いたふちの線の色
    if (opt.trim !== false) for (let pass = 0; pass < 3; pass++) {   // swap＝切り取り線、hem＝描いたふち（背中にも同じふちを出す）
      // ふちにいちばん多い色を探し、その色の「細い所」だけを切り取り線と見なす（広く塗った所は残す）
      const bin = new Map(); let top = null;
      for (let i = 0; i < N; i++) if (solid[i] && dOut[i] < 3.5 && !swap[i] && !hem[i]) { const key = (col[i * 3] >> 5) << 10 | (col[i * 3 + 1] >> 5) << 5 | col[i * 3 + 2] >> 5, b = bin.get(key) || { n: 0, i }; b.n++; bin.set(key, b); if (!top || b.n > top.n) top = b; }
      if (!top || top.n < 20) break; const cut = opt.old || opt.edge === 'cut' || isGuide(top.i), tight = cut && !opt.old && isGuide(top.i);
      const S1 = new Uint8Array(N), notS = new Uint8Array(N), other = new Uint8Array(N);
      for (let i = 0; i < N; i++) { const same = solid[i] && diff(col, i, col, top.i) < (tight ? 34 : 80); S1[i] = same ? 1 : 0; notS[i] = same ? 0 : 1; other[i] = solid[i] && !same && diff(col, i, col, top.i) > (tight ? 44 : 130) && i > W && i < N - W && diff(col, i, col, i - 1) + diff(col, i, col, i + 1) + diff(col, i, col, i - W) + diff(col, i, col, i + W) < 60 ? 1 : 0; }
      if (!other.some(v => v)) break;
      const dS = edt(notS).D, core = new Uint8Array(N); let big = 0, all = 0; for (let i = 0; i < N; i++) { core[i] = dS[i] > 7 ? 1 : 0; big += core[i]; all += solid[i]; }
      if (big > all * 0.2) break;   // 体を広くぬった色なら、切り取り線ではない
      if (!cut && !hemC.length) hemC.push(top.i);
      const dCore = core.some(v => v) ? edt(core).D : null, eo = edt(other);
      for (let i = 0; i < N; i++) if (solid[i] && !other[i] && !fine(i) && sd[i] < 11 && eo.D[i] < 13 && !(dCore && dCore[i] < 8)) { const x = i % W, y = i / W | 0, o = eo.I[i], l = eo.D[i] || 1, j0 = cell(o % W + (o % W - x) / l * 1.6, (o / W | 0) + ((o / W | 0) - y) / l * 1.6), j = other[j0] ? j0 : o; if (sd[j] < sd[i] + 0.8 || L[j] !== L[i]) continue; (cut ? swap : hem)[i] = 1; for (let k = 0; k < 3; k++) { inner[i * 3 + k] = col[j * 3 + k]; if (cut) col2[i * 3 + k] = col[j * 3 + k]; } }
    }
    // 角などに残った、つながっている同じ色の線も、いっしょに消す
    if (opt.edge === 'cut' && swap.some(v => v)) {
      const add = new Uint8Array(N); for (let i = 0; i < N; i++) if (swap[i]) st.push(i);
      while (st.length) { const i = st.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (solid[j] && !swap[j] && sd[j] < 14 && diff(col, i, col, j) < 110) { swap[j] = add[j] = 1; st.push(j); } }
      const ok = new Uint8Array(N); let any = 0; for (let i = 0; i < N; i++) if (solid[i] && !swap[i] && sd[i] > 3) { ok[i] = 1; any = 1; } if (any) { const e = edt(ok).I; for (let i = 0; i < N; i++) if (add[i]) for (let k = 0; k < 3; k++) col2[i * 3 + k] = inner[i * 3 + k] = col[e[i] * 3 + k]; }
    }
    // ふちの1〜2ますに残った線の色は、すぐ内側の色にそろえる（縫い目に黒い点を出さない）
    const cutD = swap.some(v => v) ? edt(swap).D : null, nearCut = i => opt.old || cutD && cutD[i] < 4;
    if (opt.trim !== false) { const inn = new Uint8Array(N); for (let i = 0; i < N; i++) inn[i] = sd[i] > rim ? 1 : 0; const e = edt(inn); for (let i = 0; i < N; i++) if (!inn[i] && e.D[i] < 7 && !fine(i)) { const j = e.I[i]; if (L[j] !== L[i] && solid[i]) continue; for (let k = 0; k < 3; k++) { inner[i * 3 + k] = inner[j * 3 + k]; if (nearCut(i)) col2[i * 3 + k] = col2[j * 3 + k]; } } }
    // 背中の色：体のぐるりまで続いている色（体・手足・しま・虹など）は、背中も同じ色。顔・おなか・まど・ほっぺのような「前だけのもよう」は、まわりの色でうめる
    const flatAt = i => { const x = i % W, y = i / W | 0; for (const r of [1, 2]) for (let a = 0; a < 8; a++) { const u = Math.round(x + Math.cos(a * 0.7854) * r), v = Math.round(y + Math.sin(a * 0.7854) * r), j = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && solid[j] && diff(inner, i, inner, j) > 14) return false; } return true; };
    const zone = new Int32Array(N), spec = [null], colB = inner.slice(), flats = new Uint8Array(N), front0 = new Uint8Array(N); for (let i = 0; i < N; i++) flats[i] = solid[i] && flatAt(i) ? 1 : 0;
    for (let s = 0; s < N; s++) if (flats[s] && !zone[s]) { const id = spec.length, o = { n: 0, per: 0, rim: 0, legs: 0, line: hemC.some(j => diff(inner, s, col, j) < 60) }; zone[s] = id; st.push(s); while (st.length) { const i = st.pop(); o.n++; let e = 0; for (const j of [i - 1, i + 1, i - W, i + W]) { if (flats[j] && diff(inner, i, inner, j) < 20) { if (!zone[j]) { zone[j] = id; st.push(j); } } if (zone[j] !== id) e = 1; } o.per += e; } spec.push(o); }
    if (spec.length > 1) {
      for (let i = 0; i < N; i++) flats[i] = zone[i] ? 1 : 0; const e = edt(flats), own = new Int32Array(N), seenR = new Uint8Array(N); let most = 0; for (let k = 1; k < spec.length; k++) if (!most || spec[k].n > spec[most].n) most = k;
      for (let i = 0; i < N; i++) if (solid[i] && dOut[i] < 1.5 && e.D[i] < 14 && L[e.I[i]] === L[i]) own[i] = zone[e.I[i]];
      // ぐるりに、何か所で・どれくらいの長さで接しているか
      for (let s = 0; s < N; s++) if (own[s] && !seenR[s]) { const id = own[s]; let n = 0; seenR[s] = 1; st.push(s); while (st.length) { const i = st.pop(); n++; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const j = i + v * W + u; if (own[j] === id && !seenR[j]) { seenR[j] = 1; st.push(j); } } } spec[id].rim += n; if (n > 5) spec[id].legs++; }
      const wrap = new Uint8Array(N), isl = new Set(), good = o => o.legs && !(o.line && o.n < 160 && o.rim < o.per * 0.85) && (o.legs > 1 || o.rim > o.per * 0.45 || o.n > area0 * 0.35); let area0 = 0; for (let i = 0; i < N; i++) area0 += solid[i];
      for (let i = 0; i < N; i++) if (zone[i] && (good(spec[zone[i]]) || zone[i] === most)) { wrap[i] = 1; isl.add(L[i]); }
      for (let i = 0; i < N; i++) if (zone[i] && !isl.has(L[i])) wrap[i] = 1;   // 小さなはなれた物は、そのままの色
      // 前だけのもようと、つながっている同じ色の所は、背中に回りこませない
      let edgeF = []; for (let i = 0; i < N; i++) if (zone[i] && !wrap[i]) { front0[i] = 1; edgeF.push(i); }
      for (let t = 0; t < 9; t++) { const nx = []; for (const i of edgeF) for (const j of [i - 1, i + 1, i - W, i + W]) if (solid[j] && !front0[j] && !wrap[j] && diff(col, i, col, j) < 40) { front0[j] = 1; nx.push(j); } edgeF = nx; }
      // うめる色は、線の色ではない、いちばん近い面からもらう
      const face = new Uint8Array(N); for (let i = 0; i < N; i++) face[i] = wrap[i] && zone[i] && !spec[zone[i]].line ? 1 : 0;
      const w = edt(face.some(v => v) ? face : wrap).I; for (let i = 0; i < N; i++) if (!wrap[i]) for (let k = 0; k < 3; k++) colB[i * 3 + k] = inner[w[i] * 3 + k];
    }
    const back = mk(W, H), bg = back.getContext('2d'); putRGB(back, colB, W, H);
    const bd = bg.getImageData(0, 0, W, H).data;

    // 裏の色：何も描いていない所は、まわりの色。描いた所はその絵（後ろから見た向きで描くので、左右を返す）
    const backC = mk(AW, AH), bk = backC.getContext('2d'); bk.imageSmoothingEnabled = true; bk.drawImage(back, 0, 0, AW, AH);
    // ふちの線は、背中にもそのまま回りこむ
    if (!opt.old) {
      for (let i = 0; i < N; i++) { if (front0[i]) hem[i] = 0; if (hem[i]) st.push(i); }
      while (st.length) { const i = st.pop(); for (const j of [i - 1, i + 1, i - W, i + W]) if (solid[j] && !hem[j] && !front0[j] && sd[j] < 12 && diff(col, i, col, j) < 80) { hem[j] = 1; st.push(j); } }
      // 前のもようのまわりに残った、ちぎれた小さな点は消す
      const seenH = new Uint8Array(N); for (let s = 0; s < N; s++) if (hem[s] && !seenH[s]) { const l = []; let nearF = 0; seenH[s] = 1; st.push(s); while (st.length) { const i = st.pop(); l.push(i); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const j = i + v * W + u; if (front0[j]) nearF = 1; if (hem[j] && !seenH[j]) { seenH[j] = 1; st.push(j); } } } if (nearF && l.length < 60) for (const i of l) hem[i] = 0; }
      const ns = edt(solid).I; for (let i = 0; i < N; i++) if (!solid[i] && dSol[i] < 4 && hem[ns[i]]) hem[i] = 1;
      const a = mk(W, H), g = a.getContext('2d'), d = g.createImageData(W, H); for (let i = 0; i < N; i++) d.data[i * 4 + 3] = hem[i] * 255; g.putImageData(d, 0, 0); const e = edt(solid).I, t = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) t[i * 3 + k] = col2[e[i] * 3 + k]; const c = mk(W, H); putRGB(c, t, W, H); const o = mk(AW, AH), q = o.getContext('2d'); q.drawImage(c, 0, 0, AW, AH); q.globalCompositeOperation = 'destination-in'; q.drawImage(a, 0, 0, AW, AH); bk.drawImage(o, 0, 0);
    }
    if (opt.artB) { bk.save(); bk.translate(AW, 0); bk.scale(-1, 1); bk.drawImage(opt.artB, 0, 0); bk.restore(); }
    const cheek = (g, p, x) => { const r = p.s * 0.75, cc = hex(p.c || '#f46078').join(), gr = g.createRadialGradient(x, p.y, 0, x, p.y, r); gr.addColorStop(0, `rgba(${cc},.72)`); gr.addColorStop(0.45, `rgba(${cc},.45)`); gr.addColorStop(1, `rgba(${cc},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, p.y, r, 0, 7); g.fill(); };
    for (const p of opt.partsB || []) if (p.id === 'cheek') cheek(bk, p, AW - p.x);

    // 絵の色：細かい所は元の絵のまま使う
    const low = mk(W, H); putRGB(low, col2, W, H);
    const front = mk(AW, AH), fg = front.getContext('2d');
    const keep = mk(W, H), kg = keep.getContext('2d'), kd = kg.createImageData(W, H);
    for (let i = 0; i < N; i++) kd.data[i * 4 + 3] = swap[i] || !ink[i] && dInk[i] > 2 || sd[i] < (nearCut(i) ? rim : 1.2) && !opt.holes && !fine(i) ? 0 : 255; kg.putImageData(kd, 0, 0);
    fg.imageSmoothingEnabled = true;
    fg.drawImage(art, 0, 0); fg.globalCompositeOperation = 'destination-in'; fg.drawImage(keep, 0, 0, AW, AH);
    fg.globalCompositeOperation = 'destination-over'; fg.drawImage(low, 0, 0, AW, AH); fg.globalCompositeOperation = 'source-over';
    // ほっぺは、布に色をふきつける
    if (opt.quick) return { sd, solid, front, back: backC };
    for (const p of opt.parts || []) if (p.id === 'cheek') cheek(fg, p, p.x);

    // 毛の長さ：ふちと、部品のまわりは短く（赤＝表、緑＝裏）
    // 細い線（ひげなど）は毛も短くする。tw＝その近くでいちばん深い所
    const tw = new Float32Array(N); for (let i = 0; i < N; i++) if (solid[i]) { const x = i % W, y = i / W | 0; let m = 0; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const j = (y + v) * W + x + u; if (y + v >= 0 && y + v < H && x + u >= 0 && x + u < W && sd[j] > m) m = sd[j]; } tw[i] = Math.max(0.25, Math.min(1, m / 3.5)); } else tw[i] = 1;
    const lens = [opt.parts || [], (opt.partsB || []).map(p => ({ ...p, x: AW - p.x }))].map(parts => {
      const len = new Float32Array(N); for (let i = 0; i < N; i++) len[i] = (cordCells[i] ? 0.5 : 1) * tw[i] * Math.min(1, 0.6 + Math.max(0, sd[i]) / 12);
      for (const p of parts) if (p.id !== 'cheek' && !SOFT[p.id]) { const r = p.s / C * (p.id === 'ribbon' ? 0.3 : 0.62), cx = p.x / C, cy = p.y / C; for (let y = Math.max(0, cy - r * 2 | 0); y < Math.min(H, cy + r * 2); y++) for (let x = Math.max(0, cx - r * 2 | 0); x < Math.min(W, cx + r * 2); x++) { const d = Math.hypot(x - cx, y - cy) / r; len[y * W + x] *= Math.min(1, Math.max(0.2, (d - 0.5) / 0.9)); } }
      return blur(len, 1);
    });
    const lenTex = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { lenTex[i * 4] = lens[0][i] * 255; lenTex[i * 4 + 1] = lens[1][i] * 255; lenTex[i * 4 + 3] = 255; }

    /* ふくらみ */
    const { z2, rad } = balls(dOut, solid);

    /* 形の特徴（札のことばに使う） */
    let x0 = W, x1 = 0, y0 = H, y1 = 0, area = 0, per = 0, dark = 0, white = 0; const pal = new Map();
    for (let i = 0; i < N; i++) if (solid[i]) {
      const x = i % W, y = i / W | 0; area++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (dOut[i] < 1.01) per++;
      const lum = (bd[i * 4] * 0.3 + bd[i * 4 + 1] * 0.59 + bd[i * 4 + 2] * 0.11) / 255; if (lum < 0.3) dark++; if (Math.min(bd[i * 4], bd[i * 4 + 1], bd[i * 4 + 2]) > 225) white++;
      const key = (col[i * 3] >> 6) << 8 | (col[i * 3 + 1] >> 6) << 4 | col[i * 3 + 2] >> 6; pal.set(key, (pal.get(key) || 0) + 1);
    }
    let colors = 0; pal.forEach(n => { if (n > area * 0.006 && n > 14) colors++; });
    // 穴と、はなれた所の数。うめていない「かこんだ所」の広さ
    const hl = label(out), edge = new Set(), big = k => k.slice(1).filter(n => n > 40).length; for (let x = 0; x < W; x++) { edge.add(hl.L[x]); edge.add(hl.L[(H - 1) * W + x]); } for (let y = 0; y < H; y++) { edge.add(hl.L[y * W]); edge.add(hl.L[y * W + W - 1]); }
    const holes = hl.sizes.filter((n, k) => k && n > 40 && !edge.has(k)).length, isles = big(isle.sizes); let hollow = 0; for (let i = 0; i < N; i++) if (!solid[i] && dExt[i] > gap + 0.8) hollow++;
    const traits = { area: area / N, tall: (y1 - y0 + 1) / (x1 - x0 + 1), spiky: per * per / (area * 12.57), holes, isles, hollow: hollow / area, colors, dark: dark / area, white: white / area };
    return { sd, z2, rad, solid, front, back: backC, lenTex, traits, box: [x0, y0, x1, y1], cells: area };
  }
  function cell(x, y) { return Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x))); }
  function hex(s) { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function putRGB(c, a, w, h) { const g = c.getContext('2d'), d = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { d.data[i * 4] = a[i * 3]; d.data[i * 4 + 1] = a[i * 3 + 1]; d.data[i * 4 + 2] = a[i * 3 + 2]; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }

  /* ---- 型紙から立体の形を作る ---- */
  const GW = 50, GH = 55, PW = 100, PH = 110, OX = 25, OY = 27;   // 綿の表（1ます = 型紙の4ます）と、横への広がりを調べる範囲
  function bil(a, w, h, x, y) { x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * w + i; return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + w] * (1 - u) + a[o + w + 1] * u) * v; }
  function shape(p, fix) {
    const S = 2, MW = W / S, MH = H / S, id = new Int32Array(MW * MH).fill(-1), bid = new Int32Array(MW * MH).fill(-1);
    const px = [], py = [], pz = [], side = [], inside = new Uint8Array(MW * MH), front = [], backT = [];
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) inside[j * MW + i] = p.sd[j * S * W + i * S] > 0.25 ? 1 : 0;
    const grad = (x, y) => [(sample(p.sd, x + 1, y) - sample(p.sd, x - 1, y)) / 2, (sample(p.sd, x, y + 1) - sample(p.sd, x, y - 1)) / 2];
    const high = (x, y) => Math.sqrt(Math.max(0, sample(p.z2, x, y)));
    const vert = (i, j, b) => {
      const k = j * MW + i, tab = b ? bid : id; if (tab[k] >= 0) return tab[k];
      let x = i * S, y = j * S, z = 0, r = 0;
      if (inside[k]) {
        // 横から見ても丸いように、点をふちの方へ寄せる（球を等しい角度で切るのと同じ並び）
        const d = Math.max(0.05, sample(p.sd, x, y)), R = Math.max(d, sample(p.rad, x, y)), q = Math.min(1, d / R), dd = R * (1 - Math.cos(q * Math.PI / 2)), [gx, gy] = grad(x, y), l = Math.max(1, Math.hypot(gx, gy));
        x -= gx / l * (d - dd); y -= gy / l * (d - dd); const near = Math.sqrt(Math.max(0, 2 * R * dd - dd * dd)), t = Math.min(1, dd / 4); z = near * (1 - t) + high(x, y) * t;
      } else {
        r = 1;
        for (let t = 0; t < 4; t++) { const s = sample(p.sd, x, y), [gx, gy] = grad(x, y), l = gx * gx + gy * gy + 0.05; let dx = -s * gx / l, dy = -s * gy / l; const m = Math.hypot(dx, dy); if (m > 2) { dx *= 2 / m; dy *= 2 / m; } x += dx; y += dy; }
      }
      const n = px.length; px.push(x); py.push(y); pz.push(z); side.push(r ? 0 : b ? -1 : 1); tab[k] = n; if (r) { id[k] = bid[k] = n; }
      return n;
    };
    const next = new Map();
    const edge = (a, b) => { if (!next.has(a)) next.set(a, []); next.get(a).push(b); };
    const used = (i, j) => i >= 0 && j >= 0 && i < MW - 1 && j < MH - 1 && (inside[j * MW + i] || inside[j * MW + i + 1] || inside[(j + 1) * MW + i] || inside[(j + 1) * MW + i + 1]);
    for (let j = 0; j < MH - 1; j++) for (let i = 0; i < MW - 1; i++) if (used(i, j)) {
      for (const b of [0, 1]) { const a0 = vert(i, j, b), a1 = vert(i + 1, j, b), a2 = vert(i + 1, j + 1, b), a3 = vert(i, j + 1, b); if (b) backT.push(a0, a1, a2, a0, a2, a3); else front.push(a0, a2, a1, a0, a3, a2); }
      const a0 = vert(i, j, 0), a1 = vert(i + 1, j, 0), a2 = vert(i + 1, j + 1, 0), a3 = vert(i, j + 1, 0);
      if (!used(i, j - 1)) edge(a0, a1); if (!used(i + 1, j)) edge(a1, a2); if (!used(i, j + 1)) edge(a2, a3); if (!used(i - 1, j)) edge(a3, a0);
    }
    // ふちを輪にたどって、なめらかに
    const loops = [];
    for (const s of [...next.keys()]) while (next.get(s) && next.get(s).length) { const lp = []; let a = s, n = 0; while (next.get(a) && next.get(a).length && n++ < 5000) { lp.push(a); a = next.get(a).pop(); if (a === s) break; } if (lp.length > 5) loops.push(lp); }
    for (const lp of loops) for (let t = 0; t < 2; t++) { const n = lp.length, nx = lp.map((v, k) => (px[lp[(k + n - 1) % n]] + 2 * px[v] + px[lp[(k + 1) % n]]) / 4), ny = lp.map((v, k) => (py[lp[(k + n - 1) % n]] + 2 * py[v] + py[lp[(k + 1) % n]]) / 4); lp.forEach((v, k) => { px[v] = nx[k]; py[v] = ny[k]; }); }

    const [x0, y0, x1, y1] = p.box, big = Math.max((x1 - x0) * 1.05, y1 - y0) * U, sc = fix ? 1 : Math.max(1, Math.min(2.1, 1.75 / big)), n = px.length, K = U * sc;
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = (px[i] + 0.5) / W; uv[i * 2 + 1] = 1 - (py[i] + 0.5) / H; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(front.concat(backT));

    /* 綿の量 */
    const G = [new Float32Array(GW * GH).fill(1), new Float32Array(GW * GH).fill(1)], cov = new Float32Array(GW * GH), phi = new Float32Array(PW * PH), e = new Float32Array(PW * PH), ux = new Float32Array(PW * PH), uy = new Float32Array(PW * PH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let c = 0; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) c += p.solid[(y * 4 + v) * W + x * 4 + u]; cov[y * GW + x] = c / 16; }
    const gain = (b, x, y) => { const a = bil(G[b], GW, GH, x / 4 - 0.375, y / 4 - 0.375); return a > 1 ? 1 + (a - 1) * CFG.deep : a; }, push = (a, x, y) => bil(a, PW, PH, x / 4 - 0.375 + OX, y / 4 - 0.375 + OY) * 4;
    const BW = 100, BH = 110, B = [new Float32Array(BW * BH), new Float32Array(BW * BH)], bump = (b, x, y, z) => bil(B[b], BW, BH, x / 2, y / 2) * z / (z + 3);   // ふちでは0になるように
    const deep = (b, x, y, z) => { const k = bump(b, x, y, z), o = z * gain(b, x, y); return Math.max(o * 0.3, o + k); };
    const me = { geo: g, sc, G, B, w: 1, h: 1, back: 1, front: 1, cx: 0, by: 0 };
    // 綿がふえた所は、まわりを押しのけて横にも広がる
    const spread = (times) => {
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = y * GW + x, a = (G[0][i] + G[1][i]) / 2 - 1; e[(y + OY) * PW + x + OX] = cov[i] * a * (a > 0 ? CFG.wide : CFG.slim); }
      for (let t = 0; t < times; t++) for (let y = 1; y < PH - 1; y++) for (let x = 1 + (y + t & 1); x < PW - 1; x += 2) { const i = y * PW + x; phi[i] += 1.93 * ((phi[i - 1] + phi[i + 1] + phi[i - PW] + phi[i + PW] - e[i]) / 4 - phi[i]); }
      for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) { const i = y * PW + x; ux[i] = (phi[i + 1] - phi[i - 1]) / 2; uy[i] = (phi[i + PW] - phi[i - PW]) / 2; }
    };
    me.refresh = (times = 0) => {
      if (times) spread(times);
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9, f = 0, k = 0;
      for (let i = 0; i < n; i++) { const x = px[i], y = py[i], X = x + push(ux, x, y), Y = y + push(uy, x, y), s = side[i], z = s ? deep(s < 0 ? 1 : 0, x, y, pz[i]) * s : 0; pos[i * 3] = X; pos[i * 3 + 1] = Y; pos[i * 3 + 2] = z * K; if (!s) { if (X < a) a = X; if (X > b) b = X; if (Y < c) c = Y; if (Y > d) d = Y; } if (z > f) f = z; if (-z > k) k = -z; }
      me.cx = fix ? fix[0] : (a + b) / 2; me.by = fix ? fix[1] : d; for (let i = 0; i < n; i++) { pos[i * 3] = (pos[i * 3] - me.cx) * K; pos[i * 3 + 1] = (me.by - pos[i * 3 + 1]) * K; }
      me.w = (b - a) * K; me.h = (d - c) * K; me.front = f * K; me.back = k * K; g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.boundingSphere = g.boundingBox = null;
    };
    // ならす：でこぼこを、まわりの高さにそろえる。体のつなぎ目のくぼみも少しずつうまる。all なら全体
    let hi = null, inn = null;
    const mean = (src, wt, w, h, R, x0, x1, y0, y1) => {   // 体の中だけの平均（四角い範囲を2回で、なめらかな重みに）
      const out = new Float32Array(w * h), A = new Float32Array(w * h), Q = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { A[i] = src[i] * wt[i]; Q[i] = wt[i]; }
      const M = R * 2 + 2, X0 = Math.max(0, x0 - M), X1 = Math.min(w, x1 + M), Y0 = Math.max(0, y0 - M), Y1 = Math.min(h, y1 + M);
      for (const a of [A, Q]) for (let n = 0; n < 2; n++) {
        const t = new Float32Array(Math.max(w, h) + 1);
        for (let y = Y0; y < Y1; y++) { t[X0] = 0; for (let x = X0; x < X1; x++) t[x + 1] = t[x] + a[y * w + x]; for (let x = X0; x < X1; x++) a[y * w + x] = t[Math.min(X1, x + R + 1)] - t[Math.max(X0, x - R)]; }
        for (let x = X0; x < X1; x++) { t[Y0] = 0; for (let y = Y0; y < Y1; y++) t[y + 1] = t[y] + a[y * w + x]; for (let y = Y0; y < Y1; y++) a[y * w + x] = t[Math.min(Y1, y + R + 1)] - t[Math.max(Y0, y - R)]; }
      }
      for (let i = 0; i < w * h; i++) out[i] = Q[i] > 1e-3 ? A[i] / Q[i] : src[i]; return out;
    };
    me.flat = (b, x, y, r, dt, all) => {
      if (!hi) { hi = new Float32Array(BW * BH); inn = new Float32Array(BW * BH); for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const t = j * BW + i; inn[t] = sample(p.sd, i * 2, j * 2) > 0 ? 1 : 0; hi[t] = high(i * 2, j * 2); } }
      let hit = 0; const go = 1 - Math.exp(-7 * dt), box = (n, m, u) => all ? [0, n, 0, m] : [Math.max(0, (x - r) / u | 0), Math.min(n, ((x + r) / u | 0) + 2), Math.max(0, (y - r) / u | 0), Math.min(m, ((y + r) / u | 0) + 2)], soft = d => all ? 1 : d < 1 ? Math.pow(1 - d * d, 0.8) : 0;
      { const R = Math.max(2, Math.min(9, Math.round(r * 0.22))), z = box(BW, BH, 2), o = B[b], a = mean(o, inn, BW, BH, R, ...z), h = mean(hi, inn, BW, BH, R, ...z);
        for (let j = z[2]; j < z[3]; j++) for (let i = z[0]; i < z[1]; i++) { const t = j * BW + i; if (!inn[t]) continue; const k = soft(Math.hypot(i * 2 - x, j * 2 - y) / r) * go; if (k <= 0) continue; const rim = Math.max(0, Math.min(1, sample(p.sd, i * 2, j * 2) / (R * 3) - 0.4)), d = (Math.min(CFG.bMax, a[t] + Math.max(0, h[t] - hi[t]) * rim) - o[t]) * k; if (Math.abs(d) > 0.02) hit = 1; o[t] += d; } }
      for (const q of [0, 1]) { const R = Math.max(1, Math.min(5, Math.round(r * 0.12))), z = box(GW, GH, 4), o = G[q], a = mean(o, cov, GW, GH, R, ...z);
        for (let j = z[2]; j < z[3]; j++) for (let i = z[0]; i < z[1]; i++) { const t = j * GW + i, d = (a[t] - o[t]) * soft(Math.hypot(i * 4 + 1.5 - x, j * 4 + 1.5 - y) / r) * go * (q === b ? 1 : 0.6); if (cov[t] > 0.3 && Math.abs(d) > 0.0008) hit = 1; o[t] += d; } }
      return hit;
    };
    // 線をかく：(x0, y0) から (x1, y1) まで、同じ高さの細い山（みぞ）を作る。1回なぞるごとに1段ずつ高くなる。seen は、この1回でもうなぞった所
    me.line = (b, x0, y0, x1, y1, how, r, seen, dt) => {
      const o = B[b], m = seen[b] = seen[b] || new Float32Array(BW * BH), dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, w = r * 1.25, H = (how === 'out' ? -2.2 : how === 'sharp' ? 3.4 : 2.2) * r, top = Math.abs(H) * 2.5, still = l2 < 0.3 ? dt * 1.2 : 0; let hit = 0;
      for (let j = Math.max(0, (Math.min(y0, y1) - w) / 2 | 0); j < Math.min(BH, (Math.max(y0, y1) + w) / 2 + 1); j++) for (let i = Math.max(0, (Math.min(x0, x1) - w) / 2 | 0); i < Math.min(BW, (Math.max(x0, x1) + w) / 2 + 1); i++) {
        const X = i * 2 - x0, Y = j * 2 - y0, t = l2 ? Math.max(0, Math.min(1, (X * dx + Y * dy) / l2)) : 0, d = Math.hypot(X - dx * t, Y - dy * t) / w; if (d >= 1) continue;
        const k = how === 'sharp' ? 1 - d : Math.pow(1 - d * d, 1.5), q = j * BW + i, add = Math.max(0, k - m[q]) + still * k; m[q] = Math.max(m[q], k); if (add < 1e-4) continue;
        const v = Math.max(-0.7 * high(i * 2, j * 2), Math.min(Math.max(top, o[q]), o[q] + H * add)), z = H < 0 ? Math.max(v, Math.min(o[q], -top)) : v; if (Math.abs(z - o[q]) > 0.02) hit = 1; o[q] = z;
      }
      return hit;
    };
    // 1か所の綿を変える。how: 'in' ふくらます / 'sharp' とがらす / 'out' ぬく、r: 広さ（型紙のます）、dt: 押している秒数。動いたかどうかを返す
    // その場所の太さより広ければ、体ごと（前にも横にも）太る。せまければ、そこだけ前に出る・へこむ
    me.stuff = (b, x, y, how, r, dt) => {
      if (how === 'flat') return me.flat(b, x, y, r, dt);
      let hit = 0; const R = Math.max(sample(p.rad, x, y), sample(p.sd, x, y));
      if (how !== 'sharp' && (r > R * 0.75 || r >= CFG.sizes[2])) {
        const a = (how === 'in' ? 1 : -1) * CFG.gSpeed * dt, q0 = Math.max(r, R * 1.1) / 4;
        for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const u = i + 0.375 - x / 4, v = j + 0.375 - y / 4, d = (u * u + v * v) / (q0 * q0), k = Math.exp(-Math.pow(d, 1.6)); if (k < 0.01) continue; for (const q of [0, 1]) { const o = G[q], t = j * GW + i, m = Math.max(CFG.gMin, Math.min(CFG.gMax, o[t] + a * k * (q === b ? 1 : 0.6))); if (k > 0.8 && Math.abs(m - o[t]) > 1e-5) hit = 1; o[t] = m; } }
        return hit;
      }
      const o = B[b], w = r * 1.2, a = (how === 'out' ? -1 : 1) * CFG.bSpeed * (0.45 + r / 30) * (how === 'sharp' ? 1.4 : 1) * dt, top = CFG.bMax * (0.4 + r / 30), low = -0.7 * high(x, y);
      for (let j = Math.max(0, (y - w * 1.6) / 2 | 0); j < Math.min(BH, (y + w * 1.6) / 2 + 1); j++) for (let i = Math.max(0, (x - w * 1.6) / 2 | 0); i < Math.min(BW, (x + w * 1.6) / 2 + 1); i++) {
        const d = Math.hypot(i * 2 - x, j * 2 - y) / w, k = how === 'sharp' ? (d < 1 ? Math.pow(1 - d, 1.5) : 0) : d < 1 ? Math.pow(1 - d * d, 1.3) : 0; if (k < 0.01) continue; const t = j * BW + i, m = Math.max(low, Math.min(top, o[t] + a * k)); if (k > 0.6 && Math.abs(m - o[t]) > 1e-4) hit = 1; o[t] = m;
      }
      return hit;
    };
    me.unat = (X, Y) => [(X / K + me.cx) * C, (me.by - Y / K) * C];   // 立体の場所 → 紙の場所
    me.mirrorX = x => x0 + x1 - x;
    me.mean = () => { let s = 0, c = 0; for (let i = 0; i < GW * GH; i++) { s += cov[i] * (G[0][i] + G[1][i]) / 2; c += cov[i]; } return s / c; };
    // 部品をつける所の位置と向き
    const at3 = (b, x, y) => [(x + push(ux, x, y) - me.cx) * K, (me.by - y - push(uy, x, y)) * K, deep(b, x, y, high(x, y)) * K * (b ? -1 : 1)];
    me.at = (b, ax, ay) => { const x = ax / C, y = ay / C, e = 1.2, o = at3(b, x, y), l = at3(b, x - e, y), r = at3(b, x + e, y), u = at3(b, x, y - e), d = at3(b, x, y + e), A = [r[0] - l[0], r[1] - l[1], r[2] - l[2]], B = [u[0] - d[0], u[1] - d[1], u[2] - d[2]], s = b ? -1 : 1; return { x: o[0], y: o[1], z: o[2], nx: (A[1] * B[2] - A[2] * B[1]) * s, ny: (A[2] * B[0] - A[0] * B[2]) * s, nz: (A[0] * B[1] - A[1] * B[0]) * s }; };
    me.refresh(1); me.loops = loops.map(lp => lp.map(v => [pos[v * 3], pos[v * 3 + 1]]));
    return me;
  }

  /* ---- 毛のついた布 ---- */
  const DEFORM = `
    uniform float uPuff, uShrink, uSquash, uLean, uPokeAmt, uPokeR; uniform vec3 uPoke, uPokeDir;
    // 踊り：uDa = 横まげ・ひねり・左うで・右うで、uDb = 左足の上げ・右足の上げ・左足の前後・右足の前後、uDc = 体の高さ・幅の半分・前まげ・頭のかしげ
    uniform vec4 uDa, uDb, uDc, uArm;   // uArm：横に出っぱった左うで・右うでの、下の端と上の端の高さ（ない側は 0,0）
    vec3 dance(vec3 p){
      float t = clamp(p.y / uDc.x, 0.0, 1.1), s = smoothstep(-0.16, 0.16, p.x / uDc.y), g = 1.0 - smoothstep(0.04, 0.4, t), ax = clamp((abs(p.x) / uDc.y - 0.3) / 0.7, 0.0, 1.0), a = 1.25 * ax * ax / (ax + 0.25) * smoothstep(0.14, 0.42, t) * (1.0 - 0.55 * smoothstep(0.3, 0.85, t));
      float q = p.x < 0.0 ? -1.0 : 1.0, A = mix(uDa.z, uDa.w, s); vec2 am = q < 0.0 ? uArm.xy : uArm.zw;
      if (am.y > 0.0) {   // うで：肩を中心に回す（上へずらすだけだと、かたむけた分だけ細くなる）
        float d = (am.y - am.x) * 0.4 + uDc.x * 0.05, r = clamp(A / uDc.y * 1.9, -0.8, 0.8) * smoothstep(0.15, 0.6, ax) * smoothstep(am.x - d, am.x, p.y) * (1.0 - smoothstep(am.y, am.y + d, p.y)), cr = cos(r), sr = sin(r); vec2 o = vec2(q * 0.475 * uDc.y, (am.x + am.y) * 0.5), e = p.xy - o;
        p.xy = o + vec2(e.x * cr - q * e.y * sr, e.y * cr + q * e.x * sr); a = 0.0;
      }
      p.y += g * mix(uDb.x, uDb.y, s) + a * A * 0.4;   // うでのない丸い体は、頭まで引っぱられないよう、ひかえめに（つけたうでの部品は、JS 側でしっかり動かす） p.z += g * mix(uDb.z, uDb.w, s) + uDc.z * t * t;
      float h = uDc.w * smoothstep(0.45, 0.8, t), y0 = uDc.x * 0.5, ch = cos(h), sh = sin(h); p.xy = vec2(p.x * ch + (p.y - y0) * sh, y0 + (p.y - y0) * ch - p.x * sh);
      p.x += uDa.x * t * t; float w = uDa.y * (t - 0.25), cw = cos(w), sw = sin(w); p.xz = vec2(p.x * cw + p.z * sw, p.z * cw - p.x * sw); return p;
    }
    vec3 deform(vec3 p){
      if (uDc.x > 0.0) p = dance(p);
      vec3 d = p - uPoke; float k = exp(-dot(d, d) / (uPokeR * uPokeR));
      p += uPokeDir * uPokeAmt * k; p += (d - uPokeDir * dot(d, uPokeDir)) * k * uPokeAmt * 0.55;
      p.x += uLean * p.y * p.y * 0.35;
      float w = 1.0 / sqrt(uSquash); p.y *= uSquash; p.xz *= w; return p;
    }`;
  const VERT = `
    attribute float aS; uniform float uFur; uniform sampler2D uLen;
    #ifdef FELT
    uniform sampler2D uFelt; uniform vec4 uRel; varying vec4 vW;
    #endif
    varying vec3 vB, vN, vR, vV; varying vec2 vUv; varying float vS, vL, vK;
    ${DEFORM}
    void main(){
      vUv = uv; vS = aS; vB = position; vR = normal; vec2 ll = texture2D(uLen, uv).rg; vL = position.z < 0.0 ? ll.g : ll.r;
      vec3 n = normalize(vec3(normal.xy * max(uPuff, 0.08), normal.z + sign(normal.z) * 0.001));
      vec3 p = vec3(position.xy * uShrink, position.z * uPuff);
      #ifdef FELT
      vec3 fw = texture2D(uFelt, vec2(uv.x * 0.5 + (position.z < 0.0 ? 0.5 : 0.0), uv.y)).rgb; vW = vec4(max(0.0, 1.0 - fw.x - fw.y - fw.z), fw); vL *= dot(vW, uRel);
      #endif
      float l = uFur * vL;
      p += n * l * aS + vec3(0.0, -1.0, 0.0) * l * aS * aS * 0.25;
      vec3 d = p - uPoke; vK = exp(-dot(d, d) / (uPokeR * uPokeR)) * uPokeAmt;
      vec4 w = modelMatrix * vec4(deform(p), 1.0);
      n = normalize(n + (d - uPokeDir * dot(d, uPokeDir)) * vK * 5.0 * -1.0);
      vN = normalize(mat3(modelMatrix) * n); vV = cameraPosition - w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `
    precision highp float;
    uniform sampler2D uFront, uBack, uCloth; uniform float uTile, uBump, uDeep, uFuzz, uFur, uSeam, uSel, uShine;
    #ifdef DYE
    uniform sampler2D uDye;
    #endif
    #ifdef TUCK
    uniform vec4 uTuck[8];
    #endif
    #ifdef FELT
    uniform sampler2D uC0, uC1, uC2, uC3; uniform vec4 uP[4]; uniform vec4 uShn; varying vec4 vW;
    vec3 cloth(int k, vec2 p, vec2 a, vec2 b){ if (k == 0) return texture2DGradEXT(uC0, p, a, b).rgb; if (k == 1) return texture2DGradEXT(uC1, p, a, b).rgb; if (k == 2) return texture2DGradEXT(uC2, p, a, b).rgb; return texture2DGradEXT(uC3, p, a, b).rgb; }
    #endif
    uniform vec4 uMark, uMark2; uniform vec3 uKey, uKeyCol, uSky, uGround;
    varying vec3 vB, vN, vR, vV; varying vec2 vUv; varying float vS, vL, vK;
    float h1(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float n1(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
      return mix(mix(mix(h1(i), h1(i + e.yxx), f.x), mix(h1(i + e.xyx), h1(i + e.yyx), f.x), f.y), mix(mix(h1(i + e.xxy), h1(i + e.yxy), f.x), mix(h1(i + e.xyy), h1(i + e.yyy), f.x), f.y), f.z); }
    float ring(vec4 m){ if (m.w < 0.5 || vB.z * m.z < -0.02) return 0.0; float d = length((vUv - m.xy) * vec2(200.0, 220.0)), e = max(0.7, fwidth(d) * 1.4); return 0.16 * step(d, m.w) + 0.75 * (1.0 - smoothstep(e, e * 2.0, abs(d - m.w))); }
    void main(){
      vec3 rn = normalize(vR), w = pow(abs(rn), vec3(4.0)); w /= w.x + w.y + w.z;
      // 布の写真を、前・横・上の3方向から貼ってなじませる
      #ifdef FELT
      // 布がちがう所のさかい目は、毛の1本ごとにどちらかの布にして、まぜる
      float pm = max(max(vW.x, vW.y), max(vW.z, vW.w)), pk = pm > 0.92 ? 0.5 : n1(vB * 120.0) * 0.8 + 0.1; int ck = vW.x > pk ? 0 : vW.x + vW.y > pk ? 1 : vW.x + vW.y + vW.z > pk ? 2 : 3; vec4 cp = ck == 0 ? uP[0] : ck == 1 ? uP[1] : ck == 2 ? uP[2] : uP[3]; float shine = ck == 0 ? uShn.x : ck == 1 ? uShn.y : ck == 2 ? uShn.z : uShn.w;
      float cTile = cp.x, cBump = cp.y, cDeep = cp.z, cFuzz = cp.w; vec3 q = vB * cTile, qa = dFdx(vB) * cTile, qb = dFdy(vB) * cTile, tx = vec3(0.5), ty = tx, tz = tx;
      if (w.x > 0.03) tx = cloth(ck, q.zy, qa.zy, qb.zy); if (w.y > 0.03) ty = cloth(ck, q.xz, qa.xz, qb.xz); if (w.z > 0.03) tz = cloth(ck, q.xy, qa.xy, qb.xy);
      #else
      float shine = uShine; float cTile = uTile, cBump = uBump, cDeep = uDeep, cFuzz = uFuzz; vec3 q = vB * uTile, tx = texture2D(uCloth, q.zy).rgb, ty = texture2D(uCloth, q.xz).rgb, tz = texture2D(uCloth, q.xy).rgb;
      #endif
      float hgt = tx.b * w.x + ty.b * w.y + tz.b * w.z;
      if (vS > 0.0) { float lim = mix(hgt * 1.15, n1(vB * 144.0 * cTile), cFuzz); if (vS > lim) discard; }
      vec3 bump = vec3(0.0, tx.g - 0.5, tx.r - 0.5) * w.x + vec3(ty.r - 0.5, 0.0, ty.g - 0.5) * w.y + vec3(tz.r - 0.5, tz.g - 0.5, 0.0) * w.z;
      float fs = smoothstep(-0.10, 0.10, rn.z), dE = 0.0; vec3 base = mix(texture2D(uBack, vUv).rgb, texture2D(uFront, vUv).rgb, fs);
      #ifdef DYE
      // 服：なぞった所に、別の色・柄の布を重ねる。さかい目は少し暗くして、縫い目に見せる
      vec2 du = vec2(vUv.x * 0.5, vUv.y); vec4 dy = mix(texture2D(uDye, du + vec2(0.5, 0.0)), texture2D(uDye, du), fs); base = mix(base, dy.rgb, dy.a); dE = clamp(fwidth(dy.a) * 2.2, 0.0, 1.0) * step(0.02, dy.a);
      #endif
      vec3 N = normalize(vN + bump * cBump), V = normalize(vV), L = normalize(uKey);
      float nl = dot(N, L), wrap = clamp((nl + 0.5) / 1.5, 0.0, 1.0); wrap = wrap * wrap * (1.6 - 0.6 * wrap);
      vec3 amb = mix(uGround, uSky, N.y * 0.5 + 0.5);
      float ao = (1.0 + (hgt - 0.5) * cDeep) * (1.0 - 0.32 * dE);              // 毛のくぼみは少し暗い
      float seam = 1.0 - uSeam * exp(-vB.z * vB.z / 0.00016);                  // 表と裏を縫い合わせた線
      float edge = pow(clamp(1.0 - abs(dot(normalize(vN), V)), 0.0, 1.0), 3.0);
      #ifdef TUCK
      for (int i = 0; i < 8; i++) { vec4 k = uTuck[i]; if (k.z > 0.0 && vB.z * k.w > -0.02) ao *= 1.0 - 0.34 * (1.0 - smoothstep(0.5, 1.0, length((vUv - k.xy) * vec2(200.0, 220.0)) / k.z)); }
      #endif
      vec3 c = base * (amb + uKeyCol * wrap) * ao * seam;
      c += (base * 0.75 + 0.1) * edge * 0.30 * (0.35 + wrap);                 // ふちの、やわらかい毛の光
      vec3 hv = normalize(L + V); c += (uKeyCol * pow(max(dot(N, hv), 0.0), 14.0) * 0.5 + base * edge * 0.45) * shine;   // サテン・ベロアのつや
      c *= 1.0 - clamp(vK, 0.0, 0.5) * 0.55;
      c = mix(c, vec3(1.0, 0.80, 0.86), uSel);
      c = mix(c, vec3(1.0, 0.93, 0.95), min(0.85, max(ring(uMark), ring(uMark2))));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`;
  let CT = null;
  function cloths() { CT = CT || {}; for (const k in CLOTH_TEX) if (!CT[k]) { const t = new THREE.TextureLoader().load(CLOTH_TEX[k]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; CT[k] = t; } return CT; }
  const ctex = id => cloths()[id] || cloths().nameraka;   // 追加の布がまだ読みこめていない間は、なめらか
  const light = { uKey: { value: new THREE.Vector3(-0.55, 0.85, 0.75) }, uKeyCol: { value: new THREE.Color(1.0, 0.94, 0.85) }, uSky: { value: new THREE.Color(0.62, 0.61, 0.63) }, uGround: { value: new THREE.Color(0.40, 0.33, 0.30) } };

  function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }

  /* ---- ぬいぐるみ1つ ---- */
  // opt: {art, body, cloth（CLOTHS の1つ）, parts, join, trim, gap, shells}
  function make(opt) {
    const p = pattern(opt.art, opt); if (!p || p.cells < (opt.min || 260)) return null;
    const s = shape(p), g = new THREE.InstancedBufferGeometry(), shells = opt.shells || NUI_SHELLS.n;
    g.index = s.geo.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, s.geo.getAttribute(k));
    const a = new Float32Array(shells); for (let i = 0; i < shells; i++) a[i] = i / (shells - 1);
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 1)); g.instanceCount = shells;
    const len = new THREE.DataTexture(p.lenTex, W, H); len.flipY = true; len.magFilter = len.minFilter = THREE.LinearFilter; len.needsUpdate = true;
    const cl = opt.cloth;
    const u = { uPuff: { value: 1 }, uShrink: { value: 1 }, uSquash: { value: 1 }, uLean: { value: 0 }, uPokeAmt: { value: 0 }, uPokeR: { value: 0.26 }, uPoke: { value: new THREE.Vector3() }, uPokeDir: { value: new THREE.Vector3(0, 0, -1) }, uDa: { value: new THREE.Vector4() }, uDb: { value: new THREE.Vector4() }, uDc: { value: new THREE.Vector4() }, uArm: { value: new THREE.Vector4() },
      uFur: { value: cl.len }, uCloth: { value: null }, uTile: { value: 1 }, uBump: { value: 1 }, uDeep: { value: 0.5 }, uFuzz: { value: 0.5 }, uShine: { value: 0 }, uSeam: { value: 0.3 }, uSel: { value: 0 }, uTuck: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uMark: { value: new THREE.Vector4() }, uMark2: { value: new THREE.Vector4() }, uLen: { value: len }, uFront: { value: texture(p.front) }, uBack: { value: texture(p.back) }, ...light };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, defines: { TUCK: 1 } });
    const group = new THREE.Group(), fur = new THREE.Mesh(g, mat); fur.frustumCulled = false; group.add(fur);
    // 影を落とすための、見えない体
    const dep = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `uniform float uFur; ${DEFORM} varying vec2 vZ; void main(){ vec3 n = normalize(vec3(normal.xy * max(uPuff, 0.08), normal.z + 0.0001)); gl_Position = projectionMatrix * modelViewMatrix * vec4(deform(vec3(position.xy * uShrink, position.z * uPuff) + n * uFur * 0.55), 1.0); vZ = gl_Position.zw; }`, fragmentShader: '#include <packing>\nvarying vec2 vZ; void main(){ gl_FragColor = packDepthToRGBA(0.5 * vZ.x / vZ.y + 0.5); }' });
    const caster = new THREE.Mesh(s.geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); caster.castShadow = true; caster.customDepthMaterial = dep; caster.frustumCulled = false; group.add(caster);
    const me = { group, u, shape: s, loops: s.loops, traits: p.traits, cloth: cl, parts: [], furMax: cl.len, geo: s.geo };
    const box = { w: 0, top: 0, low: 0, front: 0, back: 0 };   // 縫いつけた手足もふくめた大きさ
    for (const [k, f] of Object.entries({ w: () => Math.max(s.w, box.w), h: () => Math.max(s.h, box.top) + box.low, low: () => box.low, front: () => Math.max(s.front, box.front), back: () => Math.max(s.back, box.back) })) Object.defineProperty(me, k, { get: f });
    // 場所ごとの布：表・裏それぞれ 100×110 ます。0 = 全体の布、1〜 = CLOTHS の番号+1。ぬった時だけ、専用の描き方に切りかえる
    // 1つのぬいぐるみに使える布は、体の布をふくめて4種類まで（me.slots）
    const FW = W / 2, FH = H / 2, felt = [new Uint8Array(FW * FH), new Uint8Array(FW * FH)], ft = new Uint8Array(FW * 2 * FH * 4); let fTex = null; me.slots = [CLOTHS.indexOf(cl)];
    const clothOf = q => q.cl === undefined ? me.cloth : CLOTHS[q.cl];
    me.feltOn = () => { if (fTex) return; fTex = new THREE.DataTexture(ft, FW * 2, FH); fTex.flipY = true; fTex.magFilter = fTex.minFilter = THREE.LinearFilter; Object.assign(u, { uFelt: { value: fTex }, uRel: { value: new THREE.Vector4(1, 1, 1, 1) }, uShn: { value: new THREE.Vector4() }, uC0: { value: null }, uC1: { value: null }, uC2: { value: null }, uC3: { value: null }, uP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } }); mat.defines.FELT = 1; mat.needsUpdate = true; feltUp(); };
    // 布 k（CLOTHS の番号）を、まだぬれるか
    me.canFelt = k => { const base = CLOTHS.indexOf(me.cloth); return k === base || me.slots.includes(k) || me.slots.length < 4; };
    const feltUp = () => {
      const base = CLOTHS.indexOf(me.cloth), used = []; for (const F of felt) for (let i = 0; i < F.length; i++) { const v = F[i] - 1; if (v >= 0 && v !== base && !used.includes(v)) used.push(v); } me.slots = [base, ...used.slice(0, 3)]; me.felted = used.length > 0;
      if (!fTex) return;
      for (let j = 0; j < 4; j++) { const c = CLOTHS[me.slots[j] ?? base]; u['uC' + j].value = ctex(c.id); u.uP.value[j].set(c.tile, c.bump, c.deep, c.fuzz); u.uRel.value.setComponent(j, c.len / me.cloth.len); u.uShn.value.setComponent(j, c.sh || 0); }
      for (let b = 0; b < 2; b++) for (const j of [1, 2, 3]) { const F = felt[b], k = me.slots[j] ?? -1, is = (x, y) => { const v = F[Math.max(0, Math.min(FH - 1, y)) * FW + Math.max(0, Math.min(FW - 1, x))]; return (v ? v - 1 : base) === k ? 1 : 0; }; for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) ft[(y * FW * 2 + x + b * FW) * 4 + j - 1] = k < 0 ? 0 : (is(x, y) * 4 + (is(x - 1, y) + is(x + 1, y) + is(x, y - 1) + is(x, y + 1)) * 2 + is(x - 1, y - 1) + is(x + 1, y - 1) + is(x - 1, y + 1) + is(x + 1, y + 1)) / 16 * 255; }
      fTex.needsUpdate = true;
    };
    // (x0, y0) から (x1, y1) まで、半径 r で布 k をぬる（型紙のます）。ふちの近くは、反対の面にも回りこむ
    me.brush = (b, x0, y0, x1, y1, r, k) => {
      let hit = 0; const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
      for (let y = Math.max(0, (Math.min(y0, y1) - r) / 2 | 0); y < Math.min(FH, (Math.max(y0, y1) + r) / 2 + 1); y++) for (let x = Math.max(0, (Math.min(x0, x1) - r) / 2 | 0); x < Math.min(FW, (Math.max(x0, x1) + r) / 2 + 1); x++) {
        const X = x * 2 + 0.5, Y = y * 2 + 0.5, t = Math.max(0, Math.min(1, ((X - x0) * dx + (Y - y0) * dy) / l2)); if (Math.hypot(X - x0 - dx * t, Y - y0 - dy * t) > r) continue; const i = y * FW + x;
        for (const c of sample(p.sd, X, Y) < 3 ? [0, 1] : [b]) if (felt[c][i] !== k && (!k || me.canFelt(k - 1))) { felt[c][i] = k; if (p.sd[y * 2 * W + x * 2] > 0) hit = 1; }
      }
      if (hit) { feltUp(); fixParts(); } return hit;
    };
    me.feltClear = () => { felt.forEach(F => F.fill(0)); feltUp(); fixParts(); };
    const DW = W * 2, DH = H * 2; let dyeCv = null, dyeG = null, dyeTex = null, edgeM = null, tmp = null;
    me.dyeOn = () => { if (dyeCv) return; dyeCv = mk(DW * 2, DH); dyeG = dyeCv.getContext('2d'); dyeTex = texture(dyeCv); u.uDye = { value: dyeTex }; mat.defines.DYE = 1; mat.needsUpdate = true;
      // ふちの近く（横から見える所）は、反対の面にも回りこむ
      edgeM = mk(DW, DH); const g = edgeM.getContext('2d'), im = g.createImageData(DW, DH); for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) if (sample(p.sd, x / 2, y / 2) < 3) im.data[(y * DW + x) * 4 + 3] = 255; g.putImageData(im, 0, 0); tmp = mk(DW, DH); };
    // (x0, y0) から (x1, y1) まで、半径 r で服をぬる。fill は色か柄（null は消す）
    me.dye = (b, x0, y0, x1, y1, r, fill) => {
      me.dyeOn(); const line = (g, w) => { g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x0 * 2, y0 * 2); g.lineTo(x1 * 2 + 0.01, y1 * 2); g.stroke(); };
      dyeG.save(); dyeG.beginPath(); dyeG.rect(b * DW, 0, DW, DH); dyeG.clip(); dyeG.translate(b * DW, 0); dyeG.globalCompositeOperation = fill ? 'source-over' : 'destination-out'; dyeG.strokeStyle = fill || '#000'; line(dyeG, r * 4); dyeG.restore();
      const t = tmp.getContext('2d'); t.clearRect(0, 0, DW, DH); t.globalCompositeOperation = 'source-over'; t.strokeStyle = fill || '#000'; line(t, r * 4); t.globalCompositeOperation = 'destination-in'; t.drawImage(edgeM, 0, 0);
      dyeG.save(); dyeG.globalCompositeOperation = fill ? 'source-over' : 'destination-out'; dyeG.drawImage(tmp, (1 - b) * DW, 0); dyeG.restore(); dyeTex.needsUpdate = true; if (fill) me.dyed = true;
    };
    me.dyeClear = () => { if (!dyeCv) return; dyeG.clearRect(0, 0, DW * 2, DH); dyeTex.needsUpdate = true; me.dyed = false; };
    // ---- 服を取っておく・ほかの子に着せる。体の大きさ（型紙の上の、体がある四角）に合わせて、のばして着せる ----
    me.box = (() => { let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p.sd[y * W + x] > 0.25) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 > x0 ? [x0, y0, x1 + 1, y1 + 1] : [0, 0, W, H]; })();
    me.outfit = () => ({ dye: me.dyed && dyeCv ? packDye() : '', felt: packFelt(), box: me.box.slice() });
    me.wearOutfit = (o, done) => {
      const [a0, b0, a1, b1] = o.box, [c0, d0, c1, d1] = me.box, sx = (c1 - c0) / (a1 - a0), sy = (d1 - d0) / (b1 - b0);
      // 布の場所（100×110 ます）
      const src = [new Uint8Array(FW * FH), new Uint8Array(FW * FH)]; if (o.felt) { const t = atob(o.felt); let j = 0; for (let i = 0; i < t.length; i += 2) for (let n = t.charCodeAt(i + 1); n--; j++) { const F = src[j / (FW * FH) | 0]; if (F) F[j % (FW * FH)] = Math.min(CLOTHS.length, t.charCodeAt(i)); } }
      for (let b = 0; b < 2; b++) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const X = ((x + 0.5) * 2 - c0) / sx + a0, Y = ((y + 0.5) * 2 - d0) / sy + b0, i = Math.floor(Y / 2) * FW + Math.floor(X / 2); felt[b][y * FW + x] = X >= 0 && Y >= 0 && X < W && Y < H ? src[b][i] : 0; }
      if (o.felt) me.feltOn(); feltUp(); fixParts();
      // 色と柄
      me.dyeClear(); if (!o.dye) { if (done) done(); return; } me.dyeOn(); const im = new Image(); im.onload = () => { dyeG.clearRect(0, 0, DW * 2, DH); for (let b = 0; b < 2; b++) { dyeG.save(); dyeG.beginPath(); dyeG.rect(b * DW, 0, DW, DH); dyeG.clip(); dyeG.drawImage(im, b * DW + a0 * 2, b0 * 2, (a1 - a0) * 2, (b1 - b0) * 2, b * DW + c0 * 2, d0 * 2, (c1 - c0) * 2, (d1 - d0) * 2); dyeG.restore(); } dyeTex.needsUpdate = true; me.dyed = true; if (window.nuiWake) nuiWake(); if (done) done(); }; im.src = o.dye;
    };
    const packDye = () => me.dyed && dyeCv ? (u2 => u2.startsWith('data:image/webp') ? u2 : dyeCv.toDataURL('image/png'))(dyeCv.toDataURL('image/webp', 0.9)) : '';
    const unpackDye = t => { me.dyeClear(); if (!t) return; me.dyeOn(); me.dyed = true; const i = new Image(); i.onload = () => { if (window.nuiWake) nuiWake(); dyeG.clearRect(0, 0, DW * 2, DH); dyeG.drawImage(i, 0, 0, DW * 2, DH); dyeTex.needsUpdate = true; }; i.src = t; };
    me.relAt = (b, x, y) => { const v = felt[b][Math.max(0, Math.min(FH - 1, y / 6 | 0)) * FW + Math.max(0, Math.min(FW - 1, x / 6 | 0))]; return v ? CLOTHS[v - 1].len / me.cloth.len : 1; };
    const packFelt = () => { if (!felt.some(F => F.some(v => v))) return ''; const o = []; for (const F of felt) for (let i = 0; i < F.length;) { let n = 1; while (n < 255 && i + n < F.length && F[i + n] === F[i]) n++; o.push(F[i], n); i += n; } return b64(o); };
    const unpackFelt = t => { felt.forEach(F => F.fill(0)); if (t) { const a = atob(t); let j = 0; for (let i = 0; i < a.length; i += 2) for (let n = a.charCodeAt(i + 1); n--; j++) { const F = felt[j / (FW * FH) | 0]; if (F) F[j % (FW * FH)] = Math.min(CLOTHS.length, a.charCodeAt(i)); } me.feltOn(); } feltUp(); };
    me.wear = c => { me.cloth = c; me.furMax = c.len; u.uFur.value = c.len; u.uCloth.value = ctex(c.id); u.uTile.value = c.tile; u.uBump.value = c.bump; u.uDeep.value = c.deep; u.uFuzz.value = c.fuzz; u.uShine.value = c.sh || 0; for (const t of me.parts) if (t.soft) t.soft.wear(clothOf(t.q)); feltUp(); };
    [opt.parts || [], opt.partsB || []].forEach((list, b) => { for (const q of list) if (q.id !== 'cheek') { const soft = q.id === 'nuno' ? nunoMesh(q, s.sc, shells) : q.id === 'kaita' ? kaitaMesh(q, s.sc, shells) : null; if (SOFT[q.id] && !soft) continue; const o = soft ? soft.o : partMesh(q, s.sc); if (!o) continue; group.add(o); me.parts.push({ o, q, b, soft, at: null }); } }); me.wear(cl);
    const rc = new THREE.Raycaster(), probe = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), Z = new THREE.Vector3(0, 0, 1), Yt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), P1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), nm = new THREE.Matrix3();
    // 縫いつけた部品の、いちばん手前の面
    const face = (m, x, y, side) => { probe.geometry = m.soft.geo; probe.matrixWorld = m.mat; rc.set(P1.set(x, y, side * 9), new THREE.Vector3(0, 0, -side)); const h = rc.intersectObject(probe, false)[0]; if (!h) return null; const k = h.face.normal.clone().applyMatrix3(nm.getNormalMatrix(m.mat)).normalize(); return { x, y, z: h.point.z, nx: k.x, ny: k.y, nz: k.z }; };
    const fixParts = () => {
      Object.assign(box, { w: 0, top: 0, low: 0, front: 0, back: 0 }); let shade = 0; const done = [];
      for (const t of [...me.parts.filter(v => v.soft), ...me.parts.filter(v => !v.soft)]) {
        const q = t.q, px = t.b ? AW - q.x : q.x, side = t.b ? -1 : 1, z = t.soft ? q.z || 0 : 0; let a = s.at(t.b, px, q.y), on = null;
        if (z >= 0) for (const m of done) if (m.b === t.b) { const h = face(m, a.x, a.y, side); if (h && h.z * side > a.z * side) { a = h; on = m; } }
        t.at = a; t.rel = on ? clothOf(on.q).len / me.cloth.len : me.relAt(t.b, px, q.y); if (!t.soft) continue; const f = t.soft, l = Math.hypot(a.nx, a.ny, a.nz) || 1;
        // 前後（z）：0 は表面、-1 は反対側の面、+ は手前へうかせる
        if (z < 0) a.z += (s.at(1 - t.b, px, q.y).z - a.z) * -z; else { const k = z * 0.6 - f.sink(); a.x += a.nx / l * k; a.y += a.ny / l * k; a.z += a.nz / l * k; }
        // 向き：紙の上での向き（r）と、手前へたおす角度（t）
        const r = q.r || 0, dx = f.dir[0] * (q.flip && q.id === 'kaita' ? -1 : 1), dy = f.dir[1], D = new THREE.Vector3(dx * Math.cos(r) - dy * Math.sin(r), -(dx * Math.sin(r) + dy * Math.cos(r)), 0);
        t.quat = new THREE.Quaternion().setFromAxisAngle(D.cross(Z).normalize(), q.t || 0).multiply(Q1.setFromAxisAngle(Z, -r)); if (t.b) t.quat.premultiply(Yt);
        t.sx = q.flip && q.id === 'kaita' ? -1 : 1; t.mat = new THREE.Matrix4().compose(new THREE.Vector3(a.x, a.y, a.z), t.quat, new THREE.Vector3(t.sx * f.r, f.r, f.r * f.thick)); done.push(t);
        const p = f.geo.attributes.position, e = f.fur * 0.5; for (let i = 0; i < p.count; i += f.step) { P1.fromBufferAttribute(p, i).applyMatrix4(t.mat); box.w = Math.max(box.w, (Math.abs(P1.x) + e) * 2); box.top = Math.max(box.top, P1.y + e); box.low = Math.max(box.low, e - P1.y); box.front = Math.max(box.front, P1.z + e); box.back = Math.max(box.back, e - P1.z); }
        if (shade < 8 && !on && q.id === 'nuno' && z > -0.3 && (q.f ?? 1) > 0.4) u.uTuck.value[shade++].set((px / C) / W, 1 - (q.y / C) / H, q.s * Math.min(1.3, q.w || 1) * 0.72 / C, side);
      }
      while (shade < 8) u.uTuck.value[shade++].set(0, 0, 0, 0);
    };
    // 部品の数値を変えた後に呼ぶ
    me.update = t => { if (t.soft) t.soft.update(clothOf(t.q)); else t.o.scale.setScalar(t.q.s / C / 2 * U * s.sc); fixParts(); me.place(); };
    me.fix = fixParts;
    me.refresh = times => { s.refresh(times); fixParts(); }; fixParts();
    // 綿の量をしまう・もどす（棚に残す時と、「もどす」）
    me.pack = () => [...pack(s), packFelt(), packDye()]; me.unpack = k => { if (k) { unpack(s, k); unpackFelt(k[4]); unpackDye(k[5]); me.refresh(260); } };
    // 綿が効く範囲の印（x, y は型紙のます。b: 0 表 / 1 裏）
    me.mark = list => { for (const t of me.parts) if (t.soft) { t.soft.u.uMark.value.w = 0; const k = list && list.find(v => v.part === t); if (k && k.x !== undefined) t.soft.u.uMark.value.set((k.x + 0.5) / W, 1 - (k.y + 0.5) / H, k.b ? -1 : 1, k.r); t.soft.u.uSel.value = me.sel && me.sel.includes(t.q) ? 0.2 : k && k.x === undefined ? 0.2 : 0; } [u.uMark, u.uMark2].forEach((m, i) => { const k = list && list[i]; if (k && !k.part) m.value.set((k.x + 0.5) / W, 1 - (k.y + 0.5) / H, k.b ? -1 : 1, k.r); else m.value.w = 0; }); };
    // 体と同じ変形を、部品にも
    const v = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3(), mx = new THREE.Matrix4();
    // 踊りの形（上の dance と同じ計算）。k が空なら、踊っていない形にもどす
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
    // 横に出っぱったうでを、形から探す（はしの方だけを見て、高さの幅がせまければ、うで）
    me.findArms = () => { const P = me.geo.attributes.position, y = [9, -9, 9, -9]; for (let i = 0; i < P.count; i++) { const x = P.getX(i), j = x < 0 ? 0 : 2; if (Math.abs(x) > me.w * 0.36) { y[j] = Math.min(y[j], P.getY(i)); y[j + 1] = Math.max(y[j + 1], P.getY(i)); } } const ok = j => y[j + 1] > y[j] && y[j + 1] - y[j] < me.w * 0.32; u.uArm.value.set(ok(0) ? y[0] : 0, ok(0) ? y[1] : 0, ok(2) ? y[2] : 0, ok(2) ? y[3] : 0); };
    me.dance = k => { if (!k) { u.uDc.value.set(0, 0, 0, 0); return; } if (!u.uDc.value.x) me.findArms(); u.uDa.value.set(k.bend || 0, k.twist || 0, k.aL || 0, k.aR || 0); u.uDb.value.set(k.lL || 0, k.lR || 0, k.zL || 0, k.zR || 0); u.uDc.value.set(me.h, me.w / 2, k.nod || 0, k.head || 0); };
    let limb = false; const danceAt = p => { const A = u.uDa.value, B = u.uDb.value, D = u.uDc.value; if (!D.x) return p; const t = Math.max(0, Math.min(1.1, p.y / D.x)), s = ss(-0.16, 0.16, p.x / D.y), g = 1 - ss(0.04, 0.4, t), ax = Math.max(0, Math.min(1, (Math.abs(p.x) / D.y - 0.3) / 0.7)), a = 1.25 * ax * ax / (ax + 0.25) * ss(0.14, 0.42, t) * (1 - 0.55 * ss(0.3, 0.85, t));
      const q = p.x < 0 ? -1 : 1, M = u.uArm.value, lo = q < 0 ? M.x : M.z, up = q < 0 ? M.y : M.w, am = mix(A.z, A.w, s), arm = up > 0;
      if (arm) { const f = (up - lo) * 0.4 + D.x * 0.05, r = Math.max(-0.8, Math.min(0.8, am / D.y * 1.9)) * ss(0.15, 0.6, ax) * ss(lo - f, lo, p.y) * (1 - ss(up, up + f, p.y)), cr = Math.cos(r), sr = Math.sin(r), ox = q * 0.475 * D.y, oy = (lo + up) / 2, X = p.x - ox, Y = p.y - oy; p.x = ox + X * cr - q * Y * sr; p.y = oy + Y * cr + q * X * sr; }
      p.y += g * mix(B.x, B.y, s) + (arm ? 0 : a * am * (limb ? 1 : 0.4)); p.z += g * mix(B.z, B.w, s) + D.z * t * t; const h = D.w * ss(0.45, 0.8, t), y0 = D.x * 0.5, ch = Math.cos(h), sh = Math.sin(h), x1 = p.x * ch + (p.y - y0) * sh; p.y = y0 + (p.y - y0) * ch - p.x * sh; p.x = x1 + A.x * t * t; const w = A.y * (t - 0.25), cw = Math.cos(w), sw = Math.sin(w), x2 = p.x * cw + p.z * sw; p.z = p.z * cw - p.x * sw; p.x = x2; return p; };
    // 踊っている時の、その場所の向き（部品も体と一緒にかたむく）
    const e0 = new THREE.Vector3(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), aq = new THREE.Quaternion(), Z1 = new THREE.Vector3(0, 0, 1);
    const danceQ = (p, soft) => { const E = 0.06; danceAt(e0.copy(p)); danceAt(ex.copy(p).setX(p.x + E)).sub(e0).normalize(); danceAt(ey.copy(p).setY(p.y + E)).sub(e0); ez.crossVectors(ex, ey).normalize(); ey.crossVectors(ez, ex); dq.setFromRotationMatrix(dm.makeBasis(ex, ey, ez));
      if (soft) { const D = u.uDc.value, A = u.uDa.value, t = p.y / D.x, k = Math.abs(p.x) / D.y; const M = u.uArm.value; if (k > 0.35 && t > 0.2 && t < 0.6 && !(p.x < 0 ? M.y : M.w)) dq.multiply(aq.setFromAxisAngle(Z1, (p.x < 0 ? -A.z : A.w) * 2.6 / D.y)); } return dq; };
    me.deform = (q) => { if (u.uDc.value.x) danceAt(q); d.copy(q).sub(u.uPoke.value); const r = u.uPokeR.value, k = Math.exp(-d.lengthSq() / (r * r)) * u.uPokeAmt.value, dir = u.uPokeDir.value, dd = d.dot(dir); q.addScaledVector(dir, k); q.addScaledVector(d, k * 0.55).addScaledVector(dir, -dd * k * 0.55); q.x += u.uLean.value * q.y * q.y * 0.35; const w = 1 / Math.sqrt(u.uSquash.value); q.y *= u.uSquash.value; q.x *= w; q.z *= w; return q; };
    me.place = (time = 0) => {
      const pf = u.uPuff.value, sh = u.uShrink.value;
      for (const t of me.parts) {
        if (t.soft) {
          const f = t.soft, k = f.r * Math.min(1, 0.4 + 0.6 * pf); v.set(t.at.x * sh, t.at.y * sh, t.at.z * pf); const on = u.uDc.value.x > 0; limb = true; if (on) danceQ(v, true); me.deform(v); limb = false; t.o.position.copy(v); t.o.quaternion.copy(t.quat); if (on) t.o.quaternion.premultiply(dq); t.o.scale.set(t.sx * k, k, k); continue;
        }
        n.set(t.at.nx * pf, t.at.ny * pf, t.at.nz).normalize(); v.set(t.at.x * sh, t.at.y * sh, t.at.z * pf).addScaledVector(n, u.uFur.value * t.rel * (t.o.userData.lift ?? 0.22));
        const on = u.uDc.value.x > 0; if (on) danceQ(v); me.deform(v); t.o.position.copy(v); rt.set(0, 1, 0).cross(n).normalize(); up.copy(n).cross(rt); t.o.quaternion.setFromRotationMatrix(mx.makeBasis(rt, up, n)); t.o.rotateZ(-(t.q.r || 0)); if (t.q.t) t.o.rotateX(-t.q.t); if (on) t.o.quaternion.premultiply(dq);
        if (t.o.userData.pupil) { const e = t.o.userData.pupil, a = u.uLean.value * 9 + Math.sin(time * 2 + t.at.x * 5) * 0.1; e.position.x = Math.sin(a) * 0.36; e.position.y = -Math.cos(a) * 0.36; }
      }
    };
    me.set = (k) => { for (const q in k) if (u['u' + q]) u['u' + q].value = k[q]; };
    me.puff = (f) => { u.uPuff.value = f; me.place(); };
    me.dispose = () => { group.removeFromParent(); g.dispose(); s.geo.dispose(); mat.dispose(); dep.dispose(); for (const t of me.parts) if (t.soft) t.soft.dispose(); for (const k of ['uLen', 'uFront', 'uBack', 'uFelt', 'uDye']) if (u[k]) u[k].value.dispose(); };
    me.puff(1); return me;
  }

  const b64 = a => { let t = ''; for (let i = 0; i < a.length; i++) t += String.fromCharCode(a[i]); return btoa(t); };
  const pack = s => [...s.G.map(a => b64(a.map(v => Math.round(v * 100)))), ...s.B.map(a => a.some(v => v) ? b64(a.map(v => Math.max(0, Math.min(255, Math.round(v * 2.5 + 100))))) : '')];
  const unpack = (s, k) => { for (const b of [0, 1]) { const x = atob(k[b]); for (let i = 0; i < x.length; i++) s.G[b][i] = x.charCodeAt(i) / 100; s.B[b].fill(0); if (k[b + 2]) { const y = atob(k[b + 2]); for (let i = 0; i < y.length; i++) s.B[b][i] = (y.charCodeAt(i) - 100) / 2.5; } } };

  /* ---- 縫いつける部品。体と同じ布でできている ----
     nuno  … 2つの丸をつないだ形。{ s 太さ, l 長さ, k 先の太さ, f ひらたさ, b まがり, w 太さの倍率（長さは変えない）, m もよう, c 色, c2 もようの色 }
     kaita … 紙に描いた形（ARTS に絵）。{ a 絵の番号, s 大きさ, f 厚み, g 綿の量 }
     どちらも { x, y 根もとの場所, r 向き, t たおす, z 前後, flip 左右の相手 } */
  const SOFT = { nuno: 1, kaita: 1 }, ARTS = {};
  let WHITE = null;
  function skin(geo, f, b, lenTex, shells, seam) {
    const ig = new THREE.InstancedBufferGeometry(); ig.index = geo.index; for (const k of ['position', 'normal', 'uv']) ig.setAttribute(k, geo.getAttribute(k)); const a = new Float32Array(shells); for (let i = 0; i < shells; i++) a[i] = i / (shells - 1); ig.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 1)); ig.instanceCount = shells;
    if (!WHITE) { WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.needsUpdate = true; }
    const tf = texture(f), tb = texture(b), V3 = () => ({ value: new THREE.Vector3(0, 0, -1) });
    const u = { uPuff: { value: 1 }, uShrink: { value: 1 }, uSquash: { value: 1 }, uLean: { value: 0 }, uPokeAmt: { value: 0 }, uPokeR: { value: 1 }, uPoke: V3(), uPokeDir: V3(), uDa: { value: new THREE.Vector4() }, uDb: { value: new THREE.Vector4() }, uDc: { value: new THREE.Vector4() }, uArm: { value: new THREE.Vector4() }, uFur: { value: 0 }, uCloth: { value: null }, uTile: { value: 1 }, uBump: { value: 1 }, uDeep: { value: 0.5 }, uFuzz: { value: 0.5 }, uShine: { value: 0 }, uSeam: { value: seam }, uSel: { value: 0 }, uMark: { value: new THREE.Vector4() }, uMark2: { value: new THREE.Vector4() }, uLen: { value: lenTex || WHITE }, uFront: { value: tf }, uBack: { value: tb }, ...light };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG }), o = new THREE.Group(), fur = new THREE.Mesh(ig, mat); fur.frustumCulled = false; o.add(fur);
    const cast = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); cast.castShadow = true; cast.frustumCulled = false; o.add(cast);
    const me = { o, u, geo, cast, r: 1, fur: 0, thick: 1, wear(c) { me.fur = c.len; u.uCloth.value = ctex(c.id); u.uTile.value = c.tile * me.r; u.uFur.value = c.len / me.r; u.uBump.value = c.bump; u.uDeep.value = c.deep; u.uFuzz.value = c.fuzz; u.uShine.value = c.sh || 0; }, paint() { tf.needsUpdate = tb.needsUpdate = true; }, dispose() { ig.dispose(); geo.dispose(); mat.dispose(); tf.dispose(); tb.dispose(); if (lenTex) lenTex.dispose(); } };
    return me;
  }
  const ROWS = 36, SEG = 32;
  // 2つの丸をつないだ形の、点の場所。根もとが原点で、下へのびる（根もとの半径が1）
  function nunoShape(q, pos, uv) {
    const w = q.w || 1, L = 2 * (q.l || 0), R0 = w, R1 = w * (q.k ?? 1), f = q.f ?? 1, one = L <= Math.abs(R0 - R1) + 0.02, big = R1 > R0, b = (q.b || 0) * (q.flip ? -1 : 1), curve = L > 0.05 ? b / L : 0;
    const sn = one ? (big ? 1 : -1) * -1 : (R0 - R1) / L, phi = Math.asin(Math.max(-1, Math.min(1, sn))), y0 = one && big ? R1 - L : Math.max(R0, R1 - L), y1 = -Math.max(L + R1, R0);
    for (let i = 0; i <= ROWS; i++) {
      let x, y; if (one) { const a = Math.PI / 2 - Math.PI * i / ROWS, R = big ? R1 : R0; x = Math.cos(a) * R; y = Math.sin(a) * R - (big ? L : 0); }
      else if (i <= 12) { const a = Math.PI / 2 - (Math.PI / 2 + phi) * i / 12; x = Math.cos(a) * R0; y = Math.sin(a) * R0; }
      else if (i < 23) { const k = (i - 12) / 11, e = k; x = Math.cos(phi) * (R0 + (R1 - R0) * e); y = -Math.sin(phi) * (R0 + (R1 - R0) * e) - L * e; }
      else { const a = -phi - (Math.PI / 2 - phi) * (i - 23) / (ROWS - 23); x = Math.cos(a) * R1; y = Math.sin(a) * R1 - L; }
      x = Math.max(0.002, x); const d = Math.max(0, -y), th = curve * d, cx = curve ? (1 - Math.cos(th)) / curve : 0, cy = curve ? -Math.sin(th) / curve : -d, R = Math.max(R0, R1);
      for (let j = 0; j < SEG; j++) { const o = i * SEG + j, a = j / SEG * Math.PI * 2, u = Math.cos(a) * x; pos[o * 3] = cx + u * Math.cos(th); pos[o * 3 + 1] = (y > 0 ? y : cy) + u * Math.sin(th); pos[o * 3 + 2] = Math.sin(a) * x * f; uv[o * 2] = u / R / 2 + 0.5; uv[o * 2 + 1] = (y - y1) / (y0 - y1); }
    }
  }
  // もよう（1 先だけ / 2 内がわ / 3 しま / 4 水玉）
  function nunoPaint(q, f, b) {
    const L = 2 * (q.l || 0) / (q.w || 1), k = q.k ?? 1, long = (L + 1 + k) / 2 / Math.max(1, k); [f, b].forEach((c, i) => {
      const g = c.getContext('2d'), n = c.width; g.fillStyle = q.c; g.fillRect(0, 0, n, n); g.fillStyle = q.c2; if (!q.m) return;
      if (q.m === 1) g.fillRect(0, n * (1 - Math.min(0.5, 0.36 / long + 0.02)), n, n);
      if (q.m === 2 && !i) { g.beginPath(); g.ellipse(n / 2, n * 0.52, n * 0.29, n * (0.5 - 0.2 / long), 0, 0, 7); g.fill(); }
      if (q.m === 3) { const t = Math.max(3, Math.round(long * 4)) * 2 + 1; for (let j = 1; j < t; j += 2) g.fillRect(0, n * j / t, n, n / t); }
      if (q.m === 4) { const t = Math.max(3, Math.round(long * 4)); for (let y = 0; y <= t; y++) for (let x = 0; x < 5; x++) { g.beginPath(); g.ellipse(n * (x + (y % 2 ? 0.5 : 0)) / 4, n * (y + 0.5) / t, n * 0.065, n * 0.065 / long, 0, 0, 7); g.fill(); } }
    });
  }
  // 毛の長さ：細い所ほど短く（細いひげが、毛で太って見えないように）
  function nunoLen(q, r, d) {
    const w = q.w || 1, L = 2 * (q.l || 0), R1 = w * (q.k ?? 1), thin = Math.min(1, (q.f ?? 1) * 2.5), y0 = Math.max(w, R1 - L), y1 = -Math.max(L + R1, w), n = d.length / 4;
    for (let i = 0; i < n; i++) { const y = y1 + (y0 - y1) * (i + 0.5) / n, a = L > 0.02 ? Math.max(0, Math.min(1, -y / L)) : 0, v = Math.max(0.06, Math.min(1, (w + (R1 - w) * a) * thin * r / 0.06)); d[i * 4] = d[i * 4 + 1] = v * 255; d[i * 4 + 3] = 255; }
  }
  function nunoMesh(q, sc, shells) {
    const geo = new THREE.BufferGeometry(), n = (ROWS + 1) * SEG, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [];
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < SEG; j++) { const a = i * SEG + j, b = i * SEG + (j + 1) % SEG; ix.push(a, b, a + SEG, b, b + SEG, a + SEG); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(ix);
    const f = mk(128, 128), b = mk(128, 128); nunoShape(q, pos, uv); geo.computeVertexNormals(); nunoPaint(q, f, b);
    const ld = new Uint8Array(64 * 4), len = new THREE.DataTexture(ld, 1, 64); len.magFilter = len.minFilter = THREE.LinearFilter;
    const me = skin(geo, f, b, len, shells, 0), size = () => { me.r = q.s / C / 2 * U * sc; nunoLen(q, me.r, ld); len.needsUpdate = true; }; size(); me.q = q; me.step = 3; me.dir = [0, 1]; me.sink = () => me.r * ((q.l || 0) > 0.3 ? 0.5 : 0.25) * (q.f ?? 1) * Math.min(1, q.w || 1);
    me.update = c => { size(); nunoShape(q, pos, uv); for (const k of ['position', 'uv']) geo.attributes[k].needsUpdate = true; geo.computeVertexNormals(); geo.boundingSphere = null; nunoPaint(q, f, b); me.paint(); me.wear(c); };
    // 綿：太くなる・細くなる・先がとがる
    me.stuff = (h, how, dt) => { if (how === 'flat') return false; const w = q.w || 1, k = q.k ?? 1; if (how === 'sharp') q.k = Math.max(0.05, k - 0.7 * dt); else q.w = Math.max(Math.min(w, 0.35), Math.min(2.2, w * (1 + (how === 'in' ? 0.7 : -0.7) * dt))); return q.w !== w && how !== 'sharp' || how === 'sharp' && q.k !== k; };
    return me;
  }
  function kaitaMesh(q, sc, shells) {
    const A = ARTS[q.a]; if (!A) return null; const p = A.pat = A.pat || pattern(A.c, { min: 20 }); if (!p) return null;
    const s = shape(p, [A.px / C - 0.5, A.py / C - 0.5]); if (q.g) { unpack(s, q.g); s.refresh(260); }
    const len = new THREE.DataTexture(p.lenTex, W, H); len.flipY = true; len.magFilter = len.minFilter = THREE.LinearFilter; len.needsUpdate = true;
    const me = skin(s.geo, p.front, p.back, len, shells, 0.3), size = () => { me.r = q.s / A.n * sc; me.thick = me.u.uPuff.value = me.cast.scale.z = q.f ?? 0.8; }; size(); me.step = 7; me.dir = [A.dx, A.dy]; me.sink = () => 0; me.shape = s;
    me.update = c => { size(); me.wear(c); };
    me.wide = r => r * A.n / q.s;   // 綿の広さを、この絵のますで
    me.stuff = (h, how, dt, r) => { const k = s.stuff(h.b, h.x, h.y, how, me.wide(r), dt * Math.min(2.5, me.wide(1))); s.refresh(30); return k; };
    me.rest = () => { s.refresh(160); q.g = pack(s); };
    return me;
  }
  /* 描いた絵を、はなれた形ごとに分ける */
  function split(c) {
    const p = pattern(c, { quick: true, join: false }); if (!p) return []; const { L, sizes } = label(p.solid), near = edt(p.solid).I, out = [], ids = []; for (let k = 1; k < sizes.length; k++) if (sizes[k] > 40) ids.push(k); if (ids.length > 8) return [{ c, x0: 0, x1: W }];
    for (const id of ids) { const m = mk(W, H), g = m.getContext('2d'), d = g.createImageData(W, H); let x0 = W, x1 = 0; for (let i = 0; i < N; i++) { if (L[near[i]] === id) d.data[i * 4 + 3] = 255; if (L[i] === id) { x0 = Math.min(x0, i % W); x1 = Math.max(x1, i % W); } } g.putImageData(d, 0, 0); const o = mk(AW, AH), k = o.getContext('2d'); k.drawImage(c, 0, 0); k.globalCompositeOperation = 'destination-in'; k.imageSmoothingEnabled = false; k.drawImage(m, 0, 0, AW, AH); out.push({ c: o, x0, x1 }); }
    return out;
  }
  /* 描いた形1つを、縫いつける部品として覚える。on(x, y) はそこが体の上かどうか。根もと＝体と重なっている所のまん中 */
  function piece(id, c, on, heart) {
    const o = outline(c); if (!o) return null; let x0 = AW, x1 = 0, y0 = AH, y1 = 0, n = 0, sx = 0, sy = 0, m = 0, ox = 0, oy = 0, best = 1e9, bx = 0, by = 0;
    for (let y = 0; y < AH; y += 2) for (let x = 0; x < AW; x += 2) if (o.mask[y * AW + AW - 1 - x]) { n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (on(x, y)) { m++; ox += x; oy += y; } const d = Math.hypot(x - heart[0], y - heart[1]); if (d < best) { best = d; bx = x; by = y; } }
    if (n < 60) return null; const size = Math.max(x1 - x0, y1 - y0) + 2, zoom = Math.max(1, Math.min(4, 330 / size)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, px = m ? ox / m : bx, py = m ? oy / m : by; let dx = sx / n - px, dy = sy / n - py; const l = Math.hypot(dx, dy); if (l < size * 0.1) { dx = 0; dy = 1; } else { dx /= l; dy /= l; }
    const big = mk(AW, AH), g = big.getContext('2d'); g.imageSmoothingQuality = 'high'; g.translate(AW / 2, AH / 2); g.scale(zoom, zoom); g.drawImage(c, -cx, -cy);
    learn(id, big, { n: size * zoom, px: (px - cx) * zoom + AW / 2, py: (py - cy) * zoom + AH / 2, dx, dy }); return { x: px, y: py, s: size, over: m / n };
  }
  function learn(id, c, o) { const t = outline(c); if (!t) return; const pre = mk(AW, AH), g = pre.getContext('2d'); g.translate(AW, 0); g.scale(-1, 1); g.drawImage(t.front, 0, 0); ARTS[id] = { ...o, c, pre, url: c.toDataURL('image/png') }; }

  /* ---- 部品（目・ボタン・はな・リボン・ハート） ---- */
  let M = null;
  function mats() {
    if (M) return M;
    const gl = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1, ...o });
    return M = { black: gl(0x0b0809), white: gl(0xffffff, { roughness: 0.3 }), button: gl(0x8a5a3a, { roughness: 0.35 }), nose: gl(0x2a1a18, { roughness: 0.3 }), thread: new THREE.MeshStandardMaterial({ color: 0xf3e6cf, roughness: 1 }), satin: new THREE.MeshPhysicalMaterial({ color: 0xd9364f, roughness: 0.42, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color(0xff9aa8), side: THREE.DoubleSide }), floss: new THREE.MeshStandardMaterial({ color: 0x3a2620, roughness: 0.9 }), felt: new THREE.MeshStandardMaterial({ color: 0xe8455a, roughness: 0.95 }) };
  }
  const sph = new THREE.SphereGeometry(1, 32, 20);
  function partMesh(q, sc) {
    const M0 = mats(), g = new THREE.Group(), r = q.s / C / 2 * U * sc, m = q.c ? new Proxy(M0, { get: (o, k) => { if (k === 'white' || k === 'thread') return o[k]; const n = k + q.c; if (!o[n]) { o[n] = o[k].clone(); o[n].color = new THREE.Color(q.c); if (o[n].sheenColor) o[n].sheenColor = new THREE.Color(q.c).lerp(new THREE.Color(0xffffff), 0.5); } return o[n]; } }) : M0;
    const add = (geo, mat, f) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; if (f) f(o); g.add(o); return o; };
    // 色を変えられる材質（同じ色は使い回す）
    const tint = (kind, def, o) => { const c = q.c || def, n = kind + c; if (!M0[n]) { M0[n] = (o ? new THREE.MeshPhysicalMaterial({ roughness: 0.6, ...o }) : M0[kind].clone()); M0[n].color = new THREE.Color(c); if (M0[n].sheenColor) M0[n].sheenColor = new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.5); } return M0[n]; };
    if (q.id === 'eye') { add(sph, m.black, o => o.scale.set(1, 1, 0.62)); g.userData.lift = 0.15; }
    if (q.id === 'goro') { add(sph, m.white, o => o.scale.set(1, 1, 0.42)); const pu = new THREE.Group(), b = new THREE.Mesh(sph, m.black); b.scale.set(0.55, 0.55, 0.16); b.position.z = 0.36; pu.add(b); g.add(pu); g.userData.pupil = pu; g.userData.lift = 0.2; }
    if (q.id === 'nose') { const s = new THREE.Shape(); s.moveTo(-0.85, 0.5); s.quadraticCurveTo(0, 0.85, 0.85, 0.5); s.quadraticCurveTo(1.1, 0.1, 0.35, -0.5); s.quadraticCurveTo(0, -0.85, -0.35, -0.5); s.quadraticCurveTo(-1.1, 0.1, -0.85, 0.5); add(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.34, bevelSize: 0.24, bevelOffset: -0.2, bevelSegments: 7, curveSegments: 14 }), m.nose); g.userData.lift = 0.15; }
    if (q.id === 'kuchi') { const bar = new THREE.CapsuleGeometry(0.085, 0.42, 4, 8), arc = new THREE.TorusGeometry(0.42, 0.085, 8, 18, Math.PI * 0.82); add(bar, m.floss, o => { o.position.set(0, 0.5, 0.04); }); for (const s of [-1, 1]) add(arc, m.floss, o => { o.position.set(s * 0.42, 0.28, 0.02); o.rotation.z = s > 0 ? Math.PI : Math.PI * 1.18; }); g.userData.lift = 0.5; }
    if (q.id === 'heart') { const s = new THREE.Shape(); s.moveTo(0, -0.95); s.bezierCurveTo(-1.6, 0.1, -0.9, 1.15, 0, 0.45); s.bezierCurveTo(0.9, 1.15, 1.6, 0.1, 0, -0.95); add(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.16, bevelOffset: -0.12, bevelSegments: 6, curveSegments: 18 }), m.felt); g.userData.lift = 0.3; }
    if (q.id === 'button') {
      const s = new THREE.Shape(); s.absarc(0, 0, 0.92, 0, 6.2832); for (const [x, y] of [[-0.26, 0.26], [0.26, 0.26], [-0.26, -0.26], [0.26, -0.26]]) { const h = new THREE.Path(); h.absarc(x, y, 0.13, 0, 6.2832, true); s.holes.push(h); }
      add(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 4, curveSegments: 28 }), m.button);
      add(new THREE.TorusGeometry(0.8, 0.11, 10, 40), m.button, o => { o.position.z = 0.19; });
      for (const a of [0.785, -0.785]) add(new THREE.CapsuleGeometry(0.07, 0.72, 4, 8), m.thread, o => { o.position.z = 0.21; o.rotation.z = a; }); g.userData.lift = 0.35;
    }
    if (q.id === 'ribbon') {
      // 輪っか2つ・たれ2つ・結び目。しわは面をへこませて作る
      const lobe = new THREE.SphereGeometry(1, 40, 26), p = lobe.attributes.position;
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (x + 1) / 2, w = 0.2 + 0.85 * Math.sin(Math.min(1, t * 1.15) * 1.35); const a = Math.atan2(z, y); y *= w * (1 + 0.1 * Math.cos(a * 9) * (1 - t)); z *= w * 0.5 * (1 + 0.16 * Math.sin(a * 7 + 1) * (1 - t * 0.6)); p.setXYZ(i, x * 0.5 + 0.52, y * 0.5, z * 0.62); } lobe.computeVertexNormals();
      add(lobe, m.satin, o => { o.rotation.z = 0.12; }); add(lobe, m.satin, o => { o.rotation.y = Math.PI; o.rotation.z = 0.12; });
      const tail = new THREE.PlaneGeometry(0.34, 0.85, 8, 14), tp = tail.attributes.position; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), k = (0.425 - y) / 0.85; tp.setXYZ(i, x * (0.45 + k * 0.9), y - 0.42 + (k > 0.98 ? Math.abs(x) * -0.5 + 0.08 : 0), 0.05 * Math.sin(x * 16) + 0.05 * Math.sin(k * 5)); } tail.computeVertexNormals();
      add(tail, m.satin, o => { o.rotation.z = 0.42; }); add(tail, m.satin, o => { o.rotation.z = -0.42; });
      add(sph, m.satin, o => { o.scale.set(0.17, 0.2, 0.2); o.position.z = 0.06; }); g.userData.lift = 0.75;
    }
    if (EXTRA[q.id]) EXTRA[q.id](q, add, tint, g);
    g.scale.setScalar(r); return g;
  }
  /* ---- 月額メンバーのおまけの部品と小物。上（z）が、くっつく面から外へ向かう向き ---- */
  const Y2Z = o => { o.rotation.x = Math.PI / 2; };   // 円柱などの軸を、外向きにする
  const rr = (w, h, rad) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + rad, y); s.lineTo(x + w - rad, y); s.quadraticCurveTo(x + w, y, x + w, y + rad); s.lineTo(x + w, y + h - rad); s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h); s.lineTo(x + rad, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rad); s.lineTo(x, y + rad); s.quadraticCurveTo(x, y, x + rad, y); return s; };
  const ext = (shape, depth, bev) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelOffset: -bev * 0.5, bevelSegments: 5, curveSegments: 20 });
  const starShape = (o, i, n = 5) => { const s = new THREE.Shape(); for (let k = 0; k < n * 2; k++) { const a = Math.PI / 2 + k * Math.PI / n, v = k % 2 ? i : o; k ? s.lineTo(Math.cos(a) * v, Math.sin(a) * v) : s.moveTo(Math.cos(a) * v, Math.sin(a) * v); } s.closePath(); return s; };
  const stitchRing = (add, mat, pts, z) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; add(new THREE.CapsuleGeometry(0.035, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.45, 3, 6), mat, o => { o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); o.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2; }); } };
  const TAGS = new Set(); let tagName = '';
  function tagPaint(t) { const c = t.image, g = c.getContext('2d'); g.fillStyle = '#fffdf7'; g.fillRect(0, 0, 256, 128); g.strokeStyle = t.userData.c; g.lineWidth = 10; g.strokeRect(8, 8, 240, 112); g.fillStyle = '#5a3f38'; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = tagName || 'なまえ'; let f = 56; do { g.font = `${f}px RnHand, RnPop, sans-serif`; f -= 2; } while (g.measureText(n).width > 210 && f > 16); g.globalAlpha = tagName ? 1 : 0.35; g.fillText(n, 128, 68); g.globalAlpha = 1; t.needsUpdate = true; }
  function setTag(n) { tagName = n || ''; for (const t of TAGS) tagPaint(t); }
  // みかん（葉つき）。up = 1 は、上（z）に葉が出る向き
  function citrus(add, m, x, y, z, s, up) { add(sph, m, o => { o.scale.set(s, s, s * 0.82); o.position.set(x, y, z); }); const leaf = M.leaf = M.leaf || new THREE.MeshStandardMaterial({ color: 0x4f9b52, roughness: 0.7 }); if (up) { add(sph, leaf, o => { o.scale.set(s * 0.55, s * 0.26, s * 0.08); o.position.set(x + s * 0.45, y, z + s * 0.92); o.rotation.y = -0.3; }); add(new THREE.CapsuleGeometry(s * 0.07, s * 0.2, 3, 8), leaf, o => { Y2Z(o); o.position.set(x, y, z + s * 0.9); }); } else { add(sph, leaf, o => { o.scale.set(s * 0.52, s * 0.25, s * 0.1); o.position.set(x + s * 0.42, y + s * 1.0, z + s * 0.05); o.rotation.z = 0.35; }); add(new THREE.CapsuleGeometry(s * 0.07, s * 0.2, 3, 8), leaf, o => { o.position.set(x, y + s * 1.02, z); }); } }
  const EXTRA = {
    star(q, add, tint, g) { add(ext(starShape(1, 0.46), 0.12, 0.2), tint('felt', '#ffd34d'), o => { o.position.z = -0.1; }); g.userData.lift = 0.3; },
    flower(q, add, tint, g) { for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + Math.PI / 2; add(sph, tint('felt', '#f6a5c0'), o => { o.scale.set(0.42, 0.62, 0.16); o.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0); o.rotation.z = a - Math.PI / 2; }); } add(sph, M.ykb = M.ykb || new THREE.MeshPhysicalMaterial({ color: 0xffc93c, roughness: 0.5 }), o => { o.scale.set(0.36, 0.36, 0.22); o.position.z = 0.08; }); g.userData.lift = 0.22; },
    kira(q, add, tint, g) { add(sph, tint('black', '#0b0809'), o => o.scale.set(1, 1, 0.62)); add(ext(starShape(0.34, 0.13, 4), 0.02, 0.03), M.white, o => { o.position.set(-0.3, 0.32, 0.6); }); add(sph, M.white, o => { o.scale.set(0.13, 0.13, 0.08); o.position.set(0.32, -0.3, 0.57); }); g.userData.lift = 0.15; },
    patch(q, add, tint, g) { add(ext(rr(1.7, 1.5, 0.35), 0.04, 0.06), tint('felt', '#8fcf6a'), o => { o.rotation.z = 0.12; }); const p = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; p.push([Math.cos(a) * 0.82 * Math.min(1, 0.7 / Math.max(Math.abs(Math.cos(a)) * 0.82, Math.abs(Math.sin(a)) * 0.62)), Math.sin(a) * 0.62 * Math.min(1, 0.7 / Math.max(Math.abs(Math.cos(a)) * 0.82, Math.abs(Math.sin(a)) * 0.62))]); } const t = new THREE.Group(); stitchRing((geo, mat, f) => { const o = new THREE.Mesh(geo, mat); f(o); t.add(o); }, M.thread, p, 0.13); t.rotation.z = 0.12; g.add(t); g.userData.lift = 0.1; },
    pom(q, add, tint, g) { const geo = new THREE.SphereGeometry(1, 48, 32), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), n = 1 + 0.07 * Math.sin(v.x * 23) * Math.sin(v.y * 19 + 1) * Math.sin(v.z * 21 + 2); p.setXYZ(i, v.x * n, v.y * n, v.z * n); } geo.computeVertexNormals(); add(geo, tint('pom', '#ffffff', { roughness: 1, sheen: 1, sheenRoughness: 0.8 }), o => { o.position.z = 0.55; }); g.userData.lift = 0.3; },
    beret(q, add, tint, g) { const m = tint('pom', '#e2474b', { roughness: 0.95, sheen: 0.6, sheenRoughness: 0.9 }); add(sph, m, o => { o.scale.set(1.15, 1.15, 0.42); o.position.z = 0.32; o.rotation.x = -0.18; }); add(new THREE.TorusGeometry(0.82, 0.1, 10, 40), m, o => { o.position.z = 0.1; }); add(new THREE.CylinderGeometry(0.05, 0.08, 0.22, 10), m, o => { Y2Z(o); o.position.z = 0.82; }); g.userData.lift = 0.1; },
    straw(q, add, tint, g) { const m = M.straw = M.straw || new THREE.MeshPhysicalMaterial({ color: 0xe8c77c, roughness: 0.85 }); add(new THREE.CylinderGeometry(1.35, 1.35, 0.06, 48), m, o => { Y2Z(o); o.position.z = 0.05; }); add(new THREE.CylinderGeometry(0.62, 0.72, 0.62, 40), m, o => { Y2Z(o); o.position.z = 0.36; }); add(sph, m, o => { o.scale.set(0.62, 0.62, 0.14); o.position.z = 0.67; }); add(new THREE.CylinderGeometry(0.73, 0.75, 0.16, 40, 1, true), tint('satin', '#e2474b'), o => { Y2Z(o); o.position.z = 0.16; }); g.userData.lift = 0.05; },
    crown(q, add, tint, g) { const gold = tint('gold', '#f5c542', { metalness: 0.4, roughness: 0.3, clearcoat: 0.6 }), geo = new THREE.CylinderGeometry(0.8, 0.72, 0.8, 60, 6, true), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), tip = 0.5 + 0.5 * Math.cos(a * 5); if (y > 0) p.setY(i, y + (tip * tip - 0.6) * 0.45 * (y / 0.4)); } geo.computeVertexNormals(); const mat = gold.clone(); mat.side = THREE.DoubleSide; add(geo, mat, o => { Y2Z(o); o.position.z = 0.4; }); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; add(sph, M.gem = M.gem || new THREE.MeshPhysicalMaterial({ color: 0xff5a7a, roughness: 0.05, clearcoat: 1 }), o => { o.scale.setScalar(0.1); o.position.set(Math.cos(a) * 0.8, -Math.sin(a) * 0.8, 0.95); }); } g.userData.lift = 0.05; },
    glasses(q, add, tint, g) { const m = tint('gold', '#3b3230', { roughness: 0.35, clearcoat: 0.6 }), ring = new THREE.TorusGeometry(0.45, 0.065, 12, 40); for (const s of [-1, 1]) { add(ring, m, o => { o.position.set(s * 0.56, 0, 0.12); }); add(new THREE.CircleGeometry(0.42, 32), M.lens = M.lens || new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.18, roughness: 0.05 }), o => { o.position.set(s * 0.56, 0, 0.12); o.castShadow = false; }); add(new THREE.CapsuleGeometry(0.045, 0.6, 3, 8), m, o => { o.rotation.x = Math.PI / 2; o.position.set(s * 1.0, 0.05, -0.2); }); } add(new THREE.TorusGeometry(0.16, 0.05, 8, 16, Math.PI), m, o => { o.position.set(0, 0.06, 0.12); }); g.userData.lift = 0.35; },
    bag(q, add, tint, g) { const m = tint('pom', '#79c8ee', { roughness: 0.8, sheen: 0.4 }), d = tint('pom', mix2(q.c || '#79c8ee'), { roughness: 0.8, sheen: 0.4 }); add(ext(rr(1.5, 1.8, 0.5), 0.5, 0.22), m, o => { o.position.z = 0; }); add(ext(rr(1.42, 0.95, 0.4), 0.06, 0.08), d, o => { o.position.set(0, 0.5, 0.72); o.rotation.x = 0.1; }); add(ext(rr(0.9, 0.62, 0.22), 0.2, 0.08), d, o => { o.position.set(0, -0.42, 0.66); }); add(sph, M.button, o => { o.scale.set(0.09, 0.09, 0.05); o.position.set(0, 0.1, 0.86); }); add(new THREE.TorusGeometry(0.22, 0.05, 8, 20, Math.PI), d, o => { o.position.set(0, 0.92, 0.22); }); g.userData.lift = 0.05; },
    tag(q, add, tint, g) { add(ext(rr(1.9, 1.0, 0.18), 0.03, 0.05), M.white); const c = mk(256, 128), t = texture(c); t.userData = { c: q.c || '#f28fb0' }; tagPaint(t); TAGS.add(t); const face = add(new THREE.PlaneGeometry(1.78, 0.89), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), o => { o.position.z = 0.12; o.castShadow = false; }); face.userData.tag = t; add(new THREE.CapsuleGeometry(0.03, 0.7, 3, 8), M.pin = M.pin || new THREE.MeshPhysicalMaterial({ color: 0xd9d9de, metalness: 0.9, roughness: 0.25 }), o => { o.rotation.z = Math.PI / 2; o.position.set(0, 0.6, 0.06); }); g.userData.lift = 0.08; },
    // お正月
    mikan(q, add, tint, g) { citrus(add, tint('mk', '#f79a2e', { roughness: 0.55, clearcoat: 0.25 }), 0, 0, 0.4, 1); g.userData.lift = 0.25; },
    kagami(q, add, tint, g) { const w = tint('mochi', '#fffdf6', { roughness: 0.6, sheen: 0.5, sheenRoughness: 0.6 }); for (const [c, a] of [[0xffffff, 0.785], [0xe2474b, 0]]) add(new THREE.BoxGeometry(1.5, 1.5, 0.03), M['kp' + c] = M['kp' + c] || new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), o => { o.rotation.z = a; o.position.z = a ? 0.05 : 0.02; }); add(sph, w, o => { o.scale.set(1, 1, 0.42); o.position.z = 0.42; }); add(sph, w, o => { o.scale.set(0.72, 0.72, 0.34); o.position.z = 1.0; }); citrus(add, M.mkn = M.mkn || new THREE.MeshPhysicalMaterial({ color: 0xf79a2e, roughness: 0.55, clearcoat: 0.25 }), 0, 0, 1.5, 0.36, 1); g.userData.lift = 0; },
    shime(q, add, tint, g) {
      const geo = new THREE.TorusGeometry(0.72, 0.2, 14, 150), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x), d = Math.hypot(x, y) - 0.72, b = Math.atan2(z, d), k = 1 + 0.24 * Math.abs(Math.cos(1.5 * b + a * 9)), n = 0.72 + d * k; p.setXYZ(i, Math.cos(a) * n, Math.sin(a) * n, z * k); } geo.computeVertexNormals();
      add(geo, M.rope = M.rope || new THREE.MeshStandardMaterial({ color: 0xe6c374, roughness: 0.9 }), o => { o.position.z = 0.1; });
      const paper = M.shide = M.shide || new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.24, 0.3, 0.025), paper, o => { o.position.set(s * (0.34 + (k % 2 ? 0.1 : 0)), -0.86 - k * 0.24, 0.2 - k * 0.02); o.rotation.z = s * 0.12; });
      for (const s of [-1, 1]) { add(sph, tint('satin', '#e2474b'), o => { o.scale.set(0.34, 0.19, 0.1); o.position.set(s * 0.3, -0.62, 0.34); o.rotation.z = s * 0.35; }); add(sph, M.leaf = M.leaf || new THREE.MeshStandardMaterial({ color: 0x4f9b52, roughness: 0.7 }), o => { o.scale.set(0.13, 0.36, 0.05); o.position.set(s * 0.26, 0.92, 0.24); o.rotation.z = -s * 0.85; }); }
      citrus(add, M.mkn = M.mkn || new THREE.MeshPhysicalMaterial({ color: 0xf79a2e, roughness: 0.55, clearcoat: 0.25 }), 0, 0.68, 0.36, 0.3); add(sph, tint('satin', '#e2474b'), o => { o.scale.set(0.13, 0.15, 0.12); o.position.set(0, -0.62, 0.38); }); g.userData.lift = 0.15;
    },
    ougi(q, add, tint, g) {
      const fan = (r0, r1, z, mat) => { const geo = new THREE.PlaneGeometry(1, 1, 28, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, a = Math.PI * (0.89 - 0.78 * u), d = r0 + (r1 - r0) * v; p.setXYZ(i, Math.cos(a) * d, Math.sin(a) * d - 0.55, z + (Math.round(u * 28) % 2 ? 0.05 : -0.02) * (d / 1.3)); } geo.computeVertexNormals(); add(geo, mat); };
      const m = tint('fan', '#e2474b', { roughness: 0.6, side: THREE.DoubleSide }), au = M.kin = M.kin || new THREE.MeshPhysicalMaterial({ color: 0xf2c14e, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }); fan(0.55, 1.4, 0.1, m); fan(1.28, 1.42, 0.115, au); fan(0.95, 1.05, 0.115, M.shide = M.shide || new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }));
      for (let k = 0; k < 8; k++) { const a = Math.PI * (0.88 - 0.76 * k / 7); add(new THREE.CapsuleGeometry(0.028, 0.6, 3, 6), M.rib = M.rib || new THREE.MeshStandardMaterial({ color: 0x5a3626, roughness: 0.6 }), o => { o.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32 - 0.55, 0.1); o.rotation.z = a - Math.PI / 2; }); } add(sph, au, o => { o.scale.setScalar(0.08); o.position.set(0, -0.53, 0.13); }); g.userData.lift = 0.12;
    },
    // 月1,100円からの小物（つづき）
    muffler(q, add, tint, g) {
      const c = q.c || '#e2474b', m = tint('pom', c, { roughness: 1, sheen: 0.8 }), w = tint('pomw', '#fff3dc', { roughness: 1 }), curve = new THREE.CatmullRomCurve3([[-1, 0.24, -0.5], [-0.72, 0.06, -0.02], [0, -0.1, 0.2], [0.72, 0.06, -0.02], [1, 0.24, -0.5]].map(v => new THREE.Vector3(...v)));
      add(new THREE.TubeGeometry(curve, 40, 0.19, 12), m, o => { o.scale.y = 1.25; });
      const tail = (x, len, rz, z) => { const t = new THREE.Group(), put = (geo, mat, f) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; if (f) f(o); t.add(o); }; put(ext(rr(0.4, len, 0.1), 0.05, 0.07), m, o => { o.position.y = -len / 2; }); for (const y of [0.22, 0.38]) put(new THREE.BoxGeometry(0.42, 0.07, 0.2), w, o => { o.position.set(0, -len + y, 0.03); }); for (let k = 0; k < 5; k++) put(new THREE.CapsuleGeometry(0.03, 0.12, 3, 6), m, o => { o.position.set((k - 2) * 0.085, -len - 0.07, 0.03); }); t.position.set(x, -0.08, z); t.rotation.z = rz; g.add(t); };
      tail(0.3, 1.02, 0.14, 0.26); tail(0.5, 0.78, 0.34, 0.12); add(sph, m, o => { o.scale.set(0.27, 0.27, 0.2); o.position.set(0.36, -0.06, 0.3); }); g.userData.lift = 0.1;
    },
    tsubasa(q, add, tint, g) { const m = tint('pom', '#ffffff', { roughness: 0.9, sheen: 0.8, sheenRoughness: 0.6 }); for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { const f = k / 5, a = 0.5 - f * 1.75, l = 0.52 - f * 0.2; add(sph, m, o => { o.scale.set(l, 0.15 - f * 0.02, 0.07); o.position.set(s * (0.2 + Math.cos(a) * l * 0.95), 0.12 + Math.sin(a) * l * 0.95, 0.2 + 0.1 * (1 - f)); o.rotation.z = s * a; o.rotation.y = -s * 0.25; }); } for (let k = 0; k < 4; k++) { const a = 0.62 - k * 0.42, l = 0.27; add(sph, m, o => { o.scale.set(l, 0.12, 0.08); o.position.set(s * (0.13 + Math.cos(a) * l), 0.14 + Math.sin(a) * l, 0.36); o.rotation.z = s * a; }); } } add(sph, m, o => { o.scale.set(0.2, 0.26, 0.16); o.position.set(0, 0.08, 0.22); }); g.userData.lift = 0; },
    ransel(q, add, tint, g) {
      const c = q.c || '#d8343f', m = tint('lea', '#d8343f', { roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25 }), d = tint('lead', mix2(c), { roughness: 0.4, clearcoat: 0.4 }), au = M.kin = M.kin || new THREE.MeshPhysicalMaterial({ color: 0xf2c14e, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide });
      const bodyS = rr(1.5, 1.75, 0.18); add(ext(bodyS, 0.55, 0.1), d); add(ext(rr(1.62, 1.5, 0.42), 0.05, 0.08), m, o => { o.position.set(0, 0.2, 0.74); }); add(new THREE.CylinderGeometry(0.4, 0.4, 1.55, 24, 1, false, 0, Math.PI), m, o => { o.rotation.z = Math.PI / 2; o.position.set(0, 0.52, 0.38); });
      for (const s of [-1, 1]) add(ext(rr(0.14, 1.55, 0.05), 0.02, 0.03), d, o => { o.position.set(s * 0.52, 0.1, 0.87); }); add(ext(rr(0.36, 0.22, 0.06), 0.03, 0.03), au, o => { o.position.set(0, -0.52, 0.86); }); add(new THREE.TorusGeometry(0.2, 0.045, 8, 20, Math.PI), d, o => { o.position.set(0, 0.9, 0.3); }); g.userData.lift = 0.05;
    },
    mant(q, add, tint, g) {
      const geo = new THREE.PlaneGeometry(1, 1, 48, 26), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, k = 0.5 - p.getY(i), w = 0.42 + 0.58 * Math.pow(k, 0.8); p.setXYZ(i, x * w, 0.75 - 1.65 * k + 0.05 * Math.cos(x * 11) * k, 0.16 + 0.3 * k - x * x * (0.3 + 0.12 * k) + 0.075 * Math.cos(x * 13) * k); } geo.computeVertexNormals();
      add(geo, tint('satin', '#c8283c')); const fur = M.fur = M.fur || new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: 1, sheenRoughness: 0.8 }), au = M.kin = M.kin || new THREE.MeshPhysicalMaterial({ color: 0xf2c14e, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide });
      for (let k = 0; k <= 10; k++) { const x = k / 5 - 1; add(sph, fur, o => { o.scale.set(0.12, 0.13, 0.12); o.position.set(x * 0.44, 0.77 + 0.02 * (k % 2), 0.2 - x * x * 0.3); }); } for (const s of [-1, 1]) add(sph, au, o => { o.scale.setScalar(0.1); o.position.set(s * 0.46, 0.7, -0.02); }); g.userData.lift = 0;
    },
    bowtie(q, add, tint, g) { const m = tint('satin', '#3f6fc4'); for (const s of [-1, 1]) { const geo = new THREE.ConeGeometry(0.62, 0.95, 4, 1), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.45); geo.computeVertexNormals(); add(geo, m, o => { o.rotation.z = s * Math.PI / 2; o.rotation.y = Math.PI / 4; o.position.set(s * 0.5, 0, 0.1); }); } add(sph, m, o => { o.scale.set(0.26, 0.3, 0.22); o.position.z = 0.16; }); g.userData.lift = 0.2; }
  };
  const mix2 = c => { const v = new THREE.Color(c); v.multiplyScalar(0.8); return '#' + v.getHexString(); };
  // 裏のページに出す、できあがりの形（後ろから見た向き）。mask は描ける範囲
  function outline(art) {
    const p = pattern(art, { quick: true }); if (!p) return null;
    const a = mk(AW, AH), g = a.getContext('2d'), d = g.createImageData(AW, AH), mask = new Uint8Array(AW * AH);
    for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { const i = y * AW + x, v = Math.max(0, Math.min(1, sample(p.sd, (AW - 1 - x) / C - 0.33, y / C - 0.33) * 2)); d.data[i * 4 + 3] = v * 255; mask[i] = v > 0.4 ? 1 : 0; } g.putImageData(d, 0, 0);
    const flip = c => { const o = mk(AW, AH), k = o.getContext('2d'); k.translate(AW, 0); k.scale(-1, 1); k.drawImage(c, 0, 0); k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'destination-in'; k.drawImage(a, 0, 0); return o; };
    return { alpha: a, mask, back: flip(p.back), front: flip(p.front) };
  }
  // 前の版で作った絵を、今の版でも同じ形になるように、うめてあった所やひもを絵に描きこむ
  function bake(art) {
    const p = pattern(art, { old: 1, quick: 1 }); if (!p) return; const m = mk(W, H), g = m.getContext('2d'), d = g.createImageData(W, H); for (let i = 0; i < N; i++) d.data[i * 4 + 3] = p.solid[i] * 255; g.putImageData(d, 0, 0);
    const o = mk(AW, AH), k = o.getContext('2d'), a = art.getContext('2d'); k.drawImage(p.front, 0, 0); k.globalCompositeOperation = 'destination-in'; k.drawImage(m, 0, 0, AW, AH); a.save(); a.globalCompositeOperation = 'destination-over'; a.drawImage(o, 0, 0); a.restore();
  }
  return { AW, AH, bake, make, outline, light, texture, mk, partMesh, SOFT, ARTS, split, piece, learn, setTag };
})();
