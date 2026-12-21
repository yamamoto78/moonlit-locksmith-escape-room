/* The Moonlit Locksmith — a one-room escape game.
   Puzzle chain (every answer is visible somewhere in the room):
   1. Drawer code 314  — the framed poster counts 3 moons, 1 key, 4 stars.
   2. Cabinet padlock  — the brass key from the drawer.
   3. Safe dial 7 / 24 — the moon gear from the cabinet, set to the stopped clock.
   4. Door keypad 963  — the engraved plates of locks 1-3 (9, 6, 3), plus the silver key.
   Three moon coins hide in the room for a better rating. */
"use strict";

/* ---------- puzzle answers & item catalogue ---------- */
const ANSWERS = { drawer: "314", safeHour: 7, safeMinute: 24, door: "963" };
const ITEMS = {
  "brass-key":  { icon: "🗝️", name: "Brass Key",   detail: "A heavy brass key from the drawer. Its bow is stamped with a cabinet crest." },
  "torn-note":  { icon: "📜", name: "Torn Note",   detail: "“The safe is stubborn: fit the moon gear first, then turn its dials to the hour the clock stopped.”" },
  "moon-gear":  { icon: "⚙️", name: "Moon Gear",   detail: "A brass gear engraved with a crescent. It looks made to drive the safe dial." },
  "silver-key": { icon: "🔑", name: "Silver Key",  detail: "A bright silver key from the safe. It must fit the exit door — once the keypad agrees." },
  "moon-coins": { icon: "🪙", name: "Moon Coins",  detail: "Collector's moon coins hidden around the vault. Each one lifts your final score." },
};
const HOTSPOTS = [
  { id: "poster",  label: "Framed poster — a clue in plain sight", x: 33.5, y: 7,  w: 23,   h: 29 },
  { id: "clock",   label: "Stopped wall clock",                    x: 55.5, y: 8,  w: 13.5, h: 27 },
  { id: "window",  label: "Moon window",                           x: 5.5,  y: 6,  w: 21,   h: 42 },
  { id: "shelf",   label: "Bookshelf",                             x: 3.5,  y: 51, w: 23,   h: 26 },
  { id: "desk",    label: "Lock 1 — desk drawer (code)",           x: 30.5, y: 55, w: 27,   h: 24 },
  { id: "cabinet", label: "Lock 2 — cabinet (padlock)",            x: 58,   y: 41, w: 15,   h: 37 },
  { id: "safe",    label: "Lock 3 — safe (dial)",                  x: 73.5, y: 53, w: 14.5, h: 24 },
  { id: "door",    label: "Exit door (keypad + key)",              x: 84,   y: 17, w: 14.5, h: 61 },
  { id: "rug",     label: "Moon rug",                              x: 26,   y: 82, w: 47,   h: 14 },
  { id: "plant",   label: "Potted plant",                          x: 23,   y: 66, w: 12,   h: 20 },
  { id: "cat",     label: "Cat statue",                            x: 73,   y: 70, w: 12,   h: 20 },
];
const HINTS = {
  drawer: [
    "The poster is not decoration. Count what the moon sees, in the order shown.",
    "Three moons, then one key, then four stars — three digits for the drawer.",
    "The drawer code is 314.",
  ],
  cabinet: [
    "The cabinet padlock wants a key, not a code. What did the drawer give you?",
    "Use the brass key on the cabinet padlock — just click the cabinet.",
    "Click the cabinet: the brass key opens it, and the moon gear inside drives the safe.",
  ],
  safe: [
    "The torn note mentions the safe, a gear, and a stopped clock.",
    "Fit the moon gear, then set the dials to the time on the stopped clock: hour, then minutes.",
    "Set the safe dials to 7 and 24.",
  ],
  door: [
    "Each opened lock showed an engraved plate number. The journal kept them in order.",
    "Drawer plate, cabinet plate, safe plate — three digits, then the silver key turns.",
    "The door code is 963, and the silver key from the safe does the rest.",
  ],
};

