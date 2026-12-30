/* StreamPI page for Cockpit. Every request goes through streampi-helper, which checks it;
 * this file only draws. Names from songs and devices are set with textContent, never as HTML. */
"use strict";

const HELPER = "/opt/streampi/bin/streampi-helper";
const TABS = ["player", "sound", "bluetooth", "screen", "updates", "system"];
const $ = id => document.getElementById(id);
let st = null, tab = "player", busy = 0, admin = false;

function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
        if (k === "class") e.className = v;
        else if (k === "text") e.textContent = v;
        else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
        else if (v === true) e.setAttribute(k, "");
        else if (v !== false && v != null) e.setAttribute(k, v);
    }
    e.append(...kids.filter(k => k != null));
    return e;
}

function run(...args) {
    return new Promise((resolve, reject) => {
        let text = "";
        const answer = failure => {
            try {
                const j = JSON.parse(text || "{}");
                if (j.error) reject(new Error(j.error)); else if (failure) reject(failure); else resolve(j);
            } catch (e) { reject(failure || new Error("unexpected reply from the pi")); }
        };
        cockpit.spawn([HELPER, ...args], { superuser: "require", err: "message" })
            .stream(d => { text += d; })
            .then(() => answer(null))
            .catch(ex => answer(new Error(ex.message || String(ex))));
    });
}

function say(text, kind) { $("msg").textContent = text || ""; $("msg").className = "status" + (kind ? " " + kind : ""); }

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

function ask({ title, text, ok, options }) {
    const d = $("dialog"), s = $("dialog-select");
    $("dialog-title").textContent = title;
    $("dialog-text").textContent = text;
    $("dialog-ok").textContent = ok;
    s.hidden = !options;
    s.replaceChildren(...(options || []).map(([v, t]) => el("option", { value: v, text: t })));
    d.returnValue = "cancel";
    return new Promise(resolve => {
        d.addEventListener("close", () => resolve(d.returnValue === "ok" ? (options ? s.value : true) : null), { once: true });
        d.showModal();
    });
}

// set a control unless someone is using it
function put(id, value) { const n = $(id); if (document.activeElement !== n) n.value = value; }
function choices(box, name, items, onpick) {
    if (box.contains(document.activeElement) && busy) return;
    box.replaceChildren(...items.map(i => el("label", { class: "choice" },
        el("input", { type: "radio", name, value: i.value, checked: i.on, onchange: () => onpick(i) }),
        el("span", {}, el("b", { text: i.label }), i.small ? el("small", { text: i.small }) : null, i.tag ? el("span", { class: "tag", text: i.tag }) : null))));
}
const app = id => st.apps.find(a => a.id === id) || { name: id };

