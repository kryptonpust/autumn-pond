#!/bin/bash
# SPDX-FileCopyrightText: 2026 kryptonpust
# SPDX-License-Identifier: GPL-3.0-or-later
# Build the release zip in dist/.
set -e
cd "$(dirname "$(readlink -f "$0")")"
mkdir -p dist
gnome-extensions pack -f --extra-source=assets --extra-source=licenses -o dist extension
ls -lh dist/*.zip
