#!/usr/bin/env bash
# StreamPI: a streaming music player for the Raspberry Pi 4/5 with a touchscreen.
#
#   sudo ./install.sh [--dac boss|katana|none] [--rotate 0|90|180|270] [--app NAME]
#                     [--site amazon.com] [--zoom 1.3]
#
# For Raspberry Pi OS Lite 64-bit (Debian 13 trixie). Run it again to update: settings and
# sign-ins are kept, and options you leave out stay as they are. Works over the trial too.
# Undo with uninstall.sh. NAME is amazon, qobuz, tidal, deezer,
# spotify, soundcloud, iheart, music, podcasts, plex, youtube, apple or home (Plexamp is added later in the web panel).
set -euo pipefail
export LC_ALL=C PATH=/usr/sbin:/usr/bin:/sbin:/bin DEBIAN_FRONTEND=noninteractive

die() { echo "install: $*" >&2; exit 1; }
here=$(cd "$(dirname "$0")" && pwd)
helper=/opt/streampi/bin/streampi-helper
dac='' update=0 sets=()
while (($#)); do
    case $1 in
        --update) update=1; shift; continue ;;
        -h | --help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    esac
    [[ -n ${2:-} ]] || die "$1 needs a value (see --help)"
    case $1 in
        --dac) dac=$2 ;;
        --rotate) sets+=("ROTATE=$2") ;;
        --app) sets+=("APP=$2") ;;
        --site) sets+=("AMAZON_SITE=$2") ;;
        --zoom) sets+=("ZOOM=$2") ;;
        *) die "unknown option $1 (see --help)" ;;
    esac
    shift 2
