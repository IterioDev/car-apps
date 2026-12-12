#!/bin/sh
# ExecStartPre (root): the daemon's state folder, its runtime folder (socket) and the resolv.conf ExecStart binds
# over /etc/resolv.conf, all for uid 3910. The opt-in socks5-port (root's) is made readable for run.sh; an opt-in
# authkey is locked to 0600 for uid 3910 (and removed once run.sh truncates it after login).
set -e
U=3910
D=/var/opt/iteriodev-tailscale
R=/run/iteriodev-tailscale
mkdir -p "$D/state" "$R"
chown "$U:$U" "$D/state" "$R"
chmod 700 "$D/state"
chmod 755 "$R"
[ -f "$R/resolv.conf" ] || : > "$R/resolv.conf"
chown "$U:$U" "$R/resolv.conf"
chmod 644 "$R/resolv.conf"
[ ! -f "$D/socks5-port" ] || chmod 644 "$D/socks5-port"
if [ -f "$D/authkey" ]; then
    if [ ! -s "$D/authkey" ]; then
        rm -f "$D/authkey"
    else
        chown "$U:$U" "$D/authkey"
        chmod 600 "$D/authkey"
    fi
fi
