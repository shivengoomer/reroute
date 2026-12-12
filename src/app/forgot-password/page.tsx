import type {Metadata} from "next";
import {AuthPage} from "@/components/auth/AuthPage";
export const metadata:Metadata={title:"Reset your password — Reroute"};
export default async function Forgot({searchParams}:{searchParams:Promise<{next?:string}>}) {
  return <AuthPage mode="forgot" next={(await searchParams).next} />;
}