/* ---------- state ---------- */
function freshState() {
  return {
    started: false, won: false, seconds: 0, moves: 0, hintsUsed: 0, hintStage: {},
    items: [], coins: 0, coinSpots: {},
    flags: { poster: false, clock: false, drawer: false, cabinet: false, safe: false, door: false },
    journal: [], sound: true,
  };
}
let S = freshState();
let timerId = null;
let modalKind = null;      // "drawer" | "safe" | "door"
let codeEntry = "";
let dial = { hour: 0, minute: 0 };

const $ = (id) => document.getElementById(id);
const fmtTime = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
function score() {
  return Math.max(100, 1000 - S.seconds - S.moves * 2 - S.hintsUsed * 60 + S.coins * 50);
}
function stage() {
  if (!S.flags.drawer) return "drawer";
  if (!S.flags.cabinet) return "cabinet";
  if (!S.flags.safe) return "safe";
  return "door";
}

/* ---------- sound (WebAudio, no assets) ---------- */
let audioCtx = null;
function tone(freq, at, dur, type = "sine", gain = 0.12) {
  if (!S.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime + at);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(audioCtx.currentTime + at); o.stop(audioCtx.currentTime + at + dur + 0.02);
  } catch (e) { /* sound is optional */ }
}
const sfx = {
  click: () => tone(660, 0, 0.07, "triangle", 0.06),
  key:   () => tone(880, 0, 0.06, "square", 0.04),
  coin:  () => { tone(1320, 0, 0.1, "triangle"); tone(1760, 0.09, 0.16, "triangle"); },
  open:  () => { tone(523, 0, 0.14, "triangle"); tone(659, 0.1, 0.14, "triangle"); tone(784, 0.2, 0.24, "triangle"); },
  fail:  () => tone(160, 0, 0.28, "sawtooth", 0.07),
  win:   () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.14, 0.34, "triangle", 0.13)),
};

/* ---------- rendering ---------- */
function say(text, mood = "") {
  const m = $("message");
  m.textContent = text;
  m.className = mood;
  if (mood === "bad") { m.style.animation = "none"; void m.offsetWidth; m.style.animation = ""; }
}
function addJournal(html) {
  if (!S.journal.includes(html)) S.journal.push(html);
  renderJournal();
}
function renderJournal() {
  const ul = $("journal");
  ul.innerHTML = S.journal.length
    ? S.journal.map((j) => "<li>" + j + "</li>").join("")
    : '<li class="empty">Clues you notice will be written here.</li>';
  ul.scrollTop = ul.scrollHeight;
}
function renderInventory() {
  const box = $("inventory");
  box.innerHTML = "";
  for (let i = 0; i < 6; i++) {
    const id = S.items[i];
    const d = document.createElement("div");
    if (id) {
      const it = ITEMS[id];
      d.className = "slot filled";
      d.tabIndex = 0;
      d.setAttribute("role", "button");
      d.setAttribute("aria-label", "Examine " + it.name);
      const label = id === "moon-coins" ? it.name + " ×" + S.coins : it.name;
      d.innerHTML = '<span class="icon">' + it.icon + '</span><span class="name">' + label + "</span>";
      const examine = () => { $("inv-detail").textContent = it.detail; sfx.click(); };
      d.addEventListener("click", examine);
      d.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); examine(); } });
    } else {
      d.className = "slot";
      d.innerHTML = '<span class="empty-mark">·</span>';
    }
    box.appendChild(d);
  }
  $("inv-count").textContent = S.items.length + " / 6";
}
function giveItem(id) {
  if (!S.items.includes(id)) S.items.push(id);
  renderInventory();
}
function renderStats() {
  $("stat-time").textContent = fmtTime(S.seconds);
  $("stat-moves").textContent = S.moves;
  $("stat-hints").textContent = S.hintsUsed;
  $("stat-score").textContent = score();
}
const OBJECTIVES = {
  drawer: "Lock 1: open the desk drawer. A clue is hiding in plain sight.",
  cabinet: "Lock 2: the brass key should fit the cabinet padlock.",
  safe: "Lock 3: fit the moon gear and set the safe dials — the stopped clock knows the numbers.",
  door: "The exit door: three engraved plates, three digits — then turn the silver key.",
};
function renderProgress() {
  const order = ["drawer", "cabinet", "safe", "door"];
  const next = S.won ? null : stage();
  document.querySelectorAll("#lock-progress li").forEach((li) => {
    const k = li.dataset.lock;
    li.className = S.flags[k] ? "done" : (k === next ? "next" : "");
    li.textContent = li.textContent.replace(/ ✓$/, "") + (S.flags[k] ? " ✓" : "");
  });
  $("objective").textContent = S.won
    ? "You are out. The vault keeps its secrets — mostly."
    : OBJECTIVES[next];
  renderStats();
}
function renderRoom() {
  const show = (id, on) => { const el = $(id); if (el) el.style.display = on ? "" : "none"; };
  show("drawer-open", S.flags.drawer);
  show("drawer-lock", !S.flags.drawer);
  show("plate-drawer", S.flags.drawer);
  show("cabinet-inside", S.flags.cabinet);
  show("cabinet-doors", !S.flags.cabinet);
  show("cabinet-padlock", !S.flags.cabinet);
  show("plate-cabinet", S.flags.cabinet);
  show("safe-open-glow", S.flags.safe);
  show("plate-safe", S.flags.safe);
  show("door-glow", S.flags.door);
  show("door-panels", !S.flags.door);
  show("coin-shelf", !S.coinSpots.shelf);
  const needle = $("safe-needle");
  if (needle) needle.setAttribute("transform", "rotate(" + (S.flags.safe ? 84 : 0) + " 747 372)");
  document.querySelectorAll(".hotspot").forEach((h) => {
    const done = { desk: S.flags.drawer, cabinet: S.flags.cabinet, safe: S.flags.safe, door: S.flags.door }[h.dataset.id];
    h.classList.toggle("done", !!done);
  });
}
function renderAll() { renderInventory(); renderJournal(); renderProgress(); renderRoom(); }

