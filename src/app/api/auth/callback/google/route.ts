import {NextResponse} from "next/server";
import {finishGoogleAuth,oauthCookie} from "@/lib/google-auth";
import {createAuthSession,buildAuthCookie} from "@/lib/auth";
export const runtime="nodejs";
export async function GET(request:Request){
 let response:NextResponse;
 try{const {user,next}=await finishGoogleAuth(request);const token=await createAuthSession(user);response=NextResponse.redirect(new URL(next,process.env.APP_URL??request.url));response.headers.append("Set-Cookie",buildAuthCookie(token,request.url));}
 catch{response=NextResponse.redirect(new URL("/login?error=google",process.env.APP_URL??request.url));}
 response.headers.append("Set-Cookie",oauthCookie("",true));response.headers.set("Cache-Control","no-store");return response;
}
