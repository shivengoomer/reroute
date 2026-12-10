import {forgotPasswordSchema,requestPasswordRecovery} from "@/lib/password-recovery";
import {limitAuth} from "@/lib/auth";
import {assertOrigin} from "@/lib/security";
import {readJson,errorResponse} from "@/lib/http";
export const runtime="nodejs";
export async function POST(request:Request){try{assertOrigin(request);const {email}=forgotPasswordSchema.parse(await readJson(request));await limitAuth(request,email);return Response.json(await requestPasswordRecovery(email,request.signal),{headers:{"Cache-Control":"no-store"}});}catch(error){return errorResponse(error);}}