/* ---------- timer ---------- */
function startTimer() {
  if (timerId || S.won) return;
  timerId = setInterval(() => { S.seconds++; renderStats(); }, 1000);
}
function beginPlay() {
  if (!S.started) { S.started = true; startTimer(); }
}

/* ---------- coins ---------- */
function findCoin(spot, where) {
  if (S.coinSpots[spot]) return false;
  S.coinSpots[spot] = true;
  S.coins++;
  giveItem("moon-coins");
  sfx.coin();
  say("A moon coin glints " + where + "! Collected " + S.coins + " of 3. (+50 pts)", "good");
  renderRoom(); renderStats();
  return true;
}

/* ---------- room interactions ---------- */
function move() { S.moves++; renderStats(); }
function interact(id) {
  if (S.won) return;
  beginPlay();
  move();
  sfx.click();
  if (id === "poster") {
    S.flags.poster = true;
    addJournal("<b>Poster:</b> count the moon sees — ☾☾☾, ⚷, ★★★★.");
    say("The framed poster reads: “Count what the moon sees.” Beneath it: three moons, one key, four stars — in that order.");
  } else if (id === "clock") {
    S.flags.clock = true;
    addJournal("<b>Clock:</b> stopped at <b>7:24</b>.");
    say("The wall clock stopped at 7:24. Someone wanted that time remembered.");
  } else if (id === "window") {
    say("A crescent moon over the rooftops. The window is barred — the door is the only way out.");
  } else if (id === "shelf") {
    if (!findCoin("shelf", "between the locksmithing manuals"))
      say("Manuals on tumblers, wards and moon-phase gearing. Nothing else hides here.");
  } else if (id === "rug") {
    if (!findCoin("rug", "under the rug's crescent border"))
      say("The rug's border repeats moons and stars. Pretty, but no more coins beneath it.");
  } else if (id === "plant") {
    if (!findCoin("plant", "in the plant pot's soil"))
      say("A very patient fern. It has seen every lock in this room opened, and says nothing.");
  } else if (id === "cat") {
    say("A stone cat with amber eyes. Its collar tag reads: “Plates remember. Read them in order.”");
    addJournal("<b>Cat statue:</b> “Plates remember. Read them in order.”");
  } else if (id === "desk") {
    if (S.flags.drawer) say("The open drawer is empty now. Inside its lid, an engraved plate reads: 9.");
    else openCodeModal("drawer");
  } else if (id === "cabinet") {
    if (S.flags.cabinet) say("The cabinet stands open. On its inner door, an engraved plate reads: 6.");
    else if (S.items.includes("brass-key")) openCabinet();
    else { sfx.fail(); say("A stout brass padlock. It wants a key — perhaps the drawer keeps one.", "bad"); }
  } else if (id === "safe") {
    if (S.flags.safe) say("The safe hangs open. On its door, an engraved plate reads: 3.");
    else if (!S.items.includes("moon-gear")) {
      sfx.fail();
      say("The safe dial spins freely and catches on nothing — a gear is missing from its mechanism.", "bad");
      addJournal("<b>Safe:</b> the dial needs a gear before it will bite.");
    } else openSafeModal();
  } else if (id === "door") {
    if (!S.items.includes("silver-key")) {
      sfx.fail();
      say("The exit door has a keypad and a silver keyhole. You have neither the code nor the key — yet.", "bad");
    } else openCodeModal("door");
  }
  renderProgress();
}
function openCabinet() {
  S.flags.cabinet = true;
  giveItem("moon-gear");
  addJournal("<b>Lock 2 plate: 6</b> — moon gear inside.");
  sfx.open();
  say("The brass key turns with a deep clunk. Inside: a brass moon gear — and an engraved plate reading 6.", "good");
  renderAll();
}

