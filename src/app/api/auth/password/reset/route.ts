import {resetPassword} from "@/lib/password-recovery";
import {assertOrigin} from "@/lib/security";
import {readJson,errorResponse} from "@/lib/http";
export const runtime="nodejs";
export async function POST(request:Request){try{assertOrigin(request);return Response.json(await resetPassword(await readJson(request)),{headers:{"Cache-Control":"no-store"}});}catch(error){return errorResponse(error);}}
