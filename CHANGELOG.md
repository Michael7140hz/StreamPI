# Changelog

## 0.8.0 (2026-12-31)

- The home menu now opens by swiping up from the bottom edge. The handle has its own strip of screen, so nothing
  covers the services' pages any more. The house button from 0.7.0 is still there as a choice, but is off now.
- New: "Close" in the home menu leaves the open service and stays in the menu.
- New: the menu can show each service's own icon, fetched from its website, or any picture you choose.
- Changing what is in the menu no longer restarts the player.
- Security: icons are fetched and checked in a box, and only PNG files are kept. Debian's reader for JPEG and
  other kinds has open flaws.

## 0.7.0 (2026-12-31)

- New: Music, a player for your own files. It reads a folder on the SD card, or a flash drive or hard drive you
  choose, and shows albums, artists, folders and a search. Plays MP3, FLAC, AAC, Ogg, Opus and WAV.
- New: a home menu with all services as large buttons, opened by a house button in a top corner of the screen.
  What is playing goes on until you pick something else. "Home menu" can also be what opens on boot.
- New Music tab in the settings page, with a file manager for the SD card: upload files or whole folders of any
  size from the browser, make folders, rename and delete.
- The settings page stays signed in while files upload.
- Security: drives are mounted read-only, and only the one you chose. The file manager works with your own
  account's rights, not as root. The screen can ask for one thing only: to open a service from the list.

## 0.6.1 (2026-12-30)

- Fixed: Shift, Backspace, Enter and the layout key on the on-screen keyboard said "icon" instead of showing
  their pictures. The installer now adds the package that loads them.

## 0.6.0 (2026-12-30)

- New: Podcasts, a player of StreamPI's own for the touchscreen. It remembers where you stopped in each episode,
  shows the notes (often the tracklist of a DJ mix), and goes on to the next episode at the end.
- New Podcasts tab in the settings page: paste a feed address or a show's Apple Podcasts address to add it.
- Security: feeds are fetched and read by a boxed-in service that can't see sign-ins or reach the home network.
  They are read by a small reader in Python, because the usual XML library has open flaws in Debian 13.

## 0.5.1 (2026-12-30)

- The settings page now looks like Cockpit's own pages: same colours, fonts, cards, tabs and buttons. It uses
  PatternFly 6.7.0, the design kit Cockpit itself uses, and follows the light or dark style chosen in Cockpit.
- The tabs and the last message stay in view while scrolling. Shutting down, signing out and removing Plex
  have red buttons in their questions.

## 0.5.0 (2026-12-30)

StreamPI now stands on its own: everything first borrowed from FunePI and funeOS has been replaced.

- Bluetooth is built directly from BlueZ 5.88's official source, with the build script included. It uses
  Debian's libraries, so those get security updates. **Speakers paired before need pairing again.**
- Security: AVRCP (remote control) is left out of Bluetooth. It is where several of BlueZ's flaws are,
  including one with no fix in 5.88 that can be used from Bluetooth range. Buttons on Bluetooth headphones no
  longer pause or skip.
- The settings page and the Plexamp screen have a new design of their own and use the device's own fonts.
- The start scripts, hidden pointer and SBOM were rewritten.

## 0.4.2 (2026-12-30)

- First version with its own repository: setup guide, troubleshooting, maintainer guide, SBOM and tests.
- Fixed: on a landscape screen, the Plexamp song title sat too high and the progress bar ran off the edge.
- Added the licence texts of the bundled Bluetooth parts to the package.
- The settings page can fetch new versions from the GitHub repository (new installs; see the README).

## 0.4.1 (2026-12-30)

- Fixed: the Plexamp screen could leave out the linking code. It now shows the code large, with the QR code,
  and shows everything Caldera printed when it does not recognise a code.

## 0.4.0 (2026-12-30)

- Updates can run after every start, for a Pi that is switched off between uses. Choose every start,
  every night, both (the default) or never.
- A security check follows each update run; the updates page shows the result.
- Shutting down waits for an update that is being installed, and an update broken off by a power
  cut is finished at the next run.

## 0.3.1 (2026-12-30)

- Fixed: the volume could jump to maximum when the player restarted, for example after changing the
  rotation. StreamPI now keeps the volume itself, sets it before the player opens and holds it there.
- The sound system is no longer restarted with the player, only when its settings change.
- Chrome is closed properly before a restart, so sites can save their own settings.

## 0.3.0 (2026-12-30)

- Fixed: Plexamp never started ("localhost refused to connect"); its security settings stopped it.
- Plexamp now has its own screen: linking code, "ready", then the song with controls. Plexamp on
  another device at home can send music to it.
- Added SoundCloud and iHeartRadio.
- The Plex choices can be removed in the web panel.

## 0.2.0 (2026-12-30)

- Added Spotify and Deezer.
- Added Plexamp, through Caldera Music (installed on request; see the README).
- Qobuz: the page is shrunk until it is 1024 pixels wide, which it asks for.
- Plex is now called Plex Web.

## 0.1.1 (2026-12-30)

- Fixed: some HDMI panels shimmered because 0.1.0 turned HDMI sound back on. Choosing a DAC now turns HDMI sound off; "none" turns it on again.

## 0.1.0 (2026-12-30)

First package, built from the Amazon Music trial.

- Choose the service that opens on boot: Amazon Music, Qobuz, Tidal, Plex, YouTube Music or Apple Music.
- Cockpit pages for player, sound, Bluetooth, screen, updates and system.
- Knob and media keys: press to play/pause (or mute), next, previous; volume bar and volume limit.
- Fixed: the player reopening every few seconds after a restart.
- Fixed: the mouse pointer on screen at boot.
- Fixed: choosing a DAC turned off HDMI sound instead of the headphone jack.
