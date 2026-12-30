#!/usr/bin/env bash
# Checks to run before a release. Needs: shellcheck, python3, node, xmllint (libxml2-utils).
set -euo pipefail
cd "$(dirname "$0")/.."
s=src/streampi ver=$(cat src/streampi/VERSION)
shellcheck $s/install.sh $s/uninstall.sh $s/bin/streampi-{key,session,plexamp} $s/bt/bt-radio $s/files/90-streampi-firewall tools/*.sh
python3 - <<'P'
import ast, json
for f in ("bin/streampi-helper", "bin/streampi-plexscreen"):
    ast.parse(open("src/streampi/" + f).read())
for f in ("files/services.json", "files/policy.json", "cockpit/manifest.json"):
    json.load(open("src/streampi/" + f))
json.load(open("docs/sbom.spdx.json"))
P
node --check $s/cockpit/streampi.js
xmllint --noout $s/files/rc.xml $s/files/menu.xml
python3 -m unittest discover -q tests
grep -q "^# StreamPI $ver\$" README.md || { echo "README.md does not name version $ver" >&2; exit 1; }
[[ $(tar xzOf release/streampi-prebuilt.tar.gz streampi/VERSION) == "$ver" ]] || { echo "release/ holds another version; run tools/package.sh" >&2; exit 1; }
(cd release && sha256sum --quiet -c streampi-prebuilt.tar.gz.sha256)
old=$(sha256sum docs/SBOM.md docs/sbom.spdx.json); python3 tools/sbom.py; [[ $(sha256sum docs/SBOM.md docs/sbom.spdx.json) == "$old" ]] || { echo "the SBOM was out of date; it has been regenerated" >&2; exit 1; }
echo "all checks passed for $ver"
