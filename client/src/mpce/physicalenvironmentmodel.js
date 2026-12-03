import { Configurationsfactory } from "./configurationsfactory.js";
import { constants } from "./constants.js";
import { DockingOperator } from "./dockingoperator.js";
import { DockingTree } from "../mpce/dockingtree";
import { ModuleBase } from "./modules/modulebase.js";
import { PhysicalEnvironmentsTransporter } from "./physicalenvironmentstransporter.js";
import { SpaceCraftBuilder } from "./spacecraftbuilder.js"
import { engineUpdater } from "./engineupdater.js";

import Matter from 'matter-js';
import { UserInteractionInterface } from "./userinteractioninterface.js";

let Engine = Matter.Engine,
Runner = Matter.Runner,
Composite = Matter.Composite,
Events = Matter.Events,
MouseConstraint = Matter.MouseConstraint,
Mouse = Matter.Mouse,
Query = Matter.Query,
Bodies = Matter.Bodies

export class PhysicalEnvironmentModel
{
    #mEngine = null;
    #mWorld = null;
    #mRunner = null;

    #mEngineInter = null;
    #mWorldInter = null;
    #mRunnerInter = null;

    #mConfiguration = null;
    #mBuilder = null;
    #mObjectsTransporter = null;
    #mDockingOperator = null;
    #mAbstractUpdate = null;
    
    #nearbyObjects = []; 
    #mSpaceCraftsLocationGrid = [];

    #mode = null;

    #callbacks = null;

    testRotate = 1;

    #oldTime = performance.now();
    #dt = 0;

    #correctPosition = null;
    #correctPositionGround = null;


    #oldVel = 0;

    constructor(configuration, mode)
    {
        // setInterval(() => {

        //     if (this.#nearbyObjects.length !== 0)
        //     {
        //         // console.log(this.#nearbyObjects[1].phys.bodies[0].velocity.y)
        //         console.log((this.#nearbyObjects[1].phys.bodies[0].velocity.y - this.#oldVel) * 60 / 10)
        //         this.#oldVel = this.#nearbyObjects[1].phys.bodies[0].velocity.y
        //     }
        // }, 1000)

        this.#mode = mode;

        if (configuration != null)
        {
            this.#mConfiguration = configuration;
        }
        else
        {
            console.log("Не вдалось отримати конфігурацію");
        }

        this.#mBuilder = new SpaceCraftBuilder(mode);
    }

    logTime(date = new Date()) {
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');
        console.log(`${minutes}:${seconds} - w`);
    }

    setCallbacks(callbacks)
    {
        this.#callbacks = callbacks;
    }


