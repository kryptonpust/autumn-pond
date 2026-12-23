// SPDX-FileCopyrightText: 2026 kryptonpust
// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const IMG_W = 1596;
const IMG_H = 1003;
const MAX_SIDE = 3840; // larger pictures are scaled down on load
// Every motion repeats a whole number of times in LOOP seconds, so the clock
// can wrap without a visible jump and never loses float precision.
const LOOP = 600;
const TAU = Math.PI * 2;

const DECL = `
uniform sampler2D tex;
uniform float t;
uniform float aspect;
uniform float strength;
uniform vec2 px;

vec3 at(vec2 uv) { return texture2D(tex, clamp(uv, 0.002, 0.998)).rgb; }

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// k = whole cycles per ${LOOP}s loop
float wave(vec2 p, vec2 dir, float k) {
    return sin(dot(p, dir) + t * k * ${(TAU / LOOP).toFixed(8)});
}

// Expanding ring from a drop that lands somewhere new every 10 seconds
vec2 drop(vec2 p, float slot) {
    float tt = t + slot * 3.3;
    float n = mod(floor(tt / 10.0), ${LOOP / 10}.0) + slot * 71.0;
    float age = mod(tt, 10.0);
    vec2 d = p - vec2(hash(n + 1.0) * aspect, hash(n + 2.0));
    float len = length(d) + 0.0001;
    float x = len - age * 0.075;
    float ring = sin(x * 150.0) * exp(-x * x * 700.0);
    float fade = smoothstep(0.0, 0.4, age) * (1.0 - smoothstep(3.0, 8.0, age));
    return d / len * ring * fade;
}
`;

const CODE = `
vec2 uv = cogl_tex_coord_in[0].xy;
vec2 p = vec2(uv.x * aspect, uv.y);
vec2 o;
o.x = wave(p, vec2(5.0, 19.0), 110.0) + 0.6 * wave(p, vec2(-13.0, 37.0), 170.0)
    + 0.35 * wave(p, vec2(41.0, 23.0), 230.0);
o.y = wave(p, vec2(17.0, 7.0), 90.0) + 0.6 * wave(p, vec2(29.0, -17.0), 150.0);
o *= vec2(0.0016, 0.0009);
vec2 r = drop(p, 0.0) + drop(p, 1.0) + drop(p, 2.0);
vec2 off = (o + r * 0.0045) * strength;
off.x /= aspect;
vec2 q = uv + off;
vec3 c = at(q);
// Restore the crispness that resampling between pixels takes away
vec3 around = 0.25 * (at(q + vec2(px.x, 0.0)) + at(q - vec2(px.x, 0.0))
    + at(q + vec2(0.0, px.y)) + at(q - vec2(0.0, px.y)));
c = clamp(c + (c - around) * 0.35, 0.0, 1.0);
float glint = (r.x + r.y) * 0.10 + 0.012 * wave(p, vec2(9.0, 47.0), 130.0);
c += glint * strength * vec3(0.75, 0.85, 1.0) * (0.25 + c.b);
cogl_color_out = vec4(clamp(c, 0.0, 1.0), 1.0) * cogl_color_in.a;
`;

const WaterEffect = GObject.registerClass(
class AutumnPondWaterEffect extends Shell.GLSLEffect {
    _init(width, height, ripple) {
        super._init();
        this._t = this.get_uniform_location('t');
        this.set_uniform_float(this.get_uniform_location('aspect'), 1, [width / height]);
        this.set_uniform_float(this.get_uniform_location('px'), 2, [1 / width, 1 / height]);
        this._strength = this.get_uniform_location('strength');
        this.setRipple(ripple);
    }

    vfunc_build_pipeline() {
        this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, DECL, CODE, true);
    }

    setRipple(ripple) {
        this.set_uniform_float(this._strength, 1, [ripple]);
    }

    setTime(t) {
        this.set_uniform_float(this._t, 1, [t]);
        this.queue_repaint();
    }
});

function toContent(pixbuf) {
    const content = St.ImageContent.new_with_preferred_size(pixbuf.width, pixbuf.height);
    content.set_bytes(
        global.stage.context.get_backend().get_cogl_context(),
        pixbuf.read_pixel_bytes(),
        pixbuf.has_alpha ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888,
        pixbuf.width, pixbuf.height, pixbuf.rowstride);
    return content;
}

