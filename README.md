# Tor T Indicator

A small GNOME Shell 50 extension for Ubuntu. It puts a **T** in the top bar:

- **Green:** Tor Browser's usual local proxy (`127.0.0.1:9150`) reached the Tor Project through Tor.
- **Red:** that proxy is unavailable or did not reach the Tor Project through Tor. Open Tor Browser and click **Connect**.
- **Gray:** the check could not determine the result (for example, the check site was unreachable).
- **Yellow:** the first check is in progress.

Click the T to see the result or check again manually. The extension checks immediately at startup, retries 2 seconds after an unsuccessful check, and checks 10 seconds after a successful one. It uses `curl` to ask `https://check.torproject.org/api/ip` through Tor Browser's usual local SOCKS port 9150. It ignores proxy environment variables. Subsequent checks keep the last color until a new result arrives.

The system Tor service usually uses port 9050. This extension deliberately does not count it: a working system service does not mean Tor Browser has connected. **A green T shows that the browser's usual proxy can use Tor; it cannot prove which browser or tab you are using.** For a definitive check, open `https://check.torproject.org/` inside Tor Browser.

## Requirements

- GNOME Shell 50
- `curl` on the host
- Internet access to the Tor Project check endpoint, directly or through Tor

## Install locally

```bash
./install.sh
```

Log out and back in so GNOME discovers the new extension. Then enable it:

```bash
gnome-extensions enable tor-t-indicator@manuelsblanco.github.io
```

If you installed an earlier version with the previous UUID, remove that extension before installing this one. GNOME treats the new UUID as a separate extension.

For updates, run `./install.sh` again, then log out and back in. GNOME Shell can keep the previous JavaScript module in memory after a disable/enable cycle. To remove it, disable the extension and delete `~/.local/share/gnome-shell/extensions/tor-t-indicator@manuelsblanco.github.io`.

## Package for GitHub or GNOME Extensions

```bash
gnome-extensions pack --out-dir dist extension/tor-t-indicator@manuelsblanco.github.io
```

The source is in `extension/tor-t-indicator@manuelsblanco.github.io/`.

## Limitations

- A failed probe can mean the proxy, network, or Tor Project endpoint is unreachable. The T is gray when the cause cannot be determined.
- Tor Browser configured with a different SOCKS port is not detected.
- GNOME Shell 50 is the only version tested in this repository.
