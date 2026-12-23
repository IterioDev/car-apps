# car-apps

> [!WARNING]
> **iDrive 7: only partly car-tested.** Everything here is tested on iDrive 8 (in the emulator and on real cars).
> On iDrive 7 these have run on a car: Drive Recorder 2.3.5 to 2.3.12 (one G20; 2.4.0's new recording path not yet,
> see its section), Turn View's camera in the cluster (G20) and its Night Vision picture (G12), the Comfort tool's
> ambient light colors (M8) and Screen share (1.0.9 and 1.0.10). Ambient Light's and Seats' screens and Tailscale from
> 1.1.1 (with its tool) install on iDrive 7 but have not run on an iDrive 7 car yet. Every other app is iDrive 8 only;
> iDrive 7 cars keep the versions they have: Car Data 1.1.10, Drag Timer 1.1.8, Fault Codes 1.1.4 and Live
> Adjustments 1.0.7 (checked there only as far as building against iDrive 7's app SDK).

Apps and tools by IterioDev for BMW head units with iDrive 7 and iDrive 8 (MGU). The apps run in the head unit's own
app platform and show up in *All apps* like BMW's apps.

## The apps

| App | Package id | What it does |
|---|---|---|
| Ambient Light | `iteriodev_ambient` | **iDrive 7 and iDrive 8.** Any color on the interior ambient light (a color bar, brightness, the car's colors), per zone from a list of the car's zones, presets that keep every zone's color, and a color per drive mode that the light switches to with the mode. Needs the Comfort tool below (the Store installs it with the app). Bowers & Wilkins speaker and tweeter lights are not controllable: they keep the car's own color (set it in the car's menu, or with the car's colors in the app). |
| Car Data | `iteriodev_cardash` | **iDrive 8 only** (from 1.2.0; iDrive 7 cars keep 1.1.10). Live engine data: engine speed, boost, power and torque with their peaks, oil, coolant and intake temperatures, battery voltage; fuel and air values with their last 5 minutes; a trip computer (distance, fuel, cost); gearbox data (ZF 8HP, read-only); the engine unit's values in groups; on diesel cars the particulate filter (DPF). See below. |
| Drag Timer | `iteriodev_draggy` | **iDrive 8 only** from 1.2.0 (iDrive 7 cars that have 1.1.8 keep it). Acceleration timer: stand still, launch, and it times the run with splits and a speed-over-time chart. Power run: floor it in one gear for power and torque over rpm, with a baseline to compare (from cauliflowermossgrape's idrive7-apps). Keeps your best times; km/h or mph. |
| Drive Recorder | `oap-driverecorder-next` | **iDrive 7 and iDrive 8** (2.4.0 car-tested on iDrive 8; see below). Keeps the car's cameras recording and saves a clip when you tap *Save clip* (by default the 20 s before and the 10 s after); watch, lock, delete and copy clips to a USB stick while the car stands still. Over 4 GB the oldest unlocked clips are replaced. By touch or, from 2.5.0, the iDrive controller. Records the camera unit's stream itself, so BMW's provisioning does not matter. Needs the Drive Recorder player below (the Store installs it with the app). |
| Dyno Mode | `iteriodev_dynomode` | **iDrive 8 only.** For an xDrive car on a 2WD dynamometer: switches the front axle off through the DSC's own diagnostic switch, standing still. The DSC turns xDrive back on by itself at the next ignition off/on. Shows the mode the transfer case reports (engine on or off; read when the screen opens and on *Check*), the DSC's variant and the engine state. See below. |
| eDrive | `iteriodev_edrive` | **iDrive 8 only.** For plug-in hybrids: the real electric range, learned from how the car is driven, the charge level and battery health, live power and cell voltages, and a log of the charges with their cost. Read-only. On a car without a high-voltage battery it says so and shows the 12 V battery; on a 48 V mild hybrid (from 1.1.0) also its 48 V battery (charge, health, power) and DC/DC converter, from jezikk82's patch to cauliflowermossgrape's idrive7-apps. Not tested on a car yet. |
| Fault Codes | `iteriodev_dtcscan` | **iDrive 8 only** (from 1.2.0; iDrive 7 cars keep 1.1.4). Reads the fault memory of every control unit in the car, shows each fault with its text and clears it when you ask. Also lists the car's Check Control messages. |
| Live Adjustments | `iteriodev_liveadjust` | **iDrive 8 only** (from 1.1.0; iDrive 7 cars keep 1.0.7). For an MHD- or MG Flasher-tuned DME, a tab each: engine map (MHD 1-4, MG Flasher 1-5), MG Flasher burble slots, Max Cooling, plus the exhaust flap (open, close, back to the DME). See below. |
| Overlays | `iteriodev_overlays` | **iDrive 8 only.** Sets up the Overlays strip in the climate bar: four shortcuts to BMW screens or apps, seat heating / ventilation and steering wheel heating buttons, shift lights on the cluster (cars without their own), and on M cars the M Mode that M1 / M2 switch to. Needs the Overlays tool below (the Store installs it with the app). |
| Seats | `iteriodev_seats` | **iDrive 7 and iDrive 8.** Move the front seats from the screen, also while driving, both on one page (hold the controls round each seat), three memories per seat, the Make room button (parked only) for the passenger seat, Easy exit for both front seats (the seat, and on the driver's side an electric steering column, out of the way when its door opens, back once the door is shut: the driver's with the car on, the passenger's with someone seated); a right-hand drive setting. Needs the Comfort tool below (the Store installs it with the app). |
| Service | `iteriodev_service` | **iDrive 8 only.** The car's service requirements as the instrument cluster has them: engine oil, brakes, brake fluid, vehicle check, inspections, each with the distance and date left and whether it is due, and what it is when you tap it. Read-only: a service is reset in the cluster's own menu or at a workshop. Not car-tested yet. |
| System Monitor | `iteriodev_sysmonitor` | **iDrive 8 only.** What uses the head unit's memory and processor: every app and program with its own memory and its growth over the last 3 minutes (leaks stand out), the processor per core, load, temperature and clock; tap a heading to sort, a row for details. Read-only, no car signals or internet. Original app by hexlay - ID8 Variant by IterioDev. Not car-tested yet. |
| Tailscale | `iteriodev_tailscale` | **iDrive 7 and iDrive 8** (from 1.1.1; on iDrive 7 not run on a car yet). The head unit's Tailscale state and login: the login link as a QR code to scan with your phone, then the head unit's tailnet name, address and account, Rename (default `mgu`), Disconnect / Connect (1.2.0: switched off, still logged in) and Log out; the iDrive controller (1.2.0). Needs the Tailscale tool below (the Store installs it with the app). |
| Turn View | `iteriodev_turnview` | **iDrive 7 and iDrive 8** (from 1.4.0; iDrive 7 camera car-tested on a G20). The front camera in the instrument cluster, with a turn card and a blue turn sign (three chevrons pointing the way) near each turn during a route, from BMW Maps, CarPlay or Android Auto; the camera alone without a route. Or on the head unit instead (1.6.0): the app's Camera page shows the camera's whole picture with the same card and sign, at any speed, for kerbs and tight gaps. Cars with BMW Night Vision (1.7.0): its picture instead (BMW's own Night Vision screen then stays black). iDrive 8: its own widget "Turn View AR"; iDrive 7: off at every car start, switched on in the app, the cluster's central map area in Map view; not with Waze on cluster on the cluster (set Waze to HUD only). Needs a front camera (360 or front + rear), the Turn View tool and Cluster renderer 0.5.10+ (robertnisipeanu/idrive-apps); not Drive Recorder. See below. |

All of them draw their screens through the GPU renderer `mgu-render`.

**Car Data** (seven pages; DPF is left out on petrol cars). Fuel & air, Trips, Transmission and the grouped Details come
from cauliflowermossgrape's idrive7-apps (MIT; the package's `renderer/kit/NOTICE`); the DPF page's idea and values from
2bhacker9's DPF Monitor (idrive7-apps issue #88). Not car-tested yet: Trips' fuel figure (the car's fuel signal
is scaled against the engine unit's own figure, learned per car while Car Data is open) and whether trips are counted
while the app's screen is closed; Transmission (marked Experimental, read-only: the ZF 8HP variants 0F25D0 and 0F21E0
only, any other shows "not supported yet"); DPF (marked Experimental, read-only, never run on a diesel).

**Live Adjustments** (one screen with a tab per tune, MHD and MG Flasher; sends a command only when you tap a choice,
never when you change tabs; the tab you picked last opens next time). Car-tested: the engine map switch
works (1.0.1, MHD). BMW's regulated flap job opens and closes the flap on a G80 S58 MHD, but the DME drops it once
the car moves (issue #3). Max Cooling, MHD's own flap control (1.0.7) and the MG Flasher tab (1.2.0) are not
car-tested yet.

MHD tab:

- **Engine map 1-4** (MHD): at any time, also while driving (from 1.1.1), as MHD itself switches maps on the fly from
  the cruise control buttons. The DME has to echo the request back, or the screen says why it wasn't switched. From
  1.3.0 the active map is read from the DME while the screen shows (a multi-map tune, DME software 5C64 or 5D55); on
  another DME the screen shows the map it accepted. Over the map buttons: each map's fuel and power, from the tune's
  name (an MHD multi-map); a custom tune's name shows in the map's line. The engine light may flash while the map
  changes; MHD does that.
- **Max Cooling** (MHD): at any speed, accepted the same way. *On* only with the engine running (over 500 rpm);
  *Off* any time, and shown until you switch it on.
- **Exhaust flap**, at any speed. On an MHD DME through MHD's own flap control: *Open* / *Close* hold while you drive,
  until you tap another button (*OEM* hands it back to the tune); from 1.3.0 MHD's own setting is read with the map.
  Without MHD, BMW's own DME job: the regulated flap (DID 611E, e.g. S58) or the plain one (DID 60FD), picked per car;
  *Open* / *Close* then hold for about 20 s or until the car moves, and the DME controls the flap again. The flap
  position is read from the DME every 2 s while the screen shows. A DME without an electric flap shows *NONE*.
- A DME without MHD refuses map and cooling: after the first refusal the screen shows *MHD not found* and greys both out (the flap still works through BMW's job).

MG Flasher tab (Custom Code 6.9 or later; from 1.2.0). The requests are the ones MG Flasher's own Android app sends,
as found by mlurker's [bmw-idrive7-advokat](https://github.com/mlurker/bmw-idrive7-advokat) (MIT): a UDS write to the
DME of the value and a checksum, `2E 69 xx <value> <(0x69 + xx + value) & 0xFF>`, accepted on `6E 69 xx`; a busy DME
is asked again up to 20 times, 200 ms apart, as MG Flasher's app does.

- **Engine map 1-5** (MG Flasher's slots 0-4, DID `6945`) and **Burbles slot 0-5** (DID `6946`): at any time, also while
  driving. No read-back: the screen shows what the DME accepted.
- **Max Cooling** (DID `6947`): *On* only with the engine running (over 500 rpm), *Off* any time, as on the MHD tab.
- **Exhaust flap**: BMW's own DME job, as without MHD above (no MG Flasher flap request is known).
- A DME without the Custom Code refuses the write: the screen shows *MG Flasher not found* and greys map, burbles and
  cooling out until the app is opened again.

## Installing

1. Install the Store from [robertnisipeanu/mgu-store](https://github.com/robertnisipeanu/mgu-store) first,
   following its README: its updater, deploy tool, GPU renderer (`mgu-render`) and internet uplink (`mgu-uplink`)
   are the base these apps run on.
2. In the Store, add this repository as a GitHub source: `IterioDev/car-apps`, channel **Tags**.
3. Install an app (or a tool under *Tools*), then restart the head unit once: on iDrive 8 an app installs at the
   next start.

Coming from IterioDev's earlier App Manager? Your Store has a source named `car-apps` (the old `index.json` link).
That link is gone: remove that source, then add `IterioDev/car-apps` as above. It then updates the apps you have.

## Overlays (tool `iteriodev-overlays`, iDrive 8 only)

> [!NOTE]
> **Car-tested** (G82): the shortcuts (tap, hold to save), seat heating / ventilation and steering wheel heating in
> the bar's own spots (0.3.1), M1 -> SPORT and back to ROAD as the car reports M setups (0.3.2, only M1 / M2 since
> 0.3.3), the ambient light flash with its default colours (0.3.4), 0.7.9's M1 / M2 logic (following the car's M
> Mode, M1 and M2 told apart). Not car-tested yet: the level segments, the shift
> lights, TRACK, *Start in M SPORT* (0.3.3), other flash colours, the app's picker and settings pages, and 0.3.7's
> fixes (seat heating in the AUTO program, ventilation shown only once seen, M setups ending with the car switched
> off, no shift lights on M cars), 0.3.8 (the HMI's own shortcut icons), 0.3.9 (the strip 15 s after a start, a
> solid phone icon), 0.4.0 (the right-hand drive setting) and 0.9.1 (the longer level line on
> M cars, the switch for the recirculation button). 0.9.0's seat icon spots for cars that are not M cars: confirmed by
> a user on an i4 M50.

An iDrive 8.5-style strip drawn over the climate bar, there from 15 s after the head unit starts (or wakes) with the HMI up, so
not over the black start screen or the M start animation, and from then on always (also over the reversing camera):

- **Shortcuts:** two left and two right of *CLIMATE MENU*, with the HMI's own icons (Media, Navigation, Phone, All
  apps). A tap opens the slot's screen; holding one for 1 s saves the screen you are on into it (any BMW screen or
  app). The app picks them from a list too.
- **Seat heating / ventilation** in the HMI's own spots and with its own icons: ventilation left of each
  temperature, heating right of it. A tap steps the level (1 -> 2 -> 3 -> off, or 3 -> 2 -> 1 -> off); on, the icon
  turns red / blue and the line under it shows the level (three segments). What it shows is always the car's live
  status, also when changed in the climate menu. Only what the car has is shown (on cars whose climate unit can't
  say, ventilation shows once it has been on: switch it on once from the HMI's own button, or set it ON in the app).
  While a side's climate runs the AUTO program the buttons follow its automatic seat heating / ventilation instead
  (four levels, Low to Very high, set the way the HMI sets them).
- **Steering wheel heating** at the bar's far left, one tap on / off.
- **Air recirculation** next to it, on cars that report it: a tap switches between fresh air and recirculation. Switch
  *Air recirculation* off on the app's Climate page to hide the button (tool 0.9.1, app 1.8.0).
- **Right-hand drive:** set *Steering wheel* to *Right* on the app's Climate page (default *Left*): the driver's
  seat buttons move to the right-hand spots, the passenger's to the left, and the wheel button to the bar's far right.
- **BMW or BMW M** (tool 0.9.0, app 1.7.0): the HMI draws its seat icons in slightly different spots on M cars. Set
  *Car* on the app's Climate page to *BMW* (the default) or *BMW M*. On an M car, update both, then pick *BMW M* once.
  If the seat icons show twice, switch it.
- **Ambient light flash** (on unless switched off in the app): when seat or steering wheel heating goes on, the
  ambient light turns red for 5 s, for ventilation blue, then back to your colour; from the strip, the climate menu
  or the seat buttons alike. The colours are picked in the app by their number in the car's ambient light menu
  (default 3 and 9: Coral and Azure). Cars with the 12-colour ambient light (G8x); nothing while it is off.
- **M1 / M2** (M cars): switching an M setup on also switches the M Mode (cluster and head-up display, as the M Mode
  button), switching it off goes to the off mode (default ROAD); which mode for M1, M2 and off is set in the app. The
  tool follows the car's M Mode all the time (0.7.9), also when you change it with the M Mode button: if the car is in
  the wanted mode already, nothing is sent (SPORT by hand, then M1 set to SPORT: it stays SPORT), and if the car
  didn't take the change it is sent once more. Only M1 / M2 switch it: a mode picked with the M Mode button stays until
  the next M1 / M2 change. On cars that tell M1 from M2 (from 0.7.9 also the G82 and similar) the app shows a row for
  each. Switching the car off ends an M setup (the next press enters it again).
- **Start in M SPORT** (M cars, off unless set in the app): after a start, once the cluster is up (it reports its
  view; the head unit wakes before it), the M Mode goes to SPORT if the cluster shows its standard view.
- **Shift lights** on the instrument cluster, for cars without their own (not M cars: those show theirs, so the
  tool hides its own there; set *M car* to NO in the app to have them anyway): 8 bars a side at the top centre of
  the cluster, over the map, lit from the outside in and flashing at the shift point, also in the head-up display
  above the speed. Lit from the engine speed against a start and a flash rpm set in the app (1.5.0 / tool 0.6.0:
  nothing taken from the car any more, the "follow the engine's limit" option is gone). Needs **Cluster renderer (`cluster-render`) 0.3.6 or newer** from
  [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps); without it the rest works as before.

The tool runs as the root service `iteriodev-overlays.service` and asks the HMI and the car over SOME/IP through its
helper `hmictl`. It needs **Renderer (`mgu-render`) 0.6.10 or newer**, which can draw it as an overlay: the tool adds
the drop-in `mgu-render.service.d/iteriodev-overlays.conf` that lists it (`overlay_apps`), read when the renderer
next starts, so restart the head unit once after installing. The deploy tool puts `hmictl` and the service on the
head unit's crash and restart whitelists (`crashNames`, `recmgr`) and limits its core dumps, so a crash of either
never restarts the head unit. The app talks to the tool over `/run/iteriodev-overlays/ctl.sock`; settings and
slots are kept in `/var/opt/iteriodev-overlays/slots.json`.

## Comfort (tool `iteriodev-comfort`, iDrive 7 and 8)

> [!NOTE]
> **Car-tested** (an M4, BDC_G05, seat modules FAS_G11 / BFS_G11): custom colors on all eight ambient light modules,
> seat hold-to-move and memory recall, parked. Not car-tested yet: Ambient Light 1.1.1's screen and later, Make room,
> moving the seats while driving, iDrive 7, Easy exit and the electric steering column (0.3.0), the passenger's Easy
> exit with the seat sensor and motor-only seats (0.4.0), the color per drive mode (0.5.0), 0.6.x. 0.6.3 car-tested on an
> M8 (iDrive 7): all 20 RGB lights of the doors, footwells and console take our color. 0.6.4 looks for the lights
> again once the light is wanted when the body module did not answer at Comfort's start (head unit up while the car
> slept: no lights found until the next restart) — car-tested on the same M8. 0.6.5 logs which fault a light reports
> and reads a light flagged faulty at the search once more 30 s after the lights come on, so a fault seen only while
> the car was off clears — installed on the same M8. 0.6.6 (reads for other tools, below) is not car-tested yet. 0.6.7 fixes 0.6.4: a body module
that did not answer at all at Comfort's start was taken for one without lights, so they were not looked for again.
0.6.8–0.6.10: the light list of a G20's body controller (longer records) is read right, and the gateway refusing the
first search no longer leaves the car without lights for the whole boot. 0.6.11 makes the seats dependable: a seat
module that is still waking is asked again, nothing is stopped that never started, a move the car refuses (some cars:
not with the car on) is not asked again while the control is held, and the seat comes back from Easy exit also when
Comfort starts with the car already on (Seats 1.6.5 says why when a move did not happen). 0.6.12 also sends the color to every light of a bus at once (where its lights have the
main color, no zone colors), so lights the body controller leaves out of its list (a retrofitted console light, for example) take it too, and a light search that
comes back busy is asked again. 0.6.13 relays two more requests for the IterioDev cluster design (below).
0.6.14 brings four changes by robertnisipeanu (PRs #78 #79 #80 #82): ambient color on cars with the SP21 body controller,
the panoramic roof's lights as a Roof zone, and light addresses and locations in the log. A car that does not give the
ambient light status Comfort has always used (the SP21 cars) is now followed through its newer AmbientLight service;
every other car keeps the old status, now also read again every 30 s, and a missed answer no longer changes the color.
It also has one new command for root's own tools: xDrive front axle off for this ignition cycle, with the same rules as
Dyno Mode (below). Not car-tested yet.

Bowers & Wilkins speaker and tweeter lights are not controllable: they keep the car's own color (set it in the car's menu, or with the car's colors in the app). On some cars (an M8 tested) the dash lights are not reachable either.

The root service behind Ambient Light and Seats (`iteriodev-comfort.service`). It talks to the body controller and
the seat modules through the head unit's own diagnostic gateway, with the car's workshop jobs: the ambient light's RGB
per module (each write lasts 254 s and is renewed; switched off, the car's own color returns at once; a zone with two
kinds of light, such as a line and decor, is split into parts with a color each; with the drive modes on, the drive
mode the head unit reports picks the color), the seat motors and their position
counters, and an electric steering column (through the body controller). Seats move at any speed (as with their own
switches) except Make room and Easy exit, which need the car standing; the steering column moves only while the car
stands, only when calibrated, and stops at its own soft end stops. Easy exit follows each front door, the ignition or
engine and, where the car reports it, the seat occupancy sensor (the passenger seat moves only with a person in it,
never with a child seat). A seat whose motors have no position sensors (often the passenger's, on cars with memory on
the driver's side only) gets hold-to-move only. Seat controls go ahead of the speed and engine reads, so they act at
once also on cars that lack one of those. Every move ends with a stop, and the seat's own switches always win. From 0.6.1 (issue #42, PRs
#38 #39 #44 #45 by dino15309) a car whose head unit sends neither speed nor engine speed counts as standing only once
the car reports itself parked, so Make room and Easy exit never run on missing data; a stop or update of the service
waits for the seat's stop first; the log names the car signals the head unit answers. The apps talk to it over
`/run/iteriodev-comfort/ctl.sock`; the zones' colors and the seat memories are kept in
`/var/opt/iteriodev-comfort/data.json`. From 0.6.6 the socket also answers other tools' reads (UDS 22 with a two-byte
identifier, any unit), so a tool on the same head unit uses Comfort's one diagnostic session instead of opening a
second one beside it; the only writes stay the ambient light's. From 0.6.13 it also passes the IterioDev cluster design's
instrument cluster restart (UDS 11 01 to the cluster only, only once Comfort's own speed reading has stayed 0 for 3 s,
with no seat or steering column moving, at most once a minute) and its ethanol content read (UDS 23, one fixed DME
address only). From 0.6.14 there is a second socket for root's programs only (`root.sock` beside it, mode 0600), and only
that one takes `{"op":"xdrive","on":0}`; on the socket all apps can use it is refused. It takes the front axle off for this
ignition cycle, through the stability control's own switch, as Dyno Mode does it (UDS 10 03, 2E DB E1, 10 01 to that unit only). Comfort
itself reads speed and engine speed right before it and refuses unless the car stands still; one switch runs at a time,
and a refusal gives its reason. xDrive comes back with the next ignition cycle; `"on":1` brings it back at once only on
the one stability control variant that is known to take it. With the front axle off the cluster shows an all-wheel-drive notice, and how the stability control
behaves while driving was not measured: it is for a 2WD dynamometer, not for the road.

## Tailscale (tool `iteriodev-tailscale`)

Remote access to the head unit over your tailnet. Tailscale 1.104.4 runs as the service
`iteriodev-tailscale.service` in userspace networking (the head unit's kernel has no TUN), as uid 3910, and reaches
the internet through `mgu-uplink` (the Store installs the uplink first). A connection from your tailnet to the
head unit's Tailscale address goes to the same port on the head unit's `127.0.0.1`, so `ssh root@<its tailnet name>`
reaches its own sshd (when the unit's SSH is on).

Log in once: open the **Tailscale** app on the head unit, scan the QR code with your phone and approve the device;
the app turns to *Connected*. Without the app, over SSH as root:

```sh
/var/opt/iteriodev-tailscale/current/ts up
```

prints the same `https://login.tailscale.com/...` link. The daemon's control socket is open to the head unit's apps
(the app logs in and out through it).
The login is kept in `/var/opt/iteriodev-tailscale/state` (removed with the tool). `ts status` shows the tailnet.

**Name on the tailnet:** `mgu` (the head unit's own hostname) unless you change it: *Rename* in the app (a-z, 0-9
and `-`; *Use mgu* goes back to the default), or `ts set --hostname=<name>` over SSH. The name is kept across
restarts and tool updates. `ssh root@<name>` and the Screen share address change with it. A name set for the device
in the Tailscale admin console wins over this one; a name already taken gets a suffix (`mgu-1`).
Consider turning off key expiry for this device in the Tailscale admin console.

- Reachable only while the head unit runs and the uplink is online: while the car sleeps, Linux is suspended.
- No log upload to Tailscale (`--no-logs-no-support`); MagicDNS is not set on the head unit itself.
- `tools/iteriodev-tailscale/build.sh` rebuilds the binary from Tailscale's source (static, the CLI linked in, only
  the features the head unit needs); `runas/` drops the service from root to uid 3910. `test.sh` checks the
  daemon's command line with and without the SOCKS5 setting below (offline, not installed on the head unit).

**SOCKS5 proxy for apps on the head unit (off by default, from 1.104.6):** apps on the head unit can reach your
tailnet through a local SOCKS5 proxy, e.g. a game-streaming app reaching your PC. Turn it on over SSH as root:

```sh
echo 1055 > /var/opt/iteriodev-tailscale/socks5-port
systemctl restart iteriodev-tailscale
```

Turning this on gives every app on the head unit the internet through your uplink, not only your tailnet: the
proxy also dials non-tailnet addresses as uid 3910, which mgu-uplink routes.

Apps then use the proxy at `127.0.0.2:1055` (the port in the file). Remove the file and restart to turn it off. The
file sits beside the tool's versioned folder, like the login state, so updates keep it. A value that is not a port
(1-65535, no leading zero) is ignored; the proxy never listens on anything but `127.0.0.2`. If another program
already listens on the port, tailscaled starts without the proxy and the journal says so.

- Not reachable from the tailnet: it listens on `127.0.0.2`, while incoming tailnet connections go to `127.0.0.1`
  (like ssh).
- **No authentication**, so every app and tool on the head unit (any uid) can use it: the same trust model as the
  daemon's control socket, which is open to all of them (0666). Your tailnet's access controls decide what the car
  can reach through it.

## Screen share (tool `iteriodev-screencast`)

> [!NOTE]
> **Car-tested** (1.0.6): picture and taps on the HMI work. 1.0.7 also hands taps to apps drawn by `mgu-render`;
> that part is not car-tested yet. 1.0.8 is one build for both ID7 and ID8: it auto-detects the panel's own
> resolution (picture shape and touch) with no per-car setting — not car-tested yet. 1.0.9 sends taps to
> idrive7-apps' renderer (`idrive7-renderd`) first where it runs, as the display itself does, so the apps it draws
> get them — car-tested on an iDrive 7 with both renderers. 1.0.10 sends each tap to whichever renderer has the
> display's touch at that moment (or straight to the HMI), so apps on either renderer get their taps when both are
> installed — car-tested on an iDrive 7 with both renderers. 1.0.11 adds a **MENU** button (iDrive 8), 1.0.12 also on
> iDrive 7: the head unit goes back to the BMW menu, e.g. out of full-screen CarPlay, which takes every tap — not
> car-tested yet.

The head unit's centre display in a browser on your computer, over your tailnet. Clicks and drags on the picture
become touches on the screen. Needs the Tailscale tool above (logged in) and a browser: Chrome, Edge, Firefox,
Safari, or on an iPhone / iPad iOS 17.1 or newer (any browser there).

- **Picture:** the head unit's own screen grabber (`winston-grabber`) encodes the screen as H.264 in hardware:
  at the panel's own resolution (auto-detected, capped to 1600 px wide) at 10 fps, about 1 Mbit/s (about 450 MB an
  hour on a SIM uplink). It runs only while a browser has the
  page open and stops 5 s after the last one closes. Playback stays about 0.2 s behind the screen, plus the network.
  The status line shows the frame rate, the bit rate and how long frames take to arrive; when the uplink can't carry
  the stream, the server skips frames so the picture stays at most about 1 s behind instead of falling further back.
- **Touch:** a click is a tap, a drag is a swipe, sent the way the display sends its own touches: to the renderer
  (`idrive7-renderd` or `mgu-render`) whose app has the touch right now, else to the HMI, so renderer apps get their
  taps. To see which renderer that is, the service reads the firewall's touch rule (`nft list ruleset ip`), so it
  runs with the `CAP_NET_ADMIN` capability (still as user `os_7011`). A finger left down (closed tab, lost connection)
  is lifted after 2 s. The iDrive controller is not covered.
- **MENU** (iDrive 8 since 1.0.11, iDrive 7 since 1.0.12): the button under the picture does what the controller's
  MENU key does: the HMI's home screen (iDrive 7: the main menu) comes up, also out of full-screen CarPlay (the phone
  stays connected). A second small service (`iteriodev-screencast-menu.service`, root) asks the HMI for it, the way
  the Overlays strip opens screens; it starts at the next boot after installing.
- **Who can use it:** it answers only through Tailscale (it listens on the head unit's `127.0.0.1:5880`), and
  **anyone on your tailnet can see the screen and tap it**. If you share the tailnet, limit port 5880 with its
  access controls. Taps reach the screen while someone drives; don't use it on a moving car.

**Install:** in the Store, *Tools* -> **Screen share** -> *Install* (it installs the Tailscale tool first if it is
missing), then restart the head unit once: the service (`iteriodev-screencast.service`, user `os_7011` like BMW's
own grabber) starts at the next boot and waits for a browser.

**Use:** open `http://<head unit's tailnet name or address>:5880/`, e.g. `http://mgu:5880/`. The status line
says *live, 10 fps* once the picture runs; *Full screen* fills the monitor.

**If it doesn't work**, run it by hand over SSH as root to see its messages (no service; Ctrl-C stops it and the
grabber):

```sh
cd /var/opt/iteriodev-screencast/current && XDG_RUNTIME_DIR=/run/wayland SCREENCAST_PORT=5881 node screencast.js
```

then open port 5881. Size, frame rate and the encoder settings are the `SCREENCAST_*` environment variables at the
top of `screencast.js`.

## Drive Recorder (tool `iteriodev-drplay`)

> [!NOTE]
> **Car-tested** (2.4.0 with the player 1.2.3, iDrive 8, G82 with the 360 cameras): recording, saving and watching
> clips with all cameras. Not car-tested yet: Copy to USB of 2.4.0's clips (player 1.2.4), cars with front + rear
> cameras only, 2.4.0 on iDrive 7 (2.3.5 to 2.3.12 recorded, saved and copied clips on a G20 M340i through the head
> unit's camera service).

The app asks the car's camera unit for its Drive Recorder mode at every start (Settings can switch that off). From
the player 1.2.6 the player starts the app at every start of the car while *Start with the car* is on: iDrive 7
starts it only when you open it, so before 1.2.6 recording began only then (issue #23). It asks the head unit's own
app start every 10 s for up to 5 minutes, as the head unit takes about a minute after its start to take it; its log
is `/var/opt/iteriodev-drplay/autostart.log`. From 2.5.1 the app keeps asking for that mode every 15 s until the camera
unit takes it (it is often not ready that early in a start) and waits while a parking / 360 view is open (issue #23).
*Save clip* on the Record page writes the 20 s before and the 10 s after (Settings: *Clip length*). The cameras offered
are the ones the car has: all cameras, front + rear, front or rear. A camera unit that does not take the Drive
Recorder mode (seen on a retrofitted rear camera) shows *No drive-recorder cameras found*. While a parking view is
open, also the automatic one some cars show right after the start, the cameras belong to it and nothing is recorded:
a save soon after writes the seconds recorded since then (from 5 s on, *Save clip · N s before*), not a full clip.

The player runs two services:

- `iteriodev-driverec-rx.service` (root, from 2.4.0): receives the camera unit's video stream itself, keeps the last
  seconds in memory (about 220 MB) and writes a clip on *Save clip*, in the car's own Drive Recorder folder and
  layout. The head unit's camera service and its provisioning flag are no longer used, so cars provisioned online by
  BMW (*OTA*) record too. All cameras are kept as the camera unit sends them: two pictures of two cameras each, in
  turn; the player puts them together into one.
- `iteriodev-drplay.service` (uid 3912, no internet; its app start in the background as root, 1.2.6): plays the clips through the GPU renderer, makes the thumbnails,
  locks, deletes and replaces the oldest clips, and copies to a USB stick: a whole clip as recorded, or one camera as
  an MP4 with the date, time and speed on it. *Lock* moves a clip into the folder's `locked/`. A whole all-cameras
  clip played on a PC switches between the two camera pairs frame by frame; for a PC, copy one camera.

**Install:** in the Store, **Drive Recorder** -> *Install* (it installs the player too), then restart the head unit
once. Coming from 2.3.x: update, then restart once, as the receiver is a new service that starts at the next start.

**USB stick (player 1.1.3 on):** the car mounts a stick for its media player read-only (udisks, `/media/<label>`), and
the player copies only to a writable one. While the app's *Copy to USB* page is open or a copy runs, the player's
`usb-rw.sh` (root) remounts the stick read-write, and read-only again 20 s after; kept read-only otherwise, as the car
does not unmount a stick before it is pulled. FAT32 and exFAT both work. A slow stick sits at 99 % for a while: the
player has handed over the whole clip and waits until it is on the stick.

## Turn View (tool `iteriodev-turnview`, iDrive 7 and iDrive 8)

> [!NOTE]
> **Camera and turn card work in the car on iDrive 8** (M4 with 360 cameras, Apple Maps over CarPlay). **On iDrive 7
> the camera works in the cluster's centre** (G20 with 360 cameras, without a route, about 15 pictures a second).
> Turns on iDrive 7, BMW Maps, Android Auto and cars with front + rear cameras only are not car-tested yet. Waze sends
> the car no turns.

The front camera in the instrument cluster, with a turn card and, near each turn, a blue turn sign (three chevrons
pointing the way, like a curve sign; tool 0.8.0, none while driving straight), and the camera alone without a route
(1.4.0, tool 0.6.0). The tool (`iteriodev-turnview.service`, root) reads the turns (BMW guidance, or
the phone's turns for CarPlay and Android Auto), receives the front camera itself and runs it through its own decoder
(`mgu-camcluster`), so Drive Recorder is not needed, and draws through Cluster renderer (`cluster-render`,
robertnisipeanu/idrive-apps, 0.5.10 or newer) at 15 pictures a second. The app shows the status and calibrates the
camera.

- **On the head unit instead (app 1.6.0, tool 0.9.0):** the app's **Camera** button opens a page with the camera's
  whole picture (not the cluster's crop, so kerbs near the bumper show) at up to 30 pictures a second, with the same
  turn card and turn sign over it. *Picture on: Head unit* on that page moves Turn View there: the cluster then gets no
  picture (iDrive 8's widget says *Turn View is on the head unit*, iDrive 7's map area goes back to the map), and the
  camera is used only while the page is open. No speed limit: it works while driving, e.g. for kerbs and tight gaps.
  Calibrating still shows its marks in the cluster. Not car-tested yet.
- **Tool 0.9.1:** the turn sign shows at every turn again (on iDrive 7 it showed at the first turn of a drive only).
- **BMW Night Vision (app 1.7.0, tool 0.10.0):** on a car with Night Vision, the Camera page also offers **Camera:
  Front | Night Vision**. Night Vision shows the Night Vision camera's picture instead of the front camera, in the
  cluster or on the head unit, with the turn card (no turn sign: it is lined up for the front camera). The tool reads it
  straight from the head unit's own video input (`mgu-nvcap`), which it takes at every start and keeps: **BMW's own Night
  Vision screen then stays black** (and may store a video-input fault code each time the Night Vision button is pressed);
  uninstall the tool to get it back. The picture is read only while Turn View shows it. On a car without Night Vision
  the choice is not shown. Car-tested on iDrive 7 (G12: the picture at 30 a second); not on iDrive 8 yet.
- **In the IterioDev cluster design (tool 0.11.0, iDrive 7):** with the cluster design's ID8 Road or ID8 Sport, Turn
  View can show in the design's centre widget, where Waze's map shows: switch *Turn View* on in the cluster design
  app's centre widget list (off by default; design tool 0.3.27 or newer), then pick it with the BC button. The camera
  starts when it is picked and Turn View is switched on in its own app (iDrive 7: off at every start, as before);
  switched off, the widget says *Turn View is off*. Waze's map sends nothing while Turn View shows, and Turn View holds
  no video while another widget shows. The camera sender now uses Waze on cluster's ways to save the link in every mode:
  packed colour blocks (a sharper picture for the same ~3 MB/s), the part shown made at its size on the head unit's GPU
  (the CPU when that cannot), the renderer's frame-rate hold, and no stale picture when it shows again. Not car-tested yet.

- **iDrive 8:** Turn View's own widget, **Turn View AR** in the cluster's widget menu (a Cluster renderer drop-in, read
  at its next start), with its own picture in the menu like BMW's widgets (tool 0.7.1). The camera is sent only while
  the widget is shown.
- **iDrive 7:** **off at every start of the car** (tool 0.7.0; the last setting is not kept). Switch it on in the Turn
  View app and set **Instrument cluster > Central display area** to **Map view**: the camera then takes the cluster's
  central map area. Off, it holds nothing: no camera request (Drive Recorder keeps the cameras), no video, the map
  area the car's. The app has its own iDrive 7 screens.

**Waze on cluster: do not use Turn View together with Waze on cluster on the cluster - set Waze on cluster to HUD
only.** Both draw into the cluster's central map area, and the cluster and the HUD together show at most 2 videos:
Waze on the cluster and the HUD takes both, and Turn View's camera gets no room (*Cluster video full* in the cluster
and the app; Turn View asks again every 5 s). With Waze on the HUD only, both work: Waze on the HUD, Turn View in the
cluster.

**Needs a front camera:** the 360 cameras (Surround View) or front + rear cameras. When the camera unit does not give
the front camera alone, Turn View asks for front + rear, then all cameras. A car whose camera unit gives the rear
camera and never the front gets *No front camera* in the iDrive 8 widget and nothing else (on iDrive 7 the map area
stays the car's); no camera view at all shows *No camera*.

**Install:** in the Store, **Turn View** -> *Install* (it installs the tool too). A first install starts at the next
start of the head unit; then pick **Turn View AR** in the cluster's widget menu (iDrive 8) or set Map view (iDrive 7).
On iDrive 8 the cluster parks the widget after each tool update: pick it again. Tool messages:
`/var/opt/iteriodev-turnview/turnview.log`.

## Dyno Mode (iDrive 8 only)

> [!NOTE]
> **Car-tested** (engine off): the 2WD switch (1.1.5; 1.2.1 on a G20-family car, DSC_G20 `0F2510`, the transfer case
> reporting the front axle off at once). The try with the engine running is not car-tested yet.

**Dyno Mode is for the dynamometer only.** It changes something in the car only while it stands still; the DSC
itself refuses the switch with the ignition off (since 1.2.1 the app no longer reads the ignition itself). On the
rollers: selector in P, tap *2WD now* twice. It is tried with the engine running (a G01 X3 M40i's DSC_G30N `0F2850`
takes it, measured in [idrive7-apps #64](https://github.com/cauliflowermossgrape/idrive7-apps/issues/64)); a DSC that
refuses it then (the G22's DSC_G20 `0F2510`) gets the message to switch the engine off: ignition on with the engine
off (Start/Stop without the brake), tap *2WD now* twice, then start the engine without switching the ignition off. The
cluster shows an all-wheel-drive notice ("Four-wheel drive system ... Handling and drive power may be affected"). The
parking brake does not need to be on (car-tested). Back to xDrive: an ignition off and on, or on DSC_G30N *AWD* (two
taps).

**Install:** in the Store, **Dyno Mode** -> *Install*, then restart the head unit once. A head unit that installed it
from IterioDev/car-apps-private updates it from here by itself.

## What is in this repository

- `apps/<id>/`: one folder per app with its package `<id>@<version>.tgz`, its `app.json` (version, title,
  description, the head units it is for, what it needs and requires) and `icon.png`. A package is a source
  package (`mgu-app.json`, as the Store itself ships): the Store's deploy tool builds it on the head unit with that
  unit's own app SDK when it installs it, so one package serves iDrive 7 and iDrive 8. Dyno Mode's is a built
  iDrive 8 package.
- `tools/<id>/`: one folder per tool with its prebuilt files and `component.json`.
- `mgu-repo.json`: what mgu-store reads. Every folder under `apps/` is an app and the tools are listed; the apps'
  build step, `tools/prebuilt.js`, does nothing because the package is already here.

Each release is a tag `x.y.z`. The apps need the Store's deploy tool 0.7.5 or newer (the Store installs it first).

## Disclaimer

Use at your own risk. These apps are not made or endorsed by BMW. Fault Codes can clear fault memories (only
when you ask); Live Adjustments switches MHD and MG Flasher maps and burbles and drives the exhaust flap (not affiliated with MHD or MG Flasher); Drive Recorder
puts the cameras into their Drive Recorder mode; Ambient Light sets the interior light's colors and Seats moves the
front seats and an electric steering column (through the Comfort tool); Turn View asks the camera unit for its front
view during a route; Dyno Mode switches the front axle off (rear-wheel drive only) until the next ignition cycle; the
other apps only read from the car.

## License

PolyForm Strict License 1.0.0 with an additional permission for paid installation (see [LICENSE.md](LICENSE.md)):
install the apps and tools as they are and use them on your own car for noncommercial purposes. You may charge for
installing them on someone's car, but not for the apps or tools themselves. No selling them, no redistribution, no
changes or new works based on them. Never remove the credits, put your own logo or name on them, or pass them off
as yours. Third-party parts keep their own licenses (listed in LICENSE.md).
