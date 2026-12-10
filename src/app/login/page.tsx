import type {Metadata} from "next";
import {AuthPage} from "@/components/auth/AuthPage";
export const metadata:Metadata={title:"Sign in — Reroute"};
export default async function Login({searchParams}:{searchParams:Promise<{next?:string;error?:string}>}){const q=await searchParams;return <AuthPage mode="login" next={q.next} error={q.error}/>;}
