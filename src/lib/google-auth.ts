import { randomBytes, createHash } from "node:crypto";
import { OAuth2Client, CodeChallengeMethod } from "google-auth-library";
import { z } from "zod";
import { database } from "./database";
import { hashSession, registerUser, parseCookieValue } from "./auth";
import { userSchema } from "./saas-contracts";
import { safeNextPath } from "@/frontend/safe-values";
import { ServiceError } from "./http";
const STATE_COOKIE="reroute_oauth_state";
export function googleConfigured(){return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.APP_URL);}
function googleClient(){if(!googleConfigured())throw new ServiceError("Google sign-in is not configured.",503);return new OAuth2Client(process.env.GOOGLE_CLIENT_ID,process.env.GOOGLE_CLIENT_SECRET,new URL("/api/auth/callback/google",process.env.APP_URL).toString());}
export function oauthCookie(value:string,clear=false){return `${STATE_COOKIE}=${value}; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=${clear?0:600}${process.env.APP_URL?.startsWith("https://")?"; Secure":""}`;}
export async function beginGoogleAuth(next:string|null){
 const client=googleClient(),state=randomBytes(32).toString("base64url"),nonce=randomBytes(32).toString("base64url"),verifier=randomBytes(32).toString("base64url");
 await (await database()).oauthStates.insertOne({_id:hashSession(state),nonce,verifier,next:safeNextPath(next),expiresAt:new Date(Date.now()+600000)});
 const url=client.generateAuthUrl({scope:["openid","email","profile"],state,nonce,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:CodeChallengeMethod.S256});
 return {url,cookie:oauthCookie(state)};
}
export function validateGoogleIdentity(payload:unknown,nonce:string){return z.object({sub:z.string().min(1),email:z.email(),email_verified:z.literal(true),nonce:z.literal(nonce),name:z.string().optional()}).parse(payload);}
export async function finishGoogleAuth(request:Request){
 const query=new URL(request.url).searchParams;
 const state=query.get("state"),cookie=parseCookieValue(request.headers.get("cookie"),STATE_COOKIE);
 if(!state || state.length>200 || state!==cookie || query.has("error"))throw new ServiceError("Google sign-in was cancelled or expired. Try again.",400);
 const db=await database();
 const flow=await db.oauthStates.findOneAndDelete({_id:hashSession(state),expiresAt:{$gt:new Date()}});
 if(!flow)throw new ServiceError("Google sign-in expired. Try again.",400);
 const code=query.get("code");if(!code || code.length>4096)throw new ServiceError("Google did not return a valid sign-in code.",400);
 const client=googleClient();
 const {tokens}=await client.getToken({code,codeVerifier:flow.verifier});
 if(!tokens.id_token)throw new ServiceError("Google did not verify the account.",400);
 const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:process.env.GOOGLE_CLIENT_ID});
 const identity=validateGoogleIdentity(ticket.getPayload(),flow.nonce);
 const bySubject=await db.users.findOne({googleSub:identity.sub});
 if(bySubject)return {user:userSchema.parse(bySubject),next:flow.next};
 const existing=await db.users.findOne({email:identity.email.toLowerCase()});
 if(existing)throw new ServiceError("This email already has a password account. Sign in with your password.",409);
 const name=(identity.name??identity.email.split("@")[0]).slice(0,80).padEnd(2," ").trim();
 const user=await registerUser({name:name.length>=2?name:"Coordinator",email:identity.email,password:randomBytes(48).toString("base64url"),workspaceName:`${name||"My"} workspace`.slice(0,80)},identity.sub);
 return {user,next:flow.next};
}
