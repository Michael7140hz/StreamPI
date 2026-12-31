/* The file manager on the Music tab. Everything here runs with the rights of whoever is signed in, not as root. */
"use strict";

const MUSIC = /\.(mp3|m4a|aac|flac|ogg|oga|opus|wav)$/i, PICTURE = /\.(jpe?g|png|webp)$/i;
let folder = "", picked = new Set(), entries = [], upload = null;
const under = (a, b) => a ? a + "/" + b : b;
const bytes = n => n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : n >= 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " kB";
const many = (n, word) => n.toLocaleString() + " " + word + (n === 1 ? "" : "s");

function files(input, ...args) {
    return new Promise((resolve, reject) => {
        const p = cockpit.spawn(["/opt/streampi/bin/streampi-files", ...args], { err: "message" });
        if (input !== null) p.input(JSON.stringify(input));
        let text = "";
        const answer = failure => {
            try { const j = JSON.parse(text); if (j.error) reject(new Error(j.error)); else resolve(j); } catch (e) { reject(failure || new Error("Unexpected reply from the Pi")); }
        };
        p.stream(d => { text += d; }).then(() => answer(null)).catch(ex => answer(new Error(ex.message || String(ex))));
    });
}

async function browse(to = folder) {
    let r;
    try { r = await files(null, "list", to); } catch (ex) {
        if (to) { browse(to.split("/").slice(0, -1).join("/")); } else say(ex.message, "bad");
        return;
    }
    if (to !== folder) picked.clear();
    folder = to; entries = r.entries;
    picked = new Set([...picked].filter(n => entries.some(e => e.name === n)));
    const parts = folder ? folder.split("/") : [];
    $("file-path").replaceChildren(...["Music", ...parts].flatMap((name, i, all) => [i ? make("span", { class: "note", text: "/" }) : null,
        i === all.length - 1 ? make("strong", { text: name }) : button(name, "link pf-m-inline", () => browse(parts.slice(0, i).join("/")))].filter(Boolean)));
    $("file-list").replaceChildren(...entries.map(e => line(
        make("td", { class: "pf-v6-c-table__td tick" }, make("input", { type: "checkbox", class: "pf-v6-c-check__input", checked: picked.has(e.name), "aria-label": "Select " + e.name,
            onchange: x => { if (x.currentTarget.checked) picked.add(e.name); else picked.delete(e.name); tools(); } })),
        e.dir ? make("td", { class: "pf-v6-c-table__td" }, button(e.name, "link pf-m-inline", () => browse(under(folder, e.name))))
            : make("td", { class: "pf-v6-c-table__td", text: e.name }),
        make("td", { class: "pf-v6-c-table__td end", text: e.dir ? many(e.count, "item") : bytes(e.size) }))));
    $("file-note").textContent = !r.writable ? "Only " + r.owner + " can change this folder. Sign in to Cockpit with that account to add or delete music."
        : (entries.length ? "" : "This folder is empty. Drag music files or whole folders here. ") + bytes(r.free) + " free for music." + (r.more ? " Only the first 5,000 entries are shown." : "");
    for (const id of ["file-add", "file-add-folder", "file-new"]) $(id).disabled = !r.writable || !!upload;
    tools();
}
function tools() {
    $("file-delete").disabled = !picked.size || !!upload || $("file-new").disabled;
    $("file-rename").disabled = picked.size !== 1 || !!upload || $("file-new").disabled;
    $("file-delete").textContent = picked.size > 1 ? "Delete " + picked.size : "Delete";
}

// --- uploading
// Send one file to Cockpit's own writer, which puts it in place only when all of it has arrived.
function send(file, path, progress, stop) {
    return new Promise((resolve, reject) => {
        const BLOCK = 16384, WINDOW = 2 << 20, CHUNK = 1 << 20;
        const channel = cockpit.channel({ payload: "fsreplace1", path, binary: true, size: file.size, "send-acks": "bytes", attrs: { mode: 0o644 } });
        let sent = 0, acked = 0, over = false, wake = () => {};
        const finish = error => { if (over) return; over = true; stop.now = () => {}; wake(); if (error) reject(error); else resolve(); };
        stop.now = () => { channel.close({ problem: "cancelled" }); finish(new Error("stopped")); };
        channel.addEventListener("control", (_e, m) => { if (m.command === "ack") { acked += m.bytes; progress(acked); wake(); } });
        channel.addEventListener("close", (_e, m) => finish(m.problem ? new Error(m.message || m.problem) : null));
        (async () => {
            while (sent < file.size && !over) {
                const chunk = new Uint8Array(await file.slice(sent, sent + CHUNK).arrayBuffer());
                for (let i = 0; i < chunk.length && !over; i += BLOCK) {
                    while (sent - acked >= WINDOW && !over) await new Promise(go => { wake = go; });
                    if (over) return;
                    const part = chunk.slice(i, i + BLOCK);
                    channel.send(part);
                    sent += part.length;
                }
            }
            if (!over) channel.control({ command: "done" });
        })().catch(ex => { channel.close({ problem: "cancelled" }); finish(ex); });
    });
}

