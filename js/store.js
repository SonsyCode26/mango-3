// Shared storage + helpers for Side Quests with My Dog
const STORE_KEY = "sidequests.journal.v1";

const Store = {
  all() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || [];
    } catch {
      return [];
    }
  },
  save(entries) {
    localStorage.setItem(STORE_KEY, JSON.stringify(entries));
  },
  add(entry) {
    const entries = Store.all();
    entries.unshift(entry);
    Store.save(entries);
    return entries;
  },
  update(id, patch) {
    const entries = Store.all().map((e) => (e.id === id ? { ...e, ...patch } : e));
    Store.save(entries);
    return entries;
  },
  remove(id) {
    const entries = Store.all().filter((e) => e.id !== id);
    Store.save(entries);
    return entries;
  }
};

function makeId() {
  return "q_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 1e6).toString(36);
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

// little toast helper
function toast(message) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}

// confetti burst
function confettiBurst() {
  const colors = ["#e9a05a", "#d4694f", "#6f9e5a", "#e8b54a", "#a9d3e8"];
  for (let i = 0; i < 28; i++) {
    const c = document.createElement("div");
    c.className = "confetti";
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 1.6 + Math.random() * 1.4 + "s";
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
}
