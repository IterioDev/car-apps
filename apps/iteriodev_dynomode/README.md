# Dyno Mode

For an xDrive G-series car on a 2WD dynamometer: switches the front axle off through the DSC's own switch for the current ignition cycle (clears at the next ignition), standing still with the ignition on; tried with the engine running, the app asks for the engine off if the DSC needs it. Shows the mode the transfer case reports, the DSC's variant, the engine state, and live engine/front-axle torque while the screen is open.

Version 1.3.2 · iDrive 8 only · package `iteriodev_dynomode` · [all apps and how to install](../../README.md)

1.3.2: with the engine running, "Needs the engine off" now shows only after the DSC refuses the switch command itself with NRC 22 or 33. Before, a busy DSC, no reply or any other refusal from the DSC showed it too, and *2WD now* was then not tried again with the engine running until the app restarted. Those now show their own text and can be tapped again. With the engine off nothing changes. Not car-tested yet.

1.3.1: the front axle torque was shown 4 times too high (the transfer case sends it in steps of 0.25 Nm); the front share is removed because it did not include the gear ratio. The 2WD switch is unchanged. The torque is not compared with a known value on a car yet.

1.3.0: live torque — engine torque at the crank from one multi-PID OBD request, front-axle torque and the front share from the transfer case, polled at 1 Hz while the screen is open; the status panel grows to seven rows.

1.2.2: the app is marked as one a favourite button can save, which iDrive 7 needs for shortcuts. Nothing else changed.

> [!NOTE]
> Car-tested: the 2WD switch with the engine off (1.1.5; 1.2.1 on a G20-family car, DSC_G20 `0F2510`, the transfer case reporting the front axle off at once). The try with the engine running is not tested on a car yet. 1.2.1: no ignition check of its own any more (a G20-family body module in diagnosis mode did not answer it, so 2WD was refused as "ignition unknown"); the only gate is standing still, the DSC refuses the switch with the ignition off.

## Screens

Screens from the app's offline test against a simulated car, so the values are made up. The climate bar along the bottom is the test's stand-in for the car's own.

### Ready

![Ready](screenshots/home-awd.png)

xDrive as usual, standing still. Shows the transfer case, the DSC's variant and the engine state.

### Confirm

![Confirm](screenshots/home-confirm.png)

2WD needs a second tap within 5 s.

### 2WD

![2WD](screenshots/home.png)

Front axle off, as the transfer case reports. It clears at the next ignition off/on.

### Moving

![Moving](screenshots/home-moving.png)

The switch waits until the car stands still.
