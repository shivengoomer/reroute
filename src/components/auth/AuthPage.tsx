import { redirect } from "next/navigation";
import { AuthView, type AuthMode } from "./AuthView";
import { currentUser } from "@/lib/auth-session";
import { googleConfigured } from "@/lib/google-auth";
import { recoveryConfigured } from "@/lib/password-recovery";
import { postLoginPath } from "@/frontend/safe-values";
export async function AuthPage({mode,next,token,error}:{mode:AuthMode;next?:string;token?:string;error?:string}) {
 if((mode==="login" || mode==="register") && await currentUser())redirect(postLoginPath(next));
 return <AuthView initialMode={mode} nextPath={next} resetToken={token} googleEnabled={googleConfigured()} recoveryEnabled={recoveryConfigured()} authError={error==="google"?"Google sign-in could not finish. Try again, or use your password if you already have an account.":null}/>;
}
