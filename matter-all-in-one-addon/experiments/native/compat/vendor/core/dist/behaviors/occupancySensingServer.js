/** Derived from @matterbridge/core@3.11.6 dist/behaviors/occupancySensingServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { OccupancySensingServer } from '@matter/node/behaviors/occupancy-sensing';
import { OccupancySensing } from '@matter/types/clusters/occupancy-sensing';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeOccupancySensingServer extends OccupancySensingServer.with(OccupancySensing.Feature.PassiveInfrared) {
    #syncingHoldTime = false;
    initialize() {
        const result = super.initialize();
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOccupancySensingServer: initializing (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.events.holdTime$Changing)
            this.reactTo(this.events.holdTime$Changing, this.#syncPirOccupiedToUnoccupiedDelay);
        if (this.events.pirOccupiedToUnoccupiedDelay$Changing)
            this.reactTo(this.events.pirOccupiedToUnoccupiedDelay$Changing, this.#syncHoldTime);
        return result;
    }
    #syncPirOccupiedToUnoccupiedDelay = (holdTime, _oldHoldTime, context) => {
        const state = this.endpoint.agentFor(context).get(MatterbridgeOccupancySensingServer).state;
        if (this.#syncingHoldTime || holdTime === undefined || state.pirOccupiedToUnoccupiedDelay === holdTime)
            return;
        this.#syncingHoldTime = true;
        state.pirOccupiedToUnoccupiedDelay = holdTime;
        this.#syncingHoldTime = false;
    };
    #syncHoldTime = (pirOccupiedToUnoccupiedDelay, _oldPirOccupiedToUnoccupiedDelay, context) => {
        const state = this.endpoint.agentFor(context).get(MatterbridgeOccupancySensingServer).state;
        if (this.#syncingHoldTime || pirOccupiedToUnoccupiedDelay === undefined || state.holdTime === pirOccupiedToUnoccupiedDelay)
            return;
        this.#syncingHoldTime = true;
        state.holdTime = pirOccupiedToUnoccupiedDelay;
        this.#syncingHoldTime = false;
    };
}
