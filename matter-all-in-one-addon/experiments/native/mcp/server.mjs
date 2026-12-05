import {serveStdio} from "@modelcontextprotocol/server/stdio";
import {createReader} from "./reader.mjs";
import {createDiagnosticServer} from "./tools.mjs";
const read=createReader({port:process.env.MIAO_API_PORT??8285,token:process.env.MIAO_DIAGNOSTICS_TOKEN});
serveStdio(()=>createDiagnosticServer(read));
