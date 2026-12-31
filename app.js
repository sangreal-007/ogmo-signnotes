// Ogmo SignNotes: one laptop, one Sign-Speak realtime session (ASL from the camera + speech from the mic),
// a live conversation guests can follow by QR code, then editable notes saved in this browser.
const API = "https://api.sign-speak.com";
const RELAY = "https://ntfy.sh"; // guests read the room from here; the host writes through /api/relay
const $ = (id) => document.getElementById(id);
const clock = (d = new Date()) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// ---------- Settings (saved in this browser) ----------
const settings = Object.assign(
  { size: "m", showTimes: true, showNames: true, voiceOut: true, voice: "female", signMode: "auto", keepOriginal: false, otherLang: "es", hostName: "", cam: "bl", camW: 320 },
  JSON.parse(localStorage.getItem("signnotes.settings") || "{}"),
  { showNames: true, showTimes: true }, // always shown now
);
function pickIn(control, key, value) {
  for (const b of $(control).children) b.setAttribute("aria-checked", String(b.dataset[key] === value));
}
if (!localStorage.getItem("signnotes.v16")) { settings.keepOriginal = false; localStorage.setItem("signnotes.v16", "1"); } // translation off by default
function applySettings() {
  document.documentElement.dataset.size = settings.size;
  document.body.classList.toggle("hide-times", !settings.showNames);
  document.body.classList.toggle("hide-names", !settings.showNames);
  pickIn("sizeControl", "size", settings.size);
  $("live").style.setProperty("--camw", `${settings.camW}px`);
  pickIn("voiceControl", "voice", settings.voice);
  pickIn("signModeControl", "mode", settings.signMode);
  $("signModeHint").textContent = settings.signMode === "auto" ? "Starts when hands move" : "Press Sign or Space before signing";
  $("voiceOut").checked = settings.voiceOut;
  $("voiceRow").hidden = !settings.voiceOut;
  $("keepOriginal").checked = $("popOriginal").checked = settings.keepOriginal;
  $("popVoiceOut").checked = settings.voiceOut;
  $("otherLang").value = settings.otherLang;
  if (document.activeElement !== $("hostName")) $("hostName").value = settings.hostName;
  localStorage.setItem("signnotes.settings", JSON.stringify(settings));
}
const segmented = (id, key, prop) => ($(id).onclick = (e) => { if (e.target.dataset[key]) { settings[prop] = e.target.dataset[key]; applySettings(); } });
segmented("sizeControl", "size", "size");
segmented("voiceControl", "voice", "voice");
segmented("signModeControl", "mode", "signMode");
$("signModeControl").addEventListener("click", () => updateSignUi());
$("voiceOut").onchange = (e) => { settings.voiceOut = e.target.checked; applySettings(); };
$("keepOriginal").onchange = $("popOriginal").onchange = (e) => { settings.keepOriginal = e.target.checked; applySettings(); };
$("otherLang").onchange = (e) => { settings.otherLang = e.target.value; applySettings(); };
$("popVoiceOut").onchange = (e) => { settings.voiceOut = e.target.checked; applySettings(); };
$("hostName").oninput = (e) => { settings.hostName = e.target.value.trim(); applySettings(); refreshMentions(); };
$("settingsBtn").onclick = () => $("settingsSheet").showModal();
// Toolbar menus drop down under their button, right-aligned like macOS.
for (const [btn, menu] of [["shareMenuBtn", "shareMenu"], ["moreMenuBtn", "moreMenu"]]) {
  $(btn).addEventListener("click", () => {
    const r = $(btn).getBoundingClientRect();
    Object.assign($(menu).style, { top: `${r.bottom + 6}px`, right: `${innerWidth - r.right}px`, left: "auto", bottom: "auto" });
  });
}

// ---------- Saved meetings and people ----------
const loadMeetings = () => JSON.parse(localStorage.getItem("signnotes.meetings") || "[]");
const storeMeetings = (all) => localStorage.setItem("signnotes.meetings", JSON.stringify(all));
// A finished meeting waiting on first visit, so the home and review screens have something to show.
const WELCOME_LINES = [
  ["voice", "Daria", "Hi, I'm Daria. Welcome to Ogmo SignNotes, and thanks for stopping by."],
  ["voice", "Daria", "A bit about me: I'm an alumna of the Apple Academy and the Apple Entrepreneurship Institute, a huge tech enthusiast and an accessibility advocate."],
  ["asl", "Sam", "What is Ogmo?"],
  ["voice", "Daria", "Ogmo is the app I'm building: live captions and notes for Deaf and hard of hearing students in academies and universities."],
  ["voice", "Daria", "So much of class happens out loud: the lecture, the questions, the side comments. I want accessible notes to be as natural a part of the room as the whiteboard."],
  ["asl", "Sam", "Why does it matter to you?"],
  ["voice", "Daria", "It's all inspired by my cousin. We grew up together, and I saw first-hand how much gets lost when everyone in the room just talks."],
  ["voice", "Daria", "Ogmo already turns speech into captions and notes. What was missing was the other direction: the Deaf student's own voice, in ASL."],
  ["voice", "Daria", "That's why Sign-Speak caught my attention. I love what they're doing, and it really resonates with me."],
  ["voice", "Daria", "I decided to join the IRIS 5 Hackathon just two days before the deadline, and I still wanted to submit. SignNotes is what I built in those two days."],
  ["asl", "Sam", "What can it do?"],
  ["voice", "Daria", "Signing becomes captions and is read aloud. Speech becomes captions, with the original language shown. Guests follow on their phones, and afterwards everyone gets the same notes."],
  ["voice", "Daria", "Next, I'm bringing this back into Ogmo for the classroom: lectures, study groups and office hours."],
  ["voice", "Daria", "Press Try a Sample Meeting to see it in action, or New Meeting to sign to your camera. Enjoy, and thank you!"],
];
const WELCOME = {
  id: "welcome", title: "Welcome · Hello from Daria", date: "2026-12-30T21:00:00.000Z", duration: 150,
  participants: ["Daria", "Sam"], names: { asl: "Sam", voice: "Daria" },
  lines: WELCOME_LINES.map(([mode, who, text], i, all) => ({ id: `welcome-${i}`, seq: i + 1, mode, who, text, final: true, time: "9:00 PM",
    at: 1 + all.slice(0, i).reduce((s, l) => s + l[2].split(" ").length * 0.4 + 1, 0) })),
  notes: `# Welcome · Hello from Daria

## Summary
- Daria is an Apple Academy and Apple Entrepreneurship Institute alumna, a tech enthusiast and an accessibility advocate.
- She is building Ogmo, a live captioning and note-taking app for Deaf and hard of hearing students in academies and universities. The goal: accessible notes as natural a part of class as the whiteboard.
- Ogmo is inspired by Daria's cousin, who she grew up with.
- Ogmo already turns speech into captions and notes. What was missing was the Deaf student's own voice in ASL.
- Sign-Speak's work resonated with her, so she joined the IRIS 5 Hackathon two days before the deadline and built SignNotes in those two days.
- SignNotes puts ASL and speech in one live conversation: signing becomes captions and speech, speech becomes captions with the original language, guests follow on their phones, and everyone gets the same notes.
- Next, SignNotes comes back into Ogmo for lectures, study groups and office hours.

## Decisions
- Submit to IRIS 5, even with only two days to build.
- Bring ASL support into Ogmo for the classroom.

## Action items
- [ ] You: Press Try a Sample Meeting to see signing, speech and Spanish in one meeting.
- [ ] You: Start a New Meeting and sign to your camera.
- [ ] Daria: Bring SignNotes into Ogmo for lectures and study groups.

## Open questions
- Which classroom should be the first to try Ogmo with ASL?`,
};
if (!localStorage.getItem("signnotes.welcome2")) { // bump the key when WELCOME changes
  storeMeetings([...loadMeetings().filter((m) => m.id !== "welcome"), WELCOME]);
  localStorage.setItem("signnotes.welcome2", "1");
}
function saveMeeting(m) { storeMeetings([m, ...loadMeetings().filter((x) => x.id !== m.id)]); }
function deleteMeeting(m) {
  if (!confirm(`Delete "${m.title || "Untitled meeting"}"? Its notes and transcript will be removed from this browser.`)) return false;
  storeMeetings(loadMeetings().filter((x) => x.id !== m.id));
  return true;
}
// ---------- Toast with undo ----------
let toastTimer, toastUndo;
function toast(text, undo) {
  $("toastText").textContent = text;
  $("toastUndo").hidden = !undo;
  toastUndo = undo;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 5000);
}
$("toastUndo").onclick = () => { toastUndo?.(); $("toast").hidden = true; };

