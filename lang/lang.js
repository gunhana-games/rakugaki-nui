/* ぐんはなゲームズ 言葉の切りかえ（全ゲーム共通。元は tools/lang/lang.js。直したら tools/lang/build.py で全ゲームに配る）
   ・日本語の時は何もしない。ほかの言語の時だけ、画面に出る直前の文字を辞書（lang/en.js など）で入れかえる。ゲームの中の値は日本語のまま
   ・ゲームから使う物：T("日本語") ＝ 訳した文字、ghLang.id ＝ "ja" / "en" / "zh" / "ko"、ghLang.wrap(ctx, 文, はば) ＝ 行に分けた配列
   ・最初の画面の <div data-gh-lang></div> に、えらぶボタンが出る。?lang=en でも変わる。同じサイトのほかのゲームにも効く */
(function () {
  var KEY = "gh-lang", NAMES = { ja: "日本語", en: "English", zh: "简体中文", ko: "한국어" }, JA = /[\u3040-\u30ff\u3400-\u9fff\u3005]/;
  var me = document.currentScript, V = (me.src.match(/\?v=[\w.]+/) || [""])[0], BASE = me.getAttribute("src").replace(/lang\.js.*$/, "");
  var q = (location.search.match(/[?&]lang=(\w+)/) || [])[1], id = null, chosen = false;
  try { id = localStorage.getItem(KEY); } catch (e) {}
  if (NAMES[q]) { id = q; try { localStorage.setItem(KEY, q); } catch (e) {} }
  if (NAMES[id]) chosen = true; else id = "ja";

  var exact = Object.create(null), html = Object.create(null), pats = [], imgs = {}, hasHtml = false;
  var cache = new Map(), outs = new Set(), miss = new Set(), part = new Set();
  var norm = function (s) { return s.replace(/\s+/g, " ").trim(); };
  var pieces = [];
  // 1つの文字を訳す。前後の空白は残す
  function T(s) {
    if (id === "ja" || typeof s !== "string" || !JA.test(s)) return s;
    var hit = cache.get(s); if (hit !== undefined) return hit;
    if (outs.has(s)) return s;
    var n = norm(s), r = look(n, 0);
    if (r == null && s.indexOf("\n") >= 0) { r = s.split("\n").map(T).join("\n"); cache.set(s, r); return r; }   // 何行もある文は、1行ずつ
    if (r == null) { r = some(n); if (id !== "zh" || /[\u3041-\u3096\u30a1-\u30fa]/.test(n)) (r === n ? miss : part).add(n); }
    var a = s.match(/^\s*/)[0], b = s.match(/\s*$/)[0]; r = a + r + b;
    if (cache.size > 6000) cache.clear();
    cache.set(s, r); if (outs.size > 20000) outs.clear(); outs.add(r); outs.add(norm(r)); return r;
  }
  function look(n, deep) {
    if (n in exact) return exact[n];
    for (var i = 0; i < pats.length; i++) {
      var p = pats[i]; if (p.head && n.indexOf(p.head) !== 0) continue;
      var m = n.match(p.re); if (!m) continue;
      return p.out.replace(/\{(\d+)\}/g, function (_, k) { var v = m[p.order.indexOf(k) + 1]; if (v === undefined) return ""; if (!JA.test(v) || deep > 3) return v; var w = look(norm(v), deep + 1); return w == null ? some(v) : w; });
    }
    return null;
  }
  // 文の全部は辞書にないが、中に知っている言葉がある時
  function some(n) { pieces.forEach(function (k) { if (n.indexOf(k) >= 0) n = n.split(k).join(exact[k]); }); return n; }
  function put(d) {
    var w = d.words || {};
    Object.keys(w).forEach(function (k) {
      var n = norm(k);
      if (/<\w/.test(k)) { html[n] = w[k]; hasHtml = true; return; }
      if (!/\{\d+\}/.test(k)) { exact[n] = w[k]; return; }
      var order = [], re = n.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\d+)\}/g, function (_, x) { order.push(x); return "(.*?)"; }).replace(/[{}]/g, "\\$&");
      pats.push({ re: new RegExp("^" + re + "$"), out: w[k], order: order, head: n.split("{")[0], len: n.replace(/\{\d+\}/g, "").length });
    });
    pats.sort(function (a, b) { return b.len - a.len; });
    pieces = Object.keys(exact).filter(function (k) { return k.length > 1; }).sort(function (a, b) { return b.length - a.length; });
    (d.imgs || []).forEach(function (x) { imgs[x] = 1; });
    fonts(d.fonts || {});
  }

  /* ---- 書体：ゲームの書体と同じ名前で、その言語の字を足す ---- */
  function fonts(f) {
    var RANGE = id === "en" ? "U+0020-024F,U+2010-2027,U+2032-203A" : id === "zh" ? "U+0020-024F,U+2010-2027,U+3000-303F,U+3400-9FFF,U+FF00-FFEF" : "U+0020-024F,U+2010-2027,U+1100-11FF,U+3000-303F,U+3130-318F,U+AC00-D7AF,U+FF00-FFEF";
    if (!window.FontFace || !document.fonts) return;
    // 書体は、太さと形の指定が同じ物どうしだけが組になる。ゲームの書体と同じ指定で足し、いつも後ろに置く（後ろが先に使われる）
    var mine = new Map(), S = document.fonts, add = S.add.bind(S), clean = function (x) { return x.replace(/^["']|["']$/g, ""); };
    function twin(name, w, st) {
      var k = name + "|" + w + "|" + st; if (mine.has(k)) return false;
      var x = new FontFace(name, "url(" + new URL(BASE + f[name] + V, document.baseURI).href + ")", { weight: w, style: st, unicodeRange: RANGE }); mine.set(k, x); x.load().catch(function () {}); return true;
    }
    function sync(again) {
      var own = new Set(mine.values()), fresh = again === true;
      Array.from(S).forEach(function (x) { if (!own.has(x) && f[clean(x.family)] && twin(clean(x.family), x.weight, x.style)) fresh = true; });
      if (fresh) mine.forEach(function (m) { S.delete(m); add(m); });
      ghLang.ready = Promise.all(Array.from(mine.values()).map(function (m) { return m.load().catch(function () {}); }));
    }
    Object.keys(f).forEach(function (n) { twin(n, "400", "normal"); });
    S.add = function (x) { add(x); sync(true); return S; };
    setTimeout(function () { sync(true); }); document.addEventListener("DOMContentLoaded", function () { sync(true); }); window.addEventListener("load", function () { sync(true); });
  }

  /* ---- ページの文字 ---- */
  var ATTR = ["alt", "title", "aria-label", "placeholder"], SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
  function skip(el) { return !el || SKIP[el.nodeName] || (el.closest && el.closest("[data-no-lang],[contenteditable]:not([contenteditable=false])")); }
  function text(n) { var v = n.nodeValue; if (!JA.test(v)) return; var r = T(v); if (r !== v) n.nodeValue = r; }
  function attrs(el) {
    for (var i = 0; i < ATTR.length; i++) { var v = el.getAttribute(ATTR[i]); if (v && JA.test(v)) { var r = T(v); if (r !== v) el.setAttribute(ATTR[i], r); } }
    if (el.nodeName === "INPUT" && /^(button|submit)$/.test(el.type) && JA.test(el.value)) el.value = T(el.value);
    if (el.nodeName === "IMG") { var s = el.getAttribute("src"); if (s && imgs[s.split("?")[0]]) { var p = s.split("/"); p.splice(p.length - 1, 0, id); el.setAttribute("src", p.join("/")); } }
  }
  function whole(el) { if (!hasHtml || !el.firstElementChild || el.innerHTML.length > 1500) return false; var r = html[norm(el.innerHTML)]; if (r === undefined) return false; el.innerHTML = r; return true; }
  function walk(n) {
    if (n.nodeType === 3) { if (!skip(n.parentNode)) { for (var e = n.parentNode, i = 0; e && i < 3; e = e.parentNode, i++) if (e.nodeType === 1 && whole(e)) return; text(n); } return; }
    if (n.nodeType !== 1 || skip(n)) return;
    attrs(n); if (whole(n)) return;
    for (var c = n.firstChild; c; ) { var x = c.nextSibling; if (c.nodeType === 3) text(c); else if (c.nodeType === 1 && !SKIP[c.nodeName]) walk(c); c = x; }
  }
  function onChange(list) {
    for (var i = 0; i < list.length; i++) { var m = list[i];
      if (m.type === "childList") m.addedNodes.forEach(walk); else if (m.type === "attributes") { if (!skip(m.target)) attrs(m.target); } else walk(m.target); }
  }

  /* ---- 絵に書く文字 ---- */
  function canvas(P) {
    if (!P) return;
    // 訳すと長くなる文字は、もとの日本語の 1.25倍＋1.5字分に収まるよう、同じ形のまま小さくする。ゲームが自分で幅を計っている文字（measureText した物）には何もしない
    var mt = P.measureText, seen = new Set();
    P.measureText = function (s) { if (typeof s === "string" && JA.test(s)) { seen.add(s); s = T(s); } return mt.call(this, s); };
    ["fillText", "strokeText"].forEach(function (k) { var f = P[k]; P[k] = function (s, x, y, max) {
      if (typeof s !== "string" || !JA.test(s)) return f.apply(this, arguments);
      var t = T(s), z = 1; arguments[0] = t;
      if (!seen.has(s) && window.GH_FIT !== 0) { var px = parseFloat((this.font.match(/([\d.]+)px/) || [0, 16])[1]), w = mt.call(this, t).width, lim = mt.call(this, s).width * (window.GH_FIT || 1.25) + px * 1.5; if (w > lim) z = Math.max(0.5, lim / w); }
      if (z === 1) return f.apply(this, arguments);
      this.save(); this.translate(x, y); this.scale(z, z); f.call(this, t, 0, 0); this.restore();
    }; });
  }
  // 行に分ける。日本語・中国語は字ごと、英語・韓国語は空白ごと（長すぎる言葉だけ、とちゅうで切る）
  function wrap(ctx, s, max) {
    var out = []; s = T(s);
    String(s).split("\n").forEach(function (row) {
      var toks = id === "en" || id === "ko" ? row.match(/\S+\s*|\s+/g) || [""] : row.match(/[A-Za-z0-9.,'%+\-]+\s*|[^][、。，．！？!?）」』】…ー]*/g) || [""], line = "";
      var w = function (x) { return ctx.measureText(x.trim() || " ").width; };
      toks.forEach(function (t) {
        if (line && w(line + t) > max) { out.push(line.trim()); line = ""; }
        if (w(t) > max) { for (var i = 0; i < t.length; i++) { if (line && w(line + t[i]) > max) { out.push(line); line = ""; } line += t[i]; } } else line += t;
      });
      out.push(line.trim());
    });
    out.forEach(function (x) { outs.add(x); }); return out;
  }

  /* ---- えらぶボタン ---- */
  function set(x) {
    try { localStorage.setItem(KEY, x); } catch (e) {}
    if (window.ghTrack) try { window.ghTrack("lang", { type: x }); } catch (e) {}
    var u = new URL(location.href); u.searchParams.delete("lang"); if (location.protocol === "file:") u.searchParams.set("lang", x);   // 保存できない開き方でも変わるように
    if (u.href === location.href) location.reload(); else location.replace(u.href);
  }
  var CSS = "[data-gh-lang]{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;}"
    + "[data-gh-lang] .gh-lg{position:relative;display:inline-flex;align-items:center;box-sizing:border-box;height:34px;padding:0 10px 0 9px;border:1.5px solid rgba(60,50,45,.35);border-radius:999px;background:rgba(255,255,255,.94);color:#3a332c;}"
    + "[data-gh-lang] svg{display:block;flex:none;width:17px;height:17px;margin:0 5px 0 0;}"
    + "[data-gh-lang] select{appearance:none;-webkit-appearance:none;width:auto;min-width:0;height:100%;margin:0;padding:0 14px 0 0;border:0;outline:0;background:none;box-shadow:none;color:#3a332c;font:700 14px/1.4 system-ui,'Hiragino Sans','Yu Gothic UI','Microsoft YaHei','Malgun Gothic',sans-serif;letter-spacing:0;text-shadow:none;cursor:pointer;}"
    + "[data-gh-lang] option{background:#fff;color:#3a332c;}"
    + "[data-gh-lang] .gh-lg::after{content:'';position:absolute;right:11px;top:13px;width:5px;height:5px;border:solid #3a332c;border-width:0 1.8px 1.8px 0;transform:rotate(45deg);pointer-events:none;}"
    + "[data-gh-lang] .gh-lg:focus-within{outline:3px solid #ff8a3d;outline-offset:2px;}"
    + "[data-gh-lang] button.gh-lg-go{height:34px;width:auto;min-width:0;margin:0;padding:0 13px;border:0;border-radius:999px;background:#ff8a3d;box-shadow:none;color:#2b1405;font:800 14px/1 system-ui,'Microsoft YaHei','Malgun Gothic',sans-serif;letter-spacing:0;text-shadow:none;cursor:pointer;}";
  var GO = { en: "Play in English", zh: "用中文玩", ko: "한국어로 하기" };
  function button(el) {
    if (el.getAttribute("data-gh-done")) return; el.setAttribute("data-gh-done", "1"); el.setAttribute("data-no-lang", "");
    if (!document.getElementById("gh-lang-css")) { var st = document.createElement("style"); st.id = "gh-lang-css"; st.textContent = CSS; document.head.appendChild(st); }
    el.innerHTML = '<label class="gh-lg"><svg viewBox="0 0 24 24" fill="none" stroke="#3a332c" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg><select aria-label="Language / 言語">' + Object.keys(NAMES).map(function (k) { return '<option value="' + k + '"' + (k === id ? " selected" : "") + ">" + NAMES[k] + "</option>"; }).join("") + "</select></label>";
    el.querySelector("select").addEventListener("change", function () { set(this.value); });
    // 日本語でないブラウザの人には、はじめての時だけ、その言語のボタンも出す
    var nav = (navigator.language || "ja").slice(0, 2).toLowerCase();
    if (!chosen && nav !== "ja") { var g = GO[nav] ? nav : "en", b = document.createElement("button"); b.type = "button"; b.className = "gh-lg-go"; b.lang = g; b.textContent = GO[g]; b.addEventListener("click", function () { set(g); }); el.appendChild(b); }
    ["pointerdown", "mousedown", "touchstart", "touchend", "click", "keydown", "keyup"].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
  }
  function buttons() { document.querySelectorAll("[data-gh-lang]:not([data-gh-done])").forEach(button); }

  window.T = T;
  window.ghLang = { id: id, T: T, wrap: wrap, set: set, miss: miss, part: part, ready: Promise.resolve() };
  window.GH_DICT = put;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", buttons); else buttons();
  if (id === "ja") return;
  document.documentElement.lang = { en: "en", zh: "zh-Hans", ko: "ko" }[id];
  document.write('<script src="' + BASE + id + ".js" + V + '"><\/script>');
  canvas(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype); canvas(window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype);
  ["alert", "confirm"].forEach(function (k) { var f = window[k]; window[k] = function (s) { return f.call(window, T(s)); }; });
  new MutationObserver(onChange).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR.concat("src") });
})();
