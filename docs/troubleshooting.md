# StreamPI troubleshooting

Run commands on the Pi over SSH. Check output for private details, such as email addresses, before posting it.

## Installing

| Problem | Try |
| --- | --- |
| `ssh` can't find `streampi.local` | Wait a few minutes after the first start. Then use the Pi's IP address from your router |
| `install.sh: command not found` | Run it with `sudo bash streampi/install.sh`, not `./install.sh` |
| Errors that mention `\r` | Windows changed a file. Download the package again and unpack it **on the Pi** |
| `sha256sum` says FAILED | Download both files again; they must be from the same version |
| "needs 64-bit Raspberry Pi OS" or "Debian 13 (trixie)" | Write the card again with Raspberry Pi OS **Lite (64-bit)** |
| "only … MB free on the SD card" | Use a card of 8 GB or more |
| "another full-screen program is set up on this card" | Use another card |
| "Google's signing key does not have the expected fingerprint" | Don't continue. Try another network; if it stays, report it |

## Screen

| Problem | Try |
| --- | --- |
| Black screen for a minute | Normal: the player waits up to a minute for the network |
| Black for longer | See [logs](#logs). Check that HDMI is in the port nearest the power socket |
| **Picture shimmers or shifts sideways** | HDMI sound upsets some small panels. Choosing a DAC HAT turns it off. Without one, add `,noaudio` to the end of the `dtoverlay=vc4-kms-v3d` line in `/boot/firmware/config.txt` and restart |
| Upside down | Screen > Rotation: `90` and `270` are the two portrait directions |
| Touch lands in the wrong place | Restart the Pi with the screen connected. If it stays, report the screen model |
| Keys on the on-screen keyboard say "icon" | Update StreamPI (fixed in 0.6.1) |
| Buttons too small or cut off | Screen > Size of buttons and text |
| Player keeps closing and reopening | Update StreamPI (fixed in 0.1.0), then restart the Pi |

## Sound

| Problem | Try |
| --- | --- |
| No sound | Sound > Output: choose your DAC. Turn up the volume there, on the service's own slider and on the amplifier |
| DAC isn't listed | `aplay -l` should show it. If not, check the board is fully seated and set Sound > DAC HAT, then restart |
| Volume won't go higher | Raise Sound > Volume limit |
| Volume jumped to maximum | Update to 0.3.1 or later. Then `sudo journalctl -b _UID=$(id -u streampi) --no-pager \| grep "put back"` shows whether it still happens |
| Crackles or dropouts | Check for `throttled=0x0` with `vcgencmd get_throttled`. Anything else points to the power supply or heat |

## Knob

| Problem | Try |
| --- | --- |
| Does nothing | Plug it straight into the Pi. Then run `sudo apt install libinput-tools`, `sudo libinput debug-events --show-keycodes`, turn it, and report what appears. It must send normal media keys |
| Pressing doesn't pause | Start a song on the screen first. Check Sound > Knob |
| Wired to the GPIO pins | Not supported; use a USB knob |

## Services

| Problem | Try |
| --- | --- |
| Amazon Music has no HD badge | Expected. Amazon sends standard quality here, whatever the setting |
| Qobuz text is tiny | Qobuz needs a page 1024 pixels wide. Use landscape |
| A page or CAPTCHA says it is **blocked** | StreamPI opens only known addresses. Report the address and the service |
| A sign-in window is stuck | Player > Restart player |
| On-screen keyboard doesn't appear | Use a USB keyboard for the sign-in |

## Plexamp

| Problem | Try |
| --- | --- |
| "localhost refused to connect" | Update to 0.3.0 or later |
| No linking code | Update to 0.4.1 or later, or run `sudo cat /var/lib/streampi/caldera/login.log`. Codes last about 15 minutes; Player > Restart player gives a new one |
| StreamPI isn't in Plexamp's player list | Both must be on the same home network, and Plexamp must be open on the Pi |
| Finds no music | The Plex server must be on the home network, on port 32400 |
| Anything else | `sudo journalctl -b -u streampi-plexamp -u streampi-caldera --no-pager \| tail -40` |

## Music

| Problem | Try |
| --- | --- |
| A drive isn't listed on the Music tab | Reload the page. If it stays away, try another port or cable; `lsblk -f` should show it |
| "can't be read here" | The drive has a Mac (APFS) or encrypted format. Copy the music to an exFAT drive |
| "The drive couldn't be opened" | Check it for errors on a computer, and eject it there properly |
| The screen shimmers or the drive drops out | The drive takes too much power. Use a powered USB hub or a drive with its own supply |
| Some files are missing | ALAC, AIFF, WMA and DSD can't be played; the Music tab counts them |
| "Only … can change this folder" | Sign in to the settings page with that account, or hand it over: `sudo chown -R YOUR-NAME: /srv/music` |
| An upload stopped | Start it again; what arrived is skipped. Keep the page open and the computer awake |
| An album is split in two | Its songs are in different folders, or the album name in their tags differs |

## Home menu

| Problem | Try |
| --- | --- |
| Swiping up does nothing | Start on the handle at the very bottom and drag up about 2 cm. If the panel is weak at its edge, use a house button: Player > Open it by |
| No handle on the screen | Check Player > Open it by. Then see `sudo journalctl -b _UID=$(id -u streampi) --no-pager \| grep home` |
| A service keeps its letter | Its website offered no usable icon. Use Player > Choose picture |
| The house button covers something | Use swiping instead, or the other corner |
| "Couldn't open it" | `sudo systemctl status streampi-ask.socket` should say it is listening. Restarting the Pi puts it back |

## Podcasts

| What you see | What to do |
| --- | --- |
| "That is a web page, not a podcast feed" | Look on the show's site for a link named RSS, or paste its Apple Podcasts address |
| "It wants a sign-in" | Feeds with a user name and password aren't supported. A private address with a key in it is |
| "That feed has no episodes with sound" | It holds only articles or video |
| A new episode is missing | Feeds are looked at every hour while Podcasts is open; Player > Restart player looks at once |
| "Couldn't play this" | Try another episode; the show may have removed the file |

## Bluetooth

| Problem | Try |
| --- | --- |
| Speaker isn't found | Put it in pairing mode, turn off Bluetooth on your phone, then look again |
| Buttons on the headphones don't pause or skip | Expected: that part of Bluetooth is left out for security |
| A speaker paired before 0.5.0 is gone | Pair it again |
| Pairs but no sound | Turn the speaker off and on, then choose connect |
| Anything else | `sudo journalctl -b -u streampi-bt --no-pager \| tail -40` |

## Settings page

| Problem | Try |
| --- | --- |
| Doesn't open | Use `https://`, not `http://`, and `:9090`. Your device must be on the home network, not a guest network or VPN |
| Certificate warning | Expected; the Pi made its own certificate |
| "Limited access" | Turn on administrative access at the top |
| Can't shut down | Updates are being installed. Wait a few minutes |

## Updates

| Problem | Try |
| --- | --- |
| "couldn't download the list of updates" | Check the network, then Updates > Install updates |
| Power was cut during an update | Start the Pi and wait; the next run finishes the job. By hand: `sudo dpkg --configure -a && sudo apt full-upgrade` |
| A check says "Look" | The line says what is wrong and, where needed, what to do |

## Logs

```sh
sudo journalctl -b -u streampi --no-pager | tail -40                    # starting the player
sudo journalctl -b _UID=$(id -u streampi) --no-pager | tail -40         # the player itself
sudo journalctl -b -u streampi-autoupdate -u streampi-bootupdate -u streampi-update --no-pager | tail -60
```

Messages about UPower, libcamera, "accessibility bus" and RTKit are harmless.

## Reporting a problem

Please include the StreamPI version (updates page), Pi model and memory, screen, DAC, the service,
what you did, and the matching log.
