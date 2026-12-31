/* The music screen. Names come from the files' tags: they are only ever set as text. */
"use strict";
const $ = document.getElementById.bind(document);
const PLAY = "M7 4v16l13-8z", PAUSE = "M6 5h4v14H6zM14 5h4v14h-4z";
const recall = (name, empty) => { try { return JSON.parse(localStorage.getItem(name)) || empty; } catch (e) { return empty; } };
const keep = (name, value) => { try { localStorage.setItem(name, JSON.stringify(value)); } catch (e) { /* storage is full: go on without */ } };
let tracks = new Map(), albums = [], artists = [], version = -1, view = recall("view", "albums"), trail = [];
let queue = [], at = -1, wanted = false, seeking = false, misses = 0;
// two players: the next song is made ready in the idle one, so the pause between songs is as short as Chrome allows
const pair = [new Audio(), new Audio()];
let audio = pair[0], idle = pair[1], ready = "";
for (const a of pair) { a.preload = "auto"; }

const order = new Intl.Collator("en", { numeric: true, sensitivity: "base" }).compare;
const bare = s => s.replace(/^(the|a|an) (?=\S)/i, "");
const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
const get = async path => { const r = await fetch(path); if (!r.ok) throw new Error(r.status); return r.json(); };
const plural = (n, word) => n.toLocaleString("en") + " " + word + (n === 1 ? "" : "s");
function make(tag, text, name) { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (name) n.className = name; return n; }
function picture(img, id) { const url = id ? "cover?" + id : ""; if (img.dataset.url === url) return; img.dataset.url = url; img.onerror = () => { img.onerror = null; img.src = "none.svg"; }; if (url) img.src = url; else img.removeAttribute("src"); }
const folder = t => t.rel.includes("/") ? t.rel.slice(0, t.rel.lastIndexOf("/")) : "";
const who = t => t.by || t.artist || "Unknown artist";

// --- the library
function digest(list) {
    tracks = new Map(list.map(([id, title, artist, album, by, n, disc, year, secs, rel]) => [id, { id, title, artist, album, by, n, disc, year, secs, rel }]));
    const found = new Map();
    for (const t of tracks.values()) {      // one album = one folder (CD1, CD2 count as one) and one album name
        const key = folder(t).replace(/\/(cd|dis[ck]) ?\d+$/i, "") + "\n" + t.album;
        if (!found.has(key)) found.set(key, []);
        found.get(key).push(t);
    }
    albums = [...found.values()].map(list => {
        list.sort((a, b) => a.disc - b.disc || order(folder(a), folder(b)) || a.n - b.n || order(a.rel, b.rel));
        const names = new Set(list.map(who));
        return { title: list[0].album || "Loose songs", by: names.size === 1 ? who(list[0]) : "Various artists", year: Math.max(...list.map(t => t.year)), list };
    }).sort((a, b) => order(bare(a.by), bare(b.by)) || a.year - b.year || order(a.title, b.title));
    const people = new Map();
    for (const a of albums) for (const name of new Set(a.list.map(who))) { if (!people.has(name)) people.set(name, []); people.get(name).push(a); }
    artists = [...people].map(([name, list]) => ({ name, list })).sort((a, b) => order(bare(a.name), bare(b.name)));
}

async function look() {
    let s;
    try { s = await get("state"); } catch (e) { return; }       // the service is restarting; the next look finds it
    if (s.version !== version) {
        try { const l = await get("library"); digest(l.tracks); version = l.version; } catch (e) { return; }
        trail = []; if ($("full").hidden) go("top"); front();
        if (!queue.length) restore();
    }
    const big = !tracks.size;
    $("tools").hidden = big;
    $("note").className = big ? "big" : "";
    $("note").textContent = s.scanning ? "Reading your music… " + (s.total ? s.done.toLocaleString("en") + " of " + s.total.toLocaleString("en") : "")
        : s.missing ? "The music drive isn't connected. Plug it in, or choose another place on the Music tab at https://@HOST@.local:9090"
        : big ? "No music here yet. The Music tab at https://" + "@HOST@.local:9090 shows how to add some." : s.skipped ? plural(s.skipped, "file") + " can't be played here" : "";
}

