"use strict";

const COLORS = ["#e76f51", "#f4a261", "#ffb703", "#8ac926", "#06a77d", "#2a9d8f", "#3a86ff", "#7b6cf6", "#ff8fab", "#a0522d"];
const MODES = [["one", "1️⃣", "En i taget"], ["ft", "➡️", "Först – sedan"], ["list", "📋", "Hela listan"]];
const DATA_KEY = "bildstod-data-v2";
const CODE_KEY = "bildstod-synk";
const USED_KEY = "bildstod-senast";
const SOUND_KEY = "bildstod-ljud";
const NEW_TITLE = "Nytt bildstöd";
const ID_RE = /^[a-z0-9-]{1,60}$/;
const CODE_RE = /^[a-z0-9]{16,40}$/;
const arasaacUrl = id => `https://static.arasaac.org/pictograms/${id}/${id}_300.png`;

const app = document.getElementById("app");
const syncBtn = document.getElementById("sync-btn");

// ---------- small helpers ----------
function esc(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function art(p) {
  if (!p) return "";
  const badge = p.b ? `<span class="badge emoji">${esc(p.b)}</span>` : "";
  if (p.a) return `<span class="art"><img src="${arasaacUrl(p.a)}" alt="" loading="lazy" draggable="false" crossorigin="anonymous">${badge}</span>`;
  if (p.img) return `<span class="art"><img src="${esc(p.img)}" alt="" draggable="false">${badge}</span>`;
  return `<span class="art emoji">${esc(p.e)}${badge}</span>`;
}

function picHtml(p, cls = "", attrs = "") {
  return `<button type="button" class="pic ${cls}" ${attrs}>${art(p)}<span class="label">${esc(p.t)}</span></button>`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const go = hash => { location.hash = hash; };
const newId = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const stripKeywords = ({ k, ...p }) => p;

function toast(msg, actionText, action) {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.innerHTML = `<span>${esc(msg)}</span>${actionText ? `<button type="button">${esc(actionText)}</button>` : ""}`;
  if (actionText) el.querySelector("button").onclick = () => { el.remove(); action(); };
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

// ---------- fuzzy search ----------
function norm(s) {
  return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function isSubseq(q, w) {
  let i = 0;
  for (const ch of w) if (ch === q[i]) i++;
  return i === q.length;
}

function wordScore(q, text, words) {
  if (words.includes(q)) return 100;
  if (words.some(w => w.startsWith(q))) return 85;
  if (text.includes(q)) return 65;
  const tol = q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0;
  if (tol) {
    let best = 9;
    for (const w of words) best = Math.min(best, lev(q, w), lev(q, w.slice(0, q.length)));
    if (best <= tol) return 55 - best * 10;
  }
  if (q.length >= 3 && words.some(w => isSubseq(q, w))) return 20;
  return 0;
}

// Scores how well every query word matches the text (0 = no match).
function fuzzy(query, text) {
  const t = norm(text);
  const words = t.split(/[^a-z0-9]+/).filter(Boolean);
  const qs = norm(query).split(/\s+/).filter(Boolean);
  let total = 0;
  for (const q of qs) {
    const s = wordScore(q, t, words);
    if (!s) return 0;
    total += s;
  }
  return qs.length ? total / qs.length : 0;
}

const ALL_PICS = LIBRARY.flatMap(topic => topic.items.map(p => ({ p, text: `${p.t} ${p.k || ""}` })));

function searchLibrary(query) {
  const seen = new Set();
  return ALL_PICS
    .map(x => ({ p: x.p, s: fuzzy(query, x.text) }))
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .filter(({ p }) => {
      const key = p.e + (p.b || "") + p.t;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(x => x.p);
}

// ---------- data ----------
function starter() {
  const slug = s => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    cats: STARTER.cats.map(([id, e, name, c], i) => ({ id: "std-" + id, name, icon: { e, t: "" }, c, order: i, updated: 0 })),
    boards: STARTER.boards.map(([cat, title, mode, steps]) => ({
      id: "std-" + slug(title), cat: "std-" + cat, title, mode,
      steps: steps.split("|").map(s => stripKeywords(parsePic(s))), updated: 0,
    })),
  };
}

const num = x => (Number.isFinite(x) ? x : 0);

function cleanPic(p) {
  if (!p || typeof p !== "object") return null;
  const out = { t: String(p.t ?? "").slice(0, 60) };
  if (Number.isInteger(p.a) && p.a > 0) out.a = p.a;
  else if (typeof p.img === "string" && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(p.img)) out.img = p.img;
  else if (typeof p.e === "string" && p.e) out.e = p.e.slice(0, 16);
  else return null;
  if (typeof p.b === "string" && p.b) out.b = p.b.slice(0, 16);
  return out;
}

function cleanCat(c) {
  if (!c || !ID_RE.test(c.id)) return null;
  if (c.deleted) return { id: c.id, deleted: true, updated: num(c.updated) };
  return {
    id: c.id, name: String(c.name || "Kategori").slice(0, 40), icon: cleanPic(c.icon) || { e: "📁", t: "" },
    c: COLORS.includes(c.c) ? c.c : COLORS[0], order: num(c.order), updated: num(c.updated),
  };
}

function cleanBoard(b) {
  if (!b || !ID_RE.test(b.id)) return null;
  if (b.deleted) return { id: b.id, deleted: true, updated: num(b.updated) };
  if (!ID_RE.test(b.cat)) return null;
  return {
    id: b.id, cat: b.cat, title: String(b.title || NEW_TITLE).slice(0, 60),
    mode: MODES.some(m => m[0] === b.mode) ? b.mode : "one",
    steps: (Array.isArray(b.steps) ? b.steps : []).slice(0, 100).map(cleanPic).filter(Boolean),
    updated: num(b.updated),
  };
}

function cleanData(d) {
  return {
    cats: (Array.isArray(d?.cats) ? d.cats : []).map(cleanCat).filter(Boolean),
    boards: (Array.isArray(d?.boards) ? d.boards : []).map(cleanBoard).filter(Boolean),
  };
}

// Per item, the most recently updated version wins. Deleted items stay as markers so deletes sync too.
function merge(a, b) {
  const pick = (x, y) => {
    const m = new Map(x.map(i => [i.id, i]));
    y.forEach(i => {
      const o = m.get(i.id);
      if (!o || i.updated > o.updated) m.set(i.id, i);
    });
    return [...m.values()];
  };
  return { cats: pick(a.cats, b.cats), boards: pick(a.boards, b.boards) };
}

function loadData() {
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(DATA_KEY)) || {}; } catch (_) { /* start fresh */ }
  return merge(starter(), cleanData(stored));
}

let data = loadData();

function save() {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch (_) {
    toast("Det finns inte plats att spara mer. Ta bort några egna foton.");
  }
  scheduleSync();
}

// An edit always gets a newer timestamp than the version it was based on, even if this device's clock is behind.
function touch(item) {
  item.updated = Math.max(Date.now(), num(item.updated) + 1);
  save();
}

function remove(item) {
  for (const k of Object.keys(item)) if (k !== "id" && k !== "updated") delete item[k];
  item.deleted = true;
  touch(item);
}

const allCats = () => data.cats.filter(c => !c.deleted)
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "sv"));
const boardsIn = id => data.boards.filter(b => !b.deleted && b.cat === id)
  .sort((a, b) => a.title.localeCompare(b.title, "sv"));
const getCat = id => data.cats.find(c => c.id === id && !c.deleted);
const getBoard = id => data.boards.find(b => b.id === id && !b.deleted);

let used = {};
try { used = JSON.parse(localStorage.getItem(USED_KEY)) || {}; } catch (_) { /* none yet */ }
function markUsed(id) {
  used[id] = Date.now();
  localStorage.setItem(USED_KEY, JSON.stringify(used));
}

// ---------- sound ----------
let soundOn = localStorage.getItem(SOUND_KEY) !== "av";

function speak(text) {
  if (!text || !soundOn || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "sv-SE";
  const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith("sv"));
  if (voice) u.voice = voice;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

let audioCtx = null;
function chime() {
  if (!soundOn) return;
  try {
    const ctx = audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    [523, 659, 784, 1047].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.15;
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.start(t); o.stop(t + 0.4);
    });
  } catch (_) { /* no audio available */ }
}