done
case $dac in '' | boss | katana | none) ;; *) die "--dac must be boss, katana or none" ;; esac
[[ $EUID -eq 0 ]] || die "run with sudo"
[[ $(dpkg --print-architecture) == arm64 ]] || die "needs 64-bit Raspberry Pi OS (arm64)"
# shellcheck source=/dev/null
[[ $(. /etc/os-release; echo "${VERSION_CODENAME:-}") == trixie ]] || die "needs Raspberry Pi OS based on Debian 13 (trixie)"
other=$(grep -lsE '^TTYPath=/dev/tty7' /etc/systemd/system/*.service | grep -v '/streampi.service$' | head -n1 || true)
[[ -z $other ]] || die "another full-screen program is set up on this card ($(basename "$other")); use another card"
free=$(df --output=avail -m / | tail -n1)
((free > 1500)) || die "only $free MB free on the SD card; at least 1500 MB is needed"

echo "install: packages (several minutes)"
apt-get update
# librsvg2-common lets the on-screen keyboard load the pictures on its keys; without it they say "icon"
# no pipewire-pulse, which has open flaws: Chrome plays through PipeWire's ALSA device instead
apt-get install -y --no-install-recommends ca-certificates debian-archive-keyring curl gpg python3 sudo nftables procps labwc wlr-randr \
    squeekboard librsvg2-common adwaita-icon-theme playerctl dconf-gsettings-backend gsettings-desktop-schemas libglib2.0-bin alsa-utils libasound2t64 zlib1g kbd \
    pipewire pipewire-bin pipewire-alsa wireplumber libspa-0.2-bluetooth rtkit bluez rfkill kmod dbus-user-session \
    fonts-noto-core fonts-noto-cjk python3-mutagen python3-gi gir1.2-gtk-3.0 gir1.2-gtklayershell-0.1
apt-get install -y --no-install-recommends wob || echo "install: no wob package; the volume bar on screen won't show"

echo "install: Google Chrome"
# Google's package-signing key, accepted only with the fingerprint Google publishes
# (https://www.google.com/linuxrepositories/)
want=EB4C1BFD4F042F6DDDCCEC917721F63BD38B4796
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --proto '=https' --tlsv1.2 -fsS -o "$tmp/key.asc" https://dl.google.com/linux/linux_signing_key.pub
gpg --homedir "$tmp" --batch --quiet --import "$tmp/key.asc"
gpg --homedir "$tmp" --batch --quiet --export "$want" > "$tmp/chrome.gpg"
[[ $(gpg --homedir "$tmp" --batch --with-colons --show-keys "$tmp/chrome.gpg" | awk -F: '$1 == "fpr" {print $10; exit}') == "$want" ]] ||
    die "Google's signing key does not have the expected fingerprint; stopping"
install -m 0644 "$tmp/chrome.gpg" /usr/share/keyrings/streampi-chrome.gpg
# stop Chrome's package from adding a second copy of the repo with its own key
printf 'repo_add_once="false"\nrepo_reenable_on_distupgrade="false"\n' > /etc/default/google-chrome
printf '%s\n' "Types: deb" "URIs: https://dl.google.com/linux/chrome/deb/" "Suites: stable" "Components: main" \
    "Architectures: arm64" "Signed-By: /usr/share/keyrings/streampi-chrome.gpg" > /etc/apt/sources.list.d/streampi-chrome.sources

# Cockpit from trixie-backports: trixie's own 337 has open flaws that need no login
# (CVE-2026-91149, CVE-2026-91150)
if ! grep -rqsE '^[^#]*trixie-backports' /etc/apt/sources.list /etc/apt/sources.list.d/; then
    keyring=
    for k in /usr/share/keyrings/debian-archive-keyring.{pgp,gpg}; do [[ ! -f $k ]] || { keyring=$k; break; }; done
    [[ -n $keyring ]] || die "no Debian archive keyring found"
    printf '%s\n' "Types: deb" "URIs: http://deb.debian.org/debian" "Suites: trixie-backports" \
        "Components: main" "Signed-By: $keyring" > /etc/apt/sources.list.d/streampi-backports.sources
fi
apt-get update
apt-get install -y --no-install-recommends google-chrome-stable
apt-get install -y --no-install-recommends -t trixie-backports cockpit-ws cockpit-bridge cockpit-system cockpit-networkmanager

echo "install: files"
systemctl stop streampi.service 2>/dev/null || true
id streampi >/dev/null 2>&1 ||
    adduser --system --group --home /var/lib/streampi --shell /usr/sbin/nologin --disabled-password streampi
usermod -aG audio,video,render,input streampi
install -d -o streampi -g streampi -m 0700 /var/lib/streampi    # holds the sign-ins
# your own music goes here; the account that runs the installer may add to it
if [[ ! -d /srv/music ]]; then
    owner=${SUDO_USER:-$(id -nu 1000 2>/dev/null || echo root)}
    install -d -o "$owner" -g "$(id -gn "$owner")" -m 0755 /srv/music
fi
install -d -m 0755 /opt/streampi /etc/streampi /etc/opt/chrome/policies/managed /etc/cockpit /usr/share/cockpit
rm -rf /opt/streampi/{bin,files,bt,icons,session} /usr/share/cockpit/streampi
cp -r "$here/bin" "$here/files" "$here/bt" /opt/streampi/
cp -r "$here/cockpit" /usr/share/cockpit/streampi
install -m 0644 "$here"/{VERSION,README.md,CHANGELOG.md,LICENSE} "$here/uninstall.sh" /opt/streampi/
chown -R root:root /opt/streampi /usr/share/cockpit/streampi
find /opt/streampi /usr/share/cockpit/streampi -type d -exec chmod 0755 {} +
find /opt/streampi /usr/share/cockpit/streampi -type f -exec chmod 0644 {} +
chmod 0755 /opt/streampi/bin/* /opt/streampi/bt/bluetoothd /opt/streampi/uninstall.sh

# This is a touchscreen, so no pointer should show: a cursor theme whose every cursor is one clear pixel
python3 -I - /opt/streampi/icons <<'PY'
import os, struct, sys

names = """default left_ptr arrow top_left_arrow pointer hand1 hand2 text xterm vertical-text crosshair cell help
move grab grabbing all-scroll wait watch progress not-allowed no-drop copy alias context-menu zoom-in zoom-out
col-resize row-resize n-resize e-resize s-resize w-resize ne-resize nw-resize se-resize sw-resize ew-resize
ns-resize nesw-resize nwse-resize""".split()
IMAGE, SIZE, START = 0xFFFD0002, 24, 16 + 12
header = struct.pack("<4sIII", b"Xcur", 16, 1 << 16, 1) + struct.pack("<III", IMAGE, SIZE, START)
# chunk header, then width, height, hot spot x and y, delay, and one ARGB pixel that is fully clear
image = struct.pack("<IIII", 36, IMAGE, SIZE, 1) + struct.pack("<IIIII", 1, 1, 0, 0, 0) + bytes(4)
theme = os.path.join(sys.argv[1], "streampi-blank")
os.makedirs(theme + "/cursors")
for name in names:
    with open(os.path.join(theme, "cursors", name), "wb") as f:
        f.write(header + image)
with open(theme + "/index.theme", "w") as f:
    f.write("[Icon Theme]\nName=StreamPI blank\n")
os.symlink("streampi-blank", sys.argv[1] + "/default")
PY

install -m 0644 "$here/files/streampi-kiosk.pam" /etc/pam.d/streampi-kiosk
install -m 0644 "$here"/files/streampi{,-firewall,-autoupdate,-bootupdate,-bt,-plexamp,-podcasts,-music,-ask@}.service "$here"/files/streampi-{auto,boot}update.timer "$here/files/streampi-ask.socket" /etc/systemd/system/
install -m 0644 "$here/files/streampi-bt.dbus.conf" /etc/dbus-1/system.d/streampi-bt.conf
[[ ! -d /etc/NetworkManager/dispatcher.d ]] ||
    install -m 0755 "$here/files/90-streampi-firewall" /etc/NetworkManager/dispatcher.d/90-streampi-firewall
[[ ! -f /etc/cockpit/cockpit.conf || -f /etc/cockpit/cockpit.conf.streampi-bak ]] ||
    cp -p /etc/cockpit/cockpit.conf /etc/cockpit/cockpit.conf.streampi-bak
install -m 0644 "$here/files/cockpit.conf" /etc/cockpit/cockpit.conf
[[ -f /etc/streampi/update.conf ]] ||
    printf '%s\n' "# Where the web panel gets new StreamPI versions: an https .tar.gz with a .sha256 beside it." \
        "URL=https://github.com/Michael7140hz/StreamPI/raw/main/release/streampi-prebuilt.tar.gz" > /etc/streampi/update.conf

# carry over the trial's settings and Amazon sign-in
old=/etc/streampi/streampi.conf
if grep -qs '^STREAMPI_' "$old"; then
    echo "install: keeping the trial's settings and sign-in"
    t=$(sed -n 's/^STREAMPI_TRANSFORM=//p' "$old"); z=$(sed -n 's/^STREAMPI_ZOOM=//p' "$old")
    u=$(sed -n 's#^STREAMPI_URL=https://music\.\([^/]*\)/.*#\1#p' "$old")
    [[ $t != normal ]] || t=0
    sets=("ROTATE=${t:-0}" "ZOOM=${z:-1.0}" "AMAZON_SITE=${u:-amazon.com}" "${sets[@]}")
    [[ -n $dac ]] || dac=$(sed -n 's/^dtoverlay=allo-\(boss\|katana\)-dac.*/\1/p' /boot/firmware/config.txt | tail -n1)
    rm -rf "$old" /etc/streampi/labwc /usr/local/sbin/streampi-check
    if [[ -d /var/lib/streampi/chrome && ! -e /var/lib/streampi/apps/amazon ]]; then
        runuser -u streampi -- mkdir -p /var/lib/streampi/apps
        runuser -u streampi -- mv /var/lib/streampi/chrome /var/lib/streampi/apps/amazon
    fi
fi

[[ -n $dac ]] || dac=$(sed -n 's/^DAC=\(boss\|katana\)$/\1/p' "$old" 2>/dev/null || true)

echo "install: settings"
systemctl daemon-reload
systemctl disable --now bluetooth.service >/dev/null 2>&1 || true
systemctl mask bluetooth.service >/dev/null 2>&1 || true
systemctl reload dbus.service || true
systemctl enable streampi-firewall.service cockpit.socket >/dev/null
systemctl enable streampi.service >/dev/null
systemctl enable streampi-ask.socket >/dev/null
systemctl restart streampi-ask.socket || echo "install: warning: the home menu can't open services until the Pi restarts"
check() { "$@" || die "could not save the settings: $("$@" || true)"; }
[[ -z $dac ]] || check "$helper" set-dac "$dac" >/dev/null
check "$helper" set --save-only "${sets[@]}" >/dev/null
when=$(sed -n 's/^AUTO_UPDATE=//p' "$old")
for t in night:auto boot:boot; do
    if [[ $when == both || $when == "${t%:*}" ]]; then on=enable; else on=disable; fi
    systemctl "$on" "streampi-${t#*:}update.timer" >/dev/null 2>&1
done
"$helper" firewall || echo "install: warning: the firewall did not load"
systemctl restart cockpit.socket
systemctl try-restart cockpit.service || true
if grep -qs '^BLUETOOTH=on' "$old"; then systemctl restart streampi-bt.service || true; fi

echo "install: StreamPI $(cat /opt/streampi/VERSION) is installed."
if ((update)); then
    systemctl reset-failed streampi.service 2>/dev/null || true
    systemctl restart streampi.service || true
else
    echo "install: restart with:  sudo reboot"
    echo "install: then open https://$(hostname).local:9090 and sign in with your Pi account."
    echo "install: The browser warns about the certificate the first time; that is expected."
fi
