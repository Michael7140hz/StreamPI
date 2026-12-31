#!/usr/bin/env bash
# Remove StreamPI:  sudo ./uninstall.sh [--purge]
# --purge also deletes the settings, the saved sign-ins and the streampi account.
# Packages (Chrome, Cockpit, PipeWire...) stay; remove them with apt if you like.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "run with sudo" >&2; exit 1; }
[[ ! -x /opt/streampi/bin/streampi-helper ]] || /opt/streampi/bin/streampi-helper set-dac none || true
systemctl disable --now streampi.service streampi-plexamp.service streampi-podcasts.service streampi-music.service streampi-ask.socket media-streampi.mount streampi-bt.service streampi-autoupdate.timer streampi-bootupdate.timer streampi-firewall.service 2>/dev/null || true
nft delete table inet streampi 2>/dev/null || true
systemctl unmask bluetooth.service 2>/dev/null || true
rm -f /etc/systemd/system/streampi{,-bt,-firewall,-autoupdate,-bootupdate,-plexamp,-podcasts,-music,-ask@}.service /etc/systemd/system/streampi-ask.socket /etc/systemd/system/media-streampi.mount /etc/systemd/system/streampi-{auto,boot}update.timer \
    /etc/pam.d/streampi-kiosk /etc/dbus-1/system.d/streampi-bt.conf /etc/NetworkManager/dispatcher.d/90-streampi-firewall \
    /etc/opt/chrome/policies/managed/streampi.json
if [[ -f /etc/cockpit/cockpit.conf.streampi-bak ]]; then mv -f /etc/cockpit/cockpit.conf.streampi-bak /etc/cockpit/cockpit.conf; else rm -f /etc/cockpit/cockpit.conf; fi
rm -rf /opt/streampi /opt/streampi-caldera /usr/share/cockpit/streampi /var/lib/streampi-staging /var/cache/streampi /var/cache/streampi-podcasts /var/cache/streampi-music
systemctl daemon-reload
if [[ ${1:-} == --purge ]]; then
    loginctl terminate-user streampi 2>/dev/null || true
    rm -rf /etc/streampi
    deluser --remove-home streampi || true
fi
echo "StreamPI is removed. The Chrome and backports entries in /etc/apt/sources.list.d stay, so installed packages keep getting updates. Your music in /srv/music stays too."