// ---------- modal sheets ----------
function modal(html, cls = "") {
  const el = document.createElement("div");
  el.className = "modal";
  el.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  const onKey = e => e.key === "Escape" && close();
  function close() {
    el.remove();
    document.removeEventListener("keydown", onKey);
    if (pendingRefresh) refreshIfIdle();
  }
  el.addEventListener("click", e => e.target === el && close());
  document.addEventListener("keydown", onKey);
  document.body.appendChild(el);
  return { el, close, $: s => el.querySelector(s), $$: s => el.querySelectorAll(s) };
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 320 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}

const arasaacCache = new Map();
async function searchArasaac(query, signal) {
  const key = norm(query);
  if (arasaacCache.has(key)) return arasaacCache.get(key);
  const res = await fetch(`https://api.arasaac.org/v1/pictograms/sv/search/${encodeURIComponent(query)}`, { signal });
  const list = res.ok ? await res.json() : [];
  const out = (Array.isArray(list) ? list : []).slice(0, 36).map(x => {
    const word = x.keywords?.[0]?.keyword || query;
    return { a: x._id, t: word.charAt(0).toUpperCase() + word.slice(1) };
  }).filter(p => Number.isInteger(p.a));
  arasaacCache.set(key, out);
  return out;
}

// Picture picker. In add mode it stays open so several pictures can be added in a row.
function openPicker({ add = false, title = "Välj bild", onPick }) {
  let topic = 0, query = "", count = 0, ctrl = null, debounce = null;
  const m = modal(`
    <div class="sheet-head">
      <input class="input" type="search" placeholder="🔍 Sök bild, t.ex. tandborste" data-q autocomplete="off" aria-label="Sök bild">
      <button type="button" class="done-btn small" data-close>${add ? "Klar" : "Stäng"}</button>
    </div>
    <p class="pk-status" data-status>${add ? "Tryck på bilderna i den ordning de ska komma." : esc(title)}</p>
    <div class="chips pk-cats">
      ${LIBRARY.map((t, i) => `<button type="button" class="chip" data-topic="${i}"><span class="emoji">${t.e}</span> ${esc(t.t)}</button>`).join("")}
      <label class="chip"><span class="emoji">📷</span> Eget foto<input type="file" accept="image/*" hidden data-photo></label>
    </div>
    <div class="pk-body" data-body></div>`, "picker");
  const body = m.$("[data-body]");

  function pick(p, tile) {
    if (!add) { m.close(); onPick(p); return; }
    onPick(p);
    count++;
    m.$("[data-status]").textContent = `✔ ${plural(count, "bild tillagd", "bilder tillagda")}. Fortsätt eller tryck Klar.`;
    if (tile) { tile.classList.remove("added"); void tile.offsetWidth; tile.classList.add("added"); }
  }

  function grid(items, attr) {
    return `<div class="choices">${items.map((p, i) => picHtml(p, "choice", `${attr}="${i}"`)).join("")}</div>`;
  }

  function bind(items, attr) {
    body.querySelectorAll(`[${attr}]`).forEach(b => b.onclick = () => pick(stripKeywords(items[+b.getAttribute(attr)]), b));
  }

  function draw() {
    m.$$("[data-topic]").forEach(b => b.setAttribute("aria-pressed", !query && +b.dataset.topic === topic));
    if (!query) {
      const items = LIBRARY[topic].items;
      body.innerHTML = grid(items, "data-k") + `<p class="help center">Sök för att hitta fler bilder, även piktogram från ARASAAC.</p>`;
      bind(items, "data-k");
      return;
    }
    const hits = searchLibrary(query).slice(0, 48);
    body.innerHTML = `
      ${hits.length ? grid(hits, "data-k") : `<p class="help">Inga emoji-bilder matchade.</p>`}
      <h3 class="pk-h">Piktogram <small>från ARASAAC</small></h3>
      <div data-ara><p class="help">${navigator.onLine ? "Söker…" : "Piktogram kräver internet."}</p></div>`;
    bind(hits, "data-k");
    if (!navigator.onLine) return;
    clearTimeout(debounce);
    ctrl?.abort();
    const q = query;
    debounce = setTimeout(async () => {
      ctrl = new AbortController();
      try {
        const list = await searchArasaac(q, ctrl.signal);
        const box = body.querySelector("[data-ara]");
        if (q !== query || !box) return;
        box.innerHTML = list.length ? grid(list, "data-a") : `<p class="help">Inga piktogram hittades.</p>`;
        bind(list, "data-a");
      } catch (e) {
        const box = body.querySelector("[data-ara]");
        if (e.name !== "AbortError" && box) box.innerHTML = `<p class="help">Kunde inte hämta piktogram just nu.</p>`;
      }
    }, 350);
  }

  m.$("[data-q]").oninput = e => { query = e.target.value.trim(); draw(); };
  m.$$("[data-topic]").forEach(b => b.onclick = () => {
    topic = +b.dataset.topic; query = ""; m.$("[data-q]").value = ""; draw();
  });
  m.$("[data-photo]").onchange = async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { pick({ img: await readPhoto(file), t: "" }); }
    catch (_) { toast("Bilden kunde inte läsas."); }
  };
  m.$("[data-close]").onclick = m.close;
  draw();
}

