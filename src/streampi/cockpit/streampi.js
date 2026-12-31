/* StreamPI page for Cockpit. Every request goes through streampi-helper, which checks it;
 * this file only draws. Names from songs and devices are set with textContent, never as HTML. */
"use strict";

const HELPER = "/opt/streampi/bin/streampi-helper";
const TABS = ["player", "music", "podcasts", "sound", "bluetooth", "screen", "updates", "system"];
const $ = document.getElementById.bind(document);
let st = null, tab = "player", busy = 0, admin = false;

// make("button", {class, text, onclick, ...}, child, ...): null children and false attributes are skipped
function make(tag, options = {}, ...children) {
    const { text, ...rest } = options, node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    Object.keys(rest).filter(name => rest[name] !== false).forEach(name => {
        if (typeof rest[name] === "function") node[name] = rest[name];
        else node.setAttribute(name, rest[name] === true ? "" : rest[name]);
    });
    children.filter(Boolean).forEach(child => node.appendChild(child));
    return node;
}

const button = (text, kind, onclick) => make("button", { type: "button", class: "pf-v6-c-button pf-m-" + kind, text, onclick });
const cell = (...children) => make("td", { class: "pf-v6-c-table__td" }, ...children);
const line = (...cells) => make("tr", { class: "pf-v6-c-table__tr" }, ...cells);
function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), use = document.createElementNS(svg.namespaceURI, "use");
    svg.setAttribute("class", "pf-v6-svg");
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#i-" + name);
    svg.append(use);
    return svg;
}

// messages from the helper start with a small letter
const sentence = text => !text ? "" : /^i[A-Z]/.test(text) ? text : text[0].toUpperCase() + text.slice(1);

const run = (...args) => send_to(null, ...args);
function send_to(input, ...args) {
    return new Promise((resolve, reject) => {
        let text = "";
        const answer = failure => {
            try {
                const j = JSON.parse(text || "{}");
                if (j.error) reject(new Error(j.error)); else if (failure) reject(failure); else resolve(j);
            } catch (e) { reject(failure || new Error("Unexpected reply from the Pi")); }
        };
        const p = cockpit.spawn([HELPER, ...args], { superuser: "require", err: "message" });
        if (input !== null) p.input(input);
        p.stream(d => { text += d; })
            .then(() => answer(null))
            .catch(ex => answer(new Error(ex.message || String(ex))));
    });
}

function say(text, kind) { $("msg").textContent = sentence(text); $("msg").className = kind || ""; }

// Run a command from a button or menu: shows progress, reports the outcome, refreshes the page.
async function act(node, doing, done, ...args) {
    busy++;
    if (node) node.disabled = true;
    say(doing);
    try {
        const r = await run(...args);
        say(done, "ok");
        return r;
    } catch (ex) {
        say(ex.message, "bad");
        return null;
    } finally {
        busy--;
        if (node) node.disabled = false;
        await refresh();
        if (loaders[tab]) loaders[tab]();
    }
}

function ask({ title, text, ok, options, danger, input }) {
    const d = $("dialog"), s = $("dialog-select");
    $("ask-title").textContent = title;
    $("dialog-text").textContent = text;
    $("ask-yes").textContent = ok;
    $("ask-yes").className = "pf-v6-c-button " + (danger ? "pf-m-danger" : "pf-m-primary");
    $("dialog-pick").hidden = !options;
    $("dialog-write").hidden = input === undefined;
    $("dialog-input").value = input || "";
    s.replaceChildren(...(options || []).map(([v, t]) => make("option", { value: v, text: t })));
    d.returnValue = "cancel";
    return new Promise(resolve => {
        d.addEventListener("close", () => resolve(d.returnValue === "ok" ? (options ? s.value : input !== undefined ? $("dialog-input").value.trim() : true) : null), { once: true });
        d.showModal();
        if (input !== undefined) { $("dialog-input").focus(); $("dialog-input").select(); }
    });
}

