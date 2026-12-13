/* Kenoma CellAudit — concept prototype front end.
   The page only looks up and draws precomputed results; no inference runs in the browser. */
(function () {
  "use strict";
  const REPO = "s8712027-prog/kenoma-cellaudit";
  const BUILD = "20261214b";   // bump on every release (cache busting; must match index.html)
  const VER = "v0.1 · 2026-12-13";
  const C1 = "#338ced", C2 = "#e76624", C3 = "#00a888", NEU = "#9aa4b2", DIM = "#6b7584";
  const SYM = { R: "R", D: "D", k: "k", tau: "τ", beta: "β" };
  const MKEY = { R: "mR", D: "mD", k: "mk", tau: "mtau", beta: "mbeta" };
  let LANG = localStorage.getItem("kc_lang") || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en");
  let G = null, FL = null, PIDS = [];
  const S = { cell: 1, si: 1, used: [], hover: null, tab: null, mode: 0, rev: false, sh: null, em: 0 };
  const NW = { cell: 1, si: 1, tests: ["P1", "P6", "P8"], sh: null };
  const FS = { id: 0, ch: "ovp" };
  const cache = {};

  // ---------- helpers ----------
  function T(k, vars) {
    let s = I18N[LANG][k];
    if (s == null) s = I18N.en[k];
    if (s == null) s = k;
    if (vars) for (const v in vars) s = s.split("{" + v + "}").join(vars[v]);
    return s;
  }
  const $ = id => document.getElementById(id);
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k === "style") e.style.cssText = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of kids) if (c != null && c !== false) e.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    return e;
  }
  const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  const cn = m => G.cand[m][LANG];
  const tn = p => G.prot[p][LANG];
  const sym = m => G.cand[m].p.map(x => SYM[x]).join(" · ");
  const keyOf = list => list.slice().sort((a, b) => PIDS.indexOf(a) - PIDS.indexOf(b)).join("+");
  const pct = (x, d) => (100 * x).toFixed(d == null ? 0 : d) + "%";
  const nested = (m, mp) => G.contains[mp].indexOf(m) >= 0;
  const W = host => Math.max(300, Math.round(host.clientWidth || 600));
  function fmtT(s) {
    if (s < 120) return s.toFixed(0) + " s";
    if (s < 7200) return (s / 60).toFixed(1) + " min";
    return (s / 3600).toFixed(1) + " h";
  }
  function unseal(z) {
    try { return JSON.parse(atob(z.split("").reverse().join(""))); } catch (e) { return null; }
  }
  function shard(cell, si) {
    const k = "c" + cell + "-n" + si;
    if (!cache[k]) cache[k] = fetch("data/s/" + k + ".json?v=" + BUILD).then(r => r.json());
    return cache[k];
  }
  function resolved(st) { return st.v === "none" || st.mn.length === 1; }
  function correctFor(st, truth) {
    if (!st) return false;
    if (truth === "H") return st.v === "none";
    if (st.v === "none" || st.s.indexOf(truth) < 0) return false;
    return st.mn.length === 1 && (st.mn[0] === truth || nested(st.mn[0], truth));
  }
  function necessary(s) {
    if (!s.length) return [];
    const out = [];
    for (const mech of ["D", "k", "tau"]) if (s.every(m => G.cand[m].p.indexOf(mech) >= 0)) out.push(mech);
    return out;
  }
  function seg(host, items, on, cb) {
    clear(host);
    items.forEach((lab, i) => host.appendChild(h("button", { class: i === on ? "on" : "", text: lab, onclick: () => cb(i) })));
  }

  // ---------- verdict block (lab + network) ----------
  function covered(used) { return (used || []).filter(p => G.cover.indexOf(p) >= 0); }
  function verdictBlock(st, extra, used) {
    if (!st) return h("div", { class: "verdict" }, h("span", { class: "ic", text: "○" }), T("v_start"));
    let cls, ic, txt;
    if (st.v === "none") { cls = "crit"; ic = "✕"; txt = T("v_none"); }
    else if (st.v === "single") { cls = "good"; ic = "✓"; txt = T("v_single", { m: cn(st.mn[0]) }); }
    else if (st.mn.length === 1) { cls = "good"; ic = "✓"; txt = T("v_set_one", { m: cn(st.mn[0]) }); }
    else { cls = "warn"; ic = "?"; txt = T("v_set", { n: st.s.length, mn: st.mn.map(cn).join(" / ") }); }
    const box = h("div", { class: "verdict " + cls }, h("span", { class: "ic", text: ic }), h("b", { text: txt }));
    const nec = necessary(st.s);
    if (nec.length) box.appendChild(h("div", { style: "margin-top:6px;font-size:13px;color:var(--text-secondary)" }, T("v_nec"), h("b", { style: "color:var(--text-primary)", text: nec.map(x => T(MKEY[x])).join(" · ") })));
    if (extra && st.rm && st.rm.length) box.appendChild(h("div", { style: "margin-top:4px;font-size:12.5px;color:var(--text-dim)" }, T("v_rm") + st.rm.map(cn).join(", ")));
    if (used && st.v !== "none") {
      const cv = covered(used);
      box.appendChild(h("div", { class: "premise " + (cv.length ? "ok" : "open") },
        h("span", { class: "ic2", text: cv.length ? "✓" : "!" }),
        cv.length ? T("v_prem_ok", { t: cv.join(", ") }) : T("v_prem_open", { t: G.cover.join(" / ") })));
    }
    return box;
  }

  // ---------- mechanism map ----------
  const POS = { A: [186, 212], B: [112, 152], C: [264, 152], X: [48, 92], F: [142, 92], D: [240, 92], E: [192, 32] };
  const EDGES = [["A", "B"], ["A", "C"], ["B", "X"], ["B", "F"], ["B", "D"], ["C", "D"], ["F", "E"], ["D", "E"]];
  function mechMap(host, st) {
    clear(host);
    const sv = KC.svgEl("svg", { viewBox: "0 0 330 246", role: "img", "aria-label": T("ks_h") }, null);
    host.appendChild(sv);
    const surv = st ? st.s : G.order.filter(m => G.adm[m]);
    const mn = st ? st.mn : [];
    for (const [a, b] of EDGES) {
      const both = surv.indexOf(a) >= 0 && surv.indexOf(b) >= 0;
      KC.svgEl("line", { x1: POS[a][0], y1: POS[a][1] - 17, x2: POS[b][0], y2: POS[b][1] + 17, stroke: both ? "rgba(51,140,237,.55)" : "var(--line)", "stroke-width": both ? 2 : 1.2 }, sv);
    }
    for (const m of G.order) {
      const [x, y] = POS[m];
      const inadm = !G.adm[m], isS = surv.indexOf(m) >= 0, isM = mn.indexOf(m) >= 0;
      let stroke = "#3a424e", fill = "var(--surface-2)", tc = "var(--text-dim)", dash = "", sw = 1.2, op = 1;
      if (inadm) { dash = "4 3"; op = 0.8; }
      else if (isM) { stroke = C3; fill = "rgba(0,168,136,.22)"; tc = "var(--text-primary)"; sw = 2.2; }
      else if (isS) { stroke = C1; fill = "rgba(51,140,237,.16)"; tc = "var(--text-primary)"; sw = 1.6; }
      else op = 0.55;
      const g = KC.svgEl("g", { opacity: op }, sv);
      const tt = KC.svgEl("title", {}, g); tt.textContent = cn(m);
      KC.svgEl("rect", { x: x - 44, y: y - 17, width: 88, height: 34, rx: 8, fill, stroke, "stroke-width": sw, "stroke-dasharray": dash }, g);
      const t1 = KC.svgEl("text", { x, y: y + 4.5, "text-anchor": "middle", fill: tc, "font-size": 13, "font-weight": 600 }, g);
      t1.textContent = sym(m);
      if (inadm) { const t2 = KC.svgEl("text", { x: x + 38, y: y - 6, "text-anchor": "end", fill: "var(--text-dim)", "font-size": 10 }, g); t2.textContent = "✕"; }
      if (st && st.pf === m) { const t3 = KC.svgEl("text", { x: x + 39, y: y - 5, "text-anchor": "end", fill: "#fbb315", "font-size": 11 }, g); t3.textContent = "★"; }
    }
    const lg = h("div", { class: "legend" });
    const sw = (bg, bd, dash, lab) => h("span", {}, h("i", { class: "sw", style: `background:${bg};border:1.5px ${dash ? "dashed" : "solid"} ${bd}` }), lab);
    lg.appendChild(sw("rgba(51,140,237,.16)", C1, 0, T("lat_surv")));
    lg.appendChild(sw("rgba(0,168,136,.22)", C3, 0, T("lat_min")));
    lg.appendChild(sw("var(--surface-2)", "#3a424e", 0, T("lat_out")));
    lg.appendChild(sw("transparent", "#6b7584", 1, T("lat_rm")));
    lg.appendChild(h("span", {}, h("b", { style: "color:#fbb315", text: "★" }), T("fit_pref")));
    host.appendChild(lg);
    host.appendChild(h("div", { class: "note", style: "margin-top:6px" }, ["R", "D", "k", "tau", "beta"].map(x => SYM[x] + " " + T(MKEY[x])).join(" · ")));
  }

  function ctab(host, st) {
    clear(host);
    host.appendChild(h("tr", {}, h("th", { text: T("ct_cand") }), h("th", { text: T("ct_cons") }), h("th", { text: T("ct_fit") }), h("th", { text: T("ct_state") })));
    for (const m of G.order) {
      const c = st ? st.c[m] : null;
      let state = T("lat_surv");
      if (!G.adm[m]) state = T("lat_rm");
      else if (st && st.mn.indexOf(m) >= 0) state = T("lat_min");
      else if (st && st.s.indexOf(m) < 0) state = T("lat_out");
      let bar = h("span", { class: "note", text: "—" }), mis = "—";
      if (c && c[0] != null) {
        const w = Math.max(0.02, Math.min(1, (Math.log10(Math.max(c[0], 1e-12)) + 12) / 12));
        bar = h("span", { class: "cbar" }, h("i", { style: `width:${(100 * w).toFixed(0)}%;background:${st.s.indexOf(m) >= 0 ? C1 : DIM}` }));
        if (c[1] != null) mis = Math.sqrt(c[1]).toFixed(2) + "×";
      }
      host.appendChild(h("tr", { style: st && st.s.indexOf(m) < 0 ? "color:var(--text-dim)" : "" },
        h("td", {}, h("b", { text: sym(m) }), h("div", { class: "note", text: cn(m) })), h("td", {}, bar),
        h("td", { style: "font-family:var(--mono)", text: mis }), h("td", { text: state })));
    }
  }

  // ---------- lab ----------
  function curState() { return S.used.length && S.sh ? S.sh.st[keyOf(S.used)] : null; }
  function probes() {
    if (!S.used.length) return G.apriori[String(S.si)];
    const st = curState();
    return st ? st.pb : null;
  }
  function enginePick(pb) {
    if (!pb || S.used.length >= 3) return null;
    return S.em === 0 ? (pb.fp || null) : (pb.pick || null);
  }
  function richestNext() { return G.kpi.comp_order.find(p => S.used.indexOf(p) < 0); }

  function renderBench() {
    const host = clear($("tests"));
    const st = curState(), pb = probes();
    const rows = {};
    if (pb && pb.t) for (const r of pb.t) rows[r[0]] = r;
    const full = S.used.length >= 3;
    const pick = full ? null : enginePick(pb);
    const rich = full ? null : richestNext();
    if (st && st.v === "none") host.appendChild(h("div", { class: "note", text: T("bench_none") }));
    else if (full) host.appendChild(h("div", { class: "note", text: T("bench_full") }));
    else if (pick && pb && pick !== pb.pick) host.appendChild(h("div", { class: "note", text: T(!S.used.length ? "bench_cover0" : pb.pick ? "bench_cover1" : "bench_cover") }));
    else if (pb && pb.r) host.appendChild(h("div", { class: "note", text: T("bench_done") }));
    else if (st && pb && !pick) host.appendChild(h("div", { class: "note", text: T("bench_stop") }));
    for (const p of PIDS) {
      const ui = S.used.indexOf(p), P = G.prot[p];
      const card = h("div", {
        class: "test" + (ui >= 0 ? " used" : ""), tabindex: "0", role: "button",
        onclick: () => runTest(p), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); runTest(p); } },
        onmouseenter: () => { S.hover = p; renderPre(); }, onmouseleave: () => { S.hover = null; renderPre(); }
      });
      card.appendChild(h("div", { class: "row1" }, h("span", { class: "cost", text: p }), h("span", { class: "nm", text: tn(p) }), h("span", { class: "cost", text: P.cost + " min" })));
      const bd = h("div", { class: "badges" });
      if (ui >= 0) bd.appendChild(h("span", { class: "badge step", text: T("b_step", { n: ui + 1 }) }));
      if (p === pick && ui < 0) bd.appendChild(h("span", { class: "badge pick", text: T("b_pick") }));
      if (p === rich) bd.appendChild(h("span", { class: "badge rich", text: T("b_rich") }));
      if (bd.childNodes.length) card.appendChild(bd);
      const r = rows[p];
      if (r && ui < 0 && !full && !(st && st.v === "none")) {
        card.appendChild(h("div", { class: "meter" }, h("i", { style: `width:${Math.max(1, 100 * r[1]).toFixed(0)}%` })));
        card.appendChild(h("div", { class: "mtxt", text: T("b_settled", { v: (100 * r[1]).toFixed(0), h: r[2].toFixed(2) }) }));
      }
      host.appendChild(card);
    }
  }

  function renderPre() {
    const host = clear($("pre"));
    let set = S.used.slice();
    if (S.hover && set.indexOf(S.hover) < 0 && set.length < 3) set.push(S.hover);
    if (!set.length) { const pk = enginePick(probes()); if (pk) set = [pk]; }
    if (!set.length) { $("preFor").textContent = T("pre_none"); return; }
    const k = keyOf(set);
    $("preFor").textContent = T("pre_for", { t: k.split("+").join(" + ") });
    const cls = G.pre[k + "|" + S.si];
    for (const m of ["R", "D", "k", "tau"]) {
      const c = cls ? cls[m] : null;
      host.appendChild(h("div", { class: "m" }, h("span", {}, SYM[m] + " " + T(MKEY[m])), h("b", { class: "st-" + c, text: c ? T("s_" + c) : "—" })));
    }
    const ul = clear($("preNotes"));
    for (const n of ["pre_n1", "pre_n2", "pre_n3"]) ul.appendChild(h("li", { text: T(n) }));
    if (!G.scope) ul.appendChild(h("li", { text: T("pre_n4") }));
    const cv = set.filter(p => G.cover.indexOf(p) >= 0);
    ul.appendChild(h("li", { class: cv.length ? "lib-ok" : "lib-open", text: cv.length ? T("pre_lib_ok", { t: cv.join(", ") }) : T("pre_lib_open", { t: G.cover.join(" / ") }) }));
  }

  function renderKS() {
    const st = curState();
    const v = clear($("verdict"));
    v.appendChild(verdictBlock(st, true, S.used));
    mechMap($("mechMap"), st);
    ctab($("ctab"), st);
  }

  function renderFit() {
    const st = curState();
    const tabs = clear($("expTabs"));
    const fc = $("fitChart"), rc = $("resChart");
    if (!st) { clear(fc).appendChild(h("p", { class: "note", text: T("fit_empty") })); clear(rc); clear($("fitLegend")); clear($("resLegend")); return; }
    if (S.used.indexOf(S.tab) < 0) S.tab = S.used[S.used.length - 1];
    for (const p of S.used) tabs.appendChild(h("button", { class: p === S.tab ? "on" : "", text: p + " · " + tn(p), onclick: () => { S.tab = p; renderFit(); } }));
    const p = S.tab, P = G.prot[p], data = S.sh.data[p];
    const secs = P.t[P.t.length - 1] < 400;
    const xs = secs ? P.t : P.t.map(t => t / 60);
    const xl = secs ? T("ax_s") : T("ax_min");
    const models = Object.keys(st.cv);
    const series = [{ name: T("fit_data"), color: NEU, y: data, dots: true, r: 1.7 }];
    const res = [];
    const sig = G.noises[S.si];
    res.push({ color: DIM, lo: xs.map(() => -2 * sig), hi: xs.map(() => 2 * sig), opacity: 0.3 });
    const leg = [{ kind: "dot", color: NEU, label: T("fit_data") }], rleg = [{ kind: "area", color: DIM, label: T("fit_noise") }];
    let nr = 0;
    for (const m of models) {
      const cv = st.cv[m][p];
      if (!cv) continue;
      const isP = m === st.pf;
      const lab = (isP ? T("fit_pref") : T("fit_rej")) + " — " + sym(m);
      const col = isP ? C1 : (nr === 0 ? C2 : NEU), dash = isP ? "" : (nr === 0 ? "6 4" : "2 3");
      if (!isP) nr++;
      series.push({ name: lab, color: col, dash, y: data.map((d, i) => d + cv[i] * 2e-5) });
      res.push({ name: lab, color: col, dash, y: cv.map(r => r * 0.02) });
      leg.push({ kind: "line", color: col, dash: !isP, label: lab });
      rleg.push({ kind: "line", color: col, dash: !isP, label: lab });
    }
    KC.legend($("fitLegend"), leg);
    KC.legend($("resLegend"), rleg);
    KC.line(fc, { w: W(fc), h: 230, x: xs, series, xLabel: xl, yLabel: T("ax_V"), yFmt: v => v.toFixed(3), xFmt: v => +v.toPrecision(3) });
    KC.line(rc, { w: W(rc), h: 160, x: xs, series: res, xLabel: xl, yLabel: T("ax_mV"), yFmt: v => +v.toPrecision(3), xFmt: v => +v.toPrecision(3) });
  }

  function renderPred() {
    const st = curState();
    const host = clear($("predChart")), note = $("predNote");
    clear($("predLegend"));
    if (!st) { note.textContent = T("pred_empty"); return; }
    if (!st.bd) { note.textContent = T("pred_none"); return; }
    const t = G.drive.t.map(x => x / 60);
    const pref = st.bd.pref.map(v => v * 0.05);
    const lo = st.bd.lo.map((v, i) => v * 0.05 - pref[i]), hi = st.bd.hi.map((v, i) => v * 0.05 - pref[i]);
    const top = h("div", { class: "chart" }), bot = h("div", { class: "chart" });
    host.appendChild(top); host.appendChild(bot);
    KC.line(top, { w: W(host), h: 100, x: t, yr: [-3, 3], series: [{ name: T("ax_C"), color: NEU, y: G.drive.c, width: 1.5 }], yLabel: T("ax_C"), xFmt: v => +v.toPrecision(3), yFmt: v => +v.toPrecision(2) });
    const series = [{ name: T("pred_band"), color: C1, lo, hi, opacity: 0.28 }, { name: T("pred_pref"), color: C1, y: pref.map(() => 0) }];
    const leg = [{ kind: "area", color: C1, label: T("pred_band") }, { kind: "line", color: C1, label: T("pred_pref") }];
    if (S.rev) { series.push({ name: T("pred_truth"), color: C3, y: pref.map(v => -v) }); leg.push({ kind: "line", color: C3, label: T("pred_truth") }); }
    KC.legend($("predLegend"), leg);
    KC.line(bot, { w: W(host), h: 190, x: t, series, xLabel: T("ax_min"), yLabel: T("pred_axis"), yFmt: v => +v.toPrecision(3), xFmt: v => +v.toPrecision(3) });
    let wmax = 0; for (let i = 0; i < lo.length; i++) wmax = Math.max(wmax, hi[i] - lo[i]);
    note.textContent = T("pred_w", { w: wmax.toFixed(1) }) + " " + T(wmax > 20 ? "pred_wide" : "pred_tight") + (S.rev ? "  " + T(st.ok ? "pred_cov_ok" : "pred_cov_no") : "");
  }

  function renderCert() {
    seg($("certMode"), [T("cert_set"), T("cert_best")], S.mode, i => { S.mode = i; renderCert(); });
    const host = clear($("cgrid")), st = curState();
    host.appendChild(h("div", { class: "h", text: T("cert_hdr") }));
    for (const hA of G.grid.hA) host.appendChild(h("div", { class: "h", text: hA + " W/K" }));
    let over = 0;
    G.grid.I.forEach((I, ri) => {
      host.appendChild(h("div", { class: "rh", text: T("cert_row", { c: I }) }));
      G.grid.hA.forEach((hA, ci) => {
        const idx = ri * G.grid.hA.length + ci;
        const code = st ? st.ce[idx][S.mode] : null;
        let cls = "c v", txt = T("cert_v");
        if (code && code[0] === "u") { cls = "c u"; txt = T("cert_u"); }
        else if (code && code[0] === "b") { cls = "c b"; txt = T("cert_b", { t: fmtT(code[1]) }); }
        const cell = h("div", { class: cls }, h("span", { text: txt }));
        if (S.rev && S.sh) {
          const w = S.sh.wit[idx];
          const bad = code && ((code[0] === "u" && w != null) || (code[0] === "b" && w != null && code[1] > w));
          if (bad) { cell.className = "c x"; cell.firstChild.textContent = T("cert_x") + " · " + txt; over++; }
          cell.appendChild(h("span", { class: "w", text: w == null ? T("cert_wn") : T("cert_w", { t: fmtT(w) }) }));
        }
        host.appendChild(cell);
      });
    });
    $("certNote").textContent = T(S.mode === 0 ? "cert_note_set" : "cert_note_best") + (S.rev ? "  " + T("cert_cnt", { n: over }) : "");
  }

  function renderReveal() {
    const pan = $("revealPanel"), body = clear($("revealBody"));
    pan.classList.toggle("on", S.rev);
    if (!S.rev || !S.sh) return;
    const z = unseal(S.sh.z) || {};
    const st = curState();
    const sc = h("div", { class: "score" });
    const tile = (v, l, f, good) => h("div", { class: "kpi" }, h("div", { class: "v", style: good == null ? "" : `color:${good ? "#62d47a" : "#f18a59"}`, text: v }), h("div", { class: "l", text: l }), h("div", { class: "f", text: f }));
    sc.appendChild(tile(z.s === "H" ? "∉" : sym(z.s), T("rv_truth"), G.truths[z.t] ? G.truths[z.t][LANG] : "", null));
    const res = (ok, v, mn) => ok ? (z.s === "H" ? T("rv_none_ok") : T("rv_ok"))
      : v === "none" ? T("rv_bad_none") : (mn && mn.length === 1) ? T("rv_bad_named", { m: cn(mn[0]) }) : T("rv_bad");
    const cost = S.used.reduce((a, p) => a + G.prot[p].cost, 0);
    if (S.used.length) { const ok = correctFor(st, z.s); sc.appendChild(tile(cost + " min", T("rv_you"), S.used.join(" → ") + " · " + res(ok, st.v, st.mn), ok)); }
    else sc.appendChild(tile("—", T("rv_you"), "", null));
    for (const [k, lab] of [["kenoma", "rv_eng"], ["quick", "rv_engq"], ["comprehensive", "rv_rich"]]) {
      const r = S.sh.pol[k];
      sc.appendChild(tile(r.c + " min", T(lab), r.u.join(" → ") + " · " + res(r.ok, r.v, r.mn), r.ok));
    }
    body.appendChild(sc);
  }

  function renderBudget() {
    const cost = S.used.reduce((a, p) => a + G.prot[p].cost, 0);
    $("budget").textContent = T("budget", { u: S.used.length, c: cost });
    $("undoBtn").disabled = !S.used.length;
    $("revealBtn").disabled = !S.used.length;
    $("reportBtn").disabled = !S.used.length;
  }

  function renderLab() {
    if (!S.sh) return;
    renderBudget(); renderBench(); renderPre(); renderKS(); renderFit(); renderPred(); renderCert(); renderReveal();
  }

  function runTest(p) {
    if (S.used.indexOf(p) >= 0 || S.used.length >= 3) return;
    S.used.push(p); S.tab = p; S.hover = null;
    renderLab();
  }

  async function loadLab() {
    $("lab").classList.add("loading");
    S.sh = await shard(S.cell, S.si);
    $("lab").classList.remove("loading");
    renderLab();
  }

  function setupLabControls() {
    const sel = clear($("cellSel"));
    for (let i = 1; i <= G.cells; i++) sel.appendChild(h("option", { value: i, text: T("cell_n", { n: i }) }));
    sel.value = S.cell;
    sel.onchange = () => { S.cell = +sel.value; S.used = []; S.rev = false; loadLab(); };
    seg($("noiseSeg"), G.noises.map((mv, i) => T("n_" + i, { mv })), S.si, i => { S.si = i; setupLabControls(); loadLab(); });
    seg($("modeSeg"), [T("em_full"), T("em_quick")], S.em, i => { S.em = i; setupLabControls(); renderLab(); });
    $("undoBtn").onclick = () => { S.used.pop(); renderLab(); };
    $("resetBtn").onclick = () => { S.used = []; S.rev = false; renderLab(); };
    $("reportBtn").onclick = openReport;
    $("revealBtn").onclick = () => { S.rev = true; renderLab(); $("revealPanel").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
  }

  // ---------- audit report (print-ready, built from the same precomputed results) ----------
  function esc(x) { return String(x).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function openReport() {
    const st = curState();
    if (!st) return;
    const cost = S.used.reduce((a, p) => a + G.prot[p].cost, 0);
    let verdict;
    if (st.v === "none") verdict = T("v_none");
    else if (st.v === "single") verdict = T("v_single", { m: cn(st.mn[0]) });
    else if (st.mn.length === 1) verdict = T("v_set_one", { m: cn(st.mn[0]) });
    else verdict = T("v_set", { n: st.s.length, mn: st.mn.map(cn).join(" / ") });
    const nec = necessary(st.s);
    const pb = st.pb;
    const npk = S.used.length < 3 && st.v !== "none" ? enginePick(pb) : null;
    const next = npk ? npk + " · " + tn(npk) + " (" + G.prot[npk].cost + " min)" : T("rp_none_next");
    const cvr = covered(S.used);
    const prem = st.v === "none" ? "" : (cvr.length ? T("v_prem_ok", { t: cvr.join(", ") }) : T("v_prem_open", { t: G.cover.join(" / ") }));
    let pred = T("pred_none");
    if (st.bd) {
      let w = 0; for (let i = 0; i < st.bd.lo.length; i++) w = Math.max(w, (st.bd.hi[i] - st.bd.lo[i]) * 0.05);
      pred = T("pred_w", { w: w.toFixed(1) }) + " " + T(w > 20 ? "pred_wide" : "pred_tight");
    }
    let grid = "<tr><th></th>" + G.grid.hA.map(x => "<th>" + esc(x) + " W/K</th>").join("") + "</tr>";
    G.grid.I.forEach((I, ri) => {
      grid += "<tr><th>" + esc(T("cert_row", { c: I })) + "</th>";
      G.grid.hA.forEach((hA, ci) => {
        const c = st.ce[ri * G.grid.hA.length + ci][0];
        const t = !c || c[0] === "v" ? T("cert_v") : c[0] === "u" ? T("cert_u") : T("cert_b", { t: fmtT(c[1]) });
        grid += "<td>" + esc(t) + "</td>";
      });
      grid += "</tr>";
    });
    const rows = [[T("rp_cell"), T("cell_n", { n: S.cell })], [T("rp_inst"), T("n_" + S.si, { mv: G.noises[S.si] })],
      [T("rp_tests"), S.used.map(p => p + " · " + tn(p)).join("; ")], [T("rp_cost"), cost + " min"], [T("rp_mode"), T(S.em === 0 ? "em_full" : "em_quick")], [T("rp_date"), new Date().toISOString().slice(0, 10)]];
    const html = "<!DOCTYPE html><html lang='" + (LANG === "zh" ? "zh-Hant" : "en") + "'><head><meta charset='utf-8'><title>" + esc(T("rp_title")) + "</title>" +
      "<style>body{font:14px/1.5 system-ui,'Segoe UI','Noto Sans TC','Microsoft JhengHei',sans-serif;color:#111;max-width:800px;margin:32px auto;padding:0 20px}" +
      "h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 6px;border-bottom:1px solid #ccc;padding-bottom:3px}" +
      "table{border-collapse:collapse;width:100%;font-size:13px}td,th{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#f3f4f6}" +
      ".k td:first-child{width:180px;color:#555}.v{padding:10px 12px;border:1px solid #999;border-radius:6px;font-weight:600}.f{color:#666;font-size:12px;margin-top:28px}" +
      "button{margin:10px 0;padding:7px 12px}@media print{button{display:none}}</style></head><body>" +
      "<button onclick='window.print()'>" + esc(T("rp_print")) + "</button>" +
      "<h1>" + esc(T("rp_title")) + "</h1><div style='color:#555'>Kenoma CellAudit " + esc(VER) + "</div>" +
      "<h2>" + esc(T("rp_state")) + "</h2><table class='k'>" + rows.map(r => "<tr><td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + "</td></tr>").join("") + "</table>" +
      "<p class='v'>" + esc(verdict) + "</p>" + (prem ? "<p>" + esc(prem) + "</p>" : "") +
      (nec.length ? "<p>" + esc(T("v_nec")) + "<b>" + esc(nec.map(x => T(MKEY[x])).join(" · ")) + "</b></p>" : "") +
      "<p>" + esc(T("rp_surv")) + ": " + esc(st.s.length ? st.s.map(m => sym(m) + " (" + cn(m) + ")").join("; ") : "—") + "</p>" +
      "<h2>" + esc(T("rp_next")) + "</h2><p>" + esc(next) + "</p>" +
      "<h2>" + esc(T("rp_pred")) + "</h2><p>" + esc(pred) + "</p>" +
      "<h2>" + esc(T("rp_cert")) + "</h2><table>" + grid + "</table><p style='font-size:12px;color:#555'>" + esc(T("cert_note_set")) + "</p>" +
      "<p class='f'>" + esc(T("rp_foot")) + "</p></body></html>";
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.open(); w.document.write(html); w.document.close();
  }

  // ---------- fleet ----------
  function renderFleet() {
    const sm = FL.summary, k = sm.kenoma, s = sm.slope;
    const kp = clear($("flKpis"));
    const tile = (v, l) => h("div", { class: "kpi" }, h("div", { class: "v", text: v }), h("div", { class: "l", text: l }));
    kp.appendChild(tile((k.knees - k.missed) + "/" + k.knees, T("fl_k1")));
    kp.appendChild(tile(Math.round(k.cycles_before_eol_median), T("fl_k2")));
    kp.appendChild(tile(k.healthy_alarmed + "/" + k.healthy, T("fl_k3")));
    kp.appendChild(tile(Math.round(s.alarm_minus_knee_median - k.alarm_minus_knee_median), T("fl_k4")));
    const chips = clear($("flChips"));
    for (const c of FL.cells) chips.appendChild(h("span", { class: "chip" + (c.id === FS.id ? " on" : ""), role: "button", tabindex: "0", onclick: () => { FS.id = c.id; renderFleet(); }, onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); FS.id = c.id; renderFleet(); } } },
      h("i", { class: "dot", style: `background:${c.knee != null ? C2 : C3}` }), "#" + (c.id + 1)));
    chips.appendChild(h("span", { class: "note", style: "align-self:center;margin-left:8px" },
      h("i", { class: "dot", style: `display:inline-block;width:7px;height:7px;border-radius:50%;background:${C2};margin-right:4px` }), T("fl_chip_knee") + "   ",
      h("i", { class: "dot", style: `display:inline-block;width:7px;height:7px;border-radius:50%;background:${C3};margin:0 4px 0 10px` }), T("fl_chip_ok")));
    const c = FL.cells.find(x => x.id === FS.id);
    const marks = [];
    if (c.knee != null) marks.push({ x: c.knee, label: T("fl_knee"), color: DIM, dash: "4 4" });
    if (c.ka != null) marks.push({ x: c.ka, label: T("fl_alarm"), color: C1 });
    if (c.sa != null) marks.push({ x: c.sa, label: T("fl_alarm_s"), color: C2, dash: "6 4" });
    const cap = $("flCap");
    KC.legend($("flCapLeg"), [{ kind: "line", color: NEU, label: T("ch_cap") }, { kind: "line", color: C1, label: T("fl_alarm") }, { kind: "line", color: C2, dash: true, label: T("fl_alarm_s") }]);
    KC.line(cap, { w: W(cap), h: 220, x: c.cy, series: [{ name: T("ch_cap"), color: NEU, y: c.cap }], xLabel: T("ax_cyc"), yFmt: v => v.toFixed(2), hline: [{ y: 0.8 * c.cap[0], label: T("fl_eol"), color: DIM }], markers: marks });
    const sc = $("flScore");
    KC.legend($("flScoreLeg"), [{ kind: "line", color: C1, label: T("fl_s1") }, { kind: "line", color: C2, dash: true, label: T("fl_s2") }]);
    KC.line(sc, { w: W(sc), h: 220, x: c.cy, series: [{ name: T("fl_s1"), color: C1, y: c.ks }, { name: T("fl_s2"), color: C2, dash: "6 4", y: c.ss }], xLabel: T("ax_cyc"), yLabel: T("fl_ylab"), hline: [{ y: 1, label: T("fl_thr") }], markers: marks.filter(m => m.color === DIM) });
    const tabs = clear($("flChTabs"));
    for (const ch of ["ovp", "relax", "dT"]) tabs.appendChild(h("button", { class: ch === FS.ch ? "on" : "", text: T("ch_" + ch), onclick: () => { FS.ch = ch; renderFleet(); } }));
    const chh = $("flCh");
    KC.line(chh, { w: W(chh), h: 200, x: c.cy, series: [{ name: T("ch_" + FS.ch), color: NEU, y: c[FS.ch] }], xLabel: T("ax_cyc"), yFmt: v => +v.toPrecision(4), markers: marks });
    const gh = clear($("flGeo"));
    const gc = h("div", { class: "chart" }); gh.appendChild(gc);
    const gx = c.geo.cy.slice(1, c.geo.cy.length - 1);
    KC.line(gc, { w: W(gh), h: 170, x: gx, series: [{ name: T("fl_turn"), color: C1, y: c.geo.turn }], xLabel: T("ax_cyc"), yLabel: T("fl_turn"), yFmt: v => +v.toPrecision(3), markers: marks.filter(m => m.color !== C2) });
    const share = w => { const names = ["R", "D", "k", "tau"]; return w.map((v, i) => [names[i], v * v]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n, v]) => SYM[n] + " " + T(MKEY[n]) + " " + pct(v)).join(" · "); };
    const wk = c.geo.weak, cy = c.geo.cy;
    gh.appendChild(h("div", { class: "note", style: "margin-top:6px" }, h("b", { text: T("fl_blind") + ": " }),
      T("fl_cyc", { c: cy[0] }) + " — " + share(wk[0]) + "  →  " + T("fl_cyc", { c: cy[cy.length - 1] }) + " — " + share(wk[wk.length - 1])));
    $("flNote").textContent = T("fl_note");
  }

  // ---------- network ----------
  function renderNet() {
    const bar = clear($("nwBar"));
    const sel = h("select", { "aria-label": T("lab_cell"), onchange: e => { NW.cell = +e.target.value; loadNet(); } });
    for (let i = 1; i <= G.cells; i++) sel.appendChild(h("option", { value: i, text: T("cell_n", { n: i }) }));
    sel.value = NW.cell;
    bar.appendChild(h("label", { text: T("lab_cell") })); bar.appendChild(sel);
    const sg = h("div", { class: "seg" });
    bar.appendChild(h("label", { text: T("lab_noise") })); bar.appendChild(sg);
    seg(sg, G.noises.map((mv, i) => T("n_" + i, { mv })), NW.si, i => { NW.si = i; loadNet(); });
    NW.tests.forEach((p, li) => {
      const s2 = h("select", { "aria-label": T("nw_lab", { n: li + 1 }), onchange: e => {
        const v = e.target.value, j = NW.tests.indexOf(v);
        if (j >= 0 && j !== li) NW.tests[j] = NW.tests[li];
        NW.tests[li] = v; renderNet();
      } });
      for (const q of PIDS) s2.appendChild(h("option", { value: q, text: q + " · " + tn(q) }));
      s2.value = p;
      bar.appendChild(h("label", { text: T("nw_lab", { n: li + 1 }) })); bar.appendChild(s2);
    });
    if (!NW.sh) return;
    const labs = clear($("nwLabs"));
    NW.tests.forEach((p, li) => {
      const s = NW.sh.lv[p];
      const card = h("div", { class: "card" }, h("h3", { text: T("nw_lab", { n: li + 1 }) }), h("p", { style: "margin-bottom:8px", text: p + " · " + tn(p) + " · " + G.prot[p].cost + " min" }));
      const ch = h("div", { class: "chips", style: "margin:0" });
      if (!s.length) ch.appendChild(h("span", { class: "note", text: T("nw_none") }));
      for (const m of s) ch.appendChild(h("span", { class: "chip", style: "cursor:default", title: cn(m), text: sym(m) }));
      card.appendChild(h("div", { class: "note", style: "margin-bottom:4px", text: T("nw_shares") }));
      card.appendChild(ch);
      labs.appendChild(card);
    });
    const k = keyOf(NW.tests);
    const mg = NW.sh.mg[k], po = NW.sh.st[k];
    const mgSt = { v: mg.v, s: mg.s, mn: mg.mn, rm: [] };
    clear($("nwMerged")).appendChild(verdictBlock(mgSt, false));
    $("nwMerged").appendChild(h("p", { class: "note", text: (mg.s.length ? mg.s.map(sym).join("  |  ") : "—") }));
    clear($("nwPooled")).appendChild(verdictBlock(po, false));
    $("nwPooled").appendChild(h("p", { class: "note", text: (po.s.length ? po.s.map(sym).join("  |  ") : "—") }));
    const same = JSON.stringify(mg.s) === JSON.stringify(po.s);
    $("nwMerged").appendChild(h("p", { style: `font-weight:600;color:${same ? "#62d47a" : "#fbb315"}`, text: T(same ? "nw_same" : "nw_diff") }));
    const n = G.net;
    $("nwStat").textContent = T("nw_stat", { n: n.n, same: pct(n.same / n.n, 1), keep: pct(1 - n.merged_drop_truth / n.inlib, 1), mo: pct(n.merged_ok / n.n), po: pct(n.pooled_ok / n.n) });
  }
  async function loadNet() { NW.sh = await shard(NW.cell, NW.si); renderNet(); }

  // ---------- evidence / hero ----------
  function renderKpis() {
    const K = G.kpi, host = clear($("kpis"));
    const k = K.kenoma, q = K.quick, r = K.comprehensive, fk = FL.summary.kenoma;
    const tile = (v, l, f) => h("div", { class: "kpi" }, h("div", { class: "v", text: v }), h("div", { class: "l", text: l }), h("div", { class: "f", text: f }));
    host.appendChild(tile(pct(1 - q.mean_cost / r.mean_cost), T("k_quick"), T("k_quick_f", { a: q.mean_cost.toFixed(0), b: r.mean_cost.toFixed(0), x: pct(q.exact_in), y: pct(r.exact_in) })));
    const H = G.ho || {};
    const hk = H.kenoma || {}, hc = H.comprehensive || {};
    host.appendChild(tile(pct(k.exact), T("k_exact"), T("k_exact_f", { a: k.mean_cost.toFixed(0), b: r.mean_cost.toFixed(0), y: pct(r.exact), fx: pct(hk.exact, 1), fy: pct(hc.exact, 1) })));
    host.appendChild(tile(String(K.wc_k_covered_all), T("k_wrong"), T("k_wrong_f", { n: K.states_covered.toLocaleString(), o: K.states_covered_out.toLocaleString(), b: K.wc_b_covered_all.toLocaleString(), hw: H.wc_engine_covered, hs: H.states_covered, hb: H.wc_best_covered })));
    host.appendChild(tile(String(K.cert_overclaim_robust), T("k_cert"), T("k_cert_f", { n: K.cert_cells.toLocaleString(), b: K.cert_overclaim_bestfit.toLocaleString() })));
    host.appendChild(tile(String(Math.round(fk.cycles_before_eol_median)), T("k_knee"), T("k_knee_f", { k: fk.knees - fk.missed, n: fk.knees, h: fk.healthy_alarmed, hn: fk.healthy })));
  }
  function renderEvidence() {
    const K = G.kpi;
    const pol = clear($("evPolicy"));
    pol.appendChild(h("tr", {}, ...["ev_pol", "ev_cost", "ev_cin", "ev_exa", "ev_cout", "ev_cor"].map(x => h("th", { text: T(x) }))));
    for (const p of ["kenoma", "quick", "comprehensive", "infomax", "standard", "random"]) {
      const r = K[p];
      pol.appendChild(h("tr", { class: p === "kenoma" ? "k" : "" }, h("td", { text: T("p_" + p) }), h("td", { class: "n", text: r.mean_cost.toFixed(1) }),
        h("td", { class: "n", text: pct(r.correct_in) }), h("td", { class: "n", text: pct(r.exact_in) }), h("td", { class: "n", text: pct(r.correct_out) }), h("td", { class: "n", text: pct(r.correct) })));
    }
    const ho = clear($("evHoldout")), H = G.ho;
    if (H) {
      ho.appendChild(h("tr", {}, ...["ev_pol", "ev_cost", "ev_cin", "ev_exa", "ev_cout"].map(x => h("th", { text: T(x) }))));
      for (const p of ["kenoma", "quick", "comprehensive", "infomax", "standard"]) {
        const r = H[p];
        ho.appendChild(h("tr", { class: p === "kenoma" ? "k" : "" }, h("td", { text: T("p_" + p) }), h("td", { class: "n", text: r.mean_cost.toFixed(1) }),
          h("td", { class: "n", text: pct(r.correct_in) }), h("td", { class: "n", text: pct(r.exact_in) }), h("td", { class: "n", text: pct(r.correct_out) })));
      }
      $("evHoldoutN").textContent = T("ev_hon", { s: H.scenarios, st: H.states.toLocaleString(), sc: (H.states_covered || 0).toLocaleString(), wc: H.wc_engine_covered, bc: H.wc_best_covered, w: H.wrong_conf_engine, b: H.best_fit_wrong.toLocaleString(), c: H.cert_cells.toLocaleString(), o: H.cert_over_engine, ob: H.cert_over_best });
    }
    const tr = clear($("evTrust"));
    const row = (l, v) => tr.appendChild(h("tr", {}, h("td", { text: T(l) }), h("td", { class: "n", text: v })));
    const bl = K.band_cover_in_library, bh = K.band_cover_hysteresis;
    row("tr_1", K.st_in.toLocaleString() + " / " + K.st_out.toLocaleString());
    row("tr_2", K.wc_k_in + " / " + K.st_in.toLocaleString());
    row("tr_2c", K.wc_k_covered_all + " / " + K.states_covered.toLocaleString());
    row("tr_2o", K.wc_k_out + " / " + K.st_out.toLocaleString() + (K.st_out ? " (" + pct(K.wc_k_out / K.st_out) + ")" : ""));
    row("tr_3", K.wc_b_in.toLocaleString() + " / " + K.st_in.toLocaleString() + " (" + pct(K.wc_b_in / K.st_in) + ")");
    row("tr_3o", K.wc_b_out.toLocaleString() + " / " + K.st_out.toLocaleString() + (K.st_out ? " (" + pct(K.wc_b_out / K.st_out) + ")" : ""));
    row("tr_4", K.best_fit_incomplete.toLocaleString() + " (" + pct(K.best_fit_incomplete / K.states_total) + ")");
    row("tr_5", K.cert_cells.toLocaleString());
    row("tr_6", String(K.cert_overclaim_robust));
    row("tr_7", K.cert_overclaim_bestfit.toLocaleString());
    row("tr_10", K.cert_void.toLocaleString());
    row("tr_8", bl[0] + "/" + bl[1] + " (" + pct(bl[0] / bl[1], 1) + ")");
    row("tr_9", bh[0] + "/" + bh[1] + (bh[1] ? " (" + pct(bh[0] / bh[1]) + ")" : ""));
    const fe = clear($("evFleet")), sm = FL.summary;
    fe.appendChild(h("tr", {}, h("th", {}), h("th", { text: T("fe_eng") }), h("th", { text: T("fe_slope") }), h("th", { text: T("fe_old") })));
    const cols = [sm.kenoma, sm.slope, sm.prev];
    const frow = (l, f) => fe.appendChild(h("tr", { }, h("td", { text: T(l) }), ...cols.map((c, i) => h("td", { class: "n", style: i === 0 ? "color:var(--text-primary);font-weight:600" : "", text: f(c) }))));
    frow("fe_1", c => (c.knees - c.missed) + "/" + c.knees);
    frow("fe_2", c => (c.alarm_minus_knee_median > 0 ? "+" : "") + c.alarm_minus_knee_median.toFixed(0));
    frow("fe_3", c => c.cycles_before_eol_median.toFixed(0));
    frow("fe_4", c => c.healthy_alarmed + "/" + c.healthy);
    frow("fe_5", c => pct(c.far_window_alarm_rate, 1));
    const ul = clear($("evLimits"));
    for (const s of I18N[LANG].lim) ul.appendChild(h("li", { text: s }));
  }
  function renderProduct() {
    const L = I18N[LANG];
    const of = clear($("offers"));
    for (const o of L.offers) of.appendChild(h("div", { class: "offer" }, h("h3", { text: o.h }), h("div", { class: "who", text: o.who }), h("ul", {}, ...o.li.map(x => h("li", { text: x }))), h("div", { class: "price", text: o.p })));
    const ps = clear($("pocSteps"));
    for (const s of L.poc) ps.appendChild(h("div", { class: "step" }, h("b", { text: s.b }), h("span", { text: s.s })));
    const nc = clear($("needCards"));
    for (const w of L.need) nc.appendChild(h("div", { class: "card" }, h("h3", { text: w.h }), h("p", { text: w.p })));
    const wc = clear($("whyCards"));
    for (const w of L.why) wc.appendChild(h("div", { class: "card" }, h("h3", { text: w.h }), h("p", { text: w.p })));
    const rd = clear($("road"));
    L.road.forEach((r, i) => rd.appendChild(h("div", { class: "card", style: i === 0 ? "border-color:var(--series-1)" : "" }, h("h3", { text: r.h }), h("p", { text: r.p }))));
  }

  // ---------- i18n / boot ----------
  function applyI18n() {
    document.documentElement.lang = LANG === "zh" ? "zh-Hant" : "en";
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = T(el.getAttribute("data-i18n"));
    $("lang").textContent = LANG === "zh" ? "EN" : "中文";
    $("ghIssue").href = "https://github.com/" + REPO + "/issues/new";
    $("ver").textContent = "Kenoma CellAudit " + VER;
    renderAll();
  }
  function renderAll() {
    setupLabControls();
    renderKpis(); renderLab(); renderFleet(); renderNet(); renderEvidence(); renderProduct();
  }
  let rt = null;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { renderLab(); renderFleet(); }, 200); });
  $("lang").onclick = () => { LANG = LANG === "zh" ? "en" : "zh"; localStorage.setItem("kc_lang", LANG); applyI18n(); };

  async function boot() {
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = T(el.getAttribute("data-i18n"));
    [G, FL] = await Promise.all([fetch("data/g.json?v=" + BUILD).then(r => r.json()), fetch("data/fleet.json?v=" + BUILD).then(r => r.json())]);
    PIDS = Object.keys(G.prot);
    [S.sh, NW.sh] = await Promise.all([shard(S.cell, S.si), shard(NW.cell, NW.si)]);
    applyI18n();
    if (location.hash) { const t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }
  }
  boot().catch(e => { console.error(e); const p = $("kpis"); if (p) p.textContent = "Data failed to load."; });
})();
