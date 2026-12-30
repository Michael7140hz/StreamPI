"""Tests that need no Pi: python3 -m unittest discover tests"""
import hashlib
import importlib.machinery
import importlib.util
import io
import os
import sys
import tarfile
import tempfile
import unittest

sys.dont_write_bytecode = True
BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/streampi/bin/")


def load(name):
    loader = importlib.machinery.SourceFileLoader(name.replace("-", "_"), BIN + name)
    mod = importlib.util.module_from_spec(importlib.util.spec_from_loader(loader.name, loader))
    loader.exec_module(mod)
    return mod


helper, screen = load("streampi-helper"), load("streampi-plexscreen")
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