// ---------- Views ----------
const views = ["home", "live", "review", "join"];
function show(view, topTitle = "") {
  for (const v of views) $(v).hidden = v !== view;
  $("topTitle").textContent = topTitle;
  $("topTitle").classList.toggle("is-live", view === "live");
  for (const b of document.querySelectorAll(".top-actions [data-view]")) b.hidden = b.dataset.view !== view;
  $("settingsBtn").hidden = view === "live" || view === "review"; // text options live in "Aa" there
}
$("homeLink").onclick = () => { if (!pc || confirm("Leave this meeting? It will not be saved.")) location.href = "/"; };
// New Meeting starts right away. The Mac's owner signs; their name is asked once.
// Intro: sign, talk, translate, invite, notes, speakers, your name. Shown on first visit, before the first meeting, or from "How it works".
let introStep = 0, introThenStart = false;
const LAST = 6;
function intro(step = 0, thenStart = false) {
  introThenStart = thenStart;
  $("firstName").value = settings.hostName;
  goIntro(step);
  if (!$("intro").open) $("intro").showModal();
}
function goIntro(step) {
  introStep = step;
  document.querySelectorAll(".intro-step").forEach((s) => s.classList.toggle("active", +s.dataset.step === step));
  [...$("introDots").children].forEach((d, i) => d.classList.toggle("on", i === step));
  $("introNext").textContent = step < LAST ? "Next" : introThenStart ? "Start Meeting" : "Done";
  $("introSkip").textContent = step ? "Back" : "Skip";
  if (step === LAST) setTimeout(() => $("firstName").focus(), 50);
}
function finishIntro() {
  settings.hostName = $("firstName").value.trim() || settings.hostName || "Signer";
  applySettings();
  localStorage.setItem("signnotes.intro", "1");
  $("intro").close();
  if (introThenStart) start();
}
$("introNext").onclick = () => (introStep < LAST ? goIntro(introStep + 1) : finishIntro());
$("introSkip").onclick = () => (introStep ? goIntro(introStep - 1) : finishIntro()); // Skip really skips; name can be set in Settings
// Swipe (touch or trackpad drag) and arrow keys move between steps.
{
  let x0 = null;
  $("intro").addEventListener("pointerdown", (e) => { if (e.target.tagName !== "INPUT") x0 = e.clientX; });
  $("intro").addEventListener("pointerup", (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) goIntro(Math.max(0, Math.min(LAST, introStep + (dx < 0 ? 1 : -1))));
  });
  let wheelLock = 0;
  $("intro").addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) < 30 || Math.abs(e.deltaX) < Math.abs(e.deltaY) || Date.now() < wheelLock) return;
    wheelLock = Date.now() + 600;
    goIntro(Math.max(0, Math.min(LAST, introStep + (e.deltaX > 0 ? 1 : -1))));
  });
  $("intro").addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.key === "ArrowRight") goIntro(Math.min(LAST, introStep + 1));
    if (e.key === "ArrowLeft") goIntro(Math.max(0, introStep - 1));
  });
}
$("introDots").onclick = (e) => { const i = [...$("introDots").children].indexOf(e.target); if (i >= 0) goIntro(i); };
$("introForm").onsubmit = (e) => { e.preventDefault(); finishIntro(); };
$("intro").addEventListener("cancel", () => localStorage.setItem("signnotes.intro", "1"));
$("howBtn").onclick = () => intro(0);
// New Meeting starts right away once we know who signs on this Mac.
$("newMeetingBtn").onclick = () => (settings.hostName ? start() : intro(localStorage.getItem("signnotes.intro") ? LAST : 0, true));
$("sampleBtn").onclick = () => sampleMeeting();

// "Today, 12:21 PM" / "Yesterday, 9:05 AM" / "Mon, 9:05 AM" / "Dec 12"
function when(iso) {
  const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  if (days === 0) return `Today, ${clock(d)}`;
  if (days === 1) return `Yesterday, ${clock(d)}`;
  if (days < 7) return `${d.toLocaleDateString([], { weekday: "long" })}, ${clock(d)}`;
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

const dayOf = (iso) => { const w = when(iso); return w.includes(",") && !/^\w{3} \d/.test(w) ? w.split(",")[0] : w; };
let selecting = false;
const selected = new Set();
function renderHome() {
  const meetings = loadMeetings();
  const h = new Date().getHours();
  $("greeting").textContent = `${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}${settings.hostName ? `, ${settings.hostName}` : ""}`;
  // Personal stats, Wispr Flow style: time in meetings, words signed, words spoken, meetings this week.
  const words = (mode) => meetings.reduce((s, m) => s + m.lines.filter((l) => l.mode === mode).reduce((w, l) => w + l.text.split(/\s+/).filter(Boolean).length, 0), 0);
  const mins = Math.round(meetings.reduce((t, m) => t + (m.duration || 0), 0) / 60);
  const time = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  const week = meetings.filter((m) => Date.now() - new Date(m.date) < 7 * 864e5).length;
  $("stats").replaceChildren(
    ...[["⏱", time, "in meetings"], ["✋", words("asl").toLocaleString(), "words signed"], ["💬", words("voice").toLocaleString(), "words spoken"], ["🗓", week, "this week"]].map(([icon, n, label]) =>
      el("div", { className: "stat" }, el("b", {}, el("i", { textContent: icon }), ` ${n}`), el("span", { textContent: label }))),
  );
  // Open action items from every meeting's notes (Granola-style "what's next").
  const todos = meetings.flatMap((m) => (m.notes || "").split("\n").filter((l) => /^\s*- \[ \]/.test(l)).map((l) => ({ m, raw: l, text: l.replace(/^\s*- \[ \]\s*/, "").replace(/\*\*/g, "").trim() })))
    .filter((t) => t.text && !/^(none|n\/a)\W*$/i.test(t.text));
  $("todoEmpty").hidden = todos.length > 0;
  $("todoList").replaceChildren(...todos.map((t) => el("li", {},
    el("button", { className: "tick", ariaLabel: `Mark done: ${t.text}`, title: "Mark as done", onclick: () => {
      t.m.notes = t.m.notes.replace(t.raw, t.raw.replace("- [ ]", "- [x]"));
      saveMeeting(t.m);
      toast("Marked as done", () => { t.m.notes = t.m.notes.replace(t.raw.replace("- [ ]", "- [x]"), t.raw); saveMeeting(t.m); renderHome(); });
      renderHome();
    } }),
    el("button", { className: "todo-open", onclick: () => openReview(t.m) }, el("span", { textContent: t.text }), el("small", { textContent: t.m.title || "Meeting" })))));
  const q = $("search").value.trim().toLowerCase();
  const shown = meetings.filter((m) => !q || [m.title, m.notes, ...m.lines.map((l) => l.text)].join(" ").toLowerCase().includes(q));
  $("emptyState").hidden = shown.length > 0;
  $("emptyState").textContent = meetings.length ? "No meetings match your search." : "No meetings yet. Press New Meeting to start one.";
  $("selectBtn").hidden = !meetings.length;
  $("selectBtn").textContent = selecting ? "Cancel" : "Select";
  $("bulkBar").hidden = !selecting;
  bulkCount();
  $("meetingList").classList.toggle("selecting", selecting);
  const groups = new Map();
  for (const m of shown) { const d = dayOf(m.date); groups.set(d, [...(groups.get(d) || []), m]); }
  $("meetingList").replaceChildren(...[...groups].map(([day, list]) => el("div", { className: "day" },
    el("p", { className: "day-label", textContent: day }),
    el("ul", { className: "meeting-list" }, ...list.map((m) => {
      const summary = (m.notes || "").split("\n").find((l) => /^[-*] /.test(l.trim()))?.trim().replace(/^[-*] (\[.\] )?/, "").replace(/\*\*/g, "") || m.lines[0]?.text || "";
      const box = el("input", { type: "checkbox", className: "pick", checked: selected.has(m.id), ariaLabel: `Select ${m.title}` });
      box.onchange = () => { box.checked ? selected.add(m.id) : selected.delete(m.id); bulkCount(); };
      const people = (m.participants || []).length;
      const pen = el("span", { className: "pen", title: "Rename", ariaHidden: "true", innerHTML: PEN }); // inside the card button, so mouse only; rename by keyboard from the meeting's title
      pen.onclick = (e) => { e.stopPropagation(); rowMeeting = { m, title: open.querySelector(".t") }; renameRow(); };
      const open = el("button", { className: "open", onclick: () => (selecting ? (box.checked = !box.checked, box.onchange()) : openReview(m)) },
        el("span", { className: "tline" }, el("span", { className: "t", textContent: m.title || "Untitled meeting" }), pen),
        el("span", { className: "d", textContent: clock(new Date(m.date)) }),
        el("span", { className: "len", textContent: `${people} ${people === 1 ? "speaker" : "speakers"} · ${Math.max(1, Math.round((m.duration || 0) / 60))} min` }),
        el("span", { className: "s", textContent: summary }));
      return el("li", {}, box, open);
    })))));
  show("home");
}
function bulkCount() {
  $("bulkCount").textContent = selected.size ? `${selected.size} Selected` : "Select Items";
  $("bulkDownload").disabled = $("bulkDelete").disabled = !selected.size;
}
$("search").oninput = renderHome;
$("selectBtn").onclick = () => { selecting = !selecting; selected.clear(); renderHome(); };
$("bulkAll").onclick = () => { loadMeetings().forEach((m) => selected.add(m.id)); renderHome(); };
$("bulkDelete").onclick = () => {
  if (!selected.size || !confirm(`Delete ${selected.size} meeting${selected.size > 1 ? "s" : ""}? Their notes and transcripts will be removed from this browser.`)) return;
  storeMeetings(loadMeetings().filter((m) => !selected.has(m.id)));
  selecting = false; selected.clear(); renderHome();
};
$("bulkDownload").onclick = () => {
  const picked = loadMeetings().filter((m) => selected.has(m.id));
  if (picked.length) download("ogmo-meetings.md", picked.map((m) => m.notes || `# ${m.title}`).join("\n\n---\n\n"));
};

let rowMeeting;
$("rowDeleteBtn").onclick = () => { $("rowMenu").hidePopover(); if (deleteMeeting(rowMeeting.m)) renderHome(); };
const PEN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m11.3 1.8 2.9 2.9-8.6 8.6H2.7v-2.9z"/></svg>';
$("renameMeetingBtn").onclick = () => { $("rowMenu").hidePopover(); renameRow(); };
function renameRow() {
  const { m, title } = rowMeeting;
  title.contentEditable = "plaintext-only";
  title.focus();
  getSelection().selectAllChildren(title);
  const stop = (e) => e.stopPropagation();
  title.addEventListener("click", stop);
  title.onkeydown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); title.blur(); }
    if (e.key === "Escape") { title.textContent = m.title || "Untitled meeting"; title.blur(); }
    e.stopPropagation();
  };
  title.onblur = () => {
    title.contentEditable = "false";
    title.removeEventListener("click", stop);
    const t = title.textContent.trim();
    if (t && t !== m.title) { m.title = t; saveMeeting(m); }
    title.textContent = m.title || "Untitled meeting";
  };
};

