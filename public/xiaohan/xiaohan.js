(function () {
  const STORAGE_KEY = "xumu_xiaohan_draft_2026_v1";
  const NINE_NAMES = ["一九", "二九", "三九", "四九", "五九", "六九", "七九", "八九", "九九"];
  const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
  const SOLSTICE_DAY_UTC = Date.UTC(2026, 11, 22); // 2026-12-22

  const CLUSTERS = [
    { x: 145, y: 325, rot: -18 },
    { x: 235, y: 215, rot: -6 },
    { x: 295, y: 340, rot: 12 },
    { x: 395, y: 235, rot: -10 },
    { x: 455, y: 120, rot: 8 },
    { x: 535, y: 280, rot: 14 },
    { x: 625, y: 165, rot: -8 },
    { x: 705, y: 265, rot: 10 },
    { x: 785, y: 130, rot: -14 },
  ];

  const WEATHER_KEYS = ["cloudy", "sunny", "windy", "rainy", "snowy"];
  const WEATHER_COLORS = {
    cloudy: "#7c8bb8",
    sunny: "#fed982",
    windy: "#94f0f1",
    rainy: "#9ab6f7",
    snowy: "#e8f4ff",
  };

  const starField = document.getElementById("starField");
  const themeToggle = document.getElementById("themeToggle");
  const themeLabel = document.getElementById("themeLabel");
  const solsticeStatus = document.getElementById("solsticeStatus");
  const draftBadge = document.getElementById("draftBadge");
  const paintedCountEl = document.getElementById("paintedCount");
  const progressTitleEl = document.getElementById("progressTitle");
  const progressFillEl = document.getElementById("progressFill");
  const apricotBanner = document.getElementById("apricotBanner");
  const previewAllBtn = document.getElementById("previewAllBtn");
  const resetDraftBtn = document.getElementById("resetDraftBtn");
  const plumSvg = document.getElementById("plumSvg");
  const selectedDayChip = document.getElementById("selectedDayChip");
  const inspectorDate = document.getElementById("inspectorDate");
  const inspectorNine = document.getElementById("inspectorNine");
  const inspectorSub = document.getElementById("inspectorSub");
  const toggleDyeBtn = document.getElementById("toggleDyeBtn");
  const weatherDialSvg = document.getElementById("weatherDialSvg");
  const weatherChips = document.getElementById("weatherChips");
  const dayNoteInput = document.getElementById("dayNoteInput");
  const weatherMatrix = document.getElementById("weatherMatrix");

  // Build stars & theme toggle matching main page
  function buildStars() {
    if (!starField) return;
    const positions = [
      [10, 14, 12, 0], [25, 30, 9, 1.2], [77, 13, 14, 0.5],
      [89, 34, 10, 2.0], [15, 74, 11, 1.7], [65, 79, 13, 0.8],
      [91, 83, 9, 2.4], [48, 8, 10, 1.9],
    ];
    positions.forEach(([x, y, size, delay]) => {
      const span = document.createElement("span");
      span.className = "bg-star";
      span.textContent = "✦";
      span.style.left = x + "%";
      span.style.top = y + "%";
      span.style.fontSize = size + "px";
      span.style.animationDelay = delay + "s";
      starField.appendChild(span);
    });
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (themeLabel) themeLabel.textContent = theme === "paper" ? "晨光软垫" : "暮色窗台";
    try { localStorage.setItem("xumu_theme", theme); } catch (_) {}
  }

  if (themeToggle) {
    try {
      const saved = localStorage.getItem("xumu_theme");
      if (saved === "paper" || saved === "twilight") setTheme(saved);
    } catch (_) {}
    themeToggle.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "twilight";
      setTheme(cur === "twilight" ? "paper" : "twilight");
    });
  }

  // Date utilities for 81 days starting 2026-12-22
  function dayMeta(index) {
    const nineIdx = Math.floor(index / 9);
    const dayInNine = (index % 9) + 1;
    const d = new Date(SOLSTICE_DAY_UTC + index * 86400 * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const wk = WEEKDAYS[d.getUTCDay()];
    return {
      index,
      nineIdx,
      nineName: NINE_NAMES[nineIdx],
      dayInNine,
      iso: `${yyyy}-${mm}-${dd}`,
      shortDate: `${mm}/${dd}`,
      weekday: `周${wk}`,
    };
  }

  function shanghaiTodayDayOffset() {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = fmt.format(new Date()).split("-");
    const todayUtc = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Math.round((todayUtc - SOLSTICE_DAY_UTC) / 86400000);
  }

  function emptyState() {
    return Array.from({ length: 81 }, () => ({
      dyed: false,
      weather: { cloudy: false, sunny: false, windy: false, rainy: false, snowy: false },
      note: "",
    }));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length !== 81) return emptyState();
      return parsed.map((item) => ({
        dyed: Boolean(item && item.dyed),
        weather: {
          cloudy: Boolean(item && item.weather && item.weather.cloudy),
          sunny: Boolean(item && item.weather && item.weather.sunny),
          windy: Boolean(item && item.weather && item.weather.windy),
          rainy: Boolean(item && item.weather && item.weather.rainy),
          snowy: Boolean(item && item.weather && item.weather.snowy),
        },
        note: typeof (item && item.note) === "string" ? item.note.slice(0, 60) : "",
      }));
    } catch (_) {
      return emptyState();
    }
  }

  let days = loadState();
  let selectedIdx = 0;
  let previewAll = false;

  const todayOffset = shanghaiTodayDayOffset();
  if (todayOffset >= 0 && todayOffset < 81) {
    selectedIdx = todayOffset;
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(days)); } catch (_) {}
  }

  function updateHeaderStatus() {
    if (todayOffset < 0) {
      const left = Math.abs(todayOffset);
      draftBadge.textContent = `草稿试笔中 · 距冬至起笔 ${left} 天`;
      solsticeStatus.textContent = `2026 年冬至为 12 月 22 日 04:50（北京时间），还有 ${left} 天正式入「一九」。现在可以先点几瓣素梅或试试天气小圆圈，等冬至那天咱们再每天一起点一瓣～`;
    } else if (todayOffset < 81) {
      const m = dayMeta(todayOffset);
      draftBadge.textContent = `进行中 · 今日 ${m.nineName}第 ${m.dayInNine} 天`;
      solsticeStatus.textContent = `今天是 ${m.iso}（${m.nineName}第 ${m.dayInNine} 天），第 ${todayOffset + 1} / 81 瓣正等着点染硃磦。`;
    } else {
      draftBadge.textContent = "八十一天出九圆满";
      solsticeStatus.textContent = "2026–2027 九九八十一天已圆满出九，杏花暖回啦。";
    }
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function buildPlumSvg() {
    plumSvg.innerHTML = "";
    const defs = svgEl("defs");

    const dyedGrad = svgEl("radialGradient", { id: "zhubiaoGrad", cx: "50%", cy: "72%", r: "65%" });
    dyedGrad.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#e16eac" }));
    dyedGrad.appendChild(svgEl("stop", { offset: "58%", "stop-color": "#e86f5a" }));
    dyedGrad.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#f7b39b" }));

    const apricotGrad = svgEl("radialGradient", { id: "apricotGrad", cx: "50%", cy: "72%", r: "65%" });
    apricotGrad.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#efb6fc" }));
    apricotGrad.appendChild(svgEl("stop", { offset: "55%", "stop-color": "#f48b94" }));
    apricotGrad.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#ffe2bd" }));

    const rawGrad = svgEl("linearGradient", { id: "rawPetalGrad", x1: "0%", y1: "0%", x2: "0%", y2: "100%" });
    rawGrad.appendChild(svgEl("stop", { offset: "0%", "stop-color": "#f7f4fd", "stop-opacity": "0.86" }));
    rawGrad.appendChild(svgEl("stop", { offset: "100%", "stop-color": "#c0b3f8", "stop-opacity": "0.28" }));

    defs.appendChild(dyedGrad);
    defs.appendChild(apricotGrad);
    defs.appendChild(rawGrad);
    plumSvg.appendChild(defs);

    // Organic ink-wash plum branches connecting all 9 clusters
    const branchGroup = svgEl("g", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" });
    const mainPaths = [
      { d: "M 42 420 C 120 375, 195 315, 295 270 C 405 220, 505 225, 625 182 C 700 155, 760 142, 830 112", w: 7.5 },
      { d: "M 130 355 C 138 338, 142 330, 145 325", w: 4 },
      { d: "M 218 308 C 228 270, 232 242, 235 215", w: 4.5 },
      { d: "M 260 288 C 278 310, 286 325, 295 340", w: 3.8 },
      { d: "M 365 245 C 380 242, 388 238, 395 235", w: 4 },
      { d: "M 420 226 C 436 185, 446 155, 455 120", w: 4.2 },
      { d: "M 500 224 C 516 248, 526 266, 535 280", w: 3.8 },
      { d: "M 600 192 C 612 180, 620 173, 625 165", w: 3.6 },
      { d: "M 665 170 C 685 208, 696 238, 705 265", w: 3.5 },
      { d: "M 758 142 C 770 137, 778 134, 785 130", w: 3.4 },
      // Delicate secondary shoots & tiny unopened buds
      { d: "M 325 256 C 340 205, 348 180, 342 152", w: 2.2 },
      { d: "M 560 206 C 578 145, 574 115, 558 88", w: 2.2 },
      { d: "M 728 152 C 756 178, 778 192, 814 198", w: 2.0 },
    ];
    mainPaths.forEach((p) => {
      branchGroup.appendChild(svgEl("path", {
        d: p.d,
        stroke: "rgba(170, 152, 214, 0.52)",
        "stroke-width": p.w,
      }));
    });
    plumSvg.appendChild(branchGroup);

    // Subtle 4-pointed star buds near twig tips
    [
      [342, 146], [556, 82], [820, 198], [835, 108],
    ].forEach(([sx, sy]) => {
      const star = svgEl("path", {
        d: `M ${sx} ${sy - 7} L ${sx + 2} ${sy - 2} L ${sx + 7} ${sy} L ${sx + 2} ${sy + 2} L ${sx} ${sy + 7} L ${sx - 2} ${sy + 2} L ${sx - 7} ${sy} L ${sx - 2} ${sy - 2} Z`,
        fill: "#efb6fc",
        opacity: "0.7",
      });
      plumSvg.appendChild(star);
    });

    // 9 plum blossom clusters × 9 petals = 81 petals
    CLUSTERS.forEach((cl, cIdx) => {
      const cg = svgEl("g", { transform: `translate(${cl.x}, ${cl.y})` });

      // Soft halo behind cluster
      cg.appendChild(svgEl("circle", {
        cx: 0, cy: 0, r: 44,
        fill: "rgba(192, 179, 248, 0.06)",
        class: "cluster-halo",
        "data-cluster": cIdx,
      }));

      for (let p = 0; p < 9; p++) {
        const idx = cIdx * 9 + p;
        const deg = cl.rot + p * 40;
        const pg = svgEl("g", { transform: `rotate(${deg})` });
        // Plum petal pointing upward from (0, -7) to (0, -39)
        const petalPath = svgEl("path", {
          d: "M 0 -8 C 9 -14, 12 -28, 6 -36 C 2.5 -40, -2.5 -40, -6 -36 C -12 -28, -9 -14, 0 -8 Z",
          class: "plum-petal",
          "data-day-index": idx,
          fill: "url(#rawPetalGrad)",
          stroke: "rgba(192, 179, 248, 0.72)",
          "stroke-width": "1.2",
        });
        const meta = dayMeta(idx);
        const title = svgEl("title");
        title.textContent = `${meta.nineName}第 ${meta.dayInNine} 天（${meta.iso}）`;
        petalPath.appendChild(title);
        petalPath.addEventListener("click", () => {
          selectedIdx = idx;
          if (!previewAll) {
            days[idx].dyed = !days[idx].dyed;
            saveState();
          }
          renderAll();
        });
        pg.appendChild(petalPath);
        cg.appendChild(pg);
      }

      // Golden stamen center
      cg.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 5.5, fill: "#fed982", opacity: "0.9" }));
      for (let s = 0; s < 6; s++) {
        const ang = (s * Math.PI) / 3;
        cg.appendChild(svgEl("line", {
          x1: 0, y1: 0,
          x2: (Math.cos(ang) * 10).toFixed(1),
          y2: (Math.sin(ang) * 10).toFixed(1),
          stroke: "#fed982",
          "stroke-width": "1.1",
          opacity: "0.75",
        }));
      }

      // Cluster badge ("一九" .. "九九")
      const labelBg = svgEl("rect", {
        x: -24, y: 46, width: 48, height: 20, rx: 10,
        fill: "rgba(21, 19, 38, 0.65)",
        stroke: "rgba(192, 179, 248, 0.35)",
        class: "plum-label-pill",
      });
      const labelTxt = svgEl("text", {
        x: 0, y: 60,
        "text-anchor": "middle",
        fill: "#f7f4fd",
        "font-size": "11.5",
        "font-weight": "600",
        class: "plum-label-pill",
      });
      labelTxt.textContent = NINE_NAMES[cIdx];
      [labelBg, labelTxt].forEach((el) => {
        el.addEventListener("click", () => {
          selectedIdx = cIdx * 9;
          renderAll();
        });
        cg.appendChild(el);
      });

      plumSvg.appendChild(cg);
    });
  }

  function renderPlumState() {
    const dyedCount = previewAll ? 81 : days.filter((d) => d.dyed).length;
    const allDone = dyedCount === 81;

    plumSvg.querySelectorAll(".plum-petal").forEach((petal) => {
      const idx = Number(petal.getAttribute("data-day-index"));
      const isDyed = previewAll || days[idx].dyed;
      petal.setAttribute("fill", isDyed ? (allDone ? "url(#apricotGrad)" : "url(#zhubiaoGrad)") : "url(#rawPetalGrad)");
      petal.setAttribute("stroke", isDyed ? "rgba(255, 214, 196, 0.78)" : "rgba(192, 179, 248, 0.72)");
      petal.setAttribute("data-dyed", isDyed ? "1" : "0");
      petal.classList.toggle("is-selected", idx === selectedIdx);
    });

    paintedCountEl.textContent = `${dyedCount} / 81 瓣`;
    progressTitleEl.textContent = previewAll ? "试看全开状态" : "已染素梅";
    progressFillEl.style.width = `${((dyedCount / 81) * 100).toFixed(1)}%`;
    apricotBanner.hidden = !allDone;
    previewAllBtn.textContent = previewAll ? "退回草稿状态" : "试看全开杏花";
  }

  function buildWeatherDial(container, weatherObj, interactive) {
    container.innerHTML = "";
    const cx = 70, cy = 70, r = 60, innerR = 20;

    // 4 directional sectors: top=cloudy, bottom=sunny, left=windy, right=rainy
    const sectors = [
      { key: "cloudy", label: "阴", startDeg: -135, endDeg: -45, lx: 70, ly: 28 },
      { key: "rainy",  label: "雨", startDeg: -45,  endDeg: 45,  lx: 112, ly: 74 },
      { key: "sunny",  label: "晴", startDeg: 45,   endDeg: 135, lx: 70, ly: 118 },
      { key: "windy",  label: "风", startDeg: 135,  endDeg: 225, lx: 28, ly: 74 },
    ];

    function pt(deg, rad) {
      const a = (deg * Math.PI) / 180;
      return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
    }

    sectors.forEach((sec) => {
      const [x1, y1] = pt(sec.startDeg, r);
      const [x2, y2] = pt(sec.endDeg, r);
      const [ix2, iy2] = pt(sec.endDeg, innerR);
      const [ix1, iy1] = pt(sec.startDeg, innerR);
      const d = [
        `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
        `A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        `L ${ix2.toFixed(1)} ${iy2.toFixed(1)}`,
        `A ${innerR} ${innerR} 0 0 0 ${ix1.toFixed(1)} ${iy1.toFixed(1)}`,
        "Z",
      ].join(" ");
      const on = Boolean(weatherObj[sec.key]);
      const path = svgEl("path", {
        d,
        fill: on ? WEATHER_COLORS[sec.key] : "rgba(192, 179, 248, 0.12)",
        "fill-opacity": on ? "0.78" : "1",
        stroke: "rgba(192, 179, 248, 0.45)",
        "stroke-width": "1.2",
        class: interactive ? "dial-zone" : "",
      });
      if (interactive) {
        path.addEventListener("click", () => toggleWeather(sec.key));
      }
      container.appendChild(path);

      if (interactive) {
        const txt = svgEl("text", {
          x: sec.lx, y: sec.ly,
          "text-anchor": "middle",
          "font-size": "12",
          "font-weight": "600",
          class: on ? "dial-label is-on" : "dial-label",
        });
        txt.textContent = sec.label;
        container.appendChild(txt);
      }
    });

    // Center snowy circle
    const snowOn = Boolean(weatherObj.snowy);
    const center = svgEl("circle", {
      cx, cy, r: innerR,
      fill: snowOn ? WEATHER_COLORS.snowy : "rgba(192, 179, 248, 0.14)",
      stroke: "rgba(192, 179, 248, 0.55)",
      "stroke-width": "1.3",
      class: interactive ? "dial-zone" : "",
    });
    if (interactive) {
      center.addEventListener("click", () => toggleWeather("snowy"));
    }
    container.appendChild(center);

    if (interactive) {
      const snowTxt = svgEl("text", {
        x: cx, y: cy + 4,
        "text-anchor": "middle",
        "font-size": "12",
        "font-weight": "600",
        class: snowOn ? "dial-label is-on" : "dial-label",
      });
      snowTxt.textContent = "雪";
      container.appendChild(snowTxt);
    }
  }

  function buildMiniCircleSvg(dayObj) {
    const svg = svgEl("svg", { viewBox: "0 0 140 140", width: "26", height: "26" });
    buildWeatherDial(svg, dayObj.weather, false);
    if (dayObj.dyed || previewAll) {
      svg.appendChild(svgEl("circle", {
        cx: 70, cy: 70, r: 65,
        fill: "none",
        stroke: "#e86f5a",
        "stroke-width": "6",
      }));
    }
    return svg;
  }

  function toggleWeather(key) {
    days[selectedIdx].weather[key] = !days[selectedIdx].weather[key];
    saveState();
    renderAll();
  }

  function renderInspector() {
    const meta = dayMeta(selectedIdx);
    const state = days[selectedIdx];
    selectedDayChip.textContent = `${meta.nineName} · 第 ${meta.dayInNine} 天`;
    inspectorDate.textContent = `${meta.iso} ${meta.weekday}`;
    inspectorNine.textContent = `${meta.nineName} · 第 ${meta.dayInNine} 天`;
    inspectorSub.textContent = `总第 ${selectedIdx + 1} / 81 天${selectedIdx === 0 ? " · 2026 年冬至" : selectedIdx === 80 ? " · 出九暖回" : ""}`;
    toggleDyeBtn.textContent = state.dyed ? "擦回素瓣" : "染上硃磦 ✦";

    buildWeatherDial(weatherDialSvg, state.weather, true);

    weatherChips.querySelectorAll(".w-chip").forEach((btn) => {
      const k = btn.getAttribute("data-weather");
      btn.classList.toggle("is-on", Boolean(state.weather[k]));
    });

    if (document.activeElement !== dayNoteInput) {
      dayNoteInput.value = state.note || "";
    }
  }

  function renderMatrix() {
    weatherMatrix.innerHTML = "";
    for (let r = 0; r < 9; r++) {
      const row = document.createElement("div");
      row.className = "matrix-row";
      const label = document.createElement("span");
      label.className = "matrix-nine-label";
      label.textContent = NINE_NAMES[r];
      row.appendChild(label);

      for (let c = 0; c < 9; c++) {
        const idx = r * 9 + c;
        const meta = dayMeta(idx);
        const dayObj = days[idx];
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "matrix-cell";
        if (idx === selectedIdx) cell.classList.add("is-selected");
        if (dayObj.dyed || previewAll) cell.classList.add("is-dyed");
        cell.title = `${meta.nineName}第 ${meta.dayInNine} 天 (${meta.iso})${dayObj.note ? " · " + dayObj.note : ""}`;
        cell.appendChild(buildMiniCircleSvg(dayObj));
        const span = document.createElement("span");
        span.className = "matrix-cell-date";
        span.textContent = meta.shortDate;
        cell.appendChild(span);
        cell.addEventListener("click", () => {
          selectedIdx = idx;
          renderAll();
        });
        row.appendChild(cell);
      }
      weatherMatrix.appendChild(row);
    }
  }

  function renderAll() {
    renderPlumState();
    renderInspector();
    renderMatrix();
  }

  // Event wiring
  toggleDyeBtn.addEventListener("click", () => {
    if (previewAll) previewAll = false;
    days[selectedIdx].dyed = !days[selectedIdx].dyed;
    saveState();
    renderAll();
  });

  weatherChips.querySelectorAll(".w-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleWeather(btn.getAttribute("data-weather"));
    });
  });

  dayNoteInput.addEventListener("input", () => {
    days[selectedIdx].note = dayNoteInput.value.slice(0, 60);
    saveState();
    renderMatrix();
  });

  document.querySelectorAll(".q-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      days[selectedIdx].note = btn.textContent.trim();
      dayNoteInput.value = days[selectedIdx].note;
      saveState();
      renderMatrix();
    });
  });

  previewAllBtn.addEventListener("click", () => {
    previewAll = !previewAll;
    renderAll();
  });

  resetDraftBtn.addEventListener("click", () => {
    previewAll = false;
    days = emptyState();
    saveState();
    renderAll();
  });

  buildStars();
  updateHeaderStatus();
  buildPlumSvg();
  renderAll();
})();