    initialize(abstractUpdate, container, containerPhys)
    {
        this.#mEngine = Engine.create();
        this.#mWorld = this.#mEngine.world;
        this.#mRunner = Runner.create({
            isFixed: true
        });

        this.#mAbstractUpdate = abstractUpdate;

        this.#mWorld.gravity.x = 0;
        this.#mWorld.gravity.y = 0;

        for (let i = 0; i < constants.LOCATION_GRID_WIDTH; i++)
        {
            this.#mSpaceCraftsLocationGrid.push([]);
            for (let n = 0; n < constants.LOCATION_GRID_HEIGHT; n++)
            {
                this.#mSpaceCraftsLocationGrid[i].push(false);
            }
        }

        Composite.translate(this.#mWorld, {x: 300, y: 300});
        
        Events.on(this.#mEngine, "afterUpdate", (event) => {
            const newTime = performance.now();
            this.#dt = (newTime - this.#oldTime) / 1000;
            this.#dt = this.#dt > 0.04 ? 0.01666 : this.#dt;
            this.#oldTime = newTime;
            this.#mAbstractUpdate(this.#dt)
        })


        this.render = Matter.Render.create({
            element: container.current,
            engine: this.#mEngine,
            options: {
                width: 2000,
                height: 800,
                wireframes: true,
            }
        });

        //Matter.Render.run(render)

        //==========================================

        this.#mEngineInter = Engine.create();
        this.#mWorldInter = this.#mEngineInter.world;
        this.#mRunnerInter = Runner.create({
            isFixed: true
        });
        

        this.#mWorldInter.gravity.x = 0;
        this.#mWorldInter.gravity.y = 0;

        this.#correctPosition = setInterval(() => {
            if (this.#nearbyObjects.length !== 0)
            {
                const masterSc = this.#nearbyObjects[0];
                
                if (masterSc.phys.bodies[0].type === "spacecraft")
                {
                    for (let i = 1; i < this.#nearbyObjects.length; i++)
                    {
                        let spacecraft = this.#nearbyObjects[i];

                        const relDisX = spacecraft.phys.bodies[0].position.x - masterSc.phys.bodies[0].position.x
                        const relDisY = spacecraft.phys.bodies[0].position.y - masterSc.phys.bodies[0].position.y;

                        spacecraft.abs.position.x = masterSc.abs.position.x + relDisX/10;
                        spacecraft.abs.position.y = masterSc.abs.position.y + relDisY/10;
                    }
                }
                else if (masterSc.phys.bodies[0].type === "spacebody")
                {
                    let spacecraft = this.#nearbyObjects[1];

                    //console.log(spacecraft.phys.bodies[0].position.x + " " + spacecraft.phys.bodies[0].position.y)
                    
                    //console.log(masterSc.phys.bodies[0].angle * 180 / Math.PI)

                    const angle = masterSc.phys.bodies[0].angle * 180 / Math.PI;
                    const x = Math.sin(angle * Math.PI / 180) * 6371000;
                    const y = -Math.cos(angle * Math.PI / 180) * 6371000;
                    const relDisX = spacecraft.phys.bodies[0].position.x - masterSc.phys.bodies[0].position.x;
                    const relDisY = spacecraft.phys.bodies[0].position.y - masterSc.phys.bodies[0].position.y;

                    console.log(x + " " + y)

                    spacecraft.abs.position.x = x + relDisX/10;
                    spacecraft.abs.position.y = y + relDisY/10;
                }
            }
        }, 10000);

        this.#correctPositionGround = setInterval(() => {
            if (this.#nearbyObjects.length !== 0)
            {
                const masterSc = this.#nearbyObjects[0];
                
                if (masterSc.phys.bodies[0].type === "spacebody")
                {
                    let spacecraft = this.#nearbyObjects[1];

                    const angle = masterSc.phys.bodies[0].angle * 180 / Math.PI;
                    const x = Math.sin(angle * Math.PI / 180) * 6371000;
                    const y = -Math.cos(angle * Math.PI / 180) * 6371000;
                    const relDisX = spacecraft.phys.bodies[0].position.x - masterSc.phys.bodies[0].position.x;
                    const relDisY = spacecraft.phys.bodies[0].position.y - masterSc.phys.bodies[0].position.y;

                    spacecraft.abs.position.x = x + relDisX/10;
                    spacecraft.abs.position.y = y + relDisY/10;
                }
            }
        }, 500);

        Events.on(this.#mEngineInter, "afterUpdate", (event) => {
            if (this.#nearbyObjects.length === 0)
                return;

            let masterSc = this.#nearbyObjects[0];

            if (masterSc.phys.bodies[0].type === "spacecraft")
            {    
                let ax = (masterSc.phys.bodies[0].velocity.x) - masterSc.relVel.x
                let ay = (masterSc.phys.bodies[0].velocity.y) - masterSc.relVel.y

                masterSc.relVel.x = masterSc.phys.bodies[0].velocity.x
                masterSc.relVel.y = masterSc.phys.bodies[0].velocity.y

                masterSc.abs.velocity.x += (ax / 10 * (1/ this.#dt));
                masterSc.abs.velocity.y += (ay / 10 * (1/ this.#dt));

                for (let i = 1; i < this.#nearbyObjects.length; i++)
                {
                    let spacecraft = this.#nearbyObjects[i];

                    // тут поки все працює (до кінця не розумію як) якщо змінюється кількість кадрів в секунду, чи в delta в abs, це всьо перестане працювати

                    spacecraft.abs.velocity.x = masterSc.abs.velocity.x + (spacecraft.phys.bodies[0].velocity.x - masterSc.phys.bodies[0].velocity.x) / 10 * (1/ this.#dt)
                    spacecraft.abs.velocity.y = masterSc.abs.velocity.y + (spacecraft.phys.bodies[0].velocity.y - masterSc.phys.bodies[0].velocity.y) / 10 * (1/ this.#dt)

                    Matter.Body.applyForce(spacecraft.phys.bodies[0],
                        {
                            x: spacecraft.phys.bodies[0].position.x,
                            y: spacecraft.phys.bodies[0].position.y
                        },
                        {
                            x: 0.0000100 * (spacecraft.abs.grav.x - masterSc.abs.grav.x) * 4, // ще раз перевірити цю формулу
                            y: 0.0000100 * (spacecraft.abs.grav.y - masterSc.abs.grav.y) * 4
                        }
                    );
                }
            }
            else if (masterSc.phys.bodies[0].type === "spacebody")
            {
                // let dv = this.#nearbyObjects[1].abs.velocity.y - this.#oldVel;
                // console.log(dv / this.#dt)

                // this.#oldVel = this.#nearbyObjects[1].abs.velocity.y;

                for (let i = 1; i < this.#nearbyObjects.length; i++)
                {
                    let spacecraft = this.#nearbyObjects[i];

                    //console.log(spacecraft.abs.grav)

                    // тут поки все працює (до кінця не розумію як) якщо змінюється кількість кадрів в секунду, чи в delta в abs, це всьо перестане працювати
                    spacecraft.abs.velocity.x = Number((spacecraft.phys.bodies[0].velocity.x / 10 * (1/ this.#dt)).toFixed(1))
                    spacecraft.abs.velocity.y = Math.round(spacecraft.phys.bodies[0].velocity.y / 10 * (1/ this.#dt))//Number((spacecraft.phys.bodies[0].velocity.y / 10 * 60).toFixed(1))

                    Matter.Body.applyForce(spacecraft.phys.bodies[0],
                        {
                            x: spacecraft.phys.bodies[0].position.x,
                            y: spacecraft.phys.bodies[0].position.y
                        },
                        {
                            x: 0.0000000102 * (spacecraft.abs.grav.x) * spacecraft.phys.bodies[0].mass * 6000,
                            y: 0.0000000102 * (spacecraft.abs.grav.y) * spacecraft.phys.bodies[0].mass * 6000
                        }
                    );

                    // console.log(spacecraft.phys.bodies[0].mass * 6000)
                }
            }
        })

        this.renderPhys = Matter.Render.create({
            element: containerPhys.current,
            engine: this.#mEngineInter,
            options: {
                width: 2000,
                height: 800,
                // hasBounds: true,
                wireframes: true,
                showCollisions: true,
                showBounds: true,
                showVertices: true,
                showPositions: true,
                showAngleIndicator: true,
                showIds: true
            }
        });

        // this.renderPhys.bounds.min.x = 0;
        // this.renderPhys.bounds.min.y = 0;
        // this.renderPhys.bounds.max.x = 8000;
        // this.renderPhys.bounds.max.y = 800 * 4;

        Matter.Render.run(this.renderPhys)

        // Matter.Events.on(this.renderPhys, "afterRender", () => {
        //     let ctx = this.renderPhys.context;

        //     let thetaV = -7.594;
        //     let blockPositionVector = 151.327;
        //     let body = this.#mWorldInter.composites[1].bodies.find(item => item.name === "stage");

        //     let angle = ((90 - body.angle * 180 / Math.PI) - thetaV);
        //     let forceAngle = -body.angle * 180 / Math.PI + 180//(90 - (body.angle * 180 / Math.PI) - 90);

        //     if (this.testRotate === 1)
        //         forceAngle += 180

        //     let forceX = body.position.x + Math.cos(angle * Math.PI / 180) * blockPositionVector;
        //     let forceY = body.position.y - Math.sin(angle * Math.PI / 180) * blockPositionVector;

        //     let forceVX = forceX + Math.cos(forceAngle * Math.PI / 180) * 50;
        //     let forceVY = forceY - Math.sin(forceAngle * Math.PI / 180) * 50;
            
        //     ctx.beginPath();
        //     ctx.arc(forceX,
        //             forceY, 3, 0, 2 * Math.PI);
        //     ctx.fillStyle = "green";
        //     ctx.fill();

        //     if (this.testRotate !== 0)
        //     {
        //         ctx.beginPath();
        //         ctx.moveTo(forceX,
        //                 forceY);
        //         ctx.lineTo(forceVX,
        //                 forceVY);
        //         ctx.strokeStyle = "blue";
        //         ctx.lineWidth = 2;
        //         ctx.stroke();
                
        //         Matter.Body.applyForce(body, {x: forceX, 
        //                                     y: forceY},
        //                                     {x:  Math.cos(forceAngle * Math.PI / 180) * 0.0001,
        //                                     y: -Math.sin(forceAngle * Math.PI / 180) * 0.0001});
        //     }
        // });

        let mouse = Mouse.create(this.renderPhys.canvas)
        let mouseConstraint = MouseConstraint.create(this.#mEngineInter, {
            mouse: mouse,
            
            constraint: {
                bodyB: null,
                stiffness: 0.2,
                render: {
                    visible: false
                }
            }
        });

        Matter.Composite.add(this.#mWorldInter, mouseConstraint)

        this.#mObjectsTransporter = new PhysicalEnvironmentsTransporter(this.#mWorld,
                                                                        this.#mWorldInter,
                                                                        this.#mRunnerInter,
                                                                        this.#mEngineInter);
        
        this.#mDockingOperator = new DockingOperator(this.#mWorldInter, this.#mEngineInter, this.#mode);

        engineUpdater.add(this.#mEngine);
        engineUpdater.add(this.#mEngineInter);

        return this.renderPhys; // тимчасово
    }

    start()
    {
        const timestep = 1000 / 60; // 16.666... мс = 60 FPS

        //this.stop(); // якщо вже був запущений

        // setInterval(() => {
        //     Matter.Engine.update(this.#mEngine, timestep);
        //     Matter.Engine.update(this.#mEngineInter, timestep);
        // }, timestep);

        //Runner.run(this.#mRunner, this.#mEngine); // стара версія
    }

    stop()
    {
        Runner.stop(this.#mRunner, this.#mEngine);
        Runner.stop(this.#mRunnerInter, this.#mEngineInter);
    }

    reset()
    {
        Matter.Render.stop(this.renderPhys);
        Matter.Render.stop(this.render);

        if (this.renderPhys.canvas && this.renderPhys.canvas.parentNode) {
            this.renderPhys.canvas.parentNode.removeChild(this.renderPhys.canvas);
        }

        this.renderPhys.canvas = null;
        this.renderPhys.context = null;


        if (this.render.canvas && this.render.canvas.parentNode) {
            this.render.canvas.parentNode.removeChild(this.render.canvas);
        }

        if (this.#mRunnerInter) Runner.stop(this.#mRunnerInter);
        if (this.#mRunner) Runner.stop(this.#mRunner);

        //clearInterval(this.#correctPosition);

        Events.off(this.#mEngine, "afterUpdate")
        Events.off(this.#mEngineInter, "afterUpdate")
    }

    addObject(item)
    {
        //Тимчасово, зараз створюються тільки космічні апарати, космічні обєкти ігноруються
        if (item.type == "spaceobject")
        {
            return null;
        }

        if (item.type == "groundCommunicationSystem")
        {
            console.log("Ground Communication System does not have a physical model")
            return null;
        }
        
        let spacecraft = this.#mBuilder.buildSpaceCraft(item.Name, item.displayName);

        //console.log(spacecraft)
        // if (spacecraft.id === 10)
        // {
        //     console.log(spacecraft)
        // }
        // if (spacecraft.id === 4)
        // {
        //     console.log(spacecraft)
        //     setInterval(() => {
        //         const b1 = spacecraft.bodies[0]

        //         console.log((b1.position.x).toFixed(2) + " " + (b1.position.y).toFixed(2))
        //     }, 3000);
        // }

        // if (spacecraft.id === 4)
        // {
        //     console.log(spacecraft)
        //     setTimeout(() => {
        //         const b1 = spacecraft.bodies
        //         b1[0].isStatic = true
        //         console.log(b1[4].position)
        //     }, 12000);

        //     setInterval(() => {
        //         const b1 = spacecraft.bodies
        //         console.log(b1[4].position)
        //     }, 10000);
        // }

        // if (spacecraft.id === 10)
        // {
        //     console.log(spacecraft)
        //     setTimeout(() => {
        //         const b1 = spacecraft.bodies
        //         b1[0].isStatic = true
        //         console.log(b1[7].position)
        //     }, 25000);

        //     setInterval(() => {
        //         const b1 = spacecraft.bodies
        //         console.log(b1[7].position)
        //     }, 10000);
        // }

        spacecraft.requestUndocking = (spacecraftId, portId) => {
            this.#mDockingOperator.doUndock(spacecraftId, portId);
        }
        spacecraft.scanArea = (dis, portId) => {
            const radius = dis * 10;

            const port = spacecraft.bodies.find((item) => {return item.dockId !== null && item.dockId.dock === portId})
            
            //console.log(port)

            if (!port)
            {
                return false;
            }

            const center = port.position;

            const region = {
                min: { x: center.x - radius, y: center.y - radius },
                max: { x: center.x + radius, y: center.y + radius }
            };

            const composites = Matter.Composite.allComposites(this.#mEngineInter.world);

            let detected = [];

            for(const composite of composites)
            {
                const res = Query.region(composite.bodies, region).filter(item => {
                    return item.master || item.dockId !== null
                });

                if (res.length)
                    detected.push(res);
            }

            let result = [];

            for (const spacecraft of detected)
            {
                let mainStage = null;
                let displayName = "";
                let docks = [];

                for (const item of spacecraft)
                {
                    if (item.name === "stage")
                    {
                        displayName = item.displayName;
                        mainStage = item.vertices.map(({ x, y, index }) => ({
                            x: Number(((x - center.x)/10).toFixed(3)),
                            y: Number(((y - center.y)/10).toFixed(3)),
                            index
                        }));
                    }
                    
                    if (item.dockId) {
                        docks.push({
                            x: Number(((item.position.x - center.x)/10).toFixed(3)),
                            y: Number(((item.position.y - center.y)/10).toFixed(3)),
                            angle: item.angle * 180 / Math.PI,
                            index: item.docDir
                        });

                        
                    }
                }

                // console.log(spacecraft)
                // const data = spacecraft.map(item => {
                //     if (item.name === "stage")
                //     {
                //         return item.vertices.map(({ x, y, index }) => ({
                //             x: Number(((x - center.x)/10).toFixed(3)),
                //             y: Number(((y - center.y)/10).toFixed(3)),
                //             index
                //         }));
                //     }
                    
                //     if (item.dockId) {
                //         return {
                //             x: Number(((item.position.x - center.x)/10).toFixed(3)),
                //             y: Number(((item.position.y - center.y)/10).toFixed(3)),
                //             angle: item.angle,
                //             index: "d"
                //         };
                //     }
                // })

                const data = {
                    displayName: displayName,
                    main: mainStage,
                    dockPorts: docks
                }

                result.push(data)
            }

            if(!result.length)
                result = []

            return result;
        }

        UserInteractionInterface.addSpacecraftId(spacecraft.id, item.displayName, this.#mode);

        if (spacecraft.bodies.length > 0)
        {
            let master = spacecraft.bodies.find(body => body.master === true) || null;

            if (!spacecraft || !master)
            {
                console.log("The creation of a spacecraft failed: " + item.Name);
                return null;
            }
            
            let pos = this.#mObjectsTransporter.findFreePosition(spacecraft.id);

            //! mountingPoint це центр маси космічного апарату
            spacecraft.mountingPoint = master.position;

            Matter.Composite.translate(spacecraft, pos);

            //! Вісь обертання тимчасово встановлюється тут.
            //! На даний момент космічні апарати можуть складатися тільки з одногої частини
            const centreOfMassConstraint = Matter.Constraint.create({
                bodyA: master,
                pointA: {x: 0, y: 0},
                pointB: {x: master.position.x, y: master.position.y},
                stiffness: 1,
                myId: spacecraft.id
            });

            Matter.Composite.rotate(spacecraft, item.RotationAngle * (Math.PI / 180), master.position);

            Composite.add(this.#mWorld, centreOfMassConstraint);
            Composite.add(this.#mWorld, spacecraft);

            DockingTree.addNode(spacecraft.id, null, spacecraft.id === 1 ? 1 : 1); // weight поки 1, потім змінити

            return spacecraft
        }
        else
        {
            console.log("Creation of new object failed");
            return false;
        }
    }

    removeObject(id)
    {
        const spacecraft = this.#mWorld.Composite.find(item => item.id === id);

        Composite.remove(this.#mWorld, spacecraft)
        //this.#mSpaceCrafts.splice(index, 1);
        //! Видалити з самого середовища
    }

//private:
    objectsApproaching(objects)
    {
        const composites = Matter.Composite.allComposites(this.#mWorld);
        
        if (this.#nearbyObjects.length === 0)
        {
            let physObj1 = null;
            if (objects[0].type === "sb")
            {
                let platform = Bodies.rectangle(500, 800, 5000, 50, {isStatic: true, friction: 1, master: true, type: "spacebody"});
                
                const angleRad = Math.atan2(objects[1].position.y, objects[1].position.x);
                const angleDeg = angleRad * 180 / Math.PI;
                const radians = (angleDeg + 90) * Math.PI / 180;
                Matter.Body.setAngle(platform, radians);

                physObj1 = Matter.Composite.create({
                            bodies: [platform],
                            id: objects[0].id
                        });

                let func = this.#callbacks.get("objectsApproaching");
                if (func)
                {
                    func([objects[0], objects[1], radians]);
                }
            }
            else if (objects[0].type === "sc")
            {
                physObj1 = composites.find(item => item.id === objects[0].id);
            }
            
            let physObj2 = composites.find(item => item.id === objects[1].id);

            this.#mObjectsTransporter.transportMasterObjectToPhysicalInteractionEnvironment(physObj1);
            const relativeVelocity = this.#mObjectsTransporter.
                    transportObjectToPhysicalInteractionEnvironment(objects[0], objects[1]);
            
            let newItem0 = {
                "abs": objects[0],
                "phys": physObj1,
                "relVel": {x: 0, y: 0}
            }

            let newItem1 = {
                "abs": objects[1],
                "phys": physObj2,
                "relVel": relativeVelocity //! поки не використовується
            }

            this.#nearbyObjects.push(newItem0);
            this.#nearbyObjects.push(newItem1);
        }
        else
        {
            let physObj = composites.find(item => item.id === objects[0].id);

            const relativeVelocity = this.#mObjectsTransporter.
                transportObjectToPhysicalInteractionEnvironment(
                    this.#nearbyObjects[0].abs,
                    objects[0]);

            let newItem = {
                "abs": objects[0],
                "phys": physObj,
                "relVel": relativeVelocity //! поки не використовується
            }

            this.#nearbyObjects.push(newItem);
        }
    }

    objectsDistancing(object)
    {
        let index = this.#nearbyObjects.findIndex(item => item.abs.id === object.id);

        if (index !== -1)
        {
            this.#nearbyObjects.splice(index, 1);

            this.#mObjectsTransporter.transportObjectToAbstractPhysicalEnvironment(object)

            if (this.#nearbyObjects.length === 0)
            {
                console.log("Inter env is empty");
            }
        }
    }
}