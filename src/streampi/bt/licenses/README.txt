bluetoothd and bluetoothctl are statically linked. These are the licences of what is inside them.

BlueZ                 bluez.txt (GPL-2.0), bluez-lgpl.txt (LGPL-2.1)
GLib                  glib.txt (LGPL-2.1)
GNU C library         LGPL-2.1, same text as bluez-lgpl.txt
D-Bus library         dbus.txt
PCRE2, libffi, Expat  pcre2.txt, libffi.txt, expat.txt
SBC                   sbc.txt
GNU Readline          GPL-3.0, same text as /opt/streampi/LICENSE (bluetoothctl only)
ncurses               ncurses.txt (bluetoothctl only)

Both were built by the FunePI project. Its repository has the patches, exact versions, source
addresses and build steps needed to rebuild or relink them:
https://github.com/Michael7140hz/FunePI
