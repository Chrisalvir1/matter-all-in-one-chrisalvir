import {createGateway} from "./http-gateway.mjs";
if(process.env.MIAO_MCP_HTTP_ENABLED!=="1")throw Error("MCP HTTP disabled; explicit opt-in required");
const tokens=["MIAO_MCP_GROK_TOKEN","MIAO_MCP_PERPLEXITY_TOKEN","MIAO_MCP_OTHER_TOKEN"].map(k=>process.env[k]).filter(Boolean);
const port=Number(process.env.MIAO_MCP_HTTP_PORT??8290);
if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid MCP port");
const gateway=createGateway({apiPort:process.env.MIAO_API_PORT??8285,apiToken:process.env.MIAO_DIAGNOSTICS_TOKEN,remoteTokens:tokens,publicOrigin:process.env.MIAO_MCP_PUBLIC_ORIGIN});
await gateway.listen(port);
console.error("MAIOC MCP HTTP listening on loopback only");
for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{gateway.server.close();gateway.server.closeAllConnections();});