/* ---------- code keypad modal (drawer + door) ---------- */
function openCodeModal(kind) {
  modalKind = kind;
  codeEntry = kind === "door" && window.__shotCode ? window.__shotCode : "";
  const isDoor = kind === "door";
  $("modal-title").textContent = isDoor ? "🚪 Exit Door Keypad" : "🗄️ Lock 1 — Desk Drawer";
  $("modal-body").innerHTML =
    '<p class="sub">' + (isDoor
      ? "Three digits, from the three engraved plates — then the silver key turns."
      : "A three-digit code lock. The room itself is showing you the numbers.") + "</p>" +
    '<div class="code-display' + (isDoor ? " door" : "") + '" id="code-display"></div>' +
    '<div class="keypad" id="keypad"></div>' +
    '<p class="modal-note">Type digits on your keyboard, Backspace to erase, Esc to step back.</p>';
  const pad = $("keypad");
  ["1","2","3","4","5","6","7","8","9","C","0","OPEN"].forEach((k) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = k === "C" ? "⌫ Clear" : k;
    if (k === "OPEN") b.className = "open-btn wide";
    if (k === "C") b.className = "wide";
    b.addEventListener("click", () => pressKey(k));
    pad.appendChild(b);
  });
  drawCode();
  $("modal-backdrop").hidden = false;
}
function drawCode() {
  const d = $("code-display");
  if (d) d.textContent = (codeEntry + "···").slice(0, 3);
}
function pressKey(k) {
  sfx.key();
  if (k === "C") codeEntry = "";
  else if (k === "OPEN") { submitCode(); return; }
  else if (codeEntry.length < 3) codeEntry += k;
  drawCode();
}
function submitCode() {
  move();
  if (modalKind === "drawer") {
    if (codeEntry === ANSWERS.drawer) {
      S.flags.drawer = true;
      giveItem("brass-key"); giveItem("torn-note");
      addJournal("<b>Lock 1 plate: 9</b> — brass key + torn note.");
      closeModal(); sfx.open();
      say("3-1-4. The drawer springs open: a brass key, a torn note — and an engraved plate reading 9.", "good");
      $("inv-detail").textContent = ITEMS["torn-note"].detail;
    } else {
      sfx.fail(); codeEntry = ""; drawCode();
      say("The drawer lock clicks and refuses. Count what the moon sees — in order.", "bad");
    }
  } else if (modalKind === "door") {
    if (codeEntry === ANSWERS.door) {
      S.flags.door = true;
      closeModal(); renderAll();
      winGame();
      return;
    }
    sfx.fail(); codeEntry = ""; drawCode();
    say("The keypad buzzes red. Plates remember — read them in the order you opened them.", "bad");
  }
  renderAll();
}

