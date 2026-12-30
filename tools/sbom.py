#!/usr/bin/env python3
"""Writes docs/SBOM.md and docs/sbom.spdx.json (SPDX 2.3) from the tables below.

Run it after changing a component, the version or the CVE review: python3 tools/sbom.py
"""
import hashlib
import json
import os

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SRC = "src/streampi/"
VERSION = open(SRC + "VERSION").read().strip()
REVIEWED = "2026-12-30"
REPO = "https://github.com/Michael7140hz/StreamPI"
DEB = "https://packages.debian.org/trixie/"

# name, version, licence, address, start of the source archive's SHA-256 (from FunePI's SBOM), notes
BUNDLED = [
    ("BlueZ (bluetoothd, bluetoothctl; 28 upstream security patches)", "5.87", "GPL-2.0-or-later", "https://www.kernel.org/pub/linux/bluetooth/bluez-5.87.tar.xz", "26bdcf2cebd7310c", "See the CVE review."),
    ("GLib", "2.88.4", "LGPL-2.1-or-later", "https://download.gnome.org/sources/glib/2.88/glib-2.88.4.tar.xz", "25fd169f3b2f91fe", "Part of the Bluetooth build."),
    ("PCRE2", "10.49", "BSD-3-Clause", "https://github.com/PCRE2Project/pcre2", "", "Used by GLib."),
    ("libffi", "3.8.0", "MIT", "https://github.com/libffi/libffi", "", "Used by GLib."),
    ("D-Bus library", "1.16.2", "AFL-2.1 OR GPL-2.0-or-later", "https://dbus.freedesktop.org/releases/dbus/dbus-1.16.2.tar.xz", "0ba2a1a4b16afe7b", "Part of the Bluetooth build."),
    ("Expat", "2.9.0", "MIT", "https://github.com/libexpat/libexpat", "1e6371862cc31999", "Part of the Bluetooth build."),
    ("SBC", "2.2", "LGPL-2.1-or-later", "https://www.kernel.org/pub/linux/bluetooth/sbc-2.2.tar.xz", "a1ada76ef35e5af9", "Part of the Bluetooth build."),
    ("GNU Readline", "8.3", "GPL-3.0-or-later", "https://ftp.gnu.org/gnu/readline/readline-8.3.tar.gz", "", "bluetoothctl only."),
    ("ncurses", "6.6", "X11", "https://ftp.gnu.org/gnu/ncurses/ncurses-6.6.tar.gz", "", "bluetoothctl only."),
    ("GNU C library (static)", "2.39", "LGPL-2.1-or-later", "https://packages.ubuntu.com/noble/libc6-dev", "", "Gets no apt updates. FunePI's review found its 2026 flaws are in the DNS resolver and dynamic loader, which these programs don't use."),
    ("Selawik fonts", "1.01", "OFL-1.1", "https://github.com/microsoft/Selawik", "3f62c51e05e3", "Used by the settings page."),
]
# installed by install.sh; the version is whatever the source offers that day
INSTALLED = [
    ("Google Chrome", "newest stable", "LicenseRef-Google-Chrome", "https://dl.google.com/linux/chrome/deb/", "Google's signed repository. Proprietary; includes Widevine. Updated by StreamPI's update runs."),
    ("Cockpit (ws, bridge, system, networkmanager)", "trixie-backports", "LGPL-2.1-or-later", "https://packages.debian.org/trixie-backports/cockpit", "See the CVE review."),
    ("labwc", "trixie", "GPL-2.0-only", DEB + "labwc", "Compositor. Debian's tracker lists no CVE."),
    ("wlr-randr", "trixie", "MIT", DEB + "wlr-randr", "Screen rotation and resolution."),
    ("squeekboard", "trixie", "GPL-3.0-or-later", DEB + "squeekboard", "On-screen keyboard."),
    ("wob", "trixie", "ISC", DEB + "wob", "Volume bar."),
    ("playerctl", "trixie", "LGPL-3.0-or-later", DEB + "playerctl", "Play, pause and skip."),
    ("PipeWire (pipewire-alsa, libspa-0.2-bluetooth)", "trixie", "MIT", DEB + "pipewire", "See the CVE review. pipewire-pulse is left out on purpose."),
    ("WirePlumber", "trixie", "MIT", DEB + "wireplumber", "Sound routing."),
    ("RealtimeKit", "trixie", "GPL-3.0-or-later", DEB + "rtkit", "Audio priority."),
    ("BlueZ package", "trixie", "GPL-2.0-or-later", DEB + "bluez", "For its D-Bus rules only; its service is masked and never runs."),
    ("nftables", "trixie", "GPL-2.0-only", DEB + "nftables", "Firewall."),
    ("curl, gpg, python3, sudo, procps, kbd, alsa-utils, dbus-user-session, dconf, GSettings schemas, GLib tools, Debian keyring, CA certificates", "trixie", "NOASSERTION", DEB, "Standard Debian packages."),
    ("Noto fonts (core, CJK)", "trixie", "OFL-1.1", DEB + "fonts-noto-core", "Fonts for web pages."),
]
OPTIONAL = [
    ("Caldera Music", "newest stable, 1.2 or later", "LicenseRef-Proprietary", "https://caldera.homes/music/headless/", "Only when Plexamp is installed from the settings page. Closed-source, downloaded over HTTPS from its maker, who publishes no checksums."),
]
CVES = [
    ("Bundled BlueZ", "CVE-2026-159594, CVE-2026-159595, CVE-2026-156494", "Open", "Debian lists them as unfixed even in 5.88. CVE-2026-156494 can be triggered from Bluetooth range. Bluetooth is off until turned on, the service is sandboxed, and the Pi is never discoverable."),
    ("Bundled BlueZ", "CVE-2026-80186, -80185, -75032, -85218, -19774", "Fixed", "Fixed in 5.87 or by the 28 patches, according to FunePI's review. Debian trixie's own 5.82 still has them, which is why it isn't used."),
    ("Bundled BlueZ", "CVE-2023-44431, -51580, -51589, -51592, -51594, -51596", "Disputed", "Debian lists them as unfixed in every version. FunePI's review says -44431, -51580 and -51589 were fixed before 5.87. It does not cover -51592. The phone book and OBEX ones (-51594, -51596) are in obexd, which is not included here."),
    ("Cockpit", "CVE-2026-155129, CVE-2026-158778, CVE-2026-155065", "Open", "No fix in Debian yet, including 375. The page is reachable from the home network only. Logging in to other machines, which -155129 needs, is off. -158778 needs a signed-in user."),
    ("Cockpit", "CVE-2026-91142, -91147 to -91151, -125672", "Avoided", "Open in trixie's own 337; the reason StreamPI uses trixie-backports."),
    ("PipeWire", "CVE-2026-14330, CVE-2026-5674", "Not reachable", "Both are in the PulseAudio service, which isn't installed. Unfixed in trixie."),
    ("PipeWire", "CVE-2026-14324", "Not reachable", "In the AirPlay (RAOP) module, which isn't loaded. Unfixed in trixie."),
    ("PipeWire", "CVE-2026-133004", "Open", "Debian rates it minor and gives no details. Unfixed in trixie."),
    ("Google Chrome", "CVE-2026-125350", "Fixed", "Used in attacks; fixed in 157.0.8103.50. New Chrome flaws appear all the time, so keep automatic updates on."),
]


