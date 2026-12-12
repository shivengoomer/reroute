import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {existsSync,mkdirSync,writeFileSync} from "node:fs";
import {z} from "zod";
import {database,closeDatabase} from "../src/lib/database";
import {agentEventSchema,type AgentEvent} from "../src/lib/contracts";
import {userSchema,shipmentViewSchema,runDetailSchema,workflowResponseSchema} from "../src/lib/saas-contracts";
if(existsSync(".env.local"))process.loadEnvFile(".env.local");
const cancelOnly = process.argv.includes("--cancel-only");
const origin=process.env.EVAL_URL??"http://localhost:3210";
const cookies=new Map<string,string>();
let workspaceId:string|null=null;
const summary:{checkedAt:string;source:string;status:string;events:number;toolCalls:number;inputTokens:number;outputTokens:number;bookingSimulated:boolean;error?:string;traceId?:string|null}={checkedAt:new Date().toISOString(),source:"isolated saved QA case with explicitly supplied quotes, not a real carrier feed",status:"running",events:0,toolCalls:0,inputTokens:0,outputTokens:0,bookingSimulated:false};
async function call(path:string,body?:unknown,signal?:AbortSignal){
 const response=await fetch(origin+path,{method:body===undefined?"GET":"POST",headers:{Origin:origin,"Content-Type":"application/json",Cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join(";")},...(body===undefined?{}:{body:JSON.stringify(body)}),signal});
 for(const c of response.headers.getSetCookie()){const [k,...v]=c.split(";")[0].split("=");cookies.set(k,v.join("="));}
 return response;
}
async function json(response:Response){const data:unknown=await response.json();assert.ok(response.ok,`HTTP ${response.status}: ${JSON.stringify(data)}`);return data;}
async function main(){
 const suffix=randomUUID().slice(0,8);
 const user=z.object({user:userSchema}).parse(await json(await call("/api/auth/register",{name:"Live workflow verification",email:`live-${suffix}@reroute.test`,password:randomUUID()+randomUUID(),workspaceName:`QA verification ${suffix}`}))).user;
 workspaceId=user.workspaceId;
 const shipment=z.object({shipment:shipmentViewSchema}).parse(await json(await call("/api/shipments",{reference:`QA-${suffix}`,customerName:"Verification only — supplied quote data",origin:"Rotterdam, NL",destination:"Munich, DE",currency:"USD",cargoValueCents:4800000,deadlineDays:5,currentEtaDays:9,customerTier:"standard",penaltyPerDayCents:150000,budgetCapCents:450000,disruptionSummary:"Coordinator-supplied carrier update: arrival delayed to day 9.",carrierNote:"These are supplied verification quotes, not a live carrier API response.",routes:[{id:"QA-AIR",carrier:"Supplied air quote",mode:"air",priceCents:380000,etaDays:4},{id:"QA-ROAD",carrier:"Supplied road quote",mode:"road",priceCents:240000,etaDays:6},{id:"QA-RAIL",carrier:"Supplied rail quote",mode:"rail",priceCents:120000,etaDays:7}]}))).shipment;
 await json(await call(`/api/shipments/${shipment.id}/workflow`,{action:"verify",expectedVersion:shipment.version,expectedWorkflowRevision:shipment.workflowRevision,checks:{destination:true,deadline:true,budget:true,quotes:true}}));
 await json(await call("/api/scenarios"));
 if (cancelOnly) {
  const controller = new AbortController();
  const response = await call("/api/agent", { scenarioId: shipment.id }, AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]));
  assert.ok(response.ok && response.body);
  const reader = response.body.getReader();
  const first = await reader.read();
  assert.ok(first.value?.length, "Live run must start transmitting progress before cancellation");
  controller.abort();

  const { runs, bookings } = await database();
  const filter = { workspaceId: user.workspaceId, shipmentId: shipment.id };
  const persisted = await runs.findOne(filter);
  assert.ok(persisted);
  for (let attempt = 0; attempt < 24; attempt++) {
   const run = await runs.findOne(filter);
   if (run?.status === "cancelled") break;
   await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal((await runs.findOne(filter))?.status, "cancelled");
  assert.equal(await bookings.countDocuments({ workspaceId: user.workspaceId }), 0);
  summary.status = "passed";
  console.log("PASS: stopping the live HTTP stream saved a cancelled run and produced no booking.");
  return;
 }
 const response=await call("/api/agent",{scenarioId:shipment.id},AbortSignal.timeout(125000));
 assert.ok(response.ok,`Agent endpoint HTTP ${response.status}`);
 assert.ok(response.body);
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer="";const events:AgentEvent[]=[];
 while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()??"";for(const line of lines){if(line.trim())events.push(agentEventSchema.parse(JSON.parse(line)));}}
 buffer+=decoder.decode();if(buffer.trim())events.push(agentEventSchema.parse(JSON.parse(buffer)));
 summary.events=events.length;summary.toolCalls=events.filter(e=>e.type==="tool_end"&&e.ok).length;
 const proposal=events.find(e=>e.type==="result")?.proposal;
 if(!proposal){
  const failure=events.find(e=>e.type==="error");summary.status="blocked";summary.error=failure?.message??events.find(e=>e.type==="needs_input")?.message??"No structured report returned";
  const persisted=await (await database()).runs.findOne({workspaceId:user.workspaceId,shipmentId:shipment.id});
  assert.ok(persisted && ["error","needs_input","cancelled"].includes(persisted.status));
  assert.equal(await (await database()).bookings.countDocuments({workspaceId:user.workspaceId}),0);
  console.log("BLOCKED: actual Groq investigation returned no report; failure was persisted and no booking occurred.");process.exitCode=2;return;
 }
 summary.inputTokens=proposal.usage.inputTokens;summary.outputTokens=proposal.usage.outputTokens;summary.traceId=proposal.traceId;
 assert.ok(summary.inputTokens>0&&summary.outputTokens>0,"Live report must contain actual token usage");
 assert.ok(summary.toolCalls>=5,"Live investigation must show real MCP calls");
 assert.equal(proposal.report.chosenRouteId,"QA-AIR");
 const chosen=proposal.options.find(r=>r.routeId===proposal.report.chosenRouteId);assert.ok(chosen);
 assert.equal(proposal.proposalToken, null);
 await json(await call(`/api/runs/${proposal.runId}/submit`, {}));
 const pending = z.object({ run: runDetailSchema }).parse(await json(await call(`/api/runs/${proposal.runId}`))).run;
 const proposalToken = pending.proposal?.proposalToken;
 assert.ok(proposalToken);
 assert.equal((await call("/api/approve",{proposalToken,routeId:chosen.routeId,costCents:1})).status,400);
 const approval=z.object({approvalToken:z.string()}).parse(await json(await call("/api/approve",{proposalToken,routeId:chosen.routeId,costCents:chosen.bookingCostCents})));
 const booking=z.object({bookingId:z.string(),simulated:z.literal(true)}).parse(await json(await call("/api/book",{approvalToken:approval.approvalToken,routeId:chosen.routeId,costCents:chosen.bookingCostCents})));
 summary.bookingSimulated=booking.simulated;
 const saved=z.object({run:runDetailSchema}).parse(await json(await call(`/api/runs/${proposal.runId}`))).run;assert.equal(saved.booking?.bookingId,booking.bookingId);
 const flow=workflowResponseSchema.parse(await json(await call(`/api/shipments/${shipment.id}/workflow`)));
 const closed=workflowResponseSchema.parse(await json(await call(`/api/shipments/${shipment.id}/workflow`,{action:"close",expectedVersion:flow.shipment.version,expectedWorkflowRevision:flow.shipment.workflowRevision,disposition:"booking_verified",note:"QA verified the exact simulated receipt and supplied quote. No carrier transport or customer message was dispatched.",checks:{receipt:true,details:true,notice:true}})));
 assert.equal(closed.stage,"closed");summary.status="passed";
 console.log("PASS: actual Groq tool choice and report, real HTTP MCP, exact approval, persisted simulated booking and verified closure.");
}
main().catch(error=>{summary.status="failed";summary.error=error instanceof Error?error.message:"Live workflow verification failed";console.error(summary.error);process.exitCode=1;}).finally(async()=>{
 mkdirSync("work",{recursive:true});writeFileSync(cancelOnly ? "work/live-cancel-check.json" : "work/live-workflow-check.json",JSON.stringify(summary,null,2));
 try{if(workspaceId){const db=await database();const filter={workspaceId};const users=await db.users.find(filter).toArray();const ids=users.map(u=>u.id);await Promise.all([db.sessions.deleteMany({userId:{$in:ids}}),db.passwordResets.deleteMany({userId:{$in:ids}}),db.shipments.deleteMany(filter),db.runs.deleteMany(filter),db.activity.deleteMany(filter),db.approvals.deleteMany(filter),db.bookings.deleteMany(filter),db.intakes.deleteMany(filter)]);await db.users.deleteMany(filter);await db.workspaces.deleteOne({_id:workspaceId});}}finally{await closeDatabase();}
});
