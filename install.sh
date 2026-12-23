#!/bin/bash
# SPDX-FileCopyrightText: 2026 kryptonpust
# SPDX-License-Identifier: GPL-3.0-or-later
# Install and enable Autumn Pond for the current user.
set -e
UUID=autumn-pond@kryptonpust.github.io
SCHEMA=org.gnome.shell.extensions.autumn-pond
SRC="$(dirname "$(readlink -f "$0")")"
DATA="$HOME/.local/share"
DEST="$DATA/gnome-shell/extensions/$UUID"
STATE="$DATA/autumn-pond"
ICONS="$DATA/icons/hicolor/scalable/apps"

mkdir -p "$DEST" "$STATE" "$DATA/applications" "$ICONS"
cp -r "$SRC/extension/." "$DEST/"
glib-compile-schemas "$DEST/schemas"
cp "$SRC/desktop/autumn-pond.desktop" "$DATA/applications/"
cp "$SRC/desktop/autumn-pond.svg" "$ICONS/"
cp "$SRC/desktop/toggle.py" "$SRC/uninstall.sh" "$STATE/"

# The Activities overview shows the ordinary wallpaper, so set a matching still
# picture. Remember what was there the first time, for uninstall.sh.
if [ ! -f "$STATE/previous" ]; then
  for key in picture-uri picture-uri-dark; do
    echo "$key $(gsettings get org.gnome.desktop.background $key)"
  done > "$STATE/previous"
fi
if [ "$(gsettings --schemadir "$DEST/schemas" get $SCHEMA background)" = "''" ]; then
  for key in picture-uri picture-uri-dark; do
    gsettings set org.gnome.desktop.background $key "file://$DEST/assets/still.jpg"
  done
fi

python3 "$STATE/toggle.py" on
echo "Installed. Log out and back in once to load it."