function openTextSheet(heading, value, onSave) {
  const m = modal(`
    <h2>${esc(heading)}</h2>
    <input class="input" data-text maxlength="60" value="${esc(value)}">
    <div class="actions"><button type="button" class="done-btn small" data-save>Spara</button></div>`, "small");
  const input = m.$("[data-text]");
  const done = () => { m.close(); onSave(input.value.trim()); };
  m.$("[data-save]").onclick = done;
  // A handler that returns false cancels the key, so don't return the && expression.
  input.onkeydown = e => { if (e.key === "Enter") done(); };
  input.focus();
  input.select();
}

// ---------- home ----------
let homeQuery = "";

function boardCard(b, showCat = true) {
  const c = getCat(b.cat);
  return `<button type="button" class="board-card" style="--c:${c?.c || COLORS[0]}" data-board="${b.id}">
    <span class="bc-title">${esc(b.title)}</span>
    <span class="bc-meta">${showCat && c ? `${esc(c.name)} · ` : ""}${plural(b.steps.length, "bild", "bilder")}</span>
    <span class="bc-pics" aria-hidden="true">${b.steps.slice(0, 6).map(art).join("")}</span>
  </button>`;
}

function bindBoardCards(root) {
  root.querySelectorAll("[data-board]").forEach(el => el.onclick = () => go(`b/${el.dataset.board}`));
}

function searchBoards(q) {
  return data.boards.filter(b => !b.deleted && getCat(b.cat))
    .map(b => ({ b, s: fuzzy(q, `${b.title} ${getCat(b.cat).name} ${b.steps.map(p => p.t).join(" ")}`) }))
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.b);
}

function home() {
  app.innerHTML = `
    <div class="home-top">
      <h1>Mina bildstöd</h1>
      <input class="input search" type="search" placeholder="🔍 Sök bland dina bildstöd" value="${esc(homeQuery)}" data-search aria-label="Sök bland dina bildstöd">
    </div>
    <div data-home-body></div>`;
  const body = app.querySelector("[data-home-body]");

  function draw() {
    if (homeQuery) {
      const hits = searchBoards(homeQuery);
      body.innerHTML = hits.length
        ? `<div class="boards">${hits.map(b => boardCard(b)).join("")}</div>`
        : `<p class="empty">Inget bildstöd matchar ”${esc(homeQuery)}”.</p>`;
    } else {
      const recent = Object.entries(used).sort((a, b) => b[1] - a[1])
        .map(([id]) => getBoard(id)).filter(b => b && getCat(b.cat)).slice(0, 4);
      body.innerHTML = `
        ${recent.length ? `<h2 class="section"><span class="emoji">🕘</span> Senast använda</h2>
          <div class="boards">${recent.map(b => boardCard(b)).join("")}</div>` : ""}
        <h2 class="section"><span class="emoji">📁</span> Kategorier</h2>
        <div class="cats">
          ${allCats().map(c => `<button type="button" class="cat" style="--c:${c.c}" data-cat="${c.id}">
            <span class="cat-icon">${art(c.icon)}</span>
            <span class="cat-name">${esc(c.name)}</span>
            <span class="cat-count">${plural(boardsIn(c.id).length, "bildstöd", "bildstöd")}</span>
          </button>`).join("")}
          <button type="button" class="cat new" data-new-cat>
            <span class="cat-icon"><span class="art emoji">➕</span></span><span class="cat-name">Ny kategori</span>
          </button>
        </div>`;
      body.querySelectorAll("[data-cat]").forEach(el => el.onclick = () => go(`k/${el.dataset.cat}`));
      body.querySelector("[data-new-cat]").onclick = () => editCategory(null);
    }
    bindBoardCards(body);
  }

  app.querySelector("[data-search]").oninput = e => { homeQuery = e.target.value.trim(); draw(); };
  draw();
}

// ---------- category ----------
function categoryView(c) {
  const list = boardsIn(c.id);
  app.innerHTML = `
    <div class="bar">
      <button type="button" class="icon-btn" data-home><span class="emoji">⬅️</span> Hem</button>
      <h1 class="cat-head" style="--c:${c.c}">${art(c.icon)} ${esc(c.name)}</h1>
      <button type="button" class="icon-btn small" data-edit-cat><span class="emoji">✏️</span> Ändra</button>
    </div>
    <div class="boards">
      <button type="button" class="board-card new" data-new-board><span class="emoji">➕</span> Nytt bildstöd</button>
      ${list.map(b => boardCard(b, false)).join("")}
    </div>
    ${list.length ? "" : `<p class="empty">Här finns inga bildstöd än. Tryck på ➕ för att skapa ett.</p>`}`;
  app.querySelector("[data-home]").onclick = () => go("");
  app.querySelector("[data-edit-cat]").onclick = () => editCategory(c);
  app.querySelector("[data-new-board]").onclick = () => {
    const b = { id: newId("b-"), cat: c.id, title: NEW_TITLE, mode: "one", steps: [], updated: 0 };
    data.boards.push(b);
    touch(b);
    openAddFor = b.id;
    go(`b/${b.id}`);
  };
  bindBoardCards(app);
}