/* ---------- safe dial modal ---------- */
function openSafeModal() {
  modalKind = "safe";
  $("modal-title").textContent = "🔐 Lock 3 — Safe Dial";
  $("modal-body").innerHTML =
    '<p class="sub">The moon gear meshes with a soft tick. Two dials: set them to the time the clock stopped.</p>' +
    '<div class="dial-row">' +
      dialBox("hour", "HOUR") + dialBox("minute", "MINUTES") +
    "</div>" +
    '<div class="keypad"><button type="button" id="safe-open" class="open-btn" style="grid-column:1/-1">Turn the handle</button></div>' +
    '<p class="modal-note">Arrow keys nudge the hour, Shift + arrows the minutes. Esc to step back.</p>';
  $("modal-body").querySelectorAll("[data-dial]").forEach((b) => {
    b.addEventListener("click", () => turnDial(b.dataset.dial, Number(b.dataset.step)));
  });
  $("safe-open").addEventListener("click", submitSafe);
  drawDials();
  $("modal-backdrop").hidden = false;
}
function dialBox(which, label) {
  return '<div class="dial-box"><div class="dial-face"><div class="needle" id="needle-' + which + '"></div><div class="hub"></div></div>' +
    '<div class="dial-value" id="dial-' + which + '">0</div><div class="dial-label">' + label + "</div>" +
    '<div class="dial-btns"><button type="button" data-dial="' + which + '" data-step="-1" aria-label="Decrease ' + label + '">−</button>' +
    '<button type="button" data-dial="' + which + '" data-step="1" aria-label="Increase ' + label + '">+</button></div></div>';
}
function turnDial(which, step) {
  sfx.key();
  if (which === "hour") dial.hour = (dial.hour + step + 12) % 12;
  else dial.minute = (dial.minute + step + 60) % 60;
  drawDials();
}
function drawDials() {
  const h = $("dial-hour"), m = $("dial-minute");
  if (!h) return;
  h.textContent = dial.hour;
  m.textContent = String(dial.minute).padStart(2, "0");
  $("needle-hour").style.transform = "rotate(" + dial.hour * 30 + "deg)";
  $("needle-minute").style.transform = "rotate(" + dial.minute * 6 + "deg)";
}
function submitSafe() {
  move();
  if (dial.hour === ANSWERS.safeHour && dial.minute === ANSWERS.safeMinute) {
    S.flags.safe = true;
    giveItem("silver-key");
    addJournal("<b>Lock 3 plate: 3</b> — silver key inside.");
    closeModal(); sfx.open();
    say("7 — 24. Bolts retract like a held breath released. Inside: the silver key, and a plate reading 3.", "good");
  } else {
    sfx.fail();
    say("The handle turns a quarter inch and stops. The stopped clock is the combination.", "bad");
  }
  renderAll();
}
function closeModal() {
  $("modal-backdrop").hidden = true;
  modalKind = null;
  codeEntry = "";
}

