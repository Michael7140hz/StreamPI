# StreamPI setup guide

From an empty microSD card to the first song. Allow about an hour, most of it waiting.

## What you need

- Raspberry Pi 4 or 5 with its power supply
- microSD card, 8 GB or more (16 GB or more recommended), and a card reader
- Touchscreen with its HDMI and USB cables; a DAC HAT and USB knob if you use them
- A computer with Windows, macOS or Linux, on the same network as the Pi will be
- A USB keyboard for the first sign-in, in case the on-screen one doesn't appear

> Use a separate card for StreamPI. Writing the card **erases everything on it**.

## 1. Put the hardware together

Do this with the power unplugged.

1. Press the DAC HAT onto all 40 pins of the Pi.
2. Connect the screen's HDMI cable to the micro-HDMI port **nearest the power socket**.
3. Connect the screen's USB (touch) cable and the knob to USB ports.
4. Connect your amplifier or powered speakers to the DAC, and **turn them down**.

## 2. Format the SD card and write the system

Raspberry Pi Imager formats the card and writes the system in one go.

1. Install **Raspberry Pi Imager** from <https://www.raspberrypi.com/software/> and open it.
2. Put the card in the reader. Windows may offer to format it; choose **Cancel**.
3. **Device:** choose your Raspberry Pi model.
4. **OS:** choose **Raspberry Pi OS (other)**, then **Raspberry Pi OS Lite (64-bit)**. It must be the
   64-bit Lite version based on Debian 13 "trixie".
5. **Storage:** choose your card. Check the size, so you don't erase another drive.
6. **Customisation:**
   - **Hostname:** such as `streampi`. You'll use this name later.
   - **Localisation:** your time zone and keyboard.
   - **User:** a name and a **strong password**. It protects the settings page too.
   - **Wi-Fi:** your network's name and password. Skip this with an Ethernet cable.
   - **Remote access:** turn on **SSH**, with password or key sign-in.
7. Write the card, wait until it has been checked, then take it out.

Names in Imager can differ a little between versions.

**If a card won't write,** or was used in another device, erase it first: in Imager choose **Erase** as
the OS and write that, or use the [SD Memory Card Formatter](https://www.sdcard.org/downloads/formatter/).
Then repeat the steps above. If it still fails, try another card.

## 3. Start the Pi and connect

1. Put the card in the Pi and plug in the power. The first start takes a few minutes.
2. On your computer, open **PowerShell** (Windows) or **Terminal** (macOS, Linux) and connect, using
   your own user name and hostname:

   ```sh
   ssh admin@streampi.local
   ```

3. Type `yes` if asked about the key, then your password. Nothing appears while you type it.

If the name isn't found, look up the Pi's IP address in your router and use that instead.

## 4. Get the package onto the Pi

**Either** download it on the Pi:

```sh
curl -fLO https://github.com/Michael7140hz/StreamPI/raw/main/release/streampi-prebuilt.tar.gz
curl -fLO https://github.com/Michael7140hz/StreamPI/raw/main/release/streampi-prebuilt.tar.gz.sha256
```

**Or** download both files from this repository's `release` folder on your computer. In a new
PowerShell or Terminal window, in the folder that holds them, run:

```sh
scp streampi-prebuilt.tar.gz streampi-prebuilt.tar.gz.sha256 admin@streampi.local:
```

## 5. Install

On the Pi, bring the system up to date first:

```sh
sudo apt update && sudo apt full-upgrade -y
sudo reboot
```

Connect again after a minute, then check, unpack and install:

```sh
sha256sum -c streampi-prebuilt.tar.gz.sha256
tar xzf streampi-prebuilt.tar.gz
sudo bash streampi/install.sh --dac boss --rotate 270
sudo reboot
```

- The first line must say **OK**. If it doesn't, download both files again.
- `--dac` is `boss`, `katana` or `none`. Use `none` for a USB DAC or no DAC.
- `--rotate` is `0` or `180` for landscape, `90` or `270` for portrait. If the picture is upside
  down, change it later on the settings page.

The installer takes several minutes.

## 6. First sign-in

1. Your music service opens on the touchscreen within a minute or two.
2. Tap a text box and use the on-screen keyboard, or plug in the USB keyboard.
3. The volume starts at 25%. With the speakers still low, play a song and turn them up slowly.

## 7. Open the settings page

1. On a phone or computer on the same network, open `https://streampi.local:9090`, with your hostname.
2. The browser warns about the certificate. That is expected, because the Pi made its own. Continue.
3. Sign in with your Pi user name and password.
4. Turn on **administrative access** at the top, then choose **StreamPI** in the menu.

![Sound settings](images/panel-sound.png)

Worth setting now:

| Page | Setting |
| --- | --- |
| Player | The service that **opens on boot** |
| Player | What is in the **home menu**, and the corner of its house button |
| Music | Upload your own music, or choose a drive |
| Podcasts | Podcast addresses |
| Sound | The **volume limit** and what pressing the knob does |
| Screen | Rotation and the **size of buttons and text** (120–130% suits a 7-inch screen) |
| Updates | Keep **at every start** on if you switch the Pi off between uses |

![Updates and the security check](images/panel-updates.png)

## 8. Switching off

Use **System > Shut down** on the settings page, wait until the Pi's green light stops, then
unplug it. Pulling the plug during an update can damage the installation.

Something not working? See [troubleshooting](troubleshooting.md).
