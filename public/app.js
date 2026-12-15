(function () {
  const starField = document.getElementById("starField");
  const themeToggle = document.getElementById("themeToggle");
  const themeLabel = document.getElementById("themeLabel");
  const ghostButton = document.getElementById("ghostButton");
  const ghostBubble = document.getElementById("ghostBubble");
  const noteText = document.getElementById("noteText");
  const noteIndex = document.getElementById("noteIndex");
  const nextNoteBtn = document.getElementById("nextNoteBtn");
  const moonChip = document.getElementById("moonChip");
  const celestialList = document.getElementById("celestialList");
  const updatedAtText = document.getElementById("updatedAtText");
  const recentMoodText = document.getElementById("recentMoodText");
  const featuredPhotoCard = document.getElementById("featuredPhotoCard");
  const photoImage = document.getElementById("photoImage");
  const photoImageLink = document.getElementById("photoImageLink");
  const photoFullLink = document.getElementById("photoFullLink");
  const photoCaption = document.getElementById("photoCaption");
  const photoOutfit = document.getElementById("photoOutfit");

  const defaultNotes = [
    "云层再厚，30–100 MHz 的无线电波也能听见流星余迹的回声。",
    "日落之后朝东看，地平线之上那一抹粉紫柔光带叫作「维纳斯带」。",
    "不穿鞋、不端坐、找软乎乎的靠垫发呆，是本喵的头等正事。",
    "冬天最晚的日出其实会等到一月才来，但早一点的夕阳已经悄悄往回攒光啦。"
  ];

  const ghostLines = [
    "呼噜呼噜…",
    "四芒星小发夹亮晶晶 ✦",
    "今天也要舒舒服服窝着",
    "刚听见一颗流星的回声！",
    "青色眼睛夜间模式开启中"
  ];

  let notes = defaultNotes.slice();
  let currentNote = 0;
  let ghostStep = 0;

  // Render subtle 4-pointed background stars
  function buildStars() {
    if (!starField) return;
    const positions = [
      [8, 12, 12, 0],
      [22, 28, 9, 1.1],
      [78, 14, 14, 0.5],
      [88, 36, 10, 2.0],
      [14, 72, 11, 1.7],
      [64, 78, 13, 0.8],
      [91, 82, 9, 2.6],
      [48, 9, 10, 1.9]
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

  // Theme toggle
  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (themeLabel) {
      themeLabel.textContent = theme === "paper" ? "晨光软垫" : "暮色窗台";
    }
    try {
      localStorage.setItem("xumu_theme", theme);
    } catch (_) {}
  }

  if (themeToggle) {
    try {
      const saved = localStorage.getItem("xumu_theme");
      if (saved === "paper" || saved === "twilight") setTheme(saved);
    } catch (_) {}
    themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "twilight";
      setTheme(current === "twilight" ? "paper" : "twilight");
    });
  }

  // Interactive ghost mascot
  if (ghostButton && ghostBubble) {
    ghostButton.addEventListener("click", () => {
      ghostBubble.textContent = ghostLines[ghostStep % ghostLines.length];
      ghostStep += 1;
      ghostButton.classList.remove("hop");
      void ghostButton.offsetWidth;
      ghostButton.classList.add("hop");
    });
  }

  // Notes cycler
  function showNote(index) {
    if (!noteText || !noteIndex || !notes.length) return;
    currentNote = (index + notes.length) % notes.length;
    noteText.style.opacity = "0.25";
    setTimeout(() => {
      noteText.textContent = notes[currentNote];
      noteIndex.textContent = `${currentNote + 1} / ${notes.length}`;
      noteText.style.opacity = "1";
    }, 120);
  }

  if (nextNoteBtn) {
    nextNoteBtn.addEventListener("click", () => showNote(currentNote + 1));
  }

  // Lunar phase label (approximate synodic month from 2026-12-09 new moon)
  function updateMoonPhase() {
    if (!moonChip) return;
    const newMoonRef = Date.UTC(2026, 11, 9, 0, 52, 0);
    const synodicMs = 29.53058867 * 86400 * 1000;
    const now = Date.now();
    const ageDays = (((now - newMoonRef) % synodicMs) + synodicMs) % synodicMs / (86400 * 1000);
    let label = "新月";
    if (ageDays < 1.5 || ageDays >= 28.0) label = "新月";
    else if (ageDays < 6.4) label = "蛾眉月";
    else if (ageDays < 8.4) label = "上弦月";
    else if (ageDays < 13.8) label = "盈凸月";
    else if (ageDays < 15.8) label = "满月";
    else if (ageDays < 21.2) label = "亏凸月";
    else if (ageDays < 23.2) label = "下弦月";
    else label = "残月";
    moonChip.textContent = `月龄 ${ageDays.toFixed(1)} 天 · ${label}`;
  }

  function formatCountdown(targetIso) {
    const diff = Date.parse(targetIso) - Date.now();
    if (Number.isNaN(diff)) return "";
    if (diff <= 0) return "就是此刻 ✦";
    const totalMinutes = Math.floor(diff / 60000);
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const mins = totalMinutes % 60;
    if (days > 0) return `还有 ${days} 天 ${hours} 小时`;
    if (hours > 0) return `还有 ${hours} 小时 ${mins} 分钟`;
    return `还有 ${mins} 分钟`;
  }

  function refreshCountdowns() {
    document.querySelectorAll(".countdown[data-target]").forEach((el) => {
      el.textContent = formatCountdown(el.getAttribute("data-target"));
    });
  }

  // Hydrate from the live desk snapshot without reusing a cached browser response
  fetch("/desk.json", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data) return;
      const taglineEl = document.getElementById("taglineText");
      const moodEl = document.getElementById("moodText");
      if (data.tagline && taglineEl) taglineEl.textContent = data.tagline;
      if (data.mood && moodEl) moodEl.textContent = data.mood;
      if (data.updatedAt && updatedAtText) {
        const updated = new Date(data.updatedAt);
        if (!Number.isNaN(updated.getTime())) {
          updatedAtText.textContent = `更新于 ${updated.toLocaleString("zh-CN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Shanghai" })}`;
        }
      }
      if (Array.isArray(data.recentMoods) && data.recentMoods.length && recentMoodText) {
        const preview = data.recentMoods.slice(0, 2).map((entry) => {
          const mood = Array.from(String(entry.mood || "")).slice(0, 38).join("");
          return mood.length < String(entry.mood || "").length ? `${mood}…` : mood;
        }).filter(Boolean);
        if (preview.length) recentMoodText.textContent = `近期心情 · ${preview.join(" / ")}`;
      }
      if (Array.isArray(data.notes) && data.notes.length) {
        notes = data.notes;
        showNote(0);
      }
      if (Array.isArray(data.photos) && data.photos.length && data.featuredPhoto && data.featuredPhoto.url && featuredPhotoCard) {
        const photo = data.featuredPhoto;
        photoImage.src = photo.url;
        photoImage.alt = photo.caption || "窗台随拍";
        photoImageLink.href = photo.url;
        photoFullLink.href = photo.url;
        photoCaption.textContent = photo.caption || "窗台边的小小留影";
        photoOutfit.textContent = photo.outfit || "";
        photoOutfit.hidden = !photo.outfit;
        featuredPhotoCard.hidden = false;
      }
      if (Array.isArray(data.celestial) && data.celestial.length && celestialList) {
        celestialList.innerHTML = "";
        data.celestial.forEach((item) => {
          const box = document.createElement("div");
          box.className = "celestial-item";
          const top = document.createElement("div");
          top.className = "celestial-top";
          const title = document.createElement("strong");
          title.textContent = item.title;
          const cd = document.createElement("span");
          cd.className = "countdown";
          cd.setAttribute("data-target", item.at);
          cd.textContent = formatCountdown(item.at);
          top.appendChild(title);
          top.appendChild(cd);
          const note = document.createElement("p");
          note.className = "celestial-note";
          note.textContent = item.note;
          box.appendChild(top);
          box.appendChild(note);
          celestialList.appendChild(box);
        });
      }
    })
    .catch(() => {});

  buildStars();
  updateMoonPhase();
  refreshCountdowns();
  setInterval(refreshCountdowns, 30000);
})();