// ---------- Conversation lines (shared by live, review and guest views) ----------
let meeting = null;
const nodes = new Map(); // line id -> <li> in the current feed

function mentionsHost(entry) {
  const name = settings.hostName.trim();
  if (!name || entry.who === name) return false;
  return new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(entry.text);
}
function refreshMentions() {
  if (!meeting) return;
  for (const l of meeting.lines) nodes.get(l.id)?.classList.toggle("mention", mentionsHost(l));
}

// Each person gets their own color bar, like Ogmo.
// Apple system colors: accessible text shade + vivid bar.
// The signer is always Ogmo purple; voices get the other colors, so the two never match even with the same name.
const SIGNER_COLOR = ["#2e2a7a", "#6c69b4"];
const PERSON_COLORS = [["#935e27", "#d08a45"], ["#207936", "#34c759"], ["#0062cc", "#0a84ff"], ["#00758a", "#30b0c7"], ["#ac4e38", "#e2673f"], ["#00796b", "#00c7be"]];
function paint(node, name, mode = "voice") {
  const [c, cb] = mode === "asl" ? SIGNER_COLOR : colorFor(name);
  node.style.setProperty("--c", c);
  node.style.setProperty("--cb", cb);
}
function colorFor(name) {
  const list = [...new Set((meeting?.lines ?? []).filter((l) => l.mode === "voice").map((l) => l.who))];
  let i = list.indexOf(name);
  if (i < 0) i = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  return PERSON_COLORS[i % PERSON_COLORS.length];
}
const elapsed = (sec) => {
  const t = Math.max(0, Math.round(sec));
  const ms = `${String(Math.floor(t / 60) % 60).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  return t < 3600 ? ms.replace(/^0/, "") : `${Math.floor(t / 3600)}:${ms}`;
};
// Highlight questions and sentences that mention you.
function setText(span, entry) {
  const name = settings.hostName.trim();
  const re = name && entry.who !== name ? new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i") : null;
  // Questions are highlighted; your name is bold wherever it is mentioned.
  const bold = (p) => (re ? p.split(new RegExp(`(${re.source})`, "i")).map((t, j) => (j % 2 ? el("b", { textContent: t }) : t)) : [p]);
  const parts = entry.text.split(/(?<=[.!?])\s+/);
  span.replaceChildren(...parts.flatMap((p, i) => {
    const node = entry.final && p.trim().endsWith("?") ? el("mark", {}, ...bold(p)) : bold(p);
    return i ? [" ", node].flat() : [node].flat();
  }));
}

function lineNode(entry, { editable, deletable }) {
  const li = el("li", { className: entry.mode });
  paint(li, entry.who, entry.mode);
  li.dataset.id = entry.id;
  li.dataset.seq = entry.seq ?? 0;
  li.dataset.key = entry.mode + entry.who;
  let who;
  if (deletable) {
    who = el("span", { textContent: entry.who });
    if (entry.mode === "voice") {
      const pen = el("button", { className: "pen", type: "button", title: "Rename speaker", ariaLabel: `Rename ${entry.who}`, innerHTML: PEN, onclick: () => {
        who.contentEditable = "plaintext-only";
        who.focus();
        getSelection().selectAllChildren(who);
        who.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); who.blur(); } if (e.key === "Escape") { who.textContent = entry.who; who.blur(); } };
        who.onblur = () => { who.contentEditable = "false"; renameSpeaker(entry.who, who.textContent.trim()); };
      } });
      who = el("span", { className: "who-wrap" }, who, pen);
      who.querySelector("span").classList.add("who");
    }
  } else if (editable) {
    who = el("select", { ariaLabel: "Who said this" });
    who.onchange = () => {
      const v = who.value;
      entry.who = v;
      li.dataset.key = entry.mode + v;
      paint(li, v, entry.mode);
      group(li.parentElement);
      fillWho(who, entry);
      li.classList.toggle("mention", mentionsHost(entry));
      changed(entry);
    };
    fillWho(who, entry);
  } else {
    who = el("span", { textContent: entry.who });
  }
  if (!who.classList.contains("who-wrap")) who.classList.add("who");
  const head = el("div", { className: "head" }, who, el("span", { className: "time", textContent: (sec => sec != null ? elapsed(sec) : entry.time)(entry.at ?? (entry.t0 > 0 ? entry.t0 : null)), title: entry.time }));
  if (entry.check) head.append(checkChip());
  li.append(head);
  if (entry.original) li.append(el("span", { className: "orig" }, el("b", { className: "lang", textContent: entry.lang || "Original" }), entry.original));
  else if (entry.origPending) li.append(el("span", { className: "orig pending", ariaLabel: "Transcribing original language" }, el("i"), el("i"), el("i")));
  const text = el("span", { className: "text" });
  setText(text, entry);
  li.append(text);
  if (entry.check) li.append(checkNote(entry));
  li.classList.toggle("interim", !entry.final);
  li.classList.toggle("mention", mentionsHost(entry));
  return li;
}
function checkChip() {
  const tip = "The sign reading changed a “not”, a number or a date while it was being read. Confirm this line with the signer.";
  return el("span", { className: "check", textContent: "Check", title: tip, ariaLabel: `Check: ${tip}` });
}
// Says on the line itself why it is marked, so nobody has to hover the chip.
function checkNote(entry) {
  return el("span", { className: "check-note", textContent: entry.was
    ? `First read as “${entry.was.trim().replace(/[.,!?]+$/, "")}”. Ask ${entry.who} which one they meant.`
    : `The sign reading wasn't sure. Ask ${entry.who} to confirm.` });
}
function fillWho(select, entry) {
  const names = [...new Set([...meeting.participants, entry.who])];
  select.replaceChildren(...names.map((n) => new Option(n, n, false, n === entry.who)));
}
function changed(entry) {
  publish({ type: "line", entry });
  if (!$("review").hidden) saveMeeting(meeting);
}

// Consecutive lines from the same person read as one block (name shown once).
function group(feed) {
  if (!feed) return;
  let prev = null, run = 0;
  for (const li of feed.children) {
    const key = li.classList.contains("marker") || li.classList.contains("typing") ? null : li.dataset.key;
    run = key && key === prev && run < 3 ? run + 1 : 1; // show the name again every 3 lines
    li.classList.toggle("cont", run > 1);
    prev = key;
  }
}
// Insert by sequence number so late or reordered messages land in the right place.
function insertBySeq(feed, li) {
  const after = [...feed.children].find((c) => Number(c.dataset.seq) > Number(li.dataset.seq));
  feed.insertBefore(li, after || null);
  group(feed);
}
// Follow new lines only when the reader is already at the bottom.
const nearBottom = (n) => n.scrollHeight - n.scrollTop - n.clientHeight < 160;
function follow(n, wasNear, jumpBtn) {
  if (wasNear) n.scrollTop = n.scrollHeight;
  else if (jumpBtn) jumpBtn.hidden = false;
}

// ---------- Live meeting ----------
let pc, events, stream, activity = false, signing = false, paused = false, signPaused = false, autoStop, startedAt = 0, timerId, lineSeq = 0;

$("endBtn").onclick = () => $("endSheet").showModal();
$("endForm").onsubmit = (e) => { if (e.submitter?.value === "end") endMeeting(); };
$("signBtn").onclick = () => toggleSigning();
$("pauseBtn").onclick = togglePause;
$("inviteBtn").onclick = openShare;
$("jumpBtn").onclick = () => { $("stage").scrollTo({ top: $("stage").scrollHeight, behavior: "smooth" }); $("jumpBtn").hidden = true; };
$("stage").onscroll = () => { if (nearBottom($("stage"))) $("jumpBtn").hidden = true; };
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && (settings.signMode === "tap" || !activity) && pc && !paused && !signPaused && !e.target.closest("input, textarea, select, [contenteditable=true], button")) { e.preventDefault(); toggleSigning(); }
});

function status(text) { $("status").textContent = text; }
function send(msg) { if (events?.readyState === "open") events.send(JSON.stringify({ event_id: crypto.randomUUID(), ...msg })); }
function indicator(id, on) { $(id).classList.toggle("on", on); }

function beginMeeting() {
  const me = settings.hostName || "Signer", now = new Date();
  meeting = {
    id: crypto.randomUUID(),
    title: `Meeting · ${now.toLocaleDateString([], { month: "short", day: "numeric" })}, ${clock(now)}`,
    autoTitle: true, // replaced by the notes' title at the end
    date: now.toISOString(),
    duration: 0,
    participants: [me, "Speaker"],
    names: { asl: me, voice: "Speaker" },
    lines: [],
    notes: null,
    room: "signnotes-" + crypto.randomUUID().replace(/-/g, "").slice(0, 20),
    broadcasting: true,
  };
  lineSeq = 0;
  nodes.clear();
  $("feed").replaceChildren();
  $("camTile").className = `cam ${settings.cam}`;
  $("camTile").style.width = `${settings.camW}px`;
  $("live").dataset.cam = settings.cam; // the conversation column moves aside for the camera
  $("live").style.setProperty("--camw", `${settings.camW}px`);
  show("live", meeting.title);
  publish({ type: "meta", title: meeting.title, names: meeting.names });
}