function draw() {
    const c = st.conf;
    $("host").textContent = st.host;
    $("reboot-card").hidden = !st.reboot;
    const n = st.now;
    $("now").textContent = st.running !== "active" ? "the player is " + (st.running === "activating" ? "starting" : "off")
        : n.title ? n.title + (n.artist ? " · " + n.artist : "") : "nothing playing";
    $("now-app").textContent = app(st.current).name + (n.status ? ", " + n.status.toLowerCase() : "") + (st.current !== c.APP ? " (until the next restart)" : "");
    choices($("apps"), "app", st.apps.map(a => ({
        value: a.id, label: a.name.toLowerCase(), small: a.quality, on: a.id === c.APP,
        tag: a.id === st.current ? "open now" : a.id === "plexamp" && !st.plexamp.version ? "not installed yet" : "" })),
    async i => {
        if (!await ready(i.value)) { draw(); return; }
        act(null, "opening " + i.label + "…", i.label + " opens on boot from now on", ...(i.value === c.APP ? ["switch", i.value] : ["set", "APP=" + i.value]));
    });
    drawPlexamp();
    if ($("once").options.length !== st.apps.length) $("once").replaceChildren(...st.apps.map(a => el("option", { value: a.id, text: a.name.toLowerCase() })));
    if (!$("site").options.length) $("site").append(...st.sites.map(s => el("option", { value: s, text: "music." + s })));
    put("site", c.AMAZON_SITE);
    put("plex", c.PLEX);
    put("knob-press", c.KNOB_PRESS); put("knob-step", c.KNOB_STEP); put("dac", c.DAC); put("auto", c.AUTO_UPDATE);
    put("max", c.MAX_VOLUME); $("max-out").textContent = $("max").value + "%";
    $("volume").max = c.MAX_VOLUME;
    put("rotate", c.ROTATE);
    const zooms = ["0.8", "0.9", "1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.75", "2.0"];
    if (!zooms.includes(c.ZOOM)) zooms.push(c.ZOOM);
    if ($("zoom").options.length !== zooms.length) $("zoom").replaceChildren(...zooms.map(z => el("option", { value: z, text: Math.round(z * 100) + "%" })));
    put("zoom", c.ZOOM);
    $("chrome-line").textContent = "chrome " + (st.chrome || "is not installed") + (st.restartWanted ? " (starts when the player restarts)" : "");
    const j = st.updateJob, p = st.packageJob;
    $("up-status").textContent = j === "running" ? "installing updates… this can take several minutes. don't switch the pi off." : j === "done" ? "the last update finished" : j === "failed" ? "the last update failed; see the logs for streampi-update" : "";
    $("up-status").className = "status" + (j === "failed" ? " bad" : j === "done" ? " ok" : "");
    const l = st.lastUpdate;
    $("last-run").textContent = j === "running" ? "running now…" : !l ? "none yet" : !l.time ? "the last run didn't finish: " + l.error
        : new Date(l.time * 1000).toLocaleString() + ": " + (l.error || (l.installed ? l.installed + " updates installed" : "no new updates"));
    $("last-run").className = "status" + (l && l.error && j !== "running" ? " bad" : "");
    $("checks").replaceChildren(...(l ? l.checks : []).map(c => el("li", { class: c.ok ? "" : "warn" }, el("b", { text: c.ok ? "ok" : "look" }), el("span", { class: "grow", text: c.text }))));
    $("up-apply").disabled = j === "running";
    $("pkg-note").textContent = "version " + st.version + (p === "running" ? ", updating now…" : p === "failed" ? "; the last update failed, see the logs for streampi-package" : "")
        + (st.packageUrl ? "" : ". set the download address in /etc/streampi/update.conf to update from here, or run the new package's install.sh.");
    $("pkg-update").hidden = !st.packageUrl;
    const gb = x => (x / 1e9).toFixed(1) + " GB", up = st.uptime;
    $("stats").replaceChildren(...[[st.model.replace(/ Rev.*/, "") || "unknown", "board"], [st.temp + " °C", "temperature"],
        [st.memUsed + " of " + st.memTotal + " MB", "memory in use"], [gb(st.diskFree) + " of " + gb(st.diskTotal), "sd card free"],
        [(up >= 86400 ? Math.floor(up / 86400) + "d " : "") + Math.floor(up / 3600) % 24 + "h " + Math.floor(up / 60) % 60 + "m", "running for"], [st.version, "streampi version"]]
        .map(([v, k]) => el("div", { class: "stat" }, el("div", { class: "v", text: v }), el("div", { class: "k", text: k }))));
}

function drawPlexamp() {
    const p = st.plexamp, open = st.current === "plexamp";
    $("plexamp-card").hidden = !(p.job === "running" || p.job === "failed" || (p.version && open));
    $("plexamp-unlink").hidden = !p.linked;
    $("plexamp-login").hidden = p.linked || !p.login || !open;
    $("plexamp-login").textContent = p.login;
    $("plexamp-text").textContent = p.job === "running" ? "installing caldera music… choose plexamp again when this message goes away."
        : p.job === "failed" && !p.version ? "caldera music didn't install; see the logs for streampi-caldera."
        : p.linked ? "caldera music " + p.version + " is linked. in plexamp on your phone or computer, choose StreamPI as the player to send music here."
        : p.login ? "link your plex account: open plex.tv/link on your phone or computer and enter the code below. plex warns that another device is signing in; that is this pi."
        : "getting a code from plex…";
}

