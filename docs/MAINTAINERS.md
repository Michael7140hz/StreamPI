# StreamPI maintainer guide

For people changing StreamPI, and for giving an AI assistant the full picture.

## 1. What this is

A Raspberry Pi OS Lite system that shows one web page: the chosen music service, in Google Chrome,
inside a small Wayland compositor. It is shell, Python and a Cockpit page. The only compiled part is
BlueZ's `bluetoothd`, which `tools/build-bluez.sh` builds from the official source.

StreamPI is a separate project, not a fork. Up to 0.4.2 it borrowed the settings page's styling, fonts,
Bluetooth programs and a few scripts from FunePI; 0.5.0 replaced them all. Don't copy code back in.

**Why Chrome:** Google's ARM64 Chrome includes Widevine, which the services need, and gets security
fixes quickly. Rejected: Amazon's Windows app under Wine (needs Intel emulation on a Pi) and
LineageOS (Android can't run Cockpit, and the Pi build was behind on security patches).

## 2. How it runs

```
streampi.service (user streampi, tty7)
  ExecStartPre  streampi-helper prepare    clean up, write Chrome policy, screen config, firewall
  ExecStart     labwc -s streampi-session
                  screen rotation, sound settings, volume guard
                  streampi-home (swipe handle and home menu), squeekboard, wob, (Plexamp only) streampi-plexscreen
                  Chrome, reopened if it closes
Cockpit page ──> streampi-helper COMMAND (root, JSON answers)
Cockpit page ──> streampi-files COMMAND, and Cockpit's own upload channel (the signed-in account, never root)
home menu ──> /run/streampi-ask.sock ──> streampi-helper asked (only "open NAME")
knob, media keys ──> labwc ──> streampi-key
```

| File in `src/streampi/` | On the Pi | Job |
| --- | --- | --- |
| `bin/streampi-helper` | `/opt/streampi/bin/` | The only program that changes settings. Commands are its `cmd_*` functions |
| `bin/streampi-session` | same | Runs inside the compositor |
| `bin/streampi-key` | same | Volume, knob and media keys |
| `bin/streampi-plexamp` | same | Links and starts Caldera Music |
| `bin/streampi-plexscreen` | same | Serves the Plexamp screen on `localhost:32501` |
| `bin/streampi-podcasts` | same | Fetches feeds and serves the podcast screen on `localhost:32502`; also checks new addresses |
| `files/podcasts.*` | `/opt/streampi/files/` | The podcast screen |
| `bin/streampi-music`, `files/music.*` | same | Reads the music library and serves its screen on `localhost:32503` |
| `bin/streampi-home` | same | The handle to swipe from and the home menu: GTK 3 with layer-shell, above every window |
| `bin/streampi-icons` | same | Finds the icons on the services' websites; run in a box by the helper |
| `bin/streampi-files`, `cockpit/files.js` | same | The file manager on the Music tab |
| `files/services.json` | `/opt/streampi/files/` | The services: address, allowed sites, notes |
| `files/policy.json`, `rc.xml` | same | Templates for Chrome's policy and labwc |
| `files/*.service`, `*.timer` | `/etc/systemd/system/` | Units |
| `cockpit/` | `/usr/share/cockpit/streampi/` | Settings page. `patternfly.css` is generated |
| `bt/` | `/opt/streampi/bt/` | BlueZ's `bluetoothd` and its settings |

| Data on the Pi | Holds |
| --- | --- |
| `/etc/streampi/streampi.conf` | Settings |
| `/etc/streampi/update.conf` | Where the settings page gets new versions |
| `/var/lib/streampi/apps/SERVICE/` | One Chrome profile per service, with its sign-in |
| `/etc/streampi/podcasts.json` | Podcast addresses. Some hold a subscriber's private key: never log or show them |
| `/var/cache/streampi-podcasts/` | Episodes from the last look; safe to delete |
| `/srv/music/` | Your music; belongs to the account that ran the installer |
| `/etc/systemd/system/media-streampi.mount` | The chosen drive; exists only while one is chosen |
| `/var/cache/streampi-music/` | Tags read so far; safe to delete |
| `/etc/streampi/icons/`, `/var/cache/streampi/icons/` | Menu pictures: your own, and those from the services' sites |
| `/var/lib/streampi/volume` | The volume |
| `/var/lib/bluetooth/` | Paired speakers |
| `/var/lib/streampi/caldera/` | Caldera's sign-in and cache |
| `/run/streampi/` | Written at every start |
| `/var/cache/streampi/last-update.json` | Last update run and security check |

## 3. Things that broke once

Keep these in mind; each cost a release.

- **Leftovers.** The player runs in a login session, so systemd doesn't stop its programs. `prepare`
  must kill them, or two launchers fight over Chrome for ever.
- **`dtoverlay=` before `dtparam=audio=off`.** Without the empty line, `audio=off` applies to the
  previous overlay (HDMI) instead of the headphone jack.
- **HDMI sound makes some panels shimmer,** so choosing a DAC adds `noaudio`.
- **Maximized, not full screen.** A full-screen window covers the on-screen keyboard.
- **Volume.** Don't restart PipeWire needlessly, and don't trust its memory of the volume. Write
  changes through `streampi-key`; its `hold` command puts back anything else.
- **Unit sandboxes.** A missing folder in `ReadWritePaths=` stops even `+` commands (hence the `-`),
  and `ProtectHome=yes` hides `/run/user`, where the sound socket is. `systemd-analyze verify` finds
  neither: start the unit under a real systemd.
- **Chrome's site list covers embedded pages too,** so CAPTCHA providers must be allowed.
- **No battery clock.** Wait for the network time before using apt.
- **Cockpit signs out when idle,** which would cut long uploads; `files.js` counts as activity while one runs.
- **`top` is taken.** A page script can't have a function called `top`; `node --check` doesn't notice.
- **Cockpit's page rules** allow `data:` pictures but not `blob:` ones. Test pages in a real Cockpit, not only with stand-ins.
- **Never add `--no-sandbox`, `RestrictNamespaces=` or a seccomp filter to the player.** They remove
  or weaken Chrome's sandbox.

## 4. Adding a service

Add an entry to `files/services.json`:

```json
"example": {"name": "Example", "url": "https://play.example.com/", "allow": ["https://example.com"], "quality": "shown in the list"}
```

`allow` covers subdomains. Optional: `minwidth` (shrink the page to fit), `lan` (ports the player may
use on the home network), `localnet` (site allowed to reach home devices). Add sign-in providers the
service uses, and nothing wider. The settings page picks the entry up by itself. Update the README
tables and the `--app` list in `install.sh`.

## 5. Checking

```sh
bash tools/check.sh     # needs shellcheck, python3, node and xmllint
```

It lints the scripts, runs `tests/`, and compares the version, package, checksum and SBOM.

Before a release, also try on a Pi: a fresh install, an update over the previous version, restart
after changing rotation, the knob, sound output, volume after a restart, and "install updates".

## 6. Releasing

1. Raise the version in `src/streampi/VERSION`, in the README title and in a new `CHANGELOG.md` entry
   with its date (`## 1.2.3 (2027-01-31)`).
2. Review the CVEs (section 7), then run `python3 tools/sbom.py`.
3. `bash tools/package.sh` builds `release/`. The same sources always give the same file.
4. `bash tools/check.sh`
5. Commit, tag `vVERSION` and push. Pis fetch `release/` from the `main` branch.

If the repository moves or is renamed, change the address in `src/streampi/install.sh`, `README.md`,
`docs/setup-guide.md` and `tools/sbom.py`. The settings page's update button needs a public repository.

**Screenshots** in `docs/images/` are the real pages with sample data. Don't add pictures of the
services' own pages; those belong to them.

## 7. Security upkeep

| Part | Who updates it | Watch |
| --- | --- | --- |
| Chrome | Update runs | [Chrome releases](https://chromereleases.googleblog.com/) |
| Cockpit, PipeWire and other apt parts | Update runs | [Cockpit](https://security-tracker.debian.org/tracker/source-package/cockpit), [PipeWire](https://security-tracker.debian.org/tracker/source-package/pipewire) |
| **BlueZ in `bt/`** | **Only a new StreamPI package** | [BlueZ](https://security-tracker.debian.org/tracker/source-package/bluez) |
| Caldera Music | Update runs | [Release notes](https://forums.plex.tv/t/caldera-music-release-notes/939620) |

### Podcasts

- `streampi-podcasts.service` runs only while Podcasts is open. Chrome gets sound and covers straight from the
  podcast's host; the site list doesn't stop that, as it covers pages, not sound and pictures. Positions are kept in Chrome's
  profile for Podcasts.
- Feeds are strangers' files. Keep the reader in Python: expat, which Python's XML modules use, had about a dozen
  open flaws in Debian 13 at the time of writing. `tools/check.sh` refuses such imports.
- Everything from a feed is set with `textContent`, and the page's Content-Security-Policy allows no inline script.
- Adding an address runs the reader in the same kind of box through `systemd-run`; root only sees its short answer.
- Addresses in the home network are refused twice: by `public()` and by the firewall.

### Music, drives and the home menu

- Drives hold strangers' files. Only the drive chosen by its UUID is mounted, by a systemd unit and `ro,nosuid,nodev,noexec`.
  Never mount whatever is plugged in: the kernel's file system code is the first thing a hostile drive meets.
- `streampi-music` has no network and can't see the sign-ins. Chrome asks for songs by number; `inside()` opens each
  part of a path without following links. A file that crashes the reader is left out the next time.
- `streampi-ask.socket` is the player's only way to ask root for anything. Keep it to names from `services.json`.
- The file manager must stay free of `superuser`. Uploads go through Cockpit's `fsreplace1` in 16 KB blocks, so there is
  no limit on file size; 500 MB of the card is kept free.
- Services' logos belong to them: never put one in this repository. Icons are fetched by each Pi from the service's own
  website, where it is offered for shortcuts. Apple's app directory isn't used, because its terms allow app icons only for
  promoting its store.
- Keep menu pictures PNG only, checked by `save_icon()`: gdk-pixbuf's JPEG, ICO and ICNS readers had open flaws in Debian 13.
- The swipe strip reserves its space (exclusive zone). Without that it would cover the bottom of every page.

### The settings page's look

It is meant to be indistinguishable from Cockpit's own pages, so build it from PatternFly's parts (`pf-v6-…`
classes) and copy how Cockpit's Overview, Services and Accounts pages use them.

- `patternfly.css` holds only the parts the page uses. After using a new class, run `tools/build-css.py`. It
  finds classes by reading the page's files, so write their names out in full, never joined from pieces.
- `streampi.css` is for what the kit lacks. Use the kit's variables, not fixed colours, and check both styles.
- The fonts come from Cockpit (`static/fonts`); don't bundle them.
- When Cockpit moves to a new PatternFly, set `VERSION` and `INTEGRITY` in the script from Cockpit's
  `package-lock.json`. The package is `@patternfly/patternfly`; similar names on npm have been malicious.

### Updating BlueZ

BlueZ 5.88 has open flaws ([SBOM](SBOM.md)), so watch for 5.89.

1. In `tools/build-bluez.sh`, set `version` and `commit`. Check the commit on BlueZ's own GitHub page.
2. Run the script. On a Raspberry Pi with trixie it needs only the packages named at its top. The same
   sources and compiler always give the same file.
3. Update BlueZ and the CVE table in `tools/sbom.py`.
4. Try pairing and playing on a Pi.

The build leaves out everything that playing to a speaker doesn't need. Keep AVRCP out: it reads complex
data from any connected device, and most of BlueZ's recent audio flaws were there.

Rules to keep:

- The helper checks every value and never uses a shell. New settings need a check in `SETTINGS`.
- The page sets text with `textContent`, never as HTML.
- Nothing listens on the network except Cockpit and, while Plexamp is open, Caldera.
- Downloads run as root only after HTTPS and, where one exists, a checksum. A `.sha256` in the same
  repository catches damage, not a hijacked account: use two-factor sign-in on GitHub.
