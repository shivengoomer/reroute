import {NextResponse} from "next/server";
import {beginGoogleAuth} from "@/lib/google-auth";
import {errorResponse} from "@/lib/http";
export const runtime="nodejs";
export async function GET(request:Request){try{const {url,cookie}=await beginGoogleAuth(new URL(request.url).searchParams.get("next"));const response=NextResponse.redirect(url);response.headers.set("Set-Cookie",cookie);response.headers.set("Cache-Control","no-store");return response;}catch(error){return errorResponse(error);}}
