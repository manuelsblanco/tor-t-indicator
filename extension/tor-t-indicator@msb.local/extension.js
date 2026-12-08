import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const CHECK_URL = 'https://check.torproject.org/api/ip';
const CHECK_INTERVAL_SECONDS = 10;
const RETRY_INTERVAL_SECONDS = 2;
const BROWSER_SOCKS_PORT = 9150;

export default class TorTIndicator extends Extension {
    enable() {
        this._generation = (this._generation ?? 0) + 1;
        this._checking = false;
        this._hasResult = false;
        this._process = null;
        this._timerId = 0;
        this._curl = GLib.find_program_in_path('curl');

        this._indicator = new PanelMenu.Button(0.0, this.metadata.name, false);
        this._label = new St.Label({
            text: 'T',
            y_align: Clutter.ActorAlign.CENTER,
            style_class: 'tor-t-label tor-t-checking',
        });
        this._indicator.add_child(this._label);

        this._statusItem = new PopupMenu.PopupMenuItem('Checking Tor…', {
            reactive: false,
        });
        this._sourceItem = new PopupMenu.PopupMenuItem('Route: checking…', {
            reactive: false,
        });
        this._noteItem = new PopupMenu.PopupMenuItem(
            'Check the page inside Tor Browser to confirm browsing', {reactive: false});
        this._refreshItem = new PopupMenu.PopupMenuItem('Check now');
        this._refreshItem.connect('activate', () => this._check());

        this._indicator.menu.addMenuItem(this._statusItem);
        this._indicator.menu.addMenuItem(this._sourceItem);
        this._indicator.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._indicator.menu.addMenuItem(this._noteItem);
        this._indicator.menu.addMenuItem(this._refreshItem);
        Main.panel.addToStatusArea(this.uuid, this._indicator);

        this._check();
    }

    disable() {
        this._generation++;
        if (this._timerId) {
            GLib.Source.remove(this._timerId);
            this._timerId = 0;
        }
        this._process?.force_exit();
        this._process = null;
        this._indicator?.destroy();
        this._indicator = null;
        this._label = null;
        this._statusItem = null;
        this._sourceItem = null;
        this._noteItem = null;
        this._refreshItem = null;
    }

    _setStatus(state, route = null) {
        if (!this._indicator)
            return;

        for (const style of ['connected', 'disconnected', 'unknown', 'checking'])
            this._label.remove_style_class_name(`tor-t-${style}`);
        this._label.add_style_class_name(`tor-t-${state}`);

        if (state === 'connected') {
            this._statusItem.label.text = 'Tor Browser proxy verified';
            this._sourceItem.label.text = `Route: ${route}`;
        } else if (state === 'checking') {
            this._statusItem.label.text = 'Checking Tor…';
            this._sourceItem.label.text = 'Route: checking…';
        } else if (state === 'disconnected') {
            this._statusItem.label.text = 'Tor Browser proxy not verified';
            this._sourceItem.label.text = 'Connect in Tor Browser';
        } else {
            this._statusItem.label.text = 'Could not verify the connection';
            this._sourceItem.label.text = 'Route: unknown';
        }
    }

    _check() {
        if (this._checking || !this._indicator)
            return;
        if (this._timerId) {
            GLib.Source.remove(this._timerId);
            this._timerId = 0;
        }
        if (!this._curl) {
            this._setStatus('unknown');
            this._statusItem.label.text = 'Install curl to check Tor';
            return;
        }

        this._checking = true;
        if (!this._hasResult)
            this._setStatus('checking');
        this._probe(this._generation);
    }

    _scheduleCheck(seconds) {
        this._timerId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT, seconds, () => {
                this._timerId = 0;
                this._check();
                return GLib.SOURCE_REMOVE;
            });
    }

    _finishCheck(state) {
        this._process = null;
        this._checking = false;
        this._hasResult = true;
        this._setStatus(state, state === 'connected'
            ? `SOCKS 127.0.0.1:${BROWSER_SOCKS_PORT}` : null);
        this._scheduleCheck(state === 'connected'
            ? CHECK_INTERVAL_SECONDS : RETRY_INTERVAL_SECONDS);
    }

    _probe(generation) {
        if (generation !== this._generation || !this._indicator)
            return;

        const argv = [
            this._curl,
            '--silent',
            '--fail',
            '--max-time', '8',
            '--connect-timeout', '3',
            '--proxy', `socks5h://127.0.0.1:${BROWSER_SOCKS_PORT}`,
            '--noproxy', '',
            CHECK_URL,
        ];

        try {
            this._process = Gio.Subprocess.new(
                argv, Gio.SubprocessFlags.STDOUT_PIPE |
                      Gio.SubprocessFlags.STDERR_SILENCE);
            this._process.communicate_utf8_async(null, null, (process, result) => {
                let isTor = null;
                let unavailable = false;
                try {
                    const [, output] = process.communicate_utf8_finish(result);
                    if (process.get_successful())
                        isTor = JSON.parse(output).IsTor;
                    else
                        unavailable = process.get_exit_status() === 7;
                } catch (error) {
                    // A failed request cannot distinguish normal traffic from Tor.
                }

                if (generation !== this._generation || !this._indicator)
                    return;

                if (isTor === true)
                    this._finishCheck('connected');
                else if (isTor === false || unavailable)
                    this._finishCheck('disconnected');
                else
                    this._finishCheck('unknown');
            });
        } catch (error) {
            this._finishCheck('unknown');
        }
    }
}
