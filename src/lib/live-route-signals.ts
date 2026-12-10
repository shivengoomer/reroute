import {ServiceError} from "./http";
import {fetchRouteWeather,type CorridorKey} from "./route-weather";
import {fetchCorridorGeometry} from "./route-plausibility";
export const supportedCorridors: readonly CorridorKey[]=["rtm-muc","jnpt-blr","mundra-ncr","chennai-hyd"];
export function parseCorridor(value:string|null):CorridorKey {
 const match=supportedCorridors.find(key=>key===value);
 if(!match)throw new ServiceError("Choose a supported corridor. A different route will not be substituted.",400);
 return match;
}
export function shipmentCorridor(origin:string,destination:string):CorridorKey|null {
 const pairs:readonly [CorridorKey,RegExp,RegExp][]=[
  ["rtm-muc",/rotterdam/i,/munich|münchen/i],
  ["jnpt-blr",/jnpt|nhava sheva/i,/bengaluru|bangalore/i],
  ["mundra-ncr",/mundra/i,/delhi|ncr/i],
  ["chennai-hyd",/chennai/i,/hyderabad/i],
 ];
 return pairs.find(([,a,b])=>(a.test(origin)&&b.test(destination))||(b.test(origin)&&a.test(destination)))?.[0]??null;
}
/** Application paths must never substitute generated fixture weather for a failed provider. */
export async function liveRouteWeather(corridor:CorridorKey,signal?:AbortSignal,fetcher:typeof fetch=fetch){
 const result=await fetchRouteWeather(signal,fetcher,corridor);
 if(result.source!=="open-meteo" || result.sourceKind==="fixture")throw new ServiceError("Current weather is unavailable. No sample weather has been substituted.",503);
 return result;
}
export async function liveCorridorGeometry(corridor:CorridorKey,signal?:AbortSignal,fetcher:typeof fetch=fetch){
 const result=await fetchCorridorGeometry(corridor,signal,fetcher);
 if(result.sourceKind==="fixture")throw new ServiceError("Road route data is unavailable. No sample distance or driving time has been substituted.",503);
 return result;
}
