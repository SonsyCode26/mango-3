// Side Quests with My Dog — the dog floats a thought bubble holding a side
// quest. Pop the bubble (poof!) to open the quest card; the next thought
// appears once you finish one.
(function () {
  const quests = window.QUESTS || [];
  const field = document.getElementById("field");
  const panel = document.getElementById("panel");
  const hint = document.getElementById("fieldHint");
  const countEl = document.getElementById("journalCount");
  const stage = document.querySelector(".stage");

  const ORDER_KEY = "sidequests.thoughts.v12";
  const rand = (a, b) => a + Math.random() * (b - a);

  // The dog is baked into the background image, which is drawn with
  // `background-size: cover` — so its on-screen spot shifts as the window's
  // aspect ratio changes. To keep the bubble glued to the dog's head, we anchor
  // it to a point in the IMAGE (as a fraction of the 2400×1792 artwork) and map
  // that point through the same cover transform on every resize.
  // DOG_HEAD = where the bubble's centre should sit, in image fractions.
  const BG = { w: 2400, h: 1792 };
  const DOG_HEAD = { u: 0.405, v: 0.50 };
  // current bubble centre in viewport %, recomputed by positionThought()
  let thoughtPos = { x: 40, y: 50 };

  // Where the image layer is anchored, as fractions (matches the CSS
  // background-position media queries; read live so it stays in sync).
  function bgPosFrac(cw, ch) {
    const portrait = cw / ch < 1;
    let fx = 0.5, fy = portrait ? 0.42 : 0.50;   // CSS defaults per aspect ratio
    try {
      const m = getComputedStyle(stage).backgroundPosition
        .split(",").pop().trim().split(/\s+/);
      if (m[0] && m[0].endsWith("%")) fx = parseFloat(m[0]) / 100;
      if (m[1] && m[1].endsWith("%")) fy = parseFloat(m[1]) / 100;
    } catch {}
    return [fx, fy];
  }

  // Map DOG_HEAD (image fraction) → viewport %, accounting for cover scaling.
  function dogHeadPos() {
    const cw = stage.clientWidth, ch = stage.clientHeight;
    const scale = Math.max(cw / BG.w, ch / BG.h);     // background-size: cover
    const rw = BG.w * scale, rh = BG.h * scale;        // rendered image size
    const [fx, fy] = bgPosFrac(cw, ch);
    const offX = (cw - rw) * fx, offY = (ch - rh) * fy;
    return {
      x: (offX + DOG_HEAD.u * rw) / cw * 100,
      y: (offY + DOG_HEAD.v * rh) / ch * 100,
    };
  }

  function positionThought() {
    thoughtPos = dogHeadPos();
    const el = document.getElementById("thought");
    if (el) {
      el.style.left = thoughtPos.x + "%";
      el.style.top = thoughtPos.y + "%";
    }
  }

  let rafPos = 0;
  function schedulePosition() {
    cancelAnimationFrame(rafPos);
    rafPos = requestAnimationFrame(positionThought);
  }
  window.addEventListener("resize", schedulePosition);
  window.addEventListener("orientationchange", schedulePosition);

  /* ---------------- data: a shuffled run of quests ---------------- */
  let order = loadOrder();
  function loadOrder() {
    try {
      const s = JSON.parse(localStorage.getItem(ORDER_KEY));
      if (Array.isArray(s) && s.length) return s;
    } catch {}
    const shuffled = [...quests]
      .sort(() => Math.random() - 0.5)
      .map((q, i) => ({ id: "q" + i, quest: q }));
    localStorage.setItem(ORDER_KEY, JSON.stringify(shuffled));
    return shuffled;
  }
  // Completed quests are tracked by their text, so progress survives any
  // reshuffle and quests stay matched to the journal.
  function completedTexts() { return new Set(Store.all().map((e) => e.text)); }
  // Which scenes a quest suits (null = it fits every scene).
  function modesFor(quest) {
    const live = quests.find((q) => q.text === quest.text);
    return (live && live.modes) || null;
  }
  function currentMode() { return stage.dataset.mode || "meadow"; }
  // Quests dismissed this session — set aside so the dog offers a fresh prompt
  // each time, cycling back round once you've seen them all.
  const skipped = new Set();
  function nextItem() {
    const done = completedTexts();
    const mode = currentMode();
    const open = order.filter((o) => !done.has(o.quest.text));
    // Prefer quests that match the current scene; fall back to any quest.
    const matches = open.filter((o) => {
      const m = modesFor(o.quest);
      return !m || m.includes(mode);
    });
    const pool = matches.length ? matches : open;
    if (!pool.length) return null;
    let pick = pool.find((o) => !skipped.has(o.quest.text));
    if (!pick) {                                // seen them all → start the round over
      pool.forEach((o) => skipped.delete(o.quest.text));
      pick = pool[0];
    }
    return pick;
  }

  function escapeHtml(s) {
    return (s || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  /* ---------------- the dog's thought bubble ---------------- */
  function renderField() {
    field.innerHTML = "";
    const it = nextItem();
    if (it) { field.appendChild(thoughtEl(it)); positionThought(); }
    updateHint(it);
  }

  function thoughtEl(it) {
    const b = document.createElement("button");
    b.className = "thought";
    b.style.left = thoughtPos.x + "%";   // refined immediately by positionThought()
    b.style.top = thoughtPos.y + "%";
    b.id = "thought";
    b.setAttribute("aria-label", "The dog's thought bubble — pop it for a side quest");
    b.innerHTML = `
      <span class="thought__in">
        <span class="thought__bubble"></span>
        <span class="thought__sticker">
          <span class="thought__letter">✉️</span>
          <span class="thought__stamp">🐶</span>
        </span>
      </span>`;
    b.addEventListener("click", () => popThought(it, b));
    return b;
  }

  function updateHint(it) {
    if (!panel.hidden) { hint.hidden = true; return; }
    hint.textContent = it
      ? "💭 Pop the dog's thought bubble for a side quest"
      : "🌟 Every adventure done — what a journey!";
    hint.hidden = false;
  }

  /* ---------------- pop! ---------------- */
  let active = { note: "", photo: null };
  let busy = false;

  function popThought(it, el) {
    if (busy) return;
    busy = true;
    if (navigator.vibrate) navigator.vibrate(12);
    barkWoof();                               // the dog gives a happy bark
    showWoof(thoughtPos.x, thoughtPos.y - 6); // and a "Woof!" pops from the cloud
    stage.classList.add("card-open");
    poofAt(thoughtPos.x, thoughtPos.y - 4);   // puff centred on the cloud
    el.classList.add("poofing");
    setTimeout(() => { busy = false; renderQuest(it); }, 440);
  }

  // a cheerful "Woof!" that bursts where the bubble was popped
  function showWoof(x, y) {
    const w = document.createElement("span");
    w.className = "woof";
    w.textContent = "Woof!";
    w.style.left = x + "%";
    w.style.top = y + "%";
    stage.appendChild(w);
    w.addEventListener("animationend", () => w.remove(), { once: true });
  }

  /* ---------------- a dog bark ----------------
     Plays the real bark recording (assets/woof.m4a), falling back to a
     synthesized "woof" if the file is missing or can't be played.
     Recording: "Barking of a dog" via Wikimedia Commons, CC BY-SA 3.0. */
  let audioCtx, woofFile, useFile = null;     // useFile: null=untested, true/false=known
  function barkWoof() {
    if (useFile !== false) {
      if (!woofFile) {
        woofFile = new Audio("assets/woof.m4a");
        woofFile.preload = "auto";
        woofFile.addEventListener("error", () => { useFile = false; }, { once: true });
      }
      try { woofFile.currentTime = 0; } catch {}
      const p = woofFile.play();
      if (p && p.then) {
        p.then(() => { useFile = true; })
         .catch(() => { if (useFile === null) { useFile = false; synthBark(); } });
        return;
      }
      if (useFile === true) return;
    }
    synthBark();
  }

  // a short, two-yip synthesized bark via Web Audio (no asset needed)
  function synthBark() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      barkAt(audioCtx, 0);
      barkAt(audioCtx, 0.19);
    } catch {}
  }
  function barkAt(ctx, delay) {
    const t0 = ctx.currentTime + delay;
    // tonal part: a quick falling pitch — the "wo-of"
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(320, t0);
    osc.frequency.exponentialRampToValueAtTime(150, t0 + 0.06);
    osc.frequency.exponentialRampToValueAtTime(85, t0 + 0.16);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 1000; bp.Q.value = 0.7;
    osc.connect(og).connect(bp).connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + 0.2);
    // a noisy rasp layered on top for "bite"
    const dur = 0.2;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf;
    const nf = ctx.createBiquadFilter();
    nf.type = "bandpass"; nf.frequency.value = 1400; nf.Q.value = 0.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.exponentialRampToValueAtTime(0.22, t0 + 0.015);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
    noise.connect(nf).connect(ng).connect(ctx.destination);
    noise.start(t0); noise.stop(t0 + dur);
  }

  // a puff of little clouds where the bubble pops
  function poofAt(x, y) {
    for (let k = 0; k < 11; k++) {
      const s = document.createElement("span");
      s.className = "poof";
      s.style.left = x + "%";
      s.style.top = y + "%";
      s.style.setProperty("--a", (k / 11) * 360 + "deg");
      s.style.setProperty("--d", rand(20, 46).toFixed(0) + "px");
      s.style.setProperty("--p", rand(0.7, 1.35).toFixed(2));
      stage.appendChild(s);                   // on the stage so the dim doesn't mute it
      s.addEventListener("animationend", () => s.remove(), { once: true });
    }
  }

  function showPanel() { panel.hidden = false; hint.hidden = true; }
  function closeCard() {
    panel.hidden = true;
    panel.innerHTML = "";
    stage.classList.remove("card-open");
    renderField();                            // the dog conjures its next thought
  }

  /* editable quest card */
  function renderQuest(it) {
    active = { note: "", photo: null };
    panel.className = "panel panel--quest";
    panel.innerHTML = `
      <button class="dismiss" id="dismissBtn" aria-label="Dismiss quest">✕</button>
      <p class="uncover">💭 the dog wonders…</p>
      <article class="quest pop" id="quest">
        <p class="quest__text">${escapeHtml(it.quest.text)}</p>
      </article>
      <div class="quest-actions">
        <button class="complete-mini" id="completeBtn">✓ Challenge completed</button>
        <button class="change-btn" id="changeBtn">
          <svg class="change-btn__ic" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5.5 8.6A7 7 0 0 1 19 9"/><path d="M19 4.5V9h-4.5"/>
            <path d="M18.5 15.4A7 7 0 0 1 5 15"/><path d="M5 19.5V15h4.5"/>
          </svg>
          Show a different idea
        </button>
      </div>
      <div class="entrybox">
        <label class="entrybox__label" for="noteField">📔 Journal entry <span>· optional</span></label>
        <div class="notebox">
          <textarea id="noteField" rows="2" placeholder="A memory from this quest…"></textarea>
          <div class="photo-preview" id="photoPreview" hidden>
            <img class="photo-preview__img" id="thumb" alt="Photo preview">
            <button type="button" class="photo-preview__remove" id="photoRemove" aria-label="Remove photo">✕</button>
          </div>
          <div class="notebox__foot">
            <label class="filechip" id="photoBtn" for="photoField">📷 Add a photo</label>
            <input class="sr-only" type="file" id="photoField" accept="image/*">
          </div>
        </div>
      </div>`;
    showPanel();

    // Dismiss just closes — the same prompt waits in the bubble until completed.
    document.getElementById("dismissBtn").addEventListener("click", closeCard);
    // Change → set this one aside and swap in a different matching prompt.
    document.getElementById("changeBtn").addEventListener("click", () => {
      skipped.add(it.quest.text);
      const next = nextItem();
      if (next) renderQuest(next);
    });
    document.getElementById("noteField").addEventListener("input", (e) => (active.note = e.target.value));

    const thumb = document.getElementById("thumb");
    const photoBtn = document.getElementById("photoBtn");
    const photoField = document.getElementById("photoField");
    const photoPreview = document.getElementById("photoPreview");
    // The <label for> opens the picker natively — no JS .click() needed.
    photoField.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        active.photo = reader.result;
        thumb.src = active.photo;
        photoPreview.hidden = false;        // thumbnail shows in the note area
        photoBtn.textContent = "📷 Change photo";
      };
      reader.readAsDataURL(file);
    });
    // ✕ on the thumbnail clears the photo (button stays put).
    document.getElementById("photoRemove").addEventListener("click", () => {
      active.photo = null;
      photoField.value = "";
      thumb.removeAttribute("src");
      photoPreview.hidden = true;
      photoBtn.textContent = "📷 Add a photo";
    });

    document.getElementById("completeBtn").addEventListener("click", () => complete(it));
  }

  /* ---------------- complete → next thought appears ---------------- */
  function complete(it) {
    const entries = Store.all().filter((e) => e.id !== it.id);
    entries.unshift({
      id: it.id, text: it.quest.text, emoji: it.quest.emoji,
      notes: (active.note || "").trim(), photo: active.photo,
      completedAt: new Date().toISOString()
    });
    Store.save(entries);

    confettiBurst();
    toast("Adventure saved! 🐾 Added to your journal");
    refreshCount();
    closeCard();                              // re-renders → next thought pops up
  }

  /* ---------------- journal drawer ---------------- */
  const drawer = document.getElementById("drawer");
  const scrim = document.getElementById("scrim");
  const listEl = document.getElementById("journalList");
  const statsEl = document.getElementById("drawerStats");

  function refreshCount() {
    const n = Store.all().length;
    countEl.textContent = n;
    countEl.hidden = n === 0;
  }

  function renderJournal() {
    const entries = Store.all();
    if (!entries.length) {
      statsEl.innerHTML = "";
      listEl.innerHTML = `
        <div class="empty">
          <span class="empty__art">💭🐾</span>
          <p class="empty__title">No adventures yet</p>
          <p class="empty__copy">Pop the dog's thought bubble to start your first side quest — your memories will be kept right here.</p>
        </div>`;
      return;
    }
    const days = new Set(entries.map((e) => e.completedAt.slice(0, 10))).size;
    const photos = entries.filter((e) => e.photo).length;
    statsEl.innerHTML = `
      <div class="stat"><b>${entries.length}</b><span>done</span></div>
      <div class="stat"><b>${days}</b><span>days</span></div>
      <div class="stat"><b>${photos}</b><span>photos</span></div>`;
    listEl.innerHTML = `<div class="timeline">${entries.map(entryHtml).join("")}</div>`;
    listEl.querySelectorAll(".entry").forEach((el) => {
      el.querySelector('[data-act="delete"]').addEventListener("click", () => {
        if (!confirm("Remove this adventure? The dog can dream it up again.")) return;
        Store.remove(el.dataset.id);
        renderJournal();
        refreshCount();
        renderField();                        // the freed quest can return as a thought
      });
    });
  }

  function entryHtml(e) {
    return `
      <article class="entry" data-id="${e.id}">
        <div class="entry__head">
          <h3 class="entry__title"><span>${e.emoji || "💭"}</span><span>${escapeHtml(e.text)}</span></h3>
          <span class="entry__date">${formatDate(e.completedAt)}</span>
        </div>
        ${e.notes ? `<p class="entry__notes">“${escapeHtml(e.notes)}”</p>` : ""}
        ${e.photo ? `<img class="entry__photo" src="${e.photo}" alt="">` : ""}
        <button class="entry__del" data-act="delete" aria-label="Remove entry">🗑</button>
      </article>`;
  }

  function openDrawer() {
    renderJournal();
    scrim.hidden = false; drawer.hidden = false;
    requestAnimationFrame(() => { scrim.classList.add("show"); drawer.classList.add("show"); });
    document.getElementById("drawerClose").focus();
  }
  function closeDrawer() {
    scrim.classList.remove("show"); drawer.classList.remove("show");
    setTimeout(() => { scrim.hidden = true; drawer.hidden = true; }, 320);
  }

  document.getElementById("journalBtn").addEventListener("click", openDrawer);
  document.getElementById("drawerClose").addEventListener("click", closeDrawer);
  scrim.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!drawer.hidden) closeDrawer();
    else if (!modeMenu.hidden) closeMenu();
    else if (!panel.hidden) closeCard();
  });

  /* ---------------- scene modes ---------------- */
  const MODE_KEY = "sidequests.mode";
  const MODES = [
    { id: "meadow", label: "Spring", icon: "🌼" },   // the original day background
    { id: "summer", label: "Summer", icon: "☀️" },
    { id: "night",  label: "Night",  icon: "🌙" },
    { id: "rainy",  label: "Rainy",  icon: "🌧️" },
    { id: "windy",  label: "Windy",  icon: "🍃" },
  ];
  const modeBtn = document.getElementById("modeBtn");
  const modeMenu = document.getElementById("modeMenu");

  modeMenu.innerHTML = MODES.map((m) =>
    `<button class="mode-opt" role="menuitemradio" aria-checked="false" data-id="${m.id}">
       <span class="mode-opt__icon">${m.icon}</span><span>${m.label}</span>
     </button>`).join("");

  function applyMode(id) {
    const mode = MODES.find((m) => m.id === id) || MODES[0];
    stage.dataset.mode = mode.id;
    document.body.dataset.mode = mode.id;     // so the drawer shares scene vars too
    modeBtn.textContent = mode.icon;
    modeBtn.setAttribute("aria-label", `Scene: ${mode.label}. Change the scene`);
    modeMenu.querySelectorAll(".mode-opt").forEach((b) =>
      b.setAttribute("aria-checked", String(b.dataset.id === mode.id)));
  }
  function openMenu() { modeMenu.hidden = false; modeBtn.setAttribute("aria-expanded", "true"); }
  function closeMenu() { modeMenu.hidden = true; modeBtn.setAttribute("aria-expanded", "false"); }

  modeMenu.querySelectorAll(".mode-opt").forEach((b) => {
    b.addEventListener("click", () => {
      localStorage.setItem(MODE_KEY, b.dataset.id);
      applyMode(b.dataset.id);
      renderField();              // the dog dreams up a quest that fits the scene
      closeMenu();
    });
  });
  modeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    modeMenu.hidden ? openMenu() : closeMenu();
  });
  document.addEventListener("click", (e) => {
    if (!modeMenu.hidden && !modeMenu.contains(e.target) && e.target !== modeBtn) closeMenu();
  });

  // migrate the old day/night toggle, then apply the saved scene
  let savedMode = localStorage.getItem(MODE_KEY);
  if (!savedMode) savedMode = localStorage.getItem("sidequests.theme") === "night" ? "night" : "meadow";
  applyMode(savedMode);

  /* ---------------- boot ---------------- */
  refreshCount();
  renderField();
})();
