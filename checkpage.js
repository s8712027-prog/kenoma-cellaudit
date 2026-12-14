/* Page logic for check.html: read the file locally, run DataCheck, explain each number in plain words. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  let LANG = localStorage.getItem("kc_lang") || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en");
  let LAST = null;

  // Numbers published in our own documents for the public LG HG2 file 549 (pulse test, 25 degC).
  const PUBLISHED_549 = {
    "resolution.step_mV": 0.16, "resolution.sigma_q_mV": 0.046, "noise.robust_sd_mV": 0,
    "sync.steps": 190, "sync.first_mOhm": 17.61, "sync.second_mOhm": 1.26, "sync.share_in_step_sample": 0.941,
    "charge.net_span_Ah": 2.7771
  };

  const S = {
    en: {
      back: "← Main demo", eyebrow: "Data check · runs in your browser",
      h: "Check your own test file",
      lede: "Drop a cycler export (CSV with time, voltage, current, optional temperature). Everything is computed on this page; the file is not uploaded anywhere. This page only runs generic measurement checks. The mechanism audit itself (which mechanisms your data supports, which test to run next) is not done in the browser.",
      drop: "Drop a CSV file here, or click to choose", cap: "Rated capacity (optional)",
      cap_note: "Read from the file header when present; used for state-of-charge span and low-rate content.",
      reading: "Reading the file locally…", done: "Done — computed on this device in ",
      err: "Could not read this file: ",
      verify_h: "Check our published numbers yourself",
      verify_p: "Our real-cell work uses the public LG 18650HG2 data by Kollmeyer, Naguib and Skells (Mendeley Data, doi:10.17632/b5mj79w5w9.2, CC BY 4.0). Download file 549_HPPC.csv from the 25 degC folder and drop it here: the page puts the numbers it computes next to the numbers we published.",
      lim_h: "What this check does not tell you",
      lims: ["It does not say which battery mechanisms your data supports, or which test to run next — that is the audit, which is not run in the browser.",
             "The finest accuracy claim your data can support depends on the cell and temperature; we will add it after our multi-temperature real-cell calibration.",
             "Real-cell validation so far: one cell type (LG 18650HG2). Results for other cells carry that limit."],
      sec: {
        sampling: "Sampling", resolution: "Voltage resolution", noise: "Noise at rest", sync: "Voltage–current timing",
        content_h: "What the file contains (hours)", charge: "Charge moved", temperature: "Temperature", published: "Against our published numbers"
      },
      lab: {
        rows: "rows", duration_h: "duration (h)", dt_median_s: "median interval (s)", dt_p95_s: "95th-percentile interval (s)",
        share_le_0p15s: "intervals ≤ 0.15 s", share_le_1p5s: "intervals ≤ 1.5 s",
        determinable: "can be determined", step_mV: "smallest voltage change (mV)", sigma_q_mV: "equivalent measurement error (mV)", near_step_median_mV: "typical small change (mV)",
        rest_samples: "rest samples used", robust_sd_mV: "robust noise (mV)",
        steps: "current steps > 1 A", first_mOhm: "apparent resistance at the step sample (mΩ)", second_mOhm: "…one sample later (mΩ)",
        share_in_step_sample: "share of the jump in the step sample",
        rest: "rest", constant_current: "constant current", pulse: "pulses (1–60 s, ≥ 1 A)", dynamic: "dynamic (drive-cycle-like)",
        constant_current_low_rate: "low-rate constant current (≤ C/10)", max_abs_current_A: "largest |current| (A)",
        discharged_Ah: "discharged (Ah)", charged_Ah: "charged (Ah)", net_span_Ah: "net span (Ah)", soc_span: "state-of-charge span",
        min_C: "min (°C)", max_C: "max (°C)", span_K: "span (K)"
      },
      say: {
        fast: "0.1-second-class sampling: the first seconds after a current step are visible.",
        mid: "About 1-second sampling: processes faster than a second are not visible.",
        slow: "Coarse sampling: short pulses and fast relaxations cannot be resolved.",
        resfine: "The instrument is not the limit: battery models typically miss by millivolts, far above this.",
        rescoarse: "The voltage resolution is coarse; accuracy claims below a few times this value are not supportable.",
        resna: "Too few small voltage changes (sparse sampling): the resolution cannot be read from this file.",
        same: "Voltage and current are logged at the same instant: the sample at a current step already shows the voltage of the new current. Analyses that treat that sample as part of the previous step will be biased.",
        late: "The voltage follows the current one sample later.",
        mixed: "The step sample carries part of the jump: check the logging timing before fine analysis.",
        nosteps: "No large current steps at short intervals: timing cannot be checked from this file.",
        tbig: "Temperature moves more than 5 K: analyses should follow the measured temperature.",
        tsmall: "Temperature stays within 5 K.",
        need: "To tell battery mechanisms apart, a test set usually needs:",
        n_pulse: "pulses with rests between them", n_low: "low-rate discharge or long rests (open-circuit voltage)",
        n_cc: "constant current at a higher rate", n_dyn: "dynamic load (drive cycles)",
        need_note: "One file rarely has all of them; a test campaign is usually several files.",
        pub_match: "matches", pub_off: "differs"
      }
    },
    zh: {
      back: "← 回主展示", eyebrow: "資料體檢・在你的瀏覽器裡計算",
      h: "用你自己的測試檔試試看",
      lede: "放入充放電機匯出的檔（CSV，含時間、電壓、電流，可選溫度）。所有計算都在這個頁面裡完成，檔案不會上傳到任何地方。這裡只做一般的量測檢查；機制稽核本身（你的資料支持哪些機制、下一個該跑什麼測試）不在瀏覽器裡做。",
      drop: "把 CSV 檔拖到這裡，或點一下選檔", cap: "額定容量（可不填）",
      cap_note: "檔頭有的話會自動讀；用來算 SOC 範圍與低倍率測試的時間。",
      reading: "正在本機讀檔…", done: "完成：在這台裝置上算完，用時 ",
      err: "讀不了這個檔：",
      verify_h: "自己核對我們發表的數字",
      verify_p: "我們的真實電芯分析用的是 Kollmeyer、Naguib、Skells 公開的 LG 18650HG2 資料（Mendeley Data，doi:10.17632/b5mj79w5w9.2，CC BY 4.0）。下載 25degC 資料夾裡的 549_HPPC.csv 放進來，頁面會把它算出的數字和我們發表的數字並排。",
      lim_h: "這個檢查不能告訴你的事",
      lims: ["它不會告訴你資料支持哪些電池機制、下一個該跑什麼測試——那是稽核本身，不在瀏覽器裡做。",
             "你的資料最細能支撐到多準的宣稱，取決於電芯與溫度；我們完成多溫度的真實電芯校準後再加上。",
             "目前的真實電芯驗證只有一種電芯（LG 18650HG2），對其他電芯的結果都帶著這個限制。"],
      sec: {
        sampling: "取樣", resolution: "電壓解析度", noise: "靜置時的雜訊", sync: "電壓與電流的記錄時刻",
        content_h: "檔案裡有什麼（小時）", charge: "電量", temperature: "溫度", published: "和我們發表的數字對照"
      },
      lab: {
        rows: "筆數", duration_h: "總時長（h）", dt_median_s: "取樣間隔中位數（s）", dt_p95_s: "取樣間隔 95 百分位（s）",
        share_le_0p15s: "間隔 ≤ 0.15 s 的比例", share_le_1p5s: "間隔 ≤ 1.5 s 的比例",
        determinable: "能否判定", step_mV: "最小電壓變化（mV）", sigma_q_mV: "等效量測誤差（mV）", near_step_median_mV: "常見的小變化（mV）",
        rest_samples: "用到的靜置樣本", robust_sd_mV: "穩健雜訊（mV）",
        steps: "大於 1 A 的換電流", first_mOhm: "換電流那一筆的視電阻（mΩ）", second_mOhm: "下一筆（mΩ）",
        share_in_step_sample: "跳變落在換電流那一筆的比例",
        rest: "靜置", constant_current: "定電流", pulse: "脈衝（1–60 s、≥ 1 A）", dynamic: "動態（類行駛循環）",
        constant_current_low_rate: "低倍率定電流（≤ C/10）", max_abs_current_A: "最大電流絕對值（A）",
        discharged_Ah: "放電（Ah）", charged_Ah: "充電（Ah）", net_span_Ah: "淨變化範圍（Ah）", soc_span: "SOC 範圍",
        min_C: "最低（°C）", max_C: "最高（°C）", span_K: "變化量（K）"
      },
      say: {
        fast: "0.1 秒級取樣：看得到換電流後最初幾秒的變化。",
        mid: "約 1 秒取樣：比一秒快的過程看不到。",
        slow: "取樣很粗：短脈衝和快速的弛豫都分辨不出來。",
        resfine: "儀器不是限制：電池模型的誤差一般在毫伏級，遠大於這個值。",
        rescoarse: "電壓解析度偏粗；比這個值的幾倍還細的精度宣稱都撐不住。",
        resna: "小幅電壓變化太少（取樣太稀）：無法從這個檔判定電壓解析度。",
        same: "電壓與電流在同一刻記錄：換電流那一筆已經是新電流下的電壓。分析時若把這一筆算成前一段，結果會偏。",
        late: "電壓比電流晚一筆才反應。",
        mixed: "換電流那一筆只帶了部分跳變：做精細分析前要先確認記錄時刻。",
        nosteps: "沒有短間隔的大換電流：這個檔無法檢查記錄時刻。",
        tbig: "溫度變化超過 5 K：分析要跟著量到的溫度走。",
        tsmall: "溫度變化在 5 K 以內。",
        need: "要分辨電池機制，一組測試通常需要：",
        n_pulse: "脈衝，中間有靜置", n_low: "低倍率放電或長時間靜置（開路電壓）",
        n_cc: "較高倍率的定電流", n_dyn: "動態負載（行駛循環）",
        need_note: "一個檔很少全部都有；一組測試通常是好幾個檔。",
        pub_match: "一致", pub_off: "不同"
      }
    }
  };
  const L = () => S[LANG];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  function flat(o, p, out) {
    out = out || {};
    for (const k in o) { if (o[k] && typeof o[k] === "object") flat(o[k], p + k + ".", out); else out[p + k] = o[k]; }
    return out;
  }

  function table(rows) {
    const t = el("table", "ctab");
    const show = b => b === null || b === undefined ? "—" : b === true ? (LANG === "zh" ? "是" : "yes") : b === false ? (LANG === "zh" ? "否" : "no") : String(b);
    for (const [a, b] of rows) { const tr = el("tr"); tr.appendChild(el("td", "", a)); tr.appendChild(el("td", "dc-v", show(b))); t.appendChild(tr); }
    return t;
  }

  function panel(title, obj, says) {
    const p = el("div", "panel");
    p.appendChild(el("h3", "", title));
    p.appendChild(table(Object.keys(obj).map(k => [L().lab[k] || k, obj[k]])));
    for (const s of says) p.appendChild(el("p", "dc-say", s));
    return p;
  }

  function render() {
    const out = $("out"); out.innerHTML = "";
    if (!LAST) return;
    const r = LAST.res, s = L().say, sec = L().sec, grid = el("div", "dc-grid");
    const sm = r.sampling;
    grid.appendChild(panel(sec.sampling, sm, [sm.share_le_0p15s > 0.5 ? s.fast : sm.share_le_1p5s > 0.5 ? s.mid : s.slow]));
    grid.appendChild(panel(sec.resolution, r.resolution, [!r.resolution.determinable ? s.resna : r.resolution.sigma_q_mV < 0.5 ? s.resfine : s.rescoarse]));
    grid.appendChild(panel(sec.noise, r.noise, []));
    const sy = r.sync;
    grid.appendChild(panel(sec.sync, sy, [!sy.steps ? s.nosteps : sy.share_in_step_sample > 0.8 ? s.same : sy.share_in_step_sample < 0.2 ? s.late : s.mixed]));
    const c = r.content_h;
    const need = [[c.pulse > 0, s.n_pulse], [c.constant_current_low_rate > 0 || c.rest > 1, s.n_low],
                  [c.constant_current > 0, s.n_cc], [c.dynamic > 0.05, s.n_dyn]];
    const cp = panel(sec.content_h, c, [s.need]);
    const ul = el("ul", "notes");
    for (const [ok, txt] of need) ul.appendChild(el("li", ok ? "dc-ok" : "dc-miss", (ok ? "✓ " : "· ") + txt));
    cp.appendChild(ul); cp.appendChild(el("p", "note", s.need_note));
    grid.appendChild(cp);
    grid.appendChild(panel(sec.charge, r.charge, []));
    if (r.temperature) grid.appendChild(panel(sec.temperature, r.temperature, [r.temperature.span_K > 5 ? s.tbig : s.tsmall]));
    if (LAST.is549) {
      const f = flat(r, ""), p = el("div", "panel");
      p.appendChild(el("h3", "", sec.published));
      const t = el("table", "ctab");
      const hd = el("tr"); for (const x of ["", LANG === "zh" ? "我們發表的" : "published", LANG === "zh" ? "這裡算的" : "computed here", ""]) hd.appendChild(el("th", "", x)); t.appendChild(hd);
      for (const k in PUBLISHED_549) {
        const a = PUBLISHED_549[k], b = f[k], dec = (String(a).split(".")[1] || "").length, tol = 0.5 * Math.pow(10, -dec) + 1e-12;  // as published
        const tr = el("tr");
        tr.appendChild(el("td", "", L().lab[k.split(".")[1]] || k));
        tr.appendChild(el("td", "dc-v", String(a))); tr.appendChild(el("td", "dc-v", String(b)));
        tr.appendChild(el("td", Math.abs(a - b) <= tol ? "dc-ok" : "dc-miss", Math.abs(a - b) <= tol ? s.pub_match : s.pub_off));
        t.appendChild(tr);
      }
      p.appendChild(t); grid.appendChild(p);
    }
    out.appendChild(grid);
  }

  function run(file) {
    $("dcStatus").textContent = L().reading;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const t0 = performance.now();
        const d = DataCheck.parse(rd.result);
        let cap = parseFloat($("cap").value);
        if (!(cap > 0) && d.meta["Nominal Capacity"]) { cap = parseFloat(d.meta["Nominal Capacity"]); if (cap > 0) $("cap").value = cap; }
        const res = DataCheck.check(d, cap > 0 ? cap : null);
        LAST = { res, is549: String(d.meta["Measurement ID"] || "") === "549" && /HPPC/i.test(d.meta["Test section"] || "") && /HG2/.test(d.meta["Battery Name"] || "") };
        $("dcStatus").textContent = L().done + ((performance.now() - t0) / 1000).toFixed(1) + " s · " + file.name;
        render();
      } catch (e) { $("dcStatus").textContent = L().err + e.message; LAST = null; render(); }
    };
    rd.readAsText(file);
  }

  function applyLang() {
    document.documentElement.lang = LANG === "zh" ? "zh-Hant" : "en";
    document.querySelectorAll("[data-t]").forEach(e => { e.textContent = L()[e.getAttribute("data-t")]; });
    $("lang").textContent = LANG === "zh" ? "EN" : "中文";
    const ul = $("lims"); ul.innerHTML = ""; for (const x of L().lims) ul.appendChild(el("li", "", x));
    render();
  }

  $("lang").onclick = () => { LANG = LANG === "zh" ? "en" : "zh"; localStorage.setItem("kc_lang", LANG); applyLang(); };
  $("file").onchange = e => { if (e.target.files[0]) run(e.target.files[0]); };
  const drop = $("drop");
  drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); if (e.dataTransfer.files[0]) run(e.dataTransfer.files[0]); };
  window.__dcRun = run;          // test hook
  applyLang();
})();