function loadImage(path) {
    return toContent(GdkPixbuf.Pixbuf.new_from_file(path));
}

/** Load the user's picture without stalling the desktop. */
function loadPicture(path, cancellable) {
    return new Promise((resolve, reject) => {
        const file = Gio.File.new_for_path(path);
        file.read_async(GLib.PRIORITY_DEFAULT, cancellable, (f, res) => {
            try {
                const stream = f.read_finish(res);
                const [, w, h] = GdkPixbuf.Pixbuf.get_file_info(path);
                const done = (_o, result) => {
                    try {
                        const raw = GdkPixbuf.Pixbuf.new_from_stream_finish(result);
                        const pixbuf = raw.apply_embedded_orientation() ?? raw;
                        resolve({content: toContent(pixbuf), w: pixbuf.width, h: pixbuf.height});
                    } catch (e) {
                        reject(e);
                    }
                };
                if (Math.max(w, h) > MAX_SIDE) {
                    GdkPixbuf.Pixbuf.new_from_stream_at_scale_async(
                        stream, MAX_SIDE, MAX_SIDE, true, cancellable, done);
                } else {
                    GdkPixbuf.Pixbuf.new_from_stream_async(stream, cancellable, done);
                }
            } catch (e) {
                reject(e);
            }
        });
    });
}

/** Whole-pixel box that covers the monitor; a fractional offset would blur. */
function cover(monitor, w, h) {
    const scale = Math.max(monitor.width / w, monitor.height / h);
    const width = Math.ceil(w * scale), height = Math.ceil(h * scale);
    return {
        x: Math.round((monitor.width - width) / 2),
        y: Math.round((monitor.height - height) / 2),
        width, height,
    };
}

/** The pond on one monitor, scaled to cover it without stretching. */
class Pond {
    constructor(monitor, assets, picture, settings) {
        this.monitor = monitor;
        this.covered = false;
        this._motion = settings.get_double('leaf-motion');
        const scale = Math.max(monitor.width / IMG_W, monitor.height / IMG_H);
        this._scale = scale;

        this.actor = new Clutter.Actor({
            x: monitor.x, y: monitor.y,
            width: monitor.width, height: monitor.height,
            clip_to_allocation: true,
        });

        const box = cover(monitor, picture.w, picture.h);
        const water = new Clutter.Actor({...box, content: picture.content});
        this._effect = new WaterEffect(box.width, box.height, settings.get_double('ripple'));
        water.add_effect(this._effect);
        this.actor.add_child(water);

        const scene = new Clutter.Actor({
            ...cover(monitor, IMG_W, IMG_H),
            visible: settings.get_boolean('show-leaves'),
        });
        this.actor.add_child(scene);
        this._scene = scene;

        this._leaves = assets.leaves.map(({content, x, y, w, h}, i) => {
            const actor = new Clutter.Actor({
                x: x * scale, y: y * scale,
                width: w * scale, height: h * scale,
                content,
            });
            actor.set_pivot_point(0.5, 0.5);
            scene.add_child(actor);
            return {actor, i};
        });
    }

    applySettings(settings) {
        this._motion = settings.get_double('leaf-motion');
        this._effect.setRipple(settings.get_double('ripple'));
        this._scene.visible = settings.get_boolean('show-leaves');
    }

    update(t) {
        this._effect.setTime(t);
        if (!this._scene.visible)
            return;
        const w = t * TAU / LOOP;
        for (const {actor, i} of this._leaves) {
            const a = this._motion;
            const ph = i * 2.4;
            actor.translation_x = this._scale * a *
                (9 * Math.sin(w * (31 + i * 3) + ph) + 3 * Math.sin(w * (83 + i) + ph * 2));
            actor.translation_y = this._scale * a *
                (6 * Math.sin(w * (37 + i * 2) + ph * 1.7) + 2 * Math.sin(w * (97 + i) + ph));
            actor.rotation_angle_z = a * 5 * Math.sin(w * (23 + i * 2) + ph * 1.3);
        }
    }
}