async function start() {
  beginMeeting();
  $("camTile").classList.remove("sample");
  $("camOff").textContent = "Signing paused";
  $("camOff").hidden = true;
  try {
    const sessionReq = fetch("/api/session", { method: "POST" }); // mint the session while the camera opens
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: { width: 640, height: 480 },
    });
    $("selfView").srcObject = stream;
    status("Connecting…");
    const res = await sessionReq;
    const session = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(res.status === 429 || res.status >= 500 ? "Sign-Speak is busy right now. Try again in a minute." : "the sign language service refused the session.");
    activity = session.activity;
    await connect(session.client_secret, session.ice_servers);
  } catch (e) {
    status(`Could not start: ${e.message}`);
  }
}

// Sample meeting: replays a recorded team meeting through the same caption, voice-out and notes
// pipeline, so people who don't sign (e.g. judges) can see the whole flow without a camera.
// Sam is Deaf and signs; Sign-Speak's avatar plays him (avatar/sam-N.mp4, one clip per ASL line).
const SAMPLE = [
  ["voice", "Maya", "Morning, everyone. First up is the launch date. Sam, where are we with the app review?"],
  ["asl", "Sam", "We passed the review yesterday. We are ready to launch."],
  ["voice", "Leo", "Great news. Marketing needs the final screenshots by Thursday."],
  ["asl", "Sam", "I can send them tomorrow morning."],
  ["voice", "Carlos", "The support team also needs a short guide for customers.", "Spanish", "El equipo de soporte también necesita una guía corta para los clientes."],
  ["voice", "Maya", "Good point. Sam, can you write the guide this week?"],
  // Live draft read "I can write it by Friday", the final reading says "I can't…": the line gets a Check mark.
  ["asl", "Sam", "I can't write it by Friday. Monday works.", null, null, "I can write it by Friday."],
  ["voice", "Leo", "No problem. I'll draft it, and Sam can review it on Monday."],
  ["asl", "Sam", "Yes. Send it to me in the chat, please."],
  ["voice", "Maya", "Perfect. So we launch next Tuesday. Thanks, everyone."],
];
async function sampleMeeting() {
  beginMeeting();
  const m = meeting, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const alive = () => meeting === m && !$("live").hidden && $("wrapping").hidden;
  m.title = "Sample · Team weekly sync";
  delete m.autoTitle;
  $("topTitle").textContent = m.title;
  m.names.asl = "Sam";
  m.voice = "male"; // Sam's signed lines are read in a male voice, whatever the Settings choice
  $("camTile").classList.add("sample");
  $("camOff").textContent = "Sample meeting · no camera needed";
  $("camOff").hidden = false;
  startedAt = Date.now();
  clearInterval(timerId);
  timerId = setInterval(() => {
    const s = Math.floor((Date.now() - startedAt) / 1000);
    $("timer").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }, 1000);
  indicator("micInd", true);
  status("Sample meeting: an avatar plays Sam, who is Deaf and signs. Signed lines are read aloud.");
  const aslLines = SAMPLE.filter(([mode]) => mode === "asl").map(([, , text]) => text), clip = (text) => `/avatar/sam-${aslLines.indexOf(text) + 1}.mp4`;
  for (const text of aslLines) fetch(clip(text)).catch(() => {}); // warm the cache
  for (const [i, [mode, who, text, lang, original, draft]] of SAMPLE.entries()) {
    await wait(mode === "asl" ? 900 : 1400);
    while (paused && alive()) await wait(300);
    if (!alive()) return;
    const id = `sample-${m.id}-${i}`, words = (draft || text).split(" ");
    m.names[mode] = who;
    let signed, step = mode === "asl" ? 260 : 170;
    if (mode === "asl") {
      // Words appear while the avatar signs and end when its hands do.
      let seconds;
      indicator("signInd", true);
      typingRow(true);
      signed = signIt({ who, text, clip: clip(text) }, { label: `${who} · sample signer (avatar)`, keep: true, onStart: (s) => (seconds = s) });
      for (let t = 0; seconds == null && t < 80; t++) await wait(50);
      await wait(600); // recognition lags the signer a little
      typingRow(false);
      if (seconds) step = Math.max(120, (seconds * 1000 - 600) / words.length);
    }
    for (let n = 1; n <= words.length; n++) {
      if (!alive()) return;
      upsert(id, mode, words.slice(0, n).join(" "), false);
      await wait(step);
    }
    if (draft) await wait(700);
    if (signed) await Promise.race([signed, wait(15000)]); // the line is final once the signer stops
    finish(id, mode, text);
    indicator("signInd", false);
    if (original) {
      const entry = m.lines.find((l) => l.id === id), redraw = () => { const li = lineNode(entry, { editable: true }); nodes.get(id)?.replaceWith(li); nodes.set(id, li); group($("feed")); };
      entry.origPending = true; redraw();
      await wait(1300);
      delete entry.origPending; entry.original = original; entry.lang = lang; redraw();
    }
    if (mode === "asl") await wait(2200); // time for the signed line to be read aloud
  }
  m.names.voice = "Maya";
  m.participants = [...new Set(m.lines.map((l) => l.who))];
  await wait(2500);
  if (alive()) { status(""); endMeeting(); }
}

async function connect(secret, iceServers) {
  pc = new RTCPeerConnection({ iceServers });
  events = pc.createDataChannel("sign-speak-events");
  events.onmessage = (e) => handleEvent(JSON.parse(e.data));
  // Sign-Speak reads the first media section as audio, the second as video.
  stream.getAudioTracks().forEach((t) => pc.addTrack(t, stream));
  stream.getVideoTracks().forEach((t) => pc.addTrack(t, stream));

  // Skip trickle ICE: wait for gathering, then send one complete offer.
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    pc.onicegatheringstatechange = () => pc.iceGatheringState === "complete" && resolve();
    // A public (srflx/relay) candidate is enough to connect; don't wait the full gathering.
    pc.onicecandidate = (e) => /typ (srflx|relay)/.test(e.candidate?.candidate || "") && setTimeout(resolve, 150);
    setTimeout(resolve, 1500);
  });
  const res = await fetch(`${API}/v1/realtime/calls`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/sdp" },
    body: pc.localDescription.sdp,
  });
  if (res.status !== 201) throw new Error(await res.text());
  await pc.setRemoteDescription({ type: "answer", sdp: await res.text() });
  status("Waiting for a slot…");
}

