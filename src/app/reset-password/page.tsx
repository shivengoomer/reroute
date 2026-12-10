import type {Metadata} from "next";
import {AuthPage} from "@/components/auth/AuthPage";
export const metadata:Metadata={title:"Choose a new password — Reroute"};
export default async function Reset({searchParams}:{searchParams:Promise<{token?:string}>}){const q=await searchParams;return <AuthPage mode="reset" token={q.token}/>;}
