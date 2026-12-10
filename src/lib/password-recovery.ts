import { randomBytes } from "node:crypto";
import { z } from "zod";
import { database } from "./database";
import { hashPassword, hashSession } from "./auth";
import { ServiceError } from "./http";
export const forgotPasswordSchema=z.object({email:z.email().trim().toLowerCase()}).strict();
export const resetPasswordSchema=z.object({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),password:z.string().min(12,"Use at least 12 characters.").max(128)}).strict();
export function recoveryConfigured(){return Boolean(process.env.RESEND_API_KEY && process.env.AUTH_EMAIL_FROM && process.env.APP_URL);}
/** Raw token is returned only to the mail transport; storage contains its hash. */
export async function issuePasswordReset(userId:string){
 const db=await database();
 const token=randomBytes(32).toString("base64url");
 await db.passwordResets.insertOne({_id:hashSession(token),userId,createdAt:new Date(),expiresAt:new Date(Date.now()+20*60000)});
 return token;
}
export async function requestPasswordRecovery(email:string,signal:AbortSignal){
 if(!recoveryConfigured())throw new ServiceError("Email recovery is not configured. Contact your workspace administrator.",503);
 const db=await database();
 const user=await db.users.findOne({email});
 if(user){
  const token=await issuePasswordReset(user.id);
  const link=new URL("/reset-password",process.env.APP_URL);link.searchParams.set("token",token);
  let ok=false;
  try {
   const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.AUTH_EMAIL_FROM,to:[email],subject:"Reset your Reroute password",text:`Use this link to reset your Reroute password: ${link.toString()}\n\nThis link expires in 20 minutes and can be used once. If you did not request it, ignore this email.`}),signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
   ok=response.ok;
  } finally {if(!ok)await db.passwordResets.deleteOne({_id:hashSession(token)});}
  if(!ok)throw new ServiceError("Email recovery could not start. Please try again later.",503);
 }
 return {message:"If an account exists for that email, you will receive a password reset link."};
}
export async function resetPassword(raw:unknown){
 const {token,password}=resetPasswordSchema.parse(raw);
 const db=await database();
 if(!await db.passwordResets.findOne({_id:hashSession(token),expiresAt:{$gt:new Date()}}))throw new ServiceError("This reset link has expired or was already used. Request a new link.",400);
 const salt=randomBytes(16).toString("hex");
 const passwordHash=await hashPassword(password,salt);
 const session=db.client.startSession();
 try {
  await session.withTransaction(async()=>{
   const reset=await db.passwordResets.findOneAndDelete({_id:hashSession(token),expiresAt:{$gt:new Date()}},{session});
   if(!reset)throw new ServiceError("This reset link has expired or was already used. Request a new link.",400);
   const updated=await db.users.updateOne({_id:reset.userId},{$set:{salt,passwordHash}},{session});
   if(updated.matchedCount!==1)throw new ServiceError("This reset link is no longer valid.",400);
   await db.sessions.deleteMany({userId:reset.userId},{session});
   await db.passwordResets.deleteMany({userId:reset.userId},{session});
  });
 } finally {await session.endSession();}
 return {message:"Your password was updated. Sign in with your new password."};
}