function handleEvent(ev) {
  switch (ev.type) {
    case "session.waiting":
      status(`Waiting for a slot${ev.queue_position ? ` (#${ev.queue_position})` : ""}…`);
      break;
    case "session.admitted":
      startedAt = Date.now();
      timerId = setInterval(() => {
        const s = Math.floor((Date.now() - startedAt) / 1000);
        $("timer").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      }, 1000);
      indicator("micInd", true);
      startRecording();
      startRing();
      watchFaces();
      updateSignUi();
      status(settings.signMode === "auto" && activity ? "Just sign or talk. It all lands here." : "Press Sign (or Space) before signing.");
      setTimeout(() => !paused && status(""), 5000);
      break;
    case "sign_activity_detection.activity":
      if (paused || signPaused) break;
      indicator("signInd", ev.state === "signing" || signing);
      if (settings.signMode === "auto") autoSign(ev.state === "signing");
      break;
    case "slr.transcript.delta": upsert(ev.item_id, "asl", ev.text, false); break;
    case "slr.transcript.done": finish(ev.item_id, "asl", ev.text, ev.confidence); break;
    case "asr.transcript.delta": upsert(ev.item_id, "voice", ev.text, false); break;
    case "asr.transcript.done": finish(ev.item_id, "voice", ev.text); break;
    case "error": status(`Error: ${ev.message ?? ev.code ?? JSON.stringify(ev)}`); break;
    case "session.ended": status(`Session ended (${ev.reason}).`); break;
  }
}

// "Daria is signing…" row, like a typing indicator, while hands are moving.
function typingRow(on) {
  let row = $("typingRow");
  if (!on) { row?.remove(); return; }
  const wasNear = nearBottom($("stage"));
  if (!row) {
    row = el("li", { id: "typingRow", className: "typing asl" },
      el("span", { className: "who", textContent: meeting.names.asl }),
      el("span", { className: "typing-text" }, "is signing", el("span", { className: "dots", ariaHidden: "true" }, el("i"), el("i"), el("i"))));
  }
  row.querySelector(".who").textContent = meeting.names.asl;
  paint(row, meeting.names.asl, "asl");
  $("feed").append(row);
  follow($("stage"), wasNear, $("jumpBtn"));
}

function upsert(id, mode, text, final) {
  if (!text?.trim()) return;
  const stage = $("stage");
  const wasNear = nearBottom(stage);
  let entry = meeting.lines.find((l) => l.id === id);
  if (!entry) {
    if (mode === "voice") lineStart.set(id, ringPos - RATE * 1.5); // speech recognition lags ~1.5 s
    entry = { id, seq: ++lineSeq, mode, who: meeting.names[mode], time: clock(), text, final, t0: recNow(), at: startedAt ? (Date.now() - startedAt) / 1000 : null };
    meeting.lines.push(entry);
    const li = lineNode(entry, { editable: true });
    nodes.set(id, li);
    const typing = $("typingRow");
    $("feed").insertBefore(li, typing?.parentElement === $("feed") ? typing : null);
    group($("feed"));
  } else {
    // Update the words in place: no re-render, no re-animation.
    if (mode === "asl" && !final && entry.text !== text) (entry.drafts ||= []).push(entry.text);
    entry.text = text;
    entry.final = final;
    const li = nodes.get(id);
    if (!li.contains(document.activeElement)) setText(li.querySelector(".text"), entry);
    li.classList.toggle("interim", !final);
    li.classList.toggle("mention", mentionsHost(entry));
  }
  follow(stage, wasNear, $("jumpBtn"));
}

// Words that flip a sentence's meaning if misread. IRIS 5 can drop a "not" or change a number
// between its live drafts and the final text, so a signed line whose drafts disagree is marked "Check".
const NUM = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty hundred thousand";
const DAYS = "monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday tonight january february march april may june july august september october november december";
const KEY = new RegExp(`\\b(not|no|never|none|nothing|nobody|cannot|\\w+n't|\\d+(?:[.:]\\d+)?|${NUM.replace(/ /g, "|")}|${DAYS.replace(/ /g, "|")})\\b`, "gi");
const keyWords = (t) => (t.replace(/[’]/g, "'").match(KEY) || []).map((w) => (/n't$|^cannot$/i.test(w) ? "not" : w.toLowerCase())).sort().join(" ");
// Returns the longest draft whose meaning differs from the final line, if any.
function meaningFlipped(drafts, final) {
  const words = final.split(/\s+/);
  return drafts.filter((d) => {
    const n = d.trim().split(/\s+/).length;
    // Compare a draft with the same number of final words, so words that simply arrived later don't count.
    return keyWords(d) !== keyWords(words.slice(0, n).join(" ")) && keyWords(d) !== keyWords(final);
  }).at(-1);
}

// Sign-Speak's avatar plays the Deaf signer in the sample meeting (no camera needed). The clips were
// made once with Sign-Speak sign generation (api/sign.js, scripts/sample-clips.mjs) and ship with the
// app, so the sample starts instantly and costs no credits per visitor.
let signSeq = 0;
// Sign-Speak clips are fast and start/end mid-sign, so play them a little slower and dim the last frame.
const SIGN_RATE = 0.8;
// keep: leave the avatar's last frame up (the sample meeting's signer stays "on camera").
// onStart(seconds): called when the clip starts playing, with how long it will play.
async function signIt(entry, { label = `${entry.who} · in ASL`, keep = false, onStart } = {}) {
  const n = ++signSeq, tile = $("avatar"), video = tile.querySelector("video");
  $("avatarWho").textContent = label;
  tile.hidden = false;
  tile.classList.add("loading");
  try {
    video.src = entry.clip;
    // Wait for the whole clip (under 1 MB) so playback doesn't stutter.
    await new Promise((r) => { video.oncanplaythrough = r; video.onerror = r; setTimeout(r, 4000); });
    if (n !== signSeq) return;
    tile.classList.remove("loading", "rest");
    const ended = new Promise((r) => { video.onended = r; video.onerror = r; });
    video.playbackRate = SIGN_RATE;
    await video.play();
    onStart?.(video.duration / SIGN_RATE);
    await ended;
    if (keep) return tile.classList.add("rest");
    await new Promise((r) => setTimeout(r, 800));
  } catch {
    if (n === signSeq) status("Couldn't sign that line. Try again.");
  }
  if (n === signSeq) stopSigning();
}
function stopSigning() {
  signSeq++;
  $("avatar").hidden = true;
  $("avatar").classList.remove("loading", "rest");
  $("avatar").querySelector("video").pause();
}

function finish(id, mode, text, confidence) {
  const before = meeting.lines.find((l) => l.id === id);
  if (mode === "asl" && before && !before.final) (before.drafts ||= []).push(before.text);
  // An empty "done" after partial words keeps what was already heard instead of dropping the line.
  if (!text?.trim()) text = meeting.lines.find((l) => l.id === id)?.text;
  if (!text?.trim()) {
    nodes.get(id)?.remove();
    meeting.lines = meeting.lines.filter((l) => l.id !== id);
    group($("feed"));
    return;
  }
  upsert(id, mode, text, true);
  const entry = meeting.lines.find((l) => l.id === id);
  const was = mode === "asl" && meaningFlipped(entry.drafts || [], text);
  if (mode === "asl" && (was || (typeof confidence === "number" && confidence < 0.6))) {
    entry.check = true;
    if (was) entry.was = was;
    nodes.get(id)?.querySelector(".head")?.append(checkChip());
    nodes.get(id)?.append(checkNote(entry));
  }
  delete entry.drafts;
  entry.t1 = recNow();
  publish({ type: "line", entry });
  if (mode === "voice") liveOriginal(entry);
  if (mode === "asl" && settings.voiceOut) speak(text);
}

// Voice signed lines out loud, one at a time. Mute speech recognition (and the
// original-language recording) while playing so the laptop doesn't hear itself.
let speaking = Promise.resolve(), speakId = 0, stopVoice = null;
function speak(text) {
  const id = ++speakId, asked = Date.now();
  speaking = speaking.then(async () => {
    // Only the newest signed line is read, and only if it is fresh, so a run of short signs
    // (like fingerspelling) can't keep speech recognition muted.
    if (id !== speakId || Date.now() - asked > 4000) return;
    const ctl = new AbortController();
    let audio;
    stopVoice = () => { ctl.abort(); audio?.pause(); audio?.onended?.(); };
    status("Reading the signed line aloud · Esc to stop");
    try {
      const res = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, voice: meeting?.voice || settings.voice }), signal: ctl.signal });
      if (!res.ok) return;
      audio = new Audio(URL.createObjectURL(await res.blob()));
      if (ctl.signal.aborted) return;
      send({ type: "asr.mute" });
      recPause();
      const ended = new Promise((r) => { audio.onended = r; audio.onerror = r; });
      // If the browser blocks playback, skip this line instead of waiting forever for it to end.
      await audio.play().then(() => ended, () => {});
    } catch {} finally {
      stopVoice = null;
      if ($("status").textContent.startsWith("Reading the signed line")) status("");
      if (!paused) { send({ type: "asr.unmute" }); recResume(); }
    }
  });
}
// Esc stops the signed line being read aloud (the signer can stop a wrong reading before the room hears it all).
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !stopVoice || e.target.closest?.("input, textarea, select, [contenteditable=true], [contenteditable=plaintext-only]")) return;
  e.preventDefault();
  speakId++;
  stopVoice();
  status("Stopped reading aloud.");
  setTimeout(() => $("status").textContent === "Stopped reading aloud." && status(""), 2000);
});

// Auto mode: start recognition when hands move, stop shortly after they rest.
function autoSign(on) {
  clearTimeout(autoStop);
  if (on) { if (!signing) toggleSigning(); }
  else autoStop = setTimeout(() => signing && toggleSigning(), 1200);
}
function updateSignUi() {
  if (!meeting) return;
  $("signBtn").hidden = !pc || (settings.signMode === "auto" && activity);
  if (settings.signMode === "auto" && !activity && pc) status("Automatic signing isn't available for this key. Use Sign or Space.");
}
// Pause signing only: camera stops, speech keeps being transcribed.
function toggleSignPause() {
  signPaused = !signPaused;
  if (signPaused && signing) toggleSigning();
  clearTimeout(autoStop);
  typingRow(false);
  indicator("signInd", false);
  stream?.getVideoTracks().forEach((t) => (t.enabled = !paused && !signPaused));
  $("camOff").hidden = !signPaused;
  $("camBtn").classList.toggle("resume", signPaused);
  $("camBtn").querySelector("span").textContent = signPaused ? "Resume Signing" : "Pause Signing";
  $("signBtn").disabled = paused || signPaused;
  addMarker(signPaused ? "Signing paused" : "Signing resumed");
}
$("camBtn").onclick = toggleSignPause;

function toggleSigning() {
  signing = !signing;
  send({ type: signing ? "slr.start" : "slr.stop" });
  indicator("signInd", signing);
  typingRow(signing);
  $("signBtn").setAttribute("aria-pressed", String(signing));
  $("signBtn").textContent = signing ? "Done" : "Sign";
}

// Pause: camera sends black frames (nothing to recognize) and speech recognition is muted.
function addMarker(text) {
  const label = `${text} · ${clock()}`;
  const seq = ++lineSeq;
  const wasNear = nearBottom($("stage"));
  const li = el("li", { className: "marker", textContent: label });
  li.dataset.seq = seq;
  $("feed").append(li);
  group($("feed"));
  follow($("stage"), wasNear, $("jumpBtn"));
  publish({ type: "marker", text: label, seq });
}
const PAUSE_ICON = $("pauseBtn").innerHTML;
const PLAY_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.4-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5z"/></svg>';
function togglePause() {
  paused = !paused;
  if (paused && signing) toggleSigning();
  typingRow(false);
  stream?.getVideoTracks().forEach((t) => (t.enabled = !paused && !signPaused));
  send({ type: paused ? "asr.mute" : "asr.unmute" });
  paused ? recPause() : recResume();
  indicator("micInd", !paused);
  if (paused) indicator("signInd", false);
  $("pauseBtn").innerHTML = (paused ? PLAY_ICON : PAUSE_ICON).replace(/<span>.*<\/span>|$/, `<span>${paused ? "Resume" : "Pause"}</span>`);
  $("pauseBtn").classList.toggle("resume", paused);
  $("signBtn").disabled = paused || signPaused;
  addMarker(paused ? "Paused" : "Resumed");
  status(paused ? "Paused. Nothing is being captured." : "");
}

