/* The podcast screen. Titles and notes come from strangers' feeds: they are only ever set as text. */
"use strict";
const $ = document.getElementById.bind(document), audio = $("audio");
const PLAY = "M7 4v16l13-8z", PAUSE = "M6 5h4v14H6zM14 5h4v14h-4z";
const recall = (name, empty) => { try { return JSON.parse(localStorage.getItem(name)) || empty; } catch (e) { return empty; } };
const keep = (name, value) => { try { localStorage.setItem(name, JSON.stringify(value)); } catch (e) { /* storage is full: go on without */ } };
let heard = recall("heard", {});        // episode: [seconds, length, when, finished]
let now = recall("last", null);         // {show, showTitle, art, episode}
let view = null, queue = [], shown = "", seeking = false, wanted = false;

const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
const day = t => t ? new Date(t * 1000).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : "";
const long = s => !s ? "" : s < 5400 ? Math.max(1, Math.round(s / 60)) + " min" : Math.floor(s / 3600) + " h " + Math.round(s % 3600 / 60) % 60 + " min";
const get = async path => { const r = await fetch(path); if (!r.ok) throw new Error(r.status); return r.json(); };
function make(tag, text) { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; }
function picture(img, url) { if (img.dataset.url === url) return; img.dataset.url = url; img.onerror = () => { img.onerror = null; img.src = "none.svg"; }; img.src = url || "none.svg"; }
function go(name) { for (const id of ["home", "show", "full"]) $(id).hidden = id !== name; }

// --- lists
async function home() {
    let list;
    try { list = await get("shows"); } catch (e) { return; }       // the service is restarting; the next look finds it
    $("empty").hidden = list.length > 0;
    if (JSON.stringify(list) === shown) return;
    shown = JSON.stringify(list);
    $("grid").replaceChildren(...list.map(s => {
        const b = make("button"), i = make("img");
        i.loading = "lazy"; i.decoding = "async"; i.alt = "";
        picture(i, s.picture);
        b.append(i, make("b", s.title), make("span", s.error ? "Not available: " + s.error : s.loading ? "Loading…" : day(s.latest)));
        b.onclick = () => { if (s.episodes) open(s.id); };
        return b;
    }));
}

async function open(id) {
    try { view = { id, ...await get("show?" + id) }; } catch (e) { return; }
    $("show-title").textContent = view.title;
    $("show-author").textContent = view.author === view.title ? "" : view.author;
    draw(); go("show"); $("show").scrollTop = 0;
}

function draw() {
    if (!view) return;
    $("list").replaceChildren(...view.episodes.map(e => {
        const b = make("button"), h = heard[e.id], on = now && now.episode.id === e.id;
        const state = h && h[3] ? "Played" : h && h[0] > 5 ? clock(h[1] - h[0]) + " left" : "";
        b.className = on ? "now" : h && h[3] ? "done" : "";
        b.append(make("b", e.title), make("span", [day(e.date), long(e.length), state].filter(Boolean).join(" · ")));
        b.onclick = () => { if (on && !audio.paused) full(); else start(view, e); };
        return b;
    }));
}

// --- playing
function start(show, episode) {
    if (!now || now.episode.id !== episode.id || !audio.src) {
        remember();
        now = { show: show.id, showTitle: show.title, art: episode.picture || show.picture, episode };
        keep("last", now);
        load();
    }
    if (show.episodes) queue = show.episodes;
    play();
}

function load() {
    const h = heard[now.episode.id];
    audio.src = now.episode.sound;
    const from = h && !h[3] ? h[0] : 0;
    if (from > 5) audio.addEventListener("loadedmetadata", () => { audio.currentTime = from; }, { once: true });
}

function play() {
    if (!now) return;
    if (!audio.src || audio.error) load();
    wanted = true;
    bar();
    audio.play().catch(e => { if (e.name !== "AbortError") problem(); });
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: now.episode.title, artist: now.showTitle, artwork: now.art ? [{ src: now.art }] : [] });
}
function problem() { if (!wanted) return; wanted = false; bar(); $("from").textContent = "Couldn't play this. Check the internet connection, or try another episode."; $("from").className = "bad"; }

