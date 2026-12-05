/** Continuous controller process. No controller restart, no re-commission after legacy, no retry of commands. */
import assert from "node:assert/strict";
import {ServerNode,Logger,LogLevel} from "@matter/main";
import {OnOffClient} from "@matter/main/behaviors/on-off";
import {plans,phases,validateRoot,waitSignal,waitUntil,signal} from "./standalone-live-common.mjs";
validateRoot("controller");Logger.level=LogLevel.INFO;
const controller=await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast,{id:"live-controller",network:{port:5553,autoStartCommissionedPeers:false}});
const specs=plans(),peers=[];
try{
 for(const phase of phases){
   await waitSignal("ready-"+phase);
   for(const [i,p] of specs.entries()){
    if(phase==="legacy"){
      const peer=await controller.peers.commission({id:"live-peer-"+i,passcode:20202021,discriminator:p.discriminator});
      peers.push(peer);await peer.start();
    }
    const peer=peers[i];
    assert.equal(controller.peers.get("live-peer-"+i),peer);
    await waitUntil(()=>peer.lifecycle.isConnected,"Active subscription "+phase+" "+i,45000);
    const remote=peer.parts.get(p.number);assert.ok(remote);
    await remote.commandsOf(OnOffClient).on();
    await remote.commandsOf(OnOffClient).off();
   }
   console.log("MIAO_LIVE_CONTROLLER_"+phase.toUpperCase()+"_OK");
   signal("done-"+phase);
   await waitSignal("closed-"+phase);
 }
}finally{await controller.close();}