// --- lists
function tile(title, sub, id, run) {
    const b = make("button"), i = make("img");
    i.loading = "lazy"; i.decoding = "async"; i.alt = "";
    picture(i, id); b.append(i, make("b", title), make("span", sub)); b.onclick = run;
    return b;
}
function row(title, sub, end, run, on) {
    const b = make("button", undefined, on ? "now" : ""), l = make("span", undefined, "line");
    l.append(make("b", title)); if (sub) l.append(make("span", sub));
    b.append(l, make("span", end, "time")); b.onclick = run;
    return b;
}
const song = (t, list, i) => row(t.title, [t.artist, t.album].filter(Boolean).join(" · "), t.secs ? clock(t.secs) : "", () => { if (playing(t) && wanted) full(); else start(list, i); }, playing(t));
const playing = t => at >= 0 && queue[at] === t.id;
const album = a => tile(a.title, a.by + (a.year ? " · " + a.year : ""), a.list[0].id, () => visit({ title: a.title, sub: [a.by, a.year || "", plural(a.list.length, "song")].filter(Boolean).join(" · "), art: a.list[0].id, songs: a.list }));

function front() {
    for (const b of document.querySelectorAll("#nav button")) b.classList.toggle("on", b.dataset.view === view);
    const q = $("find").value.trim().toLowerCase(), has = (...s) => s.some(x => x.toLowerCase().includes(q));
    let grid = [], rows = [];
    if (view === "albums") grid = albums.filter(a => !q || has(a.title, a.by)).map(album);
    else if (view === "artists") rows = artists.filter(a => !q || has(a.name)).map(a => row(a.name, "", plural(a.list.length, "album"), () => visit({ title: a.name, sub: plural(a.list.length, "album"), albums: a.list, songs: a.list.flatMap(x => x.list.filter(t => who(t) === a.name)) })));
    else if (view === "folders" && !q) rows = inside("");
    else {
        const list = [...tracks.values()].filter(t => !q || has(t.title, t.artist, t.album, t.rel)).sort((a, b) => order(a.title, b.title));
        rows = list.slice(0, 1000).map((t, i) => song(t, list, i));
    }
    $("grid").replaceChildren(...grid); $("rows").replaceChildren(...rows); $("top").scrollTop = 0;
}

// what a folder holds: its folders first, then its songs
function inside(path) {
    const start = path ? path + "/" : "", names = new Map(), here = [];
    for (const t of tracks.values()) if (t.rel.startsWith(start)) {
        const rest = t.rel.slice(start.length), cut = rest.indexOf("/");
        if (cut < 0) here.push(t); else names.set(rest.slice(0, cut), (names.get(rest.slice(0, cut)) || 0) + 1);
    }
    here.sort((a, b) => order(a.rel, b.rel));
    return [...[...names].sort((a, b) => order(a[0], b[0])).map(([name, n]) => row(name, "", plural(n, "song"), () => visit({ title: name, sub: start + name, folder: start + name,
        songs: [...tracks.values()].filter(t => t.rel.startsWith(start + name + "/")).sort((a, b) => order(a.rel, b.rel)) }))), ...here.map((t, i) => song(t, here, i))];
}

function visit(p) { trail.push(p); page(); $("page").scrollTop = 0; }
function page() {
    const p = trail[trail.length - 1];
    if (!p) { go("top"); return; }
    $("page-title").textContent = p.title; $("page-sub").textContent = p.sub; picture($("page-art"), p.art);
    $("page-grid").replaceChildren(...(p.albums || []).map(album));
    $("list").replaceChildren(...(p.folder ? inside(p.folder) : p.albums ? [] : p.songs.map((t, i) => row((t.n ? t.n + ". " : "") + t.title, t.artist !== t.by ? t.artist : "", t.secs ? clock(t.secs) : "", () => { if (playing(t) && wanted) full(); else start(p.songs, i); }, playing(t)))));
    $("page-play").onclick = () => start(p.songs, 0);
    $("page-mix").onclick = () => start(mixed(p.songs), 0);
    go("page");
}
function go(name) { for (const id of ["top", "page", "full"]) $(id).hidden = id !== name; $("nav").hidden = name !== "top"; }
function mixed(list) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
function mark() { if (!$("page").hidden) { const y = $("page").scrollTop; page(); $("page").scrollTop = y; } else if (!$("top").hidden && view !== "albums" && view !== "artists") { const y = $("top").scrollTop; front(); $("top").scrollTop = y; } if (!$("full").hidden) upnext(); }

