import Matter from 'matter-js';

import { ModuleBase } from "./modules/modulebase.js";
import { PerfMetrics, perfNow } from "../utils/profiler.js";

class EngineUpdater {
    constructor() {
        this.engines = new Map(); // engine -> name (used for metrics)
        this.interval = null;

        PerfMetrics.gauge("engines", () => this.engines.size);
    }

    add(engine, name = `engine${this.engines.size}`) {
        this.engines.set(engine, name);
        PerfMetrics.gauge(`bodies.${name}`, () => Matter.Composite.allBodies(engine.world).length);
    }

    remove(engine) {
        const name = this.engines.get(engine);
        if (name !== undefined) PerfMetrics.removeGauge(`bodies.${name}`);

        this.engines.delete(engine);
        if (this.engines.size === 0) this.stop();
    }

    start() {
        if (this.interval) return;

        const timestep = 1000 / 60;
        this.interval = setInterval(() => {
            const tickStart = perfNow();

            for (const [engine, name] of this.engines) {
                const start = perfNow();
                Matter.Engine.update(engine, timestep);
                PerfMetrics.timing(`physics.${name}`, perfNow() - start);
            }

            PerfMetrics.measure("modules", () => ModuleBase.updateAll());

            PerfMetrics.timing("sim.tick", perfNow() - tickStart);
            PerfMetrics.tick("sim.tick");
        }, timestep);
    }

    stop() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
    }
}

// експорт як Singleton
export const engineUpdater = new EngineUpdater();
