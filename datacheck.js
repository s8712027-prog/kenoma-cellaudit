/* Kenoma CellAudit - public data check (runs in the visitor's browser; the file never leaves the device).
   Generic measurement checks only.  Same definitions as the reference implementation used for the
   published numbers; checked number by number against it.
   Works in the browser (window.DataCheck) and in node (module.exports). */
(function (root) {
  "use strict";

  function secs(s) {
    s = s.trim();
    if (s.indexOf(":") >= 0) {
      var p = s.split(":");
      return parseFloat(p[0]) * 3600 + parseFloat(p[1]) * 60 + parseFloat(p[2]);
    }
    return Number(s);
  }

  function findCol(low, names) {
    var j, n;
    for (n = 0; n < names.length; n++) for (j = 0; j < low.length; j++) if (low[j] === names[n]) return j;
    for (n = 0; n < names.length; n++) for (j = 0; j < low.length; j++) if (low[j].indexOf(names[n]) >= 0) return j;
    return null;
  }

  function parse(text) {
    var lines = text.split(/\r?\n/), hi = -1, k;
    for (k = 0; k < lines.length; k++) {
      var lw = lines[k].toLowerCase();
      if (lw.indexOf("voltage") >= 0 && lw.indexOf("current") >= 0 && lw.indexOf("time") >= 0) { hi = k; break; }
    }
    if (hi < 0) throw new Error("no header row with time, voltage and current");
    var head = lines[hi].split(",").map(function (h) { return h.trim(); });
    var low = head.map(function (h) { return h.toLowerCase(); });
    var jt = findCol(low, ["prog time", "time_s", "time (s)", "test_time", "time"]);
    var jv = findCol(low, ["voltage"]), ji = findCol(low, ["current"]);
    var jT = findCol(low, ["temperature", "temp"]);
    var t = [], v = [], i = [], T = [];
    var need = Math.max(jt, jv, ji);
    for (k = hi + 1; k < lines.length; k++) {
      var f = lines[k].split(",");
      if (f.length <= need) continue;
      var tt = secs(f[jt]), vv = Number(f[jv]), ii = Number(f[ji]);
      if (f[jv].trim() === "" || f[ji].trim() === "" || !isFinite(tt) || !isFinite(vv) || !isFinite(ii)) continue;
      var TT = (jT !== null && f[jT] !== undefined && f[jT].trim() !== "") ? Number(f[jT]) : NaN;
      t.push(tt); v.push(vv); i.push(ii); T.push(TT);
    }
    var meta = {};
    for (k = 0; k < hi; k++) {
      var g = lines[k].split(",").map(function (x) { return x.trim(); });
      if (g.length >= 2 && g[0]) meta[g[0]] = g[1];
    }
    return { t: t, v: v, i: i, T: T, meta: meta, columns: { time: head[jt], voltage: head[jv], current: head[ji], temperature: jT === null ? null : head[jT] } };
  }

  function sorted(a) { return Float64Array.from(a).sort(); }
  function median(a) { var s = sorted(a), n = s.length; return n % 2 ? s[(n - 1) / 2] : 0.5 * (s[n / 2 - 1] + s[n / 2]); }
  function percentile(a, p) {             // numpy default (linear)
    var s = sorted(a), x = (s.length - 1) * p / 100, lo = Math.floor(x), hi = Math.ceil(x);
    return s[lo] + (s[hi] - s[lo]) * (x - lo);
  }
  function mean(a) { var s = 0; for (var k = 0; k < a.length; k++) s += a[k]; return s / a.length; }
  function r(x, d) { var m = Math.pow(10, d); return Math.round(x * m) / m; }
  function runs(mask) {
    var out = [], a = -1;
    for (var k = 0; k <= mask.length; k++) {
      var on = k < mask.length && mask[k];
      if (on && a < 0) a = k;
      if (!on && a >= 0) { out.push([a, k]); a = -1; }
    }
    return out;
  }
  function searchsorted(t, a, b, x) {    // first index in [a,b) with t >= x (left)
    var lo = a, hi = b;
    while (lo < hi) { var m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; }
    return lo - a;
  }

  function check(d, capAh) {
    var t = d.t, v = d.v, i = d.i, T = d.T, n = t.length, k, out = {};
    var dt = new Float64Array(n - 1);
    for (k = 0; k < n - 1; k++) dt[k] = t[k + 1] - t[k];
    var c15 = 0, c150 = 0;
    for (k = 0; k < n - 1; k++) { if (dt[k] <= 0.15) c15++; if (dt[k] <= 1.5) c150++; }
    out.sampling = { rows: n, duration_h: r((t[n - 1] - t[0]) / 3600, 4), dt_median_s: r(median(dt), 4),
      dt_p95_s: r(percentile(dt, 95), 4), share_le_0p15s: r(c15 / (n - 1), 4), share_le_1p5s: r(c150 / (n - 1), 4) };

    var nz = [];
    for (k = 0; k < n - 1; k++) { var dv = Math.abs(v[k + 1] - v[k]); if (dv > 1e-9) nz.push(dv); }
    var q0 = Infinity; for (k = 0; k < nz.length; k++) if (nz[k] < q0) q0 = nz[k];
    var near = nz.filter(function (x) { return x <= 1.5 * q0; });
    var ok = near.length >= 50 || (n - 1 - nz.length) >= 0.05 * (n - 1);
    out.resolution = { step_mV: ok ? r(q0 * 1e3, 4) : null, sigma_q_mV: ok ? r(q0 / Math.sqrt(12) * 1e3, 4) : null,
      near_step_median_mV: ok ? r(median(near) * 1e3, 4) : null, determinable: ok };

    var rest = new Array(n);
    for (k = 0; k < n; k++) rest[k] = Math.abs(i[k]) < 0.02;
    var d2 = [];
    runs(rest).forEach(function (ab) {
      var a = ab[0], b = ab[1];
      if (t[b - 1] - t[a] < 60) return;
      var k0 = a + searchsorted(t, a, b, t[a] + 30.0);
      if (b - k0 > 3) for (var q = k0; q + 2 < b; q++) d2.push(v[q + 2] - 2 * v[q + 1] + v[q]);
    });
    if (d2.length) {
      var md = median(d2), dev = d2.map(function (x) { return Math.abs(x - md); });
      out.noise = { rest_samples: d2.length, robust_sd_mV: r(1.4826 * median(dev) * 1e3, 4) };
    } else out.noise = { rest_samples: 0, robust_sd_mV: null };

    var first = [], second = [], share = [];
    for (k = 2; k < n - 3; k++) {
      var dI = i[k] - i[k - 1];
      if (Math.abs(dI) > 1.0 && (t[k] - t[k - 1]) <= 0.5) {
        var f1 = (v[k] - v[k - 1]) / dI, f2 = (v[k + 1] - v[k]) / dI;
        first.push(f1); second.push(f2); share.push(f1 / (f1 + f2));
      }
    }
    out.sync = first.length ? { steps: first.length, first_mOhm: r(median(first) * 1e3, 2), second_mOhm: r(median(second) * 1e3, 2),
      share_in_step_sample: r(median(share), 3) } : { steps: 0 };

    var hold = new Float64Array(n);
    for (k = 0; k < n - 1; k++) hold[k] = dt[k];
    var cls = new Array(n);
    for (k = 0; k < n; k++) cls[k] = rest[k] ? "rest" : "dynamic";
    var flat = new Array(n);
    for (k = 0; k < n; k++) flat[k] = (k < n - 1 ? Math.abs(i[k + 1] - i[k]) < 0.02 : false) && !rest[k];
    runs(flat).forEach(function (ab) {
      var a = ab[0], b = ab[1];
      if (t[Math.min(b, n - 1)] - t[a] >= 60) for (var q = a; q < Math.min(b + 1, n); q++) cls[q] = "constant_current";
    });
    var big = new Array(n);
    for (k = 0; k < n; k++) big[k] = Math.abs(i[k]) >= 1.0 && cls[k] !== "constant_current";
    runs(big).forEach(function (ab) {
      var a = ab[0], b = ab[1], dur = t[Math.min(b, n - 1)] - t[a];
      if (dur >= 1.0 && dur < 60.0) for (var q = a; q < b; q++) cls[q] = "pulse";
    });
    var acc = { rest: 0, constant_current: 0, pulse: 0, dynamic: 0 }, imax = 0;
    for (k = 0; k < n; k++) { acc[cls[k]] += hold[k]; if (Math.abs(i[k]) > imax) imax = Math.abs(i[k]); }
    out.content_h = { rest: r(acc.rest / 3600, 4), constant_current: r(acc.constant_current / 3600, 4), pulse: r(acc.pulse / 3600, 4),
      dynamic: r(acc.dynamic / 3600, 4), max_abs_current_A: r(imax, 3) };
    if (capAh) {
      var lowh = 0;
      for (k = 0; k < n; k++) if (cls[k] === "constant_current" && Math.abs(i[k]) <= 0.1 * capAh) lowh += hold[k];
      out.content_h.constant_current_low_rate = r(lowh / 3600, 4);
    }

    var dis = 0, chg = 0, q = 0, qmax = -Infinity, qmin = Infinity;
    for (k = 0; k < n; k++) {
      if (i[k] < 0) dis += -i[k] * hold[k]; else chg += i[k] * hold[k];
      q += -i[k] * hold[k] / 3600;
      if (q > qmax) qmax = q; if (q < qmin) qmin = q;
    }
    out.charge = { discharged_Ah: r(dis / 3600, 4), charged_Ah: r(chg / 3600, 4), net_span_Ah: r(qmax - Math.min(0, qmin), 4) };
    if (capAh) out.charge.soc_span = r(out.charge.net_span_Ah / capAh, 4);

    var Tmin = Infinity, Tmax = -Infinity, any = false;
    for (k = 0; k < n; k++) if (isFinite(T[k])) { any = true; if (T[k] < Tmin) Tmin = T[k]; if (T[k] > Tmax) Tmax = T[k]; }
    if (any) out.temperature = { min_C: r(Tmin, 3), max_C: r(Tmax, 3), span_K: r(Tmax - Tmin, 3) };
    return out;
  }

  var api = { parse: parse, check: check };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DataCheck = api;
})(typeof window !== "undefined" ? window : this);
