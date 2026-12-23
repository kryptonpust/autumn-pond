#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 kryptonpust
# SPDX-License-Identifier: GPL-3.0-or-later
"""Turn the live wallpaper on or off: toggle.py on|off

Unlike `gnome-extensions enable`, this also works before GNOME has seen the
extension, which it only does at the next login.
"""
import ast, subprocess, sys
U = 'autumn-pond@kryptonpust.github.io'
OLD = 'autumn-pond@local'  # ID used before the first release
K = ['org.gnome.shell', 'enabled-extensions']
if sys.argv[1:] not in (['on'], ['off']):
    sys.exit(__doc__)
raw = subprocess.check_output(['gsettings', 'get', *K], text=True).strip()
cur = ast.literal_eval(raw.removeprefix('@as '))
new = [e for e in cur if e not in (U, OLD)] + ([U] if sys.argv[1] == 'on' else [])
if new != cur:
    subprocess.check_call(['gsettings', 'set', *K, str(new)])