// set a control unless someone is using it
function put(id, value) { const n = $(id); if (document.activeElement !== n) n.value = value; if (n.type === "range") fill(n); }
// the filled part of a slider
function fill(n) { n.style.setProperty("--at", 100 * (n.value - n.min) / (n.max - n.min) + "%"); }
function choices(box, name, items, onpick) {
    if (box.contains(document.activeElement) && busy) return;
    box.replaceChildren(...items.map((i, n) => make("div", { class: "pf-v6-c-radio" },
        make("input", { class: "pf-v6-c-radio__input", type: "radio", id: name + n, name, value: i.value, checked: i.on, onchange: () => onpick(i) }),
        make("label", { class: "pf-v6-c-radio__label", for: name + n, text: i.label },
            i.tag ? make("span", { class: i.live ? "pf-v6-c-label pf-m-compact pf-m-filled pf-m-green" : "pf-v6-c-label pf-m-compact pf-m-filled pf-m-blue" }, make("span", { class: "pf-v6-c-label__content" }, make("span", { class: "pf-v6-c-label__text", text: i.tag }))) : null),
        i.small ? make("span", { class: "pf-v6-c-radio__description", text: i.small }) : null)));
}
const app = id => st.apps.find(a => a.id === id) || { name: id };

function draw() {
    const c = st.conf;
    $("reboot-card").hidden = !st.reboot;
    const n = st.now;
    $("now").textContent = st.running !== "active" ? "The player is " + (st.running === "activating" ? "starting" : "off")
        : n.title ? n.title + (n.artist ? " · " + n.artist : "") : "Nothing playing";
    $("now-app").textContent = app(st.current).name + (n.status ? ", " + n.status.toLowerCase() : "") + (st.current !== c.APP ? " (until the next restart)" : "");
    choices($("apps"), "app", st.apps.map(a => ({
        value: a.id, label: a.name, small: sentence(a.quality), on: a.id === c.APP, live: a.id === st.current,
        tag: a.id === st.current ? "Open now" : a.id === "plexamp" && !st.plexamp.version ? "Not installed yet" : "" })),
    async i => {
        if (!await ready(i.value)) { draw(); return; }
        act(null, "opening " + i.label + "…", i.label + " opens on boot from now on", ...(i.value === c.APP ? ["switch", i.value] : ["set", "APP=" + i.value]));
    });
    put("home-open", c.HOME_OPEN); put("icons", c.ICONS);
    drawMenu();
    drawPlexamp();
    if ($("once").options.length !== st.apps.length) $("once").replaceChildren(...st.apps.map(a => make("option", { value: a.id, text: a.name })));
    if (!$("site").options.length) $("site").append(...st.sites.map(s => make("option", { value: s, text: "music." + s })));
    put("site", c.AMAZON_SITE);
    put("plex", c.PLEX);
    put("knob-press", c.KNOB_PRESS); put("knob-step", c.KNOB_STEP); put("dac", c.DAC); put("auto", c.AUTO_UPDATE);
    put("max", c.MAX_VOLUME); $("max-out").textContent = $("max").value + "%";
    $("volume").max = c.MAX_VOLUME; fill($("volume"));
    put("rotate", c.ROTATE);
    const zooms = ["0.8", "0.9", "1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.75", "2.0"];
    if (!zooms.includes(c.ZOOM)) zooms.push(c.ZOOM);
    if ($("zoom").options.length !== zooms.length) $("zoom").replaceChildren(...zooms.map(z => make("option", { value: z, text: Math.round(z * 100) + "%" })));
    put("zoom", c.ZOOM);
    $("chrome-line").textContent = "Chrome " + (st.chrome || "is not installed") + (st.restartWanted ? " (starts when the player restarts)" : "");
    const j = st.updateJob, p = st.packageJob;
    $("up-status").textContent = j === "running" ? "Installing updates… this can take several minutes. Don't switch the Pi off." : j === "done" ? "The last update finished" : j === "failed" ? "The last update failed; see the logs for streampi-update" : "";
    $("up-status").hidden = !$("up-status").textContent;
    $("up-status").className = j === "failed" ? "bad" : "note";
    const l = st.lastUpdate;
    $("last-run").textContent = j === "running" ? "Running now…" : !l ? "None yet" : !l.time ? "The last run didn't finish: " + l.error
        : new Date(l.time * 1000).toLocaleString() + ": " + (sentence(l.error) || (l.installed ? l.installed + " updates installed" : "No new updates"));
    $("last-run").className = l && l.error && j !== "running" ? "bad" : "note";
    $("checks").replaceChildren(...(l ? l.checks : []).map(c => make("li", { class: c.ok ? "" : "warn" }, icon(c.ok ? "ok" : "warn"), make("span", { text: (c.ok ? "" : "Look: ") + sentence(c.text) }))));
    $("up-apply").disabled = j === "running";
    $("pkg-note").textContent = "Version " + st.version + (p === "running" ? ", updating now…" : p === "failed" ? "; the last update failed, see the logs for streampi-package" : "")
        + (st.packageUrl ? "" : ". Set the download address in /etc/streampi/update.conf to update from here, or run the new package's install.sh.");
    $("pkg-update").hidden = !st.packageUrl;
    const gb = x => (x / 1e9).toFixed(1) + " GB", up = st.uptime;
    $("device-facts").replaceChildren(...[[st.host, "Name"], [st.model.replace(/ Rev.*/, "") || "Unknown", "Board"], [st.temp + " °C", "Temperature"],
        [st.memUsed + " of " + st.memTotal + " MB", "Memory in use"], [gb(st.diskFree) + " of " + gb(st.diskTotal), "SD card free"],
        [(up >= 86400 ? Math.floor(up / 86400) + "d " : "") + Math.floor(up / 3600) % 24 + "h " + Math.floor(up / 60) % 60 + "m", "Running for"], [st.version, "StreamPI version"]]
        .map(([v, k]) => line(make("th", { class: "pf-v6-c-table__th", scope: "row", text: k }), make("td", { class: "pf-v6-c-table__td", text: v }))));
}