def sha(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def markdown():
    out = ["# StreamPI %s: software bill of materials" % VERSION, "",
           "Written by `tools/sbom.py`; edit that file, not this one. `sbom.spdx.json` is the same list for tools (SPDX 2.3).", "",
           "StreamPI's own code is GPL-3.0-or-later. The licence texts of the bundled Bluetooth parts are in `src/streampi/bt/licenses/`, the fonts' in `src/streampi/cockpit/fonts/OFL.txt`.", "",
           "## Security review (%s)" % REVIEWED, "",
           "Taken from Debian's security tracker and FunePI's SBOM. It goes out of date quickly: check again before each release.", "",
           "| Part | CVE | Status | Why, and what limits it |", "| --- | --- | --- | --- |"]
    out += ["| %s | %s | %s | %s |" % c for c in CVES]
    out += ["", "**Updates.** apt parts are updated by StreamPI's update runs (every start and every night by default). The bundled parts below are not: they change only with a new StreamPI package.", "",
            "## In the package", "", "Built by [FunePI](https://github.com/Michael7140hz/FunePI), which has the patches, sources and build steps.", "",
            "| Part | Version | Licence | Source SHA-256 | Notes |", "| --- | --- | --- | --- | --- |"]
    out += ["| [%s](%s) | %s | %s | %s | %s |" % (n, u, v, l, "`%s…`" % h if h else "see FunePI", t) for n, v, l, u, h, t in BUNDLED]
    out += ["", "| File | SHA-256 |", "| --- | --- |"] + ["| `%s` | `%s` |" % (f, sha(SRC + f)) for f in ("bt/bluetoothd", "bt/bluetoothctl")]
    for title, rows in (("Installed by apt", INSTALLED), ("Downloaded only on request", OPTIONAL)):
        out += ["", "## " + title, "", "| Part | Version | Licence | Notes |", "| --- | --- | --- | --- |"]
        out += ["| [%s](%s) | %s | %s | %s |" % (n, u, v, l, t) for n, v, l, u, t in rows]
    return "\n".join(out) + "\n"


def spdx():
    pk = [{"SPDXID": "SPDXRef-StreamPI", "name": "StreamPI", "versionInfo": VERSION, "downloadLocation": REPO, "filesAnalyzed": False,
           "licenseConcluded": "GPL-3.0-or-later", "licenseDeclared": "GPL-3.0-or-later", "copyrightText": "NOASSERTION"}]
    rel = [{"spdxElementId": "SPDXRef-DOCUMENT", "relationshipType": "DESCRIBES", "relatedSpdxElement": "SPDXRef-StreamPI"}]
    rows = [(r[0], r[1], r[2], r[3], r[5], "CONTAINS") for r in BUNDLED] + [r + ("DEPENDS_ON",) for r in INSTALLED] + [r + ("OPTIONAL",) for r in OPTIONAL]
    for i, (n, v, l, u, t, kind) in enumerate(rows, 1):
        ref = "SPDXRef-Pkg-%d" % i
        pk.append({"SPDXID": ref, "name": n, "versionInfo": v, "downloadLocation": u, "filesAnalyzed": False,
                   "licenseConcluded": "NOASSERTION", "licenseDeclared": l, "copyrightText": "NOASSERTION", "comment": t})
        if kind == "OPTIONAL":
            rel.append({"spdxElementId": ref, "relationshipType": "OPTIONAL_COMPONENT_OF", "relatedSpdxElement": "SPDXRef-StreamPI"})
        else:
            rel.append({"spdxElementId": "SPDXRef-StreamPI", "relationshipType": kind, "relatedSpdxElement": ref})
    return {"spdxVersion": "SPDX-2.3", "dataLicense": "CC0-1.0", "SPDXID": "SPDXRef-DOCUMENT", "name": "StreamPI-" + VERSION,
            "documentNamespace": "%s/sbom/%s-%s" % (REPO, VERSION, sha(SRC + "bt/bluetoothd")[:12]),
            "creationInfo": {"created": REVIEWED + "T00:00:00Z", "creators": ["Tool: StreamPI tools/sbom.py"]},
            "hasExtractedLicensingInfos": [
                {"licenseId": "LicenseRef-Google-Chrome", "name": "Google Chrome terms", "extractedText": "Proprietary. See https://www.google.com/chrome/terms/"},
                {"licenseId": "LicenseRef-Proprietary", "name": "Caldera Music", "extractedText": "Closed-source; terms from its maker, Caldera Homes, LLC."}],
            "packages": pk, "relationships": rel}


open("docs/SBOM.md", "w").write(markdown())
json.dump(spdx(), open("docs/sbom.spdx.json", "w"), indent=2)
open("docs/sbom.spdx.json", "a").write("\n")