// Plexamp needs Caldera Music first; offer to install it.
async function ready(id) {
    if (id !== "plexamp" || st.plexamp.version) return true;
    if (st.plexamp.job === "running") { say("caldera music is still installing"); return false; }
    if (await ask({ title: "install plexamp?", ok: "install",
        text: "this downloads caldera music, the replacement for plexamp headless, from its maker caldera homes. it is closed-source and its downloads have no published checksums. while it is open, plex apps on your home network can play to this pi. you need a plex server at home, and maybe a plex pass." }))
        await act(null, "starting the download…", "installing; this takes a minute or two", "plexamp-install");
    return false;
}

async function refresh() {
    if (!admin) return;
    try { st = await run("status"); draw(); } catch (ex) { say(ex.message, "bad"); }
}

const loaders = {
    async sound() {
        try {
            const s = await run("sound");
            put("volume", s.volume);
            $("volume-out").textContent = s.muted ? "muted" : s.volume + "%";
            $("mute").textContent = s.muted ? "unmute" : "mute";
            $("rate").textContent = s.rate ? "playing at " + s.rate : "";
            choices($("outputs"), "out", s.outputs.map(o => ({ value: o.node, label: o.name, on: o.default })),
                i => act(null, "switching…", "playing through " + i.label, "output", i.value));
        } catch (ex) { say(ex.message, "bad"); }
    },
    async bluetooth() { try { drawBt(await run("bluetooth")); } catch (ex) { say(ex.message, "bad"); } },
    async screen() {
        if ($("mode").options.length > 1) { put("mode", st.conf.MODE); return; }
        let m = { modes: [] };
        try { m = await run("modes"); $("mode-note").textContent = "connected on " + m.output; } catch (ex) { $("mode-note").textContent = ex.message; }
        const list = m.modes.filter(x => x.mode !== st.conf.MODE);
        if (st.conf.MODE) list.unshift({ mode: st.conf.MODE, label: st.conf.MODE.replace("@", ", ") });
        $("mode").replaceChildren(el("option", { value: "", text: "the screen's own choice" }), ...list.map(x => el("option", { value: x.mode, text: x.label + (x.current ? " (now)" : "") })));
        put("mode", st.conf.MODE);
    },
};

function drawBt(b) {
    $("bt-power").textContent = b.on ? "turn off bluetooth" : "turn on bluetooth";
    $("bt-power").dataset.next = b.on ? "off" : "on";
    $("bt-scan").hidden = !b.on;
    $("bt-note").textContent = b.problem || (b.on ? "put the speaker or headphones in pairing mode, then look for devices."
        : "bluetooth is off. leave it off if you don't use it: some of its security flaws have no fix yet.");
    $("bt-list").replaceChildren(...b.devices.map(d => el("li", {},
        el("span", { class: "grow", text: d.name }, el("small", { text: d.connected ? "connected" : d.paired ? "paired" : "new" })),
        d.connected ? el("button", { class: "btn small", text: "disconnect", onclick: e => act(e.target, "disconnecting…", "disconnected", "bt-disconnect", d.mac) })
            : el("button", { class: "btn small", text: d.paired ? "connect" : "pair", onclick: e => act(e.target, "connecting to " + d.name + "… this can take half a minute", "playing through " + d.name, "bt-connect", d.mac) }),
        d.paired ? el("button", { class: "btn small ghost danger", text: "forget", onclick: e => act(e.target, "removing…", "forgotten", "bt-remove", d.mac) }) : null)));
}

function show(name) {
    tab = name;
    for (const t of TABS) { $(t).hidden = t !== name; $("tab-" + t).setAttribute("aria-selected", String(t === name)); }
    say("");
    if (admin && st && loaders[name]) loaders[name]();
}