function remember(finished) {
    if (!now || !audio.src || !(audio.currentTime > 0)) return;
    if (audio.duration - audio.currentTime < 10) finished = true;
    heard[now.episode.id] = [Math.floor(audio.currentTime), Math.floor(audio.duration) || now.episode.length, Date.now(), finished ? 1 : 0];
    const ids = Object.keys(heard);
    if (ids.length > 600) for (const id of ids.sort((a, b) => heard[a][2] - heard[b][2]).slice(0, 100)) delete heard[id];
    keep("heard", heard);
}

async function step(by) {       // the next or previous episode in the show's list
    if (!now) return;
    if (by < 0 && audio.currentTime > 10) { audio.currentTime = 0; return; }
    if (!queue.length) { try { queue = (await get("show?" + now.show)).episodes; } catch (e) { return; } }
    const next = queue[queue.findIndex(e => e.id === now.episode.id) + by];
    if (next) start({ id: now.show, title: now.showTitle, picture: now.art, episodes: queue }, next);
}
const jump = by => { if (audio.duration) audio.currentTime = Math.min(audio.duration - 1, Math.max(0, audio.currentTime + by)); };

function bar() {
    $("bar").hidden = !now;
    if (!now) return;
    const h = heard[now.episode.id], total = audio.duration || (h && h[1]) || now.episode.length, at = audio.src && audio.currentTime || (h && !h[3] ? h[0] : 0);
    for (const id of ["title", "full-title"]) $(id).textContent = now.episode.title;
    $("full-show").textContent = [now.showTitle, day(now.episode.date)].filter(Boolean).join(" · ");
    if (!$("from").className || wanted) { $("from").className = ""; $("from").textContent = wanted && audio.readyState < 3 ? "Loading…" : now.showTitle; }
    $("notes").textContent = now.episode.notes;
    picture($("art"), now.art); picture($("full-art"), now.art);
    $("icon").setAttribute("d", wanted ? PAUSE : PLAY);
    if (seeking) return;
    $("seek").max = Math.floor(total) || 1; $("seek").value = at; $("seek").disabled = !audio.duration;
    times(at, total);
}
function times(at, total) { $("at").textContent = clock(at); $("left").textContent = total ? "−" + clock(total - at) : ""; $("seek").style.setProperty("--done", (total ? 100 * at / total : 0) + "%"); }
let behind = "home";
function full() { if (!$("full").hidden) return; behind = $("show").hidden ? "home" : "show"; go("full"); $("full").scrollTop = 0; }

$("back").onclick = () => { view = null; go("home"); home(); };
$("open").onclick = full;
$("close").onclick = () => { draw(); go(behind); };
$("play").onclick = () => { if (wanted) audio.pause(); else play(); };
$("minus").onclick = () => jump(-30);
$("plus").onclick = () => jump(30);
$("seek").oninput = () => { seeking = true; times(+$("seek").value, audio.duration); };
$("seek").onchange = () => { audio.currentTime = +$("seek").value; seeking = false; };
audio.onpause = () => { if (!audio.ended && !audio.error) { wanted = false; remember(); } bar(); };
audio.onplay = audio.onwaiting = audio.onloadedmetadata = () => { if (!audio.paused) wanted = true; bar(); };
audio.ontimeupdate = bar;
audio.onerror = problem;
audio.onplaying = () => { wanted = true; bar(); draw(); };
audio.onended = () => { remember(true); wanted = false; bar(); draw(); step(1); };
for (const [name, run] of [["play", play], ["pause", () => audio.pause()], ["nexttrack", () => step(1)], ["previoustrack", () => step(-1)]])
    if (navigator.mediaSession) navigator.mediaSession.setActionHandler(name, run);
setInterval(() => { if (!audio.paused) remember(); }, 15000);
setInterval(() => { if (!$("home").hidden) home(); }, 5000);
addEventListener("pagehide", () => remember());
document.addEventListener("contextmenu", e => e.preventDefault());
bar(); home();
