<img src="desktop/autumn-pond.svg" width="96" align="right" alt="">

# Autumn Pond

A live wallpaper for GNOME: maple leaves drift on rippling water, and now and
then a drop sends out a ring.

![Maple leaves drifting on rippling water](docs/demo.gif)

- Follows your screen's refresh rate, or a limit you choose
- Put your own picture under the water
- Adjust the ripples and leaf movement, or hide the leaves
- Pauses when a maximized or fullscreen window covers it

![Autumn Pond on an Ubuntu desktop](docs/screenshot.jpg)

**Requires GNOME 50.** Works on Wayland, where most live wallpaper tools do not.

## Install

Download the zip from the
[latest release](https://github.com/kryptonpust/autumn-pond/releases/latest), then:

```bash
gnome-extensions install autumn-pond@kryptonpust.github.io.shell-extension.zip
```

Log out and back in, then turn it on:

```bash
gnome-extensions enable autumn-pond@kryptonpust.github.io
```

### From source

This also adds an app-menu entry and sets a matching picture for the Activities
overview:

```bash
git clone https://github.com/kryptonpust/autumn-pond.git
```

```bash
./autumn-pond/install.sh
```

Log out and back in once. To remove it and restore your old wallpaper, run
`uninstall.sh`.

## Settings

Open **Autumn Pond Wallpaper** from the app menu, or run:

```bash
gnome-extensions prefs autumn-pond@kryptonpust.github.io
```

![Settings](docs/settings.jpg)

Choosing a picture also sets it as your ordinary GNOME wallpaper, because that
is what the Activities overview shows.

## Development

| Path | What it is |
|---|---|
| `extension/` | The extension itself |
| `desktop/` | App-menu entry, icon and on/off helper used by `install.sh` |
| `art/` | Original artwork and the script that builds `extension/assets/` |
| `pack.sh` | Builds the release zip in `dist/` |

GNOME on Wayland only loads changed extension code at login.

## License

Code: [GPL-3.0-or-later](LICENSE).

Artwork: adapted from the "Fall" live wallpaper in the Android Open Source
Project, Apache License 2.0. See [credits](extension/licenses/CREDITS.md) and
the [full notice](extension/licenses/NOTICE-artwork). This project is not
affiliated with or endorsed by Google.
