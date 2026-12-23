#!/bin/bash
# SPDX-FileCopyrightText: 2026 kryptonpust
# SPDX-License-Identifier: GPL-3.0-or-later
# Remove Autumn Pond and restore the previous wallpaper.
UUID=autumn-pond@kryptonpust.github.io
DATA="$HOME/.local/share"
STATE="$DATA/autumn-pond"

[ -f "$STATE/toggle.py" ] && python3 "$STATE/toggle.py" off
if [ -f "$STATE/previous" ]; then
  while read -r key value; do
    gsettings set org.gnome.desktop.background "$key" "$value"
  done < "$STATE/previous"
fi
rm -rf "$DATA/gnome-shell/extensions/$UUID"
rm -rf "$STATE"
rm -f "$DATA/applications/autumn-pond.desktop"
rm -f "$DATA/icons/hicolor/scalable/apps/autumn-pond.svg"
echo "Removed; previous wallpaper restored."
