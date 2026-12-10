import { existsSync, writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { startActiveObservation } from "@langfuse/tracing";
import { initializeTelemetry, flushTelemetry } from "../src/lib/telemetry";
import { connectTools } from "../src/lib/mcp-client";
import { claims } from "../src/lib/security";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
async function main() {
  if (!process.env.LANGFUSE_PUBLIC_KEY || !process.env.LANGFUSE_SECRET_KEY) throw new Error("Configure Langfuse credentials before running the telemetry check.");
  initializeTelemetry();
  const runId=randomUUID();
  const started=new Date(Date.now()-60000).toISOString();
  const traceId=await startActiveObservation("reroute-telemetry-smoke",async span=>{
    span.update({metadata:{runId,mode:"tool-only-smoke",llmInvoked:false}});
    const signal=AbortSignal.timeout(20000);
    const client=await connectTools(process.env.EVAL_URL??"http://localhost:3210",claims("mcp",{runId,scenarioId:"express",scope:"analysis",workspaceId:"demo",session:"telemetry-smoke"}),signal);
    try {
      for (const name of ["get_shipment","estimate_cost"] as const) {
        await startActiveObservation(name,async toolSpan=>{
          const start=Date.now();
          await client.call(name,name==="estimate_cost"?{routeId:"current"}:{});
          toolSpan.update({metadata:{runId,durationMs:Date.now()-start,status:"ok"}});
        },{asType:"tool"});
      }
    } finally {await client.close();}
    return span.traceId;
  });
  mkdirSync("work",{recursive:true}); writeFileSync("work/telemetry-pending.json",JSON.stringify({traceId,started}));
  await flushTelemetry();
  const url=new URL("/api/public/v2/observations",process.env.LANGFUSE_BASE_URL??process.env.LANGFUSE_BASEURL??"https://cloud.langfuse.com");
  url.searchParams.set("traceId",traceId);
  url.searchParams.set("fromStartTime",started);
  url.searchParams.set("toStartTime",new Date(Date.now()+60000).toISOString());
  url.searchParams.set("fields","core,basic");
  url.searchParams.set("limit","20");
  const schema=z.object({data:z.array(z.object({traceId:z.string(),name:z.string().nullable().optional()}))});
  let observed:string[]=[];
  for(let attempt=0;attempt<12;attempt++) {
    const response=await fetch(url,{headers:{Authorization:"Basic "+Buffer.from(process.env.LANGFUSE_PUBLIC_KEY+":"+process.env.LANGFUSE_SECRET_KEY).toString("base64")},signal:AbortSignal.timeout(8000)});
    if(!response.ok) throw new Error(`Langfuse observation verification returned HTTP ${response.status}.`);
    observed=schema.parse(await response.json()).data.filter(row=>row.traceId===traceId).map(row=>row.name??"");
    if(["reroute-telemetry-smoke","get_shipment","estimate_cost"].every(name=>observed.includes(name)))break;
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  if(!["reroute-telemetry-smoke","get_shipment","estimate_cost"].every(name=>observed.includes(name))) throw new Error(`Trace delivery was not confirmed within the bounded window (observed ${observed.length} spans: ${observed.join(", ")}).`);
  const result={checkedAt:new Date().toISOString(),mode:"real-MCP-tool-only-smoke",llmInvoked:false,observations:observed.length,delivered:true};
  mkdirSync("work",{recursive:true});writeFileSync("work/telemetry-check.json",JSON.stringify(result,null,2));
  console.log("PASS: real MCP tool calls and parent trace delivered to Langfuse and read back via Observations API v2. No LLM was invoked.");
}
main().catch(error=>{console.error(error instanceof Error?error.message:"Telemetry verification failed");process.exitCode=1;});