// Camera tile: drag anywhere, snaps to the nearest corner (remembered).
{
  const tile = $("camTile");
  let drag = null;
  $("camResize").onpointerdown = (e) => {
    e.stopPropagation();
    const startX = e.clientX, startW = tile.offsetWidth, grow = 1;
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    handle.onpointermove = (m) => {
      tile.style.width = `${Math.max(160, Math.min(560, startW + grow * (m.clientX - startX)))}px`;
      $("live").style.setProperty("--camw", `${tile.offsetWidth}px`);
    };
    handle.onpointerup = () => { handle.onpointermove = null; settings.camW = tile.offsetWidth; applySettings(); };
  };
  if (false) tile.onpointerdown = (e) => {
    const r = tile.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    tile.setPointerCapture(e.pointerId);
    tile.classList.add("dragging");
  };
  tile.onpointermove = (e) => {
    if (!drag) return;
    const box = $("live").getBoundingClientRect();
    tile.style.left = `${e.clientX - box.left - drag.dx}px`;
    tile.style.top = `${e.clientY - box.top - drag.dy}px`;
    tile.style.right = tile.style.bottom = "auto";
  };
  tile.onpointerup = (e) => {
    if (!drag) return;
    drag = null;
    const box = $("live").getBoundingClientRect();
    const r = tile.getBoundingClientRect();
    const v = r.top + r.height / 2 - box.top < box.height / 2 ? "t" : "b";
    const h = r.left + r.width / 2 - box.left < box.width / 2 ? "l" : "r";
    for (const k of ["left", "top", "right", "bottom"]) tile.style[k] = "";
    tile.className = `cam ${v}${h}`;
    settings.cam = v + h;
    applySettings();
  };
}

// ---------- Original language: record the mic, transcribe with Whisper after the meeting ----------
let recorder, recChunks = [], recAcc = 0, recSince = null;
const recNow = () => (recAcc + (recSince ? Date.now() - recSince : 0)) / 1000;
// Last 60 s of mic audio at 16 kHz, so each spoken line can be sent to Whisper for its
// original-language text while the meeting is still going.
const RATE = 16000, RING = RATE * 60;
let ring, ringPos = 0, ringCtx;
const lineStart = new Map();
let lastVoiceEnd = 0; // lines never share audio
let run = { start: 0, ids: [], n: 0 }; // back-to-back voice lines = one sentence
function startRing() {
  try {
    ringCtx = new AudioContext({ sampleRate: RATE });
    const src = ringCtx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    const node = ringCtx.createScriptProcessor(4096, 1, 1);
    ring = new Float32Array(RING);
    node.onaudioprocess = (e) => {
      const d = e.inputBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) ring[(ringPos + i) % RING] = d[i];
      ringPos += d.length;
    };
    src.connect(node);
    node.connect(ringCtx.destination); // outputs silence; needed for the processor to run
  } catch { ring = null; }
}
function wavFrom(start, end) {
  const n = Math.min(end - start, RING), view = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, t) => [...t].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); view.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  str(36, "data"); view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, ring[(end - n + i) % RING])) * 0x7fff, true);
  return new Blob([view], { type: "audio/wav" });
}
const words = (t) => new Set(t.toLowerCase().match(/\p{L}+/gu) || []);
async function liveOriginal(entry) {
  const end = ringPos + RATE / 2;
  const begin = lineStart.get(entry.id) ?? end;
  lineStart.delete(entry.id);
  // Speech recognition splits one sentence into several lines; keep them together so the
  // original is the whole sentence, shown once under its last line.
  if (!run.ids.length || begin - lastVoiceEnd > RATE * 2 || end - run.start > RATE * 20) run = { start: Math.max(begin - RATE * 1.5, lastVoiceEnd, 0), ids: [], n: run.n + 1 };
  run.ids.push(entry.id);
  const myRun = run, ids = [...run.ids], start = run.start;
  lastVoiceEnd = end;
  const runLines = meeting.lines.filter((l) => ids.includes(l.id));
  const english = runLines.map((l) => l.text).join(" ");
  // Short sounds ("Oh", "Okay") gave false languages.
  if (!ring || end - start < RATE * 1.2 || !settings.keepOriginal || english.split(/\s+/).length < 2) return;
  const redraw = (l) => {
    const old = nodes.get(l.id);
    if (old?.isConnected && !old.contains(document.activeElement)) { const li = lineNode(l, { editable: true }); old.replaceWith(li); nodes.set(l.id, li); }
  };
  entry.origPending = true; redraw(entry); // dots while the original is being transcribed
  await new Promise((r) => setTimeout(r, 500)); // let the last half second arrive
  try {
    const prev = meeting.lines.filter((l) => l.original).map((l) => l.original).join(" ").slice(-200);
    const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": "audio/wav", "X-Lang": settings.otherLang, "X-Prompt": encodeURIComponent(prev) }, body: wavFrom(Math.max(start, end - RING), Math.min(end, ringPos)) });
    if (!res.ok) return;
    const heard = await res.json();
    if (run === myRun && run.ids.length > ids.length) return; // a newer line of this sentence will carry it
    const original = heard.segments.map((x) => x.text).join(" ").trim();
    if (heard.name && (heard.language === "en" || heard.confidence < 0.8)) return; // English or unsure: show nothing
    const o = words(original), e = words(english);
    if (!o.size || [...o].filter((w) => e.has(w)).length / o.size > 0.5) return; // English: nothing to add
    const languages = heard.name ? [heard.name] // Deepgram names the language itself
      : (await fetch("/api/languages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texts: [original], hint: heard.language }) }).then((r) => r.json())).languages;
    if (/^english$/i.test(languages?.[0] || "")) return;
    for (const l of runLines) {
      l.original = l === entry ? original : "";
      l.lang = l === entry ? languages?.[0] || "" : "";
      delete l.origPending;
      redraw(l);
      publish({ type: "line", entry: l });
    }
    group($("feed"));
  } catch {} finally {
    if (entry.origPending) { delete entry.origPending; redraw(entry); group($("feed")); }
  }
}

// Warn only when more than one person is in the camera: MediaPipe face detector in the browser, about once a second.
let faceWatch;
async function watchFaces() {
  if (faceWatch) return;
  faceWatch = true;
  let det, seen = 0;
  try {
    const CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
    const v = await import(`${CDN}/vision_bundle.mjs`);
    det = await v.FaceDetector.createFromOptions(await v.FilesetResolver.forVisionTasks(`${CDN}/wasm`), {
      baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite" },
      runningMode: "VIDEO", minDetectionConfidence: 0.6,
    });
  } catch { return; } // no detector: no warning, everything else works
  const tick = () => {
    const vid = $("selfView");
    if (!$("live").hidden && vid.readyState >= 2) {
      try { seen = det.detectForVideo(vid, performance.now()).detections.length > 1 ? seen + 1 : 0; } catch { seen = 0; }
      $("camTile").classList.toggle("crowd", seen >= 2); // two checks in a row, so a passing face doesn't flash it
    }
    setTimeout(tick, 1000);
  };
  tick();
}

function startRecording() {
  if (!window.MediaRecorder || !stream) return; // always record, so turning "Show Original Language" on mid-meeting still works
  try {
    recorder = new MediaRecorder(new MediaStream(stream.getAudioTracks()), { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 16000 });
  } catch { return; }
  recChunks = [];
  recorder.ondataavailable = (e) => e.data.size && recChunks.push(e.data);
  recorder.start(5000);
  recAcc = 0;
  recSince = Date.now();
}
function recPause() {
  if (recorder?.state !== "recording") return;
  recorder.pause();
  recAcc += Date.now() - recSince;
  recSince = null;
}
function recResume() {
  if (recorder?.state !== "paused" || paused) return;
  recorder.resume();
  recSince = Date.now();
}
function stopRecording() {
  if (!recorder || recorder.state === "inactive") return Promise.resolve(null);
  return new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(recChunks, { type: "audio/webm" }));
    recorder.stop();
  });
}
async function addOriginals(blob) {
  const voice = meeting.lines.filter((l) => l.mode === "voice" && l.t0 != null);
  if (!blob || !voice.length) return;
  const res = await fetch("/api/transcribe", { method: "POST", headers: { "Content-Type": "audio/webm" }, body: blob });
  if (!res.ok) return;
  const { segments } = await res.json();
  applyOriginals(segments);
  // Name each line's language (e.g. "Spanish"); drop lines that turn out to be English.
  const withOriginal = meeting.lines.filter((l) => l.original && l.lang == null);
  if (!withOriginal.length) return;
  const named = await fetch("/api/languages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texts: withOriginal.map((l) => l.original) }) })
    .then((r) => r.json()).catch(() => ({}));
  withOriginal.forEach((l, i) => {
    const lang = named.languages?.[i];
    if (/^english$/i.test(lang || "")) { delete l.original; delete l.lang; } else l.lang = lang || "";
  });
}
// Match each Whisper segment to the spoken line whose timing it overlaps; keep it only if it differs from the English.
function applyOriginals(segments) {
  const voice = meeting.lines.filter((l) => l.mode === "voice" && l.t0 != null);
  const found = new Map();
  for (const s of segments) {
    const mid = (s.start + s.end) / 2;
    let best = null, bestDist = Infinity;
    for (const l of voice) {
      const lo = l.t0 - 3, hi = (l.t1 ?? l.t0) + 1;
      const dist = mid < lo ? lo - mid : mid > hi ? mid - hi : 0;
      if (dist < bestDist && dist < 4) { best = l; bestDist = dist; }
    }
    if (best) found.set(best, [...(found.get(best) || []), s.text]);
  }
  for (const [line, texts] of found) {
    if (line.original) continue; // already filled live
    const original = texts.join(" ").trim();
    const o = words(original), e = words(line.text);
    const shared = [...o].filter((w) => e.has(w)).length;
    if (!original || shared / Math.max(o.size, 1) > 0.5) continue; // same as the English: nothing to add
    line.original = original;
  }
}

async function endMeeting() {
  stopSigning();
  const wasSigning = signing;
  if (wasSigning) toggleSigning();
  typingRow(false);
  $("wrapping").hidden = false;
  const step = (n, text) => { $("wrapStep").textContent = text; };
  step(1, "Saving the last words…");
  await new Promise((r) => setTimeout(r, wasSigning || activity ? 2500 : 300)); // let the last transcript land
  pc?.close();
  pc = null;
  const audio = await stopRecording();
  ringCtx?.close();
  ring = null;
  stream?.getTracks().forEach((t) => t.stop());
  clearInterval(timerId);
  publish({ type: "ending" });
  meeting.duration = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
  meeting.lines = meeting.lines.filter((l) => l.final);
  step(2, "Identifying who said what…");
  const notesJob = meeting.lines.length ? makeNotes() : Promise.resolve();
  const originalsJob = Promise.resolve(); // originals come from the live pass only; the whole-meeting pass guessed wrong languages
  const speakersJob = findSpeakers(audio).catch(() => {}).then(() => step(3, "Writing your notes…"));
  await Promise.all([notesJob, originalsJob, speakersJob]);
  if (!meeting.title && meeting.notes) meeting.title = (meeting.notes.match(/^# (.+)$/m) || [])[1] || "";
  // Guests keep the notes and transcript on their link. Notes go in parts (relay messages are small).
  for (const l of meeting.lines) if (l.original) publish({ type: "line", entry: l });
  const parts = (meeting.notes || "").match(/[\s\S]{1,1500}/g) || [];
  parts.forEach((text, i) => publish({ type: "notes", i, n: parts.length, text }));
  publish({ type: "end", title: meeting.title, duration: meeting.duration });
  meeting.broadcasting = false;
  saveMeeting(meeting);
  $("wrapping").hidden = true;
  openReview(meeting);
}
// After the meeting: split "Speaker" lines by voice (Speaker 1, 2, ...). Without a Deepgram key, nothing changes.
async function findSpeakers(blob) {
  const voice = meeting.lines.filter((l) => l.mode === "voice" && l.t0 != null);
  if (!blob || !voice.length) return;
  const res = await fetch("/api/speakers", { method: "POST", headers: { "Content-Type": "audio/webm" }, body: blob });
  if (!res.ok) return;
  const { words } = await res.json();
  const votes = new Map();
  for (const l of voice) {
    const count = {};
    for (const w of words) if (w.end > l.t0 - 1.5 && w.start < (l.t1 ?? l.t0) + 0.5) count[w.speaker] = (count[w.speaker] || 0) + 1;
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    if (top) votes.set(l, top[0]);
  }
  const ids = [...new Set(votes.values())];
  meeting.voices = ids.length;
  if (ids.length < 2) return; // one voice: keep "Speaker"
  for (const [l, id] of votes) if (l.who === "Speaker") l.who = `Speaker ${ids.indexOf(id) + 1}`;
  meeting.participants = [...new Set([meeting.names.asl, ...meeting.lines.map((l) => l.who)])];
}

// Live AI: ask about the meeting so far, or "What did I miss?"

async function makeNotes() {
  try {
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines: meeting.lines.map(({ who, mode, time, text, check }) => ({ who, mode, time, text, check })), title: meeting.autoTitle ? "" : meeting.title }),
    });
    const data = await res.json().catch(() => ({})); // firewall 429 is not JSON
    if (res.ok) meeting.notes = data.markdown;
    const named = meeting.autoTitle && data.markdown?.match(/^#\s+(.+)$/m)?.[1].trim();
    if (named) { meeting.title = named; delete meeting.autoTitle; }
    if (res.ok) delete meeting.notesError;
    else meeting.notesError = typeof data.error === "string" ? data.error : "The notes service is busy. Try again in a minute.";
  } catch {
    meeting.notesError = "No connection. Check the internet and try again.";
  }
}

