#!/usr/bin/env python3
"""Make cockpit/patternfly.css: the parts of PatternFly, Cockpit's own design kit, that the settings page uses.

Run it after using a new pf-v6 or pf-m class in the page. Use the PatternFly version of the Cockpit that
StreamPI installs (package.json in Cockpit's sources) and take INTEGRITY from its package-lock.json.
"""
import base64, hashlib, io, os, re, sys, tarfile, urllib.request

VERSION = "6.7.0"
INTEGRITY = "jV7bPxypppPtZA1XaJOz/uZsrIy2TA6Av18PLqAbHpZXDtzyHmFUEk3Sl21dQXEJmlMqniOh5Pv/6PHmmamJ9w=="
URL = "https://registry.npmjs.org/@patternfly/patternfly/-/patternfly-%s.tgz" % VERSION
PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/streampi/cockpit/")


def read(name):
    with open(PAGE + name, encoding="utf-8") as f:
        return f.read()


def split(text, separator):
    """Split at a separator that isn't inside brackets or quotes."""
    out, depth, quote, start = [], 0, "", 0
    for i, c in enumerate(text):
        if quote:
            quote = "" if c == quote and text[i - 1] != "\\" else quote
        elif c in "\"'":
            quote = c
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
        elif c == separator and not depth:
            out.append(text[start:i])
            start = i + 1
    return [p.strip() for p in out + [text[start:]] if p.strip()]


def parse(text):
    """Nested list of ("rule", head, children) and ("line", text)."""
    out, start, i, quote = [], 0, 0, ""
    while i < len(text):
        c = text[i]
        if quote:
            quote = "" if c == quote and text[i - 1] != "\\" else quote
        elif c in "\"'":
            quote = c
        elif c == ";":
            out.append(("line", text[start:i].strip()))
            start = i + 1
        elif c == "{":
            depth, j, q = 1, i + 1, ""
            while depth:
                d = text[j]
                if q:
                    q = "" if d == q and text[j - 1] != "\\" else q
                elif d in "\"'":
                    q = d
                else:
                    depth += (d == "{") - (d == "}")
                j += 1
            out.append(("rule", " ".join(text[start:i].split()), parse(text[i + 1:j - 1])))
            start, i = j, j - 1
        i += 1
    if text[start:].strip():
        out.append(("line", text[start:].strip()))
    return out


def wanted(selector, classes):
    """Could this selector match something on the page?"""
    m = re.search(r":(not|is|where|has)\(", selector)
    if m:
        depth, j = 1, m.end()
        while depth:
            depth += (selector[j] == "(") - (selector[j] == ")")
            j += 1
        inside = split(selector[m.end():j - 1], ",")
        if m[1] != "not" and not any(wanted(s, classes) for s in inside):
            return False
        return wanted(selector[:m.start()] + selector[j:], classes)
    return all(c in classes for c in re.findall(r"\.(-?[A-Za-z_][\w-]*)", selector))


def trim(nodes, classes):
    out = []
    for node in nodes:
        if node[0] == "line":
            out.append(node)
            continue
        _, head, inner = node
        if head.startswith("@font-face"):
            if "Red Hat" in str(inner):
                out.append(node)
            continue
        if head.startswith(("@keyframes", "@property")):
            out.append(node)
            continue
        if not head.startswith("@"):
            head = ", ".join(s for s in split(head, ",") if wanted(s, classes))
            if not head:
                continue
        inner = trim(inner, classes)
        if inner:
            out.append(("rule", head, inner))
    return out


def lines(nodes):
    for node in nodes:
        if node[0] == "line":
            yield node[1]
        else:
            yield from lines(node[2])


def drop_unused(nodes, used, moves):
    out = []
    for node in nodes:
        if node[0] == "line":
            if not node[1].startswith("--") or node[1].split(":")[0].strip() in used:
                out.append(node)
        elif node[1].startswith("@property"):
            if node[1].split()[1] in used:
                out.append(node)
        elif node[1].startswith("@keyframes"):
            if node[1].split()[1] in moves:
                out.append(node)
        else:
            inner = drop_unused(node[2], used, moves)
            if inner:
                out.append(("rule", node[1], inner))
    return out


def write(nodes):
    return "".join(n[1] + ";\n" if n[0] == "line" else n[1] + " {\n" + write(n[2]) + "}\n" for n in nodes)


def main():
    if len(sys.argv) > 1:
        with open(sys.argv[1], "rb") as f:
            data = f.read()
    else:
        with urllib.request.urlopen(URL, timeout=120) as r:
            data = r.read()
    if base64.b64encode(hashlib.sha512(data).digest()).decode() != INTEGRITY:
        sys.exit("PatternFly's checksum doesn't match; nothing was changed")
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        css = t.extractfile("package/patternfly.css").read().decode()
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)

    page = read("index.html") + read("streampi.js") + read("theme.js")
    classes = set(re.findall(r"\bpf-(?:v6|m)-[\w-]+", page))
    known = set(re.findall(r"\.(pf-(?:v6|m)-[\w-]+)", css))
    unknown = classes - known
    if unknown:
        sys.exit("not in PatternFly: " + ", ".join(sorted(unknown)))
    nodes = trim(parse(css), classes)

    needs, used = {}, set()
    todo = re.findall(r"var\(\s*(--[\w-]+)", read("streampi.css"))
    for line in lines(nodes):
        refs = re.findall(r"var\(\s*(--[\w-]+)", line)
        if line.startswith("--"):
            needs.setdefault(line.split(":")[0].strip(), set()).update(refs)
        else:
            todo += refs
    missing = {v for v in re.findall(r"var\(\s*(--pf-[\w-]+)", read("streampi.css")) if v not in needs}
    if missing:
        sys.exit("not in PatternFly: " + ", ".join(sorted(missing)))
    while todo:
        name = todo.pop()
        if name not in used:
            used.add(name)
            todo += needs.get(name, ())
    moves = set(re.findall(r"pf-[\w-]+", " ".join(l for l in lines(nodes) if "nimation" in l)))
    text = write(drop_unused(nodes, used, moves))
    # Cockpit serves these fonts to all its pages
    text = text.replace("./assets/fonts/", "../../static/fonts/")
    if re.search(r"url\((?![\"']?(\.\./\.\./static/fonts/|data:))", text) or "@import" in text:
        sys.exit("the result would load something from outside Cockpit")
    with open(PAGE + "patternfly.css", "w", encoding="utf-8") as f:
        f.write("/* Parts of PatternFly %s, Copyright (c) Red Hat, Inc., MIT licence (LICENSE-patternfly.txt).\n"
                " * Made by tools/build-css.py; don't edit. */\n" % VERSION + text)
    print("patternfly.css: %d KB, %d classes" % (len(text) // 1024, len(classes)))


main()