let icons = {};
function drawMenu() {
    if (busy && $("menu-apps").contains(document.activeElement)) return;
    const hidden = st.conf.HIDDEN.split(",");
    $("menu-apps").replaceChildren(...st.apps.filter(a => a.id !== "home").map(a => {
        const own = icons[a.id] && icons[a.id].own;
        return line(
            make("td", { class: "pf-v6-c-table__td tick" }, make("input", { class: "pf-v6-c-check__input", type: "checkbox", id: "menu-" + a.id, checked: !hidden.includes(a.id), onchange: e => {
                const left = hidden.filter(x => x && x !== a.id);
                if (!e.currentTarget.checked) left.push(a.id);
                act(null, "Saving…", "Menu saved", "set", "HIDDEN=" + left.join(","));
            } })),
            make("td", { class: "pf-v6-c-table__td tick" }, icons[a.id] ? make("img", { class: "app-icon", alt: "", src: "data:image/png;base64," + icons[a.id].png }) : make("span", { class: "app-icon", text: a.name[0] })),
            cell(make("label", { for: "menu-" + a.id, text: a.name })),
            cell(make("div", { class: "actions" }, own ? button("Remove picture", "link", e => act(e.currentTarget, "Removing…", "Picture removed", "icon-clear", a.id)) : null,
                button("Choose picture", "link", () => { $("icon-pick").dataset.app = a.id; $("icon-pick").click(); }))));
    }));
}

// Make any picture a small square PNG. Drawing it anew also leaves behind whatever else the file held.
async function squared(file) {
    if (file.size > 20e6) throw new Error("that picture is too large");
    const img = new Image();
    try {       // Cockpit's page rules allow data: pictures, not blob: ones
        img.src = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
        await img.decode();
    } catch (e) { throw new Error("that file isn't a picture this browser can read"); }
    const c = document.createElement("canvas"), side = Math.min(img.naturalWidth, img.naturalHeight);
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    if (side) g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    else g.drawImage(img, 0, 0, 256, 256);
    return c.toDataURL("image/png").split(",")[1];
}

function drawPlexamp() {
    const p = st.plexamp, open = st.current === "plexamp";
    $("plexamp-card").hidden = !(p.job === "running" || p.job === "failed" || (p.version && open));
    $("plexamp-unlink").hidden = !p.linked;
    $("plexamp-login").hidden = p.linked || !p.login || !open;
    $("plexamp-login").textContent = p.login;
    $("plexamp-text").textContent = p.job === "running" ? "Installing Caldera Music… choose Plexamp again when this message goes away."
        : p.job === "failed" && !p.version ? "Caldera Music didn't install; see the logs for streampi-caldera."
        : p.linked ? "Caldera Music " + p.version + " is linked. In Plexamp on your phone or computer, choose StreamPI as the player to send music here."
        : p.login ? "Link your Plex account: open plex.tv/link on your phone or computer and enter the code below. Plex warns that another device is signing in; that is this Pi."
        : "Getting a code from Plex…";
}

// Plexamp needs Caldera Music first; offer to install it.
async function ready(id) {
    if (id !== "plexamp" || st.plexamp.version) return true;
    if (st.plexamp.job === "running") { say("Caldera Music is still installing"); return false; }
    if (await ask({ title: "Install Plexamp?", ok: "Install",
        text: "This downloads Caldera Music, the replacement for Plexamp headless, from its maker Caldera Homes. It is closed-source and its downloads have no published checksums. While it is open, Plex apps on your home network can play to this Pi. You need a Plex server at home, and maybe a Plex pass." }))
        await act(null, "Starting the download…", "Installing; this takes a minute or two", "plexamp-install");
    return false;
}