// ---------- Review ----------
function openReview(m) {
  const same = meeting === m && !$("review").hidden;
  meeting = m;
  meeting.participants ||= [m.names.asl, m.names.voice];
  $("docTitle").textContent = m.title || "Untitled meeting";
  const d = new Date(m.date);
  const mins = Math.max(1, Math.round((m.duration || 0) / 60));
  const endT = new Date(d.getTime() + Math.max(60, m.duration || 0) * 1000);
  $("meta").textContent = `${d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}, ${clock(d)} – ${clock(endT)} · ${meeting.participants.join(", ")}`;
  setTab(same ? $("review").dataset.tab : "summary");
  if (m.notes) renderNotes(m.notes);
  else if (!m.lines.length) $("notes").textContent = "Nothing was said or signed.";
  else {
    // Notes failed (e.g. free-tier limit): the transcript is saved; let the user try again.
    const retry = document.createElement("button");
    retry.className = "btn primary";
    retry.textContent = "Try Again";
    retry.onclick = async () => {
      retry.disabled = true; retry.textContent = "Writing notes…";
      await makeNotes();
      saveMeeting(meeting);
      openReview(meeting);
    };
    const p = document.createElement("p");
    p.textContent = `Couldn't write notes yet. ${m.notesError || ""} The transcript is saved.`;
    $("notes").replaceChildren(p, retry);
  }
  nodes.clear();
  $("transcript").replaceChildren(...m.lines.map((l) => {
    const li = lineNode(l, { editable: true, deletable: true });
    nodes.set(l.id, li);
    return li;
  }));
  group($("transcript"));
  renderSpeakerNames();
  setEditing(false);
  show("review", "");
}
// Rename "Speaker" / "Speaker 2" once and every line follows (notes too).
function renderSpeakerNames() {
  const voices = [...new Set(meeting.lines.filter((l) => l.mode === "voice").map((l) => l.who))];
  $("speakerNames").hidden = !voices.length;
  $("speakerRows").replaceChildren(...voices.map((who) => {
    const unnamed = /^Speaker( \d+)?$/.test(who);
    const input = el("input", { className: "row-input", placeholder: "Add name", value: unnamed ? "" : who, ariaLabel: `Name for ${who}` });
    const row = el("label", { className: "row" }, el("span", { className: "spk-tag", textContent: unnamed ? who : "Speaker" }), el("span", { className: "spk-arrow", textContent: "is" }), input);
    paint(row, who);
    input.onchange = () => renameSpeaker(who, input.value.trim());
    return row;
  }));
}
function renameSpeaker(who, name) {
  if (!name || name === who) return openReview(meeting);
  for (const l of meeting.lines) if (l.who === who) l.who = name;
  if (meeting.notes) meeting.notes = meeting.notes.replace(new RegExp(`\\b${who.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b(?! \\d)`, "g"), name);
  meeting.participants = [...new Set(meeting.participants.map((p) => (p === who ? name : p)).concat(name))];
  saveMeeting(meeting);
  openReview(meeting);
  toast(`Renamed ${who} to ${name}`);
}
// Notes and title are read-only until Edit, so a stray key press can't change them.
// Each pencil edits only its own part: the title, or one notes section (Summary, Decisions, …).
function setEditing(on, target) {
  $("docTitle").contentEditable = "false";
  $("notes").contentEditable = "false";
  for (const n of $("notes").children) { n.removeAttribute("contenteditable"); n.classList.remove("sec-edit"); }
  $("editBtn").classList.toggle("on", !!on);
  $("editBtn").hidden = !on;
  $("editBtn").querySelector("span").textContent = "Done";
  if (!on) return;
  let blocks = [target];
  if (target.tagName === "H2") {
    blocks = [];
    for (let n = target.nextElementSibling; n && n.tagName !== "H2"; n = n.nextElementSibling) blocks.push(n);
    if (!blocks.length) { const p = el("p", {}, el("br")); target.after(p); blocks.push(p); }
  }
  for (const b of blocks) { b.contentEditable = "true"; b.classList.add("sec-edit"); }
  blocks[0].focus();
  const first = blocks[0].querySelector("li span, li") || blocks[0];
  getSelection().collapse(first, first.childNodes.length);
}
// Lines added while editing a section (Enter in a list) stay editable.
new MutationObserver((list) => {
  if (!$("notes").querySelector(".sec-edit")) return;
  for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1 && n.parentElement === $("notes") && n.tagName !== "H2" && n.previousElementSibling?.classList.contains("sec-edit")) { n.contentEditable = "true"; n.classList.add("sec-edit"); }
}).observe($("notes"), { childList: true });
$("notes").addEventListener("click", (e) => {
  const pen = e.target.closest(".pen");
  if (pen) setEditing(true, pen.closest("h2"));
});
$("titlePen").onclick = () => setEditing(true, $("docTitle"));
$("editBtn").onclick = () => setEditing(false);
// Editing ends (and is already saved) as soon as you click anywhere outside what you're editing.
document.addEventListener("pointerdown", (e) => {
  const open = $("notes").querySelector(".sec-edit") || $("docTitle").isContentEditable;
  if (open && !e.target.closest(".sec-edit, #docTitle, .pen, #titlePen")) setEditing(false);
});
$("docTitle").oninput = () => { meeting.title = $("docTitle").textContent.trim(); saveMeeting(meeting); };
$("docTitle").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); $("notes").focus(); } };

