# StreamPI 0.4.2: software bill of materials

Written by `tools/sbom.py`; edit that file, not this one. `sbom.spdx.json` is the same list for tools (SPDX 2.3).

StreamPI's own code is GPL-3.0-or-later. The licence texts of the bundled Bluetooth parts are in `src/streampi/bt/licenses/`, the fonts' in `src/streampi/cockpit/fonts/OFL.txt`.

## Security review (2026-12-30)

Taken from Debian's security tracker and FunePI's SBOM. It goes out of date quickly: check again before each release.

| Part | CVE | Status | Why, and what limits it |
| --- | --- | --- | --- |
| Bundled BlueZ | CVE-2026-159594, CVE-2026-159595, CVE-2026-156494 | Open | Debian lists them as unfixed even in 5.88. CVE-2026-156494 can be triggered from Bluetooth range. Bluetooth is off until turned on, the service is sandboxed, and the Pi is never discoverable. |
| Bundled BlueZ | CVE-2026-80186, -80185, -75032, -85218, -19774 | Fixed | Fixed in 5.87 or by the 28 patches, according to FunePI's review. Debian trixie's own 5.82 still has them, which is why it isn't used. |
| Bundled BlueZ | CVE-2023-44431, -51580, -51589, -51592, -51594, -51596 | Disputed | Debian lists them as unfixed in every version. FunePI's review says -44431, -51580 and -51589 were fixed before 5.87. It does not cover -51592. The phone book and OBEX ones (-51594, -51596) are in obexd, which is not included here. |
| Cockpit | CVE-2026-155129, CVE-2026-158778, CVE-2026-155065 | Open | No fix in Debian yet, including 375. The page is reachable from the home network only. Logging in to other machines, which -155129 needs, is off. -158778 needs a signed-in user. |
| Cockpit | CVE-2026-91142, -91147 to -91151, -125672 | Avoided | Open in trixie's own 337; the reason StreamPI uses trixie-backports. |
| PipeWire | CVE-2026-14330, CVE-2026-5674 | Not reachable | Both are in the PulseAudio service, which isn't installed. Unfixed in trixie. |
| PipeWire | CVE-2026-14324 | Not reachable | In the AirPlay (RAOP) module, which isn't loaded. Unfixed in trixie. |
| PipeWire | CVE-2026-133004 | Open | Debian rates it minor and gives no details. Unfixed in trixie. |
| Google Chrome | CVE-2026-125350 | Fixed | Used in attacks; fixed in 157.0.8103.50. New Chrome flaws appear all the time, so keep automatic updates on. |

**Updates.** apt parts are updated by StreamPI's update runs (every start and every night by default). The bundled parts below are not: they change only with a new StreamPI package.

## In the package