async function refresh() {
    if (!admin) return;
    try { st = await run("status"); draw(); } catch (ex) { say(ex.message, "bad"); }
}

const loaders = {
    async player() { try { icons = (await run("icons")).icons; if (st) drawMenu(); } catch (ex) { say(ex.message, "bad"); } },
    async music() {
        try {
            const m = await run("music"), size = n => n >= 1e12 ? (n / 1e12).toFixed(1) + " TB" : Math.round(n / 1e9) + " GB";
            const list = [{ value: "sd", label: "SD card", small: "The folder " + m.sd, on: m.from === "sd" },
                ...m.drives.map(d => ({ value: d.uuid, label: d.name, small: size(d.size) + ", " + d.type + (d.usable ? "" : ": can't be read here"), on: d.uuid === m.from }))];
            if (m.from !== "sd" && !m.drives.some(d => d.uuid === m.from)) list.push({ value: m.from, label: "The chosen drive", small: "Not connected. It is used again as soon as you plug it in.", on: true });
            choices($("music-places"), "place", list, i => act(null, "Opening " + i.label + "…", i.label + " is used for music", "music-source", i.value, ""));
            $("music-form").hidden = m.from === "sd" || !m.connected;
            put("music-folder", m.folder);
            $("music-form").dataset.from = m.from;
            const l = m.library, n = (k, word) => k.toLocaleString() + " " + word + (k === 1 ? "" : "s");
            $("music-count").textContent = !l ? "Not read yet" : l.missing ? "The drive isn't connected" : n(l.tracks, "song") + " in " + n(l.albums, "album");
            $("music-note").textContent = !m.open ? "The library is read while Music is open on the screen." : l && l.skipped ? n(l.skipped, "file") + " can't be played here." : "New files are found within five minutes.";
            $("music-scan").hidden = !m.open; $("music-open").hidden = m.open;
            if (!upload) browse();
        } catch (ex) { say(ex.message, "bad"); }
    },
    async podcasts() {
        try {
            const list = (await run("podcasts")).podcasts;
            $("pod-note").textContent = list.length ? "New episodes are looked for every hour while Podcasts is open on the screen." : "None yet. Add one above, then open Podcasts on the screen.";
            $("pod-open").hidden = !list.length || st.current === "podcasts";
            $("pod-list").replaceChildren(...list.map(p => line(
                make("td", { class: "pf-v6-c-table__td", text: p.title }, make("small", { text: [p.site, p.episodes + (p.episodes === 1 ? " episode" : " episodes"),
                    p.latest ? "latest " + new Date(p.latest * 1000).toLocaleDateString() : ""].filter(Boolean).join(" · ") }),
                p.error ? make("small", { class: "bad", text: "Last look failed: " + p.error }) : null),
                cell(make("div", { class: "actions" }, button("Remove", "link", async e => {
                    const b = e.currentTarget;
                    if (await ask({ title: "Remove " + p.title + "?", text: "It disappears from the screen. You can add it again later.", ok: "Remove", danger: true }))
                        act(b, "Removing…", p.title + " removed", "podcast-remove", p.id);
                }))))));
        } catch (ex) { say(ex.message, "bad"); }
    },
    async sound() {
        try {
            const s = await run("sound");
            put("volume", s.volume);
            $("volume-out").textContent = s.muted ? "Muted" : s.volume + "%";
            $("mute").textContent = s.muted ? "Unmute" : "Mute";
            $("rate").textContent = s.rate ? "Playing at " + s.rate : "";
            choices($("outputs"), "out", s.outputs.map(o => ({ value: o.node, label: o.name, on: o.default })),
                i => act(null, "Switching…", "Playing through " + i.label, "output", i.value));
        } catch (ex) { say(ex.message, "bad"); }
    },
    async bluetooth() { try { drawBt(await run("bluetooth")); } catch (ex) { say(ex.message, "bad"); } },
    async screen() {
        if ($("mode").options.length > 1) { put("mode", st.conf.MODE); return; }
        let m = { modes: [] };
        try { m = await run("modes"); $("mode-note").textContent = "Connected on " + m.output; } catch (ex) { $("mode-note").textContent = sentence(ex.message); }
        const list = m.modes.filter(x => x.mode !== st.conf.MODE);
        if (st.conf.MODE) list.unshift({ mode: st.conf.MODE, label: st.conf.MODE.replace("@", ", ") });
        $("mode").replaceChildren(make("option", { value: "", text: "The screen's own choice" }), ...list.map(x => make("option", { value: x.mode, text: x.label + (x.current ? " (now)" : "") })));
        put("mode", st.conf.MODE);
    },
};