// Notes are edited in place (no Markdown); saved back to Markdown as you type.
let notesTimer;
const saveNotes = () => { clearTimeout(notesTimer); notesTimer = setTimeout(() => { meeting.notes = notesToMd($("notes")); saveMeeting(meeting); }, 300); };
$("notes").addEventListener("input", saveNotes);
$("notes").addEventListener("change", saveNotes);
// Enter in a list adds a new item (with a checkbox in Action items); Enter on an empty item leaves the list.
function newItem(task) {
  if (!task) return el("li", {}, el("br"));
  const box = el("input", { type: "checkbox", ariaLabel: "Done" });
  box.contentEditable = "false";
  return el("li", {}, box, el("span", {}, el("br")));
}
function caretIn(node) {
  const r = document.createRange();
  r.selectNodeContents(node);
  r.collapse(true);
  getSelection().removeAllRanges();
  getSelection().addRange(r);
}
$("notes").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey) return;
  const at = getSelection().anchorNode;
  const li = (at?.nodeType === 1 ? at : at?.parentElement)?.closest("#notes li");
  if (!li) return;
  e.preventDefault();
  const list = li.parentElement;
  if (!li.textContent.trim()) {
    li.remove();
    const p = el("p", {}, el("br"));
    list.after(p);
    caretIn(p);
  } else {
    const item = newItem(list.classList.contains("tasks"));
    li.after(item);
    caretIn(item.querySelector("span") || item);
  }
  saveNotes();
});
function notesToMd(root) {
  const out = [`# ${meeting.title || "Meeting notes"}`];
  for (const n of root.children) {
    if (n.tagName === "H2") out.push("", `## ${n.textContent.trim()}`);
    else if (n.tagName === "UL") {
      for (const li of n.children) {
        const t = li.textContent.trim();
        if (!t) continue;
        out.push(n.classList.contains("tasks") ? `- [${li.querySelector("input")?.checked ? "x" : " "}] ${t}` : `- ${t}`);
      }
    } else if (n.textContent.trim()) out.push("", n.textContent.trim());
  }
  return out.join("\n");
}
// Small Markdown renderer for the notes shape we ask for: # title, ## sections, - bullets, - [ ] tasks.
function renderNotes(md, root = $("notes"), editable = true) {
  root.replaceChildren();
  let list = null;
  for (const raw of md.split("\n")) {
    const line = raw.trim().replace(/\*\*(.+?)\*\*/g, "$1");
    if (!line) { list = null; continue; }
    if (line.startsWith("# ")) continue;
    if (line.startsWith("## ")) {
      list = null;
      const h = el("h2", { textContent: line.slice(3) });
      if (editable && root.id === "notes") { const p = el("button", { className: "pen", type: "button", title: "Edit", ariaLabel: `Edit ${line.slice(3)}`, innerHTML: PEN }); p.contentEditable = "false"; h.append(p); }
      root.append(h);
      continue;
    }
    const task = line.match(/^[-*] \[( |x)\] (.*)/i);
    const bullet = line.match(/^[-*] (.*)/);
    if (task || bullet) {
      const kind = task ? "tasks" : "bullets";
      if (!list || list.dataset.kind !== kind) {
        list = el("ul", { className: task ? "tasks" : "" });
        list.dataset.kind = kind;
        root.append(list);
      }
      if (task) {
        const box = el("input", { type: "checkbox", checked: task[1].toLowerCase() === "x", disabled: !editable, ariaLabel: `Done: ${task[2]}` });
        box.contentEditable = "false";
        list.append(el("li", {}, box, el("span", { textContent: task[2] })));
      } else list.append(el("li", { textContent: bullet[1] }));
      continue;
    }
    list = null;
    root.append(el("p", { textContent: line }));
  }
}

function download(name, text) {
  el("a", { href: URL.createObjectURL(new Blob([text], { type: "text/markdown" })), download: name }).click();
}
const slug = () => (meeting.title || "meeting").toLowerCase().replace(/[^\p{L}0-9]+/gu, "-").replace(/^-|-$/g, "");
const transcriptMd = () =>
  `# ${meeting.title || "Meeting"} transcript\n\n` +
  meeting.lines.map((l) => `[${l.time}] **${l.who}** (${l.mode === "asl" ? "ASL" : "voice"}): ${l.text}${l.check ? " _(check with the signer)_" : ""}${l.original ? `\n> ${l.lang || "Other language"}: ${l.original}` : ""}`).join("\n\n");
for (const id of ["copyBtn", "downloadBtn", "transcriptBtn", "deleteMeetingBtn"]) $(id).addEventListener("click", () => $(id).closest("[popover]").hidePopover());
$("aiForm").onsubmit = async (e) => {
  e.preventDefault();
  const instruction = $("aiInput").value.trim();
  if (!instruction || !meeting?.lines.length) return;
  const before = meeting.notes;
  $("aiForm").classList.add("busy");
  $("aiInput").disabled = true;
  try {
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines: meeting.lines.map(({ who, mode, time, text, check }) => ({ who, mode, time, text, check })), title: meeting.title, notes: meeting.notes || "", instruction }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "try again");
    meeting.notes = data.markdown;
    renderNotes(meeting.notes);
    saveMeeting(meeting);
    $("aiInput").value = "";
    toast("Notes updated", () => { meeting.notes = before; before ? renderNotes(before) : $("notes").replaceChildren(); saveMeeting(meeting); });
  } catch (err) {
    toast(`Couldn't change the notes: ${err.message}`);
  } finally {
    $("aiForm").classList.remove("busy");
    $("aiInput").disabled = false;
  }
};
function setTab(t) {
  $("review").dataset.tab = t;
  for (const b of $("reviewTabs").querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", b.dataset.tab === t);
  const words = (meeting.notes || "").split(/\s+/).length, sec = meeting.duration || 0;
  $("stripInfo").textContent = t === "summary"
    ? `${Math.max(1, Math.round(words / 200))} min read`
    : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} · ${meeting.lines.length} lines`;
}
$("reviewTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); });
$("stripCopy").onclick = async () => {
  const t = $("review").dataset.tab === "transcript";
  await navigator.clipboard.writeText(t ? transcriptMd() : meeting.notes || "");
  toast(t ? "Transcript copied" : "Notes copied");
};
$("copyBtn").onclick = async () => {
  await navigator.clipboard.writeText(meeting.notes || "");
  toast("Notes copied");
};
$("downloadBtn").onclick = () => download(`${slug()}-notes.md`, meeting.notes || "");
$("transcriptBtn").onclick = () => download(`${slug()}-transcript.md`, transcriptMd());
$("deleteMeetingBtn").onclick = () => { if (deleteMeeting(meeting)) renderHome(); };
$("guestTranscriptBtn").onclick = () => download(`${slug()}-transcript.md`, transcriptMd());
$("guestNotesBtn").onclick = () => download(`${slug()}-notes.md`, meeting.notes || "");

// ---------- Invite by QR + guest view ----------
let relayQueue = Promise.resolve();
function publish(msg) {
  if (!meeting?.room || !meeting.broadcasting) return;
  const body = JSON.stringify({ room: meeting.room, msg });
  // One at a time so guests receive lines in the order they happened.
  relayQueue = relayQueue.then(() => fetch("/api/relay", { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => {}));
}

function openShare() {
  const url = `${location.origin}/?room=${meeting.room}`;
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  $("qr").innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  $("copyLinkBtn").onclick = async () => { await navigator.clipboard.writeText(url); toast("Link copied"); };
  $("shareSheet").showModal();
}

function startGuest(room) {
  meeting = { lines: [], participants: [], names: { asl: "", voice: "" } };
  show("join", "Live conversation");
  const source = new EventSource(`${RELAY}/${room}/sse?since=all`);
  const stage = $("join").querySelector(".stage");
  const feed = $("guestFeed");
  const notesParts = [];
  const banner = (state, text) => { $("guestBanner").dataset.state = state; $("guestBanner").textContent = text; };
  source.onmessage = (e) => {
    let msg;
    try { msg = JSON.parse(JSON.parse(e.data).message); } catch { return; }
    const wasNear = nearBottom(stage);
    if (msg.type === "meta") {
      meeting.names = msg.names;
      meeting.title = msg.title;
      banner("live", `Live${msg.title ? ` · ${msg.title}` : ""}`);
      $("topTitle").textContent = msg.title || "Live conversation";
    } else if (msg.type === "line") {
      const entry = msg.entry;
      const i = meeting.lines.findIndex((l) => l.id === entry.id);
      i >= 0 ? (meeting.lines[i] = entry) : meeting.lines.push(entry);
      meeting.lines.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
      const li = lineNode(entry, { editable: false });
      const old = nodes.get(entry.id);
      if (old) { li.style.animation = "none"; old.replaceWith(li); group(feed); } else insertBySeq(feed, li);
      nodes.set(entry.id, li);
    } else if (msg.type === "marker") {
      const li = el("li", { className: "marker", textContent: msg.text });
      li.dataset.seq = msg.seq ?? 0;
      insertBySeq(feed, li);
    } else if (msg.type === "ending") {
      banner("ending", "Meeting ended · writing notes…");
    } else if (msg.type === "notes") {
      notesParts[msg.i] = msg.text;
      if (notesParts.filter((x) => x != null).length === msg.n) meeting.notes = notesParts.join("");
    } else if (msg.type === "end") {
      source.close();
      if (msg.title) meeting.title = msg.title;
      const mins = Math.max(1, Math.round((msg.duration || 0) / 60));
      banner("ended", `Meeting ended · ${mins} min`);
      $("guestEnd").hidden = false;
      $("guestTitle").textContent = meeting.title || "Meeting notes";
      $("topTitle").textContent = meeting.title || "Meeting notes";
      $("guestNotesBtn").hidden = !meeting.notes;
      if (meeting.notes) renderNotes(meeting.notes, $("guestNotes"), false);
      else $("guestNotes").textContent = "No notes for this meeting.";
      $("guestTranscriptTitle").hidden = false;
      feed.classList.add("compact");
      stage.scrollTop = 0;
      return;
    }
    follow(stage, wasNear);
  };
}

// ---------- Boot ----------
applySettings();
const room = new URLSearchParams(location.search).get("room");
if (room && /^signnotes-[a-z0-9]{20}$/.test(room)) startGuest(room);
else {
  renderHome();
  if (!localStorage.getItem("signnotes.intro")) intro(0, false); // first visit
}

// Local testing without a camera: open /?debug and use signnotes.* in the console.
if (new URLSearchParams(location.search).has("debug")) {
  window.signnotes = { handleEvent, beginMeeting, endMeeting, togglePause, toggleSigning, applyOriginals, addOriginals, openReview, useStream(s) { stream = s; startRing(); }, get meeting() { return meeting; } };
}