// list: [{file, path}], path relative to the open folder
async function add(list) {
    if (upload || !list.length) return;
    const wanted = list.filter(x => (MUSIC.test(x.path) || PICTURE.test(x.path)) && !x.path.split("/").some(p => p.startsWith("."))).map(x => ({ file: x.file, path: x.path.normalize("NFC") }));
    const left = list.length - wanted.length;
    if (!wanted.length) { say("No music files in there. MP3, FLAC, AAC, Ogg, Opus and WAV can be played", "bad"); return; }
    const to = folder, me = { stop: { now() {} }, off: false };
    upload = me;
    $("file-progress").hidden = false; $("file-bar").value = 0;
    $("file-status").textContent = "Getting ready…";
    tools(); browse();
    let done = 0, failed = [], before = 0;
    // Cockpit signs out after a while without mouse or keys, which would cut a long upload short.
    // Its shell watches this page's mouse events, so give it one a minute, for as long as the upload runs.
    const awake = setInterval(() => window.dispatchEvent(new MouseEvent("mousemove")), 60000);
    try {
        const have = new Set((await files({ folder: to, files: wanted.map(x => [x.path, x.file.size]) }, "plan")).have);
        const todo = wanted.filter((_x, i) => !have.has(i)), total = todo.reduce((s, x) => s + x.file.size, 0) || 1, began = Date.now();
        for (const x of todo) {
            if (me.off) break;
            const show = n => {
                const at = before + n, secs = (Date.now() - began) / 1000, togo = secs > 5 && at ? Math.round((total - at) * secs / at) : 0;
                $("file-bar").value = at / total;
                $("file-status").textContent = (done + failed.length + 1) + " of " + todo.length + " · " + bytes(at) + " of " + bytes(total) + (togo ? " · about " + (togo < 90 ? Math.max(5, Math.ceil(togo / 5) * 5) + " seconds" : Math.round(togo / 60) + " minutes") + " left" : "");
            };
            show(0);
            try { await send(x.file, "/srv/music/" + under(to, x.path), show, me.stop); done++; } catch (ex) { if (me.off) break; failed.push(x.path + ": " + ex.message); if (failed.length > 20) break; }
            before += x.file.size;
        }
        const extra = [have.size ? many(have.size, "file") + " already there" : "", left ? many(left, "other file") + " left out" : ""].filter(Boolean).join(", ");
        if (me.off) say("Stopped after " + many(done, "file"), "");
        else if (failed.length) say(many(failed.length, "file") + " didn't upload. First: " + failed[0], "bad");
        else say("Added " + many(done, "file") + (extra ? " (" + extra + ")" : ""), "ok");
    } catch (ex) { say(ex.message, "bad"); }
    clearInterval(awake);
    upload = null;
    $("file-progress").hidden = true;
    await browse();
    if (done && st && st.current === "music") { run("music-scan").catch(() => {}); setTimeout(() => { if (tab === "music" && !upload) loaders.music(); }, 5000); }
}

// what was dropped: files, or folders with everything in them
async function dropped(items) {
    const out = [];
    const read = async (entry, path) => {
        if (entry.isFile) out.push({ file: await new Promise((ok, no) => entry.file(ok, no)), path: path + entry.name });
        else if (entry.isDirectory) {
            const reader = entry.createReader();
            for (;;) {      // gives a hundred at a time
                const some = await new Promise((ok, no) => reader.readEntries(ok, no));
                if (!some.length) break;
                for (const e of some) await read(e, path + entry.name + "/");
            }
        }
    };
    for (const { entry, file } of items) if (entry && entry.isDirectory) await read(entry, ""); else if (file) out.push({ file, path: file.name });
    return out;
}

function wireFiles() {
    const change = async (doing, done, input, ...args) => {
        say(doing);
        try { await files(input, ...args); say(done, "ok"); picked.clear(); } catch (ex) { say(ex.message, "bad"); }
        await browse();
        if (st && st.current === "music") run("music-scan").catch(() => {});
    };
    $("file-add").onclick = () => $("file-pick").click();
    $("file-add-folder").onclick = () => $("file-pick-folder").click();
    for (const id of ["file-pick", "file-pick-folder"]) $(id).onchange = e => {
        const list = [...e.target.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name }));
        e.target.value = ""; add(list);
    };
    $("file-new").onclick = async () => { const n = await ask({ title: "New folder", text: "", ok: "Create", input: "" }); if (n) change("Creating…", "Folder created", null, "newfolder", folder, n); };
    $("file-rename").onclick = async () => {
        const old = [...picked][0], n = await ask({ title: "Rename", text: "", ok: "Rename", input: old });
        if (n && n !== old) change("Renaming…", "Renamed", null, "rename", under(folder, old), n);
    };
    $("file-delete").onclick = async () => {
        const names = [...picked], dirs = entries.some(e => e.dir && picked.has(e.name));
        if (await ask({ title: names.length === 1 ? "Delete " + names[0] + "?" : "Delete " + names.length + " items?", danger: true, ok: "Delete",
            text: (dirs ? "Folders are deleted with everything in them. " : "") + "This can't be undone." }))
            change("Deleting…", "Deleted", names.map(n => under(folder, n)), "delete");
    };
    $("file-stop").onclick = () => { if (upload) { upload.off = true; upload.stop.now(); } };
    const card = $("files-card");
    let depth = 0;
    const drag = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    card.addEventListener("dragenter", e => { if (drag(e)) { depth++; card.classList.add("drop"); } });
    card.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; card.classList.remove("drop"); } });
    // anywhere on the page: a missed drop must not make the browser open the file instead
    addEventListener("dragover", e => { if (drag(e)) e.preventDefault(); });
    addEventListener("drop", e => {
        if (!drag(e)) return;
        e.preventDefault(); depth = 0; card.classList.remove("drop");
        if (!card.contains(e.target) || $("file-new").disabled) return;
        const items = [...e.dataTransfer.items].filter(i => i.kind === "file").map(i => ({ entry: i.webkitGetAsEntry && i.webkitGetAsEntry(), file: i.getAsFile() }));
        dropped(items).then(add).catch(ex => say("Couldn't read what you dropped: " + ex.message, "bad"));
    });
    addEventListener("beforeunload", e => { if (upload) e.preventDefault(); });
}
