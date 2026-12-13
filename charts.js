/* Minimal SVG chart helper: thin lines, dots, bands, markers, crosshair tooltip. No dependencies. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function ext(arrs) {
    let lo = Infinity, hi = -Infinity;
    for (const a of arrs) for (const v of a) if (v != null && isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    if (hi - lo < 1e-12) { hi += 0.5; lo -= 0.5; }
    return [lo, hi];
  }
  function nice(lo, hi, n) {
    const span = hi - lo, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const f = step0 / mag, step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * step; v += step) out.push(+v.toPrecision(12));
    return out;
  }
  function bsearch(xs, x) {
    let a = 0, b = xs.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (xs[m] < x) a = m; else b = m; }
    return Math.abs(xs[a] - x) <= Math.abs(xs[b] - x) ? a : b;
  }
  function line(host, o) {
    host.innerHTML = "";
    const W = o.w || 640, H = o.h || 220, m = { l: 54, r: 14, t: 10, b: 34 };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.title || "chart" }, host);
    const xs = [], ys = [];
    for (const s of o.series) {
      xs.push(s.x || o.x);
      if (s.y) ys.push(s.y);
      if (s.lo) { ys.push(s.lo); ys.push(s.hi); }
    }
    for (const h of (o.hline || [])) ys.push([h.y]);
    let [x0, x1] = o.xr || ext(xs);
    let [y0, y1] = o.yr || ext(ys);
    const pad = (y1 - y0) * 0.06; if (!o.yr) { y0 -= pad; y1 += pad; }
    const X = v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r);
    const Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
    const g = el("g", {}, svg);
    const yt = nice(y0, y1, 4), xt = nice(x0, x1, 6);
    for (const v of yt) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "var(--grid)", "stroke-width": 1 }, g);
      const t = el("text", { x: m.l - 6, y: Y(v) + 4, "text-anchor": "end", fill: "var(--text-dim)", "font-size": 11 }, g);
      t.textContent = (o.yFmt || (v => +v.toPrecision(4)))(v);
    }
    for (const v of xt) {
      const t = el("text", { x: X(v), y: H - m.b + 16, "text-anchor": "middle", fill: "var(--text-dim)", "font-size": 11 }, g);
      t.textContent = (o.xFmt || (v => +v.toPrecision(4)))(v);
    }
    el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: "var(--line)" }, g);
    if (o.xLabel) { const t = el("text", { x: W - m.r, y: H - 4, "text-anchor": "end", fill: "var(--text-dim)", "font-size": 11 }, g); t.textContent = o.xLabel; }
    if (o.yLabel) { const t = el("text", { x: 4, y: m.t + 2, fill: "var(--text-dim)", "font-size": 11, "dominant-baseline": "hanging" }, g); t.textContent = o.yLabel; }
    for (const s of o.series) {
      const sx = s.x || o.x;
      if (s.lo) {
        let d = "";
        for (let i = 0; i < sx.length; i++) d += (i ? "L" : "M") + X(sx[i]).toFixed(1) + "," + Y(s.hi[i]).toFixed(1);
        for (let i = sx.length - 1; i >= 0; i--) d += "L" + X(sx[i]).toFixed(1) + "," + Y(s.lo[i]).toFixed(1);
        el("path", { d: d + "Z", fill: s.color, "fill-opacity": s.opacity || 0.22, stroke: "none" }, g);
        continue;
      }
      if (s.dots) {
        const step = Math.max(1, Math.ceil(sx.length / 420));
        for (let i = 0; i < sx.length; i += step) if (s.y[i] != null) el("circle", { cx: X(sx[i]).toFixed(1), cy: Y(s.y[i]).toFixed(1), r: s.r || 1.6, fill: s.color, "fill-opacity": 0.75 }, g);
        continue;
      }
      let d = "", pen = false;
      for (let i = 0; i < sx.length; i++) {
        const v = s.y[i];
        if (v == null || !isFinite(v)) { pen = false; continue; }
        d += (pen ? "L" : "M") + X(sx[i]).toFixed(1) + "," + Y(v).toFixed(1); pen = true;
      }
      el("path", { d, fill: "none", stroke: s.color, "stroke-width": s.width || 2, "stroke-dasharray": s.dash || "", "stroke-linejoin": "round" }, g);
    }
    for (const h of (o.hline || [])) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(h.y), y2: Y(h.y), stroke: h.color || "var(--text-secondary)", "stroke-dasharray": "4 4", "stroke-width": 1.2 }, g);
      if (h.label) { const t = el("text", { x: W - m.r - 4, y: Y(h.y) - 4, "text-anchor": "end", fill: "var(--text-secondary)", "font-size": 11 }, g); t.textContent = h.label; }
    }
    let lane = 0;
    for (const mk of (o.markers || [])) {
      if (mk.x == null || mk.x < x0 || mk.x > x1) continue;
      el("line", { x1: X(mk.x), x2: X(mk.x), y1: m.t, y2: H - m.b, stroke: mk.color || "var(--text-secondary)", "stroke-width": 1.5, "stroke-dasharray": mk.dash || "" }, g);
      const t = el("text", { x: X(mk.x) + 4, y: m.t + 12 + 14 * (lane++ % 3), fill: "var(--text-primary)", "font-size": 11 }, g);
      t.textContent = mk.label;
      try {
        const bb = t.getBBox();
        if (bb.x + bb.width > W - m.r) { t.setAttribute("x", X(mk.x) - 4); t.setAttribute("text-anchor", "end"); }
        const b2 = t.getBBox();
        const bg = el("rect", { x: b2.x - 2, y: b2.y - 1, width: b2.width + 4, height: b2.height + 2, rx: 3, fill: "var(--surface-1)", "fill-opacity": 0.85 }, null);
        g.insertBefore(bg, t);
      } catch (e) { /* not rendered yet */ }
    }
    // hover layer
    const tip = document.createElement("div"); tip.className = "tip"; host.appendChild(tip);
    const cross = el("line", { y1: m.t, y2: H - m.b, stroke: "var(--text-secondary)", "stroke-width": 1, opacity: 0 }, svg);
    const hit = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
    const named = o.series.filter(s => s.name);
    function move(ev) {
      const r = svg.getBoundingClientRect();
      const px = (ev.clientX - r.left) / r.width * W;
      const xv = x0 + (px - m.l) / (W - m.l - m.r) * (x1 - x0);
      const base = named[0] ? (named[0].x || o.x) : o.x;
      const i = bsearch(base, xv);
      const xs0 = base[i];
      cross.setAttribute("x1", X(xs0)); cross.setAttribute("x2", X(xs0)); cross.setAttribute("opacity", 0.6);
      tip.innerHTML = "";
      const hd = document.createElement("div"); hd.style.color = "var(--text-dim)"; hd.textContent = (o.xTip || o.xFmt || (v => v))(xs0); tip.appendChild(hd);
      for (const s of named) {
        const sx = s.x || o.x, j = bsearch(sx, xs0);
        const row = document.createElement("div"); row.className = "r";
        const k = document.createElement("span"); k.className = "k"; k.style.background = s.color; row.appendChild(k);
        const b = document.createElement("b");
        b.textContent = s.lo ? `${(o.yTip || o.yFmt || (v => +v.toPrecision(4)))(s.lo[j])} … ${(o.yTip || o.yFmt || (v => +v.toPrecision(4)))(s.hi[j])}` : (s.y[j] == null ? "—" : (o.yTip || o.yFmt || (v => +v.toPrecision(4)))(s.y[j]));
        row.appendChild(b);
        const n = document.createElement("span"); n.style.color = "var(--text-secondary)"; n.textContent = s.name; row.appendChild(n);
        tip.appendChild(row);
      }
      tip.style.display = "block";
      const hr = host.getBoundingClientRect();
      let left = ev.clientX - hr.left + 14; if (left + 200 > hr.width) left = ev.clientX - hr.left - 200;
      tip.style.left = left + "px"; tip.style.top = (ev.clientY - hr.top - 10) + "px";
    }
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerleave", () => { tip.style.display = "none"; cross.setAttribute("opacity", 0); });
    return svg;
  }
  function legend(host, items) {
    host.innerHTML = "";
    for (const it of items) {
      const s = document.createElement("span");
      const k = document.createElement("i");
      k.className = it.kind === "dot" ? "dt" : it.kind === "area" ? "ar" : "ln";
      k.style.background = it.color; if (it.kind === "area") k.style.opacity = 0.45;
      if (it.dash) k.style.background = `repeating-linear-gradient(90deg,${it.color} 0 4px,transparent 4px 7px)`;
      s.appendChild(k); s.appendChild(document.createTextNode(it.label)); host.appendChild(s);
    }
  }
  window.KC = { line, legend, svgEl: el };
})();
