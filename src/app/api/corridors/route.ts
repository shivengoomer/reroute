import {liveCorridorGeometry,parseCorridor} from "@/lib/live-route-signals";
import {requireUser} from "@/lib/auth";
import {errorResponse} from "@/lib/http";
export const runtime="nodejs";
export async function GET(request:Request){try{await requireUser(request);const id=parseCorridor(new URL(request.url).searchParams.get("id"));return Response.json(await liveCorridorGeometry(id,request.signal),{headers:{"Cache-Control":"no-store"}});}catch(error){return errorResponse(error);}}
