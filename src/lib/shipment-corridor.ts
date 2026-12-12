import type { CorridorKey } from "./route-weather";

export function shipmentCorridor(origin:string,destination:string):CorridorKey|null {
 const pairs:readonly [CorridorKey,RegExp,RegExp][]=[
  ["rtm-muc",/rotterdam/i,/munich|münchen/i],
  ["jnpt-blr",/jnpt|nhava sheva/i,/bengaluru|bangalore/i],
  ["mundra-ncr",/mundra/i,/delhi|ncr/i],
  ["chennai-hyd",/chennai/i,/hyderabad/i],
 ];
 return pairs.find(([,a,b])=>(a.test(origin)&&b.test(destination))||(b.test(origin)&&a.test(destination)))?.[0]??null;
}
