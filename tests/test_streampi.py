"""Tests that need no Pi: python3 -m unittest discover tests"""
import base64
import hashlib
import importlib.machinery
import importlib.util
import io
import os
import sys
import tarfile
import tempfile
import types
import unittest

sys.dont_write_bytecode = True
BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/streampi/bin/")


def load(name):
    loader = importlib.machinery.SourceFileLoader(name.replace("-", "_"), BIN + name)
    mod = importlib.util.module_from_spec(importlib.util.spec_from_loader(loader.name, loader))
    loader.exec_module(mod)
    return mod


for part in ("mutagen", "mutagen.flac", "mutagen.id3", "mutagen.mp4"):       # not needed for these tests
    sys.modules.setdefault(part, types.ModuleType(part))
helper, screen, podcasts = load("streampi-helper"), load("streampi-plexscreen"), load("streampi-podcasts")
music, files, icons = load("streampi-music"), load("streampi-files"), load("streampi-icons")
helper.OPT = os.path.join(BIN, "..")


class LinkingCode(unittest.TestCase):
    """The code must be found however Caldera prints it."""
    qr = "\n".join("\x1b[47m\x1b[30m" + "█▀▄ " * 8 + "\x1b[0m" for _ in range(15))

    def test_formats(self):
        for text, code in (
            ("Go to https://plex.tv/link and enter the code\n  AB12\n", "AB12"),
            ("Visit https://plex.tv/link\n\n   \x1b[1mA B 1 2\x1b[0m\n" + self.qr, "AB12"),
            ("Enter this code:\n┌───┬───┬───┬───┐\n│ X │ 9 │ Q │ Z │\n└───┴───┴───┴───┘\n", "X9QZ"),
            ("Your code: K7RT\n" + self.qr * 20 + "\nWaiting...\n", "K7RT"),
            ("Open https://plex.tv/link and enter code WXYZ (expires in 15 minutes)\n", "WXYZ"),
            ("PIN: ab3d\n", "AB3D"), ("https://plex.tv/link/?pin=HJ4K\n", "HJ4K"),
            ("Enter QW3R at plex.tv/link to sign in.\n", "QW3R"), ("Code: AAAA\nexpired\nCode: BBBB\n", "BBBB"),
        ):
            self.assertEqual(screen.sign_in(text)["code"], code, text[:40])

    def test_unknown_text_is_shown(self):
        got = screen.sign_in("Contacting plex.tv...\nPlease enter the code shown on your phone\n")
        self.assertEqual((got["code"], len(got["lines"])), ("", 2))


class Feeds(unittest.TestCase):
    """Feeds are strangers' files: read the good ones, refuse the rest, never crash."""
    base = "https://example.com/dj/feed.xml"

    def feed(self, item, head=""):
        return (head + "<rss><channel><title>DJ &amp; Co</title>" + item + "</channel></rss>").encode()

    def test_reads(self):
        got = podcasts.parse(self.feed('<item><title><![CDATA[Mix <1>]]></title><guid>a</guid><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate><itunes:duration>1:02:03</itunes:duration>'
                                       '<enclosure url="a b.mp3?x=1&amp;y=2" type="audio/mpeg"/><description>&lt;p&gt;1. A&lt;br&gt;2. B&lt;/p&gt;</description></item>'), self.base)
        e = got["episodes"][0]
        self.assertEqual((got["title"], e["title"], e["length"], e["sound"], e["notes"]), ("DJ & Co", "Mix <1>", 3723, "https://example.com/dj/a%20b.mp3?x=1&y=2", "1. A\n2. B"))

    def test_refused(self):
        for data in (b"<html><body>x</body></html>", b"", self.feed(""), self.feed('<item><enclosure url="javascript:x" type="audio/mpeg"/></item>'),
                     self.feed("", '<!DOCTYPE r [<!ENTITY a "aaaa">]>'), b"<rss>" + b"<a>" * 5000, b'<rss><a "' * 5000):
            self.assertRaises(podcasts.Problem, podcasts.parse, data, self.base)

    def test_addresses(self):
        for url in ("file:///etc/passwd", "https://a:b@example.com/", "ftp://example.com/", "http://x/\r\ny", "http://exa mple.com:99999/"):
            self.assertEqual(podcasts.web(url), "", url)
        for url in ("http://127.0.0.1/", "http://192.168.1.1/", "http://[::1]/", "http://169.254.169.254/"):
            self.assertRaises(podcasts.Problem, podcasts.public, url)
        self.assertEqual(podcasts.find("feed://example.com/x"), "https://example.com/x")


