import React, { useEffect, useState } from "react";

import { PerfMetrics } from "../../utils/profiler";
import "./DebugOverlay.css";

const REFRESH_MS = 500;
const TOGGLE_KEY = "F3";

const fmtMs = (t) => (t ? `${t.avg.toFixed(2)} ms (max ${t.max.toFixed(1)})` : "—");
const fmtRate = (r) => (r === undefined ? "—" : `${r.toFixed(0)}/s`);

const memoryMb = () => {
    const mem = typeof performance !== "undefined" ? performance.memory : undefined;
    return mem ? `${(mem.usedJSHeapSize / 1048576).toFixed(0)} / ${(mem.jsHeapSizeLimit / 1048576).toFixed(0)} MB` : "n/a";
};

// Performance overlay. Toggle with F3, or open with ?perf=1 in the URL.
// Reads PerfMetrics twice a second, so it does not re-render React every frame.
export default function DebugOverlay()
{
    const [visible, setVisible] = useState(() => new URLSearchParams(window.location.search).has("perf"));
    const [data, setData] = useState(null);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === TOGGLE_KEY)
            {
                e.preventDefault();
                setVisible(v => !v);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    useEffect(() => {
        if (!visible) return;

        const update = () => setData(PerfMetrics.snapshot());
        update();
        const id = setInterval(update, REFRESH_MS);
        return () => clearInterval(id);
    }, [visible]);

    if (!visible || !data) return null;

    const { timings, rates, gauges } = data;
    const physics = Object.keys(timings).filter(k => k.startsWith("physics.")).sort();
    const bodies = Object.keys(gauges).filter(k => k.startsWith("bodies.")).sort();

    return (
        <div className="perf-overlay" data-testid="perf-overlay">
            <div className="perf-title">Performance <span className="perf-hint">{TOGGLE_KEY}</span></div>
            <table>
                <tbody>
                    <tr><td>render FPS</td><td>{fmtRate(rates["render.frame"])}</td></tr>
                    <tr><td>render frame</td><td>{fmtMs(timings["render.frame"])}</td></tr>
                    <tr><td>sim ticks</td><td>{fmtRate(rates["sim.tick"])}</td></tr>
                    <tr><td>sim tick total</td><td>{fmtMs(timings["sim.tick"])}</td></tr>
                    {physics.map(k => (
                        <tr key={k}><td>{k}</td><td>{fmtMs(timings[k])}</td></tr>
                    ))}
                    <tr><td>modules</td><td>{fmtMs(timings["modules"])}</td></tr>
                    <tr><td>user code RPC</td><td>{fmtRate(rates["usercode.rpc"])}</td></tr>
                    <tr><td>engines</td><td>{gauges["engines"] ?? "—"}</td></tr>
                    {bodies.map(k => (
                        <tr key={k}><td>{k}</td><td>{gauges[k] ?? "—"}</td></tr>
                    ))}
                    <tr><td>JS heap</td><td>{memoryMb()}</td></tr>
                </tbody>
            </table>
        </div>
    );
}
