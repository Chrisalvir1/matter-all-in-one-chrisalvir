import {pathToFileURL} from "node:url";
const {CameraSessionManager}=await import(pathToFileURL(process.argv[2]));
const mgr=new CameraSessionManager();
async function cycle(){
 const s=mgr.allocateSession();
 for(let i=0;i<100;i++)mgr.touchSession(s.sessionId);
 await mgr.cleanupSession(s.sessionId);
}
for(let i=0;i<100;i++)await cycle();
const start=process.cpuUsage(),t=performance.now();
for(let i=0;i<5000;i++)await cycle();
const cpu=process.cpuUsage(start);
console.log(JSON.stringify({ms:performance.now()-t,cpuMs:(cpu.system+cpu.user)/1000,maxRSS:process.resourceUsage().maxRSS}));