class Music(unittest.TestCase):
    """Nothing outside the music folder may be reached, by link or by name."""

    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.root = os.path.realpath(self.dir.name) + "/music"
        os.makedirs(self.root + "/A/B")
        for p, text in (("/A/B/1.mp3", "one"), ("/2.flac", "two"), ("/../secret.mp3", "secret")):
            with open(self.root + p, "w") as f:
                f.write(text)
        os.symlink("../secret.mp3", self.root + "/link.mp3")
        os.symlink("..", self.root + "/out")
        files.ROOT = music.lib.root = self.root

    def tearDown(self):
        self.dir.cleanup()

    def test_library(self):
        self.assertEqual(sorted(r for r, _ in music.walk(self.root)), ["2.flac", "A/B/1.mp3"])
        with music.inside("A/B/1.mp3") as f:
            self.assertEqual(f.read(), b"one")
        for rel in ("link.mp3", "out/secret.mp3", "A", "nothing"):
            self.assertRaises(OSError, music.inside, rel)

    def test_file_manager(self):
        self.assertEqual([e["name"] for e in files.cmd_list("")["entries"]], ["A", "2.flac"])
        files.cmd_newfolder("A", "New")
        files.cmd_rename("A/New", "Newer")
        self.assertTrue(os.path.isdir(self.root + "/A/Newer"))
        for bad in ("../secret.mp3", "out/secret.mp3", "link.mp3", ".hidden", "a\nb"):
            self.assertRaises(files.Problem, files.place, bad)
        for name in ("..", "a/b", "", ".x"):
            self.assertRaises(files.Problem, files.cmd_rename, "2.flac", name)
        self.assertRaises(files.Problem, files.cmd_rename, "", "x")

    def test_folder_on_a_drive(self):
        self.assertEqual(helper.music_folder("\\Music\\FLAC\\"), "Music/FLAC")
        for bad in ("../etc", "a/../../b", "a\nb"):
            self.assertFalse(helper.SETTINGS["MUSIC_FOLDER"][1](bad))
        self.assertTrue(helper.SETTINGS["HIDDEN"][1]("qobuz,tidal"))
        self.assertFalse(helper.SETTINGS["HIDDEN"][1]("home"))
        self.assertFalse(helper.SETTINGS["MUSIC_FROM"][1]("../x"))


class Icons(unittest.TestCase):
    def png(self, w, h):
        return b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR" + w.to_bytes(4, "big") + h.to_bytes(4, "big") + bytes(200)

    def test_only_sensible_png(self):
        self.assertEqual([icons.width(self.png(*s)) for s in ((180, 180), (512, 512), (32, 32), (60000, 60000), (300, 100))], [180, 512, 0, 0, 0])
        self.assertEqual(icons.width(b"\xff\xd8\xff" + bytes(300)), 0)
        with tempfile.TemporaryDirectory() as d:
            helper.save_icon(d, "tidal", base64.b64encode(self.png(180, 180)).decode())
            self.assertEqual(os.listdir(d), ["tidal.png"])
            for bad in ("", "x", base64.b64encode(b"<svg/>").decode(), base64.b64encode(self.png(60000, 10)).decode()):
                self.assertRaises(helper.UserError, helper.save_icon, d, "qobuz", bad)

    def test_best_first(self):
        page = '<link rel="icon" sizes="192x192" href="/tab.png"><link rel="apple-touch-icon" sizes="120x120" href="a.png"><link rel="apple-touch-icon" sizes="180x180" href="b.png"><link rel="icon" href="file:///x">'
        self.assertEqual(icons.offered(page, "https://e.com/p/"), ["https://e.com/p/b.png", "https://e.com/p/a.png", "https://e.com/tab.png"])


class Settings(unittest.TestCase):
    def test_values(self):
        for key, good, bad in (
            ("APP", ["amazon", "iheart"], ["evil", "", "../x"]), ("ZOOM", ["1.3", "0.8"], ["9.9", "1", "1.0'", "٣.0"]),
            ("ROTATE", ["270"], ["45"]), ("MODE", ["", "1024x600@59.8Hz"], ["1024x600; reboot"]),
            ("MAX_VOLUME", ["60"], ["0", "101", "٦٠"]), ("AMAZON_SITE", ["amazon.de"], ["evil.com"]),
            ("AUTO_UPDATE", ["both", "boot"], ["on"]),
        ):
            ok = helper.SETTINGS[key][1]
            for v in good:
                self.assertTrue(ok(v), (key, v))
            for v in bad:
                self.assertFalse(ok(v), (key, v))


class Packages(unittest.TestCase):
    def pack(self, name, kind=tarfile.REGTYPE, link=""):
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tf:
            info = tarfile.TarInfo(name)
            info.type, info.linkname = kind, link
            tf.addfile(info, io.BytesIO(b""))
        return buf.getvalue()

    def unpack(self, data, digest=None):
        with tempfile.TemporaryDirectory() as d:
            with open(d + "/p", "wb") as f:
                f.write(data)
            helper.unpack(d + "/p", digest or hashlib.sha256(data).hexdigest(), d)

    def test_good(self):
        self.unpack(self.pack("streampi/install.sh"))

    def test_refused(self):
        for data in (self.pack("streampi/../../etc/x"), self.pack("/etc/x"), self.pack("other/install.sh"), self.pack("streampi/x"),
                     self.pack("streampi/install.sh", tarfile.SYMTYPE, "/etc/passwd")):
            self.assertRaises(helper.UserError, self.unpack, data)
        self.assertRaises(helper.UserError, self.unpack, self.pack("streampi/install.sh"), "0" * 64)


if __name__ == "__main__":
    unittest.main()
