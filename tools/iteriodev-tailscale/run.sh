#!/bin/sh
# The service (uid 3910): tailscaled in userspace networking (the kernel has no TUN), its traffic routed by mgu-uplink.
# Incoming tailnet connections are forwarded to this unit's 127.0.0.1 (ssh: port 22). The control socket is opened
# to the head unit's apps (the Tailscale app logs in and out through it).
# While it runs, /run/iteriodev-tailscale/resolv.conf follows the uplink lease's DNS servers every 5 s, written in
# place (the unit binds that file over /etc/resolv.conf; Go re-reads it when it changes). Offline: kept as it was,
# tailscaled then falls back to its built-in DERP bootstrap DNS.
# Opt-in: a port in $D/socks5-port (written by root, kept over updates) adds a SOCKS5 server on 127.0.0.2:<port>
# for the head unit's apps to reach the tailnet. Loopback only, whatever the file says; no file, no proxy.
# Opt-in one-shot headless login: a pre-auth key in $D/authkey (locked to uid 3910 0600 by setup.sh) is passed to
# `tailscale up --auth-key=file:...` once the control socket is up, then truncated to 0 bytes on success.
D=${D:-/var/opt/iteriodev-tailscale}   # overridable for test.sh
R=${R:-/run/iteriodev-tailscale}
LEASE=/run/mgu-uplink/lease.json

dns() {
    [ -r "$LEASE" ] || return 0
    servers=$(grep -o '"dns"[^]]*' "$LEASE" | grep -oE '"[0-9a-fA-F.:]+"' | tr -d '"')
    [ -n "$servers" ] || return 0
    new=$(for s in $servers; do echo "nameserver $s"; done)
    [ "$new" = "$(cat "$R/resolv.conf" 2>/dev/null)" ] || echo "$new" > "$R/resolv.conf"
}

# a listener on the port: tailscaled would exit at start (log.Fatalf) and Restart=always would loop, cutting remote access
busy() { grep -qiE "^ *[0-9]+: [0-9A-F]+:$(printf %04X "$1") [0-9A-F]+:[0-9A-F]+ 0A " /proc/net/tcp /proc/net/tcp6 2>/dev/null; }

# one-shot headless login from $D/authkey (truncated on success so the secret does not stay on flash and a later
# manual logout does not auto-relogin; uid 3910 cannot unlink in root-owned $D, so setup.sh removes empty files)
authkey_done=0
authkey_wait=0
authkey() {
    [ "$authkey_done" -eq 0 ] || return 0
    if [ ! -e "$D/authkey" ]; then
        authkey_done=1
        return 0
    fi
    if [ ! -r "$D/authkey" ]; then
        echo "authkey: not readable by uid $(id -u), ignoring" >&2
        authkey_done=1
        return 0
    fi
    if [ ! -s "$D/authkey" ]; then
        authkey_done=1
        return 0
    fi
    key=$(tr -d '\r' < "$D/authkey")
    case "$key" in
        ''|-*|*' '*|*'	'*|*'
'*)
            echo "authkey: invalid value, ignoring" >&2
            authkey_done=1
            return 0 ;;
    esac
    [ -S "$R/tailscaled.sock" ] || return 0
    if [ "$authkey_wait" -gt 0 ]; then
        authkey_wait=$((authkey_wait - 1))
        return 0
    fi
    if TS_BE_CLI=1 "$D/current/tailscaled" --socket="$R/tailscaled.sock" up --auth-key="file:$D/authkey" --timeout=15s; then
        : > "$D/authkey" 2>/dev/null || echo "authkey: logged in, but could not clear $D/authkey" >&2
        authkey_done=1
    else
        echo "authkey: login failed, will retry" >&2
        authkey_wait=6
    fi
}

dns
set --
if [ -r "$D/socks5-port" ]; then
    port=$(tr -d ' \t\r\n' < "$D/socks5-port")
    case "$port" in
        # leading 0: printf would read it as octal
        ''|0*|*[!0-9]*) echo "socks5-port: '$port' is not a port, no SOCKS5 server" >&2 ;;
        *) if ! [ "$port" -le 65535 ] 2>/dev/null; then echo "socks5-port: $port is out of range, no SOCKS5 server" >&2
           elif busy "$port"; then echo "socks5-port: port $port is in use, no SOCKS5 server" >&2
           # 127.0.0.2, not .1: netstack forwards inbound tailnet TCP to 127.0.0.1:<port> (that is how ssh is
           # reached), so a proxy on 127.0.0.1 would be open to the tailnet
           else set -- --socks5-server="127.0.0.2:$port"; fi ;;
    esac
elif [ -e "$D/socks5-port" ]; then
    echo "socks5-port: not readable by uid $(id -u), no SOCKS5 server" >&2
fi
"$D/current/tailscaled" --tun=userspace-networking --statedir="$D/state" --socket="$R/tailscaled.sock" \
    --port=41641 --no-logs-no-support "$@" &
pid=$!
trap 'kill "$pid" 2>/dev/null; wait "$pid"; exit 0' TERM INT
while kill -0 "$pid" 2>/dev/null; do
    dns
    # the Tailscale app (another uid) talks to the daemon here; built without per-user checks, tailscaled
    # makes the socket 0600 - open it to the head unit's apps
    [ -S "$R/tailscaled.sock" ] && chmod 666 "$R/tailscaled.sock"
    authkey
    sleep 5 & wait $!
done
wait "$pid"
