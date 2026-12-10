import {liveRouteWeather,parseCorridor} from "@/lib/live-route-signals";
import {requireUser} from "@/lib/auth";
import {errorResponse} from "@/lib/http";
export const runtime="nodejs";
export async function GET(request:Request){try{await requireUser(request);const corridor=parseCorridor(new URL(request.url).searchParams.get("corridor"));return Response.json(await liveRouteWeather(corridor,request.signal),{headers:{"Cache-Control":"no-store"}});}catch(error){return errorResponse(error);}}
