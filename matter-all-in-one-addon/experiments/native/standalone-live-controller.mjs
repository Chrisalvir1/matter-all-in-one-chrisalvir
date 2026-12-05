/** Exercise either a continuous controller or a newly loaded controller per phase. */
import assert from "node:assert/strict";
import {ServerNode,Logger,LogLevel} from "@matter/main";
import {OnOffClient} from "@matter/main/behaviors/on-off";
import {plans,phases,validateRoot,waitSignal,waitUntil,signal} from "./standalone-live-common.mjs";
validateRoot("controller");Logger.level=LogLevel.INFO;
const controller=await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast,{id:"live-controller",network:{port:5553,autoStartCommissionedPeers:false}});
const onlyPhase=process.argv[2];
if(onlyPhase!==undefined)assert.ok(phases.includes(onlyPhase));
const specs=plans();
try{
 for(const phase of onlyPhase?[onlyPhase]:phases){
   await waitSignal("ready-"+phase);
   for(const [i,p] of specs.entries()){
    const id="live-peer-"+i;
    const peer=phase==="legacy"
      ? await controller.peers.commission({id,passcode:20202021,discriminator:p.discriminator})
      : controller.peers.get(id);
    assert.ok(peer,"Persisted peer must exist before reconnecting");
    if(phase==="legacy"||onlyPhase)await peer.start();
    console.log("MIAO_LIVE_PEER_STARTED",phase,i);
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