function editCategory(c) {
  const d = c ? { ...c } : { id: newId("k-"), name: "", icon: { e: "📁", t: "" }, c: COLORS[allCats().length % COLORS.length], order: Date.now(), updated: 0 };
  const m = modal(`
    <h2>${c ? "Ändra kategori" : "Ny kategori"}</h2>
    <label class="field">Namn<input class="input" data-name maxlength="40" placeholder="T.ex. Simhallen" value="${esc(d.name)}"></label>
    <div class="field">Bild och färg
      <div class="row">
        <button type="button" class="pic icon-pick" data-icon aria-label="Byt bild för kategorin">${art(d.icon)}</button>
        <div class="swatches">${COLORS.map(col => `<button type="button" class="swatch" style="--c:${col}" data-c="${col}" aria-pressed="${col === d.c}" aria-label="Färg"></button>`).join("")}</div>
      </div>
    </div>
    <div class="actions">
      ${c ? `<button type="button" class="ghost danger" data-del><span class="emoji">🗑️</span> Ta bort</button>` : ""}
      <button type="button" class="done-btn small" data-save>Spara</button>
    </div>`, "small");
  m.$("[data-name]").oninput = e => d.name = e.target.value;
  m.$("[data-icon]").onclick = () => openPicker({ title: "Välj bild för kategorin", onPick: p => {
    d.icon = p;
    m.$("[data-icon]").innerHTML = art(p);
  } });
  m.$$("[data-c]").forEach(b => b.onclick = () => {
    d.c = b.dataset.c;
    m.$$("[data-c]").forEach(x => x.setAttribute("aria-pressed", x === b));
  });
  m.$("[data-save]").onclick = () => {
    d.name = d.name.trim() || "Ny kategori";
    if (c) Object.assign(c, d); else data.cats.push(d);
    touch(c || d);
    m.close();
    if (c) route(); else go(`k/${d.id}`);
  };
  if (c) m.$("[data-del]").onclick = () => {
    const list = boardsIn(c.id);
    const msg = list.length ? `Ta bort kategorin ”${c.name}” och ${plural(list.length, "bildstöd", "bildstöd")} i den?` : `Ta bort kategorin ”${c.name}”?`;
    if (!confirm(msg)) return;
    list.forEach(remove);
    remove(c);
    m.close();
    go("");
  };
}

// ---------- board editor ----------
let selected = new Set();
let openAddFor = null;
let drag = null;
let suppressClick = false;

function suppressNextClick() {
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 400);
}

function boardView(b) {
  const c = getCat(b.cat);
  const n = selected.size;
  app.innerHTML = `
    <div class="bar">
      <button type="button" class="icon-btn" data-back><span class="emoji">⬅️</span> ${esc(c?.name || "Hem")}</button>
      <input class="title-input" data-title maxlength="60" value="${esc(b.title)}" aria-label="Namn på bildstödet">
      <button type="button" class="icon-btn small" data-menu aria-label="Fler val"><span class="emoji">⚙️</span> Mer</button>
    </div>
    <div class="board-tools">
      <div class="chips" role="group" aria-label="Visa som">
        ${MODES.map(([id, e, t]) => `<button type="button" class="chip" data-mode="${id}" aria-pressed="${b.mode === id}"><span class="emoji">${e}</span> ${t}</button>`).join("")}
      </div>
      <button type="button" class="done-btn play-btn" data-play ${b.steps.length ? "" : "disabled"}><span class="emoji">▶️</span> Visa för barnet</button>
    </div>
    <p class="hint">Tryck för att markera · Dra för att flytta (på mobil: dra i ⠿) · Dra till 🗑️ för att ta bort · Håll inne eller högerklicka för att byta bild</p>
    <div class="board-grid" data-grid>
      ${b.steps.map((p, i) => `<button type="button" class="pic step ${selected.has(i) ? "selected" : ""}" data-i="${i}" aria-pressed="${selected.has(i)}" aria-label="Bild ${i + 1}: ${esc(p.t)}">
        <span class="num">${i + 1}</span><span class="grip" aria-hidden="true">⠿</span>${art(p)}<span class="label">${esc(p.t)}</span>
      </button>`).join("")}
      <button type="button" class="pic add-step" data-add><span class="art emoji">➕</span><span class="label">Lägg till bilder</span></button>
    </div>
    ${n ? `<div class="selbar" role="toolbar" aria-label="Markerade bilder">
      <span class="sel-count">${plural(n, "markerad", "markerade")}</span>
      ${n === 1 ? `
        <button type="button" data-sel="left" aria-label="Flytta vänster"><span class="emoji">⬅️</span></button>
        <button type="button" data-sel="right" aria-label="Flytta höger"><span class="emoji">➡️</span></button>
        <button type="button" data-sel="pic"><span class="emoji">🔄</span> Byt bild</button>
        <button type="button" data-sel="text"><span class="emoji">✏️</span> Text</button>
        <button type="button" data-sel="badge"><span class="emoji">🏷️</span> Märke</button>` : ""}
      <button type="button" data-sel="del"><span class="emoji">🗑️</span> Ta bort</button>
      <button type="button" data-sel="none" aria-label="Avmarkera"><span class="emoji">✖️</span></button>
    </div>` : ""}
    <div class="trash" id="trash" aria-hidden="true"><span class="emoji">🗑️</span> Släpp här för att ta bort</div>`;

  const $ = s => app.querySelector(s);
  $("[data-back]").onclick = () => go(c ? `k/${c.id}` : "");
  $("[data-title]").oninput = e => { b.title = e.target.value.slice(0, 60) || NEW_TITLE; touch(b); };
  $("[data-title]").onfocus = e => b.title === NEW_TITLE && e.target.select();
  $("[data-menu]").onclick = () => boardMenu(b);
  $("[data-play]").onclick = () => go(`v/${b.id}/0`);
  $("[data-add]").onclick = () => addPictures(b);
  app.querySelectorAll("[data-mode]").forEach(el => el.onclick = () => { b.mode = el.dataset.mode; touch(b); boardView(b); });
  app.querySelectorAll("[data-sel]").forEach(el => el.onclick = () => selectionAction(b, el.dataset.sel));

  app.querySelectorAll(".step").forEach(tile => {
    const i = +tile.dataset.i;
    tile.oncontextmenu = e => { e.preventDefault(); suppressNextClick(); replaceStep(b, i); };
    tile.onclick = () => {
      if (suppressClick) return;
      if (selected.has(i)) selected.delete(i); else selected.add(i);
      boardView(b);
    };
    tile.onpointerdown = e => pointerDown(e, tile, b);
  });

  if (openAddFor === b.id) {
    openAddFor = null;
    addPictures(b);
  }
}

