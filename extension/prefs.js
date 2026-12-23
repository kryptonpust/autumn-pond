// SPDX-FileCopyrightText: 2026 kryptonpust
// SPDX-License-Identifier: GPL-3.0-or-later

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const FPS = [30, 60, 240];

export default class AutumnPondPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window._settings = settings;
        window.set_default_size(560, 640);

        const page = new Adw.PreferencesPage();
        window.add(page);

        // --- Background
        const bg = new Adw.PreferencesGroup({title: 'Background'});
        page.add(bg);
        const preview = new Gtk.Picture({
            content_fit: Gtk.ContentFit.COVER, height_request: 200,
            margin_bottom: 12, css_classes: ['card'], overflow: Gtk.Overflow.HIDDEN,
        });
        bg.add(preview);
        const row = new Adw.ActionRow({title: 'Picture', subtitle_lines: 1});
        const reset = new Gtk.Button({label: 'Original', valign: Gtk.Align.CENTER});
        const choose = new Gtk.Button({
            label: 'Choose…', valign: Gtk.Align.CENTER, css_classes: ['suggested-action'],
        });
        row.add_suffix(reset);
        row.add_suffix(choose);
        bg.add(row);

        const still = `${this.path}/assets/still.jpg`;
        const show = () => {
            const path = settings.get_string('background');
            row.subtitle = GLib.markup_escape_text(path ? GLib.path_get_basename(path) : 'Original pond', -1);
            reset.sensitive = path !== '';
            preview.set_filename(path || still);
        };
        const setBackground = path => {
            settings.set_string('background', path);
            // The Activities overview shows the ordinary wallpaper: keep it matching
            const desktop = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
            const uri = Gio.File.new_for_path(path || still).get_uri();
            desktop.set_string('picture-uri', uri);
            desktop.set_string('picture-uri-dark', uri);
        };
        settings.connect('changed::background', show);
        show();
        reset.connect('clicked', () => setBackground(''));
        choose.connect('clicked', () => {
            const filter = new Gtk.FileFilter({name: 'Pictures'});
            filter.add_pixbuf_formats();
            const filters = new Gio.ListStore({item_type: Gtk.FileFilter});
            filters.append(filter);
            const dialog = new Gtk.FileDialog({title: 'Choose a background', filters, modal: true});
            const pictures = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_PICTURES);
            if (pictures)
                dialog.initial_folder = Gio.File.new_for_path(pictures);
            dialog.open(window, null, (d, res) => {
                let path;
                try {
                    path = d.open_finish(res).get_path();
                    Gdk.Texture.new_from_filename(path); // is it really a picture?
                } catch (e) {
                    if (!e.matches(Gtk.DialogError, Gtk.DialogError.DISMISSED))
                        window.add_toast(new Adw.Toast({title: 'That picture could not be opened'}));
                    return;
                }
                setBackground(path);
            });
        });

        // --- Motion
        const motion = new Adw.PreferencesGroup({title: 'Motion'});
        page.add(motion);
        const fps = new Adw.ComboRow({
            title: 'Smoothness', subtitle: 'Higher is smoother but uses more battery',
            model: Gtk.StringList.new(['30 fps', '60 fps', 'As fast as the screen']),
        });
        const idx = FPS.findIndex(f => f >= settings.get_int('fps'));
        fps.selected = idx < 0 ? FPS.length - 1 : idx;
        fps.connect('notify::selected', () => settings.set_int('fps', FPS[fps.selected]));
        motion.add(fps);

        const slider = (key, title, max) => {
            const r = new Adw.ActionRow({title});
            const scale = new Gtk.Scale({
                adjustment: new Gtk.Adjustment({lower: 0, upper: max, step_increment: 0.1}),
                hexpand: true, width_request: 220, valign: Gtk.Align.CENTER,
            });
            settings.bind(key, scale.adjustment, 'value', Gio.SettingsBindFlags.DEFAULT);
            r.add_suffix(scale);
            motion.add(r);
        };
        slider('ripple', 'Water ripples', 3);

        const leaves = new Adw.SwitchRow({title: 'Floating leaves'});
        settings.bind('show-leaves', leaves, 'active', Gio.SettingsBindFlags.DEFAULT);
        motion.add(leaves);
        slider('leaf-motion', 'Leaf movement', 2);
    }
}
