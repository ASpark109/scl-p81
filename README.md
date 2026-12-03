<p align="center">
  <img src="docs/media/cover.png" alt="SCL-P81 — Crew Dragon docked to the station" width="100%">
</p>

<h1 align="center">SCL-P81 · SpaceCodeLab</h1>

<p align="center">
  <b>A sandbox where spacecraft aren't flown by you, but by your code.</b><br>
  Write JavaScript to dock spacecraft, relocate station modules, exchange radio signals and land a Falcon 9 first stage.
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white">
  <img alt="Matter.js" src="https://img.shields.io/badge/physics-Matter.js-4B5562">
  <img alt="PixiJS" src="https://img.shields.io/badge/render-PixiJS%207-E72264">
  <img alt="Monaco" src="https://img.shields.io/badge/editor-Monaco-007ACC?logo=visualstudiocode&logoColor=white">
  <img alt="Express" src="https://img.shields.io/badge/server-Express%205-000000?logo=express&logoColor=white">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-green">
</p>

---

## Contents

- [The idea](#the-idea)
- [Interface overview](#interface-overview)
- [Spacecraft systems](#spacecraft-systems)
- [Reaction control system (RCS)](#reaction-control-system-rcs)
- [System monitoring](#system-monitoring)
- [Docking and RPO](#docking-and-rpo)
- [Canadarm robotic arm](#canadarm-robotic-arm)
- [Data link: ground radio station](#data-link-ground-radio-station)
- [Command console](#command-console)
- [Falcon 9 landing](#falcon-9-landing)
- [Getting started](#getting-started)
- [Architecture](#architecture)
- [Project status and roadmap](#project-status-and-roadmap)

---

## The idea

Conceptually this is a game in the spirit of Kerbal Space Program, but instead of **building** spacecraft, the player **programs** them. No manual "docking by eye": every manoeuvre, every docking and every radio session is carried out by software the player writes. The station should grow on its own.

The current version is a proof of concept: a sandbox with no missions, levels or objectives, but with working orbital mechanics, proximity physics, a dozen onboard systems and tools for debugging them.

## Interface overview

![Main workspace](docs/media/overview.png)

Code is written and tested in a dedicated **test environment** that can be restarted as many times as you like:

| Button | What it does |
| --- | --- |
| **Run / Stop** | start and stop code execution |
| **Reset** | reload the configuration: spacecraft positions and velocities return to their initial values |
| **Save** | save your code to continue later |
| **Submit** | "upload" the code to the spacecraft; once submitted, it can no longer be changed via submit |
| **Data link** | open the ground radio station window |

**Map mode** shows every spacecraft's orbit and name:

![Map mode with orbits](docs/media/schem_view.png)

The **info overlay** shows the id, name, coordinates, velocity and other parameters of the selected spacecraft. When the camera is zoomed far out, a frame appears around each spacecraft. The blue arrow points to the spacecraft selected in the list (with distance and relative velocity along both axes); the purple arrow points towards Earth.

▶️ [**Video: info overlay and navigation arrows**](docs/media/info.mp4)

## Spacecraft systems

Each spacecraft has a set of systems that form an **address tree**. It is an abstraction layer over the spacecraft's "hardware", and players can build their own layers of abstraction on top of it. Here is the Crew Dragon system tree:

![Crew Dragon system address tree](docs/media/systemsoverview.png)

```js
System.RCS              // reaction control (attitude) thrusters
System.PowerSupplySystem
System.RadioCommunication
System.FuelSystem
System.Engines
System.DockingSystem
System.RPO              // Rendezvous and Proximity Operations
System.TCS              // Temperature Control System
System.ECLSS            // Environmental Control and Life Support System
System.Navigation
```

## Reaction control system (RCS)

Methods for controlling the RCS thrusters:

![System.RCS methods](docs/media/engsys.png)

▶️ [**Video: RCS block layout**](docs/media/eng_blocks.mp4)

Moving in a straight line and turning 180° using only RCS thrusters. The algorithm keeps linear velocity within the required range and controls angular velocity (the video is sped up, since real manoeuvres are very slow):

▶️ [**Video: straight-line motion and 180° turn**](docs/media/engines.mp4)

## System monitoring

**Live Monitor** shows the state of every spacecraft's main systems, so you don't have to query data manually or dig through console output. Spacecraft of the same type share a monitor template, and a monitor can have several pages (for example, a separate radar page).

![Live Monitor](docs/media/monitor.png)

## Docking and RPO

Dragon docking to the station. The approach route is defined in the onboard software, and the coordinate system is anchored to the target docking port.

▶️ [**Video: docking to the station**](docs/media/dock.mp4)

On every iteration the algorithm queries the laser range finder:

```js
const data = System.RPO.LaserRangeFinder.scan();
// → JSON with two-axis distances to the docking ports of every nearby spacecraft
```

- **LRF** (LaserRangeFinder): precise size and distance measurement for spacecraft within 150 m. Yellow dots mark docking ports.
- **PR** (ProximityRadar): long-range detection radar (1–50 km).

![LRF and PR screens](docs/media/radar.png)

## Canadarm robotic arm

The `System.Canadarm` manipulator moves modules and reconfigures the station. Each joint is controlled individually by setting its rotation direction, so inverse kinematics is a must 🙂

Meanwhile, the Harmony module uses its RCS thrusters to keep the station level, compensating for the torque generated by moving the module.

▶️ [**Video: relocating a module with the arm**](docs/media/module_relocation.mp4)

## Data link: ground radio station

The ground radio station sends radio commands to spacecraft, receives replies and can listen to any frequency. It is programmable too, for example to contact spacecraft periodically and collect telemetry. Commands can also be sent manually from the **uplink** window, and received signals are mirrored in the **downlink** window in HEX and ASCII.

Example scenario: the station sends a `Uint8` byte sequence to a satellite with id `10`:

```js
System.RadioCommunication.Transmitter.sendMessage(msg);
```

The satellite parses the bytes, reads its onboard temperatures and sends a reply in a predefined format:

```js
const data = await System.TCS.info(); // TCS: Temperature Control System

#onNewSignalReceived(msg)
{
    // handle the incoming signal
}
```

Icons appear next to the satellite whenever it receives or transmits a signal. Radio exchange also works between two spacecraft, and the transceiver can be tuned to different frequencies to keep several channels open at once.

▶️ [**Video: radio exchange with a satellite**](docs/media/radio.mp4)

## Command console

A crewed spacecraft can be controlled from a command line, as if an astronaut on board were typing the commands. The available commands are defined in the spacecraft's software, so players create their own for different scenarios. Example: controlling the module lighting:

▶️ [**Video: controlling lighting from the console**](docs/media/cmd.mp4)

## Falcon 9 landing

The landing algorithm gimbals the engines away from the rocket's axis to control horizontal and vertical velocity. The fuel system is realistic: first you start the turbopump, set the propellant flow, and only then ignite the engines. Thrust is throttled through the turbopump's speed.

```js
// index: engine number (9 in total)
System.FuelSystem.TurboPump.setValveThrottle(40, index); // propellant flow at 40% of maximum
System.EngineBlock.Engine[index].start();                // ignite the engine
```

▶️ [**Video: first stage landing**](docs/media/falcon.mp4)

🎬 [**Final video (with sound)**](docs/media/fin.mp4)

---

## Getting started

Requires [Node.js](https://nodejs.org/) (LTS).

```bash
git clone https://github.com/ASpark109/scl-p81.git
cd scl-p81

npm install
npm install --prefix client
npm install --prefix server

npm run dev
```

- client: <http://localhost:3000>
- server: <http://localhost:5000> (the client proxies `/api` to it)

The project is selected with a URL parameter: `http://localhost:3000/?arg=project1`. Test environment configs live in `server/testconfigs/*.json`, and saved code goes to `server/saved/<project>/`.

| Command | Description |
| --- | --- |
| `npm run dev` | server and client together |
| `npm run server` | server only (nodemon, port 5000) |
| `npm run client` | client only (react-scripts, port 3000) |
| `npm run build --prefix client` | production build of the client |

## Architecture

```
scl-p81/
├── client/                         React (Create React App)
│   └── src/
│       ├── mpce/                   simulation core
│       │   ├── environmentsubsystem.js
│       │   ├── modules/            engines, tanks, RCS, power, radio, RPO, Canadarm, ECLSS…
│       │   └── spacecraftsystemmodels/   build_* for each spacecraft type
│       ├── ed/                     PixiJS rendering and Live Monitor
│       ├── configurations/         spacecraft and initial-environment JSON configs
│       └── components/             UI, Monaco editor, user-code sandbox
└── server/                         Express 5: file storage for code and configs
```

- **Physics.** Matter.js runs two worlds at once: an orbital world for large distances, and an "interaction" world at 10× scale for objects close to each other (docking, rendezvous). Objects move between the worlds automatically as they approach or separate.
- **Spacecraft systems.** For each spacecraft, a `build_*` function assembles modules into a `System` object, which is then serialized into an interface description.
- **Sandbox.** User code never runs in the main app. It runs inside an `<iframe sandbox="allow-scripts">`, where each `System.*` method is a proxy that `postMessage`s the parent window and returns a `Promise` with the result. If the code defines a `loop()` function, it is called repeatedly. A `Vector2` helper class is also available in the sandbox.
- **Included spacecraft:** Crew Dragon, the Harmony and Unity station modules, a satellite, a Falcon 9 first stage and a ground station.

## Project status and roadmap

This is an early prototype and sandbox. Ideas for the future:

- missions, levels and a storyline;
- custom monitors with any parameters and buttons bound to commands from your code;
- block-based visual programming (Scratch-style) alongside regular code.

Ideas, feedback and questions are very welcome, so feel free to open an [issue](https://github.com/ASpark109/scl-p81/issues)!

## License

[MIT](LICENSE) © KLiubomyr