Built by [FunePI](https://github.com/Michael7140hz/FunePI), which has the patches, sources and build steps.

| Part | Version | Licence | Source SHA-256 | Notes |
| --- | --- | --- | --- | --- |
| [BlueZ (bluetoothd, bluetoothctl; 28 upstream security patches)](https://www.kernel.org/pub/linux/bluetooth/bluez-5.87.tar.xz) | 5.87 | GPL-2.0-or-later | `26bdcf2cebd7310c…` | See the CVE review. |
| [GLib](https://download.gnome.org/sources/glib/2.88/glib-2.88.4.tar.xz) | 2.88.4 | LGPL-2.1-or-later | `25fd169f3b2f91fe…` | Part of the Bluetooth build. |
| [PCRE2](https://github.com/PCRE2Project/pcre2) | 10.49 | BSD-3-Clause | see FunePI | Used by GLib. |
| [libffi](https://github.com/libffi/libffi) | 3.8.0 | MIT | see FunePI | Used by GLib. |
| [D-Bus library](https://dbus.freedesktop.org/releases/dbus/dbus-1.16.2.tar.xz) | 1.16.2 | AFL-2.1 OR GPL-2.0-or-later | `0ba2a1a4b16afe7b…` | Part of the Bluetooth build. |
| [Expat](https://github.com/libexpat/libexpat) | 2.9.0 | MIT | `1e6371862cc31999…` | Part of the Bluetooth build. |
| [SBC](https://www.kernel.org/pub/linux/bluetooth/sbc-2.2.tar.xz) | 2.2 | LGPL-2.1-or-later | `a1ada76ef35e5af9…` | Part of the Bluetooth build. |
| [GNU Readline](https://ftp.gnu.org/gnu/readline/readline-8.3.tar.gz) | 8.3 | GPL-3.0-or-later | see FunePI | bluetoothctl only. |
| [ncurses](https://ftp.gnu.org/gnu/ncurses/ncurses-6.6.tar.gz) | 6.6 | X11 | see FunePI | bluetoothctl only. |
| [GNU C library (static)](https://packages.ubuntu.com/noble/libc6-dev) | 2.39 | LGPL-2.1-or-later | see FunePI | Gets no apt updates. FunePI's review found its 2026 flaws are in the DNS resolver and dynamic loader, which these programs don't use. |
| [Selawik fonts](https://github.com/microsoft/Selawik) | 1.01 | OFL-1.1 | `3f62c51e05e3…` | Used by the settings page. |

| File | SHA-256 |
| --- | --- |
| `bt/bluetoothd` | `bc79171260182272b298929775fee1ba89254863ae00f8e2046a81aa244a3837` |
| `bt/bluetoothctl` | `e017f05b2d8b27fb6ba6e171c980163620248e834d3b38cb777ad2a9ed40189c` |

## Installed by apt

| Part | Version | Licence | Notes |
| --- | --- | --- | --- |
| [Google Chrome](https://dl.google.com/linux/chrome/deb/) | newest stable | LicenseRef-Google-Chrome | Google's signed repository. Proprietary; includes Widevine. Updated by StreamPI's update runs. |
| [Cockpit (ws, bridge, system, networkmanager)](https://packages.debian.org/trixie-backports/cockpit) | trixie-backports | LGPL-2.1-or-later | See the CVE review. |
| [labwc](https://packages.debian.org/trixie/labwc) | trixie | GPL-2.0-only | Compositor. Debian's tracker lists no CVE. |
| [wlr-randr](https://packages.debian.org/trixie/wlr-randr) | trixie | MIT | Screen rotation and resolution. |
| [squeekboard](https://packages.debian.org/trixie/squeekboard) | trixie | GPL-3.0-or-later | On-screen keyboard. |
| [wob](https://packages.debian.org/trixie/wob) | trixie | ISC | Volume bar. |
| [playerctl](https://packages.debian.org/trixie/playerctl) | trixie | LGPL-3.0-or-later | Play, pause and skip. |
| [PipeWire (pipewire-alsa, libspa-0.2-bluetooth)](https://packages.debian.org/trixie/pipewire) | trixie | MIT | See the CVE review. pipewire-pulse is left out on purpose. |
| [WirePlumber](https://packages.debian.org/trixie/wireplumber) | trixie | MIT | Sound routing. |
| [RealtimeKit](https://packages.debian.org/trixie/rtkit) | trixie | GPL-3.0-or-later | Audio priority. |
| [BlueZ package](https://packages.debian.org/trixie/bluez) | trixie | GPL-2.0-or-later | For its D-Bus rules only; its service is masked and never runs. |
| [nftables](https://packages.debian.org/trixie/nftables) | trixie | GPL-2.0-only | Firewall. |
| [curl, gpg, python3, sudo, procps, kbd, alsa-utils, dbus-user-session, dconf, GSettings schemas, GLib tools, Debian keyring, CA certificates](https://packages.debian.org/trixie/) | trixie | NOASSERTION | Standard Debian packages. |
| [Noto fonts (core, CJK)](https://packages.debian.org/trixie/fonts-noto-core) | trixie | OFL-1.1 | Fonts for web pages. |

## Downloaded only on request

| Part | Version | Licence | Notes |
| --- | --- | --- | --- |
| [Caldera Music](https://caldera.homes/music/headless/) | newest stable, 1.2 or later | LicenseRef-Proprietary | Only when Plexamp is installed from the settings page. Closed-source, downloaded over HTTPS from its maker, who publishes no checksums. |
