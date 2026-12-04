# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

SCL-P81 ("SpaceCodeLab") is an educational web app where users write JavaScript to control simulated spacecraft (engines, RCS, docking, radio comms, ECLSS, etc.) in a 2D orbital-mechanics environment. It is a monorepo: a React client (the simulation, code editor, and UI) and an Express server (file-backed storage for user code and test-environment configs).

## Commands

Run from the repo root unless noted.

```bash
npm run dev          # runs server + client concurrently (root package.json)
npm run server        # server only (nodemon server.js), listens on :5000
npm run client        # client only (Vite dev server), :3000, proxies /usersrc, /testenv, /ndsg to :5000
npm test              # client unit tests (Vitest)
```

Client (`cd client`):
```bash
npm start             # Vite dev server (config: client/vite.config.js)
npm run build          # production build into client/build
npm run preview        # serve the production build locally
npm test               # Vitest, runs src/**/*.test.{js,jsx} in Node (no DOM)
```

Server (`cd server`):
```bash
npm start              # nodemon server.js
```

There is no lint script or ESLint config (the CRA one was removed with the move to Vite). JSX lives only in `.jsx` files — Vite does not parse JSX in `.js`. Toggle the performance overlay with `F3` or `?perf=1` (metrics in `client/src/utils/profiler.js`).

## Architecture

### Monorepo split

- `server/` — Express 5 app (`server.js`), ESM (`"type": "module"`). No database: all persistence is the filesystem, under directories that are gitignored (`server/saved`, `server/submitted`, `server/testconfigs`).
  - `routes/userSrcCode.js` + `controllers/userSrcCodeController.js` (`/usersrc`) — save/submit/read user-written spacecraft code, one file per spacecraft per project under `server/saved/<project>/<name>.txt`; `submit` copies a saved file into `server/submitted/`.
  - `routes/testenvconfig.js` + `controllers/testEnvConfigController.js` (`/testenv`) — lists and serves test-environment JSON configs from `server/testconfigs/*.json` (these define which spacecraft/ground systems exist in a given "project").
  - `routes/nds.js` (`/ndsg`) — placeholder/health route.
- `client/` — React app built with Vite (`client/index.html` is the entry, `src/index.jsx`). All app code is under `client/src/`.

### Client bootstrap flow

`App.jsx` reads `?arg=<project>` from the URL (default `project1`), fetches that project's config via `api/testEnvConfigs.js` → server `/testenv/gettestconfig`, and renders `DevelopmentArea` (the main dev workspace) plus two floating overlay windows, `CommandInterface` and `GroundComSystem`. A single `engineUpdater` singleton (`mpce/engineupdater.js`) drives a shared 60Hz tick that steps all active Matter.js engines and calls `ModuleBase.updateAll()` for every registered spacecraft module.

### Simulation core (`client/src/mpce/`)

`EnvironmentSubSystem` is the per-project orchestrator, composed of four models wired together with callback maps:

- `PhysicalEnvironmentModel` — Matter.js physics. Runs **two** physics worlds simultaneously: an absolute/orbital-scale world (bodies far apart, used for coarse position/velocity) and an "interaction" world at 10x scale (used only for objects that are near each other — docking, rendezvous, proximity). `PhysicalEnvironmentsTransporter` moves objects between the two worlds when `AbstractEnvironmentModel.calculateDistances1()` detects objects converging/diverging (`objectsApproaching`/`objectsDistancing` callback chain propagates through Physical → Visualisation layers).
- `AbstractEnvironmentModel` — simplified point-mass gravity/orbital integration (`integratePhysics`) for objects not currently in the interaction world.
- `SystemControllModel` — for each spacecraft in the config, calls a per-type `build_*` function from `spacecraftsystemmodels/` (see below) to assemble its subsystem modules, then reflects over the resulting `System` object (`generateAbsModel`) to produce a serializable interface description plus a `messageId -> bound method` map. This is the bridge to the sandboxed user code (see next section).
- `VisualisationBase` (`client/src/ed/`) — PIXI.js rendering of spacecraft, orbits, and the "Live Monitor" system-state overlays (per-craft monitor files like `dragonmonitor.js`, `f9monitor.js`; shared gauge/indicator widgets in `ed/systemmonitorcomponents/`).