function drawBt(b) {
    $("bt-power").textContent = b.on ? "Turn off Bluetooth" : "Turn on Bluetooth";
    $("bt-power").className = "pf-v6-c-button " + (b.on ? "pf-m-secondary" : "pf-m-primary");
    $("bt-power").dataset.next = b.on ? "off" : "on";
    $("bt-scan").hidden = !b.on;
    $("bt-note").textContent = sentence(b.problem) || (b.on ? "Put the speaker or headphones in pairing mode, then look for devices."
        : "Bluetooth is off. Leave it off if you don't use it: some of its security flaws have no fix yet.");
    $("bt-list").replaceChildren(...b.devices.map(d => line(
        make("td", { class: "pf-v6-c-table__td", text: d.name }, make("small", { text: d.connected ? "Connected" : d.paired ? "Paired" : "New" })),
        cell(make("div", { class: "actions" },
            d.connected ? button("Disconnect", "secondary", e => act(e.currentTarget, "Disconnecting…", "Disconnected", "bt-disconnect", d.mac))
                : button(d.paired ? "Connect" : "Pair", "secondary", e => act(e.currentTarget, "Connecting to " + d.name + "… this can take half a minute", "Playing through " + d.name, "bt-connect", d.mac)),
            d.paired ? button("Forget", "link", e => act(e.currentTarget, "Removing…", "Forgotten", "bt-remove", d.mac)) : null)))));
}

