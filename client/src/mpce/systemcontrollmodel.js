import { Configurationsfactory } from "./configurationsfactory.js";

import { PneumaticActuator } from "./modules/pneumaticactuator";
import { UserInteractionInterface } from "./userinteractioninterface.js"
import { SignalsHub } from "./modules/radiocommunication/signalhub.js";

import { buildSt1_falcon9 } from "./spacecraftsystemmodels/st1_falcon9.js";
import { build_sat1 } from "./spacecraftsystemmodels/sat1.js";
import { build_harmony_module } from "./spacecraftsystemmodels/harmony_module.js";
import { build_harmony_nc_module } from "./spacecraftsystemmodels/harmony_nc_module.js";
import { build_unity_module } from "./spacecraftsystemmodels/unity_module.js";
import { build_dragon } from "./spacecraftsystemmodels/dragon.js";
import { buildGCM } from "./spacecraftsystemmodels/gcm.js";

/* eslint-disable no-useless-constructor */
export class SystemControllModel
{
    #spacecrafts = []
    #signalHub = new SignalsHub();
    #mode = null

    constructor(mode)
    {
        this.#mode = mode
    }

    initializa()
    {

    }

    update()
    {

    }

    addObject(physicalmodel, abstructModel, visualEffects, configuration, render)
    {
        let spacecraftName = configuration.Name;

        let conf = Configurationsfactory.getConfiguration(spacecraftName, "spaceCraftData");

        switch(spacecraftName)
        {
        case "FALCON9_ST1":
        {
            let {spaceCraft, monitorInter} = buildSt1_falcon9(physicalmodel, abstructModel, visualEffects, this.#signalHub, conf, render);
            this.#spacecrafts.push(spaceCraft);

            let {obj, map} = this.generateAbsModel(spaceCraft);

            UserInteractionInterface.addControlModel(map, configuration.displayName, this.#mode);
            Configurationsfactory.addGeneratedAbsConfiguration("FALCON9_ST1", obj);
            
            return monitorInter;
        }
        case "SAT1":
        {
            let {spaceCraft, monitorInter} = build_sat1(physicalmodel, abstructModel, visualEffects, this.#signalHub, conf, render);
            this.#spacecrafts.push(spaceCraft);

            let {obj, map} = this.generateAbsModel(spaceCraft);

            UserInteractionInterface.addControlModel(map, configuration.displayName, this.#mode);
            Configurationsfactory.addGeneratedAbsConfiguration("SAT1", obj);
            
            return monitorInter;
        }
        case "HARMONY_MODULE":
        {
            let {spaceCraft, monitorInter} = build_harmony_module(physicalmodel, abstructModel, visualEffects, this.#signalHub, conf, render);
            this.#spacecrafts.push(spaceCraft);

            let {obj, map} = this.generateAbsModel(spaceCraft);

            UserInteractionInterface.addControlModel(map, configuration.displayName, this.#mode);
            Configurationsfactory.addGeneratedAbsConfiguration("HARMONY_MODULE", obj);
            return monitorInter;
        }
        case "HARMONY_NC_MODULE":
        {
            let {spaceCraft, monitorInter} = build_harmony_nc_module(physicalmodel, abstructModel, visualEffects, this.#signalHub, conf, render);
            this.#spacecrafts.push(spaceCraft);

            let {obj, map} = this.generateAbsModel(spaceCraft);

            UserInteractionInterface.addControlModel(map, configuration.displayName, this.#mode);
            Configurationsfactory.addGeneratedAbsConfiguration("HARMONY_NC_MODULE", obj);
            return monitorInter;
        }
        case "UNITY_MODULE":
        {
            let {spaceCraft, monitorInter} = build_unity_module(physicalmodel, abstructModel, visualEffects, this.#signalHub, conf, render);
            this.#spacecrafts.push(spaceCraft);

            let {obj, map} = this.generateAbsModel(spaceCraft);

            UserInteractionInterface.addControlModel(map, configuration.displayName, this.#mode);
            Configurationsfactory.addGeneratedAbsConfiguration("UNITY_MODULE", obj);
            return monitorInter;
        }
        case "DRAGON":
        {
            let {spaceCraft, monitorInter} = build_dragon(physicalmodel, abstructModel, visualEffects, this.#signalHub, conf, render);
            this.#spacecrafts.push(spaceCraft);

            let {obj, map} = this.generateAbsModel(spaceCraft);

            UserInteractionInterface.addControlModel(map, configuration.displayName, this.#mode);
            Configurationsfactory.addGeneratedAbsConfiguration("DRAGON", obj);
            return monitorInter;
        }
        case "GCS":
        {
            UserInteractionInterface.addSpacecraftId(1000, "graundComSystem", this.#mode);
            let {GCM, monitorInter} = buildGCM(physicalmodel, abstructModel, this.#signalHub, conf);
            this.#spacecrafts.push(GCM);

            let {obj, map} = this.generateAbsModel(GCM);
            
            UserInteractionInterface.addControlModel(map, configuration.displayName, this.#mode);
            Configurationsfactory.addGeneratedAbsConfiguration("GCS", obj);
            
            break;
        }
        default:
            break;
        }
    }

    generateAbsModel(object)
    {
        let systemAndAbstructConnectionMap = new Map();
        let messageCounter = 1;

        function getParamNames(fn) {
            const fnStr = fn.toString().replace(/\n/g, " ");
            const result = fnStr.match(/\(([^)]*)\)/);
            if (!result) return [];
            return result[1]
                .split(",")
                .map(p => p.trim())
                .filter(p => p.length > 0);
        }

        function serializeObject(obj)
        {
            if (obj === null || typeof obj !== "object") return obj;

            const result = {};

            // 1. Власні властивості
            for (const key of Object.keys(obj))
            {
                if (key.startsWith("_"))
                    continue;
                
                const value = obj[key];

                if (typeof value === "object" && value !== null)
                {
                    result[key] = serializeObject(value);
                }
                else if (typeof value === "function")
                {

                    // походу це треба робити тут
                    result[key] = {
                        method: {
                            name: key,
                            messageId: messageCounter++,
                            params: getParamNames(value)
                        }
                    };
                }
            }

            // 2. Методи з прототипу
            const proto = Object.getPrototypeOf(obj);
            if (proto)
            {
                for (const key of Object.getOwnPropertyNames(proto))
                {
                    if (key === "constructor") continue; // пропускаємо конструктор
                    
                    if (typeof proto[key] === "function")
                    {
                        const id = messageCounter++;
                        systemAndAbstructConnectionMap.set(id, proto[key].bind(obj));

                        result[key] = {
                            method: {
                                name: key,
                                messageId: id,
                                params: getParamNames(proto[key])
                            }
                        };
                    }
                }
            }

            return result;
        }

        return {obj: serializeObject(object), map: systemAndAbstructConnectionMap};
    }
}