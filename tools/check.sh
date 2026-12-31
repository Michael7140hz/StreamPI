#!/usr/bin/env bash
# Checks to run before a release. Needs: shellcheck, python3, node, xmllint (libxml2-utils).
set -euo pipefail
cd "$(dirname "$0")/.."
s=src/streampi ver=$(cat src/streampi/VERSION)
shellcheck $s/install.sh $s/uninstall.sh $s/bin/streampi-{key,session,plexamp} $s/files/90-streampi-firewall tools/*.sh
python3 - <<'P'
import ast, json
for f in ("bin/streampi-helper", "bin/streampi-plexscreen", "bin/streampi-podcasts", "bin/streampi-music", "bin/streampi-home", "bin/streampi-files", "bin/streampi-icons"):
    ast.parse(open("src/streampi/" + f).read())
for f in ("files/services.json", "files/policy.json", "cockpit/manifest.json"):
    json.load(open("src/streampi/" + f))
json.load(open("docs/sbom.spdx.json"))
P
node --check $s/cockpit/streampi.js
node --check $s/cockpit/theme.js
node --check $s/cockpit/files.js
node --check $s/files/podcasts.js
node --check $s/files/music.js
if grep -nE "^(function|let|const) (top|name|status|parent|self|length|location|history|event)\b" $s/files/*.js $s/cockpit/*.js; then echo "browsers keep that name for themselves" >&2; exit 1; fi
if grep -n "superuser" $s/cockpit/files.js; then echo "the file manager must not use root" >&2; exit 1; fi
if grep -nE "^(import|from) .*(xml|expat|HTMLParser)" $s/bin/streampi-podcasts; then echo "podcast feeds must not go through expat (see MAINTAINERS.md)" >&2; exit 1; fi
if grep -nE "(src|href)=\"(https?:)?//|url\([\"']?(https?:)?//|@import" $s/cockpit/*.{html,css}; then echo "the settings page must not load anything from the internet" >&2; exit 1; fi
python3 -c 'import ast; ast.parse(open("tools/build-css.py").read())'
xmllint --noout $s/files/rc.xml $s/files/menu.xml
python3 -m unittest discover -q tests
grep -q "^# StreamPI $ver\$" README.md || { echo "README.md does not name version $ver" >&2; exit 1; }
[[ $(tar xzOf release/streampi-prebuilt.tar.gz streampi/VERSION) == "$ver" ]] || { echo "release/ holds another version; run tools/package.sh" >&2; exit 1; }
(cd release && sha256sum --quiet -c streampi-prebuilt.tar.gz.sha256)
old=$(sha256sum docs/SBOM.md docs/sbom.spdx.json); python3 tools/sbom.py; [[ $(sha256sum docs/SBOM.md docs/sbom.spdx.json) == "$old" ]] || { echo "the SBOM was out of date; it has been regenerated" >&2; exit 1; }
echo "all checks passed for $ver"
