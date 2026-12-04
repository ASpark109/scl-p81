import { describe, it, expect } from "vitest";

import { AbstractEnvironmentModel } from "./abstractenvironmentmodel";

const EARTH = { type: "spaceobject", Position: { x: 0, y: 0 }, Velocity: { x: 0, y: 0 }, Mass: 5.972e24, Radius: 6371000 };
const MU = 5.972e24 * 6.6743e-11;

// The abstract model reads only `id` and `bodies[0].mass`/`angle` from the physical object.
const fakePhysical = (id) => ({ id, mass: 1, bodies: [{ mass: 1, angle: 0 }] });

const createSpacecraft = (model, id, position, velocity) =>
    model.addObject({ type: "spacecraft", Position: { ...position }, Velocity: { ...velocity } }, fakePhysical(id));

describe("AbstractEnvironmentModel", () => {
    it("runs in Node without a DOM", () => {
        expect(() => new AbstractEnvironmentModel()).not.toThrow();
    });

    it("keeps a circular orbit circular over one minute of simulated time", () => {
        const model = new AbstractEnvironmentModel();
        model.addObject(EARTH);

        const r0 = 6371000 + 400000;
        const v0 = Math.sqrt(MU / r0);
        const sc = createSpacecraft(model, 1, { x: 0, y: -r0 }, { x: v0, y: 0 });

        const dt = 1 / 60;
        for (let i = 0; i < 60 * 60; i++)
            model.integratePhysics(dt);

        const r = Math.hypot(sc.position.x, sc.position.y);
        // Radius may drift a little with the current integrator, but not by more than 100 m per minute.
        expect(Math.abs(r - r0)).toBeLessThan(100);
    });

    it("finds a spacecraft inside the radar sector and ignores one behind", () => {
        const model = new AbstractEnvironmentModel();
        model.addObject(EARTH);

        const r0 = 7000000;
        createSpacecraft(model, 1, { x: 0, y: -r0 }, { x: 0, y: 0 });
        createSpacecraft(model, 2, { x: 0, y: -r0 - 500 }, { x: 0, y: 0 }); // 500 m "up" (negative y)
        createSpacecraft(model, 3, { x: 0, y: -r0 + 500 }, { x: 0, y: 0 }); // 500 m "down"

        // Radar of spacecraft 1 points up (angle 0), 1 km range, 60° field of view.
        const detected = model.isInSector({ x: 0, y: -r0 }, 0, 1000, 60, 1).map(item => item.scId);

        expect(detected).toEqual([2]);
    });
});
