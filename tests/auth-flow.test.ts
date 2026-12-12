import test from "node:test";
import assert from "node:assert/strict";
import {postLoginPath,safeNextPath} from "../src/frontend/safe-values";
import {validateGoogleIdentity,finishGoogleAuth,InviteGoogleError,oauthCookie} from "../src/lib/google-auth";
import {resetPasswordSchema} from "../src/lib/password-recovery";
test("auth return targets exclude auth loops while preserving case queries",()=>{
 assert.equal(safeNextPath("/cases/case-1?run=r1"),"/cases/case-1?run=r1");
 for(const path of ["/signup","/login","/forgot-password","/reset-password?token=anything","//evil.test","/\\evil.test"])assert.equal(safeNextPath(path),"/dashboard");
});
test("Google identity requires the callback nonce and a verified email",()=>{
 const identity={sub:"subject",email:"test@example.test",email_verified:true,nonce:"expected"};
 assert.equal(validateGoogleIdentity(identity,"expected").sub,"subject");
 assert.throws(()=>validateGoogleIdentity({...identity,email_verified:false},"expected"));
 assert.throws(()=>validateGoogleIdentity({...identity,nonce:"wrong"},"expected"));
});
test("Google callback rejects mismatched state before any token exchange",async()=>{
 await assert.rejects(()=>finishGoogleAuth(new Request("http://localhost/api/auth/callback/google?state=wrong&code=fake",{headers:{cookie:"reroute_oauth_state=expected"}})),/cancelled or expired/);
 assert.match(oauthCookie("test"),/HttpOnly; SameSite=Lax/);
 assert.match(oauthCookie("",true),/Max-Age=0/);
});
test("password reset validates opaque token shape and the 12-character minimum",()=>{
 assert.equal(resetPasswordSchema.safeParse({token:"x".repeat(43),password:"a-secure-password"}).success,true);
 assert.equal(resetPasswordSchema.safeParse({token:"short",password:"a-secure-password"}).success,false);
 assert.equal(resetPasswordSchema.safeParse({token:"x".repeat(43),password:"short"}).success,false);
});


test("normal sign-in opens the dashboard and case links retain their destination", () => {
  assert.equal(postLoginPath(), "/dashboard");
  assert.equal(postLoginPath("/settings?tab=access"), "/dashboard");
  assert.equal(postLoginPath("/cases/example?run=r1"), "/cases/example?run=r1");
  assert.equal(postLoginPath("/approvals"), "/approvals");
});


test("Google invite requires the verified email from the invitation", () => {
 const identity = { sub: "subject", email: "Analyst@example.test", email_verified: true, nonce: "expected" };
 assert.equal(validateGoogleIdentity(identity, "expected", "analyst@example.test").email, "analyst@example.test");
 assert.throws(
  () => validateGoogleIdentity(identity, "expected", "other@example.test"),
  (error) => error instanceof InviteGoogleError && error.reason === "wrong-account",
 );
});