/* ---------- hints, help, win, restart ---------- */
function useHint() {
  if (S.won) return;
  beginPlay();
  const st = stage();
  const level = Math.min(S.hintStage[st] || 0, HINTS[st].length - 1);
  S.hintStage[st] = level + 1;
  S.hintsUsed++;
  S.seconds += 30;
  sfx.click();
  say("💡 Hint: " + HINTS[st][level] + "  (+30s, −60 pts)");
  renderStats();
}
function showOverlay(title, bodyHtml, actions) {
  $("overlay-title").textContent = title;
  $("overlay-body").innerHTML = bodyHtml;
  const box = $("overlay-actions");
  box.innerHTML = "";
  actions.forEach(([label, fn, primary]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label;
    if (primary) b.className = "primary";
    b.addEventListener("click", fn);
    box.appendChild(b);
  });
  $("overlay").hidden = false;
}
function hideOverlay() { $("overlay").hidden = true; }
function showStart() {
  showOverlay("The Moonlit Locksmith",
    "<p>The locksmith has locked you in his moonlit vault — three locks between you and the night air. Every answer is hidden in plain sight.</p>" +
    '<ul class="rules">' +
    "<li>🖱️ <b>Click</b> objects to examine them; hover or Tab to see what can be touched.</li>" +
    "<li>🔢 Keypads take keyboard digits; dials take arrow keys; <b>Esc</b> steps back.</li>" +
    "<li>📓 Clues are written into your journal. <b>H</b> asks for a hint (it costs time and points).</li>" +
    "<li>🪙 Three moon coins are hidden in the room for a better rating.</li></ul>",
    [["🔓 Start escaping", () => { hideOverlay(); beginPlay(); say("Moonlight, three locks, and a door that will not budge. The poster looks smug. Start there — or anywhere."); }, true]]);
}
function showHelp() {
  const wasStarted = S.started;
  showOverlay("How to play",
    '<ul class="rules">' +
    "<li>🖱️ Click the poster, clock, desk, cabinet, safe, door and curiosities.</li>" +
    "<li>🎒 Found items land in your inventory and are used automatically on the right lock. Click an item to re-read it.</li>" +
    "<li>📓 The journal records every clue and every engraved plate number, in order.</li>" +
    "<li>⌨️ Digits + Backspace on keypads, arrows on dials, <b>H</b> hint, <b>Esc</b> close.</li>" +
    "<li>🏆 Faster, fewer moves, fewer hints and more moon coins mean a better rating.</li></ul>",
    [["Back to the vault", () => { hideOverlay(); if (!wasStarted) showStart(); }, true]]);
}
function rating() {
  const sc = score();
  if (sc >= 850) return ["S", "Master of the Moonlit Vault"];
  if (sc >= 700) return ["A", "Locksmith's Rival"];
  if (sc >= 520) return ["B", "Steady Hands"];
  if (sc >= 340) return ["C", "Out, Eventually"];
  return ["D", "The Cat Helped"];
}
function winGame() {
  S.won = true;
  if (timerId) { clearInterval(timerId); timerId = null; }
  sfx.win();
  say("9-6-3, and the silver key turns. Cold night air, rooftops, freedom. You are out!", "good");
  renderAll();
  const [grade, title] = rating();
  showOverlay("🌙 You escaped!",
    '<div class="rating">' + grade + "</div><p><b>" + title + "</b> — the vault door swings wide under the crescent moon.</p>" +
    '<div class="win-stats">' +
    "<div><span>TIME</span><strong>" + fmtTime(S.seconds) + "</strong></div>" +
    "<div><span>MOVES</span><strong>" + S.moves + "</strong></div>" +
    "<div><span>HINTS</span><strong>" + S.hintsUsed + "</strong></div>" +
    "<div><span>COINS</span><strong>" + S.coins + " / 3</strong></div>" +
    "<div><span>SCORE</span><strong>" + score() + "</strong></div></div>",
    [["↺ Escape again", restart, true]]);
}
function restart() {
  const sound = S.sound;
  S = freshState();
  S.sound = sound;
  dial = { hour: 0, minute: 0 };
  if (timerId) { clearInterval(timerId); timerId = null; }
  closeModal(); hideOverlay();
  $("inv-detail").textContent = "Click an item to examine it. Items are used automatically on the right lock.";
  renderAll();
  showStart();
}

