#!/usr/bin/env bash
# Builds release/streampi-prebuilt.tar.gz and its SHA-256 from src/streampi.
# The same sources always give the same file.
set -euo pipefail
cd "$(dirname "$0")/.."
ver=$(cat src/streampi/VERSION)
day=$(sed -n "s/^## $ver (\([0-9-]*\)).*/\1/p" CHANGELOG.md)
[[ -n $day ]] || { echo "CHANGELOG.md has no entry for $ver" >&2; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp -r src/streampi "$tmp/streampi"
cp README.md CHANGELOG.md LICENSE "$tmp/streampi/"
find "$tmp" -name __pycache__ -prune -exec rm -rf {} +
find "$tmp/streampi" -type d -exec chmod 755 {} +
find "$tmp/streampi" -type f -exec chmod 644 {} +
chmod 755 "$tmp"/streampi/*.sh "$tmp"/streampi/bin/* "$tmp"/streampi/bt/{bluetoothd,bluetoothctl,bt-radio} "$tmp/streampi/files/90-streampi-firewall"
mkdir -p release
tar -C "$tmp" --owner=0 --group=0 --numeric-owner --sort=name --mtime="$day 00:00:00Z" -cf - streampi | gzip -9n > release/streampi-prebuilt.tar.gz
(cd release && sha256sum streampi-prebuilt.tar.gz > streampi-prebuilt.tar.gz.sha256)
echo "StreamPI $ver: $(cat release/streampi-prebuilt.tar.gz.sha256)"