// --- playing
const current = () => tracks.get(queue[at]);
function start(list, i) { queue = list.slice(0, 5000).map(t => t.id); misses = 0; choose(Math.min(i, queue.length - 1)); }
function choose(i, from = 0) {
    if (!queue[i]) return;
    at = i;
    const id = queue[at], old = audio;
    if (ready === id) { [audio, idle] = [idle, audio]; } else { audio.src = "file?" + id; }
    if (old !== audio) old.pause();
    ready = "";
    if (from > 5) audio.addEventListener("loadedmetadata", () => { audio.currentTime = from; }, { once: true });
    play(); remember(); mark();
}
function play() {
    const t = current();
    if (!t) return;
    if (!audio.src || audio.error) audio.src = "file?" + t.id;
    wanted = true;
    audio.play().catch(e => { if (e.name !== "AbortError" && e.name !== "NotSupportedError") problem(); });
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist || who(t), album: t.album });
    bar();
}
function problem() {        // skip a file that won't play, but not for ever
    if (!wanted) return;
    if (++misses < 5 && queue[at + 1]) { choose(at + 1); return; }
    wanted = false; bar(); $("from").textContent = "Couldn't play this. Is the drive still connected?"; $("from").className = "bad";
}
function step(by) { if (by < 0 && audio.currentTime > 5) audio.currentTime = 0; else if (queue[at + by]) choose(at + by); }
function remember() { if (at >= 0) keep("last", { queue: queue.slice(Math.max(0, at - 50), at + 500), at: Math.min(at, 50), time: Math.floor(audio.currentTime || 0) }); }
function restore() {
    const l = recall("last", null);
    if (!l || !Array.isArray(l.queue) || !tracks.has(l.queue[l.at])) return;
    const id = l.queue[l.at];
    queue = l.queue.filter(x => tracks.has(x)); at = queue.indexOf(id);
    audio.preload = "metadata"; audio.src = "file?" + id;
    if (l.time > 5) audio.addEventListener("loadedmetadata", () => { audio.currentTime = l.time; }, { once: true });
    bar();
}
function bar() {
    const t = current();
    $("bar").hidden = !t;
    if (!t) return;
    const from = [t.artist || who(t), t.album].filter(Boolean).join(" · "), total = audio.duration || t.secs;
    for (const id of ["title", "full-title"]) $(id).textContent = t.title;
    $("full-from").textContent = from;
    if (!$("from").className || wanted) { $("from").className = ""; $("from").textContent = from; }
    picture($("art"), t.id); picture($("full-art"), t.id);
    $("icon").setAttribute("d", wanted ? PAUSE : PLAY);
    if (seeking) return;
    $("seek").max = Math.floor(total) || 1; $("seek").value = audio.currentTime; times(audio.currentTime, total);
}
function times(now, total) { $("at").textContent = clock(now); $("left").textContent = total ? "−" + clock(total - now) : ""; $("seek").style.setProperty("--done", (total ? 100 * now / total : 0) + "%"); }
function upnext() { $("next-list").replaceChildren(...queue.slice(at + 1, at + 31).map((id, i) => { const t = tracks.get(id); return t && row(t.title, t.artist, t.secs ? clock(t.secs) : "", () => choose(at + 1 + i)); }).filter(Boolean)); }
let behind = "top";
function full() { if (!$("full").hidden) return; behind = $("page").hidden ? "top" : "page"; upnext(); go("full"); $("full").scrollTop = 0; }

for (const a of pair) {
    const mine = run => () => { if (a === audio) run(); };
    a.onplaying = mine(() => { wanted = true; misses = 0; bar(); });
    a.onpause = mine(() => { if (!a.ended && !a.error) { wanted = false; remember(); } bar(); });
    a.onended = mine(() => { if (queue[at + 1]) choose(at + 1); else { wanted = false; bar(); } });
    a.onerror = mine(problem);
    a.ontimeupdate = mine(() => {
        bar();
        const next = queue[at + 1];
        if (next && ready !== next && a.duration - a.currentTime < 20) { ready = next; idle.src = "file?" + next; idle.load(); }
    });
}
for (const b of document.querySelectorAll("#nav button")) b.onclick = () => { view = b.dataset.view; keep("view", view); $("find").value = ""; front(); };
let typing; $("find").oninput = () => { clearTimeout(typing); typing = setTimeout(front, 250); };
$("find").onkeydown = e => { if (e.key === "Enter") $("find").blur(); };
$("mix").onclick = () => start(mixed([...tracks.values()]), 0);
$("back").onclick = () => { trail.pop(); page(); };
$("open").onclick = full;
$("close").onclick = () => { go(behind); mark(); };
$("play").onclick = () => { if (wanted) audio.pause(); else play(); };
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("seek").oninput = () => { seeking = true; times(+$("seek").value, audio.duration); };
$("seek").onchange = () => { audio.currentTime = +$("seek").value; seeking = false; };
for (const [name, run] of [["play", play], ["pause", () => audio.pause()], ["nexttrack", () => step(1)], ["previoustrack", () => step(-1)]])
    if (navigator.mediaSession) navigator.mediaSession.setActionHandler(name, run);
setInterval(() => { if (!audio.paused) remember(); }, 15000);
setInterval(look, 3000);
addEventListener("pagehide", remember);
document.addEventListener("contextmenu", e => e.preventDefault());
look();