/* ---------- wiring ---------- */
function buildHotspots() {
  const box = $("hotspots");
  HOTSPOTS.forEach((h) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hotspot";
    b.dataset.id = h.id;
    b.setAttribute("aria-label", h.label);
    b.style.left = h.x + "%"; b.style.top = h.y + "%";
    b.style.width = h.w + "%"; b.style.height = h.h + "%";
    b.innerHTML = '<span class="tag">' + h.label + "</span>";
    b.addEventListener("click", () => interact(h.id));
    box.appendChild(b);
  });
}
document.addEventListener("keydown", (e) => {
  if (modalKind === "drawer" || modalKind === "door") {
    if (/^[0-9]$/.test(e.key)) pressKey(e.key);
    else if (e.key === "Backspace") { codeEntry = codeEntry.slice(0, -1); drawCode(); }
    else if (e.key === "Enter") submitCode();
    else if (e.key === "Escape") closeModal();
    return;
  }
  if (modalKind === "safe") {
    const which = e.shiftKey ? "minute" : "hour";
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); turnDial(which, 1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); turnDial(which, -1); }
    else if (e.key === "Enter") submitSafe();
    else if (e.key === "Escape") closeModal();
    return;
  }
  if (e.key === "h" || e.key === "H") useHint();
  else if (e.key === "?") showHelp();
  else if (e.key === "Escape") hideOverlay();
});
$("modal-close").addEventListener("click", closeModal);
$("modal-backdrop").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeModal(); });
$("btn-hint").addEventListener("click", useHint);
$("btn-help").addEventListener("click", showHelp);
$("btn-restart").addEventListener("click", restart);
$("btn-sound").addEventListener("click", () => {
  S.sound = !S.sound;
  $("btn-sound").textContent = S.sound ? "♪ Sound on" : "♪ Sound off";
  $("btn-sound").setAttribute("aria-pressed", String(S.sound));
  if (S.sound) sfx.click();
});

/* ---------- screenshot states (?shot=start|play|keypad|win) ---------- */
function presetJournal() {
  S.journal = [
    "<b>Poster:</b> count the moon sees — ☾☾☾, ⚷, ★★★★.",
    "<b>Clock:</b> stopped at <b>7:24</b>.",
    "<b>Lock 1 plate: 9</b> — brass key + torn note.",
  ];
}
function applyShot(shot) {
  if (shot === "start") { renderAll(); showStart(); return; }
  S.started = true;
  S.flags.poster = S.flags.clock = S.flags.drawer = true;
  S.items = ["brass-key", "torn-note", "moon-coins"];
  S.coins = 1; S.coinSpots.shelf = true;
  presetJournal();
  if (shot === "play") {
    S.seconds = 222; S.moves = 14;
    renderAll();
    say("3-1-4. The drawer springs open: a brass key, a torn note — and an engraved plate reading 9.", "good");
    $("inv-detail").textContent = ITEMS["torn-note"].detail;
    return;
  }
  S.flags.cabinet = S.flags.safe = true;
  S.items = ["brass-key", "torn-note", "moon-gear", "silver-key", "moon-coins"];
  S.coins = 2; S.coinSpots.rug = true;
  S.journal.push(
    "<b>Lock 2 plate: 6</b> — moon gear inside.",
    "<b>Lock 3 plate: 3</b> — silver key inside.",
  );
  if (shot === "keypad") {
    S.seconds = 408; S.moves = 27; S.hintsUsed = 1;
    renderAll();
    say("Two plates down, one to go: 9, 6, 3. The silver key waits for the keypad to agree.", "good");
    window.__shotCode = "96";
    openCodeModal("door");
    return;
  }
  if (shot === "win" || shot === "end") {
    S.flags.door = true; S.coins = 3; S.coinSpots.plant = true;
    S.seconds = 452; S.moves = 31; S.hintsUsed = 1;
    renderAll();
    winGame();
  }
}

/* ---------- self-test hook (logic only, no UI) ---------- */
window.__escapeTest = function () {
  const checks = {
    drawerCodeFromPoster: ANSWERS.drawer === "3" + "1" + "4",
    safeFromClock: ANSWERS.safeHour === 7 && ANSWERS.safeMinute === 24,
    doorFromPlates: ANSWERS.door === "9" + "6" + "3",
    hintsCoverStages: ["drawer", "cabinet", "safe", "door"].every((k) => HINTS[k].length === 3),
    hotspotsCoverRoom: HOTSPOTS.length >= 10,
    itemsDefined: Object.keys(ITEMS).length === 5,
  };
  checks.all = Object.values(checks).every(Boolean);
  return checks;
};

buildHotspots();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot) applyShot(shot);
else { renderAll(); showStart(); }
if (params.get("autotest")) {
  const r = window.__escapeTest();
  document.title = "AUTOTEST " + (r.all ? "PASS" : "FAIL") + " " + JSON.stringify(r);
  say("Autotest: " + JSON.stringify(r), r.all ? "good" : "bad");
}