function addPictures(b) {
  openPicker({ add: true, onPick: p => { b.steps.push(p); touch(b); boardView(b); } });
}

function replaceStep(b, i) {
  if (document.querySelector(".modal")) return;
  openPicker({ title: `Byt bild för ”${b.steps[i].t || `bild ${i + 1}`}”`, onPick: p => {
    b.steps[i] = { ...p, t: p.t || b.steps[i].t };
    touch(b);
    boardView(b);
  } });
}

function deleteSteps(b, indices) {
  const before = b.steps.slice();
  b.steps = b.steps.filter((_, i) => !indices.includes(i));
  selected.clear();
  touch(b);
  boardView(b);
  toast(`Tog bort ${plural(indices.length, "bild", "bilder")}`, "Ångra", () => {
    b.steps = before;
    touch(b);
    if (getBoard(b.id) && location.hash === `#b/${b.id}`) boardView(b);
  });
}

function selectionAction(b, action) {
  const [i] = [...selected];
  if (action === "none") selected.clear();
  else if (action === "del") return deleteSteps(b, [...selected]);
  else if (action === "pic") return replaceStep(b, i);
  else if (action === "badge") return openBadgeSheet(b, i);
  else if (action === "text") {
    return openTextSheet("Ändra text", b.steps[i].t, t => { b.steps[i].t = t; touch(b); boardView(b); });
  } else {
    const j = action === "left" ? i - 1 : i + 1;
    if (j < 0 || j >= b.steps.length) return;
    [b.steps[i], b.steps[j]] = [b.steps[j], b.steps[i]];
    selected = new Set([j]);
    touch(b);
  }
  boardView(b);
}

const BADGES = [["✋", "Stopp"], ["❌", "Inte"], ["✅", "Klart"], ["⬆️", "Upp"], ["⬇️", "Ner"], ["⏳", "Vänta"],
  ["❓", "Fråga"], ["🔁", "Igen"], ["❄️", "Vinter"], ["🌧️", "Regn"], ["☀️", "Sol"], ["🌙", "Kväll"], ["💧", "Vatten"], ["❤️", "Gilla"]];

// A small badge in the picture's corner, e.g. ✋ on 🎮 for "sluta spela".
function openBadgeSheet(b, i) {
  const step = b.steps[i];
  const m = modal(`
    <h2>Märke i hörnet</h2>
    <div class="choices">
      ${BADGES.map(([e, t]) => picHtml({ e, t }, "choice", `data-badge="${e}" aria-pressed="${step.b === e}"`)).join("")}
    </div>
    <div class="actions">
      ${step.b ? `<button type="button" class="ghost danger" data-badge="">Ta bort märke</button>` : ""}
    </div>`, "small");
  m.$$("[data-badge]").forEach(el => el.onclick = () => {
    if (el.dataset.badge) step.b = el.dataset.badge; else delete step.b;
    touch(b);
    m.close();
    boardView(b);
  });
}

function boardMenu(b) {
  const m = modal(`
    <h2>${esc(b.title)}</h2>
    <div class="menu">
      <button type="button" class="icon-btn" data-dup><span class="emoji">📄</span> Gör en kopia</button>
      <button type="button" class="icon-btn" data-move><span class="emoji">📁</span> Flytta till annan kategori</button>
      <button type="button" class="icon-btn danger" data-del><span class="emoji">🗑️</span> Ta bort bildstödet</button>
    </div>`, "small");
  m.$("[data-dup]").onclick = () => {
    const copy = { ...structuredClone(b), id: newId("b-"), title: `${b.title} (kopia)`.slice(0, 60) };
    data.boards.push(copy);
    touch(copy);
    m.close();
    go(`b/${copy.id}`);
  };
  m.$("[data-move]").onclick = () => {
    m.$(".menu").innerHTML = allCats().map(c => `<button type="button" class="icon-btn" data-to="${c.id}" ${c.id === b.cat ? "disabled" : ""}>${art(c.icon)} ${esc(c.name)}</button>`).join("");
    m.$$("[data-to]").forEach(el => el.onclick = () => {
      b.cat = el.dataset.to;
      touch(b);
      m.close();
      toast(`Flyttat till ${getCat(b.cat).name}`);
      boardView(b);
    });
  };
  m.$("[data-del]").onclick = () => {
    if (!confirm(`Ta bort ”${b.title}”?`)) return;
    const cat = b.cat;
    remove(b);
    m.close();
    go(`k/${cat}`);
  };
}

// Drag to reorder or onto the trash. Mouse drags the whole tile; touch drags by the ⠿ grip so the page can still scroll.
function pointerDown(e, tile, b) {
  if (e.button !== 0) return;
  const i = +tile.dataset.i, x0 = e.clientX, y0 = e.clientY;
  const canDrag = e.pointerType === "mouse" || !!e.target.closest(".grip");
  let moved = false;
  const long = setTimeout(() => {
    if (moved) return;
    finish();
    suppressNextClick();
    replaceStep(b, i);
  }, 550);

  const move = ev => {
    if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) {
      moved = true;
      clearTimeout(long);
      if (!canDrag) return finish();
      startDrag(tile, ev);
    }
    if (drag) { ev.preventDefault(); dragMove(ev); }
  };
  const up = () => {
    finish();
    if (drag) { suppressNextClick(); endDrag(b); }
  };
  const cancel = () => {
    finish();
    if (drag) { stopDrag(); boardView(b); }
  };
  function finish() {
    clearTimeout(long);
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", cancel);
  }
  addEventListener("pointermove", move, { passive: false });
  addEventListener("pointerup", up);
  addEventListener("pointercancel", cancel);
}