`Configurationsfactory` is a static registry loading all spacecraft JSON configs from `client/src/configurations/spacescrafts/*.json` (physics parts for `SpaceCraftBuilder`, monitor-display layout, visual-effects layout) plus initial-environment configs from `client/src/configurations/initial_environments/`. Adding a new spacecraft type means: adding its config JSONs, adding a `build_X` function under `spacecraftsystemmodels/`, and wiring both into `Configurationsfactory` and the switch in `SystemControllModel.addObject`.

`SpaceCraftBuilder` turns a spacecraft's JSON `parts` list into a Matter.js `Composite` (rectangles, vertex-based bodies, constraints between named parts).

Individual subsystems (engines, tanks, RCS, power, radio, docking, RPO sensors, canadarm, ECLSS, navigation) live under `mpce/modules/`; each spacecraft's `build_*` function in `mpce/spacecraftsystemmodels/` wires the relevant modules into a `System` object exposing named subsystems (e.g. `System.RCS.Block1`, `System.PowerSupplySystem`, `System.RadioCommunication`).

### User-code sandbox (`components/SpacecraftCodeRunner/SpacecraftCodeRunner.jsx`)

This is the most non-obvious piece of the codebase. User-written code for a given spacecraft never runs in the main React app — it runs inside a sandboxed `<iframe sandbox="allow-scripts">` with `srcDoc` built from a large inline template:

1. The parent sends the serialized `System` interface (produced by `SystemControllModel.generateAbsModel`) into the iframe via `postMessage({type: "set-interface", payload: config})`.
2. Inside the iframe, `transformMethods()` walks that payload and replaces every `{method: {name, messageId, params}}` leaf with a real function. Calling it posts `{type: "call-interface-method", messageId, args, id}` back to the parent and returns a Promise that resolves when a matching `interface-response` message arrives (`AsyncResponder`).
3. The parent's `SpacecraftCodeRunner` listens for `call-interface-method`, looks up the real bound method by `messageId` in the map built by `generateAbsModel`, invokes it, and posts the result back as `interface-response`.
4. The user's saved source is spliced directly into the iframe script (`${code}`); if it defines a `loop()` function, the template calls it repeatedly via `setTimeout`. `console.log` inside the iframe is overridden to `postMessage` its output back to the parent for the `OutputWindow`, but only when the iframe's spacecraft is the one currently selected in the editor (`currentSpacecraft`).
5. A `Vector2` helper class is injected directly into the sandbox template (not imported) — user code can use it for 2D vector math.

`CommandInterface` and `GroundComSystem` (floating draggable terminal-style windows) talk to spacecraft iframes the same way, via `commands-interface-request`/`commands-interface-response` and `gcs-interface-request`/`gcs-interface-response` message types respectively, routed to the correct iframe via `UserInteractionInterface`.

`UserInteractionInterface` (`mpce/userinteractioninterface.js`) is a static registry (separate maps per `"dev"` vs `"rt"` mode) mapping a spacecraft's `displayName`/numeric id to its control-model map and iframe ref, so components can look up "the iframe for spacecraft X in the current mode" without prop drilling.

### Modes: "dev" vs "rt"

Most registries and lookups are keyed by a `mode` string, either `"dev"` (the code-editing/development workspace, `DevelopmentArea`) or `"rt"` (the live-monitor / real-time view, `LiveMonitor` — currently commented out in `App.jsx`). The two modes maintain fully separate spacecraft/iframe/control-model state so a project can in principle run a dev sandbox and a live monitor side by side.

### Editor & persistence flow

`DevelopmentArea` → `FunctionalEditorPanel` (spacecraft picker) + `CodeEditorWindow` (Monaco editor, `components/CodeEditor`) + `OutputWindow` (renders `console.log` output relayed from the running iframe) + `DisplayObjectArea` (PIXI canvas + Matter debug canvases). Save/submit actions in `App.jsx` (`saveCounter`/`submitCounter`, bumped by toolbar buttons in `Navbar`) trickle down as trigger props to `SpacecraftCodeRunner`, which calls `api/userSrcCode.js` (`saveCode`/`submitCode`) — server persists to `server/saved/<project>/` and `server/submitted/`.