function show(name) {
    tab = name;
    for (const t of TABS) { $(t).hidden = t !== name; const b = $("tab-" + t); b.classList.toggle("pf-m-current", t === name);
        if (t === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
    say("");
    if (admin && st && loaders[name]) loaders[name]();
}

function wire() {
    for (const t of TABS) $("tab-" + t).onclick = () => show(t);
    for (const b of document.querySelectorAll("[data-key]")) b.onclick = () => act(b, "", "", "key", b.dataset.key);
    for (const b of document.querySelectorAll("[data-power]")) b.onclick = async () => {
        const off = b.dataset.power === "poweroff";
        if (await ask({ title: off ? "Shut down the Pi?" : "Restart the Pi?", text: off ? "Unplug it and plug it back in to start it again." : "Music stops for about a minute.", ok: off ? "Shut down" : "Restart", danger: off }))
            act(b, off ? "Shutting down…" : "Restarting…", off ? "Shutting down" : "Restarting; this page comes back in about a minute", "power", b.dataset.power);
    };
    const setting = (id, key, what) => { $(id).onchange = () => { const v = $(id).value; $(id).blur(); act($(id), "Saving…", what + " saved", "set", key + "=" + v); }; };
    setting("site", "AMAZON_SITE", "country"); setting("knob-press", "KNOB_PRESS", "knob"); setting("knob-step", "KNOB_STEP", "knob");
    setting("max", "MAX_VOLUME", "limit"); setting("rotate", "ROTATE", "rotation"); setting("zoom", "ZOOM", "size");
    setting("mode", "MODE", "resolution"); setting("auto", "AUTO_UPDATE", "choice");
    $("max").oninput = () => { fill($("max")); $("max-out").textContent = $("max").value + "%"; };
    $("volume").oninput = () => { fill($("volume")); $("volume-out").textContent = $("volume").value + "%"; };
    $("volume").onchange = () => { const v = $("volume").value; $("volume").blur(); act(null, "", "", "volume", v); };
    $("mute").onclick = () => act($("mute"), "", "", "key", "mute");
    $("dac").onchange = () => { const v = $("dac").value; $("dac").blur(); act($("dac"), "Saving…", "Saved; restart the Pi to use it", "set-dac", v); };
    $("once-go").onclick = async () => { if (await ready($("once").value)) act($("once-go"), "Opening…", "Opened until the next restart", "switch", $("once").value); };
    $("plexamp-unlink").onclick = async () => {
        if (await ask({ title: "Unlink Plex?", text: "Caldera Music forgets this Plex account and asks for a new code.", ok: "Unlink", danger: true }))
            act($("plexamp-unlink"), "Unlinking…", "Unlinked", "plexamp-unlink");
    };
    $("plex").onchange = async () => {
        const v = $("plex").value; $("plex").blur();
        if (v === "off" && !await ask({ title: "Remove the Plex choices?", text: "Plexamp and Plex Web disappear from the list, and Caldera Music and its Plex sign-in are deleted. You can turn them on again here.", ok: "Remove", danger: true })) { put("plex", "on"); return; }
        act($("plex"), "Saving…", v === "off" ? "Plex removed" : "Plex choices shown", "plex", v);
    };
    setting("home-open", "HOME_OPEN", "home menu");
    $("icons").onchange = async () => {
        const v = $("icons").value; $("icons").blur();
        if (v === "letters") { act($("icons"), "Saving…", "The menu shows letters", "set", "ICONS=letters"); return; }
        const r = await act($("icons"), "Getting the icons from the services' websites… this can take a minute", "Icons saved", "icons-get");
        if (r) say(r.found + " icons found" + (r.missing.length ? "; not found: " + r.missing.join(", ") : ""), "ok");
    };
    $("icon-pick").onchange = async e => {
        const file = e.target.files[0], id = e.target.dataset.app;
        e.target.value = "";
        if (!file) return;
        try { say("Saving…"); await send_to(await squared(file), "icon-set", id); say("Picture saved", "ok"); } catch (ex) { say(ex.message, "bad"); }
        loaders.player();
    };
    $("music-form").onsubmit = e => { e.preventDefault(); const v = $("music-folder").value; $("music-folder").blur(); act($("music-use"), "Saving…", "Folder saved", "music-source", $("music-form").dataset.from, v); };
    $("music-scan").onclick = () => act($("music-scan"), "One moment…", "Looking for new music", "music-scan");
    $("music-open").onclick = () => act($("music-open"), "Opening…", "Music is open until the next restart", "switch", "music");
    $("pod-form").onsubmit = async e => {
        e.preventDefault();
        const address = $("pod-url").value.trim();
        if (!address) return;
        const r = await act($("pod-add"), "Checking the feed…", "Added", "podcast-add", address);
        if (r) { $("pod-url").value = ""; say("Added " + r.title + ", " + r.episodes + (r.episodes === 1 ? " episode" : " episodes"), "ok"); }
    };
    $("pod-open").onclick = () => act($("pod-open"), "Opening…", "Podcasts is open until the next restart", "switch", "podcasts");
    $("restart").onclick = () => act($("restart"), "Restarting the player…", "The player restarted", "restart");
    $("signout").onclick = async () => {
        const a = await ask({ title: "Sign out", text: "This deletes the saved sign-in from the Pi. You'll sign in again on the touchscreen.", ok: "Sign out", danger: true,
            options: [...st.apps.filter(x => x.signedin).map(x => [x.id, x.name]), ["all", "Every service"]] });
        if (a) act($("signout"), "Signing out…", "Signed out", "signout", a);
    };
    $("bt-power").onclick = () => act($("bt-power"), "One moment…", "Bluetooth is " + $("bt-power").dataset.next, "bt-power", $("bt-power").dataset.next);
    $("bt-scan").onclick = () => act($("bt-scan"), "Looking for about 12 seconds…", "Done looking", "bt-scan");
    $("up-check").onclick = async () => {
        const r = await act($("up-check"), "Checking…", "checked", "update-check");
        if (r) $("up-list").replaceChildren(...(r.updates.length ? r.updates.map(u => line(make("td", { class: "pf-v6-c-table__td", text: u.name }), make("td", { class: "pf-v6-c-table__td", text: (u.old ? u.old + " → " : "") + u.new }))) : [line(make("td", { class: "pf-v6-c-table__td", text: "Everything is up to date" }))]));
    };
    $("up-apply").onclick = () => act($("up-apply"), "Starting…", "Installing updates in the background", "update-apply");
    $("pkg-update").onclick = () => act($("pkg-update"), "Downloading…", "Installing the new version; the player restarts when it's done", "package-update");
}

wire();
wireFiles();
show("player");
const perm = cockpit.permission({ admin: true });
perm.addEventListener("changed", async () => {
    admin = perm.allowed === true;
    $("admin-hint").hidden = perm.allowed !== false;
    if (admin) { await refresh(); if (loaders[tab]) loaders[tab](); }
});
setInterval(() => { if (!busy && !document.hidden && !$("dialog").open && !document.activeElement.matches("select, input")) refresh(); }, 6000);