function startDrag(tile, ev) {
  const r = tile.getBoundingClientRect();
  const ghost = tile.cloneNode(true);
  ghost.classList.add("drag-ghost");
  Object.assign(ghost.style, { width: r.width + "px", height: r.height + "px", left: r.left + "px", top: r.top + "px" });
  document.body.appendChild(ghost);
  tile.classList.add("placeholder");
  document.getElementById("trash").classList.add("show");
  document.body.classList.add("dragging");
  drag = { tile, ghost, dx: ev.clientX - r.left, dy: ev.clientY - r.top, overTrash: false };
}

function dragMove(ev) {
  const { tile, ghost } = drag;
  ghost.style.left = ev.clientX - drag.dx + "px";
  ghost.style.top = ev.clientY - drag.dy + "px";
  const el = document.elementFromPoint(ev.clientX, ev.clientY);
  drag.overTrash = !!el?.closest("#trash");
  document.getElementById("trash").classList.toggle("over", drag.overTrash);
  const target = el?.closest(".step");
  if (target && target !== tile) {
    const r = target.getBoundingClientRect();
    target.parentNode.insertBefore(tile, ev.clientX > r.left + r.width / 2 ? target.nextSibling : target);
  }
  if (ev.clientY < 70) scrollBy(0, -12);
  else if (ev.clientY > innerHeight - 120 && !drag.overTrash) scrollBy(0, 12);
}

function stopDrag() {
  drag.ghost.remove();
  document.body.classList.remove("dragging");
  const result = drag;
  drag = null;
  return result;
}

function endDrag(b) {
  const { tile, overTrash } = stopDrag();
  const order = [...app.querySelectorAll("[data-grid] .step")].map(t => +t.dataset.i);
  if (overTrash) return deleteSteps(b, [+tile.dataset.i]);
  if (order.some((k, j) => k !== j)) {
    b.steps = order.map(k => b.steps[k]);
    selected.clear();
    touch(b);
  }
  boardView(b);
}

// ---------- play (shown to the child) ----------
let timer = null;
let timerOpen = false;

function play(b, stepRaw) {
  const list = b.steps, n = list.length;
  if (!n) return go(`b/${b.id}`);
  const step = Math.max(0, Math.min(n, stepRaw | 0));
  if (step === 0) markUsed(b.id);
  const url = i => `v/${b.id}/${i}`;
  const cur = list[Math.min(step, n - 1)];
  const next = list[step + 1] || { e: "⭐", t: "Klart!" };
  const actions = (doneText = "Klar!") => `<div class="actions">
      <button type="button" class="ghost" data-prev ${step === 0 ? "disabled" : ""}>⬅ Tillbaka</button>
      <button type="button" class="done-btn" data-done><span class="emoji">👍</span> ${doneText}</button>
    </div>`;
  let body;

  if (b.mode === "ft") {
    body = `
      <div class="ft">
        <div class="ft-col first"><div class="ft-title">FÖRST</div>${picHtml(cur, "active", "data-say")}</div>
        <div class="arrow emoji" aria-hidden="true">➡️</div>
        <div class="ft-col then"><div class="ft-title">SEDAN</div>${picHtml(next, "", "data-say-next")}</div>
      </div>
      ${n > 2 ? `<div class="count">Steg ${Math.min(step + 1, n)} av ${n}</div>` : ""}
      ${actions()}`;
  } else if (b.mode === "list") {
    body = `
      <p class="count">Tryck på bilden när den är klar</p>
      <div class="play-list">${list.map((p, i) => picHtml(p, `${i < step ? "done" : ""} ${i === step ? "now" : ""}`, `data-li="${i}"`)).join("")}</div>`;
  } else {
    body = `
      <div class="strip" aria-label="Alla steg">
        ${list.map((p, i) => picHtml(p, `thumb ${i < step ? "done" : ""} ${i === step ? "now" : ""}`, `data-i="${i}" aria-label="Steg ${i + 1}: ${esc(p.t)}"`)).join("")}
      </div>
      <div class="stage">
        <div class="count">Steg ${Math.min(step + 1, n)} av ${n}</div>
        <button type="button" class="pic hero" data-say title="Tryck för att höra">
          <span class="hint-ico emoji" aria-hidden="true">🔈</span>${art(cur)}<span class="label">${esc(cur.t)}</span>
        </button>
        <div class="stars" aria-label="${step} av ${n} klara">
          ${list.map((_, i) => `<span class="emoji ${i < step ? (i === step - 1 ? "new" : "") : "off"}">⭐</span>`).join("")}
        </div>
        ${actions()}
      </div>`;
  }

  app.innerHTML = `
    <div class="bar play-bar">
      <button type="button" class="icon-btn" data-exit><span class="emoji">✖️</span> Avsluta</button>
      <h1>${esc(b.title)}</h1>
      <button type="button" class="icon-btn small" data-timer aria-pressed="${timerOpen}"><span class="emoji">⏳</span> Timer</button>
      <button type="button" class="icon-btn small" data-sound aria-pressed="${soundOn}"><span class="emoji">${soundOn ? "🔊" : "🔇"}</span></button>
    </div>
    <div class="panel timer-panel" ${timerOpen ? "" : "hidden"}>
      ${[1, 2, 5, 10].map(min => `<button type="button" class="chip" data-min="${min}"><span class="emoji">⏱️</span> ${min} min</button>`).join("")}
      <div class="clock" id="clock" hidden></div>
    </div>
    ${body}`;

  const $ = s => app.querySelector(s);
  $("[data-exit]").onclick = () => go(`b/${b.id}`);
  $("[data-timer]").onclick = () => { timerOpen = !timerOpen; play(b, step); };
  $("[data-sound]").onclick = () => {
    soundOn = !soundOn;
    localStorage.setItem(SOUND_KEY, soundOn ? "på" : "av");
    if (!soundOn && "speechSynthesis" in window) speechSynthesis.cancel();
    play(b, step);
  };
  app.querySelectorAll("[data-min]").forEach(el => el.onclick = () => startTimer(b.id, +el.dataset.min * 60));
  $("[data-prev]")?.addEventListener("click", () => go(url(step - 1)));
  $("[data-done]")?.addEventListener("click", () => go(url(step + 1)));
  $("[data-say]")?.addEventListener("click", () => speak(cur.t));
  $("[data-say-next]")?.addEventListener("click", () => speak(next.t));
  app.querySelectorAll("[data-i]").forEach(el => el.onclick = () => go(url(+el.dataset.i)));
  app.querySelectorAll("[data-li]").forEach(el => el.onclick = () => {
    const i = +el.dataset.li;
    go(url(i < step ? i : i + 1));
  });
  app.querySelector(".thumb.now")?.scrollIntoView({ inline: "center", block: "nearest" });
  if (timer) drawClock();

  if (step >= n) party(() => go(url(0)), () => go(`b/${b.id}`));
  else if (b.mode === "ft" && step === 0) speak(`Först ${cur.t}. Sedan ${next.t}.`);
  else speak(cur.t);
}

