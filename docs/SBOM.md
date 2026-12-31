# StreamPI 0.8.0: software bill of materials

Written by `tools/sbom.py`; edit that file, not this one. `sbom.spdx.json` is the same list for tools (SPDX 2.3).

StreamPI's own code is GPL-3.0-or-later. BlueZ's licence texts are in `src/streampi/bt/licenses/`, PatternFly's in `src/streampi/cockpit/LICENSE-patternfly.txt`.

## Security review (2026-12-31)

Taken from Debian's security tracker. It goes out of date quickly: check again before each release.

| Part | CVE | Status | Why, and what limits it |
| --- | --- | --- | --- |
| Bundled BlueZ | CVE-2026-156494; CVE-2023-44431, -51580, -51589, -51592 | Not included | All are in AVRCP, which is left out of this build. Debian lists them as unfixed in 5.88. CVE-2026-156494 can be used from Bluetooth range. |
| Bundled BlueZ | CVE-2023-51594, -51596 | Not included | In obexd, which StreamPI doesn't ship or start. |
| Bundled BlueZ | CVE-2026-159594 | Open | In signed writes of Bluetooth Low Energy, which StreamPI doesn't use: the radio is set to classic Bluetooth only. |
| Bundled BlueZ | CVE-2026-159595 | Open | In writing out service records. No fix yet. Bluetooth is off until turned on, sandboxed and never discoverable. |
| Bundled BlueZ | CVE-2026-19774, -75032, -80185, -80186, -85218, -105460 | Fixed | Debian lists them as fixed in 5.88, and the official source has the fixes. Its trixie version, 5.82, still has them, which is why it isn't used. |
| Bundled BlueZ | No CVE known: use-after-free in AVDTP | Open | In the audio part, when a connection drops. Fixed after 5.88 in BlueZ commit 43de1efcb; will come with the next release. Only pair devices you trust. |
| PatternFly | None known | None | Styles only, no code runs. Served by Cockpit from the Pi itself; nothing is loaded from the internet. |
| Linux file system drivers | Changes often | Limited | A hostile drive could attack the kernel when it is mounted. Only the drive chosen in the settings is ever mounted, read-only. Kernel updates come with the update runs. |
| gdk-pixbuf (Debian) | CVE-2026-81893, -18090, -16768 | Not reachable | In reading JPEG, ICNS and ICO pictures. The home menu only opens PNG files, checked first. Unfixed in trixie, rated minor. |
| Mutagen, gtk-layer-shell, PyGObject, GTK 3 | None open | None | Debian lists no open CVE for them in trixie. Mutagen runs in a box without network. |
| expat (Debian) | CVE-2026-118370, -124317, -141595, -141596 and others | Open | No fix in Debian 13 yet. Podcast feeds don't go through it. The Plexamp screen uses it for answers from your own Plex server and Caldera only. |
| Python (Debian) | CVE-2026-103995, -147483 | Open | Minor: a podcast's site could send misleading sizes. Downloads are capped at 12 MB and the service at 400 MB of memory. |
| Python (Debian) | CVE-2026-15308 | Not used | In html.parser, which nothing here uses. |
| Cockpit | CVE-2026-155129, CVE-2026-158778, CVE-2026-155065 | Open | No fix in Debian yet, including 375. The page is reachable from the home network only. Logging in to other machines, which -155129 needs, is off. -158778 needs a signed-in user. |
| Cockpit | CVE-2026-91142, -91147 to -91151, -125672 | Avoided | Open in trixie's own 337; the reason StreamPI uses trixie-backports. |
| PipeWire | CVE-2026-14330, CVE-2026-5674 | Not reachable | Both are in the PulseAudio service, which isn't installed. Unfixed in trixie. |
| PipeWire | CVE-2026-14324 | Not reachable | In the AirPlay (RAOP) module, which isn't loaded. Unfixed in trixie. |
| PipeWire | CVE-2026-133004 | Open | Debian rates it minor and gives no details. Unfixed in trixie. |
| Google Chrome | CVE-2026-125350 | Fixed | Used in attacks; fixed in 157.0.8103.50. New Chrome flaws appear all the time, so keep automatic updates on. |

**Updates.** apt parts are updated by StreamPI's update runs (every start and every night by default). The bundled bluetoothd is not: it changes only with a new StreamPI package.

## In the package