export default class AutumnPondExtension extends Extension {
    enable() {
        this._ponds = [];
        this._settings = this.getSettings();
        this._assets = this._loadAssets();
        this._picture = this._assets.pond;
        this._start = GLib.get_monotonic_time();
        this._lastFrame = 0;

        // Follows the screen's own refresh, so motion is even
        this._timeline = new Clutter.Timeline({
            actor: Main.layoutManager.uiGroup,
            duration: 1000,
            repeat_count: -1,
        });
        this._timeline.connect('new-frame', () => this._onFrame());

        Main.layoutManager.connectObject('monitors-changed', () => this._build(), this);
        this._settings.connectObject(
            'changed::background', () => this._loadBackground(),
            'changed::fps', () => this._readFps(),
            'changed', () => this._ponds.forEach(p => p.applySettings(this._settings)),
            this);
        this._readFps();
        this._build();
        if (this._settings.get_string('background'))
            this._loadBackground();

        this._coverId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => {
            this._updateCovered();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        if (this._coverId)
            GLib.source_remove(this._coverId);
        this._coverId = null;
        this._cancellable?.cancel();
        this._cancellable = null;
        this._timeline?.stop();
        this._timeline = null;
        Main.layoutManager.disconnectObject(this);
        this._settings?.disconnectObject(this);
        this._settings = null;
        this._clear();
        this._picture = null;
        this._assets = null;
    }

    _readFps() {
        // A little slack, so 60 on a 59.9 Hz screen never skips a frame
        this._minGap = 1e6 / this._settings.get_int('fps') * 0.8;
    }

    async _loadBackground() {
        this._cancellable?.cancel();
        const cancellable = this._cancellable = new Gio.Cancellable();
        const path = this._settings.get_string('background');
        let picture = this._assets.pond;
        if (path) {
            try {
                picture = await loadPicture(path, cancellable);
            } catch (e) {
                if (!cancellable.is_cancelled())
                    console.warn(`Autumn Pond: cannot open ${path}, using the pond: ${e.message}`);
            }
        }
        if (cancellable.is_cancelled())
            return;
        this._picture = picture;
        this._build();
    }

    _loadAssets() {
        const dir = GLib.build_filenamev([this.path, 'assets']);
        const [, bytes] = Gio.File.new_for_path(`${dir}/meta.json`).load_contents(null);
        const meta = JSON.parse(new TextDecoder().decode(bytes));
        return {
            pond: {content: loadImage(`${dir}/water.png`), w: IMG_W, h: IMG_H},
            leaves: meta.map((m, i) => ({...m, content: loadImage(`${dir}/leaf${i}.png`)})),
        };
    }

    _clear() {
        this._ponds?.forEach(p => p.actor.destroy());
        this._ponds = [];
    }

    _build() {
        this._clear();
        for (const monitor of Main.layoutManager.monitors) {
            const pond = new Pond(monitor, this._assets, this._picture, this._settings);
            // Our own actor above the stock wallpaper, below every window
            Main.layoutManager._backgroundGroup.add_child(pond.actor);
            this._ponds.push(pond);
        }
        this._updateCovered();
        this._draw(GLib.get_monotonic_time());
    }

    // Save power: a pond hidden behind a maximized/fullscreen window is frozen,
    // and with nothing visible the clock stops altogether.
    _updateCovered() {
        const windows = global.workspace_manager.get_active_workspace().list_windows()
            .filter(w => !w.minimized && w.get_window_type() !== Meta.WindowType.DESKTOP);
        for (const pond of this._ponds) {
            pond.covered = windows.some(w => w.get_monitor() === pond.monitor.index &&
                (w.is_fullscreen() || w.is_maximized()));
        }
        const visible = this._ponds.some(p => !p.covered && p.actor.mapped);
        if (visible && !this._timeline.is_playing())
            this._timeline.start();
        else if (!visible && this._timeline.is_playing())
            this._timeline.pause();
    }

    _onFrame() {
        const now = GLib.get_monotonic_time();
        if (now - this._lastFrame >= this._minGap)
            this._draw(now);
    }

    _draw(now) {
        this._lastFrame = now;
        const t = (now - this._start) / 1e6 % LOOP;
        for (const pond of this._ponds) {
            if (!pond.covered && pond.actor.mapped)
                pond.update(t);
        }
    }
}