function startTimer(bid, seconds) {
  stopTimer();
  timer = { bid, total: seconds, end: Date.now() + seconds * 1000 };
  timer.id = setInterval(drawClock, 250);
  drawClock();
}

function stopTimer() {
  if (timer) clearInterval(timer.id);
  timer = null;
}

function drawClock() {
  const el = document.getElementById("clock");
  if (!el || !timer) return stopTimer();
  const left = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
  const frac = left / timer.total;
  // Red pie that shrinks clockwise, like a visual time timer.
  const a = frac * 2 * Math.PI, r = 45;
  const x = 50 + r * Math.sin(a), y = 50 - r * Math.cos(a);
  const pie = frac >= 1
    ? `<circle cx="50" cy="50" r="${r}" fill="#e76f51"/>`
    : frac > 0 ? `<path d="M50 50 L50 5 A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x} ${y} Z" fill="#e76f51"/>` : "";
  el.hidden = false;
  el.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#fff" stroke="#2b2d42" stroke-width="3"/>${pie}
    </svg>
    <span class="left">${left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Slut! ✋"}</span>`;
  if (left === 0) {
    stopTimer();
    chime();
    setTimeout(() => speak("Nu är tiden slut."), 800);
  }
}

function party(onAgain, onDone) {
  const el = document.createElement("div");
  el.className = "party";
  el.innerHTML = `
    <div>
      <div class="trophy emoji">🏆</div>
      <h1>Bra jobbat!</h1>
      <div class="actions">
        <button type="button" class="done-btn" data-again><span class="emoji">🔁</span> Igen</button>
        <button type="button" class="icon-btn" data-finish><span class="emoji">✔️</span> Klart</button>
      </div>
    </div>`;
  const bits = ["🎉", "⭐", "🌈", "🎈", "✨", "💖", "🦄"];
  for (let i = 0; i < 40; i++) {
    const c = document.createElement("span");
    c.className = "confetti emoji";
    c.textContent = bits[i % bits.length];
    c.style.left = Math.random() * 100 + "vw";
    c.style.animationDuration = 2.5 + Math.random() * 3 + "s";
    c.style.animationDelay = Math.random() * 1.5 + "s";
    el.appendChild(c);
  }
  app.appendChild(el);
  el.querySelector("[data-again]").onclick = onAgain;
  el.querySelector("[data-finish]").onclick = onDone;
  chime();
  setTimeout(() => speak("Bra jobbat!"), 700);
}

// ---------- sync ----------
let syncCode = localStorage.getItem(CODE_KEY) || "";
let syncStatus = "off";
let syncAt = 0;
let syncTimer = null, syncing = false, syncAgain = false, pendingRefresh = false;

const byId = (a, b) => (a.id < b.id ? -1 : 1);
const canon = d => JSON.stringify({ cats: [...d.cats].sort(byId), boards: [...d.boards].sort(byId) });
const fmtCode = c => c.match(/.{1,4}/g).join("-");

function makeCode() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return [...crypto.getRandomValues(new Uint8Array(20))].map(x => abc[x % abc.length]).join("");
}

function setSync(status) {
  syncStatus = status;
  if (status === "ok") syncAt = Date.now();
  const label = { off: "Synk av", ok: "Synkad", busy: "Synkar…", offline: "Offline", error: "Synkfel", missing: "Synkfel" }[status];
  syncBtn.innerHTML = `<span class="emoji">${status === "off" ? "☁️" : status === "ok" ? "✅" : status === "busy" ? "🔄" : "⚠️"}</span> ${label}`;
  syncBtn.dataset.status = status;
  document.querySelector("[data-sync-status]")?.replaceChildren(syncStatusText());
}

function syncStatusText() {
  if (syncStatus === "ok") return `Senast synkad ${new Date(syncAt).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" })}.`;
  return { busy: "Synkar…", offline: "Ingen internetanslutning. Ändringar synkas när du är online igen.", error: "Kunde inte nå servern. Försöker igen senare.",
    missing: "Den här synk-koden finns inte på servern. Sluta synka och anslut med rätt kod.", off: "" }[syncStatus];
}

function scheduleSync() {
  if (!syncCode) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, 1200);
}

