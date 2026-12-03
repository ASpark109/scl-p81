import Matter from 'matter-js';

export class LandingLegLock
{
    #physicalModel = null;
    #lock = null;

    constructor(physicalModel, lock)
    {
        this.#physicalModel = physicalModel;
        this.#lock = lock;
    }

    unlock()
    {
        Matter.Composite.remove(this.#physicalModel, this.#lock);
    }
}