function wire() {
    for (const t of TABS) $("tab-" + t).onclick = () => show(t);
    for (const b of document.querySelectorAll("[data-key]")) b.onclick = () => act(b, "", "", "key", b.dataset.key);
    for (const b of document.querySelectorAll("[data-power]")) b.onclick = async () => {
        const off = b.dataset.power === "poweroff";
        if (await ask({ title: off ? "shut down the pi?" : "restart the pi?", text: off ? "unplug it and plug it back in to start it again." : "music stops for about a minute.", ok: off ? "shut down" : "restart" }))
            act(b, off ? "shutting down…" : "restarting…", off ? "shutting down" : "restarting; this page comes back in about a minute", "power", b.dataset.power);
    };
    const setting = (id, key, what) => { $(id).onchange = () => { const v = $(id).value; $(id).blur(); act($(id), "saving…", what + " saved", "set", key + "=" + v); }; };
    setting("site", "AMAZON_SITE", "country"); setting("knob-press", "KNOB_PRESS", "knob"); setting("knob-step", "KNOB_STEP", "knob");
    setting("max", "MAX_VOLUME", "limit"); setting("rotate", "ROTATE", "rotation"); setting("zoom", "ZOOM", "size");
    setting("mode", "MODE", "resolution"); setting("auto", "AUTO_UPDATE", "choice");
    $("max").oninput = () => { $("max-out").textContent = $("max").value + "%"; };
    $("volume").oninput = () => { $("volume-out").textContent = $("volume").value + "%"; };
    $("volume").onchange = () => { const v = $("volume").value; $("volume").blur(); act(null, "", "", "volume", v); };
    $("mute").onclick = () => act($("mute"), "", "", "key", "mute");
    $("dac").onchange = () => { const v = $("dac").value; $("dac").blur(); act($("dac"), "saving…", "saved; restart the pi to use it", "set-dac", v); };
    $("once-go").onclick = async () => { if (await ready($("once").value)) act($("once-go"), "opening…", "opened until the next restart", "switch", $("once").value); };
    $("plexamp-unlink").onclick = async () => {
        if (await ask({ title: "unlink plex?", text: "caldera music forgets this plex account and asks for a new code.", ok: "unlink" }))
            act($("plexamp-unlink"), "unlinking…", "unlinked", "plexamp-unlink");
    };
    $("plex").onchange = async () => {
        const v = $("plex").value; $("plex").blur();
        if (v === "off" && !await ask({ title: "remove the plex choices?", text: "plexamp and plex web disappear from the list, and caldera music and its plex sign-in are deleted. you can turn them on again here.", ok: "remove" })) { put("plex", "on"); return; }
        act($("plex"), "saving…", v === "off" ? "plex removed" : "plex choices shown", "plex", v);
    };
    $("restart").onclick = () => act($("restart"), "restarting the player…", "the player restarted", "restart");
    $("signout").onclick = async () => {
        const a = await ask({ title: "sign out", text: "this deletes the saved sign-in from the pi. you'll sign in again on the touchscreen.", ok: "sign out",
            options: [...st.apps.filter(x => x.signedin).map(x => [x.id, x.name]), ["all", "every service"]] });
        if (a) act($("signout"), "signing out…", "signed out", "signout", a);
    };
    $("bt-power").onclick = () => act($("bt-power"), "one moment…", "bluetooth is " + $("bt-power").dataset.next, "bt-power", $("bt-power").dataset.next);
    $("bt-scan").onclick = () => act($("bt-scan"), "looking for about 12 seconds…", "done looking", "bt-scan");
    $("up-check").onclick = async () => {
        const r = await act($("up-check"), "checking…", "checked", "update-check");
        if (r) $("up-list").replaceChildren(...(r.updates.length ? r.updates.map(u => el("li", {}, el("span", { class: "grow", text: u.name }, el("small", { text: (u.old ? u.old + " → " : "") + u.new })))) : [el("li", { text: "everything is up to date" })]));
    };
    $("up-apply").onclick = () => act($("up-apply"), "starting…", "installing updates in the background", "update-apply");
    $("pkg-update").onclick = () => act($("pkg-update"), "downloading…", "installing the new version; the player restarts when it's done", "package-update");
}

wire();
const perm = cockpit.permission({ admin: true });
perm.addEventListener("changed", async () => {
    admin = perm.allowed === true;
    $("admin-hint").hidden = perm.allowed !== false;
    if (admin) { await refresh(); if (loaders[tab]) loaders[tab](); }
});
setInterval(() => { if (!busy && !document.hidden && !$("dialog").open && !document.activeElement.matches("select, input")) refresh(); }, 6000);