| Part | Version | Licence | Source commit | Notes |
| --- | --- | --- | --- | --- |
| [BlueZ (bluetoothd only)](https://github.com/bluez/bluez) | 5.88 | GPL-2.0-or-later AND LGPL-2.1-or-later | `34b6f8e0e998728ce9e8e64e280d9d390c511804` | Unmodified, built by `tools/build-bluez.sh` without AVRCP and other unneeded parts. Uses Debian's GLib and D-Bus libraries. |
| [PatternFly (styles only)](https://github.com/patternfly/patternfly) | 6.7.0 | MIT | `8b47b37029ce6636663771d8086f95f0828aec42` | The settings page's look. Parts picked by `tools/build-css.py` from the npm package `@patternfly/patternfly`, whose checksum it verifies. No scripts. |
| [Font Awesome Free (three icons)](https://github.com/FortAwesome/Font-Awesome) | 5 | CC-BY-4.0 | `5.x` | Icon shapes in the settings page, as PatternFly has them. |

SHA-256 of `bt/bluetoothd`: `415e36a23ebbaa7ea1ded9a45d54f6b44f4df55efc21a247b61770856d544975`

## Installed by apt

| Part | Version | Licence | Notes |
| --- | --- | --- | --- |
| [Google Chrome](https://dl.google.com/linux/chrome/deb/) | newest stable | LicenseRef-Google-Chrome | Google's signed repository. Proprietary; includes Widevine. Updated by StreamPI's update runs. |
| [Cockpit (ws, bridge, system, networkmanager)](https://packages.debian.org/trixie-backports/cockpit) | trixie-backports | LGPL-2.1-or-later | See the CVE review. |
| [labwc](https://packages.debian.org/trixie/labwc) | trixie | GPL-2.0-only | Compositor. Debian's tracker lists no CVE. |
| [wlr-randr](https://packages.debian.org/trixie/wlr-randr) | trixie | MIT | Screen rotation and resolution. |
| [squeekboard](https://packages.debian.org/trixie/squeekboard) | trixie | GPL-3.0-or-later | On-screen keyboard. |
| [librsvg, Adwaita icons](https://packages.debian.org/trixie/librsvg2-common) | trixie | LGPL-2.1-or-later AND (LGPL-3.0-only OR CC-BY-SA-3.0) | Pictures on the keyboard's keys. Only opens its own files; web pages use Chrome's. Debian's tracker lists no open CVE for trixie. |
| [GTK 3, PyGObject](https://packages.debian.org/trixie/gir1.2-gtk-3.0) | trixie | LGPL-2.1-or-later | The home menu. |
| [gtk-layer-shell](https://packages.debian.org/trixie/gir1.2-gtklayershell-0.1) | trixie | MIT | Keeps the home menu above other windows. |
| [Mutagen](https://packages.debian.org/trixie/python3-mutagen) | trixie | GPL-2.0-or-later | Reads the tags of music files. Written in Python. |
| [wob](https://packages.debian.org/trixie/wob) | trixie | ISC | Volume bar. |
| [playerctl](https://packages.debian.org/trixie/playerctl) | trixie | LGPL-3.0-or-later | Play, pause and skip. |
| [PipeWire (pipewire-alsa, libspa-0.2-bluetooth)](https://packages.debian.org/trixie/pipewire) | trixie | MIT | See the CVE review. pipewire-pulse is left out on purpose. |
| [WirePlumber](https://packages.debian.org/trixie/wireplumber) | trixie | MIT | Sound routing. |
| [RealtimeKit](https://packages.debian.org/trixie/rtkit) | trixie | GPL-3.0-or-later | Audio priority. |
| [BlueZ package](https://packages.debian.org/trixie/bluez) | trixie | GPL-2.0-or-later | For bluetoothctl and its D-Bus rules. Its own bluetoothd is masked and never runs. |
| [GLib, D-Bus library](https://packages.debian.org/trixie/libglib2.0-0t64) | trixie | LGPL-2.1-or-later AND (AFL-2.1 OR GPL-2.0-or-later) | Used by the bundled bluetoothd. |
| [nftables](https://packages.debian.org/trixie/nftables) | trixie | GPL-2.0-only | Firewall. |
| [curl, gpg, python3, sudo, procps, kbd, rfkill, kmod, alsa-utils, dbus-user-session, dconf, GSettings schemas, GLib tools, Debian keyring, CA certificates](https://packages.debian.org/trixie/) | trixie | NOASSERTION | Standard Debian packages. |
| [Noto fonts (core, CJK)](https://packages.debian.org/trixie/fonts-noto-core) | trixie | OFL-1.1 | Fonts for web pages. |

## Downloaded only on request

| Part | Version | Licence | Notes |
| --- | --- | --- | --- |
| [Caldera Music](https://caldera.homes/music/headless/) | newest stable, 1.2 or later | LicenseRef-Proprietary | Only when Plexamp is installed from the settings page. Closed-source, downloaded over HTTPS from its maker, who publishes no checksums. |
