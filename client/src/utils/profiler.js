// Lightweight performance metrics collected by the simulation and the renderer
// and shown by the DebugOverlay component. Has no DOM dependencies, so it can be
// used by the simulation core in Node as well.
//
//   timing(name, ms)     — a duration; shown as a smoothed average and the max of the last window
//   tick(name)           — an event; shown as a rate per second
//   gauge(name, fn)      — a value read on demand (e.g. number of bodies in a world)

const SMOOTHING = 0.1;           // weight of a new sample in the moving average
const WINDOW_MS = 1000;          // window for rates and maxima

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

class PerfMetricsRegistry
{
    #timings = new Map();   // name -> {avg, max, windowMax}
    #ticks = new Map();     // name -> {count, rate}
    #gauges = new Map();    // name -> fn
    #windowStart = now();

    timing(name, ms)
    {
        let t = this.#timings.get(name);
        if (!t)
        {
            t = { avg: ms, max: ms, windowMax: ms };
            this.#timings.set(name, t);
        }

        t.avg += (ms - t.avg) * SMOOTHING;
        if (ms > t.windowMax) t.windowMax = ms;

        this.#rollWindow();
    }

    // Measures `fn` and records its duration under `name`; returns fn's result.
    measure(name, fn)
    {
        const start = now();
        try {
            return fn();
        } finally {
            this.timing(name, now() - start);
        }
    }

    tick(name)
    {
        let t = this.#ticks.get(name);
        if (!t)
        {
            t = { count: 0, rate: 0 };
            this.#ticks.set(name, t);
        }

        t.count++;
        this.#rollWindow();
    }

    gauge(name, fn)
    {
        this.#gauges.set(name, fn);
    }

    removeGauge(name)
    {
        this.#gauges.delete(name);
    }

    // Returns a plain object for display.
    snapshot()
    {
        this.#rollWindow();

        const timings = {};
        for (const [name, t] of this.#timings) timings[name] = { avg: t.avg, max: t.max };

        const rates = {};
        for (const [name, t] of this.#ticks) rates[name] = t.rate;

        const gauges = {};
        for (const [name, fn] of this.#gauges)
        {
            try { gauges[name] = fn(); }
            catch { gauges[name] = null; }
        }

        return { timings, rates, gauges };
    }

    reset()
    {
        this.#timings.clear();
        this.#ticks.clear();
        this.#windowStart = now();
    }

    #rollWindow()
    {
        const t = now();
        const elapsed = t - this.#windowStart;
        if (elapsed < WINDOW_MS) return;

        for (const tick of this.#ticks.values())
        {
            tick.rate = tick.count * 1000 / elapsed;
            tick.count = 0;
        }

        for (const timing of this.#timings.values())
        {
            timing.max = timing.windowMax;
            timing.windowMax = 0;
        }

        this.#windowStart = t;
    }
}

export const PerfMetrics = new PerfMetricsRegistry();
export const perfNow = now;