// Copies newer remote versions into the existing objects, so open views keep pointing at live data
// and local edits made while the sync was running are not overwritten.
function applyMerged(merged) {
  for (const key of ["cats", "boards"]) {
    const local = new Map(data[key].map(i => [i.id, i]));
    merged[key].forEach(i => {
      const o = local.get(i.id);
      if (!o) data[key].push(i);
      else if (o !== i && i.updated > o.updated) {
        for (const k of Object.keys(o)) delete o[k];
        Object.assign(o, i);
      }
    });
  }
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

async function syncNow() {
  if (!syncCode) return setSync("off");
  if (syncing) { syncAgain = true; return; }
  if (!navigator.onLine) return setSync("offline");
  syncing = true;
  setSync("busy");
  try {
    const url = `/api/sync?kod=${syncCode}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    const remote = cleanData(await res.json());
    const merged = merge(data, remote);
    const mergedCanon = canon(merged);
    if (mergedCanon !== canon(remote)) {
      const put = await fetch(url, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(merged) });
      if (put.status === 403) { syncing = false; return setSync("missing"); }
      if (!put.ok) throw new Error(put.status);
    }
    if (mergedCanon !== canon(data)) {
      applyMerged(merged);
      refreshIfIdle();
    }
    setSync("ok");
  } catch (_) {
    setSync(navigator.onLine ? "error" : "offline");
  }
  syncing = false;
  if (syncAgain) { syncAgain = false; syncNow(); }
}

function refreshIfIdle() {
  const busy = drag || document.querySelector(".modal") || document.activeElement?.matches("input");
  pendingRefresh = !!busy;
  if (!busy && !location.hash.startsWith("#v/")) route(true);
}

function startSync(code) {
  syncCode = code;
  localStorage.setItem(CODE_KEY, code);
  syncNow();
}

// A new sync space can only be created with the family's invitation code (checked by the server).
async function createSpace(invite) {
  const code = makeCode();
  try {
    const res = await fetch(`/api/sync?kod=${code}`, {
      method: "PUT",
      headers: { "content-type": "application/json", "x-inbjudan": encodeURIComponent(invite) },
      body: JSON.stringify(data),
    });
    if (res.status === 403) return toast("Fel inbjudningskod.");
    if (!res.ok) throw new Error(res.status);
    startSync(code);
  } catch (_) {
    toast("Kunde inte nå servern. Försök igen senare.");
  }
}

async function joinSpace(code) {
  try {
    const res = await fetch(`/api/sync?kod=${code}`, { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    if (await res.json() === null) return toast("Den synk-koden finns inte. Kontrollera koden.");
    startSync(code);
    toast("Synk är påslagen på den här enheten.");
  } catch (_) {
    toast("Kunde inte nå servern. Försök igen senare.");
  }
}

function openSync() {
  const link = () => `${location.origin}${location.pathname}#synk=${syncCode}`;
  const m = modal(`<h2><span class="emoji">☁️</span> Synka mellan enheter</h2><div data-sync-body></div>`, "small");
  function draw() {
    const box = m.$("[data-sync-body]");
    if (!syncCode) {
      box.innerHTML = `
        <p>Med en synk-kod får alla dina datorer och telefoner samma bildstöd. Ändringar följer med automatiskt.</p>
        <label class="field">Inbjudningskod
          <span class="row"><input class="input" data-invite type="password" autocomplete="off" aria-label="Inbjudningskod">
          <button type="button" class="done-btn small" data-create>Skapa synk-kod</button></span>
        </label>
        <p class="help">Inbjudningskoden behövs bara när ni skapar en ny synk-kod, inte när en enhet ansluter.</p>
        <label class="field">…eller skriv in en kod du redan har
          <span class="row"><input class="input" data-code placeholder="xxxx-xxxx-xxxx-xxxx-xxxx" autocomplete="off">
          <button type="button" class="icon-btn" data-join>Anslut</button></span>
        </label>
        <p class="help">Bildstöden sparas då på servern för den här sidan. Den som har koden kan se och ändra dem, så dela den bara med personer du litar på.</p>`;
      box.querySelector("[data-create]").onclick = async () => {
        const invite = box.querySelector("[data-invite]").value.trim();
        if (!invite) return toast("Skriv inbjudningskoden först.");
        await createSpace(invite);
        draw();
      };
      box.querySelector("[data-join]").onclick = async () => {
        const code = box.querySelector("[data-code]").value.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (!CODE_RE.test(code)) return toast("Koden ser inte rätt ut. Kontrollera och försök igen.");
        await joinSpace(code);
        draw();
      };
    } else {
      box.innerHTML = `
        <p>Synk är på. Använd samma kod på dina andra enheter:</p>
        <p class="code">${fmtCode(syncCode)}</p>
        <figure class="qr">${qrSvg(link())}<figcaption>Skanna med kameran på telefonen eller surfplattan för att ansluta den.</figcaption></figure>
        <p class="help" data-sync-status>${syncStatusText()}</p>
        <div class="menu">
          <button type="button" class="icon-btn" data-copy><span class="emoji">📋</span> Kopiera länk till andra enheter</button>
          <button type="button" class="icon-btn" data-now><span class="emoji">🔄</span> Synka nu</button>
          <button type="button" class="icon-btn danger" data-stop><span class="emoji">⛔</span> Sluta synka på den här enheten</button>
        </div>
        <p class="help">Skanna QR-koden, öppna länken på telefonen eller skriv in koden under ☁️ där. Den som har koden kan se och ändra dina bildstöd.</p>`;
      box.querySelector("[data-copy]").onclick = async () => {
        try { await navigator.clipboard.writeText(link()); toast("Länken är kopierad."); }
        catch (_) { prompt("Kopiera länken:", link()); }
      };
      box.querySelector("[data-now]").onclick = syncNow;
      box.querySelector("[data-stop]").onclick = () => {
        if (!confirm("Sluta synka på den här enheten? Bildstöden finns kvar här och på servern.")) return;
        syncCode = "";
        localStorage.removeItem(CODE_KEY);
        setSync("off");
        draw();
      };
    }
  }
  draw();
}

// ---------- router ----------
// #  ·  #k/<category>  ·  #b/<board>  ·  #v/<board>/<step>  ·  #synk=<code>
let lastBoard = null;

function route(keepScroll = false) {
  pendingRefresh = false;
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash.startsWith("synk=")) {
    const code = hash.slice(5).toLowerCase().replace(/[^a-z0-9]/g, "");
    history.replaceState(null, "", location.pathname);
    if (CODE_RE.test(code)) joinSpace(code);
    return route();
  }
  document.querySelectorAll(".modal").forEach(el => el.remove());
  const [view, id, step] = hash.split("/");

  // A new board that was left without pictures or a name is thrown away.
  if (lastBoard && lastBoard !== id) {
    const old = getBoard(lastBoard);
    if (old && !old.steps.length && old.title === NEW_TITLE) remove(old);
    selected.clear();
  }
  lastBoard = view === "b" || view === "v" ? id : null;
  if (!(view === "v" && timer?.bid === id)) { stopTimer(); if (view !== "v") timerOpen = false; }

  const b = getBoard(id), c = getCat(id);
  if (view === "k" && c) categoryView(c);
  else if (view === "b" && b) boardView(b);
  else if (view === "v" && b) play(b, step);
  else home();
  if (!keepScroll) scrollTo(0, 0);
}

syncBtn.onclick = openSync;
addEventListener("hashchange", () => route());
addEventListener("online", syncNow);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && syncNow());
setInterval(() => document.visibilityState === "visible" && syncCode && syncNow(), 60000);
document.addEventListener("focusout", () => setTimeout(() => pendingRefresh && refreshIfIdle(), 0));
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");

setSync(syncCode ? "busy" : "off");
route();
syncNow();
