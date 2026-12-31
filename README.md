# StreamPI 0.8.0

Turns a Raspberry Pi with a small touchscreen into a desktop player for streaming services and your own music.
Switch it on and it opens straight into your music. Everything else, such as Bluetooth, sound
output, rotation and updates, is set from a web page on your phone or computer.

**Early version.** Read [what has been tested](#tested-hardware) first. StreamPI is not made or
supported by Amazon, Apple, Deezer, Google, iHeart, Plex, Qobuz, SoundCloud, Spotify or Tidal.

![The settings page: choosing the service that opens on boot](docs/images/panel-player.png)

*The settings page looks like Cockpit's own pages and follows its light or dark style. Screenshots use sample data.*

<details>
<summary>More of the settings page</summary>

![Music: where it is, and the file manager](docs/images/panel-music.png)
![Podcasts: adding feeds](docs/images/panel-podcasts.png)
![Sound: volume, output, volume limit, knob and DAC](docs/images/panel-sound.png)
![Bluetooth: pairing and connecting](docs/images/panel-bluetooth.png)
![Screen: rotation, size and resolution](docs/images/panel-screen.png)
![Updates and the security check](docs/images/panel-updates.png)
![System: temperature, memory, storage and power](docs/images/panel-system.png)
![The same page in the dark style](docs/images/panel-player-dark.png)

</details>

## What it does

- Opens a service of your choice at start: Amazon Music (default), Qobuz, Tidal, Deezer, Spotify,
  SoundCloud, iHeartRadio, YouTube Music, Apple Music, Music (your own files), Podcasts, Plexamp or Plex Web.
- Or opens a home menu with all of them. Swipe up from the bottom edge to bring the menu back at any time.
- Works with a USB media knob: turn for volume, press to play or pause.
- Keeps the volume under a limit you choose.
- Plays through a DAC HAT, USB DAC, HDMI, the headphone jack or Bluetooth speakers and headphones.
- Installs updates and runs a security check at every start, every night, or both.

## Install

You need a Raspberry Pi 4 or 5, a microSD card of 8 GB or more, and a computer with a card reader.

**New to this? Follow the [step-by-step setup guide](docs/setup-guide.md)**, from formatting the SD
card to the first song. In short:

1. With [Raspberry Pi Imager](https://www.raspberrypi.com/software/), write **Raspberry Pi OS Lite
   (64-bit)** to the card. Set a hostname, a user with a strong password, your Wi-Fi, and turn on SSH.
2. Start the Pi, connect with SSH and run:

   ```sh
   curl -fLO https://github.com/Michael7140hz/StreamPI/raw/main/release/streampi-prebuilt.tar.gz
   curl -fLO https://github.com/Michael7140hz/StreamPI/raw/main/release/streampi-prebuilt.tar.gz.sha256
   sha256sum -c streampi-prebuilt.tar.gz.sha256
   tar xzf streampi-prebuilt.tar.gz
   sudo bash streampi/install.sh --dac boss --rotate 270
   sudo reboot
   ```

3. Sign in to your music service on the touchscreen.
4. Open `https://YOUR-PI-NAME.local:9090` on another device for the settings.

| Option | Values | If left out |
| --- | --- | --- |
| `--dac` | `boss`, `katana`, `none` | no DAC HAT |
| `--rotate` | `0`, `90`, `180`, `270` | landscape |
| `--app` | `amazon`, `qobuz`, `tidal`, `deezer`, `spotify`, `soundcloud`, `iheart`, `youtube`, `apple`, `plex`, `music`, `podcasts`, `home` | `amazon` |
| `--zoom` | `0.5` to `2.5` | `1.0` |
| `--site` | such as `amazon.co.uk` | `amazon.com` |

All of these can be changed later on the settings page.

## Hardware

| Part | Needed | Notes |
| --- | --- | --- |
| Board | Raspberry Pi 4 or 5, 64-bit | 2 GB of memory should do; Amazon Music used about 770 MB in total |
| Card | microSD, 8 GB or more | 16 GB or more and A1/A2 rated recommended |
| Power | A good USB-C supply | 5 V 3 A for a Pi 4, 5 V 5 A for a Pi 5 |
| Screen | HDMI or DSI touchscreen | 1024×600 is what it was designed on |
| Cables | Micro-HDMI to HDMI, and USB for touch | use the HDMI port nearest the power socket |
| Sound | Allo Boss, Allo Katana, a USB DAC, HDMI or the headphone jack | the Pi 5 has no headphone jack |
| Knob | USB, sending normal media keys | optional |
| Network | Ethernet or Wi-Fi | needed for everything |

### Tested hardware

StreamPI has been tested on **one** setup:

- Raspberry Pi 4 Model B with **8 GB** of memory
- **Allo Boss** DAC HAT
- Generic **7-inch HDMI touchscreen, 1024×600**, in portrait and landscape
- Generic USB **media control knob**

| Tried on that Pi | Not confirmed on real hardware yet |
| --- | --- |
| Amazon Music: signing in and playing | Playing music from the other services |
| Tidal, YouTube Music and Apple Music: page opens | Deezer, Spotify, SoundCloud and iHeartRadio |
| Volume with the knob | Pressing the knob to pause; Bluetooth |
| Rotation, page size and the settings page | Raspberry Pi 5, Allo Katana, USB DACs, DSI screens |
| Plexamp: starts and asks for its linking code | Plexamp: linking and playing; Podcasts; Music and drives; the home menu |

Playing Amazon Music used about 7% of the Pi 4's processor at 36 °C. Reports about other hardware are welcome.

## Sound quality

It depends on what each service sends to a web browser on Linux.

| Service | In StreamPI |
| --- | --- |
| Amazon Music | Standard quality. Measured at about 190 kbps, even with HD selected on a plan that includes it |
| Qobuz | Lossless. Needs a page 1024 pixels wide, so it is shown smaller, and very small in portrait |
| Tidal | Lossless in Chrome, according to Tidal |
| Deezer | Lossless with a paid plan; choose High Fidelity in its audio settings |
| Spotify | 256 kbps with Premium, 128 kbps free |
| SoundCloud | Up to 256 kbps with Go+ |
| YouTube Music | Up to 256 kbps with Premium |
| Apple Music | Not lossless in a browser |
| iHeartRadio | Depends on the station |
| Podcasts | As the maker published it, often 128 to 320 kbps for DJ mixes |
| Music | Your own files; hi-res files play, converted to the rate below |
| Plexamp, Plex Web | Your own files |

Chrome usually sends everything to the DAC at one rate, often 48 kHz, so don't expect bit-perfect output.

## Home menu

![The menu over a player, in landscape and portrait](docs/images/home-menu.png)

Swipe up from the handle at the bottom edge to open the menu. The music goes on: tap the cross to go back, or
another service to open it. "Close" leaves the open service and stays in the menu.

On the settings page's Player tab you can:

- choose "Home menu" to start with it
- open it with a house button in a top corner instead
- leave services out
- show **each service's own icon** instead of letters. The Pi fetches them from the services' websites; where one
  offers none, choose a picture yourself. StreamPI doesn't include any logos, as they belong to their owners.

## Your own music

![Albums, an artist and the current song](docs/images/music-screens.png)

**On the SD card.** On the settings page, open the Music tab and drag your music folders onto "Files on the SD
card", or use the Upload buttons. It works from any computer with a browser, and there is no size limit per file.
If an upload is interrupted, start it again: files that are already there are skipped.

**On a drive.** Plug it in, open the Music tab and choose it. exFAT, FAT32, NTFS and ext4 drives work. StreamPI
only reads it, so it can be unplugged at any time. A hard drive needs its own power supply or a powered USB hub.

Files need no special order. Tags are used where there are any, and file and folder names otherwise; a
`cover.jpg` or `folder.jpg` in an album's folder is shown. ALAC, AIFF, WMA and DSD files can't be played.

## Podcasts

![The list of shows, an episode's notes and the list of episodes](docs/images/podcasts-screens.png)

1. On the settings page's Podcasts tab, paste the show's **RSS feed address** or its page on Apple Podcasts,
   and choose Add.
2. Choose Podcasts on the Player tab.

It remembers where you stopped, and shows each episode's notes, often a mix's tracklist. The knob and media
keys work as with the other services. Episodes are streamed, not stored. Feeds that need a user name and
password, and feeds inside your home network, aren't supported. Shows that are only on Mixcloud can't be added: it doesn't appear to offer feeds.

## Plexamp

![Linking, ready and now playing, in portrait and landscape](docs/images/plexamp-screens.png)

The Pi becomes a player that Plexamp on your phone or computer can send music to. Choose Plexamp on
the settings page to install it, link your Plex account with the code on the screen, then pick
**StreamPI** in Plexamp's player list.

The music is played by [Caldera Music](https://caldera.homes/music/headless/), from Plexamp's author.
Plexamp headless itself stopped being developed in June 2026. You need a Plex server at home on
port 32400, and possibly a Plex Pass.

- Caldera is closed-source and not part of this repository. It is downloaded from its maker, who
  publishes no checksums, so HTTPS is the only check.
- It runs only while Plexamp is open, and can't change itself or read your other sign-ins.
- While Plexamp is open, anyone on your home network can send music to the Pi.
- To remove it: settings page > Player > Plex choices > Removed.

## Updating

- **Chrome and Raspberry Pi OS** update by themselves. If you switch the Pi off between uses, keep
  "at every start" selected under Updates.
- **StreamPI:** settings page > Updates > Get the latest version, or run a newer package's
  `install.sh`. Settings and sign-ins are kept. A Pi first installed with 0.4.1 or older needs this
  line in `/etc/streampi/update.conf`:

  ```
  URL=https://github.com/Michael7140hz/StreamPI/raw/main/release/streampi-prebuilt.tar.gz
  ```

**Shut down from the settings page** (System > Shut down) instead of pulling the plug. Losing power
during an update can damage the installation.

To remove StreamPI, run `sudo /opt/streampi/uninstall.sh`. Add `--purge` to delete its settings and sign-ins too.

## Security

- The player runs under a locked account, with Chrome's own sandbox on. It opens only the chosen
  service and its sign-in pages.
- The firewall keeps the player away from your other devices, except Plex servers, and lets only
  your home network open the settings page. **Never forward port 9090 to the internet.**
- Sign-ins are stored unencrypted on the SD card. Sign out before giving the card away.
- The settings page can control the whole Pi, so use a strong password.
- Bluetooth is off by default, because some flaws in it have no fix yet.
- The `.sha256` file catches damaged downloads. It can't prove who made them.

Known open flaws and every component are listed in the [SBOM](docs/SBOM.md).

## Help and documents

| | |
| --- | --- |
| [Setup guide](docs/setup-guide.md) | From an empty SD card to the first song |
| [Troubleshooting](docs/troubleshooting.md) | Common problems and fixes |
| [Changelog](CHANGELOG.md) | What changed in each version |
| [Maintainer guide](docs/MAINTAINERS.md) | How it works, building, testing and releasing |
| [SBOM](docs/SBOM.md) | Components, licences and known flaws ([SPDX file](docs/sbom.spdx.json)) |

| Folder | Holds |
| --- | --- |
| `release/` | The prebuilt package and its checksum |
| `src/streampi/` | Everything in the package |
| `tools/` | Scripts to build the package, check it and write the SBOM |
| `tests/` | Tests that run without a Pi |

## Licence

StreamPI is [GPL-3.0-or-later](LICENSE). It includes an unmodified build of
[BlueZ](https://github.com/bluez/bluez) (GPL-2.0-or-later) and parts of
[PatternFly](https://github.com/patternfly/patternfly) (MIT); see the [SBOM](docs/SBOM.md). Service
names are trademarks of their owners.

StreamPI is a separate project, not a fork. Its concept was inspired by the author's earlier player,
[FunePI](https://github.com/Michael7140hz/FunePI), but it is not built on its code.
