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
const caseBudget=Number(process.env.MIAO_CASE_BUDGET_MS??45000);
assert.ok([25000,45000].includes(caseBudget));
const closeFirst=process.env.MIAO_CONTROLLER_CLOSE_FIRST==="1";
assert.ok(!closeFirst||onlyPhase, "Controller-first requires an independent process per phase");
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
    const started=performance.now();
    await waitUntil(()=>peer.lifecycle.isConnected,"Active subscription "+phase+" "+i,caseBudget);
    console.log("MIAO_LIVE_CASE_READY_MS",phase,i,Math.round(performance.now()-started));
    const remote=peer.parts.get(p.number);assert.ok(remote);
    await remote.commandsOf(OnOffClient).on();
    await remote.commandsOf(OnOffClient).off();
   }
   console.log("MIAO_LIVE_CONTROLLER_"+phase.toUpperCase()+"_OK");
   signal("done-"+phase);
   if(!closeFirst)await waitSignal("closed-"+phase);
 }
}finally{await controller.close();}
if(closeFirst)signal("controller-closed-"+onlyPhase);
